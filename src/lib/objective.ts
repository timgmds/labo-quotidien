import { db } from "./db";
import type { Settings } from "./settings";
import { dayOf, daysBetween } from "./utils";

export interface Milestone {
  id: string;
  label: string;
  dueDay: number;
  current: number;
  target: number;
  unit: "tests" | "idées" | "€";
  done: boolean;
}

export interface ObjectiveStatus {
  startDay: string;
  dayNumber: number;
  daysTotal: number;
  daysLeft: number;
  phase: 1 | 2 | 3 | 4;
  phaseLabel: string;
  phaseGoal: string;
  revenue30: number;
  recurring30: number;
  revenueTotal: number;
  targetMonthly: number;
  testsTotal: number;
  liveTests: number;
  signals: number;
  winners: number;
  milestones: Milestone[];
  alerts: { level: "warn" | "critical" | "good"; text: string }[];
  revenueByMonth: { month: string; euros: number }[];
}

export function objectiveStatus(s: Settings): ObjectiveStatus {
  const conn = db();
  const firstRun = (conn.prepare("SELECT MIN(day) AS d FROM runs").get() as { d: string | null }).d;
  const startDay = s.objectiveStart ?? firstRun ?? dayOf();
  const today = dayOf();
  const dayNumber = Math.max(1, daysBetween(startDay, today) + 1);
  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();

  const sum = (sql: string, ...args: unknown[]) => ((conn.prepare(sql).get(...args) as { s: number | null }).s ?? 0) / 100;
  const revenue30 = sum("SELECT SUM(amount_cents) AS s FROM revenue WHERE occurred_at >= ?", since30);
  const recurring30 = sum("SELECT SUM(amount_cents) AS s FROM revenue WHERE occurred_at >= ? AND recurring = 1", since30);
  const revenueTotal = sum("SELECT SUM(amount_cents) AS s FROM revenue");

  const count = (sql: string) => (conn.prepare(sql).get() as { n: number }).n;
  const testsTotal = count("SELECT COUNT(*) AS n FROM tests");
  const liveTests = count("SELECT COUNT(*) AS n FROM tests WHERE status = 'live'");
  const signals = count("SELECT COUNT(*) AS n FROM ideas WHERE status IN ('signal', 'winner')");
  const winners = count("SELECT COUNT(*) AS n FROM ideas WHERE status = 'winner'");

  const p1 = Math.round(s.objectiveDays / 6); // 30 j sur 180
  const p2 = Math.round(s.objectiveDays / 2); // 90 j sur 180
  const milestones: Milestone[] = [
    { id: "tests", label: `${p1} tests publiés`, dueDay: p1, current: testsTotal, target: p1, unit: "tests", done: testsTotal >= p1 },
    { id: "signals", label: "3 idées avec un signal", dueDay: p1, current: signals, target: 3, unit: "idées", done: signals >= 3 },
    { id: "first100", label: "100 € de ventes cumulées", dueDay: p2, current: revenueTotal, target: 100, unit: "€", done: revenueTotal >= 100 },
    {
      id: "monthly",
      label: `${s.objectiveMonthly} € sur 30 jours glissants`,
      dueDay: s.objectiveDays,
      current: revenue30,
      target: s.objectiveMonthly,
      unit: "€",
      done: revenue30 >= s.objectiveMonthly,
    },
  ];

  const phase: ObjectiveStatus["phase"] = dayNumber <= p1 ? 1 : dayNumber <= p2 ? 2 : dayNumber <= s.objectiveDays ? 3 : 4;
  const phases = {
    1: { label: "Phase 1 — Tester en masse", goal: `Publier ${p1} tests et repérer 3 idées avec un signal.` },
    2: { label: "Phase 2 — Valider", goal: "Construire la version minimale des meilleures idées et atteindre 100 € de ventes." },
    3: { label: "Phase 3 — Développer", goal: `Miser sur le gagnant et atteindre ${s.objectiveMonthly} €/mois pour moins de ${s.maxWeeklyHours} h/semaine.` },
    4: { label: "Bilan", goal: "Le défi est terminé : faire le bilan et décider de la suite." },
  } as const;

  const alerts: ObjectiveStatus["alerts"] = [];
  if (phase >= 3 && revenueTotal === 0) {
    alerts.push({
      level: "critical",
      text: `Règle d'arrêt : ${p2} jours sans aucune vente. On ne continue pas à l'aveugle — revoir les sources, les familles d'idées ou le canal d'acquisition.`,
    });
  }
  const expectedTests = Math.min(dayNumber, p1);
  if (phase === 1 && testsTotal < expectedTests - 2) {
    alerts.push({ level: "warn", text: `Retard : ${testsTotal} tests publiés pour ${expectedTests} attendus à ce stade.` });
  }
  if (liveTests > 0) {
    const noTraffic = count(
      "SELECT COUNT(*) AS n FROM tests t WHERE t.status = 'live' AND t.started_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 day') AND NOT EXISTS (SELECT 1 FROM events e WHERE e.test_id = t.id)",
    );
    if (noTraffic) alerts.push({ level: "warn", text: `${noTraffic} test(s) en ligne depuis plus de 48 h sans aucune visite : publie leur kit de diffusion.` });
  }
  if (winners > 0 && phase <= 2) alerts.push({ level: "good", text: `${winners} idée(s) gagnante(s) : c'est le moment de construire la version minimale.` });

  const revenueByMonth = (
    conn
      .prepare("SELECT substr(occurred_at, 1, 7) AS month, SUM(amount_cents) AS s FROM revenue GROUP BY month ORDER BY month")
      .all() as { month: string; s: number }[]
  ).map((r) => ({ month: r.month, euros: r.s / 100 }));

  return {
    startDay,
    dayNumber,
    daysTotal: s.objectiveDays,
    daysLeft: Math.max(0, s.objectiveDays - dayNumber),
    phase,
    phaseLabel: phases[phase].label,
    phaseGoal: phases[phase].goal,
    revenue30,
    recurring30,
    revenueTotal,
    targetMonthly: s.objectiveMonthly,
    testsTotal,
    liveTests,
    signals,
    winners,
    milestones,
    alerts,
    revenueByMonth,
  };
}
