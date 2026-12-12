---
title: 'Un administrateur gouverne les comptes'
type: feature
ticket: '1'
created: '2026-12-12'
status: built
baseline_revision: '9bd844fa62f79f34c5fe85a2e435d9cfa46c2b8b'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/server/app.ts
  - app/server/db.ts
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-04, E01-REQ-05, E01-REQ-06 · Invariants: INV-1 · OKRs: —

**Problem:** Aucun rang n'existe côté serveur : toute session authentifiée peut tout faire. L'épic exige un modèle de rangs avec une porte d'entrée unique `roleGate` (AD-1) et un écran paramètres où l'administrateur gouverne les comptes.

**Approach:** Rang admin stocké sur `users` (AD-2), attribué au premier compte ; garde `roleGate` réutilisable refusant par erreur française nommée ; routes de gouvernance admin-seules + écran « Paramètres » web avec recherche par pseudo et promotion/rétrogradation.

**Decisions (demandeur, 2026-12-12) :**
1. **Bootstrap base existante — option a :** à la migration, si des comptes existent et qu'aucun n'a le rang admin, le plus ancien (`MIN(id)`) est promu administrateur ; idempotent (jamais re-déclenché dès qu'un admin existe).
2. **Dernier administrateur — option a :** refus nommé serveur `« Au moins un administrateur est requis. »` sur toute rétrogradation qui laisserait l'installation sans administrateur ; la promotion n'est jamais bloquée.

## Boundaries & Constraints

**Always:** INV-1 — l'application refuse côté serveur toute action hors rôle, prouvé par tests API ; le masquage client est décoratif (AD-1). Envelope d'erreur `{ error: "<message nommé en français>" }` conservée tel quel. Vocabulaire figé : admin / créateur / éditeur, aucune synonymie (« owner », « membre senior »…).

**Never:** Ne pas toucher aux autorisations des routes existantes (boards/éléments/commentaires/versions) — les droits dérivés créateur/éditeur sur ces routes appartiennent à la story 2 « Créateur et éditeur : droits par board » (`after: [1]`, E01-REQ-03/-07/-08). Pas de table de rôles par board ; ne jamais stocker créateur ni éditeur (AD-2). Pas de nouvelle dépendance.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | HAPPY_PATH premier admin | Inscription sur base vide | Rang « administrateur » stocké et visible au profil (/me) | No error expected |
| E01-REQ-04 | HAPPY_PATH recherche comptes | GET liste admins avec `q=carol` (session admin) | Liste filtrée par pseudo (insensible à la casse), rang affiché par compte | Non-admin → refus nommé ci-dessous ; q absent → liste complète |
| E01-REQ-05 | HAPPY_PATH promotion/rétrogradation | Admin promeut bob, puis le rétrograde | Nouveau rang appliqué aux actions SUIVANTES : bob accède aussitôt aux routes de gouvernance, puis est refusé à nouveau | No error expected |
| E01-REQ-06 | ERROR_CASE gouvernance non-admin | POST/PATCH/GET gouvernance avec session non-admin | 403 + `{ error: "…" }` nommé, aucune modification en base | Message nommé français via roleGate seul (« Réservé aux administrateurs. ») |
| E01-REQ-02 | ERROR_CASE appel sans session | Route mutationnelle de gouvernance sans cookie | 401 `Non authentifié.` (convention existante), refus émis par la même porte unique | Envelope `{ error }` conservée |
| E01-REQ-05 garde | ERROR_CASE dernier admin | Rétrogradation du seul compte admin restant (y compris soi-même) | Refus 4xx nommé, rang inchangé en base | `{ error: "Au moins un administrateur est requis." }` |
| E01-REQ-05 cible | ERROR_CASE id inconnu / corps invalide | PATCH rang sur pseudo/id inexistant, ou champ de rang non booléen | Refus nommé 404 `Utilisateur introuvable.` / 400, état inchangé | Messages nommés français |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` — SCHEMA `users` (id, pseudo, password_hash) + `migrate()` additif idempotent via PRAGMA table_info : c'est ici que la colonne rang s'ajoute ; pattern de reconstruction (`ensureElementTypes`) NON nécessaire (pas de CHECK à étendre).
- `app/server/app.ts` — `createApp` : `requireAuth`/`getSessionUser` (~L150), `publicUser()` ne renvoie que `{pseudo}`, `POST /api/register` (INSERT users ~L164, réponse `{user:{pseudo}}`), DTO `/api/me`. Les routes module-respectent le pattern `registerXRoutes(app, { db, requireAuth })`.
- `app/server/tests/helpers.ts` — `startTestServer` + `Client.request(method, path, body)` générique : aucune extension nécessaire pour appeler les nouvelles routes.
- `app/server/tests/accounts.test.ts` — assertions `deepEqual(body.user, {pseudo})` sur register/login/me (~L24-35) : à mettre à jour quand le DTO session gagnera le rang (seuls tests gelés touchés).
- `app/web/src/api.ts` — helper `request()` + `ApiError` (message serveur remonté tel quel) ; ajouter les appels gouvernance + champ rang dans le type de `me()`.
- `app/web/src/App.tsx` — routage hash : `BOARD_ROUTE = /^#\/board\/(.+)$/`, état `pseudo` issu de `api.me()` ; un écran paramètres suit le même mécanisme.
- `app/web/src/views/HomeView.tsx` — en-tête (~L248-256) porte pseudo + logout : point d'entrée du bouton « Paramètres ».
- Pas d'écran paramètres existant (grep « Paramètres/settings » vide côté web) → vue neuve.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` — colonne rang sur `users` dans SCHEMA + ALTER idempotent dans `migrate()` ; bootstrap migration MIN(id) si aucun admin (décision 1) — AD-2 : rang global stocké, jamais créateur/éditeur.
- [x] `app/server/role-gate.ts` (NEUF) — `roleGate(user, action)` + fabrique de middleware style `requireAuth` ; table des messages nommés (`admin → « Réservé aux administrateurs. »`) — AD-1 : porte unique réutilisable par epic-mises-a-jour-admin et la story 2.
- [x] `app/server/governance-routes.ts` (NEUF) + câblage dans `createApp` — GET liste comptes (filtre pseudo NOCASE, rang affiché), PATCH changement de rang admin-seul via la garde ; id inconnu → 404 nommé ; garde « au moins un administrateur » sur la dernière rétrogradation (décision 2) — E01-REQ-02/-04/-05/-06.
- [x] `app/server/app.ts` — premier compte inscrit = admin (E01-REQ-01) ; DTO session (`/api/me`, register, login) porte le rang pour habiller l'UI — décoratif seulement, la preuve reste serveur.
- [x] `app/web/src/api.ts` + `app/web/src/views/SettingsView.tsx` (NEUF) + `App.tsx` (route hash paramètres) + `HomeView.tsx` (entrée visible si admin) — champ de recherche par pseudo, liste avec rang, boutons promouvoir/rétrograde, refus serveur affiché tel quel — E01-REQ-04.
- [x] `app/server/tests/governance.test.ts` (NEUF) + mise à jour des assertions gelées dans `accounts.test.ts` — matrice I/O complète : premier admin base vide, liste filtrée, promotion→accès effectif puis rétrograde→refus, 403 nommé non-admin sans changement d'état, 401 sans session, cible inconnue, refus « au moins un administrateur » (décision 2) ; bootstrap MIN(id) sur base pré-existante sans admin (décision 1).

**Acceptance Criteria:**
- INV-1: WHEN un appel hors-rôle atteint l'API directement, the server shall refuser par erreur française nommée émise par la garde unique, état inchangé (prouvé test API).
- E01-REQ-02: WHEN une route mutationnelle de gouvernance est appelée sans droit, the system shall passer par `roleGate` — aucune route ne fabrique son propre refus de rôle.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### Revue quick (2026-12-12) — 5 findings : 0 high, 1 low patché, 3 false rejetés, 1 low rejeté

- **F1 pseudo tout-numérique injoignable en PATCH** (`governance-routes.ts`, résolution `/^\d+$/` → id d'abord) — verdict `low`, REJETÉ. Comportement réel mais arbitrage documenté (commentaire de code) : l'UI cible toujours par `account.id`, aucun script n'existe, la rencontre au quotidien est improbable ; toute correction (inversion ou désambiguïté pseudo/id) rajouterait de la complexité structurelle — bien au-delà d'une correction directe. Rejet appliqué via la règle low.
- **F2 test « routes existantes non touchées » sans preuve** (`governance.test.ts`, dernier cas getBoard('x')===404) — verdict `false`. Contourné : si un garde admin était ajouté à GET /api/boards/:id, la réponse serait 403 ≠ 404 et CE test échouerait ; bob (non-admin) y asserte createBoard 201 / boards 200 / me 200 — tout gardage les casserait. La lecture croisée non-admin est de plus gelée par boards.test.ts:90-92 (mia lit le board de leo → 200 exigé) et elements.test.ts (fixtures alice premier-insrite). Le « passerait inchangé » du finding est démenti aux trois endroits.
- **F3 SettingsView garde la liste périmée sur 401** (`SettingsView.tsx` refresh catch : `!(…&& err.status===401)` préserve la liste) — verdict `low`, ROUTÉ patch. Vérifié dans le code : après perte de session, la bannière d'erreur s'affiche mais la liste et les boutons restent actifs ; l'inversion (les autres erreurs vident la liste) n'a aucune justification. Correctif direct d'une ligne → patch.
- **F4 changement de rang redondant = écriture no-op + 200** — verdict `false`. Aucun mauvais résultat : la réponse décrit l'état demandé, la ligne est réécrite avec la même valeur (PUT idempotent standard) ; « état inchangé » de la matrice ne gouverne que les refus, pas les succès. Rien d'observable de faux au droit cité.
- **F5 `q` whitespace-trimé traité comme absent** — verdict `false`. Le comportement cité existe mais n'est un mauvais résultat nulle part : liste complète = vue par défaut identique à l'arrivée (matrix ne définit que « q absent ») ; taper des espaces affiche exactement la même liste qu'avant de taper. Aucun requirement violé, aucun harm nommé concret.

## Design Notes

- Colonne `is_admin INTEGER NOT NULL DEFAULT 0` sur `users` (ALTER gardé table_info, comme les colonnes S8). Le rang s'affiche « Administrateur » / « — » : pas de synonyme inventé pour le non-admin.
- Garde (forme cible, à adapter au style existant) :

```ts
const ROLE_DENIALS = { admin: 'Réservé aux administrateurs.' } as const;
// middleware : requireRole('admin') → SessionUser | null, 403 + { error: ROLE_DENIALS.admin }
```

- Routes gouvernance sous `/api/admin/users…` dans un module `registerAdminRoutes(app, { db })` suivant le pattern `versions-routes.ts` — la garde vit dans son propre module pour que epic-mises-a-jour-admin la consomme sans passer par app.ts.

## Verification

**Commands:**
- `cd app && node --import tsx --test server/tests/governance.test.ts server/tests/accounts.test.ts` -- expected: tous les cas de la matrice + ACC existants verts
- `cd app && npm test` -- expected: suite complète (354+ tests) sans régression
- `cd app && npm run typecheck` -- expected: zéro erreur tsc

**Manual checks:**
- Navigateur : un admin promeut « carole » depuis Paramètres ; carole accède aussitôt à l'écran ; un non-admin appelant l'API directe reçoit l'erreur française nommée.