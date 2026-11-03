import { NextResponse } from "next/server";
import { getTestBySlug, insertEvent } from "@/lib/repo";
import { BOT_UA } from "@/lib/utils";

export async function POST(request: Request) {
  if (BOT_UA.test(request.headers.get("user-agent") ?? "")) return NextResponse.json({ ok: false, reason: "bot" });
  const body = (await request.json().catch(() => null)) as { slug?: string; type?: string; visitor?: string; variant?: string; channel?: string } | null;
  if (!body?.slug || !body.visitor || (body.type !== "view" && body.type !== "cta")) {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  const test = getTestBySlug(body.slug);
  if (!test || test.status !== "live") return NextResponse.json({ ok: false, reason: "test inactif" });
  const recorded = insertEvent({ test_id: test.id, type: body.type, variant: body.variant ?? "A", visitor: body.visitor, channel: body.channel ?? "direct" });
  return NextResponse.json({ ok: true, recorded });
}
