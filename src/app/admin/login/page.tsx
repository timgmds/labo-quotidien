import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/admin";
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7">
        <h1 className="text-xl font-bold tracking-tight">Cockpit du labo</h1>
        <p className="mt-1 text-sm text-muted">Entre le mot de passe défini dans ADMIN_PASSWORD.</p>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
