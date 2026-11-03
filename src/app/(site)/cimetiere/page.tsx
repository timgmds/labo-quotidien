import type { Metadata } from "next";
import Link from "next/link";
import { Skull } from "lucide-react";
import { Empty } from "@/components/ui";
import { getTestForIdea, listIdeas } from "@/lib/repo";
import { fmtDay, fmtPct } from "@/lib/utils";

export const metadata: Metadata = { title: "Cimetière des idées" };

export default function Cemetery() {
  const dead = listIdeas({ status: ["dead", "archived"], limit: 300 });
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Cimetière des idées</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Ici reposent les idées qui n&apos;ont pas convaincu. Chacune a eu sa chance, ses visiteurs et ses chiffres. On garde tout : un échec documenté vaut mieux
        qu&apos;une intuition non testée.
      </p>
      <div className="mt-8">
        {dead.length === 0 ? (
          <Empty icon={<Skull className="size-6 text-faint" aria-hidden />} title="Personne n'est encore mort">
            Les premières idées arriveront ici après leur verdict.
          </Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dead.map((idea) => {
              const t = getTestForIdea(idea.id);
              const m = t?.result;
              return (
                <Link
                  key={idea.id}
                  href={`/idees/${idea.slug}`}
                  className="group rounded-t-[48px] rounded-b-xl border border-border bg-surface px-5 pb-5 pt-7 text-center transition-colors hover:border-border-strong"
                >
                  <Skull className="mx-auto size-5 text-faint" aria-hidden />
                  <div className="mt-2 text-xs uppercase tracking-widest text-faint">
                    {fmtDay(idea.created_at.slice(0, 10), { day: "numeric", month: "short" })} — {idea.decided_at ? fmtDay(idea.decided_at.slice(0, 10), { day: "numeric", month: "short" }) : "?"}
                  </div>
                  <h2 className="mt-2 font-semibold leading-snug group-hover:underline group-hover:underline-offset-4">{idea.title}</h2>
                  {m && (
                    <div className="mt-3 text-xs tabular text-muted">
                      {m.views} visites · {m.signups} emails · {m.views ? fmtPct(m.signupRate) : "—"}
                    </div>
                  )}
                  <p className="mt-3 text-left text-sm text-muted">{(idea.decision_note ?? "").split("\n")[0]}</p>
                  {idea.status === "archived" && <div className="mt-3 text-xs font-medium text-faint">Non concluante — pourrait être retestée</div>}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
