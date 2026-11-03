import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, LogOut, WifiOff } from "lucide-react";
import { AdminNav } from "@/components/admin-nav";
import { aiAvailable } from "@/lib/ai";
import { getSettings } from "@/lib/settings";
import { logout } from "../actions";

export const metadata: Metadata = { title: "Cockpit", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  const s = getSettings();
  const ai = aiAvailable();
  const protectedAdmin = Boolean(process.env.ADMIN_PASSWORD);
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:gap-8">
      <aside className="lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-52 lg:shrink-0">
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch">
          <Link href="/admin" className="px-3 font-semibold tracking-tight">
            {s.brandName}
            <span className="block text-xs font-normal text-faint">Cockpit</span>
          </Link>
          <Link href="/" target="_blank" className="flex items-center gap-1.5 px-3 text-xs text-muted hover:text-text lg:order-last lg:mt-auto">
            Voir le site public <ExternalLink className="size-3" aria-hidden />
          </Link>
        </div>
        <div className="mt-4 lg:mt-6">
          <AdminNav />
        </div>
        {protectedAdmin && (
          <form action={logout} className="mt-4 hidden lg:block">
            <button className="flex items-center gap-2 px-3 text-xs text-muted hover:text-text">
              <LogOut className="size-3.5" aria-hidden /> Se déconnecter
            </button>
          </form>
        )}
      </aside>
      <div className="min-w-0 flex-1 space-y-6">
        {!ai && (
          <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-sm">
            <WifiOff className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <div>
              <strong>Mode hors-ligne.</strong> Aucune clé API Claude détectée : le labo tourne avec des règles simples et un catalogue d&apos;idées. Ajoute{" "}
              <code className="rounded bg-surface-2 px-1">ANTHROPIC_API_KEY</code> dans <code className="rounded bg-surface-2 px-1">.env.local</code> puis redémarre
              pour des analyses, des études de marché et des pages de vente rédigées par Claude.
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
