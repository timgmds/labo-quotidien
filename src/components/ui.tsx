import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, CircleDashed, FlaskConical, HelpCircle, Skull, Sparkles, Trophy } from "lucide-react";
import type { IdeaStatus, Verdict } from "@/lib/types";
import { clamp } from "@/lib/utils";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ children, className, title, action, pad = true }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; pad?: boolean }) {
  return (
    <section className={cn("rounded-xl border border-border bg-surface", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          {action}
        </header>
      )}
      <div className={cn(pad && "p-5")}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-5 py-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={cn("mt-1 text-2xl font-semibold tracking-tight tabular", accent && "text-accent")}>{value}</div>
      {hint && <div className="mt-1 text-xs text-faint">{hint}</div>}
    </div>
  );
}

/** Jauge de progression : piste et remplissage dans la même famille de couleur. */
export function Meter({ value, max, tone = "accent", label }: { value: number; max: number; tone?: "accent" | "series" | "warning"; label?: string }) {
  const pct = max > 0 ? clamp((value / max) * 100, 0, 100) : 0;
  const fill = tone === "series" ? "bg-series" : tone === "warning" ? "bg-[var(--warning)]" : "bg-accent";
  const track = tone === "series" ? "bg-[var(--series-1-soft)]" : tone === "warning" ? "bg-surface-2" : "bg-accent-soft";
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full", track)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-full transition-all", fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-xs font-medium text-muted", className)}>{children}</span>;
}

const STATUS_META: Record<IdeaStatus, { label: string; icon: typeof Trophy; cls: string }> = {
  candidate: { label: "Candidate", icon: CircleDashed, cls: "text-muted" },
  testing: { label: "En test", icon: FlaskConical, cls: "text-series" },
  signal: { label: "Signal", icon: Sparkles, cls: "text-warning" },
  winner: { label: "Gagnante", icon: Trophy, cls: "text-good" },
  dead: { label: "Abandonnée", icon: Skull, cls: "text-critical" },
  archived: { label: "Non concluante", icon: HelpCircle, cls: "text-faint" },
};

export function StatusBadge({ status }: { status: IdeaStatus }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium">
      <Icon className={cn("size-3.5", m.cls)} aria-hidden />
      <span>{m.label}</span>
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const map: Record<Verdict, IdeaStatus> = { winner: "winner", signal: "signal", dead: "dead", inconclusive: "archived" };
  return <StatusBadge status={map[verdict]} />;
}

export function ScorePill({ total }: { total: number }) {
  const tone = total >= 70 ? "bg-accent text-accent-fg" : total >= 55 ? "bg-surface-2 text-text" : "bg-surface-2 text-muted";
  return <span className={cn("inline-flex min-w-11 justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular", tone)}>{Math.round(total)}</span>;
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      {icon ?? <CheckCircle2 className="size-6 text-faint" aria-hidden />}
      <div className="text-sm font-medium">{title}</div>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ButtonLink({ href, children, variant = "primary", className }: { href: string; children: ReactNode; variant?: "primary" | "ghost"; className?: string }) {
  return (
    <Link href={href} className={cn(btn(variant), className)}>
      {children}
    </Link>
  );
}

export function btn(variant: "primary" | "ghost" | "danger" = "primary") {
  const base = "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  if (variant === "ghost") return `${base} border border-border bg-surface hover:bg-surface-2`;
  if (variant === "danger") return `${base} border border-border bg-surface text-critical hover:bg-surface-2`;
  return `${base} bg-text text-bg hover:opacity-90`;
}

export const inputCls =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none placeholder:text-faint focus:border-border-strong focus:ring-2 focus:ring-accent/30";
