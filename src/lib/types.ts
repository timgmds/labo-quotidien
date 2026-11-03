export type FamilyId =
  | "digital-product"
  | "micro-tool"
  | "programmatic-seo"
  | "directory"
  | "browser-extension"
  | "micro-saas"
  | "digital-assets"
  | "affiliate"
  | "newsletter"
  | "data-api"
  | "print-on-demand"
  | "mini-course";

export type CriterionId = "demand" | "test_cost" | "passivity" | "time_to_money" | "competition";

export type Scores = Record<CriterionId, number>;

export type IdeaStatus = "candidate" | "testing" | "signal" | "winner" | "dead" | "archived";

export type Verdict = "winner" | "signal" | "dead" | "inconclusive";

export type SourceId = "hn" | "reddit" | "trends" | "producthunt" | "github" | "evergreen";

export interface Signal {
  id: number;
  source: SourceId;
  external_id: string;
  title: string;
  url: string | null;
  content: string | null;
  popularity: number;
  collected_at: string;
  used: number;
}

export type NewSignal = Omit<Signal, "id" | "collected_at" | "used">;

export interface Idea {
  id: number;
  slug: string;
  title: string;
  pitch: string;
  problem: string;
  target: string;
  solution: string;
  family: FamilyId;
  monetization: string;
  price_eur: number;
  evidence: number[];
  scores: Scores;
  total: number;
  rationale: string;
  risks: string[];
  first_steps: string[];
  keywords: string[];
  status: IdeaStatus;
  origin: "ai" | "heuristic" | "manual";
  research: string | null;
  decision_note: string | null;
  run_id: number | null;
  created_at: string;
  decided_at: string | null;
}

export type NewIdea = Omit<
  Idea,
  "id" | "slug" | "status" | "research" | "decision_note" | "created_at" | "decided_at" | "total"
>;

export interface LandingContent {
  product_name: string;
  headline_a: string;
  headline_b: string;
  subheadline: string;
  bullets: { title: string; text: string }[];
  deliverables: string[];
  price_eur: number;
  anchor_price_eur: number | null;
  cta_label: string;
  faq: { q: string; a: string }[];
  accent: AccentId;
}

export type AccentId = "emerald" | "indigo" | "amber" | "rose" | "sky" | "violet";

export interface DistributionKit {
  communities: { name: string; url: string | null; why: string }[];
  reddit_post: { title: string; body: string };
  x_thread: string[];
  linkedin_post: string;
  ad: { headline: string; description: string; keywords: string[] };
  seo_keywords: string[];
  build_plan: string[];
}

export interface Test {
  id: number;
  idea_id: number;
  slug: string;
  status: "live" | "ended";
  started_at: string;
  ends_at: string;
  landing: LandingContent;
  distribution: DistributionKit;
  payment_link: string | null;
  verdict: Verdict | null;
  verdict_note: string | null;
  result: TestMetrics | null;
}

export interface VariantMetrics {
  views: number;
  ctas: number;
  signups: number;
  preorders: number;
}

export interface TestMetrics extends VariantMetrics {
  signupRate: number;
  ctaRate: number;
  revenueCents: number;
  byVariant: { A: VariantMetrics; B: VariantMetrics };
  byChannel: { channel: string; views: number; signups: number }[];
  daily: { date: string; views: number; signups: number }[];
}

export interface RunLogEntry {
  t: string;
  level: "info" | "warn" | "error" | "success";
  step: string;
  msg: string;
}

export interface RunUsage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  webSearches: number;
  costUsd: number;
}

export interface Run {
  id: number;
  started_at: string;
  finished_at: string | null;
  status: "running" | "success" | "error";
  trigger: "cron" | "manual" | "cli";
  mode: "ai" | "heuristic";
  day: string;
  log: RunLogEntry[];
  usage: RunUsage;
  idea_id: number | null;
  stats: Record<string, number>;
}

export interface JournalEntry {
  id: number;
  day: string;
  title: string;
  body: string;
  idea_id: number | null;
  created_at: string;
}

export interface RevenueEntry {
  id: number;
  idea_id: number | null;
  amount_cents: number;
  source: string;
  recurring: number;
  note: string | null;
  occurred_at: string;
}
