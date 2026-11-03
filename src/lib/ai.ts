import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { CRITERIA, FAMILIES, FAMILY_IDS } from "./families";
import { priceOf, type Settings } from "./settings";
import type { DistributionKit, Idea, LandingContent, RunUsage, Signal } from "./types";

/**
 * Intégration Claude. Toutes les sorties sont en JSON structuré (validé par Zod)
 * sauf la recherche web, qui produit une note de synthèse en markdown.
 */

export function aiAvailable(): boolean {
  if (process.env.LABO_AI === "off") return false;
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.LABO_AI === "on");
}

let _client: Anthropic | null = null;
function client(): Anthropic {
  _client ??= new Anthropic({ maxRetries: 3, timeout: 10 * 60_000 });
  return _client;
}

export class UsageMeter {
  usage: RunUsage = { calls: 0, inputTokens: 0, outputTokens: 0, webSearches: 0, costUsd: 0 };
  constructor(private model: string) {}
  add(u: Anthropic.Beta.BetaUsage) {
    const price = priceOf(this.model);
    const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    const searches = u.server_tool_use?.web_search_requests ?? 0;
    this.usage.calls++;
    this.usage.inputTokens += input;
    this.usage.outputTokens += u.output_tokens;
    this.usage.webSearches += searches;
    this.usage.costUsd += (input * price.input + u.output_tokens * price.output) / 1_000_000 + searches * 0.01;
  }
}

const SYSTEM = `Tu es l'analyste du « Labo Quotidien », un laboratoire qui teste publiquement une idée de revenu passif par jour.
Ta mission : transformer des signaux bruts du web en micro-business testables en 24 h par une seule personne, puis préparer et juger ces tests.

Principes non négociables :
- Honnêteté radicale : la plupart des idées échouent. Note sévèrement, ne gonfle jamais un score pour faire plaisir.
- N'invente jamais de chiffres, de témoignages, de clients, de concurrents ni de statistiques. Si tu ne sais pas, dis-le.
- Privilégie les modèles réellement passifs : produits numériques, outils automatisés, contenus evergreen. Évite le service, le stock, le support lourd.
- Un test = une page de vente + un bouton d'achat ou de liste d'attente + du trafic. L'idée doit pouvoir être présentée ainsi avant d'être construite.
- Écris en français clair et concret, sans jargon marketing creux.`;

function fallbackParams(model: string) {
  // Le repli côté serveur n'existe pas pour Haiku : on ne l'active que pour Opus / Sonnet.
  if (model.startsWith("claude-haiku")) return {};
  return { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };
}

async function structured<T>(
  schema: z.ZodType<T>,
  prompt: string,
  settings: Settings,
  meter: UsageMeter,
): Promise<T> {
  const res = await client().beta.messages.parse({
    model: settings.model,
    max_tokens: 16000,
    ...fallbackParams(settings.model),
    output_config: { effort: settings.effort, format: betaZodOutputFormat(schema) },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  meter.add(res.usage);
  if (res.stop_reason === "refusal") {
    throw new Error(`Claude a refusé la requête (${res.stop_details?.category ?? "catégorie inconnue"}).`);
  }
  if (res.stop_reason === "max_tokens") throw new Error("Réponse tronquée (max_tokens atteint).");
  if (!res.parsed_output) throw new Error("Réponse JSON invalide.");
  return res.parsed_output as T;
}

// --------------------------------------------------------------- Idéation

const IdeaSchema = z.object({
  title: z.string().describe("Nom court et concret de l'idée (max 70 caractères)"),
  pitch: z.string().describe("Promesse en une phrase, du point de vue du client"),
  problem: z.string(),
  target: z.string().describe("Cible précise (qui exactement, où, dans quelle situation)"),
  solution: z.string().describe("Ce qui est vendu concrètement et comment c'est livré"),
  family: z.enum(FAMILY_IDS),
  monetization: z.string(),
  price_eur: z.number().describe("Prix de lancement en euros (0 si gratuit monétisé autrement)"),
  evidence_signal_ids: z.array(z.number().int()).describe("Identifiants des signaux qui justifient l'idée"),
  scores: z.object({
    demand: z.number().int(),
    test_cost: z.number().int(),
    passivity: z.number().int(),
    time_to_money: z.number().int(),
    competition: z.number().int(),
  }),
  rationale: z.string().describe("Pourquoi maintenant, pourquoi cette cible, en 2-4 phrases"),
  risks: z.array(z.string()).describe("2 à 4 risques concrets"),
  first_steps: z.array(z.string()).describe("3 à 5 étapes pour lancer le test aujourd'hui"),
  keywords: z.array(z.string()),
});

export type AiIdea = z.infer<typeof IdeaSchema>;

export async function aiIdeate(
  signals: Signal[],
  pastTitles: string[],
  settings: Settings,
  meter: UsageMeter,
): Promise<AiIdea[]> {
  const families = FAMILIES.filter((f) => !settings.focusFamilies.length || settings.focusFamilies.includes(f.id))
    .map((f) => `- ${f.id} : ${f.label} — ${f.description}`)
    .join("\n");
  const criteria = CRITERIA.map((c) => `- ${c.id} (${c.label}) : ${c.hint}`).join("\n");
  const signalList = signals
    .map((s) => `[${s.id}] (${s.source}, popularité ${Math.round(s.popularity)}) ${s.title}${s.content ? ` — ${s.content.slice(0, 280)}` : ""}`)
    .join("\n");

  const prompt = `Marché visé : ${settings.market}
Contraintes : ${settings.constraints}

Familles de business autorisées :
${families}

Critères de notation (entiers de 0 à 10, 5 = moyen ; 9-10 seulement avec une preuve forte dans les signaux) :
${criteria}

Idées déjà testées (ne les reproduis pas, même reformulées) :
${pastTitles.slice(0, 80).map((t) => `- ${t}`).join("\n") || "- (aucune)"}

Signaux collectés aujourd'hui :
${signalList}

Propose exactement ${settings.candidatesPerRun} idées distinctes, chacune ancrée dans au moins un signal quand c'est possible
(adapte au marché visé : un besoin exprimé en anglais peut devenir une idée pour un public francophone).
Varie les familles. Préfère une niche précise et mal servie à un marché large et saturé.`;

  const out = await structured(z.object({ ideas: z.array(IdeaSchema) }), prompt, settings, meter);
  const valid = new Set(signals.map((s) => s.id));
  return out.ideas.map((i) => ({ ...i, evidence_signal_ids: i.evidence_signal_ids.filter((id) => valid.has(id)) }));
}

// --------------------------------------------------------- Recherche web

export async function aiResearch(idea: Idea, settings: Settings, meter: UsageMeter): Promise<string> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    {
      role: "user",
      content: `Fais une recherche de marché express (5 recherches web maximum) pour cette idée :

Titre : ${idea.title}
Promesse : ${idea.pitch}
Cible : ${idea.target}
Solution : ${idea.solution}
Prix envisagé : ${idea.price_eur} €
Marché : ${settings.market}

Réponds en markdown, 250 mots maximum, avec exactement ces sections :
## Concurrents
(liste à puces : nom — lien — prix constaté. Uniquement des concurrents trouvés dans tes recherches.)
## Ce qu'ils ratent
## Verdict marché
(une phrase : marché vide, ouvert, disputé ou saturé, et pourquoi)`,
    },
  ];
  let text = "";
  for (let i = 0; i < 4; i++) {
    const res = await client().beta.messages.create({
      model: settings.model,
      max_tokens: 16000,
      ...fallbackParams(settings.model),
      output_config: { effort: settings.effort },
      system: SYSTEM,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }],
      messages,
    });
    meter.add(res.usage);
    if (res.stop_reason === "refusal") throw new Error("Recherche refusée par Claude.");
    if (res.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: res.content });
      continue;
    }
    text = res.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    break;
  }
  return text.trim();
}

// ----------------------------------------------------- Page de test + kit

const ACCENTS = ["emerald", "indigo", "amber", "rose", "sky", "violet"] as const;

const TestKitSchema = z.object({
  product_name: z.string().describe("Nom commercial court du produit"),
  headline_a: z.string().describe("Titre principal, angle bénéfice (max 70 caractères)"),
  headline_b: z.string().describe("Titre alternatif, angle douleur/problème — un vrai angle différent pour l'A/B test"),
  subheadline: z.string(),
  bullets: z.array(z.object({ title: z.string(), text: z.string() })).describe("Exactement 3 bénéfices"),
  deliverables: z.array(z.string()).describe("Ce que le client reçoit concrètement (3 à 6 éléments)"),
  price_eur: z.number(),
  anchor_price_eur: z.number().nullable().describe("Prix barré honnête (prix public prévu après le lancement) ou null"),
  cta_label: z.string().describe("Texte du bouton d'achat, max 30 caractères"),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).describe("3 ou 4 questions"),
  accent: z.enum(ACCENTS),
  distribution: z.object({
    communities: z
      .array(z.object({ name: z.string(), url: z.string().nullable(), why: z.string() }))
      .describe("5 communautés réelles où la cible se trouve"),
    reddit_post: z.object({ title: z.string(), body: z.string() }),
    x_thread: z.array(z.string()).describe("3 à 5 tweets"),
    linkedin_post: z.string(),
    ad: z.object({ headline: z.string(), description: z.string(), keywords: z.array(z.string()) }),
    seo_keywords: z.array(z.string()),
    build_plan: z.array(z.string()).describe("Étapes pour construire le vrai produit si le test est gagnant (5 à 8)"),
  }),
});

export async function aiTestKit(
  idea: Idea,
  settings: Settings,
  meter: UsageMeter,
): Promise<{ landing: LandingContent; distribution: DistributionKit }> {
  const prompt = `Prépare le test de 24 h de cette idée : une page de vente en pré-lancement et le kit pour lui envoyer du trafic.

Idée : ${idea.title}
Promesse : ${idea.pitch}
Problème : ${idea.problem}
Cible : ${idea.target}
Solution : ${idea.solution}
Prix envisagé : ${idea.price_eur} €
Monétisation : ${idea.monetization}
${idea.research ? `\nÉtude de marché :\n${idea.research}\n` : ""}
Règles de la page :
- Le produit est en pré-lancement : la page doit le dire honnêtement. Pas de faux témoignages, pas de faux compteurs, pas de fausse urgence.
- Les deux titres doivent tester deux angles vraiment différents.
- Le kit de diffusion doit respecter les règles des communautés (apporter de la valeur, pas de spam). Les liens vers la page seront ajoutés automatiquement.`;
  const out = await structured(TestKitSchema, prompt, settings, meter);
  const { distribution, ...landing } = out;
  return { landing, distribution };
}

// -------------------------------------------------------------- Journal

const JournalSchema = z.object({
  title: z.string().describe("Titre accrocheur mais honnête de l'entrée du jour"),
  body_markdown: z.string().describe("Corps en markdown, 250 à 450 mots, sous-titres ##"),
  lessons: z.array(z.object({ idea_id: z.number().int(), lesson: z.string() })).describe("Une leçon par test terminé"),
});

export async function aiJournal(context: string, settings: Settings, meter: UsageMeter) {
  const prompt = `Écris l'entrée du journal public du jour. Ton : carnet de bord sincère, première personne du pluriel (« on »),
concret, chiffres réels uniquement (ceux fournis ci-dessous), aucune exagération. Termine par ce qu'on surveille demain.

${context}`;
  return structured(JournalSchema, prompt, settings, meter);
}

// ------------------------------------------------------------ Diagnostic

export const SCHEMAS = { ideas: z.object({ ideas: z.array(IdeaSchema) }), testKit: TestKitSchema, journal: JournalSchema };

/** Petit appel de vérification (quelques tokens) pour confirmer que la clé et le modèle répondent. */
export async function aiPing(settings: Settings): Promise<{ model: string; ok: boolean; costUsd: number }> {
  const meter = new UsageMeter(settings.model);
  const out = await structured(
    z.object({ ok: z.boolean(), message: z.string() }),
    "Réponds ok=true et un message de 5 mots maximum confirmant que tu es prêt à analyser des idées.",
    { ...settings, effort: "low" },
    meter,
  );
  return { model: settings.model, ok: out.ok, costUsd: meter.usage.costUsd };
}
