import { EVERGREEN } from "./evergreen";
import { FAMILIES, family } from "./families";
import type { Settings } from "./settings";
import type { AccentId, DistributionKit, FamilyId, Idea, LandingContent, Scores, Signal } from "./types";
import { clamp, similarity, truncate } from "./utils";
import type { AiIdea } from "./ai";

/**
 * Mode hors-ligne : sans clé API, le labo fonctionne quand même avec des règles simples
 * et le catalogue de besoins récurrents. Moins fin que Claude, mais la boucle tourne.
 */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}

function jitter(seed: string, amp = 1): number {
  return ((hash(seed) % 1000) / 1000) * 2 * amp - amp;
}

/** Minuscule initiale sauf pour les sigles (PDF, IA…). */
function lcFirst(s: string): string {
  return /^[A-ZÀ-Ý]{2,}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

function detectFamily(text: string, allowed: FamilyId[]): FamilyId {
  const t = text.toLowerCase();
  let best: FamilyId = allowed.includes("digital-product") ? "digital-product" : allowed[0];
  let bestHits = 0;
  for (const f of FAMILIES) {
    if (!allowed.includes(f.id)) continue;
    const hits = f.keywords.filter((k) => t.includes(k)).length;
    if (hits > bestHits) {
      best = f.id;
      bestHits = hits;
    }
  }
  return best;
}

function cleanTopic(title: string): string {
  return truncate(
    title
      .replace(/^[^—]+—\s*/, "")
      .replace(/^(Ask HN|Show HN|Launch HN)\s*:\s*/i, "")
      .replace(/[«»"]/g, "")
      .trim(),
    60,
  );
}

const TEMPLATES: Record<FamilyId, (topic: string) => { title: string; solution: string }> = {
  "digital-product": (t) => ({ title: `Kit de modèles prêts à l'emploi : ${t}`, solution: `Pack de modèles (Notion, Sheets, PDF) qui fait gagner du temps sur « ${t} »` }),
  "micro-tool": (t) => ({ title: `Outil en ligne gratuit : ${t}`, solution: `Petit outil web gratuit autour de « ${t} », monétisé par une option Pro et l'affiliation` }),
  "programmatic-seo": (t) => ({ title: `Pages guides générées : ${t}`, solution: `Site de pages générées automatiquement depuis des données publiques sur « ${t} »` }),
  directory: (t) => ({ title: `Annuaire curaté : ${t}`, solution: `Annuaire sélectionné à la main sur « ${t} », fiches mises en avant payantes` }),
  "browser-extension": (t) => ({ title: `Extension navigateur : ${t}`, solution: `Extension légère qui règle l'irritant « ${t} », version gratuite + Pro` }),
  "micro-saas": (t) => ({ title: `Micro-SaaS : ${t}`, solution: `Application web minimaliste dédiée à « ${t} », abonnement mensuel` }),
  "digital-assets": (t) => ({ title: `Pack de ressources : ${t}`, solution: `Pack d'assets (icônes, modèles, prompts) autour de « ${t} »` }),
  affiliate: (t) => ({ title: `Comparatif honnête : ${t}`, solution: `Comparatif indépendant et quiz de recommandation sur « ${t} », rémunéré à l'affiliation` }),
  newsletter: (t) => ({ title: `Veille hebdo : ${t}`, solution: `Newsletter hebdomadaire qui résume l'essentiel sur « ${t} »` }),
  "data-api": (t) => ({ title: `Données prêtes à l'emploi : ${t}`, solution: `Jeu de données nettoyé et mis à jour sur « ${t} », en CSV et API` }),
  "print-on-demand": (t) => ({ title: `Collection imprimée : ${t}`, solution: `Designs en impression à la demande inspirés de « ${t} »` }),
  "mini-course": (t) => ({ title: `Guide pratique : ${t}`, solution: `Guide PDF pas à pas pour maîtriser « ${t} »` }),
};

export function heuristicIdeate(signals: Signal[], pastTitles: string[], settings: Settings): AiIdea[] {
  const allowed = settings.focusFamilies.length ? settings.focusFamilies : FAMILIES.map((f) => f.id);
  const fresh = (title: string) => pastTitles.every((p) => similarity(p, title) < 0.3);
  const n = settings.candidatesPerRun;
  const ideas: AiIdea[] = [];
  const seed = new Date().toISOString().slice(0, 10);

  // 1) Idées issues des signaux du jour qui expriment un besoin (hors catalogue)
  const NEED = /besoin exprimé|i would pay|is there (a|an|any)|wish there|looking for|somebodymakethis|appideas|need (a|an)|would love/i;
  const live = signals.filter((s) => s.source !== "evergreen" && NEED.test(`${s.title} ${s.content ?? ""}`)).slice(0, 30);
  for (const s of live) {
    if (ideas.length >= Math.ceil(n / 2)) break;
    const fam = detectFamily(`${s.title} ${s.content ?? ""}`, allowed);
    const topic = cleanTopic(s.title);
    if (topic.length < 12) continue;
    const { title, solution } = TEMPLATES[fam](topic);
    if (!fresh(title) || ideas.some((i) => similarity(i.title, title) > 0.4)) continue;
    const f = family(fam);
    const demandBoost = clamp(Math.round(Math.log10(1 + s.popularity) * 1.5), 0, 3);
    const scores: Scores = {
      demand: clamp(Math.round(f.baseline.demand - 1 + demandBoost + jitter(seed + s.id)), 0, 10),
      test_cost: clamp(Math.round(f.baseline.test_cost + jitter(seed + s.id + "t")), 0, 10),
      passivity: f.baseline.passivity,
      time_to_money: clamp(Math.round(f.baseline.time_to_money + jitter(seed + s.id + "m")), 0, 10),
      competition: clamp(Math.round(f.baseline.competition + jitter(seed + s.id + "c")), 0, 10),
    };
    ideas.push({
      title: truncate(title, 80),
      pitch: `Une réponse simple et immédiate au besoin repéré : ${topic}.`,
      problem: `Besoin exprimé publiquement (${s.source}) : ${truncate(s.title, 160)}`,
      target: "Personnes qui expriment ce besoin en ligne (à préciser lors du test)",
      solution,
      family: fam,
      monetization: f.monetization,
      price_eur: f.priceRange[0] === 0 ? 0 : Math.round((f.priceRange[0] + f.priceRange[1]) / 2),
      evidence_signal_ids: [s.id],
      scores,
      rationale: `Signal ${s.source} avec une popularité de ${Math.round(s.popularity)}. Famille « ${f.label} » choisie par mots-clés (mode hors-ligne : à valider).`,
      risks: ["Besoin peut-être propre au marché anglophone", "Idée générée par règles, sans analyse fine de la concurrence"],
      first_steps: ["Valider la cible en lisant la discussion source", "Publier la page de test", "Partager dans 3 communautés concernées"],
      keywords: topic.toLowerCase().split(/\s+/).filter((w) => w.length > 3).slice(0, 5),
    });
  }

  // 2) Compléter avec le catalogue de besoins récurrents
  const catalogue = EVERGREEN.filter((e) => allowed.includes(e.family) && fresh(e.title)).sort(
    (a, b) => hash(seed + a.key) - hash(seed + b.key),
  );
  const evergreenSignal = new Map(signals.filter((s) => s.source === "evergreen").map((s) => [s.external_id, s.id]));
  for (const e of catalogue) {
    if (ideas.length >= n) break;
    const f = family(e.family);
    const scores: Scores = {
      demand: clamp(Math.round(f.baseline.demand + 1 + jitter(seed + e.key)), 0, 10),
      test_cost: clamp(Math.round(f.baseline.test_cost + jitter(seed + e.key + "t")), 0, 10),
      passivity: f.baseline.passivity,
      time_to_money: clamp(Math.round(f.baseline.time_to_money + jitter(seed + e.key + "m")), 0, 10),
      competition: clamp(Math.round(f.baseline.competition + jitter(seed + e.key + "c", 2)), 0, 10),
    };
    const sid = evergreenSignal.get(e.key);
    ideas.push({
      title: e.title,
      pitch: e.pitch,
      problem: e.problem,
      target: e.target,
      solution: e.solution,
      family: e.family,
      monetization: f.monetization,
      price_eur: e.price,
      evidence_signal_ids: sid ? [sid] : [],
      scores,
      rationale: `Besoin récurrent et documenté. Famille « ${f.label} » : ${f.description}`,
      risks: ["Concurrence probable sur les mots-clés principaux", "Nécessite une distribution ciblée pour se démarquer"],
      first_steps: ["Publier la page de test", "Poster dans 3 communautés où se trouve la cible", "Mesurer les inscriptions pendant 7 jours"],
      keywords: e.keywords,
    });
  }
  return ideas;
}

const ACCENT_BY_FAMILY: Record<FamilyId, AccentId> = {
  "digital-product": "emerald",
  "micro-tool": "sky",
  "programmatic-seo": "indigo",
  directory: "amber",
  "browser-extension": "violet",
  "micro-saas": "indigo",
  "digital-assets": "rose",
  affiliate: "sky",
  newsletter: "amber",
  "data-api": "violet",
  "print-on-demand": "rose",
  "mini-course": "emerald",
};

const DELIVERABLES: Record<FamilyId, string[]> = {
  "digital-product": ["Les modèles prêts à dupliquer", "Un guide de démarrage en 5 minutes", "Les mises à jour à vie"],
  "micro-tool": ["Accès illimité à l'outil", "Export PDF / CSV", "Historique de tes calculs"],
  "programmatic-seo": ["Accès à toutes les pages", "Données mises à jour chaque mois", "Alertes sur les nouveautés"],
  directory: ["Accès à l'annuaire complet", "Filtres avancés", "Nouveautés chaque semaine"],
  "browser-extension": ["L'extension pour Chrome et Firefox", "Toutes les fonctions Pro", "Mises à jour automatiques"],
  "micro-saas": ["Accès à l'application", "Configuration en 5 minutes", "Support par email"],
  "digital-assets": ["Le pack complet en haute définition", "Licence d'usage commercial", "Formats prêts à l'emploi"],
  affiliate: ["Le comparatif complet", "Le quiz de recommandation", "Les offres négociées à jour"],
  newsletter: ["Une édition chaque semaine", "Les archives complètes", "Zéro spam, désinscription en un clic"],
  "data-api": ["Le jeu de données complet (CSV)", "Accès API", "Mises à jour mensuelles"],
  "print-on-demand": ["Impression de qualité à la demande", "Livraison en France", "Échange gratuit"],
  "mini-course": ["Le guide complet en PDF", "Les modèles et fichiers d'exemple", "Les mises à jour gratuites"],
};

export function heuristicTestKit(idea: Idea, siteUrl: string): { landing: LandingContent; distribution: DistributionKit } {
  const f = family(idea.family);
  const ev = EVERGREEN.find((e) => e.title === idea.title);
  const product = ev?.product ?? truncate(idea.title.replace(/^[^:]+:\s*/, ""), 40);
  const price = idea.price_eur || 0;
  const landing: LandingContent = {
    product_name: product,
    headline_a: truncate(idea.pitch, 90),
    headline_b: truncate(`${idea.problem.replace(/\.$/, "")} ? Il y a plus simple.`, 110),
    subheadline: `${idea.solution}. Pensé pour : ${lcFirst(idea.target)}.`,
    bullets: [
      { title: "Prêt en quelques minutes", text: "Pas de configuration compliquée : tu l'utilises dès réception." },
      { title: "Pensé pour ton cas précis", text: `Conçu spécifiquement pour ${lcFirst(idea.target)}.` },
      { title: "Prix de lancement", text: "Les premiers inscrits profitent du meilleur prix, pour toujours." },
    ],
    deliverables: DELIVERABLES[idea.family],
    price_eur: price,
    anchor_price_eur: price ? Math.round(price * 1.6) : null,
    cta_label: price ? `Je le veux — ${price} €` : "Accès anticipé gratuit",
    faq: [
      { q: "C'est disponible tout de suite ?", a: "Le produit est en cours de finalisation. Inscris-toi pour être prévenu(e) en premier et profiter du prix de lancement." },
      { q: "Et si ça ne me convient pas ?", a: "Remboursement intégral sous 30 jours, sans justification." },
      { q: "Qui est derrière ce projet ?", a: "Un créateur indépendant qui construit des outils simples pour des problèmes précis." },
    ],
    accent: ACCENT_BY_FAMILY[idea.family],
  };
  const link = `${siteUrl.replace(/\/$/, "")}/t/${idea.slug}`;
  const distribution: DistributionKit = {
    communities: [
      { name: "Groupes Facebook de la cible", url: null, why: `Chercher « ${idea.keywords[0] ?? idea.title} » dans les groupes : forte concentration de la cible.` },
      { name: "Reddit (r/france, r/vosfinances, subreddits métier)", url: "https://www.reddit.com/", why: "Partager un retour d'expérience utile, lien en commentaire si autorisé." },
      { name: "LinkedIn", url: "https://www.linkedin.com/", why: "Post personnel racontant le problème et le test public." },
      { name: "Indie Hackers", url: "https://www.indiehackers.com/", why: "Communauté bienveillante pour les tests d'idées en public." },
      { name: "Discord / Slack de niche", url: null, why: "Demander un avis honnête plutôt que vendre." },
    ],
    reddit_post: {
      title: `J'ai remarqué que ${lcFirst(idea.problem).replace(/\.$/, "")}. Ça vous parle ?`,
      body: `Je teste une idée simple : ${lcFirst(idea.solution)}.\n\nAvant de la construire, je veux savoir si ça répond à un vrai besoin. Qu'est-ce que vous utilisez aujourd'hui ?\n\n(La page de test est ici si vous voulez être prévenus : ${link})`,
    },
    x_thread: [
      `Test public n° du jour : ${idea.title}.`,
      `Le problème : ${idea.problem}.`,
      `L'idée : ${idea.solution}. Prix visé : ${price ? price + " €" : "gratuit"}.`,
      `Si ça vous intéresse, la liste d'attente est ouverte → ${link}`,
    ],
    linkedin_post: `Chaque jour, je teste publiquement une idée de business.\n\nAujourd'hui : ${idea.title}.\n\nLe constat : ${idea.problem}.\nLa proposition : ${idea.solution}.\n\nJe ne la construis que si au moins quelques personnes la veulent vraiment. Votre avis m'intéresse, même (surtout) s'il est négatif.\n\n${link}`,
    ad: { headline: truncate(idea.pitch, 30), description: truncate(idea.solution, 90), keywords: idea.keywords },
    seo_keywords: idea.keywords,
    build_plan: [
      "Contacter les inscrits pour comprendre leur besoin exact",
      "Construire une version minimale en 3 à 5 jours",
      "Livrer d'abord aux inscrits avec le prix de lancement",
      "Mettre en place le paiement (Stripe / Lemon Squeezy) et la livraison automatique",
      "Publier 3 contenus SEO evergreen pour un trafic passif",
    ],
  };
  return { landing, distribution };
}

export function heuristicJournal(input: {
  dayNumber: number;
  ideas: Idea[];
  ended: { idea: Idea; verdict: string; reason: string }[];
  liveCount: number;
  revenue30: number;
  target: number;
}): { title: string; body_markdown: string } {
  const main = input.ideas[0];
  const lines: string[] = [];
  if (main) {
    lines.push(`## L'idée du jour`, ``, `**${main.title}** — ${main.pitch}`, ``);
    lines.push(`- Cible : ${main.target}`, `- Modèle : ${family(main.family).label} (${main.monetization})`, `- Score : **${Math.round(main.total)}/100**`, ``);
    lines.push(`Pourquoi elle : ${main.rationale}`, ``);
  }
  if (input.ideas.length > 1) {
    lines.push(`## Aussi lancé aujourd'hui`, ``);
    for (const i of input.ideas.slice(1)) lines.push(`- **${i.title}** (${Math.round(i.total)}/100) — ${i.pitch}`);
    lines.push(``);
  }
  if (input.ended.length) {
    lines.push(`## Verdicts`, ``);
    for (const e of input.ended) lines.push(`- **${e.idea.title}** → ${e.verdict}. ${e.reason}`);
    lines.push(``);
  }
  lines.push(
    `## Où on en est`,
    ``,
    `${input.liveCount} test(s) en cours. Revenus des 30 derniers jours : **${input.revenue30.toFixed(0)} €** sur un objectif de ${input.target} €/mois.`,
    ``,
    `Demain : on surveille les premières visites de la page de test et on publie le kit de diffusion dans les communautés ciblées.`,
  );
  return {
    title: main ? `Jour ${input.dayNumber} — ${main.title}` : `Jour ${input.dayNumber} — Bilan`,
    body_markdown: lines.join("\n"),
  };
}
