import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, ExternalLink, Hammer, ListChecks } from "lucide-react";
import { CopyButton } from "@/components/client";
import { IdeaAnalysis, IdeaHeader } from "@/components/idea-analysis";
import { Submit } from "@/components/submit";
import { Badge, Card, cn, Empty, inputCls } from "@/components/ui";
import { getIdea, getTestForIdea, listLeads } from "@/lib/repo";
import { getSettings } from "@/lib/settings";
import type { IdeaStatus } from "@/lib/types";
import { fmtDateTime } from "@/lib/utils";
import { deleteIdea, endTestNow, extendTest, launchIdea, setIdeaStatus, setPaymentLink } from "../../../actions";

const DECISIONS: { status: IdeaStatus; label: string }[] = [
  { status: "winner", label: "Gagnante" },
  { status: "signal", label: "Signal" },
  { status: "dead", label: "Abandonner" },
  { status: "archived", label: "Non concluante" },
];

export default async function AdminIdeaPage({ params }: PageProps<"/admin/idees/[id]">) {
  const { id } = await params;
  const idea = getIdea(Number(id));
  if (!idea) notFound();
  const test = getTestForIdea(idea.id);
  const s = getSettings();
  const base = `${s.siteUrl.replace(/\/$/, "")}/t/${test?.slug ?? idea.slug}`;
  const leads = test ? listLeads(test.id) : [];
  const kit = test?.distribution;
  const link = (src: string) => `${base}?utm_source=${src}`;

  return (
    <>
      <Link href="/admin/idees" className="text-sm text-muted hover:text-text">
        ← Idées
      </Link>
      <IdeaHeader idea={idea} />

      <Card title="Décision">
        <div className="flex flex-wrap items-center gap-2">
          {idea.status === "candidate" && (
            <form action={launchIdea.bind(null, idea.id)}>
              <Submit pendingLabel="Préparation de la page…">Lancer le test de cette idée</Submit>
            </form>
          )}
          {DECISIONS.filter((d) => d.status !== idea.status).map((d) => (
            <form key={d.status} action={setIdeaStatus.bind(null, idea.id, d.status)}>
              <Submit variant="ghost" className="py-1.5 text-xs">
                Marquer « {d.label} »
              </Submit>
            </form>
          ))}
        </div>
        {idea.decision_note && <p className="mt-3 text-sm text-muted">{idea.decision_note.split("\n")[0]}</p>}
      </Card>

      {test && (
        <Card title="Page de test">
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/t/${test.slug}?utm_source=admin`} target="_blank" className="inline-flex items-center gap-1.5 break-all font-mono text-sm text-accent hover:underline">
              {base} <ExternalLink className="size-3.5 shrink-0" aria-hidden />
            </a>
            <CopyButton text={base} />
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <form action={setPaymentLink.bind(null, test.id)} className="space-y-2">
              <label className="text-xs font-medium text-muted" htmlFor="payment_link">
                Lien de paiement (Stripe Payment Link, Lemon Squeezy…) — sinon le bouton ouvre la liste d&apos;attente
              </label>
              <div className="flex gap-2">
                <input id="payment_link" name="payment_link" type="url" defaultValue={test.payment_link ?? ""} placeholder="https://buy.stripe.com/…" className={inputCls} />
                <Submit variant="ghost">Enregistrer</Submit>
              </div>
              <p className="text-xs text-faint">Le slug du test est transmis en client_reference_id : le webhook Stripe attribue la vente au bon test.</p>
            </form>
            <div className="flex flex-wrap items-start gap-2">
              {test.status === "live" ? (
                <form action={endTestNow.bind(null, test.id)}>
                  <Submit variant="ghost" confirm="Clore le test maintenant et calculer le verdict ?">
                    Clore et juger maintenant
                  </Submit>
                </form>
              ) : (
                <Badge>Test terminé</Badge>
              )}
              <form action={extendTest.bind(null, test.id, 3)}>
                <Submit variant="ghost">{test.status === "live" ? "Prolonger de 3 jours" : "Relancer 3 jours"}</Submit>
              </form>
            </div>
          </div>
        </Card>
      )}

      <IdeaAnalysis idea={idea} test={test} />

      {kit?.reddit_post && (
        <section id="kit" className="scroll-mt-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Kit de diffusion</h2>
            <p className="text-sm text-muted">Chaque lien porte sa source (utm_source) : la provenance des visites et des emails s&apos;affiche dans les résultats du test.</p>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Reddit" action={<CopyButton text={`${kit.reddit_post.title}\n\n${kit.reddit_post.body}`} />}>
              <div className="font-medium">{kit.reddit_post.title}</div>
              <p className="mt-2 whitespace-pre-line text-sm text-muted">{kit.reddit_post.body}</p>
              <LinkRow url={link("reddit")} />
            </Card>
            <Card title="LinkedIn" action={<CopyButton text={kit.linkedin_post} />}>
              <p className="whitespace-pre-line text-sm text-muted">{kit.linkedin_post}</p>
              <LinkRow url={link("linkedin")} />
            </Card>
            <Card title="Thread X / Bluesky" action={<CopyButton text={kit.x_thread.join("\n\n")} />}>
              <ol className="space-y-2 text-sm">
                {kit.x_thread.map((t, i) => (
                  <li key={i} className="rounded-lg bg-surface-2 p-2.5">
                    {t}
                  </li>
                ))}
              </ol>
              <LinkRow url={link("x")} />
            </Card>
            <Card title="Communautés ciblées">
              <ul className="space-y-3 text-sm">
                {kit.communities.map((c) => (
                  <li key={c.name}>
                    <div className="font-medium">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          {c.name}
                        </a>
                      ) : (
                        c.name
                      )}
                    </div>
                    <div className="text-muted">{c.why}</div>
                  </li>
                ))}
              </ul>
              <LinkRow url={link("communaute")} />
            </Card>
            <Card title="Publicité (si budget)" action={<CopyButton text={`${kit.ad.headline}\n${kit.ad.description}`} />}>
              <div className="font-medium">{kit.ad.headline}</div>
              <p className="mt-1 text-sm text-muted">{kit.ad.description}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {kit.ad.keywords.map((k) => (
                  <Badge key={k}>{k}</Badge>
                ))}
              </div>
              <LinkRow url={link("ads")} />
            </Card>
            <Card title="Si le test est gagnant">
              <ol className="space-y-2 text-sm">
                {kit.build_plan.map((b, i) => (
                  <li key={i} className="flex gap-2.5">
                    <Hammer className="mt-0.5 size-3.5 shrink-0 text-faint" aria-hidden />
                    {b}
                  </li>
                ))}
              </ol>
              {kit.seo_keywords.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1">
                  {kit.seo_keywords.map((k) => (
                    <Badge key={k}>{k}</Badge>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </section>
      )}

      {idea.first_steps.length > 0 && (
        <Card title="Premières étapes proposées">
          <ol className="space-y-2 text-sm">
            {idea.first_steps.map((st, i) => (
              <li key={i} className="flex gap-2.5">
                <ListChecks className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden />
                {st}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {test && (
        <Card
          title={`Inscrits (${leads.length})`}
          pad={false}
          action={
            leads.length > 0 && (
              <a href={`/api/export?leads=${test.id}`} className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text">
                <Download className="size-3.5" aria-hidden /> CSV
              </a>
            )
          }
        >
          {leads.length === 0 ? (
            <Empty title="Aucun email pour l'instant">Les inscriptions à la liste d&apos;attente apparaîtront ici.</Empty>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {leads.slice(0, 50).map((l) => (
                <li key={l.email} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                  <span className="font-mono">{l.email}</span>
                  <span className="text-xs text-faint">
                    titre {l.variant} · {l.channel} · {fmtDateTime(l.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <form action={deleteIdea.bind(null, idea.id)} className="flex justify-end">
        <Submit variant="danger" confirm="Supprimer définitivement cette idée, son test et ses données ?">
          Supprimer l&apos;idée
        </Submit>
      </form>
    </>
  );
}

function LinkRow({ url }: { url: string }) {
  return (
    <div className={cn("mt-4 flex items-center gap-2 border-t border-border pt-3")}>
      <code className="min-w-0 flex-1 truncate text-xs text-muted">{url}</code>
      <CopyButton text={url} label="Lien" />
    </div>
  );
}
