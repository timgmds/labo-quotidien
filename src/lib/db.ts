import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  trigger TEXT NOT NULL,
  mode TEXT NOT NULL,
  day TEXT NOT NULL,
  log TEXT NOT NULL DEFAULT '[]',
  usage TEXT NOT NULL DEFAULT '{}',
  stats TEXT NOT NULL DEFAULT '{}',
  idea_id INTEGER
);
CREATE INDEX IF NOT EXISTS runs_day ON runs(day);

CREATE TABLE IF NOT EXISTS signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT,
  content TEXT,
  popularity REAL NOT NULL DEFAULT 0,
  collected_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  UNIQUE(source, external_id)
);

CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  pitch TEXT NOT NULL,
  problem TEXT NOT NULL,
  target TEXT NOT NULL,
  solution TEXT NOT NULL,
  family TEXT NOT NULL,
  monetization TEXT NOT NULL,
  price_eur REAL NOT NULL,
  evidence TEXT NOT NULL DEFAULT '[]',
  scores TEXT NOT NULL,
  total REAL NOT NULL,
  rationale TEXT NOT NULL,
  risks TEXT NOT NULL DEFAULT '[]',
  first_steps TEXT NOT NULL DEFAULT '[]',
  keywords TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  origin TEXT NOT NULL,
  research TEXT,
  decision_note TEXT,
  run_id INTEGER,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS ideas_status ON ideas(status);

CREATE TABLE IF NOT EXISTS tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idea_id INTEGER NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  landing TEXT NOT NULL,
  distribution TEXT NOT NULL,
  payment_link TEXT,
  verdict TEXT,
  verdict_note TEXT,
  result TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  variant TEXT NOT NULL,
  visitor TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'direct',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_test ON events(test_id, type);

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  variant TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'direct',
  created_at TEXT NOT NULL,
  UNIQUE(test_id, email)
);

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL DEFAULT 'site',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revenue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  idea_id INTEGER REFERENCES ideas(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL,
  source TEXT NOT NULL,
  recurring INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  external_id TEXT UNIQUE,
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  idea_id INTEGER REFERENCES ideas(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);
`;

declare global {
  var __laboDb: Database.Database | undefined;
}

export function dbPath(): string {
  return process.env.LABO_DB_PATH || path.join(process.cwd(), "data", "labo.db");
}

export function db(): Database.Database {
  if (globalThis.__laboDb) return globalThis.__laboDb;
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const conn = new Database(file);
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  conn.pragma("busy_timeout = 5000");
  conn.exec(SCHEMA);
  globalThis.__laboDb = conn;
  return conn;
}

export function json<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
