import Link from "next/link";
import { AlertOctagon, AlertTriangle, ArrowRight, CalendarClock, PartyPopper, Send, Trophy } from "lucide-react";
import { ColumnChart } from "@/components/charts";
import { RunPipeline } from "@/components/client";
import { Card, Empty, Meter, ScorePill, Stat } from "@/components/ui";
import { aiAvailable } from "@/lib/ai";
import { computeMetrics } from "@/lib/metrics";
import { objectiveStatus } from "@/lib/objective";
import { getIdea, listIdeas, listRuns, listTests, totalAiCost, totalLeads } from "@/lib/repo";
import { getSettings } from "@/lib/settings";
import { dayOf, daysBetween, fmtDay, fmtEuro, fmtNum, fmtPct, hourOf } from "@/lib/utils";

export default function Cockpit() {
  const s = getSettings();
  const obj = objectiveStatus(s);
  const runs = listRuns(1);
  const lastRun = runs[0] ?? null;
  const live = listTests("live").map((t) => ({ test: t, idea: getIdea(t.idea_id)!, m: computeMetrics(t) }));
  const today = dayOf();
  const ranToday = lastRun?.day === today && lastRun.status === "success";
  const nextRun = !s.autopilot ? "Pilote automatique désactivé" : ranToday || hourOf() >= s.runHour ? `Demain à ${s.runHour} h` : `Aujourd'hui à ${s.runHour} h`;
  const winners = listIdeas({ status: "winner", limit: 5 });
  const endingSoon = live.filter((l) => Date.parse(l.test.ends_at) - Date.now() < 2 * 86400_000);
  const newest = live.find((l) => dayOf(l.test.started_at) === today);

  const months: { label: string; value: number }[] = [];
  const start = new Date(obj.startDay + "T12:00:00Z");
  for (let i = 0; i < Math.ceil(obj.daysTotal / 30); i++) {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const key = d.toISOString().slice(0, 7);
    months.push({
      label: new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(d),
      value: obj.revenueByMonth.find((r) => r.month === key)?.euros ?? 0,
    });
  }

  return (
    <>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm text-muted">
            Jour {obj.dayNumber} sur {obj.daysTotal} · {obj.daysLeft} jours restants
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{obj.phaseLabel}</h1>
          <p className="mt-1 text-sm text-muted">{obj.phaseGoal}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <CalendarClock className="size-4" aria-hidden />
          Prochain passage : {nextRun} · {aiAvailable() ? s.model : "hors-ligne"}
        </div>
      </header>

      <Card>
        <RunPipeline initialRun={lastRun} />
      </Card>

      {obj.alerts.length > 0 && (
        <div className="space-y-2">
          {obj.alerts.map((a) => {
            const Icon = a.level === "critical" ? AlertOctagon : a.level === "good" ? PartyPopper : AlertTriangle;
            const cls = a.level === "critical" ? "text-critical" : a.level === "good" ? "text-good" : "text-warning";
            return (
              <div key={a.text} className="flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm">
                <Icon className={`mt-0.5 size-4 shrink-0 ${cls}`} aria-hidden />
                <span>{a.text}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenus 30 jours" value={fmtEuro(obj.revenue30)} hint={`${fmtPct(obj.revenue30 / obj.targetMonthly, 0)} de l'objectif`} accent />
        <Stat label="Tests en cours" value={obj.liveTests} hint={`${obj.testsTotal} publiés au total`} />
        <Stat label="Emails collectés" value={fmtNum(totalLeads())} hint={`${obj.signals} idée(s) avec signal`} />
        <Stat label="Coût IA cumulé" value={`${totalAiCost().toFixed(2)} $`} hint="estimation à partir des tokens" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card title={`Objectif : ${fmtEuro(s.objectiveMonthly)} par mois`}>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-semibold tracking-tight tabular">{fmtEuro(obj.revenue30)}</span>
            <span className="text-sm text-muted">sur 30 jours glissants</span>
          </div>
          <div className="mt-4">
            <Meter value={obj.revenue30} max={obj.targetMonthly} label="Progression vers l'objectif mensuel" />
          </div>
          <div className="mt-6">
            <div className="mb-1 text-xs font-medium text-muted">Revenus par mois</div>
            <ColumnChart ariaLabel="Revenus mensuels comparés à l'objectif" data={months} unit="€" target={s.objectiveMonthly} height={170} />
          </div>
        </Card>
        <Card title="Jalons">
          <ul className="space-y-4">
            {obj.milestones.map((m) => {
              const late = !m.done && obj.dayNumber > m.dueDay;
              return (
                <li key={m.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{m.label}</span>
                    <span className="shrink-0 text-xs text-faint">{m.done ? "atteint" : late ? "en retard" : `jour ${m.dueDay}`}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <Meter value={m.current} max={m.target} tone={late ? "warning" : "accent"} label={m.label} />
                    <span className="w-24 shrink-0 text-right text-xs tabular text-muted">
                      {m.unit === "€" ? fmtEuro(m.current) : m.current} / {m.unit === "€" ? fmtEuro(m.target) : m.target}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <Card title="Ta part du travail aujourd'hui (≈ 15 min)">
        <ol className="space-y-3 text-sm">
          <li className="flex items-start gap-3">
            <Send className="mt-0.5 size-4 shrink-0 text-series" aria-hidden />
            {newest ? (
              <span>
                Diffuser le test du jour <strong>{newest.test.landing.product_name}</strong> avec son kit (posts prêts à copier, liens suivis par canal).{" "}
                <Link href={`/admin/idees/${newest.idea.id}#kit`} className="font-medium text-accent underline underline-offset-2">
                  Ouvrir le kit →
                </Link>
              </span>
            ) : (
              <span>Aucun test lancé aujourd&apos;hui pour l&apos;instant : lance le pipeline ou attends le passage automatique.</span>
            )}
          </li>
          <li className="flex items-start gap-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-series" aria-hidden />
            <span>
              {endingSoon.length
                ? `${endingSoon.length} test(s) se terminent dans moins de 48 h : dernière relance de trafic si besoin.`
                : "Aucun test ne se termine dans les 48 h."}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Trophy className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
            {winners.length ? (
              <span>
                {winners.length} idée(s) gagnante(s) : contacte les inscrits et construis la version minimale.{" "}
                <Link href="/admin/idees?vue=winner" className="font-medium text-accent underline underline-offset-2">
                  Voir →
                </Link>
              </span>
            ) : (
              <span>Pas encore de gagnante : c&apos;est normal, on cherche l&apos;exception.</span>
            )}
          </li>
        </ol>
      </Card>

      <Card title="Tests en cours" pad={false} action={<Link href="/admin/idees" className="text-xs text-muted hover:text-text">Tout voir →</Link>}>
        {live.length === 0 ? (
          <Empty title="Aucun test en cours">Lance le pipeline pour générer l&apos;idée du jour et sa page de test.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-border">
                  <th className="px-5 py-2.5 font-medium">Idée</th>
                  <th className="px-3 py-2.5 font-medium">Score</th>
                  <th className="px-3 py-2.5 text-right font-medium">Visites</th>
                  <th className="px-3 py-2.5 text-right font-medium">Clics</th>
                  <th className="px-3 py-2.5 text-right font-medium">Emails</th>
                  <th className="px-3 py-2.5 text-right font-medium">Conv.</th>
                  <th className="px-5 py-2.5 text-right font-medium">Verdict</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {live.map(({ test, idea, m }) => {
                  const left = Math.max(0, daysBetween(today, dayOf(test.ends_at)));
                  return (
                    <tr key={test.id} className="border-b border-border last:border-0 hover:bg-surface-2">
                      <td className="px-5 py-3">
                        <Link href={`/admin/idees/${idea.id}`} className="font-medium hover:underline">
                          {test.landing.product_name}
                        </Link>
                        <div className="max-w-xs truncate text-xs text-faint">{idea.title}</div>
                      </td>
                      <td className="px-3 py-3">
                        <ScorePill total={idea.total} />
                      </td>
                      <td className="px-3 py-3 text-right">{m.views}</td>
                      <td className="px-3 py-3 text-right">{m.ctas}</td>
                      <td className="px-3 py-3 text-right">{m.signups}</td>
                      <td className="px-3 py-3 text-right">{m.views ? fmtPct(m.signupRate) : "—"}</td>
                      <td className="px-5 py-3 text-right text-xs text-muted">{left === 0 ? "demain matin" : `dans ${left} j`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {lastRun && (
        <p className="text-xs text-faint">
          Dernier passage : {fmtDay(lastRun.day)} ({lastRun.trigger === "cron" ? "automatique" : lastRun.trigger === "cli" ? "ligne de commande" : "manuel"}).{" "}
          <Link href="/admin/runs" className="underline underline-offset-2">
            Historique <ArrowRight className="inline size-3" aria-hidden />
          </Link>
        </p>
      )}
    </>
  );
}
