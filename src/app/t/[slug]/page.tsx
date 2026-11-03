import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { getTestBySlug } from "@/lib/repo";
import { getSettings } from "@/lib/settings";
import type { AccentId } from "@/lib/types";
import { LandingClient, LeadForm } from "./landing-client";

const ACCENTS: Record<AccentId, string> = {
  emerald: "[--la:#047857] [--la-soft:#d1fae5] [--la-fg:#ffffff] dark:[--la:#34d399] dark:[--la-soft:#06291d] dark:[--la-fg:#022c22]",
  indigo: "[--la:#4338ca] [--la-soft:#e0e7ff] [--la-fg:#ffffff] dark:[--la:#818cf8] dark:[--la-soft:#1e1b4b] dark:[--la-fg:#0b0a24]",
  amber: "[--la:#b45309] [--la-soft:#fef3c7] [--la-fg:#ffffff] dark:[--la:#fbbf24] dark:[--la-soft:#2d1d05] dark:[--la-fg:#1c1003]",
  rose: "[--la:#be123c] [--la-soft:#ffe4e6] [--la-fg:#ffffff] dark:[--la:#fb7185] dark:[--la-soft:#3b0a16] dark:[--la-fg:#26050c]",
  sky: "[--la:#0369a1] [--la-soft:#e0f2fe] [--la-fg:#ffffff] dark:[--la:#38bdf8] dark:[--la-soft:#082f49] dark:[--la-fg:#03192a]",
  violet: "[--la:#6d28d9] [--la-soft:#ede9fe] [--la-fg:#ffffff] dark:[--la:#a78bfa] dark:[--la-soft:#2e1065] dark:[--la-fg:#160733]",
};

export async function generateMetadata({ params }: PageProps<"/t/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const test = getTestBySlug(slug);
  if (!test) return {};
  return { title: { absolute: `${test.landing.product_name} — ${test.landing.headline_a}` }, description: test.landing.subheadline };
}

export default async function TestLanding({ params }: PageProps<"/t/[slug]">) {
  const { slug } = await params;
  const test = getTestBySlug(slug);
  if (!test) notFound();
  const h = await headers();
  const variant = h.get("x-labo-variant") === "B" ? "B" : "A";
  const visitor = h.get("x-labo-visitor") ?? "anon";
  const s = getSettings();
  const L = test.landing;
  const headline = variant === "B" ? L.headline_b : L.headline_a;
  const priceLabel = L.price_eur > 0 ? `${L.price_eur} €` : "Gratuit";
  const ctaClass =
    "inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--la)] px-6 py-3.5 text-base font-semibold text-[var(--la-fg)] shadow-sm transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--la)]";

  return (
    <div className={`${ACCENTS[L.accent] ?? ACCENTS.emerald} min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50`}>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--la)] text-sm text-[var(--la-fg)]">{L.product_name.slice(0, 1).toUpperCase()}</span>
          {L.product_name}
        </div>
        <span className="rounded-full bg-[var(--la-soft)] px-3 py-1 text-xs font-semibold text-[var(--la)]">Pré-lancement</span>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-16">
          <h1 className="text-balance text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{headline}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">{L.subheadline}</p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <div className="flex items-baseline gap-2">
              {L.anchor_price_eur && L.anchor_price_eur > L.price_eur ? (
                <span className="text-lg text-zinc-400 line-through decoration-2">{L.anchor_price_eur} €</span>
              ) : null}
              <span className="text-3xl font-bold tabular-nums">{priceLabel}</span>
              {L.price_eur > 0 && <span className="text-sm text-zinc-500">prix de lancement</span>}
            </div>
            <button type="button" data-cta className={ctaClass}>
              {L.cta_label}
              <ArrowRight className="size-4" aria-hidden />
            </button>
            <p className="flex items-center gap-1.5 text-xs text-zinc-500">
              <ShieldCheck className="size-3.5" aria-hidden />
              {test.payment_link ? "Paiement sécurisé · Remboursé sous 30 jours" : "Accès anticipé · Sans engagement"}
            </p>
          </div>
        </section>

        <section className="border-y border-black/5 bg-zinc-50 py-16 dark:border-white/5 dark:bg-zinc-900/40">
          <div className="mx-auto grid max-w-5xl gap-5 px-4 sm:grid-cols-3 sm:px-6">
            {L.bullets.map((b) => (
              <div key={b.title} className="rounded-2xl border border-black/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
                <Sparkles className="size-5 text-[var(--la)]" aria-hidden />
                <h2 className="mt-3 font-semibold">{b.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{b.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-5xl items-start gap-10 px-4 py-16 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Ce que tu reçois</h2>
            <ul className="mt-5 space-y-3">
              {L.deliverables.map((d) => (
                <li key={d} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[var(--la-soft)]">
                    <Check className="size-3.5 text-[var(--la)]" aria-hidden />
                  </span>
                  <span className="text-zinc-700 dark:text-zinc-300">{d}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Questions fréquentes</h2>
            <div className="mt-5 divide-y divide-black/5 dark:divide-white/10">
              {L.faq.map((f) => (
                <details key={f.q} className="group py-3">
                  <summary className="cursor-pointer list-none font-medium marker:hidden">
                    <span className="flex items-center justify-between gap-4">
                      {f.q}
                      <span className="text-zinc-400 transition group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
          <div className="rounded-3xl bg-[var(--la-soft)] p-8 text-center sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight">{L.product_name}, {priceLabel.toLowerCase()}</h2>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">Les premiers inscrits bénéficient des meilleures conditions.</p>
            <button type="button" data-cta className={`${ctaClass} mt-6`}>
              {L.cta_label}
              <ArrowRight className="size-4" aria-hidden />
            </button>
            <div className="mx-auto mt-8 max-w-md text-left">
              <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">Pas encore décidé(e) ? Reçois simplement l&apos;annonce du lancement :</p>
              <LeadForm slug={test.slug} visitor={visitor} variant={variant} cta="Être prévenu(e)" />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/5 py-8 text-center text-xs text-zinc-500 dark:border-white/5">
        {L.product_name} est en pré-lancement. Ton email sert uniquement à te prévenir du lancement.
        <br />
        Projet testé en public par{" "}
        <Link href="/" className="underline underline-offset-2">
          {s.brandName}
        </Link>
        .
      </footer>

      <LandingClient slug={test.slug} variant={variant} visitor={visitor} paymentLink={test.payment_link} productName={L.product_name} price={L.price_eur} />
    </div>
  );
}
