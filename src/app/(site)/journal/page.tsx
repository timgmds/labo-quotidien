import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/ui";
import { mdExcerpt } from "@/lib/markdown";
import { listJournal } from "@/lib/repo";
import { fmtDay } from "@/lib/utils";

export const metadata: Metadata = { title: "Journal" };

export default function JournalIndex() {
  const entries = listJournal(365);
  return (
    <div className="mx-auto max-w-3xl px-4 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Journal du labo</h1>
      <p className="mt-2 text-muted">Une entrée par jour : l&apos;idée testée, les verdicts, les chiffres. Sans filtre.</p>
      <div className="mt-8">
        {entries.length === 0 ? (
          <Empty title="Le journal est encore vide">La première entrée sera publiée après le premier passage du pipeline.</Empty>
        ) : (
          <ol className="relative border-l border-border">
            {entries.map((e) => (
              <li key={e.day} className="mb-8 ml-5">
                <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-bg bg-accent" />
                <time className="text-sm text-faint">{fmtDay(e.day, { weekday: "long", day: "numeric", month: "long" })}</time>
                <Link href={`/journal/${e.day}`} className="mt-0.5 block text-lg font-semibold tracking-tight hover:underline hover:underline-offset-4">
                  {e.title}
                </Link>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{mdExcerpt(e.body)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
