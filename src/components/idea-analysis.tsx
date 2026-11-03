import { AlertTriangle, ExternalLink } from "lucide-react";
import { ColumnChart, Funnel } from "@/components/charts";
import { ScoreBars } from "@/components/idea";
import { Badge, Card, ScorePill, StatusBadge, VerdictBadge } from "@/components/ui";
import { family } from "@/lib/families";
import { renderMarkdown } from "@/lib/markdown";
import { abTest, computeMetrics } from "@/lib/metrics";
import { signalsByIds } from "@/lib/repo";
import { SOURCES } from "@/lib/sources";
import type { Idea, Test } from "@/lib/types";
import { fmtDay, fmtEuro, fmtPct } from "@/lib/utils";

export function IdeaHeader({ idea }: { idea: Idea }) {
  return (
    <header>
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={idea.status} />
        <Badge>{family(idea.family).label}</Badge>
        <Badge>{idea.price_eur ? fmtEuro(idea.price_eur) : "Gratuit"}</Badge>
        <Badge>{idea.origin === "ai" ? "Analysée par Claude" : idea.origin === "manual" ? "Ajout manuel" : "Analyse par règles"}</Badge>
      </div>
      <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{idea.title}</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted">{idea.pitch}</p>
    </header>
  );
}

export function IdeaAnalysis({ idea, test }: { idea: Idea; test: Test | null }) {
  const evidence = signalsByIds(idea.evidence);
  const metrics = test ? (test.status === "live" ? computeMetrics(test) : (test.result ?? computeMetrics(test))) : null;
  const ab = metrics ? abTest(metrics) : null;

  return (
    <div className="space-y-5">
      {test && metrics && (
        <Card
          title={test.status === "live" ? `Test en cours — jusqu'au ${fmtDay(test.ends_at.slice(0, 10), { day: "numeric", month: "long" })}` : "Résultat du test"}
          action={test.verdict ? <VerdictBadge verdict={test.verdict} /> : <span className="flex items-center gap-1.5 text-xs text-muted"><span className="live-dot size-1.5 rounded-full bg-accent" />en direct</span>}
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <Funnel
                steps={[
                  { label: "Visites", value: metrics.views },
                  { label: "Clics offre", value: metrics.ctas },
                  { label: "Emails", value: metrics.signups },
                  { label: "Précommandes", value: metrics.preorders },
                ]}
              />
              <p className="mt-4 text-sm">
                Conversion en emails : <strong className="tabular">{metrics.views ? fmtPct(metrics.signupRate) : "—"}</strong> · clics sur l&apos;offre :{" "}
                <strong className="tabular">{metrics.views ? fmtPct(metrics.ctaRate) : "—"}</strong>
                {metrics.revenueCents > 0 && (
                  <>
                    {" "}
                    · revenus : <strong className="tabular">{fmtEuro(metrics.revenueCents / 100, true)}</strong>
                  </>
                )}
              </p>
              {test.verdict_note && <p className="mt-3 whitespace-pre-line rounded-lg bg-surface-2 p-3 text-sm">{test.verdict_note}</p>}
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-muted">Visites par jour</div>
              <ColumnChart
                ariaLabel="Visites quotidiennes de la page de test"
                data={metrics.daily.map((d) => ({ label: fmtDay(d.date, { day: "numeric", month: "short" }), value: d.views, detail: `${d.signups} email(s)` }))}
                height={160}
              />
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {(["A", "B"] as const).map((v) => {
                  const m = metrics.byVariant[v];
                  return (
                    <div key={v} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Titre {v}</span>
                        {ab?.leader === v && ab.confidence >= 0.8 && <Badge className="text-good">en tête</Badge>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted">« {v === "A" ? test.landing.headline_a : test.landing.headline_b} »</p>
                      <div className="mt-2 tabular text-xs">
                        {m.views} vues · {m.signups} emails · {m.views ? fmtPct(m.signups / m.views) : "—"}
                      </div>
                    </div>
                  );
                })}
              </div>
              {ab?.leader && (
                <p className="mt-2 text-xs text-faint">
                  A/B : le titre {ab.leader} convertit {fmtPct(ab.lift, 0)} de mieux (confiance {fmtPct(ab.confidence, 0)}
                  {ab.confidence < 0.9 ? ", pas encore significatif" : ""}).
                </p>
              )}
            </div>
          </div>
          {metrics.byChannel.length > 0 && (
            <div className="mt-6 border-t border-border pt-4">
              <div className="mb-2 text-xs font-medium text-muted">Provenance du trafic</div>
              <div className="flex flex-wrap gap-2">
                {metrics.byChannel.map((c) => (
                  <Badge key={c.channel}>
                    {c.channel} · {c.views} vues · {c.signups} emails
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card title="L'idée">
          <dl className="space-y-4 text-sm">
            {[
              ["Problème", idea.problem],
              ["Cible", idea.target],
              ["Solution", idea.solution],
              ["Monétisation", idea.monetization],
              ["Pourquoi maintenant", idea.rationale],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-medium uppercase tracking-wide text-faint">{k}</dt>
                <dd className="mt-1 leading-relaxed">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Notation" action={<ScorePill total={idea.total} />}>
          <ScoreBars scores={idea.scores} />
          {idea.risks.length > 0 && (
            <div className="mt-6">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-faint">Risques</div>
              <ul className="space-y-1.5 text-sm">
                {idea.risks.map((r) => (
                  <li key={r} className="flex gap-2">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      {idea.research && (
        <Card title="Étude de marché (recherche web)">
          <div className="prose-labo text-sm" dangerouslySetInnerHTML={{ __html: renderMarkdown(idea.research) }} />
        </Card>
      )}

      {evidence.length > 0 && (
        <Card title="Signaux à l'origine de l'idée">
          <ul className="space-y-3 text-sm">
            {evidence.map((s) => (
              <li key={s.id} className="flex items-start gap-3">
                <Badge className="shrink-0">{SOURCES[s.source]?.label ?? s.source}</Badge>
                <div className="min-w-0">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 hover:underline">
                      {s.title} <ExternalLink className="mt-1 size-3 shrink-0" aria-hidden />
                    </a>
                  ) : (
                    <span>{s.title}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
