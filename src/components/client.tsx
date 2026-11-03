"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, Play } from "lucide-react";
import type { Run } from "@/lib/types";
import { btn, cn, inputCls } from "./ui";

export function CopyButton({ text, label = "Copier", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={cn("inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium hover:bg-surface-2", className)}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="size-3.5 text-good" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      {done ? "Copié" : label}
    </button>
  );
}

const LEVEL_CLS: Record<string, string> = {
  info: "text-muted",
  warn: "text-warning",
  error: "text-critical",
  success: "text-good",
};

/** Bouton « Lancer le pipeline » + console en direct (interroge l'état du run chaque seconde). */
export function RunPipeline({ initialRun }: { initialRun: Run | null }) {
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(initialRun);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const running = run?.status === "running";

  useEffect(() => {
    if (!running || !run) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/pipeline?id=${run.id}`, { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as Run;
      setRun(next);
      if (next.status !== "running") {
        clearInterval(t);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [running, run?.id, router]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [run?.log.length]);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/pipeline", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Erreur");
      setRun({ id: body.id, status: "running", log: [], started_at: new Date().toISOString() } as unknown as Run);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btn("primary")} onClick={start} disabled={running || starting}>
          {running || starting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Play className="size-4" aria-hidden />}
          {running ? "Pipeline en cours…" : "Lancer le pipeline maintenant"}
        </button>
        {run && !running && (
          <span className="text-xs text-muted">
            Dernier run #{run.id} : {run.status === "success" ? "réussi" : run.status === "error" ? "en erreur" : run.status}
          </span>
        )}
        {error && <span className="text-sm text-critical">{error}</span>}
      </div>
      {run && run.log.length > 0 && (
        <div ref={logRef} className="max-h-64 overflow-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs leading-relaxed">
          {run.log.map((l, i) => (
            <div key={i} className="flex gap-2">
              <span className="shrink-0 text-faint">{new Date(l.t).toLocaleTimeString("fr-FR")}</span>
              <span className={cn("shrink-0 w-24 truncate", LEVEL_CLS[l.level])}>{l.step}</span>
              <span className="text-text">{l.msg}</span>
            </div>
          ))}
          {running && (
            <div className="mt-1 flex items-center gap-2 text-faint">
              <span className="live-dot inline-block size-1.5 rounded-full bg-accent" /> en cours…
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className={cn("flex w-full gap-2", compact ? "max-w-sm" : "max-w-md flex-col sm:flex-row")}
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await fetch("/api/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
          setState(res.ok ? "ok" : "error");
          if (res.ok) setEmail("");
        });
      }}
    >
      {state === "ok" ? (
        <p className="text-sm text-good">Inscrit(e) ! Tu recevras le journal du labo.</p>
      ) : (
        <>
          <label className="sr-only" htmlFor="nl-email">
            Email
          </label>
          <input id="nl-email" type="email" required placeholder="ton@email.fr" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          <button type="submit" className={btn("primary")} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Suivre le labo
          </button>
          {state === "error" && <p className="text-sm text-critical">Email invalide.</p>}
        </>
      )}
    </form>
  );
}
