import { eventsForTest, revenueForIdea } from "./repo";
import type { Settings } from "./settings";
import type { IdeaStatus, Test, TestMetrics, Verdict, VariantMetrics } from "./types";
import { dayOf } from "./utils";

const empty = (): VariantMetrics => ({ views: 0, ctas: 0, signups: 0, preorders: 0 });

export function computeMetrics(test: Test): TestMetrics {
  const events = eventsForTest(test.id);
  const total = empty();
  const byVariant = { A: empty(), B: empty() };
  const channels = new Map<string, { views: number; signups: number }>();
  const daily = new Map<string, { views: number; signups: number }>();

  const key = { view: "views", cta: "ctas", signup: "signups", preorder: "preorders" } as const;
  for (const e of events) {
    const k = key[e.type];
    if (!k) continue;
    total[k]++;
    byVariant[e.variant === "B" ? "B" : "A"][k]++;
    if (e.type === "view" || e.type === "signup") {
      const ch = channels.get(e.channel) ?? { views: 0, signups: 0 };
      const d = dayOf(e.created_at);
      const dd = daily.get(d) ?? { views: 0, signups: 0 };
      if (e.type === "view") {
        ch.views++;
        dd.views++;
      } else {
        ch.signups++;
        dd.signups++;
      }
      channels.set(e.channel, ch);
      daily.set(d, dd);
    }
  }

  // Série quotidienne continue du début du test à aujourd'hui (ou à la fin du test).
  const series: TestMetrics["daily"] = [];
  const endMs = Math.min(Date.now(), Date.parse(test.ends_at));
  for (let t = Date.parse(test.started_at); t <= endMs + 1; t += 86400_000) {
    const d = dayOf(new Date(t));
    if (series.at(-1)?.date === d) continue;
    series.push({ date: d, ...(daily.get(d) ?? { views: 0, signups: 0 }) });
  }

  return {
    ...total,
    signupRate: total.views ? total.signups / total.views : 0,
    ctaRate: total.views ? total.ctas / total.views : 0,
    revenueCents: revenueForIdea(test.idea_id),
    byVariant,
    byChannel: [...channels.entries()].map(([channel, v]) => ({ channel, ...v })).sort((a, b) => b.views - a.views),
    daily: series,
  };
}

export function decide(m: TestMetrics, s: Settings): { verdict: Verdict; reason: string } {
  const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")} %`;
  if (m.preorders > 0 || m.revenueCents > 0) {
    return { verdict: "winner", reason: `${m.preorders || 1} précommande(s) payée(s) : quelqu'un a sorti sa carte bancaire.` };
  }
  if (m.views < s.minViews) {
    return {
      verdict: "inconclusive",
      reason: `Seulement ${m.views} visite(s) pour un minimum de ${s.minViews} : trafic insuffisant pour conclure.`,
    };
  }
  if (m.signupRate * 100 >= s.winnerRate) {
    return { verdict: "winner", reason: `${pct(m.signupRate)} des visiteurs ont laissé leur email (seuil gagnant : ${s.winnerRate} %).` };
  }
  if (m.signupRate * 100 >= s.signalRate) {
    return { verdict: "signal", reason: `${pct(m.signupRate)} d'inscriptions (seuil signal : ${s.signalRate} %). À creuser.` };
  }
  if (m.ctaRate * 100 >= s.ctaSignalRate) {
    return {
      verdict: "signal",
      reason: `${pct(m.ctaRate)} des visiteurs ont cliqué sur l'offre (seuil : ${s.ctaSignalRate} %), mais peu d'emails : le prix ou la promesse est à retravailler.`,
    };
  }
  return {
    verdict: "dead",
    reason: `${pct(m.signupRate)} d'inscriptions et ${pct(m.ctaRate)} de clics sur ${m.views} visites : pas de signal.`,
  };
}

export const VERDICT_TO_STATUS: Record<Verdict, IdeaStatus> = {
  winner: "winner",
  signal: "signal",
  dead: "dead",
  inconclusive: "archived",
};

/** Test z de deux proportions sur le taux d'inscription A vs B. */
export function abTest(m: TestMetrics): { leader: "A" | "B" | null; lift: number; confidence: number } {
  const a = m.byVariant.A;
  const b = m.byVariant.B;
  if (a.views < 5 || b.views < 5) return { leader: null, lift: 0, confidence: 0 };
  const pa = a.signups / a.views;
  const pb = b.signups / b.views;
  const p = (a.signups + b.signups) / (a.views + b.views);
  const se = Math.sqrt(p * (1 - p) * (1 / a.views + 1 / b.views));
  if (!se) return { leader: null, lift: 0, confidence: 0 };
  const z = (pb - pa) / se;
  const confidence = 2 * normalCdf(Math.abs(z)) - 1;
  const leader = pb === pa ? null : pb > pa ? "B" : "A";
  const base = leader === "B" ? pa : pb;
  const lift = base ? Math.abs(pb - pa) / base : 0;
  return { leader, lift, confidence };
}

function normalCdf(x: number): number {
  // Approximation d'Abramowitz & Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * x);
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return 1 - p;
}
