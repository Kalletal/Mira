# Whiteboard planning — E01 comptes & navigation · E02 édition riche

E01 : comptes maison (pseudo + mot de passe hashé, sessions cookie httpOnly), création et liste
de boards persistés (SQLite), canvas avec zoom molette centré pointeur (25 %–400 %) et pan.
E02 : édition riche sur le board — textes enrichis (palette couleurs), formes
(rectangle/ellipse/losange), images via recherche dans une banque libres de droits (Pixabay),
déplacement en coordonnées monde, verrous simple + protégé avec identification du poseur.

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

Configuration par variables d'environnement :

- `PORT` (défaut 3000) ;
- `DB_PATH` (défaut `data/app.db`) ;
- `PIXABAY_API_KEY` — clé gratuite de l'API [Pixabay](https://pixabay.com/api/docs/) pour la
  recherche d'images E02 (décision OQ-1 : banques libres de droits, pas d'API Google).
  Sans clé, le panneau image affiche un message clair et le board reste utilisable.

## Tests

```bash
cd app && npm test
```

- [server/tests/accounts.test.ts](server/tests/accounts.test.ts) — ACC-1 à ACC-4 (création de compte, connexion, identifiants invalides avec délai anti-force brute croissant après 5 échecs, déconnexion/reconnexion) ;
- [server/tests/boards.test.ts](server/tests/boards.test.ts) — BRD-1 à BRD-2 (création depuis le vide, nom vide refusé, noms non uniques autorisés, liste avec nom+date, « introuvable » propre) ;
- [server/tests/elements.test.ts](server/tests/elements.test.ts) — matrice E02 : TXT-1, SHP-1, IMG-1 (fournisseurs bouchonnés, aucune requête réseau), LCK-1, INV-2 (refus serveur 403 nommant le poseur), ELN-1, BRD-3 ;
- [web/tests/viewport.test.ts](web/tests/viewport.test.ts) — calculs ZOM-1/PAN-1 (bornes 25 %–400 %, zoom centré pointeur, pan libre).

Le rendu navigateur des gestes de navigation et d'édition est vérifié par le test manuel
documenté : [docs/manual-tests.md](docs/manual-tests.md) (ZOM-1 / PAN-1 puis édition riche E02).

## Notes d'architecture (prêtes pour les éditions suivantes)

- **E03 (temps réel)** : API stateful propre avec sessions en base — des WebSocket viendront s'y brancher sans refonte.
- **E04 (historique/versions)** : le schéma SQLite laissera place à une table `versions` sans migration cassante ; chaque board est déjà identifié par un id interne stable.
- **Éléments (E02)** : modèle polymorphe unique (`type` + `payload` JSON, position monde, verrou simple/protégé avec poseur) — E03 posera la réservation d'édition par-dessus ces lignes sans refonte ; la recherche et le stockage d'images sont isolés derrière [server/images.ts](server/images.ts), interchangeables (fournisseur injectable).
- **Images posées** : téléchargées une fois côté serveur au posage (`data/images/`, plafond 8 Mo) et servies en local sous `/assets` — les URLs de recherche Pixabay étant éphémères (24 h) et le hotlink permanent interdit par ses conditions.

## Déploiement

Hébergeur unique (demandeur) : `npm install && npm run build` puis démarrer avec
`npx tsx server/index.ts` (ou tout runner TypeScript équivalent). Les données
vivent dans `app/data/app.db`, détenues par l'outil — aucune donnée ne part chez un tiers.