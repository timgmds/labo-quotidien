/**
 * Crée une base de démonstration (data/demo.db) qui simule 3 semaines de labo :
 * idées, tests, trafic, inscriptions, verdicts, journal et une première vente.
 * Ta vraie base (data/labo.db) n'est pas touchée.
 *
 *   npm run demo        puis   npm run dev:demo
 */
import path from "node:path";

const DEMO_DB = path.join(process.cwd(), "data", "demo.db");
process.env.LABO_DB_PATH = DEMO_DB;

async function main() {
  const { db } = await import("../src/lib/db");
  // On vide les tables plutôt que de supprimer le fichier (il peut être ouvert par le serveur de démo).
  db().exec(
    "DELETE FROM events; DELETE FROM leads; DELETE FROM tests; DELETE FROM journal; DELETE FROM revenue; DELETE FROM ideas; DELETE FROM signals; DELETE FROM runs; DELETE FROM subscribers; DELETE FROM settings;",
  );
  const repo = await import("../src/lib/repo");
  const { EVERGREEN } = await import("../src/lib/evergreen");
  const { family } = await import("../src/lib/families");
  const { heuristicTestKit, heuristicJournal } = await import("../src/lib/heuristic");
  const { computeMetrics, decide, VERDICT_TO_STATUS } = await import("../src/lib/metrics");
  const { saveSettings, getSettings } = await import("../src/lib/settings");
  const { totalScore } = await import("../src/lib/scoring");
  const { dayOf, addDays } = await import("../src/lib/utils");

  const DAYS = 21;
  const start = new Date(Date.now() - DAYS * 86400_000);
  saveSettings({ objectiveStart: dayOf(start), autopilot: false, brandName: "Le Labo Quotidien (démo)" });
  const settings = getSettings();

  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Qualité intrinsèque de chaque idée (probabilité d'inscription) : la plupart sont faibles, quelques-unes accrochent.
  const quality = [0.02, 0.03, 0.01, 0.15, 0.03, 0.04, 0.02, 0.0, 0.02, 0.06, 0.13, 0.03, 0.02, 0.01, 0.04, 0.02, 0.02, 0.03, 0.05, 0.11, 0.04];

  const ins = db().prepare("INSERT INTO events (test_id, type, variant, visitor, channel, created_at) VALUES (?, ?, ?, ?, ?, ?)");
  const insLead = db().prepare("INSERT OR IGNORE INTO leads (test_id, email, variant, channel, created_at) VALUES (?, ?, ?, ?, ?)");
  const channels = ["reddit", "linkedin", "x", "communaute", "direct"];

  for (let d = 0; d < DAYS; d++) {
    const at = new Date(start.getTime() + d * 86400_000 + 7 * 3600_000).toISOString();
    const day = dayOf(at);
    const runId = Number(
      db().prepare("INSERT INTO runs (started_at, finished_at, status, trigger, mode, day, log, usage, stats) VALUES (?, ?, 'success', 'cron', 'heuristic', ?, '[]', ?, '{}')")
        .run(at, at, day, JSON.stringify({ calls: 4, inputTokens: 21000, outputTokens: 9000, webSearches: 3, costUsd: 0.29 })).lastInsertRowid,
    );
    const e = EVERGREEN[d % EVERGREEN.length];
    const f = family(e.family);
    const scores = {
      demand: Math.min(10, f.baseline.demand + Math.round(rand() * 2)),
      test_cost: f.baseline.test_cost,
      passivity: f.baseline.passivity,
      time_to_money: f.baseline.time_to_money,
      competition: Math.max(0, f.baseline.competition - Math.round(rand() * 2)),
    };
    const idea = repo.insertIdea({
      title: e.title, pitch: e.pitch, problem: e.problem, target: e.target, solution: e.solution, family: e.family,
      monetization: f.monetization, price_eur: e.price, evidence: [], scores, total: totalScore(scores, settings.weights),
      rationale: "Besoin récurrent et documenté (données de démonstration).", risks: ["Concurrence sur les mots-clés principaux"],
      first_steps: ["Publier la page", "Diffuser dans 3 communautés"], keywords: e.keywords, status: "testing", origin: "heuristic", run_id: runId,
    });
    db().prepare("UPDATE ideas SET created_at = ? WHERE id = ?").run(at, idea.id);
    db().prepare("UPDATE runs SET idea_id = ? WHERE id = ?").run(idea.id, runId);
    const kit = heuristicTestKit(idea, settings.siteUrl);
    const test = repo.createTest({ idea_id: idea.id, slug: idea.slug, started_at: at, ends_at: addDays(at, settings.testDays), landing: kit.landing, distribution: kit.distribution });

    // Trafic simulé jusqu'à aujourd'hui (ou la fin du test)
    const q = quality[d % quality.length];
    const lastDay = Math.min(settings.testDays, DAYS - d);
    let v = 0;
    for (let k = 0; k < lastDay; k++) {
      const visits = Math.round((k === 0 ? 25 : 12) * (0.4 + rand()));
      for (let n = 0; n < visits; n++) {
        const t = new Date(Date.parse(at) + k * 86400_000 + rand() * 80000_000).toISOString();
        if (Date.parse(t) > Date.now()) continue;
        const variant = rand() < 0.5 ? "A" : "B";
        const ch = channels[Math.floor(rand() * channels.length)];
        const vid = `demo-${test.id}-${v++}`;
        ins.run(test.id, "view", variant, vid, ch, t);
        const boost = variant === "B" ? 1.3 : 1;
        if (rand() < q * 2.2 * boost) ins.run(test.id, "cta", variant, vid, ch, t);
        if (rand() < q * boost) {
          ins.run(test.id, "signup", variant, vid, ch, t);
          insLead.run(test.id, `${vid}@exemple.fr`, variant, ch, t);
        }
      }
    }

    // Une vraie précommande sur la meilleure idée
    if (q >= 0.15) {
      repo.addRevenue({ idea_id: idea.id, amount_cents: e.price * 100 * 3, source: "stripe", note: "3 précommandes (démo)", occurred_at: addDays(at, 3) });
      ins.run(test.id, "preorder", "B", "demo-preorder", "reddit", addDays(at, 3));
    }

    // Verdict si le test est terminé
    const t2 = repo.getTest(test.id)!;
    const metrics = computeMetrics(t2);
    if (Date.parse(t2.ends_at) <= Date.now()) {
      const { verdict, reason } = decide(metrics, settings);
      repo.updateTest(test.id, { status: "ended", verdict, verdict_note: reason, result: metrics });
      repo.updateIdea(idea.id, { status: VERDICT_TO_STATUS[verdict], decision_note: reason, decided_at: t2.ends_at });
    } else {
      repo.updateTest(test.id, { result: metrics });
    }

    const j = heuristicJournal({ dayNumber: d + 1, ideas: [repo.getIdea(idea.id)!], ended: [], liveCount: 0, revenue30: 0, target: settings.objectiveMonthly });
    repo.upsertJournal({ day, title: j.title, body: j.body_markdown, idea_id: idea.id });
  }

  for (const email of ["lea@exemple.fr", "karim@exemple.fr", "sophie@exemple.fr"]) repo.addSubscriber(email, "démo");
  console.log(`Base de démo créée : ${DEMO_DB}\nLance « npm run dev:demo » puis ouvre http://localhost:3000`);
}

void main();
