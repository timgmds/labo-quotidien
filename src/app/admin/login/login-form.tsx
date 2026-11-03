"use client";

import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { inputCls } from "@/components/ui";
import { login } from "../actions";

export function LoginForm({ next }: { next: string }) {
  const [error, action] = useActionState(login, null);
  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="sr-only" htmlFor="password">
        Mot de passe
      </label>
      <input id="password" name="password" type="password" required autoFocus className={inputCls} placeholder="Mot de passe" />
      {error && <p className="text-sm text-critical">{error}</p>}
      <Submit className="w-full">Entrer</Submit>
    </form>
  );
}
