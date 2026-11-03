import type { CriterionId, FamilyId, Scores } from "./types";

export interface Family {
  id: FamilyId;
  label: string;
  short: string;
  description: string;
  /** Profil de score de base pour le mode hors-ligne (0-10). */
  baseline: Scores;
  priceRange: [number, number];
  keywords: string[];
  monetization: string;
}

export const FAMILIES: Family[] = [
  {
    id: "digital-product",
    label: "Produit numérique",
    short: "Template",
    description: "Modèles Notion/Canva/Sheets, kits, checklists vendus sur Gumroad, Etsy ou Lemon Squeezy.",
    baseline: { demand: 6, test_cost: 9, passivity: 9, time_to_money: 8, competition: 4 },
    priceRange: [9, 39],
    keywords: ["template", "notion", "spreadsheet", "sheet", "excel", "canva", "checklist", "planner", "kit", "modèle", "tableur"],
    monetization: "Vente unitaire (Gumroad / Lemon Squeezy)",
  },
  {
    id: "micro-tool",
    label: "Outil web gratuit",
    short: "Outil",
    description: "Calculateur, convertisseur, générateur : trafic SEO monétisé par pub, affiliation ou version pro.",
    baseline: { demand: 6, test_cost: 7, passivity: 9, time_to_money: 4, competition: 5 },
    priceRange: [0, 9],
    keywords: ["calculator", "calculateur", "converter", "convert", "generator", "générateur", "simulator", "simulateur", "tool", "outil", "checker"],
    monetization: "Publicité + affiliation + option Pro",
  },
  {
    id: "programmatic-seo",
    label: "Site SEO programmatique",
    short: "pSEO",
    description: "Des centaines de pages générées depuis des données publiques pour capter la longue traîne.",
    baseline: { demand: 6, test_cost: 6, passivity: 8, time_to_money: 3, competition: 5 },
    priceRange: [0, 0],
    keywords: ["data", "list", "best", "compare", "near", "prix", "price", "ville", "city", "statistics"],
    monetization: "Publicité display + affiliation",
  },
  {
    id: "directory",
    label: "Annuaire de niche",
    short: "Annuaire",
    description: "Annuaire curaté d'une niche, monétisé par fiches mises en avant et abonnements.",
    baseline: { demand: 5, test_cost: 8, passivity: 7, time_to_money: 6, competition: 6 },
    priceRange: [19, 79],
    keywords: ["directory", "annuaire", "find", "trouver", "list of", "where", "jobs", "freelance", "alternatives"],
    monetization: "Fiches sponsorisées + listing payant",
  },
  {
    id: "browser-extension",
    label: "Extension navigateur",
    short: "Extension",
    description: "Petite extension qui résout un irritant précis, freemium.",
    baseline: { demand: 5, test_cost: 6, passivity: 7, time_to_money: 5, competition: 6 },
    priceRange: [3, 9],
    keywords: ["chrome", "extension", "browser", "navigateur", "tab", "youtube", "linkedin", "gmail", "firefox"],
    monetization: "Freemium (abonnement mensuel)",
  },
  {
    id: "micro-saas",
    label: "Micro-SaaS",
    short: "SaaS",
    description: "Logiciel ultra-ciblé sur un seul problème, abonnement mensuel.",
    baseline: { demand: 7, test_cost: 5, passivity: 6, time_to_money: 5, competition: 4 },
    priceRange: [9, 49],
    keywords: ["saas", "automate", "automatiser", "dashboard", "api", "integration", "workflow", "invoice", "facture", "booking", "crm"],
    monetization: "Abonnement mensuel récurrent",
  },
  {
    id: "digital-assets",
    label: "Ressources numériques",
    short: "Assets",
    description: "Packs d'icônes, sons, textures, photos ou prompts vendus sur des marketplaces.",
    baseline: { demand: 5, test_cost: 8, passivity: 9, time_to_money: 6, competition: 3 },
    priceRange: [5, 29],
    keywords: ["icons", "icônes", "font", "sound", "music", "stock", "photo", "texture", "mockup", "prompt", "wallpaper", "preset"],
    monetization: "Ventes sur marketplaces + licence",
  },
  {
    id: "affiliate",
    label: "Comparateur / affiliation",
    short: "Affiliation",
    description: "Comparatif honnête d'une catégorie de produits, rémunéré à la commission.",
    baseline: { demand: 6, test_cost: 8, passivity: 8, time_to_money: 4, competition: 3 },
    priceRange: [0, 0],
    keywords: ["best", "meilleur", "vs", "review", "avis", "comparatif", "compare", "deal", "promo"],
    monetization: "Commissions d'affiliation",
  },
  {
    id: "newsletter",
    label: "Newsletter de niche",
    short: "Newsletter",
    description: "Veille hebdo sur une niche, monétisée par sponsors et édition payante.",
    baseline: { demand: 5, test_cost: 9, passivity: 5, time_to_money: 3, competition: 5 },
    priceRange: [0, 8],
    keywords: ["news", "weekly", "digest", "trends", "tendance", "veille", "jobs", "deals", "launch"],
    monetization: "Sponsors + abonnement premium",
  },
  {
    id: "data-api",
    label: "Données / API",
    short: "Data",
    description: "Jeu de données nettoyé ou API vendue aux développeurs et analystes.",
    baseline: { demand: 5, test_cost: 6, passivity: 8, time_to_money: 4, competition: 7 },
    priceRange: [19, 99],
    keywords: ["dataset", "data", "scrape", "api", "csv", "database", "open data", "données"],
    monetization: "Abonnement API / vente de dataset",
  },
  {
    id: "print-on-demand",
    label: "Print-on-demand",
    short: "POD",
    description: "Designs imprimés à la demande (t-shirts, posters, mugs) sans stock.",
    baseline: { demand: 5, test_cost: 8, passivity: 8, time_to_money: 6, competition: 2 },
    priceRange: [19, 35],
    keywords: ["shirt", "poster", "mug", "merch", "print", "sticker", "gift", "cadeau", "meme"],
    monetization: "Marge sur ventes POD",
  },
  {
    id: "mini-course",
    label: "Mini-formation / guide",
    short: "Guide",
    description: "Guide PDF ou mini-cours vidéo qui résout un problème précis.",
    baseline: { demand: 6, test_cost: 8, passivity: 8, time_to_money: 7, competition: 4 },
    priceRange: [15, 49],
    keywords: ["how to", "learn", "guide", "course", "tutorial", "apprendre", "comment", "beginner", "step by step"],
    monetization: "Vente unitaire",
  },
];

export const FAMILY_IDS = FAMILIES.map((f) => f.id) as [FamilyId, ...FamilyId[]];

export function family(id: string): Family {
  return FAMILIES.find((f) => f.id === id) ?? FAMILIES[0];
}

export const CRITERIA: { id: CriterionId; label: string; hint: string }[] = [
  { id: "demand", label: "Demande", hint: "Des gens expriment-ils ce besoin (et paient-ils déjà pour des alternatives) ?" },
  { id: "test_cost", label: "Facilité du test", hint: "10 = testable en 24 h pour moins de 10 €" },
  { id: "passivity", label: "Passivité", hint: "10 = zéro maintenance ni support une fois lancé" },
  { id: "time_to_money", label: "Premier euro", hint: "10 = vente possible dès le premier jour" },
  { id: "competition", label: "Espace libre", hint: "10 = niche peu servie, 0 = marché saturé" },
];
