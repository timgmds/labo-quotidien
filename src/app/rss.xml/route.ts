import { listJournal } from "@/lib/repo";
import { getSettings } from "@/lib/settings";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const s = getSettings();
  const base = s.siteUrl.replace(/\/$/, "");
  const items = listJournal(30)
    .map(
      (e) =>
        `<item><title>${esc(e.title)}</title><link>${base}/journal/${e.day}</link><guid>${base}/journal/${e.day}</guid>` +
        `<pubDate>${new Date(e.created_at).toUTCString()}</pubDate><description>${esc(e.body.slice(0, 600))}</description></item>`,
    )
    .join("");
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(s.brandName)}</title>` +
    `<link>${base}</link><description>${esc(s.tagline)}</description><language>fr</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
