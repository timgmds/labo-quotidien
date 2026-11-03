import Link from "next/link";
import { Plus } from "lucide-react";
import { Submit } from "@/components/submit";
import { Badge, Card, cn, Empty, inputCls, ScorePill, StatusBadge } from "@/components/ui";
import { FAMILIES, family } from "@/lib/families";
import { getTestForIdea, ideaCounts, listIdeas } from "@/lib/repo";
import type { IdeaStatus } from "@/lib/types";
import { fmtDay, fmtPct } from "@/lib/utils";
import { addManualIdea, launchIdea } from "../../actions";

const TABS: { key: string; label: string; status?: IdeaStatus }[] = [
  { key: "all", label: "Toutes" },
  { key: "testing", label: "En test", status: "testing" },
  { key: "candidate", label: "Banque", status: "candidate" },
  { key: "winner", label: "Gagnantes", status: "winner" },
  { key: "signal", label: "Signaux", status: "signal" },
  { key: "dead", label: "Abandonnées", status: "dead" },
  { key: "archived", label: "Non concluantes", status: "archived" },
];

export default async function AdminIdeas({ searchParams }: PageProps<"/admin/idees">) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.vue) ?? TABS[0];
  const ideas = listIdeas({ status: tab.status, order: tab.status === "candidate" ? "score" : "recent", limit: 300 });
  const counts = ideaCounts();

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Idées & tests</h1>
          <p className="mt-1 text-sm text-muted">Toutes les idées générées. La banque garde les candidates non retenues : tu peux en tester une à la main.</p>
        </div>
      </header>

      <details className="group rounded-xl border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium">
          <Plus className="size-4" aria-hidden /> Ajouter une idée à la main
        </summary>
        <form action={addManualIdea} className="grid gap-3 border-t border-border p-5 sm:grid-cols-2">
          <input name="title" required placeholder="Titre de l'idée" className={cn(inputCls, "sm:col-span-2")} />
          <input name="pitch" placeholder="Promesse en une phrase" className={cn(inputCls, "sm:col-span-2")} />
          <input name="problem" placeholder="Problème résolu" className={inputCls} />
          <input name="target" placeholder="Cible" className={inputCls} />
          <input name="solution" placeholder="Ce qui est vendu" className={inputCls} />
          <div className="flex gap-3">
            <select name="family" className={inputCls} defaultValue="digital-product">
              {FAMILIES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <input name="price" type="number" min="0" step="1" placeholder="Prix €" className={cn(inputCls, "w-28")} />
          </div>
          <div className="sm:col-span-2">
            <Submit>Ajouter à la banque</Submit>
          </div>
        </form>
      </details>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const n = t.status ? counts[t.status] : Object.values(counts).reduce((a, b) => a + b, 0);
          return (
            <Link
              key={t.key}
              href={`/admin/idees?vue=${t.key}`}
              className={cn("rounded-full border px-3 py-1 text-sm", t.key === tab.key ? "border-text bg-text text-bg" : "border-border bg-surface text-muted hover:text-text")}
            >
              {t.label} <span className="tabular opacity-70">{n}</span>
            </Link>
          );
        })}
      </div>

      <Card pad={false}>
        {ideas.length === 0 ? (
          <Empty title="Aucune idée ici" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr className="border-b border-border">
                  <th className="px-5 py-2.5 font-medium">Idée</th>
                  <th className="px-3 py-2.5 font-medium">Score</th>
                  <th className="px-3 py-2.5 font-medium">Statut</th>
                  <th className="px-3 py-2.5 text-right font-medium">Résultat</th>
                  <th className="px-3 py-2.5 font-medium">Créée</th>
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {ideas.map((idea) => {
                  const t = idea.status === "candidate" ? null : getTestForIdea(idea.id);
                  const m = t?.result;
                  return (
                    <tr key={idea.id} className="border-b border-border last:border-0 hover:bg-surface-2">
                      <td className="max-w-md px-5 py-3">
                        <Link href={`/admin/idees/${idea.id}`} className="font-medium hover:underline">
                          {idea.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge>{family(idea.family).short}</Badge>
                          {idea.origin === "heuristic" && <Badge>hors-ligne</Badge>}
                          {idea.origin === "manual" && <Badge>manuelle</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <ScorePill total={idea.total} />
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={idea.status} />
                      </td>
                      <td className="px-3 py-3 text-right text-xs tabular text-muted">
                        {m ? `${m.views} vues · ${m.views ? fmtPct(m.signupRate) : "—"}` : "—"}
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">{fmtDay(idea.created_at.slice(0, 10), { day: "numeric", month: "short" })}</td>
                      <td className="px-5 py-3 text-right">
                        {idea.status === "candidate" && (
                          <form action={launchIdea.bind(null, idea.id)}>
                            <Submit variant="ghost" pendingLabel="Préparation…" className="px-2.5 py-1 text-xs">
                              Tester
                            </Submit>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
