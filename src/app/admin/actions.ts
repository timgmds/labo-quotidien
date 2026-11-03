"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, adminToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { family, FAMILY_IDS } from "@/lib/families";
import { computeMetrics, decide, VERDICT_TO_STATUS } from "@/lib/metrics";
import { launchCandidate } from "@/lib/pipeline";
import * as repo from "@/lib/repo";
import { totalScore } from "@/lib/scoring";
import { DEFAULT_SETTINGS, getSettings, MODELS, saveSettings, type Settings } from "@/lib/settings";
import type { FamilyId, IdeaStatus, SourceId, Verdict } from "@/lib/types";
import { addDays, nowIso } from "@/lib/utils";

function refreshAll() {
  revalidatePath("/", "layout");
}

const num = (v: FormDataEntryValue | null, fallback: number) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
};

// ------------------------------------------------------------------- Auth

export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) redirect("/admin");
  if (String(form.get("password") ?? "") !== password) return "Mot de passe incorrect.";
  (await cookies()).set(ADMIN_COOKIE, await adminToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  const next = String(form.get("next") ?? "/admin");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

// ------------------------------------------------------------------ Idées

export async function launchIdea(ideaId: number) {
  await launchCandidate(ideaId);
  refreshAll();
}

export async function setIdeaStatus(ideaId: number, status: IdeaStatus) {
  const test = repo.getTestForIdea(ideaId);
  if (test && test.status === "live" && status !== "testing") {
    const verdict: Verdict = status === "winner" ? "winner" : status === "signal" ? "signal" : status === "archived" ? "inconclusive" : "dead";
    repo.updateTest(test.id, { status: "ended", verdict, verdict_note: "Décision manuelle.", result: computeMetrics(test) });
  }
  repo.updateIdea(ideaId, { status, decided_at: nowIso(), decision_note: repo.getIdea(ideaId)?.decision_note ?? "Décision manuelle." });
  refreshAll();
}

export async function endTestNow(testId: number) {
  const test = repo.getTest(testId);
  if (!test || test.status !== "live") return;
  const metrics = computeMetrics(test);
  const { verdict, reason } = decide(metrics, getSettings());
  repo.updateTest(test.id, { status: "ended", verdict, verdict_note: `${reason} (clôture anticipée)`, result: metrics });
  repo.updateIdea(test.idea_id, { status: VERDICT_TO_STATUS[verdict], decision_note: reason, decided_at: nowIso() });
  refreshAll();
}

export async function extendTest(testId: number, days: number) {
  const test = repo.getTest(testId);
  if (!test) return;
  const base = test.status === "live" ? test.ends_at : nowIso();
  repo.updateTest(testId, { status: "live", ends_at: addDays(base, days), verdict: null });
  repo.updateIdea(test.idea_id, { status: "testing" });
  refreshAll();
}

export async function setPaymentLink(testId: number, form: FormData) {
  const link = String(form.get("payment_link") ?? "").trim();
  if (link && !/^https:\/\//.test(link)) return;
  repo.updateTest(testId, { payment_link: link || null });
  refreshAll();
}

export async function addManualIdea(form: FormData) {
  const fam = (FAMILY_IDS as string[]).includes(String(form.get("family"))) ? (String(form.get("family")) as FamilyId) : "digital-product";
  const f = family(fam);
  const title = String(form.get("title") ?? "").trim();
  if (!title) return;
  const scores = { ...f.baseline };
  const idea = repo.insertIdea({
    title,
    pitch: String(form.get("pitch") ?? "").trim() || title,
    problem: String(form.get("problem") ?? "").trim() || "À préciser",
    target: String(form.get("target") ?? "").trim() || "À préciser",
    solution: String(form.get("solution") ?? "").trim() || f.description,
    family: fam,
    monetization: f.monetization,
    price_eur: num(form.get("price"), f.priceRange[0]),
    evidence: [],
    scores,
    total: totalScore(scores, getSettings().weights),
    rationale: "Idée ajoutée manuellement.",
    risks: [],
    first_steps: [],
    keywords: [],
    status: "candidate",
    origin: "manual",
    run_id: null,
  });
  refreshAll();
  redirect(`/admin/idees/${idea.id}`);
}

export async function deleteIdea(ideaId: number) {
  db().prepare("DELETE FROM ideas WHERE id = ?").run(ideaId);
  refreshAll();
  redirect("/admin/idees");
}

// ---------------------------------------------------------------- Revenus

export async function addRevenueEntry(form: FormData) {
  const amount = num(form.get("amount"), 0);
  if (!amount) return;
  const ideaId = Number(form.get("idea_id")) || null;
  const date = String(form.get("date") ?? "");
  repo.addRevenue({
    idea_id: ideaId,
    amount_cents: Math.round(amount * 100),
    source: String(form.get("source") ?? "manuel") || "manuel",
    recurring: form.get("recurring") === "on",
    note: String(form.get("note") ?? "").trim() || null,
    occurred_at: date ? new Date(date + "T12:00:00Z").toISOString() : nowIso(),
  });
  refreshAll();
}

export async function removeRevenue(id: number) {
  repo.deleteRevenue(id);
  refreshAll();
}

// ---------------------------------------------------------------- Réglages

export async function updateSettings(form: FormData) {
  const d = DEFAULT_SETTINGS;
  const model = MODELS.some((m) => m.id === form.get("model")) ? (String(form.get("model")) as Settings["model"]) : d.model;
  const effort = ["low", "medium", "high"].includes(String(form.get("effort"))) ? (String(form.get("effort")) as Settings["effort"]) : d.effort;
  const sources = Object.fromEntries((Object.keys(d.sources) as SourceId[]).map((k) => [k, form.get(`source_${k}`) === "on"])) as Settings["sources"];
  const weights = Object.fromEntries((Object.keys(d.weights) as (keyof Settings["weights"])[]).map((k) => [k, Math.max(0, num(form.get(`w_${k}`), d.weights[k]))])) as Settings["weights"];
  const focus = FAMILY_IDS.filter((f) => form.get(`fam_${f}`) === "on");
  saveSettings({
    brandName: String(form.get("brandName") ?? "").trim() || d.brandName,
    tagline: String(form.get("tagline") ?? "").trim() || d.tagline,
    siteUrl: String(form.get("siteUrl") ?? "").trim().replace(/\/$/, "") || d.siteUrl,
    autopilot: form.get("autopilot") === "on",
    runHour: Math.min(23, Math.max(0, Math.round(num(form.get("runHour"), d.runHour)))),
    model,
    effort,
    webResearch: form.get("webResearch") === "on",
    candidatesPerRun: Math.min(12, Math.max(2, Math.round(num(form.get("candidatesPerRun"), d.candidatesPerRun)))),
    market: String(form.get("market") ?? "").trim() || d.market,
    constraints: String(form.get("constraints") ?? "").trim() || d.constraints,
    focusFamilies: focus.length === FAMILY_IDS.length ? [] : focus,
    testDays: Math.min(30, Math.max(1, Math.round(num(form.get("testDays"), d.testDays)))),
    minViews: Math.max(1, Math.round(num(form.get("minViews"), d.minViews))),
    signalRate: num(form.get("signalRate"), d.signalRate),
    winnerRate: num(form.get("winnerRate"), d.winnerRate),
    ctaSignalRate: num(form.get("ctaSignalRate"), d.ctaSignalRate),
    weights,
    sources,
    objectiveMonthly: Math.max(1, num(form.get("objectiveMonthly"), d.objectiveMonthly)),
    objectiveDays: Math.max(7, Math.round(num(form.get("objectiveDays"), d.objectiveDays))),
    objectiveStart: String(form.get("objectiveStart") ?? "") || null,
    maxWeeklyHours: Math.max(1, num(form.get("maxWeeklyHours"), d.maxWeeklyHours)),
    notifyDiscord: form.get("notifyDiscord") === "on",
    notifyEmail: form.get("notifyEmail") === "on",
  });
  refreshAll();
  redirect("/admin/reglages?ok=1");
}

export async function resetLab() {
  const conn = db();
  conn.exec("DELETE FROM events; DELETE FROM leads; DELETE FROM tests; DELETE FROM journal; DELETE FROM revenue; DELETE FROM ideas; DELETE FROM signals; DELETE FROM runs;");
  saveSettings({ objectiveStart: null });
  refreshAll();
  redirect("/admin");
}
