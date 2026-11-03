"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, FlaskConical, History, Lightbulb, Radar, Settings } from "lucide-react";
import { cn } from "./ui";

const ITEMS = [
  { href: "/admin", label: "Cockpit", icon: FlaskConical },
  { href: "/admin/idees", label: "Idées & tests", icon: Lightbulb },
  { href: "/admin/signaux", label: "Signaux", icon: Radar },
  { href: "/admin/revenus", label: "Revenus", icon: Coins },
  { href: "/admin/runs", label: "Historique", icon: History },
  { href: "/admin/reglages", label: "Réglages", icon: Settings },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col">
      {ITEMS.map((it) => {
        const active = it.href === "/admin" ? path === "/admin" : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={cn(
              "flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm",
              active ? "bg-surface-2 font-medium text-text" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <it.icon className="size-4" aria-hidden />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
