import Link from "next/link";
import { CRITERIA, family } from "@/lib/families";
import type { Idea, Scores, Test } from "@/lib/types";
import { fmtPct } from "@/lib/utils";
import { Badge, ScorePill, StatusBadge } from "./ui";

export function ScoreBars({ scores }: { scores: Scores }) {
  return (
    <div className="space-y-2.5">
      {CRITERIA.map((c) => {
        const v = scores[c.id] ?? 0;
        return (
          <div key={c.id} className="grid grid-cols-[110px_1fr_28px] items-center gap-3 text-sm" title={c.hint}>
            <span className="text-muted">{c.label}</span>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--series-1-soft)]">
              <div className="h-full rounded-full bg-series" style={{ width: `${v * 10}%` }} />
            </div>
            <span className="text-right font-medium tabular">{v}</span>
          </div>
        );
      })}
    </div>
  );
}

export function IdeaCard({ idea, test, href }: { idea: Idea; test?: Test | null; href: string }) {
  const m = test?.result;
  return (
    <Link href={href} className="group flex flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={idea.status} />
          <Badge>{family(idea.family).label}</Badge>
        </div>
        <ScorePill total={idea.total} />
      </div>
      <h3 className="mt-3 font-semibold leading-snug tracking-tight group-hover:underline group-hover:underline-offset-4">{idea.title}</h3>
      <p className="mt-1.5 line-clamp-2 text-sm text-muted">{idea.pitch}</p>
      {m && (
        <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-xs">
          <div>
            <dt className="text-faint">Visites</dt>
            <dd className="font-semibold tabular">{m.views}</dd>
          </div>
          <div>
            <dt className="text-faint">Emails</dt>
            <dd className="font-semibold tabular">{m.signups}</dd>
          </div>
          <div>
            <dt className="text-faint">Conversion</dt>
            <dd className="font-semibold tabular">{m.views ? fmtPct(m.signupRate) : "—"}</dd>
          </div>
        </dl>
      )}
    </Link>
  );
}
