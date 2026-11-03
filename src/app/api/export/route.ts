import { db } from "@/lib/db";
import { listLeads } from "@/lib/repo";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const testId = Number(url.searchParams.get("leads"));
  if (testId) {
    const rows = listLeads(testId);
    const csv = ["email,variante,canal,date", ...rows.map((r) => [r.email, r.variant, r.channel, r.created_at].join(","))].join("\n");
    return new Response(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="leads-test-${testId}.csv"` },
    });
  }
  const tables = ["settings", "runs", "signals", "ideas", "tests", "events", "leads", "subscribers", "revenue", "journal"];
  const dump = Object.fromEntries(tables.map((t) => [t, db().prepare(`SELECT * FROM ${t}`).all()]));
  return new Response(JSON.stringify(dump, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="labo-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
