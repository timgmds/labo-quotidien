import type { ReactNode } from "react";
import { CheckCircle2, Download, XCircle } from "lucide-react";
import { Submit } from "@/components/submit";
import { Card, cn, inputCls } from "@/components/ui";
import { aiAvailable } from "@/lib/ai";
import { CRITERIA, FAMILIES } from "@/lib/families";
import { notifyChannels } from "@/lib/notify";
import { getSettings, MODELS } from "@/lib/settings";
import { SOURCES } from "@/lib/sources";
import type { SourceId } from "@/lib/types";
import { resetLab, updateSettings } from "../../actions";

function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-faint">{hint}</span>}
    </label>
  );
}

function Toggle({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked: boolean; hint?: string }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-[var(--accent)]" />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-faint">{hint}</span>}
      </span>
    </label>
  );
}

export default async function SettingsPage({ searchParams }: PageProps<"/admin/reglages">) {
  const sp = await searchParams;
  const s = getSettings();
  const ch = notifyChannels();
  const status = [
    { label: "Claude (ANTHROPIC_API_KEY)", ok: aiAvailable() },
    { label: "Mot de passe admin (ADMIN_PASSWORD)", ok: Boolean(process.env.ADMIN_PASSWORD) },
    { label: "Discord (DISCORD_WEBHOOK_URL)", ok: ch.discord },
    { label: "Emails (RESEND_API_KEY + RESEND_FROM)", ok: ch.email },
    { label: "Stripe (STRIPE_WEBHOOK_SECRET)", ok: Boolean(process.env.STRIPE_WEBHOOK_SECRET) },
    { label: "Gumroad (GUMROAD_WEBHOOK_SECRET)", ok: Boolean(process.env.GUMROAD_WEBHOOK_SECRET) },
  ];

  return (
    <>
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Réglages</h1>
        <p className="mt-1 text-sm text-muted">Les secrets se règlent dans le fichier .env.local (voir .env.example). Tout le reste est ici.</p>
      </header>
      {sp.ok && <div className="rounded-xl border border-border bg-accent-soft px-4 py-3 text-sm">Réglages enregistrés.</div>}

      <Card title="Connexions">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {status.map((x) => (
            <li key={x.label} className="flex items-center gap-2">
              {x.ok ? <CheckCircle2 className="size-4 text-good" aria-hidden /> : <XCircle className="size-4 text-faint" aria-hidden />}
              <span className={x.ok ? "" : "text-muted"}>{x.label}</span>
            </li>
          ))}
        </ul>
      </Card>

      <form action={updateSettings} className="space-y-6">
        <Card title="Pilote automatique">
          <div className="grid gap-5 sm:grid-cols-2">
            <Toggle name="autopilot" label="Lancer le pipeline chaque jour" defaultChecked={s.autopilot} hint="Si l'app était éteinte à l'heure prévue, le passage est rattrapé au redémarrage." />
            <Field label="Heure du passage quotidien" hint="Fuseau Europe/Paris">
              <input name="runHour" type="number" min={0} max={23} defaultValue={s.runHour} className={inputCls} />
            </Field>
            <Field label="Modèle Claude">
              <select name="model" defaultValue={s.model} className={inputCls}>
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} (${m.input} / ${m.output} par million de tokens)
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Effort de réflexion" hint="« medium » est un bon compromis qualité / coût.">
              <select name="effort" defaultValue={s.effort} className={inputCls}>
                <option value="low">Faible</option>
                <option value="medium">Moyen</option>
                <option value="high">Élevé</option>
              </select>
            </Field>
            <Toggle name="webResearch" label="Étude de concurrence par recherche web" defaultChecked={s.webResearch} hint="5 recherches maximum par jour (≈ 0,05 $)." />
            <Field label="Idées candidates par passage">
              <input name="candidatesPerRun" type="number" min={2} max={12} defaultValue={s.candidatesPerRun} className={inputCls} />
            </Field>
          </div>
        </Card>

        <Card title="Ce que le labo cherche">
          <div className="grid gap-5">
            <Field label="Marché visé">
              <input name="market" defaultValue={s.market} className={inputCls} />
            </Field>
            <Field label="Contraintes" hint="Transmises telles quelles à l'IA pour filtrer les idées.">
              <textarea name="constraints" defaultValue={s.constraints} rows={2} className={inputCls} />
            </Field>
            <div>
              <div className="text-sm font-medium">Familles de business autorisées</div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {FAMILIES.map((f) => (
                  <Toggle key={f.id} name={`fam_${f.id}`} label={f.label} defaultChecked={!s.focusFamilies.length || s.focusFamilies.includes(f.id)} />
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium">Sources de signaux</div>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {(Object.keys(SOURCES) as SourceId[]).map((k) => (
                  <Toggle key={k} name={`source_${k}`} label={SOURCES[k].label} defaultChecked={s.sources[k]} />
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium">Poids des critères</div>
              <div className="mt-2 grid gap-3 sm:grid-cols-5">
                {CRITERIA.map((c) => (
                  <Field key={c.id} label={c.label}>
                    <input name={`w_${c.id}`} type="number" min={0} max={10} step={0.5} defaultValue={s.weights[c.id]} className={inputCls} />
                  </Field>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card title="Règles des tests">
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Durée d'un test (jours)">
              <input name="testDays" type="number" min={1} max={30} defaultValue={s.testDays} className={inputCls} />
            </Field>
            <Field label="Visites minimum pour conclure">
              <input name="minViews" type="number" min={1} defaultValue={s.minViews} className={inputCls} />
            </Field>
            <Field label="Seuil « signal » (% d'emails)">
              <input name="signalRate" type="number" step={0.5} defaultValue={s.signalRate} className={inputCls} />
            </Field>
            <Field label="Seuil « gagnante » (% d'emails)">
              <input name="winnerRate" type="number" step={0.5} defaultValue={s.winnerRate} className={inputCls} />
            </Field>
            <Field label="Seuil « signal » (% de clics offre)">
              <input name="ctaSignalRate" type="number" step={0.5} defaultValue={s.ctaSignalRate} className={inputCls} />
            </Field>
          </div>
          <p className="mt-4 text-xs text-faint">Une précommande payée suffit toujours à rendre une idée gagnante.</p>
        </Card>

        <Card title="Objectif">
          <div className="grid gap-5 sm:grid-cols-4">
            <Field label="Revenu mensuel visé (€)">
              <input name="objectiveMonthly" type="number" min={1} defaultValue={s.objectiveMonthly} className={inputCls} />
            </Field>
            <Field label="Durée du défi (jours)">
              <input name="objectiveDays" type="number" min={7} defaultValue={s.objectiveDays} className={inputCls} />
            </Field>
            <Field label="Date de départ" hint="Vide = premier passage">
              <input name="objectiveStart" type="date" defaultValue={s.objectiveStart ?? ""} className={inputCls} />
            </Field>
            <Field label="Heures max / semaine">
              <input name="maxWeeklyHours" type="number" min={1} defaultValue={s.maxWeeklyHours} className={inputCls} />
            </Field>
          </div>
        </Card>

        <Card title="Site public & notifications">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Nom du labo">
              <input name="brandName" defaultValue={s.brandName} className={inputCls} />
            </Field>
            <Field label="Adresse publique du site" hint="Utilisée dans les liens des kits de diffusion, le RSS et les notifications.">
              <input name="siteUrl" type="url" defaultValue={s.siteUrl} className={inputCls} />
            </Field>
            <Field label="Accroche" className="sm:col-span-2">
              <input name="tagline" defaultValue={s.tagline} className={inputCls} />
            </Field>
            <Toggle name="notifyDiscord" label="Résumé quotidien sur Discord" defaultChecked={s.notifyDiscord} />
            <Toggle name="notifyEmail" label="Envoyer le journal aux abonnés par email" defaultChecked={s.notifyEmail} hint="Nécessite Resend." />
          </div>
        </Card>

        <div className="flex justify-end">
          <Submit>Enregistrer les réglages</Submit>
        </div>
      </form>

      <Card title="Données">
        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/export" className="inline-flex items-center gap-2 rounded-lg border border-border px-3.5 py-2 text-sm font-medium hover:bg-surface-2">
            <Download className="size-4" aria-hidden /> Exporter tout (JSON)
          </a>
          <form action={resetLab}>
            <Submit variant="danger" confirm="Effacer toutes les idées, tests, signaux, revenus et le journal ? Les réglages sont conservés.">
              Remettre le labo à zéro
            </Submit>
          </form>
        </div>
      </Card>
    </>
  );
}
