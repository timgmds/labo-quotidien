export const TZ = process.env.LABO_TIMEZONE || "Europe/Paris";

export function nowIso(): string {
  return new Date().toISOString();
}

/** Jour calendaire (YYYY-MM-DD) dans le fuseau du labo. */
export function dayOf(date: Date | string = new Date(), tz = TZ): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Heure locale (0-23) dans le fuseau du labo. */
export function hourOf(date: Date = new Date(), tz = TZ): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(date);
  return Number(h) % 24;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setTime(d.getTime() + days * 86_400_000);
  return d.toISOString();
}

export function daysBetween(fromDay: string, toDay: string): number {
  const a = Date.parse(fromDay + "T00:00:00Z");
  const b = Date.parse(toDay + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

export function slugify(input: string, max = 48): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

export function shortId(len = 4): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const euroCents = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("fr-FR");

export function fmtEuro(amount: number, cents = false): string {
  return (cents ? euroCents : euro).format(amount);
}

export function fmtNum(n: number): string {
  return num.format(n);
}

export function fmtPct(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio)) return "—";
  return `${(ratio * 100).toFixed(digits).replace(".", ",")} %`;
}

export function fmtDay(day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...opts }).format(new Date(day + "T12:00:00Z"));
}

export function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function fmtRelative(iso: string): string {
  const diff = (Date.now() - Date.parse(iso)) / 1000;
  const rtf = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });
  if (Math.abs(diff) < 60) return "à l'instant";
  if (Math.abs(diff) < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (Math.abs(diff) < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  return rtf.format(-Math.round(diff / 86400), "day");
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function truncate(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + "…";
}

/** Similarité de Jaccard sur les mots significatifs (détection de doublons d'idées). */
export function similarity(a: string, b: string): number {
  const words = (s: string) =>
    new Set(
      slugify(s, 400)
        .split("-")
        .filter((w) => w.length > 3),
    );
  const A = words(a);
  const B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 254;
}

export const BOT_UA = /bot|crawler|spider|crawling|preview|facebookexternalhit|slurp|headless|lighthouse|curl|wget|python-requests/i;
