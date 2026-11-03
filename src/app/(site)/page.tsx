import Link from "next/link";
import { ArrowRight, Beaker, Gavel, Radar, Rocket } from "lucide-react";
import { NewsletterForm } from "@/components/client";
import { IdeaCard, ScoreBars } from "@/components/idea";
import { Badge, ButtonLink, Card, Meter, ScorePill } from "@/components/ui";
import { db } from "@/lib/db";
import { family } from "@/lib/families";
import { objectiveStatus } from "@/lib/objective";
import { getTestForIdea, listIdeas, listJournal } from "@/lib/repo";
import { getSettings } from "@/lib/settings";
import { fmtDay, fmtEuro, fmtNum } from "@/lib/utils";

export default function Home() {
  const s = getSettings();
  const obj = objectiveStatus(s);
  const current = listIdeas({ status: "testing", limit: 1 })[0] ?? listIdeas({ status: ["winner", "signal", "dead", "archived"], limit: 1 })[0];
  const currentTest = current ? getTestForIdea(current.id) : null;
  const journal = listJournal(3);
  const best = listIdeas({ status: ["winner", "signal"], order: "score", limit: 3 });
  const count = (sql: string) => (db().prepare(sql).get() as { n: number }).n;
  const analysed = count("SELECT COUNT(*) AS n FROM ideas");
  const signals = count("SELECT COUNT(*) AS n FROM signals");
  const dead = count("SELECT COUNT(*) AS n FROM ideas WHERE status IN ('dead', 'archived')");

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <section className="pb-12 pt-14 sm:pt-20">
        <Badge className="mb-5">
          <span className="live-dot inline-block size-1.5 rounded-full bg-accent" /> Jour {obj.dayNumber} sur {obj.daysTotal}
        </Badge>
        <h1 className="max-w-3xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
          Une idée de revenu passif testée <span className="text-accent">chaque jour</span>.
        </h1>
        <p className="mt-5 max-w-2xl text-pretty text-lg text-muted">
          Chaque matin, un robot lit le web, en tire des idées de micro-business, les note sans complaisance et met la meilleure à l&apos;épreuve avec une vraie
          page de vente. Sept jours plus tard : verdict. Objectif : {fmtEuro(s.objectiveMonthly)} par mois en {s.objectiveDays} jours.
        </p>
        <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
          {[
            { k: "Signaux lus", v: fmtNum(signals) },
            { k: "Idées analysées", v: fmtNum(analysed) },
            { k: "Tests publiés", v: fmtNum(obj.testsTotal) },
            { k: "Revenus 30 jours", v: fmtEuro(obj.revenue30) },
          ].map((x) => (
            <div key={x.k} className="bg-surface px-5 py-4">
              <dt className="text-xs text-muted">{x.k}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-tight tabular">{x.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {current && (
        <section className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent">{current.status === "testing" ? "En test en ce moment" : "Dernier test"}</span>
              <ScorePill total={current.total} />
            </div>
            <h2 className="mt-3 text-2xl font-bold leading-tight tracking-tight">{current.title}</h2>
            <p className="mt-2 text-muted">{current.pitch}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <Badge>{family(current.family).label}</Badge>
              <Badge>{current.price_eur ? fmtEuro(current.price_eur) : "Gratuit"}</Badge>
              <Badge>Cible : {current.target}</Badge>
            </div>
            <p className="mt-4 text-sm leading-relaxed">{current.rationale}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {currentTest && (
                <ButtonLink href={`/t/${currentTest.slug}?utm_source=labo`}>
                  Voir la page de test <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
              )}
              <ButtonLink href={`/idees/${current.slug}`} variant="ghost">
                L&apos;analyse complète
              </ButtonLink>
            </div>
          </Card>
          <Card title="Notation">
            <ScoreBars scores={current.scores} />
            <p className="mt-4 text-xs text-faint">Chaque critère est noté de 0 à 10. Le score global est une moyenne pondérée, pénalisée si l&apos;idée ressemble à un test passé.</p>
          </Card>
        </section>
      )}

      <section className="mt-16">
        <h2 className="text-xl font-semibold tracking-tight">Le chemin vers {fmtEuro(s.objectiveMonthly)}/mois</h2>
        <p className="mt-1 text-sm text-muted">
          {obj.phaseLabel} — {obj.phaseGoal}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {obj.milestones.map((m) => (
            <div key={m.id} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{m.label}</span>
                <span className="tabular text-muted">
                  {m.unit === "€" ? fmtEuro(m.current) : fmtNum(m.current)} / {m.unit === "€" ? fmtEuro(m.target) : fmtNum(m.target)}
                </span>
              </div>
              <div className="mt-2.5">
                <Meter value={m.current} max={m.target} label={m.label} />
              </div>
              <div className="mt-2 text-xs text-faint">{m.done ? "Atteint ✓" : `Échéance : jour ${m.dueDay}`}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-semibold tracking-tight">Comment fonctionne le labo</h2>
        <ol className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            { icon: Radar, t: "Collecte", d: "Hacker News, Reddit, Google Trends, Product Hunt, GitHub : les besoins exprimés et les tendances du jour." },
            { icon: Beaker, t: "Analyse", d: "L'IA propose des idées et les note sur 5 critères : demande, coût du test, passivité, premier euro, concurrence." },
            { icon: Rocket, t: "Test", d: "La meilleure idée reçoit sa page de vente, avec deux titres en A/B test et un kit de diffusion." },
            { icon: Gavel, t: "Verdict", d: `Après ${s.testDays} jours, les chiffres tranchent : gagnante, signal ou cimetière.` },
          ].map((step, i) => (
            <li key={step.t} className="rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <step.icon className="size-4 text-accent" aria-hidden />
                {i + 1}. {step.t}
              </div>
              <p className="mt-2 text-sm text-muted">{step.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {journal.length > 0 && (
        <section className="mt-16">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Derniers jours</h2>
            <Link href="/journal" className="text-sm text-muted hover:text-text">
              Tout le journal →
            </Link>
          </div>
          <div className="mt-5 divide-y divide-border rounded-xl border border-border bg-surface">
            {journal.map((e) => (
              <Link key={e.day} href={`/journal/${e.day}`} className="flex flex-col gap-1 px-5 py-4 hover:bg-surface-2 sm:flex-row sm:items-baseline sm:gap-6">
                <span className="w-36 shrink-0 text-sm text-faint">{fmtDay(e.day)}</span>
                <span className="font-medium">{e.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {best.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-semibold tracking-tight">Les idées qui ont accroché</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {best.map((i) => (
              <IdeaCard key={i.id} idea={i} test={getTestForIdea(i.id)} href={`/idees/${i.slug}`} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-16 rounded-2xl border border-border bg-surface p-8 sm:p-10">
        <h2 className="text-2xl font-bold tracking-tight">Suis l&apos;expérience</h2>
        <p className="mt-2 max-w-xl text-muted">
          Le journal du labo, chaque jour : l&apos;idée testée, les chiffres réels, les leçons. {dead > 0 ? `Déjà ${dead} idée(s) enterrée(s) au cimetière — on apprend autant des échecs.` : ""}
        </p>
        <div className="mt-6">
          <NewsletterForm />
        </div>
      </section>
    </div>
  );
}
