import Link from "next/link";
import { FlaskConical, Rss } from "lucide-react";
import { NewsletterForm } from "@/components/client";
import { getSettings } from "@/lib/settings";

const NAV = [
  { href: "/", label: "Accueil" },
  { href: "/journal", label: "Journal" },
  { href: "/idees", label: "Idées testées" },
  { href: "/cimetiere", label: "Cimetière" },
];

export default function SiteLayout({ children }: LayoutProps<"/">) {
  const s = getSettings();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-md bg-text text-bg">
              <FlaskConical className="size-4" aria-hidden />
            </span>
            <span className="hidden sm:inline">{s.brandName}</span>
          </Link>
          <nav className="flex items-center gap-1 overflow-x-auto text-sm [scrollbar-width:none]">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-muted hover:bg-surface-2 hover:text-text">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-20 border-t border-border">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto]">
          <div>
            <div className="font-semibold">{s.brandName}</div>
            <p className="mt-1 max-w-md text-sm text-muted">{s.tagline} Toutes les idées, tous les chiffres, même les échecs.</p>
            <div className="mt-4">
              <NewsletterForm compact />
            </div>
          </div>
          <div className="flex items-start gap-4 text-sm text-muted">
            <a href="/rss.xml" className="inline-flex items-center gap-1.5 hover:text-text">
              <Rss className="size-4" aria-hidden /> RSS
            </a>
            <Link href="/admin" className="hover:text-text">
              Cockpit
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
