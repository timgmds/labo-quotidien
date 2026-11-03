import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { mdExcerpt, renderMarkdown } from "@/lib/markdown";
import { getIdea, getJournal, getTestForIdea } from "@/lib/repo";
import { fmtDay } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/journal/[day]">): Promise<Metadata> {
  const { day } = await params;
  const e = getJournal(day);
  return e ? { title: e.title, description: mdExcerpt(e.body, 160) } : {};
}

export default async function JournalEntryPage({ params }: PageProps<"/journal/[day]">) {
  const { day } = await params;
  const entry = getJournal(day);
  if (!entry) notFound();
  const idea = entry.idea_id ? getIdea(entry.idea_id) : null;
  const test = idea ? getTestForIdea(idea.id) : null;
  return (
    <article className="mx-auto max-w-2xl px-4 pt-12 sm:px-6">
      <Link href="/journal" className="text-sm text-muted hover:text-text">
        ← Journal
      </Link>
      <time className="mt-6 block text-sm text-faint">{fmtDay(entry.day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
      <h1 className="mt-1 text-balance text-3xl font-bold leading-tight tracking-tight">{entry.title}</h1>
      <div className="prose-labo mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(entry.body) }} />
      {idea && (
        <div className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
          {test && test.status === "live" && (
            <ButtonLink href={`/t/${test.slug}?utm_source=journal`}>
              Voir la page de test <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          )}
          <ButtonLink href={`/idees/${idea.slug}`} variant="ghost">
            Fiche de l&apos;idée
          </ButtonLink>
        </div>
      )}
    </article>
  );
}
