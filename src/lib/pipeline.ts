import { aiAvailable, aiIdeate, aiJournal, aiResearch, aiTestKit, UsageMeter, type AiIdea } from "./ai";
import { family } from "./families";
import { heuristicIdeate, heuristicJournal, heuristicTestKit } from "./heuristic";
import { computeMetrics, decide, VERDICT_TO_STATUS } from "./metrics";
import { emailJournal, notifyDiscord } from "./notify";
import { objectiveStatus } from "./objective";
import * as repo from "./repo";
import { noveltyPenalty, totalScore } from "./scoring";
import { getSettings, saveSettings, type Settings } from "./settings";
import { SOURCES } from "./sources";
import type { Idea, Run, RunLogEntry, SourceId, Test } from "./types";
import { addDays, dayOf, daysBetween, nowIso, similarity } from "./utils";

type Log = (level: RunLogEntry["level"], step: string, msg: string) => void;

declare global {
  var __laboPipelineBusy: boolean | undefined;
}

const VERDICT_LABEL = { winner: "Gagnant", signal: "Signal", dead: "Abandonné", inconclusive: "Non concluant" } as const;

function makeLogger(runId: number): Log {
  return (level, step, msg) => {
    const entry: RunLogEntry = { t: nowIso(), level, step, msg };
    repo.appendRunLog(runId, entry);
    const tag = level === "error" ? "✖" : level === "warn" ? "!" : level === "success" ? "✔" : "·";
    console.log(`[labo #${runId}] ${tag} ${step} — ${msg}`);
  };
}

/** Démarre le pipeline en arrière-plan et renvoie l'identifiant du run. */
export function startPipeline(trigger: Run["trigger"]): number {
  if (globalThis.__laboPipelineBusy || repo.runningRun()) throw new Error("Un pipeline est déjà en cours.");
  globalThis.__laboPipelineBusy = true;
  const mode = aiAvailable() ? "ai" : "heuristic";
  const runId = repo.createRun(trigger, mode, dayOf());
  void execute(runId, mode).finally(() => {
    globalThis.__laboPipelineBusy = false;
  });
  return runId;
}

/** Exécute le pipeline et attend la fin (utilisé par la CLI). */
export async function runPipeline(trigger: Run["trigger"]): Promise<Run> {
  if (repo.runningRun()) throw new Error("Un pipeline est déjà en cours.");
  const mode = aiAvailable() ? "ai" : "heuristic";
  const runId = repo.createRun(trigger, mode, dayOf());
  await execute(runId, mode);
  return repo.getRun(runId)!;
}

async function execute(runId: number, mode: Run["mode"]) {
  const log = makeLogger(runId);
  let settings = getSettings();
  const meter = new UsageMeter(settings.model);
  const stats: Record<string, number> = {};
  try {
    if (!settings.objectiveStart) settings = saveSettings({ objectiveStart: dayOf() });
    log("info", "démarrage", mode === "ai" ? `Mode IA (${settings.model}, effort ${settings.effort}).` : "Mode hors-ligne : aucune clé API détectée, règles simples + catalogue.");

    // 1. Juger les tests arrivés à échéance
    const ended = evaluateTests(settings, log);
    stats.ended = ended.length;

    // 2. Collecter les signaux
    stats.signalsNew = await collect(settings, log);

    // 3. Générer et noter les idées
    const candidates = await ideate(runId, settings, mode, meter, log);
    stats.candidates = candidates.length;
    if (!candidates.length) throw new Error("Aucune idée générée.");

    // 4. Sélectionner la meilleure
    const best = candidates[0];
    log("success", "sélection", `Idée du jour : « ${best.title} » (${best.total}/100). Écartées : ${candidates.slice(1).map((c) => `${c.title} (${c.total})`).join(", ") || "aucune"}.`);
    repo.updateRun(runId, { idea_id: best.id });

    // 5. Recherche de marché + page de test
    const test = await launchTest(best, settings, mode, meter, log);
    stats.testId = test.id;

    // 6. Journal public
    await writeJournal(settings, mode, meter, log, ended);

    repo.updateRun(runId, { status: "success", finished_at: nowIso(), usage: meter.usage, stats });
    log("success", "fin", `Pipeline terminé. Coût IA estimé : ${meter.usage.costUsd.toFixed(3)} $.`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("error", "échec", msg);
    repo.updateRun(runId, { status: "error", finished_at: nowIso(), usage: meter.usage, stats });
  }
}

// --------------------------------------------------------------------------

export function evaluateTests(settings: Settings, log: Log, force = false) {
  const ended: { idea: Idea; test: Test; verdict: keyof typeof VERDICT_LABEL; reason: string }[] = [];
  const live = repo.listTests("live");
  for (const test of live) {
    const metrics = computeMetrics(test);
    if (!force && Date.parse(test.ends_at) > Date.now()) {
      repo.updateTest(test.id, { result: metrics });
      continue;
    }
    const { verdict, reason } = decide(metrics, settings);
    repo.updateTest(test.id, { status: "ended", verdict, verdict_note: reason, result: metrics });
    repo.updateIdea(test.idea_id, { status: VERDICT_TO_STATUS[verdict], decision_note: reason, decided_at: nowIso() });
    const idea = repo.getIdea(test.idea_id)!;
    ended.push({ idea, test, verdict, reason });
    log(verdict === "winner" ? "success" : "info", "verdict", `« ${idea.title} » → ${VERDICT_LABEL[verdict]}. ${reason}`);
  }
  if (!live.length) log("info", "verdict", "Aucun test en cours à évaluer.");
  return ended;
}

async function collect(settings: Settings, log: Log): Promise<number> {
  const enabled = (Object.keys(SOURCES) as SourceId[]).filter((s) => settings.sources[s]);
  const results = await Promise.allSettled(enabled.map((s) => SOURCES[s].fetch()));
  let added = 0;
  results.forEach((r, i) => {
    const label = SOURCES[enabled[i]].label;
    if (r.status === "fulfilled") {
      const n = repo.insertSignals(r.value);
      added += n;
      log("info", "collecte", `${label} : ${r.value.length} signaux lus, ${n} nouveaux.`);
    } else {
      log("warn", "collecte", `${label} indisponible (${r.reason instanceof Error ? r.reason.message : r.reason}).`);
    }
  });
  return added;
}

async function ideate(runId: number, settings: Settings, mode: Run["mode"], meter: UsageMeter, log: Log): Promise<Idea[]> {
  const signals = repo.freshSignals(60);
  const past = repo.pastIdeaTitles();
  log("info", "idéation", `${signals.length} signaux retenus, ${past.length} idées passées à éviter.`);

  let raw: AiIdea[] = [];
  let origin: Idea["origin"] = mode;
  if (mode === "ai") {
    try {
      raw = await aiIdeate(signals, past, settings, meter);
      log("info", "idéation", `Claude a proposé ${raw.length} idées.`);
    } catch (err) {
      log("warn", "idéation", `Échec de l'IA (${err instanceof Error ? err.message : err}) : repli sur le mode hors-ligne.`);
    }
  }
  if (!raw.length) {
    raw = heuristicIdeate(signals, past, settings);
    origin = "heuristic";
    log("info", "idéation", `${raw.length} idées générées par règles.`);
  }

  const bank = repo.listIdeas({ status: "candidate", limit: 400 });
  const ideas = raw.map((r) => {
    // Une idée déjà en banque qui revient est un signal de constance : on réutilise la fiche existante.
    const known = bank.find((b) => b.title === r.title || similarity(b.title, r.title) >= 0.6);
    if (known) {
      log("info", "notation", `« ${r.title} » est déjà en banque (proposée à nouveau).`);
      return known;
    }
    const base = totalScore(r.scores, settings.weights);
    const { penalty, closest } = noveltyPenalty(r.title, past);
    const total = Math.max(0, Math.round((base - penalty) * 10) / 10);
    if (penalty) log("warn", "notation", `« ${r.title} » ressemble à « ${closest} » : −${penalty} pts.`);
    return repo.insertIdea({
      title: r.title,
      pitch: r.pitch,
      problem: r.problem,
      target: r.target,
      solution: r.solution,
      family: r.family,
      monetization: r.monetization,
      price_eur: r.price_eur,
      evidence: r.evidence_signal_ids,
      scores: r.scores,
      total,
      rationale: r.rationale,
      risks: r.risks,
      first_steps: r.first_steps,
      keywords: r.keywords,
      status: "candidate",
      origin,
      run_id: runId,
    });
  });
  repo.markSignalsUsed([...new Set(raw.flatMap((r) => r.evidence_signal_ids))]);
  return [...new Map(ideas.map((i) => [i.id, i])).values()].sort((a, b) => b.total - a.total);
}

/** Recherche de marché (optionnelle) puis création de la page de test et du kit de diffusion. */
export async function launchTest(idea: Idea, settings: Settings, mode: Run["mode"], meter: UsageMeter, log: Log): Promise<Test> {
  repo.updateIdea(idea.id, { status: "testing" });
  if (mode === "ai" && settings.webResearch) {
    try {
      const research = await aiResearch(idea, settings, meter);
      if (research) {
        repo.updateIdea(idea.id, { research });
        idea = repo.getIdea(idea.id)!;
        log("info", "recherche", `Étude de concurrence faite (${meter.usage.webSearches} recherche(s) web).`);
      }
    } catch (err) {
      log("warn", "recherche", `Recherche web impossible : ${err instanceof Error ? err.message : err}`);
    }
  }

  let kit: Awaited<ReturnType<typeof aiTestKit>> | null = null;
  if (mode === "ai") {
    try {
      kit = await aiTestKit(idea, settings, meter);
    } catch (err) {
      log("warn", "page de test", `Échec de l'IA (${err instanceof Error ? err.message : err}) : page générée par modèle.`);
    }
  }
  kit ??= heuristicTestKit(idea, settings.siteUrl);

  const started = nowIso();
  const test = repo.createTest({
    idea_id: idea.id,
    slug: idea.slug,
    started_at: started,
    ends_at: addDays(started, settings.testDays),
    landing: kit.landing,
    distribution: kit.distribution,
  });
  log("success", "page de test", `Page en ligne : ${settings.siteUrl.replace(/\/$/, "")}/t/${test.slug} (verdict dans ${settings.testDays} jours).`);
  return test;
}

async function writeJournal(
  settings: Settings,
  mode: Run["mode"],
  meter: UsageMeter,
  log: Log,
  ended: { idea: Idea; test: Test; verdict: keyof typeof VERDICT_LABEL; reason: string }[],
) {
  const day = dayOf();
  const obj = objectiveStatus(settings);
  const todays = repo
    .listIdeas({ status: ["testing"] })
    .filter((i) => dayOf(i.created_at) === day)
    .sort((a, b) => b.total - a.total);
  const live = repo.listTests("live").filter((t) => dayOf(t.started_at) !== day);
  const base = settings.siteUrl.replace(/\/$/, "");

  let title: string;
  let body: string;
  const fallback = () =>
    heuristicJournal({ dayNumber: obj.dayNumber, ideas: todays, ended: ended.map((e) => ({ idea: e.idea, verdict: VERDICT_LABEL[e.verdict], reason: e.reason })), liveCount: obj.liveTests, revenue30: obj.revenue30, target: obj.targetMonthly });

  if (mode === "ai") {
    const context = [
      `Jour ${obj.dayNumber} sur ${obj.daysTotal} du défi. ${obj.phaseLabel} : ${obj.phaseGoal}`,
      `Objectif : ${obj.targetMonthly} €/mois. Revenus des 30 derniers jours : ${obj.revenue30} €. Cumul : ${obj.revenueTotal} €.`,
      `Tests publiés au total : ${obj.testsTotal}. Idées avec signal : ${obj.signals}. Gagnantes : ${obj.winners}.`,
      ``,
      `Idée(s) lancée(s) aujourd'hui :`,
      ...todays.map((i) => `- [id ${i.id}] ${i.title} — ${i.pitch} (score ${i.total}/100, famille ${family(i.family).label}, prix ${i.price_eur} €). Raison : ${i.rationale}${i.research ? `\n  Étude de marché : ${i.research.replace(/\n+/g, " ").slice(0, 600)}` : ""}\n  Lien du test : ${base}/t/${i.slug}`),
      ``,
      `Tests terminés aujourd'hui :`,
      ...(ended.length
        ? ended.map((e) => {
            const m = e.test.result ?? computeMetrics(e.test);
            return `- [id ${e.idea.id}] ${e.idea.title} → ${VERDICT_LABEL[e.verdict]}. ${e.reason} (vues ${m.views}, clics ${m.ctas}, emails ${m.signups}, précommandes ${m.preorders})`;
          })
        : ["- aucun"]),
      ``,
      `Tests encore en cours :`,
      ...(live.length
        ? live.map((t) => {
            const m = computeMetrics(t);
            return `- ${t.landing.product_name} : ${m.views} vues, ${m.signups} emails, J+${daysBetween(dayOf(t.started_at), day)}`;
          })
        : ["- aucun"]),
    ].join("\n");
    try {
      const j = await aiJournal(context, settings, meter);
      title = j.title;
      body = j.body_markdown;
      for (const l of j.lessons) {
        const e = ended.find((x) => x.idea.id === l.idea_id);
        if (e) repo.updateTest(e.test.id, { verdict_note: `${e.reason}\n\nLeçon : ${l.lesson}` });
      }
    } catch (err) {
      log("warn", "journal", `Échec de l'IA (${err instanceof Error ? err.message : err}) : journal généré par modèle.`);
      ({ title, body_markdown: body } = fallback());
    }
  } else {
    ({ title, body_markdown: body } = fallback());
  }

  repo.upsertJournal({ day, title, body, idea_id: todays[0]?.id ?? null });
  log("success", "journal", `Entrée publiée : « ${title} ».`);

  const url = `${base}/journal/${day}`;
  if (settings.notifyDiscord) {
    try {
      const ok = await notifyDiscord({
        title: `🧪 ${title}`,
        description: body.slice(0, 1500),
        url,
        fields: [
          ...todays.slice(0, 1).map((i) => ({ name: "Page de test", value: `${base}/t/${i.slug}` })),
          { name: "Revenus 30 j", value: `${obj.revenue30} € / ${obj.targetMonthly} €` },
          ...ended.map((e) => ({ name: e.idea.title, value: VERDICT_LABEL[e.verdict] })),
        ],
      });
      if (ok) log("info", "notification", "Résumé envoyé sur Discord.");
    } catch (err) {
      log("warn", "notification", `Discord : ${err instanceof Error ? err.message : err}`);
    }
  }
  if (settings.notifyEmail) {
    try {
      const sent = await emailJournal(settings, { title, body, url });
      if (sent) log("info", "notification", `Journal envoyé à ${sent} abonné(s).`);
    } catch (err) {
      log("warn", "notification", `Email : ${err instanceof Error ? err.message : err}`);
    }
  }
}

/** Lance manuellement un test pour une idée candidate (depuis la banque d'idées). */
export async function launchCandidate(ideaId: number): Promise<Test> {
  const idea = repo.getIdea(ideaId);
  if (!idea) throw new Error("Idée introuvable.");
  const existing = repo.getTestForIdea(ideaId);
  if (existing) return existing;
  const settings = getSettings();
  const mode = aiAvailable() ? "ai" : "heuristic";
  const meter = new UsageMeter(settings.model);
  const logs: string[] = [];
  return launchTest(idea, settings, mode, meter, (_l, step, msg) => logs.push(`${step}: ${msg}`));
}
