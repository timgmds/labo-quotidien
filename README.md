# Le Labo Quotidien

Un site qui teste **une idée de revenu passif par jour**, publiquement, et presque tout seul.

Chaque matin, le pipeline :

1. **Collecte** des signaux : besoins exprimés sur Hacker News et Reddit, tendances Google Trends (FR + US), lancements Product Hunt, dépôts GitHub en vogue, plus un catalogue de besoins récurrents.
2. **Juge** les tests arrivés à échéance (gagnante, signal, abandonnée ou non concluante) d'après des seuils chiffrés.
3. **Génère** des idées de micro-business avec Claude et les **note** sur 5 critères : demande, facilité du test, passivité, délai avant le premier euro, espace concurrentiel. Les idées trop proches d'un test passé sont pénalisées.
4. **Étudie la concurrence** de la meilleure idée par recherche web.
5. **Publie une page de vente** en pré-lancement (`/t/<slug>`) avec deux titres en A/B test, une liste d'attente et, si tu le veux, un vrai lien de paiement Stripe.
6. **Prépare un kit de diffusion** : posts Reddit, LinkedIn, thread X, communautés ciblées, annonce publicitaire. Chaque lien porte sa source (`utm_source`) pour savoir quel canal convertit.
7. **Écrit l'entrée du jour** dans le journal public, puis l'envoie sur Discord et par email aux abonnés.

L'objectif est fini et mesurable : **1 000 €/mois de revenus en 180 jours, pour moins de 5 h de travail par semaine**. Il est découpé en jalons (30 tests et 3 signaux à J30, 100 € à J90, 1 000 €/mois à J180), avec une **règle d'arrêt** : à J90 sans aucune vente, le cockpit demande de revoir la méthode au lieu de continuer à l'aveugle.

## Démarrage

```bash
npm install
cp .env.example .env.local   # puis ajoute ta clé ANTHROPIC_API_KEY
npm run dev
```

- Site public : http://localhost:3000
- Cockpit : http://localhost:3000/admin

Sans clé API, tout fonctionne en **mode hors-ligne** : les idées viennent de règles simples et du catalogue intégré, et les pages sont générées à partir de modèles. Avec la clé, Claude s'occupe de l'analyse, de l'étude de marché, des pages de vente et du journal.

Le **pilote automatique** est intégré au serveur : il lance le pipeline chaque jour à l'heure choisie (7 h par défaut) et rattrape un passage manqué au redémarrage. Tu peux aussi le lancer à la main depuis le cockpit.

### Voir une démo remplie

```bash
npm run demo        # crée data/demo.db : 3 semaines simulées (tests, trafic, verdicts, une vente)
npm run dev:demo    # lance le site sur cette base de démo
```

Ta vraie base (`data/labo.db`) n'est jamais touchée par la démo.

### Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement + pilote automatique |
| `npm run build && npm start` | Production |
| `npm run pipeline` | Lance un passage complet en ligne de commande (pour cron ou le Planificateur de tâches Windows) |
| `npm run check:ai` | Vérifie les schémas et fait un appel minuscule à Claude pour tester la clé |
| `npm run demo` / `npm run dev:demo` | Base de démonstration |
| `npm run typecheck` | Vérification TypeScript |

## Ta part du travail (≈ 15 min par jour)

Le labo automatise l'analyse, la page de vente, la mesure et le verdict. Il ne fait pas venir le trafic à ta place : publier automatiquement dans des communautés, c'est du spam, et les modérateurs le repèrent.

Chaque jour, le cockpit te dit quoi faire :

1. Ouvrir le **kit de diffusion** du test du jour et publier 2 ou 3 posts (ils sont prêts, il suffit de copier-coller).
2. Relancer un peu le trafic des tests qui se terminent dans moins de 48 h.
3. Pour une idée **gagnante** : contacter les inscrits (export CSV), construire la version minimale, brancher un lien de paiement.

## Mettre le site en ligne

Il faut un serveur qui tourne en continu avec un disque persistant (SQLite) : un petit VPS, Railway ou Fly.io avec un volume, ou ton propre PC.

**Docker :**

```bash
docker compose up -d --build
```

La base est conservée dans `./data`.

**Depuis ton PC**, pour exposer les pages de test sans serveur, utilise un tunnel Cloudflare :

```bash
cloudflared tunnel --url http://localhost:3000
```

Puis renseigne l'adresse obtenue dans *Réglages > Adresse publique*.

> Avant toute mise en ligne, définis `ADMIN_PASSWORD` : sinon le cockpit est ouvert à tous.

## Encaisser de vrais euros

- **Stripe** : crée un Payment Link, colle-le dans la fiche de l'idée. Le bouton d'achat de la page de test y envoie le visiteur, avec `client_reference_id=<slug>`. Déclare le webhook `https://ton-site/api/webhooks/stripe` (événement `checkout.session.completed`) et mets son secret dans `STRIPE_WEBHOOK_SECRET` : chaque paiement devient un revenu rattaché au bon test, et une précommande suffit à rendre l'idée gagnante.
- **Gumroad** : ping de vente vers `https://ton-site/api/webhooks/gumroad?secret=…&slug=…`.
- **Affiliation, publicité, sponsors** : saisie manuelle dans *Revenus*.

## Coûts

Avec Claude Opus 5.5 et un effort moyen, il faut compter environ 4 appels par jour (idéation, recherche web, page de test, journal), soit **0,30 à 0,60 $ par jour**. Le coût réel de chaque passage est estimé et visible dans *Historique*. Claude Haiku 5.5 réduit fortement la facture (réglable dans *Réglages*).

## Architecture

- **Next.js 16** (App Router, rendu dynamique) + **Tailwind CSS 4**
- **SQLite** (`better-sqlite3`) : tout tient dans un seul fichier, `data/labo.db`
- **Claude** via `@anthropic-ai/sdk` : sorties JSON structurées validées par Zod, outil `web_search` pour l'étude de concurrence, repli automatique côté serveur en cas de refus (`fallbacks: "default"`)
- Pilote automatique dans `src/instrumentation.ts` ; proxy (`src/proxy.ts`) pour la protection du cockpit et l'attribution stable des variantes A/B

```
src/lib/
  pipeline.ts    orchestration quotidienne
  sources.ts     collecte (HN, Reddit, Trends, Product Hunt, GitHub, catalogue)
  ai.ts          appels Claude (idéation, recherche, page de test, journal)
  heuristic.ts   équivalents hors-ligne
  metrics.ts     entonnoir, verdict, test A/B (z-test)
  objective.ts   jalons, phases, alertes, règle d'arrêt
  scheduler.ts   pilote automatique
src/app/
  (site)/        site public : accueil, journal, idées, cimetière
  t/[slug]/      pages de test (fake door + liste d'attente + paiement)
  admin/         cockpit
  api/           suivi, inscriptions, pipeline, webhooks, export
```

## Honnêteté

Les pages de test annoncent clairement un **pré-lancement**. Pas de faux témoignages, pas de faux compteurs, pas de fausse urgence : les instructions données à Claude l'interdisent explicitement. Un visiteur qui clique sur « acheter » sans lien de paiement configuré voit tout de suite que le produit n'est pas encore disponible et peut simplement laisser son email.
