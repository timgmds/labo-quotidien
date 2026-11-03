import { NextResponse } from "next/server";
import { getTestBySlug, insertEvent, insertLead } from "@/lib/repo";
import { isEmail } from "@/lib/utils";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    slug?: string;
    email?: string;
    visitor?: string;
    variant?: string;
    channel?: string;
    website?: string;
  } | null;
  // Champ « website » invisible : pot de miel anti-robots.
  if (body?.website) return NextResponse.json({ ok: true });
  if (!body?.slug || !body.email || !isEmail(body.email.trim())) {
    return NextResponse.json({ error: "Email invalide" }, { status: 400 });
  }
  const test = getTestBySlug(body.slug);
  if (!test) return NextResponse.json({ error: "Test introuvable" }, { status: 404 });
  const variant = body.variant ?? "A";
  const channel = body.channel ?? "direct";
  const isNew = insertLead({ test_id: test.id, email: body.email.trim(), variant, channel });
  if (isNew && test.status === "live") {
    insertEvent({ test_id: test.id, type: "signup", variant, visitor: body.visitor ?? body.email, channel });
  }
  return NextResponse.json({ ok: true });
}
