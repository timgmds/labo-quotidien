"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, X } from "lucide-react";

function channel(): string {
  try {
    const cached = sessionStorage.getItem("labo_ch");
    if (cached) return cached;
    const params = new URLSearchParams(location.search);
    let ch = params.get("utm_source") || params.get("ref") || "";
    if (!ch && document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host !== location.hostname) ch = host;
    }
    ch = (ch || "direct").toLowerCase().slice(0, 40);
    sessionStorage.setItem("labo_ch", ch);
    return ch;
  } catch {
    return "direct";
  }
}

function track(slug: string, type: "view" | "cta", visitor: string, variant: string) {
  const body = JSON.stringify({ slug, type, visitor, variant, channel: channel() });
  if (type === "cta" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
}

async function sendLead(slug: string, email: string, visitor: string, variant: string, website: string) {
  const res = await fetch("/api/lead", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug, email, visitor, variant, channel: channel(), website }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Erreur");
}

interface Props {
  slug: string;
  variant: string;
  visitor: string;
  paymentLink: string | null;
  productName: string;
  price: number;
}

/** Suivi des vues, interception des boutons d'achat et fenêtre de liste d'attente. */
export function LandingClient({ slug, variant, visitor, paymentLink, productName, price }: Props) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    track(slug, "view", visitor, variant);
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest("[data-cta]");
      if (!el) return;
      e.preventDefault();
      track(slug, "cta", visitor, variant);
      if (paymentLink) {
        const url = new URL(paymentLink);
        url.searchParams.set("client_reference_id", slug);
        window.location.href = url.toString();
      } else {
        setOpen(true);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [slug, visitor, variant, paymentLink]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={() => setOpen(false)}
      className="m-auto w-[min(92vw,440px)] rounded-2xl border border-black/10 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <div className="relative p-6 sm:p-7">
        <button type="button" onClick={() => setOpen(false)} className="absolute right-4 top-4 rounded-md p-1 text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10" aria-label="Fermer">
          <X className="size-4" />
        </button>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--la)]">Pré-lancement</div>
        <h2 className="text-xl font-semibold tracking-tight">{productName} arrive très bientôt</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          On finalise le produit. Laisse ton email : tu seras prévenu(e) en premier
          {price > 0 ? <> et tu profiteras du <strong>prix de lancement</strong></> : null}. Pas de spam, un seul email au lancement.
        </p>
        <LeadForm slug={slug} visitor={visitor} variant={variant} cta="Me prévenir au lancement" />
      </div>
    </dialog>
  );
}

export function LeadForm({ slug, visitor, variant, cta }: { slug: string; visitor: string; variant: string; cta: string }) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [error, setError] = useState("");

  if (state === "ok") {
    return (
      <div className="mt-5 flex items-start gap-3 rounded-xl bg-[var(--la-soft)] p-4 text-sm">
        <Check className="mt-0.5 size-4 shrink-0 text-[var(--la)]" />
        <div>
          <div className="font-semibold">C&apos;est noté, merci !</div>
          <div className="text-zinc-600 dark:text-zinc-400">Tu recevras un email dès que c&apos;est prêt.</div>
        </div>
      </div>
    );
  }

  return (
    <form
      className="mt-5 flex flex-col gap-2 sm:flex-row"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("sending");
        try {
          await sendLead(slug, email, visitor, variant, website);
          setState("ok");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Erreur");
          setState("error");
        }
      }}
    >
      <label className="sr-only" htmlFor={`email-${cta}`}>
        Ton email
      </label>
      <input
        id={`email-${cta}`}
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="ton@email.fr"
        className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-[var(--la)] focus:ring-2 focus:ring-[var(--la)]/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50"
      />
      <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden name="website" />
      <button type="submit" disabled={state === "sending"} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--la)] px-5 py-3 text-sm font-semibold text-[var(--la-fg)] hover:opacity-90 disabled:opacity-60">
        {state === "sending" && <Loader2 className="size-4 animate-spin" />}
        {cta}
      </button>
      {state === "error" && <p className="text-sm text-red-600 sm:basis-full">{error}</p>}
    </form>
  );
}
