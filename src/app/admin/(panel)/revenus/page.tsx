import { Trash2 } from "lucide-react";
import { Submit } from "@/components/submit";
import { Badge, Card, cn, Empty, inputCls, Stat } from "@/components/ui";
import { objectiveStatus } from "@/lib/objective";
import { listIdeas, listRevenue } from "@/lib/repo";
import { getSettings } from "@/lib/settings";
import { dayOf, fmtDay, fmtEuro } from "@/lib/utils";
import { addRevenueEntry, removeRevenue } from "../../actions";

export default function RevenuePage() {
  const s = getSettings();
  const obj = objectiveStatus(s);
  const entries = listRevenue();
  const ideas = listIdeas({ status: ["testing", "winner", "signal"], limit: 100 });
  const base = s.siteUrl.replace(/\/$/, "");
  const webhooks = [
    { name: "Stripe", ok: Boolean(process.env.STRIPE_WEBHOOK_SECRET), url: `${base}/api/webhooks/stripe`, hint: "Événement checkout.session.completed" },
    { name: "Gumroad", ok: Boolean(process.env.GUMROAD_WEBHOOK_SECRET), url: `${base}/api/webhooks/gumroad?secret=…&slug=<slug>`, hint: "Ping de vente Gumroad" },
  ];

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Revenus</h1>
        <p className="mt-1 text-sm text-muted">Les ventes arrivent automatiquement par webhook (Stripe, Gumroad) ou s&apos;ajoutent à la main (affiliation, pub, sponsors…).</p>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="30 derniers jours" value={fmtEuro(obj.revenue30)} hint={`objectif ${fmtEuro(obj.targetMonthly)}`} accent />
        <Stat label="Dont récurrent" value={fmtEuro(obj.recurring30)} hint="abonnements" />
        <Stat label="Cumul" value={fmtEuro(obj.revenueTotal)} />
        <Stat label="Ventes" value={entries.length} />
      </div>

      <Card title="Ajouter un revenu">
        <form action={addRevenueEntry} className="grid gap-3 sm:grid-cols-6">
          <input name="amount" required type="number" step="0.01" min="0" placeholder="Montant €" className={cn(inputCls, "sm:col-span-1")} />
          <select name="idea_id" className={cn(inputCls, "sm:col-span-2")} defaultValue="">
            <option value="">Sans idée associée</option>
            {ideas.map((i) => (
              <option key={i.id} value={i.id}>
                {i.title}
              </option>
            ))}
          </select>
          <input name="source" placeholder="Source (affiliation, pub…)" className={cn(inputCls, "sm:col-span-1")} />
          <input name="date" type="date" defaultValue={dayOf()} className={cn(inputCls, "sm:col-span-1")} />
          <label className="flex items-center gap-2 text-sm sm:col-span-1">
            <input type="checkbox" name="recurring" className="size-4 accent-[var(--accent)]" /> Récurrent
          </label>
          <input name="note" placeholder="Note (optionnelle)" className={cn(inputCls, "sm:col-span-5")} />
          <Submit className="sm:col-span-1">Ajouter</Submit>
        </form>
      </Card>

      <Card title="Encaissements automatiques">
        <ul className="space-y-3 text-sm">
          {webhooks.map((w) => (
            <li key={w.name} className="flex flex-wrap items-center gap-3">
              <Badge className={w.ok ? "text-good" : ""}>{w.ok ? "Configuré" : "Non configuré"}</Badge>
              <span className="font-medium">{w.name}</span>
              <code className="min-w-0 truncate text-xs text-muted">{w.url}</code>
              <span className="text-xs text-faint">{w.hint}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Historique" pad={false}>
        {entries.length === 0 ? (
          <Empty title="Aucun revenu pour l'instant">Le premier euro est le plus dur. Il arrivera d&apos;une idée gagnante.</Empty>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="w-24 font-semibold tabular">{fmtEuro(e.amount_cents / 100, true)}</span>
                <span className="text-xs text-faint">{fmtDay(e.occurred_at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>
                <Badge>{e.source}</Badge>
                {e.recurring ? <Badge>récurrent</Badge> : null}
                <span className="min-w-0 flex-1 truncate text-muted">{e.idea_title ?? e.note ?? ""}</span>
                <form action={removeRevenue.bind(null, e.id)}>
                  <button className="rounded p-1 text-faint hover:text-critical" aria-label="Supprimer">
                    <Trash2 className="size-4" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
