import { NextResponse } from "next/server";
import { addSubscriber } from "@/lib/repo";
import { isEmail } from "@/lib/utils";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim() ?? "";
  if (!isEmail(email)) return NextResponse.json({ error: "Email invalide" }, { status: 400 });
  addSubscriber(email, "site");
  return NextResponse.json({ ok: true });
}
