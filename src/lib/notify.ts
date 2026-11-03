import { renderMarkdown } from "./markdown";
import { listSubscribers } from "./repo";
import type { Settings } from "./settings";

export function notifyChannels() {
  return {
    discord: Boolean(process.env.DISCORD_WEBHOOK_URL),
    email: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM),
  };
}

export async function notifyDiscord(payload: { title: string; description: string; url?: string; fields?: { name: string; value: string }[] }) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return false;
  const res = await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Le Labo Quotidien",
      embeds: [
        {
          title: payload.title.slice(0, 256),
          description: payload.description.slice(0, 3900),
          url: payload.url,
          color: 0x10b981,
          fields: payload.fields?.slice(0, 10).map((f) => ({ name: f.name.slice(0, 256), value: f.value.slice(0, 1000), inline: true })),
          timestamp: new Date().toISOString(),
        },
      ],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  return res.ok;
}

/** Envoie l'entrée du journal aux abonnés via Resend (par lots de 100). */
export async function emailJournal(settings: Settings, entry: { title: string; body: string; url: string }): Promise<number> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!key || !from) return 0;
  const subs = listSubscribers();
  if (!subs.length) return 0;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:600px;margin:auto;line-height:1.6;color:#18181b">
    <p style="color:#71717a;font-size:13px">${settings.brandName}</p>
    <h1 style="font-size:22px">${entry.title}</h1>
    ${renderMarkdown(entry.body)}
    <p><a href="${entry.url}">Lire sur le site →</a></p>
  </div>`;
  let sent = 0;
  for (let i = 0; i < subs.length; i += 100) {
    const batch = subs.slice(i, i + 100).map((s) => ({ from, to: [s.email], subject: entry.title, html }));
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) sent += batch.length;
  }
  return sent;
}
