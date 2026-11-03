import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Card, cn, Empty, inputCls } from "@/components/ui";
import { listSignals, signalCounts } from "@/lib/repo";
import { SOURCES } from "@/lib/sources";
import { fmtRelative } from "@/lib/utils";

export default async function SignalsPage({ searchParams }: PageProps<"/admin/signaux">) {
  const sp = await searchParams;
  const source = typeof sp.source === "string" ? sp.source : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const signals = listSignals({ source, q, limit: 300 });
  const counts = signalCounts();
  const total = counts.reduce((s, c) => s + c.n, 0);

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Signaux</h1>
        <p className="mt-1 text-sm text-muted">La matière première : besoins exprimés, tendances et lancements collectés chaque matin. Les signaux utilisés par une idée sont marqués.</p>
      </header>
      <div className="flex flex-wrap items-center gap-1.5">
        <Link href="/admin/signaux" className={cn("rounded-full border px-3 py-1 text-sm", !source ? "border-text bg-text text-bg" : "border-border bg-surface text-muted")}>
          Toutes <span className="tabular opacity-70">{total}</span>
        </Link>
        {counts.map((c) => (
          <Link
            key={c.source}
            href={`/admin/signaux?source=${c.source}`}
            className={cn("rounded-full border px-3 py-1 text-sm", source === c.source ? "border-text bg-text text-bg" : "border-border bg-surface text-muted hover:text-text")}
          >
            {SOURCES[c.source as keyof typeof SOURCES]?.label ?? c.source} <span className="tabular opacity-70">{c.n}</span>
          </Link>
        ))}
        <form className="ml-auto w-full sm:w-64">
          {source && <input type="hidden" name="source" value={source} />}
          <input name="q" defaultValue={q} placeholder="Rechercher…" className={inputCls} />
        </form>
      </div>
      <Card pad={false}>
        {signals.length === 0 ? (
          <Empty title="Aucun signal">Lance le pipeline pour collecter les premiers signaux.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {signals.map((s) => (
              <li key={s.id} className="flex items-start gap-3 px-5 py-3 text-sm">
                <Badge className="mt-0.5 shrink-0">{SOURCES[s.source]?.label ?? s.source}</Badge>
                <div className="min-w-0 flex-1">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 font-medium hover:underline">
                      {s.title}
                      <ExternalLink className="mt-1 size-3 shrink-0 text-faint" aria-hidden />
                    </a>
                  ) : (
                    <span className="font-medium">{s.title}</span>
                  )}
                  {s.content && <p className="mt-0.5 line-clamp-2 text-muted">{s.content}</p>}
                </div>
                <div className="shrink-0 text-right text-xs text-faint">
                  <div className="tabular">pop. {Math.round(s.popularity)}</div>
                  <div>{fmtRelative(s.collected_at)}</div>
                  {s.used ? <div className="text-good">utilisé</div> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
