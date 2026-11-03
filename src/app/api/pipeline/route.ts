import { NextResponse } from "next/server";
import { startPipeline } from "@/lib/pipeline";
import { getRun, listRuns } from "@/lib/repo";

export async function POST() {
  try {
    const id = startPipeline("manual");
    return NextResponse.json({ id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 409 });
  }
}

export async function GET(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  const run = id ? getRun(id) : (listRuns(1)[0] ?? null);
  if (!run) return NextResponse.json({ error: "Run introuvable" }, { status: 404 });
  return NextResponse.json(run);
}
