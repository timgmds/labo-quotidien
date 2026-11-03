import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { IdeaAnalysis, IdeaHeader } from "@/components/idea-analysis";
import { ButtonLink } from "@/components/ui";
import { getIdeaBySlug, getTestForIdea } from "@/lib/repo";

export async function generateMetadata({ params }: PageProps<"/idees/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const idea = getIdeaBySlug(slug);
  return idea ? { title: idea.title, description: idea.pitch } : {};
}

export default async function PublicIdeaPage({ params }: PageProps<"/idees/[slug]">) {
  const { slug } = await params;
  const idea = getIdeaBySlug(slug);
  if (!idea) notFound();
  const test = getTestForIdea(idea.id);
  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
      <Link href="/idees" className="text-sm text-muted hover:text-text">
        ← Toutes les idées
      </Link>
      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <IdeaHeader idea={idea} />
        {test?.status === "live" && (
          <ButtonLink href={`/t/${test.slug}?utm_source=fiche`} className="shrink-0">
            Page de test <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        )}
      </div>
      <div className="mt-8">
        <IdeaAnalysis idea={idea} test={test} />
      </div>
    </div>
  );
}
