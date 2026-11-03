import { NextResponse } from "next/server";
import { addRevenue, getTestBySlug, insertEvent } from "@/lib/repo";

/**
 * Ping de vente Gumroad. URL à déclarer dans Gumroad :
 *   https://ton-site/api/webhooks/gumroad?secret=GUMROAD_WEBHOOK_SECRET&slug=<slug du test>
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const secret = process.env.GUMROAD_WEBHOOK_SECRET;
  if (!secret || url.searchParams.get("secret") !== secret) {
    return NextResponse.json({ error: "Secret invalide" }, { status: 401 });
  }
  const form = await request.formData();
  const saleId = String(form.get("sale_id") ?? "");
  const cents = Number(form.get("price") ?? 0);
  const slug = url.searchParams.get("slug") ?? String(form.get("url_params[slug]") ?? "");
  const test = slug ? getTestBySlug(slug) : null;
  const added = addRevenue({
    idea_id: test?.idea_id ?? null,
    amount_cents: cents,
    source: "gumroad",
    recurring: form.get("is_recurring_charge") === "true",
    note: String(form.get("product_name") ?? "Vente Gumroad"),
    external_id: saleId ? `gumroad:${saleId}` : null,
  });
  if (added && test) insertEvent({ test_id: test.id, type: "preorder", variant: "A", visitor: saleId || "gumroad", channel: "gumroad" });
  return NextResponse.json({ ok: true });
}
