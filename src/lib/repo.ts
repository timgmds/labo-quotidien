import { db, json } from "./db";
import type {
  DistributionKit,
  Idea,
  IdeaStatus,
  JournalEntry,
  LandingContent,
  NewIdea,
  NewSignal,
  RevenueEntry,
  Run,
  RunLogEntry,
  RunUsage,
  Signal,
  Test,
  TestMetrics,
  Verdict,
} from "./types";
import { nowIso, shortId, slugify } from "./utils";

type Row = Record<string, unknown>;

// ----------------------------------------------------------------------- Runs

const EMPTY_USAGE: RunUsage = { calls: 0, inputTokens: 0, outputTokens: 0, webSearches: 0, costUsd: 0 };

function mapRun(r: Row): Run {
  return {
    ...(r as unknown as Run),
    log: json<RunLogEntry[]>(r.log as string, []),
    usage: { ...EMPTY_USAGE, ...json<Partial<RunUsage>>(r.usage as string, {}) },
    stats: json<Record<string, number>>(r.stats as string, {}),
  };
}

export function createRun(trigger: Run["trigger"], mode: Run["mode"], day: string): number {
  const info = db()
    .prepare("INSERT INTO runs (started_at, status, trigger, mode, day) VALUES (?, 'running', ?, ?, ?)")
    .run(nowIso(), trigger, mode, day);
  return Number(info.lastInsertRowid);
}

export function appendRunLog(id: number, entry: RunLogEntry) {
  db()
    .prepare("UPDATE runs SET log = json_insert(log, '$[#]', json(?)) WHERE id = ?")
    .run(JSON.stringify(entry), id);
}

export function updateRun(id: number, patch: Partial<Pick<Run, "status" | "usage" | "stats" | "idea_id" | "finished_at">>) {
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const [k, v] of Object.entries(patch)) {
    sets.push(`${k} = ?`);
    vals.push(typeof v === "object" && v !== null ? JSON.stringify(v) : v);
  }
  if (!sets.length) return;
  db().prepare(`UPDATE runs SET ${sets.join(", ")} WHERE id = ?`).run(...vals, id);
}

export function getRun(id: number): Run | null {
  const r = db().prepare("SELECT * FROM runs WHERE id = ?").get(id) as Row | undefined;
  return r ? mapRun(r) : null;
}

export function listRuns(limit = 30): Run[] {
  return (db().prepare("SELECT * FROM runs ORDER BY id DESC LIMIT ?").all(limit) as Row[]).map(mapRun);
}

export function runningRun(): Run | null {
  // Un run « running » de plus de 30 minutes est considéré comme planté.
  db()
    .prepare("UPDATE runs SET status = 'error', finished_at = ? WHERE status = 'running' AND started_at < ?")
    .run(nowIso(), new Date(Date.now() - 30 * 60_000).toISOString());
  const r = db().prepare("SELECT * FROM runs WHERE status = 'running' ORDER BY id DESC LIMIT 1").get() as Row | undefined;
  return r ? mapRun(r) : null;
}

export function successfulRunForDay(day: string): Run | null {
  const r = db()
    .prepare("SELECT * FROM runs WHERE day = ? AND status = 'success' ORDER BY id DESC LIMIT 1")
    .get(day) as Row | undefined;
  return r ? mapRun(r) : null;
}

export function totalAiCost(): number {
  const rows = db().prepare("SELECT usage FROM runs").all() as Row[];
  return rows.reduce((s, r) => s + (json<Partial<RunUsage>>(r.usage as string, {}).costUsd ?? 0), 0);
}

// -------------------------------------------------------------------- Signals

export function insertSignals(signals: NewSignal[]): number {
  const stmt = db().prepare(
    `INSERT INTO signals (source, external_id, title, url, content, popularity, collected_at)
     VALUES (@source, @external_id, @title, @url, @content, @popularity, @collected_at)
     ON CONFLICT(source, external_id) DO NOTHING`,
  );
  const now = nowIso();
  let added = 0;
  db().transaction(() => {
    for (const s of signals) added += stmt.run({ ...s, collected_at: now }).changes;
  })();
  return added;
}

/** Signaux frais et non exploités, les plus populaires d'abord, avec un quota par source pour garder de la diversité. */
export function freshSignals(limit = 60, perSource = 14): Signal[] {
  const since = new Date(Date.now() - 10 * 86400_000).toISOString();
  return db()
    .prepare(
      `SELECT * FROM (
         SELECT *, ROW_NUMBER() OVER (PARTITION BY source ORDER BY used ASC, popularity DESC, id DESC) AS rk
         FROM signals WHERE collected_at >= ? OR source = 'evergreen'
       ) WHERE rk <= ? ORDER BY used ASC, popularity DESC LIMIT ?`,
    )
    .all(since, perSource, limit) as Signal[];
}

export function markSignalsUsed(ids: number[]) {
  if (!ids.length) return;
  const stmt = db().prepare("UPDATE signals SET used = 1 WHERE id = ?");
  db().transaction(() => ids.forEach((id) => stmt.run(id)))();
}

export function listSignals(opts: { source?: string; q?: string; limit?: number } = {}): Signal[] {
  const where: string[] = [];
  const vals: unknown[] = [];
  if (opts.source) {
    where.push("source = ?");
    vals.push(opts.source);
  }
  if (opts.q) {
    where.push("(title LIKE ? OR content LIKE ?)");
    vals.push(`%${opts.q}%`, `%${opts.q}%`);
  }
  return db()
    .prepare(`SELECT * FROM signals ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT ?`)
    .all(...vals, opts.limit ?? 200) as Signal[];
}

export function signalsByIds(ids: number[]): Signal[] {
  if (!ids.length) return [];
  return db()
    .prepare(`SELECT * FROM signals WHERE id IN (${ids.map(() => "?").join(",")})`)
    .all(...ids) as Signal[];
}

export function signalCounts(): { source: string; n: number }[] {
  return db().prepare("SELECT source, COUNT(*) AS n FROM signals GROUP BY source ORDER BY n DESC").all() as {
    source: string;
    n: number;
  }[];
}

// ---------------------------------------------------------------------- Ideas

function mapIdea(r: Row): Idea {
  return {
    ...(r as unknown as Idea),
    evidence: json<number[]>(r.evidence as string, []),
    scores: json(r.scores as string, { demand: 0, test_cost: 0, passivity: 0, time_to_money: 0, competition: 0 }),
    risks: json<string[]>(r.risks as string, []),
    first_steps: json<string[]>(r.first_steps as string, []),
    keywords: json<string[]>(r.keywords as string, []),
  };
}

export function insertIdea(idea: NewIdea & { total: number; status: IdeaStatus }): Idea {
  let slug = slugify(idea.title) || "idee";
  if (db().prepare("SELECT 1 FROM ideas WHERE slug = ?").get(slug)) slug = `${slug}-${shortId()}`;
  const info = db()
    .prepare(
      `INSERT INTO ideas (slug, title, pitch, problem, target, solution, family, monetization, price_eur, evidence, scores,
        total, rationale, risks, first_steps, keywords, status, origin, run_id, created_at)
       VALUES (@slug, @title, @pitch, @problem, @target, @solution, @family, @monetization, @price_eur, @evidence, @scores,
        @total, @rationale, @risks, @first_steps, @keywords, @status, @origin, @run_id, @created_at)`,
    )
    .run({
      ...idea,
      slug,
      evidence: JSON.stringify(idea.evidence),
      scores: JSON.stringify(idea.scores),
      risks: JSON.stringify(idea.risks),
      first_steps: JSON.stringify(idea.first_steps),
      keywords: JSON.stringify(idea.keywords),
      created_at: nowIso(),
    });
  return getIdea(Number(info.lastInsertRowid))!;
}

export function updateIdea(id: number, patch: Partial<Pick<Idea, "status" | "research" | "decision_note" | "decided_at">>) {
  const sets = Object.keys(patch).map((k) => `${k} = @${k}`);
  if (!sets.length) return;
  db().prepare(`UPDATE ideas SET ${sets.join(", ")} WHERE id = @id`).run({ ...patch, id });
}

export function getIdea(id: number): Idea | null {
  const r = db().prepare("SELECT * FROM ideas WHERE id = ?").get(id) as Row | undefined;
  return r ? mapIdea(r) : null;
}

export function getIdeaBySlug(slug: string): Idea | null {
  const r = db().prepare("SELECT * FROM ideas WHERE slug = ?").get(slug) as Row | undefined;
  return r ? mapIdea(r) : null;
}

export function listIdeas(opts: { status?: IdeaStatus | IdeaStatus[]; limit?: number; order?: "recent" | "score" } = {}): Idea[] {
  const statuses = opts.status ? (Array.isArray(opts.status) ? opts.status : [opts.status]) : null;
  const where = statuses ? `WHERE status IN (${statuses.map(() => "?").join(",")})` : "";
  const order = opts.order === "score" ? "total DESC" : "id DESC";
  return (
    db()
      .prepare(`SELECT * FROM ideas ${where} ORDER BY ${order} LIMIT ?`)
      .all(...(statuses ?? []), opts.limit ?? 500) as Row[]
  ).map(mapIdea);
}

export function pastIdeaTitles(): string[] {
  return (db().prepare("SELECT title FROM ideas WHERE status != 'candidate' ORDER BY id DESC LIMIT 200").all() as { title: string }[]).map(
    (r) => r.title,
  );
}

export function ideaCounts(): Record<IdeaStatus, number> {
  const out: Record<IdeaStatus, number> = { candidate: 0, testing: 0, signal: 0, winner: 0, dead: 0, archived: 0 };
  for (const r of db().prepare("SELECT status, COUNT(*) AS n FROM ideas GROUP BY status").all() as { status: IdeaStatus; n: number }[]) {
    out[r.status] = r.n;
  }
  return out;
}

// ---------------------------------------------------------------------- Tests

function mapTest(r: Row): Test {
  return {
    ...(r as unknown as Test),
    landing: json<LandingContent>(r.landing as string, {} as LandingContent),
    distribution: json<DistributionKit>(r.distribution as string, {} as DistributionKit),
    result: json<TestMetrics | null>(r.result as string, null),
  };
}

export function createTest(t: {
  idea_id: number;
  slug: string;
  started_at: string;
  ends_at: string;
  landing: LandingContent;
  distribution: DistributionKit;
}): Test {
  let slug = t.slug;
  if (db().prepare("SELECT 1 FROM tests WHERE slug = ?").get(slug)) slug = `${slug}-${shortId()}`;
  const info = db()
    .prepare(
      `INSERT INTO tests (idea_id, slug, status, started_at, ends_at, landing, distribution)
       VALUES (?, ?, 'live', ?, ?, ?, ?)`,
    )
    .run(t.idea_id, slug, t.started_at, t.ends_at, JSON.stringify(t.landing), JSON.stringify(t.distribution));
  return getTest(Number(info.lastInsertRowid))!;
}

export function getTest(id: number): Test | null {
  const r = db().prepare("SELECT * FROM tests WHERE id = ?").get(id) as Row | undefined;
  return r ? mapTest(r) : null;
}

export function getTestBySlug(slug: string): Test | null {
  const r = db().prepare("SELECT * FROM tests WHERE slug = ?").get(slug) as Row | undefined;
  return r ? mapTest(r) : null;
}

export function getTestForIdea(ideaId: number): Test | null {
  const r = db().prepare("SELECT * FROM tests WHERE idea_id = ? ORDER BY id DESC LIMIT 1").get(ideaId) as Row | undefined;
  return r ? mapTest(r) : null;
}

export function listTests(status?: Test["status"]): Test[] {
  const rows = status
    ? db().prepare("SELECT * FROM tests WHERE status = ? ORDER BY id DESC").all(status)
    : db().prepare("SELECT * FROM tests ORDER BY id DESC").all();
  return (rows as Row[]).map(mapTest);
}

export function updateTest(
  id: number,
  patch: Partial<{
    status: Test["status"];
    ends_at: string;
    payment_link: string | null;
    verdict: Verdict | null;
    verdict_note: string | null;
    result: TestMetrics | null;
    landing: LandingContent;
  }>,
) {
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const [k, v] of Object.entries(patch)) {
    sets.push(`${k} = ?`);
    vals.push(typeof v === "object" && v !== null ? JSON.stringify(v) : v);
  }
  if (!sets.length) return;
  db().prepare(`UPDATE tests SET ${sets.join(", ")} WHERE id = ?`).run(...vals, id);
}

// --------------------------------------------------------------------- Events

export type EventType = "view" | "cta" | "signup" | "preorder";

/** Enregistre un événement ; ignore les doublons d'un même visiteur (vue unique par 30 min, CTA unique). */
export function insertEvent(e: { test_id: number; type: EventType; variant: string; visitor: string; channel: string; at?: string }): boolean {
  const at = e.at ?? nowIso();
  if (e.type === "view") {
    const dup = db()
      .prepare("SELECT 1 FROM events WHERE test_id = ? AND type = 'view' AND visitor = ? AND created_at > ?")
      .get(e.test_id, e.visitor, new Date(Date.parse(at) - 30 * 60_000).toISOString());
    if (dup) return false;
  }
  if (e.type === "cta") {
    const dup = db().prepare("SELECT 1 FROM events WHERE test_id = ? AND type = 'cta' AND visitor = ?").get(e.test_id, e.visitor);
    if (dup) return false;
  }
  db()
    .prepare("INSERT INTO events (test_id, type, variant, visitor, channel, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(e.test_id, e.type, e.variant === "B" ? "B" : "A", e.visitor.slice(0, 64), e.channel.slice(0, 40) || "direct", at);
  return true;
}

export function eventsForTest(testId: number): { type: EventType; variant: "A" | "B"; visitor: string; channel: string; created_at: string }[] {
  return db().prepare("SELECT type, variant, visitor, channel, created_at FROM events WHERE test_id = ? ORDER BY id").all(testId) as never;
}

export function totalEvents(type: EventType): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM events WHERE type = ?").get(type) as { n: number }).n;
}

// ---------------------------------------------------------------------- Leads

export function insertLead(l: { test_id: number; email: string; variant: string; channel: string }): boolean {
  const info = db()
    .prepare("INSERT INTO leads (test_id, email, variant, channel, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .run(l.test_id, l.email.toLowerCase(), l.variant === "B" ? "B" : "A", l.channel || "direct", nowIso());
  return info.changes > 0;
}

export function listLeads(testId: number): { email: string; variant: string; channel: string; created_at: string }[] {
  return db().prepare("SELECT email, variant, channel, created_at FROM leads WHERE test_id = ? ORDER BY id DESC").all(testId) as never;
}

export function totalLeads(): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM leads").get() as { n: number }).n;
}

// ---------------------------------------------------------------- Subscribers

export function addSubscriber(email: string, source = "site"): boolean {
  return (
    db()
      .prepare("INSERT INTO subscribers (email, source, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING")
      .run(email.toLowerCase(), source, nowIso()).changes > 0
  );
}

export function listSubscribers(): { email: string; source: string; created_at: string }[] {
  return db().prepare("SELECT email, source, created_at FROM subscribers ORDER BY id DESC").all() as never;
}

// -------------------------------------------------------------------- Revenue

export function addRevenue(r: {
  idea_id: number | null;
  amount_cents: number;
  source: string;
  recurring?: boolean;
  note?: string | null;
  external_id?: string | null;
  occurred_at?: string;
}): boolean {
  const info = db()
    .prepare(
      `INSERT INTO revenue (idea_id, amount_cents, source, recurring, note, external_id, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(external_id) DO NOTHING`,
    )
    .run(r.idea_id, Math.round(r.amount_cents), r.source, r.recurring ? 1 : 0, r.note ?? null, r.external_id ?? null, r.occurred_at ?? nowIso());
  return info.changes > 0;
}

export function deleteRevenue(id: number) {
  db().prepare("DELETE FROM revenue WHERE id = ?").run(id);
}

export function listRevenue(): (RevenueEntry & { idea_title: string | null })[] {
  return db()
    .prepare(
      "SELECT r.*, i.title AS idea_title FROM revenue r LEFT JOIN ideas i ON i.id = r.idea_id ORDER BY r.occurred_at DESC",
    )
    .all() as never;
}

export function revenueForIdea(ideaId: number): number {
  return (db().prepare("SELECT COALESCE(SUM(amount_cents), 0) AS s FROM revenue WHERE idea_id = ?").get(ideaId) as { s: number }).s;
}

// -------------------------------------------------------------------- Journal

export function upsertJournal(e: { day: string; title: string; body: string; idea_id: number | null }) {
  db()
    .prepare(
      `INSERT INTO journal (day, title, body, idea_id, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(day) DO UPDATE SET title = excluded.title, body = excluded.body, idea_id = excluded.idea_id`,
    )
    .run(e.day, e.title, e.body, e.idea_id, nowIso());
}

export function listJournal(limit = 60): JournalEntry[] {
  return db().prepare("SELECT * FROM journal ORDER BY day DESC LIMIT ?").all(limit) as JournalEntry[];
}

export function getJournal(day: string): JournalEntry | null {
  return (db().prepare("SELECT * FROM journal WHERE day = ?").get(day) as JournalEntry | undefined) ?? null;
}
