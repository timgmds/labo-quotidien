import Link from "next/link";
import { FlaskConical } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-24 text-center">
      <FlaskConical className="size-8 text-faint" aria-hidden />
      <h1 className="text-2xl font-bold tracking-tight">Expérience introuvable</h1>
      <p className="max-w-sm text-muted">Cette page n&apos;existe pas (ou plus). Peut-être une idée partie au cimetière ?</p>
      <Link href="/" className="mt-2 text-sm font-medium text-accent underline underline-offset-4">
        Retour au labo
      </Link>
    </div>
  );
}
