import Link from "next/link";
import { Badge, Card, cn, Empty } from "@/components/ui";
import { listRuns } from "@/lib/repo";
import { fmtDateTime } from "@/lib/utils";

const LEVEL: Record<string, string> = { info: "text-muted", warn: "text-warning", error: "text-critical", success: "text-good" };

export default function RunsPage() {
  const runs = listRuns(60);
  return (
    <>
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Historique des passages</h1>
        <p className="mt-1 text-sm text-muted">Chaque passage du pipeline, son journal détaillé et son coût.</p>
      </header>
      {runs.length === 0 ? (
        <Card>
          <Empty title="Aucun passage pour l'instant" />
        </Card>
      ) : (
        <div className="space-y-3">
          {runs.map((r) => {
            const dur = r.finished_at ? Math.round((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 1000) : null;
            return (
              <details key={r.id} className="rounded-xl border border-border bg-surface" open={r.id === runs[0].id}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="font-semibold tabular">#{r.id}</span>
                  <Badge className={r.status === "success" ? "text-good" : r.status === "error" ? "text-critical" : "text-series"}>
                    {r.status === "success" ? "Réussi" : r.status === "error" ? "Erreur" : "En cours"}
                  </Badge>
                  <span className="text-muted">{fmtDateTime(r.started_at)}</span>
                  <Badge>{r.trigger === "cron" ? "automatique" : r.trigger === "cli" ? "CLI" : "manuel"}</Badge>
                  <Badge>{r.mode === "ai" ? "IA" : "hors-ligne"}</Badge>
                  <span className="ml-auto text-xs tabular text-faint">
                    {dur !== null ? `${dur} s · ` : ""}
                    {r.usage.calls} appels · {(r.usage.inputTokens / 1000).toFixed(1)}k / {(r.usage.outputTokens / 1000).toFixed(1)}k tokens · {r.usage.costUsd.toFixed(3)} $
                  </span>
                  {r.idea_id && (
                    <Link href={`/admin/idees/${r.idea_id}`} className="text-xs text-accent underline underline-offset-2">
                      idée
                    </Link>
                  )}
                </summary>
                <div className="border-t border-border bg-surface-2 px-5 py-3 font-mono text-xs leading-relaxed">
                  {r.log.map((l, i) => (
                    <div key={i} className="flex gap-3">
                      <span className="shrink-0 text-faint">{new Date(l.t).toLocaleTimeString("fr-FR")}</span>
                      <span className={cn("w-24 shrink-0", LEVEL[l.level])}>{l.step}</span>
                      <span>{l.msg}</span>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </>
  );
}
