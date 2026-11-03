import { XMLParser } from "fast-xml-parser";
import { EVERGREEN } from "./evergreen";
import type { NewSignal, SourceId } from "./types";
import { dayOf, truncate } from "./utils";

const UA = "LeLaboQuotidien/1.0 (+https://github.com/; analyse d'idées de business)";
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

async function get(url: string, accept = "application/json"): Promise<Response> {
  const headers: Record<string, string> = { "User-Agent": UA, Accept: accept };
  if (url.includes("api.github.com") && process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} sur ${new URL(url).host}`);
  return res;
}

function stripHtml(s: string | undefined | null): string {
  if (!s) return "";
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function asArray<T>(v: T | T[] | undefined): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

// ---------------------------------------------------------------- Hacker News

interface HnHit {
  objectID: string;
  title?: string;
  story_title?: string;
  story_text?: string;
  comment_text?: string;
  points?: number;
  num_comments?: number;
  story_id?: number;
}

async function hackerNews(): Promise<NewSignal[]> {
  const since = Math.floor(Date.now() / 1000) - 7 * 86400;
  const base = "https://hn.algolia.com/api/v1/search";
  const queries: { url: string; kind: string }[] = [
    { url: `${base}?tags=ask_hn&numericFilters=created_at_i>${since},points>5&hitsPerPage=25`, kind: "Ask HN" },
    { url: `${base}?tags=show_hn&numericFilters=created_at_i>${since},points>20&hitsPerPage=20`, kind: "Show HN" },
    ...["\"I would pay\"", "\"is there a tool\"", "\"wish there was\"", "\"shut up and take my money\""].map((q) => ({
      url: `${base}?query=${encodeURIComponent(q)}&tags=comment&numericFilters=created_at_i>${since}&hitsPerPage=10`,
      kind: "Besoin exprimé",
    })),
  ];
  const results = await Promise.allSettled(queries.map((q) => get(q.url).then((r) => r.json() as Promise<{ hits: HnHit[] }>)));
  const out: NewSignal[] = [];
  results.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    for (const h of r.value.hits) {
      const isComment = !!h.comment_text;
      const title = isComment ? `${queries[i].kind} — « ${truncate(stripHtml(h.comment_text), 140)} »` : `${queries[i].kind} — ${h.title}`;
      out.push({
        source: "hn",
        external_id: h.objectID,
        title: truncate(title, 220),
        url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        content: truncate(stripHtml(isComment ? `${h.story_title ?? ""} : ${h.comment_text}` : h.story_text) || "", 700),
        popularity: (h.points ?? 0) + (h.num_comments ?? 0) * 2 + (isComment ? 15 : 0),
      });
    }
  });
  if (!out.length && results.every((r) => r.status === "rejected")) {
    throw (results[0] as PromiseRejectedResult).reason;
  }
  return out;
}

// --------------------------------------------------------------------- Reddit

const SUBREDDITS = ["SomebodyMakeThis", "SideProject", "Entrepreneur", "smallbusiness", "microsaas", "AppIdeas", "passive_income"];

interface RedditChild {
  data: { id: string; title: string; selftext?: string; permalink: string; score: number; num_comments: number; stickied?: boolean };
}

async function redditSub(sub: string): Promise<NewSignal[]> {
  try {
    const res = await get(`https://www.reddit.com/r/${sub}/top.json?t=week&limit=12&raw_json=1`);
    const body = (await res.json()) as { data: { children: RedditChild[] } };
    return body.data.children
      .filter((c) => !c.data.stickied)
      .map((c) => ({
        source: "reddit" as const,
        external_id: c.data.id,
        title: truncate(`r/${sub} — ${c.data.title}`, 220),
        url: `https://www.reddit.com${c.data.permalink}`,
        content: truncate(c.data.selftext ?? "", 700),
        popularity: c.data.score + c.data.num_comments * 2,
      }));
  } catch {
    // Repli sur le flux RSS (souvent moins bloqué que l'API JSON).
    const res = await get(`https://www.reddit.com/r/${sub}/top/.rss?t=week&limit=12`, "application/atom+xml");
    const feed = xml.parse(await res.text());
    return asArray(feed?.feed?.entry).map((e: Record<string, unknown>) => ({
      source: "reddit" as const,
      external_id: String(e.id ?? (e.link as Record<string, string>)?.["@_href"]),
      title: truncate(`r/${sub} — ${String(e.title ?? "")}`, 220),
      url: (e.link as Record<string, string>)?.["@_href"] ?? null,
      content: truncate(stripHtml(String((e.content as Record<string, string>)?.["#text"] ?? "")), 700),
      popularity: 20,
    }));
  }
}

async function reddit(): Promise<NewSignal[]> {
  const results = await Promise.allSettled(SUBREDDITS.map(redditSub));
  const ok = results.filter((r): r is PromiseFulfilledResult<NewSignal[]> => r.status === "fulfilled");
  if (!ok.length) throw (results[0] as PromiseRejectedResult).reason;
  return ok.flatMap((r) => r.value);
}

// -------------------------------------------------------------- Google Trends

async function trends(): Promise<NewSignal[]> {
  const geos = ["FR", "US"];
  const out: NewSignal[] = [];
  const results = await Promise.allSettled(
    geos.map(async (geo) => {
      const res = await get(`https://trends.google.com/trending/rss?geo=${geo}`, "application/rss+xml");
      const feed = xml.parse(await res.text());
      return asArray(feed?.rss?.channel?.item).map((it: Record<string, unknown>) => {
        const traffic = String(it["ht:approx_traffic"] ?? "0").replace(/[^0-9]/g, "");
        const news = asArray(it["ht:news_item"] as Record<string, string>[])
          .map((n) => n["ht:news_item_title"])
          .filter(Boolean)
          .slice(0, 2)
          .join(" / ");
        return {
          source: "trends" as const,
          external_id: `${geo}-${dayOf()}-${String(it.title)}`,
          title: `Tendance ${geo} — ${String(it.title)}`,
          url: `https://trends.google.com/trends/explore?geo=${geo}&q=${encodeURIComponent(String(it.title))}`,
          content: truncate(stripHtml(news), 400),
          popularity: Math.min(200, Number(traffic) / 1000),
        };
      });
    }),
  );
  for (const r of results) if (r.status === "fulfilled") out.push(...r.value);
  if (!out.length && results[0].status === "rejected") throw results[0].reason;
  return out;
}

// --------------------------------------------------------------- Product Hunt

async function productHunt(): Promise<NewSignal[]> {
  const res = await get("https://www.producthunt.com/feed", "application/atom+xml");
  const feed = xml.parse(await res.text());
  return asArray(feed?.feed?.entry)
    .slice(0, 25)
    .map((e: Record<string, unknown>) => {
      const link = asArray(e.link as Record<string, string>[])[0];
      return {
        source: "producthunt" as const,
        external_id: String(e.id ?? link?.["@_href"]),
        title: truncate(`Lancement Product Hunt — ${String(e.title ?? "")}`, 220),
        url: link?.["@_href"] ?? null,
        content: truncate(stripHtml(String((e.content as Record<string, string>)?.["#text"] ?? e.content ?? "")), 500),
        popularity: 25,
      };
    });
}

// --------------------------------------------------------------------- GitHub

async function github(): Promise<NewSignal[]> {
  const since = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
  const res = await get(`https://api.github.com/search/repositories?q=created:>${since}&sort=stars&order=desc&per_page=20`);
  const body = (await res.json()) as {
    items: { id: number; full_name: string; description: string | null; html_url: string; stargazers_count: number; topics?: string[] }[];
  };
  return body.items
    .filter((r) => r.description)
    .map((r) => ({
      source: "github" as const,
      external_id: String(r.id),
      title: truncate(`Repo en vogue — ${r.full_name} : ${r.description}`, 220),
      url: r.html_url,
      content: (r.topics ?? []).join(", "),
      popularity: Math.min(300, r.stargazers_count / 10),
    }));
}

// ------------------------------------------------------------------ Evergreen

async function evergreen(): Promise<NewSignal[]> {
  return EVERGREEN.map((e) => ({
    source: "evergreen" as const,
    external_id: e.key,
    title: `Besoin récurrent — ${e.problem}`,
    url: null,
    content: `${e.target}. ${e.solution}`,
    popularity: 30,
  }));
}

export const SOURCES: Record<SourceId, { label: string; fetch: () => Promise<NewSignal[]> }> = {
  hn: { label: "Hacker News", fetch: hackerNews },
  reddit: { label: "Reddit", fetch: reddit },
  trends: { label: "Google Trends", fetch: trends },
  producthunt: { label: "Product Hunt", fetch: productHunt },
  github: { label: "GitHub", fetch: github },
  evergreen: { label: "Besoins récurrents", fetch: evergreen },
};
