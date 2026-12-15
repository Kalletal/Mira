# Mira — whiteboard collaboratif de planning interne

**Mira** est un tableau blanc collaboratif « façon Miro » pour la planification d'équipe : usage interne, interface 100 % française, un monolithe Express qui sert à la fois l'API, le WebSocket temps réel et une SPA React construite.

## Fonctionnalités

- **Tableaux** — création vierge ou gabarits (grille hebdomadaire…), récents, favoris, recherche ; vignettes personnalisées façon Miro.
- **Canvas riche** — texte enrichi, formes, images recadrables, post-it, émojis OpenMoji, cadres de regroupement, tableaux-grilles ; import CSV et export d'éléments.
- **Temps réel** — curseurs de présence avec avatars colorés, roster par tableau, drag d'éléments en direct, réservations d'édition (« edit.reserve ») et verrous persistants simples/protégés.
- **Commentaires** — épingles libres sur le board, fils à un niveau, mentions `@pseudo` et notifications in-app.
- **Historique restaurable** — snapshots automatiques du board (tick horaire + fin de session), purge à 90 jours, restauration en un clic avec recréation des éléments.
- **Gouvernance des comptes (admin)** — popup Paramètres à onglets : annuaire A→Z complet, promotion/rétrogradation, et **suppression unitaire définitive d'un compte** avec popup de confirmation et purge transactionnelle optionnelle du contenu collaboratif (« Compte supprimé » ou suppression préservant le contenu d'autrui).
- **Mises à jour admin** — redémarrage averti immédiat (30 s) ou planifié à heure exacte, diffusé aux membres connectés.
- **Thèmes** clair et sombre, responsive.

## Stack

| Couche | Technologie |
| --- | --- |
| Serveur | Node.js 24 · Express 5 · TypeScript (exécuté via `tsx`) |
| Persistance | SQLite intégré (`node:sqlite`, WAL) — aucune dépendance ORM ; migrations idempotentes au démarrage |
| Temps réel | WebSocket (`ws`) sur le même serveur HTTP, authentifié par session cookie |
| Client | React 19 SPA bundlée par esbuild (`app/web/src` → `app/dist/web`) |
| Auth | bcryptjs + sessions en base (cookie), rang administrateur stocké sur le compte |

## Démarrage

Prérequis : **Node.js ≥ 24** (module natif `node:sqlite`).

```bash
cd app
npm install

# Développement — esbuild watch + serveur tsx --watch, rechargement au F5 :
npm run dev
# → http://localhost:3000

# Production — bundle construit puis servi par le même processus :
npm run build && npm start
```

Le premier compte inscrit sur une base vide devient **administrateur** (bootstrap) ; les suivants sont des membres. La base SQLite vit dans `app/data/app.db` (configurable via `DB_PATH`, port via `PORT`).

## Tests

```bash
cd app
npm run typecheck   # TypeScript strict, zéro erreur
npm test            # suites serveur (node --test) + tests unitaires web
npx playwright test # bout-en-bout E2E (chromium headless)
```

## Structure

```
app/
  server/       API Express, routes (boards, éléments, commentaires, versions, gouvernance admin…),
                WebSocket temps réel, schéma et migrations SQLite
  web/src/      SPA React : vues accueil/board/favoris, canvas, panneaux, styles DESIGN.md
  tests-e2e/    Specs Playwright des parcours utilisateur
_bmad-output/   Documents de planification (PRD, architecture epic, maquettes UX) et stories
```

## Documentations internes

Les livrables produit sont versionnés dans `_bmad-output/` : PRD (`prd-epic-gestion-comptes-admin`), architecture d'epic avec contrats de coutures (`arch-epic-gestion-comptes-admin`), spécifications UX (`ux-epic-gestion-comptes-admin`, maquette HTML 1:1) et stories livrées (plans + revues).