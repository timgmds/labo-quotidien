import { db } from "./db";
import type { CriterionId, FamilyId, SourceId } from "./types";

export const MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 — le plus fin", input: 4, output: 20 },
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 — équilibré", input: 2, output: 10 },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 — très économique", input: 0.1, output: 0.5 },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];
export type Effort = "low" | "medium" | "high";

export interface Settings {
  brandName: string;
  tagline: string;
  siteUrl: string;
  autopilot: boolean;
  runHour: number;
  model: ModelId;
  effort: Effort;
  webResearch: boolean;
  candidatesPerRun: number;
  market: string;
  constraints: string;
  focusFamilies: FamilyId[];
  testDays: number;
  minViews: number;
  signalRate: number;
  winnerRate: number;
  ctaSignalRate: number;
  weights: Record<CriterionId, number>;
  sources: Record<SourceId, boolean>;
  objectiveMonthly: number;
  objectiveDays: number;
  objectiveStart: string | null;
  maxWeeklyHours: number;
  notifyDiscord: boolean;
  notifyEmail: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  brandName: "Le Labo Quotidien",
  tagline: "Une idée de revenu passif testée chaque jour, en public.",
  siteUrl: process.env.LABO_SITE_URL || "http://localhost:3000",
  autopilot: true,
  runHour: 7,
  model: "claude-opus-5-5",
  effort: "medium",
  webResearch: true,
  candidatesPerRun: 6,
  market: "France et francophonie",
  constraints: "Une seule personne, moins de 50 € de budget de test, aucun stock, aucun appel client, testable en 24 h.",
  focusFamilies: [],
  testDays: 7,
  minViews: 40,
  signalRate: 5,
  winnerRate: 12,
  ctaSignalRate: 15,
  weights: { demand: 3, test_cost: 2, passivity: 3, time_to_money: 2, competition: 1 },
  sources: { hn: true, reddit: true, trends: true, producthunt: true, github: true, evergreen: true },
  objectiveMonthly: 1000,
  objectiveDays: 180,
  objectiveStart: null,
  maxWeeklyHours: 5,
  notifyDiscord: true,
  notifyEmail: false,
};

export function getSettings(): Settings {
  const rows = db().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const stored: Record<string, unknown> = {};
  for (const r of rows) {
    try {
      stored[r.key] = JSON.parse(r.value);
    } catch {
      /* valeur corrompue : on garde le défaut */
    }
  }
  const merged = { ...DEFAULT_SETTINGS, ...stored } as Settings;
  merged.weights = { ...DEFAULT_SETTINGS.weights, ...(stored.weights as object) };
  merged.sources = { ...DEFAULT_SETTINGS.sources, ...(stored.sources as object) };
  return merged;
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const stmt = db().prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  const tx = db().transaction((entries: [string, unknown][]) => {
    for (const [k, v] of entries) stmt.run(k, JSON.stringify(v));
  });
  tx(Object.entries(patch).filter(([, v]) => v !== undefined));
  return getSettings();
}

export function priceOf(model: string) {
  return MODELS.find((m) => m.id === model) ?? MODELS[0];
}
