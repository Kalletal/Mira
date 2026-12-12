---
title: 'Créateur et éditeur : droits par board'
type: feature
ticket: '2'
created: '2026-12-12'
status: built
baseline_revision: '3c4027fff51a3821d6ca6e8048178549329c2422'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/server/app.ts
  - app/server/realtime.ts
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-03, E01-REQ-07, E01-REQ-08 · Invariants: INV-1, INV-3 · OKRs: —

**Problem:** S1 a stocké le rang admin et posé la garde unique `roleGate` (AD-1), mais les rangs « créateur » et « éditeur » ne sont nulle part dérivés ni appliqués : toute session authentifiée renomme n'importe quel board et édite n'importe quels éléments. Les requirements E01-REQ-07/-08 exigent que le créateur soit borné à ses boards (INV-3) et que l'édition soit celle d'un membre, refus côté serveur sinon (INV-1).

**Approach:** Dériver les rôles par board depuis la seule donnée existante `boards.user_id` (jamais de table de membership stockée — AD-2) : helper pur dans `role-gate.ts`, appliqué sur les routes de board via la garde S1.

**Décision (demandeur, 2026-12-12) — option b :** renommage et préférences du board sont **créateur-seul** (`PATCH /api/boards/:id` réservé au propriétaire, refus nommé) ; l'ouverture en lecture et l'édition d'éléments restent ouvertes à tout utilisateur authentifié (= rang éditeur dérivé de la session). Pas de modèle de membership à inventer ; le test gelé `boards.test.ts:204-213` (renommage croisé 200) est réécrit en refus nommé sur cette décision humaine explicite.

## Boundaries & Constraints

**Always:** INV-1 — chaque refus émis côté serveur avec erreur française nommée `{ error: "…" }` via la garde unique, prouvé par tests API ; le masquage client est décoratif. INV-3 — le créateur ne peut rien faire d'administratif : les routes de gouvernance restent admin-seules (S1), inchangées ici. Vocabulaire figé : admin / créateur / éditeur.

**Never:** Pas de table de rôles par board ni de membership stockée (AD-2). Ne pas toucher aux autorisations des routes de gouvernance S1 (`/api/admin/users`) ni au comportement temps réel des membres connectés (curseurs, réservations — `realtime.ts`). Pas de nouvelle dépendance. epic-mises-a-jour-admin consomme la garde en aval : ne pas renommer ses exports sans nécessité.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-07 | HAPPY_PATH créateur gouverne son board | Créatrice renomme + change préférences de SON board (version/thumbnail déjà créateur-seul) | Actions 2xx, effet immédiat persisté | No error expected |
| INV-3 / E01-REQ-07b | ERROR_CASE créateur → administration | Créatrice appelle une route `/api/admin/users…` | Refus nommé `{ error: "Réservé aux administrateurs." }`, état inchangé (déjà garanti S1 — revérifié ici) | Garde roleGate existante |
| E01-REQ-08 | HAPPY_PATH éditeur connecté | Membre authentifié connecté édite un élément d'un board accessible | Autorisé 2xx, broadcast temps réel inchangé | No error expected |
| E01-REQ-08b | ERROR_CASE sans droit en API directe | Appel mutationnel SANS session (cookie absent/expiré) | Refus nommé « Non authentifié. » (convention 401 existante), état inchangé | Envelope `{ error }` conservée |
| E01-REQ-07 | ERROR_CASE renommage par non-propriétaire | Utilisateur non-propriétaire renomme le board d'un autre via API directe | Refus nommé, nom inchangé en base ; test gelé boards.test.ts:204 réécrit 200 → refus (décision option b) | Message nommé français dédié |

</frozen-after-approval>

## Code Map

- `app/server/role-gate.ts` — garde S1 : `ROLE_DENIALS {admin}`, `roleGate(user, action)`, `createRoleGuard(ctx)` (~L49). C'est ici que la dérivation créateur/éditeur s'ajoute (helper pur + entrée de déni dédiée), pour rester AD-1.
- `app/server/app.ts` — routes boards INLINE : GET liste (:261, filtre `user_id`), POST création (:286, stocke owner :300), PATCH renommage (:308, requireAuth SEUL, commentaire « pas de restriction d'accès par board » :305-307), GET ouverture (:333, expose `canViewHistory = row.user_id === user.id` :356). `requireAuth`/`sessionForToken` :142-165 — session uniquement, pas de logique board.
- `app/server/db.ts` — `boards.user_id INTEGER NOT NULL REFERENCES users(id)` (:117-128) = SEULE source du rang créateur (AD-2). Aucune table membership n'existe ni ne doit être créée ici.
- `app/server/elements-routes.ts`, `comments-routes.ts` — mutations requireAuth only, pas de garde board ; commentaire DELETE a déjà le contrôle auteur-ou-propriétaire (:237-242). À laisser intacts sauf option c (écartée en recommandation).
- `app/server/versions-routes.ts` (:32-62) et `thumbnails-routes.ts` (:127-140, `canCustomizeThumbnail`) — déjà créateur-seul avec 403 nommé : pattern à réutiliser pour le renommage si option b.
- `app/server/governance-routes.ts` (:45-49) — consommation de référence de `createRoleGuard({requireAuth})('admin')`. Ne pas changer.
- `app/server/tests/helpers.ts` — `startTestServer()` + `Client` (`register/login/createBoard/renameBoard/getBoard/listElements/createElement…`) : aucune extension prévue.
- Tests gelés à l'œil : `tests/boards.test.ts` BRD-2 (:84-97) et :204-213 (renommage croisé 200), anonymous rename :196 ; `tests/governance.test.ts` alice/bob/carole réutilisables pour la matrice.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/role-gate.ts` -- Ajouter la dérivation de rôle par board (helper pur + message de déni nommé, ex. « Réservé au créateur du board. ») et l'exposer comme les exports existants — AD-1 : une seule porte, pas de garde maison dans app.ts.
- [x] `app/server/app.ts` -- Appliquer la dérivation sur `PATCH /api/boards/:id` : refus nommé pour non-propriétaire (option b) ; exposer le rôle dérivé du board dans le DTO de GET `/api/boards/:id` pour l'UI — E01-REQ-07, INV-3.
- [x] `app/server/tests/board-permissions.test.ts` (NEUF) + réécriture du cas gelé `tests/boards.test.ts:204-213` -- Sceller la matrice I/O : créateur renomme son board 2xx, non-propriétaire refusé nommé et état inchangé, éditeur connecté pose/modifie un élément 2xx avec broadcast intact, appel sans session 401 « Non authentifié. », créatrice → route admin toujours refusée — E01-REQ-07/-08, INV-1.

**Acceptance Criteria:**
- E01-REQ-03: WHEN le rang d'un compte est consulté pour agir sur un board, the system shall dériver créateur depuis `boards.user_id` et éditeur de la session, sans aucune colonne ni table de rôle par board.
- INV-1: WHEN un appel hors-droits atteint l'API directement, the server shall refuser par erreur française nommée émise par la garde unique, état inchangé (prouvé test API).

## Implementation Notes

- Ordre dans `PATCH /api/boards/:id` : la validation du nom (400) précède encore la garde créateur (403) — arbitrage minimal-change assumé par l'implémenteur ; un corps invalide envoyé par un non-propriétaire reçoit 400 au lieu de 403, état inchangé dans les deux cas. Aucune matrice gelée ne fixe cet ordre.
- Aucun changement web : `CanvasBoard.commitTitleEdit` remonte déjà l'erreur serveur nommée telle quelle (toast) ; le champ DTO `role` n'est pas encore consommé côté client (décoratif, aucun masquage requis par le plan).

## Plan Change Log

## Review Triage Log

### Revue quick (2026-12-12) — 2 findings : 0 high, 0 medium, 0 low patchés, 2 false rejetés

- **F1 scellement partiel de la ligne HAPPY E01-REQ-07 (« change préférences » non muté dans le nouveau fichier)** (`board-permissions.test.ts`, cas HAPPY) — verdict `false`. La ligne gelée elle-même porte « (version/thumbnail déjà créateur-seul) » : les gardes créateur-seul des préférences existent et sont vertes ailleurs (`thumbnails-routes.ts:126-141` refuse nommément 403 pour non-créateur, versions idem ; suites thumbnails.test.ts / versions.test.ts incluses dans le run complet). Aucun requirement ni comportement nouveau n'exige de re-pincer ces gardes redondantes ici ; la happy path scelle ce que CE change a introduit (renommage + rôle dérivé au DTO) et son output attendu est atteint. Redondance de couverture, pas un mauvais résultat.
- **F2 `deriveBoardRole` étiquette une session absente en `'editeur'`** (`role-gate.ts:51`) — verdict `false`. Vérifié : le branchement existe tel quel, mais aucun chemin atteignable ne l'expose — les deux consommateurs sont derrière `requireAuth` (le garde `boardCreatorGate(null,…)` refuse nommément en fail-closed AVANT toute dérivation côté route ; le DTO d'ouverture n'a de `role` que pour une session résolue). Le seul scénario citant un mauvais résultat exige une future route non authentifiée exposant `role` : aucun mauvais résultat réel à l'emplacement cité — même raisonnement que les rejets F4/F5 de la revue S1.

## Design Notes

- Dérivation pure et testable hors HTTP : `deriveBoardRole(boardRow, sessionUser)` → `'createur' | 'editeur'` dans `role-gate.ts`, réutilisée par le middleware de renommage ; pas de second mécanisme d'auth.
- Refus nommé calqué sur le pattern versions/thumbnails existants : 403 + `{ error: ROLE_DENIALS.<entrée> }`.
- Côté web, l'erreur nommée remonte telle quelle via `ApiError` (pattern de gouvernance S1) ; aucun masquage décoratif supplémentaire requis pour le renommage croisé.

## Verification

**Commands:**
- `cd app && node --import tsx --test server/tests/board-permissions.test.ts server/tests/boards.test.ts server/tests/governance.test.ts` -- expected: matrice verte, tests gelés inchangés (sauf réécriture Q1-b si validée)
- `cd app && npm test` -- expected: suite complète sans régression
- `cd app && npm run typecheck` -- expected: zéro erreur tsc

**Manual checks:**
- Navigateur : carole renomme son board et édite ; (si option b) un non-propriétaire tente le renommage en API directe → toast erreur française nommée.