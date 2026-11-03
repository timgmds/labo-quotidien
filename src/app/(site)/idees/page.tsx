import type { Metadata } from "next";
import Link from "next/link";
import { IdeaCard } from "@/components/idea";
import { cn, Empty } from "@/components/ui";
import { getTestForIdea, ideaCounts, listIdeas } from "@/lib/repo";
import type { IdeaStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Idées testées" };

const TABS: { key: string; label: string; status: IdeaStatus[] }[] = [
  { key: "testees", label: "Toutes les testées", status: ["testing", "winner", "signal", "dead", "archived"] },
  { key: "en-test", label: "En test", status: ["testing"] },
  { key: "gagnantes", label: "Gagnantes", status: ["winner"] },
  { key: "signaux", label: "Signaux", status: ["signal"] },
  { key: "banque", label: "Banque d'idées", status: ["candidate"] },
];

export default async function IdeasPage({ searchParams }: PageProps<"/idees">) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.vue) ?? TABS[0];
  const ideas = listIdeas({ status: tab.status, order: tab.key === "banque" ? "score" : "recent", limit: 120 });
  const counts = ideaCounts();
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Idées</h1>
      <p className="mt-2 text-muted">
        Chaque idée testée a eu sa page de vente et ses chiffres publics. La banque contient les idées notées mais pas (encore) retenues.
      </p>
      <div className="mt-6 flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const n = t.status.reduce((s, st) => s + counts[st], 0);
          return (
            <Link
              key={t.key}
              href={`/idees?vue=${t.key}`}
              className={cn("rounded-full border px-3 py-1 text-sm", t.key === tab.key ? "border-text bg-text text-bg" : "border-border bg-surface text-muted hover:text-text")}
            >
              {t.label} <span className="tabular opacity-70">{n}</span>
            </Link>
          );
        })}
      </div>
      <div className="mt-6">
        {ideas.length === 0 ? (
          <Empty title="Rien ici pour l'instant" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ideas.map((i) => (
              <IdeaCard key={i.id} idea={i} test={getTestForIdea(i.id)} href={`/idees/${i.slug}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
