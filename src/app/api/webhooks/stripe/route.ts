import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { addRevenue, getTestBySlug, insertEvent } from "@/lib/repo";

/**
 * Webhook Stripe : chaque paiement d'un Payment Link qui porte ?client_reference_id=<slug du test>
 * est enregistré comme revenu et comme précommande du test correspondant.
 */
function verify(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const items = header.split(",");
  const t = items.find((p) => p.startsWith("t="))?.slice(2);
  const sigs = items.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 600) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET non configuré" }, { status: 501 });
  const payload = await request.text();
  if (!verify(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }
  const event = JSON.parse(payload) as {
    type: string;
    data: { object: { id: string; amount_total?: number; client_reference_id?: string | null; mode?: string } };
  };
  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    const test = s.client_reference_id ? getTestBySlug(s.client_reference_id) : null;
    const added = addRevenue({
      idea_id: test?.idea_id ?? null,
      amount_cents: s.amount_total ?? 0,
      source: "stripe",
      recurring: s.mode === "subscription",
      note: test ? `Précommande — ${test.landing.product_name}` : "Paiement Stripe",
      external_id: `stripe:${s.id}`,
    });
    if (added && test) insertEvent({ test_id: test.id, type: "preorder", variant: "A", visitor: s.id, channel: "stripe" });
  }
  return NextResponse.json({ received: true });
}
