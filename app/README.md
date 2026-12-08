# Whiteboard planning — E01 Espace de travail & premiers comptes

Première édition du PRD (E01) : comptes maison (pseudo + mot de passe hashé, sessions
cookie httpOnly), création et liste de boards persistés (SQLite), canvas strictement
vierge avec zoom molette centré pointeur (25 %–400 %) et pan au glisser.

## Stack

- **Serveur** : Node.js + TypeScript, Express, SQLite natif (`node:sqlite`, aucune dépendance native), mots de passe hashés bcryptjs — [app/server/](server)
- **Web** : SPA React + TypeScript bundlée par esbuild — [app/web/](web)
- Un seul service web : API et frontend servis ensemble par le même processus.

## Démarrer

```bash
cd app
npm install
npm run build   # typecheck TypeScript complet + bundle de la SPA dans dist/web
npm start       # http://localhost:3000 (API + SPA)
```

Configuration par variables d'environnement : `PORT` (défaut 3000), `DB_PATH`
(défaut `data/app.db`).

## Tests

```bash
cd app && npm test
```

- [server/tests/accounts.test.ts](server/tests/accounts.test.ts) — ACC-1 à ACC-4 (création de compte, connexion, identifiants invalides avec délai anti-force brute croissant après 5 échecs, déconnexion/reconnexion) ;
- [server/tests/boards.test.ts](server/tests/boards.test.ts) — BRD-1 à BRD-2 (création depuis le vide, nom vide refusé, noms non uniques autorisés, liste avec nom+date, « introuvable » propre) ;
- [web/tests/viewport.test.ts](web/tests/viewport.test.ts) — calculs ZOM-1/PAN-1 (bornes 25 %–400 %, zoom centré pointeur, pan libre).

Le rendu navigateur des gestes de navigation est vérifié par le test manuel documenté :
[docs/manual-tests.md](docs/manual-tests.md) (ZOM-1 / PAN-1).

## Notes d'architecture (prêtes pour les éditions suivantes)

- **E03 (temps réel)** : API stateful propre avec sessions en base — des WebSocket viendront s'y brancher sans refonte.
- **E04 (historique/versions)** : le schéma SQLite laissera place à une table `versions` sans migration cassante ; chaque board est déjà identifié par un id interne stable.
- Aucun élément n'est dessiné sur le canvas en E01 — la couche « monde » (`.world`, transformation GPU) est la surface d'accueil des éléments de E02.

## Déploiement

Hébergeur unique (demandeur) : `npm install && npm run build` puis démarrer avec
`npx tsx server/index.ts` (ou tout runner TypeScript équivalent). Les données
vivent dans `app/data/app.db`, détenues par l'outil — aucune donnée ne part chez un tiers.