---
title: 'Le tableau vide se pose depuis la barre d''outils et s''édite cellule par cellule'
type: feature
ticket: 1
created: '2026-12-13'
status: built
baseline_revision: '199694f394dd0ad7f06b44200a53690fedf7f23b'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/server/db.ts
  - app/server/elements-routes.ts
  - app/web/src/api.ts
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/components/ToolRail.tsx
  - app/web/src/selection.ts
  - _bmad-output/epic-import-tableau-miro/epic-import-tableau-miro.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03 · INV-B1, INV-B2 · (OKR: aucun — S2 portera OKR-1)

**Problem:** Aucun type d'élément tableau n'existe dans Mira (`text`, `shape`, `image`, `sticky`, `emoji`, `frame`). C'est la cible sur laquelle S2 viendra importer les CSV Miro ; sans ce socle polymorphe de bout en bout (migration DB incluse), l'épopée est bloquée.

**Approach:** Ajouter le type `table` au polymorphisme existant (CHECK d'éléments étendue par `ensureElementTypes`, allowlist serveur, miroir client), posé depuis un bouton Tableau de la tool-rail avec gabarit 5×5 ; édition cellule par cellule sur le pattern pense-bête (double-clic → champ inline → PATCH payload) et ajout de lignes à la demande.

## Boundaries & Constraints

**Always:**
- INV-B1 — l'élément tableau supporte sélection, déplacement, redimensionnement et suppression comme les autres types.
- INV-B2 — tout changement de tableau est persisté côté serveur ET diffusé en temps réel (`broadcastResource`) aux autres membres sans rechargement.

**Never:**
- Ne pas changer le comportement des six types existants ni la matrice CONVERTIBLE_TYPES (table jamais convertible — image/émoji/frame non plus).
- Ne pas toucher l'entrée `export-csv` désactivée de `selection.ts` (propriétaire : epic-toolbar-contextuel-element).
- Pas d'édition structurelle avancée : ajout/suppression/réordonnancement de COLONNES, fusion, tri/filtre — hors périmètre S1.
- Pas d'import CSV dans cette story (S2) ; pas de shortcut clavier inventé pour le nouveau bouton.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Poser une table vide | Outil Tableau armé, clic au monde (x,y) sans w/h payload | POST 2xx ; élément `type:'table'` aux coordonnées cliquées, gabarit par défaut, visible et persisté | Type hors matrice → 400 nommé existant inchangé |
| INV-B1 | Gestes ordinaires | Sélection + déplacement + resize + suppression de la table posée | Chaque geste se comporte comme sur les autres types ; DELETE retire l'élément (broadcast `deleted`) | Verrous protège (lockLevel) refusent PATCH/DELETE avec nommage existant |
| REQ-02 | Éditer une cellule puis recharger | Double-clic cellule → saisie texte → commit blur/Entrée ; reload du board | Texte affiché après rechargement (PATCH payload persisté, broadcast `updated`) ; Échap annule la saisie sans écriture | Cellule au-delà de la borne par cellule → refus nommé, payload inchangé |
| REQ-03 | Ajouter une ligne | Table sélectionnée, geste d'ajout de ligne à la demande du membre | Nouvelle ligne vide affichée sous les existantes ; surviv au rechargement (payload.rows persisté) — pas d'ajout de colonne en S1 | Payload `rows` mal formé ou hors plafond → 400 nommé, écriture jamais partielle |
| INV-B2 | Diffusion temps réel | Pose/édition/ajout de ligne pendant qu'un second membre est connecté | Le changement apparaît chez l'autre membre sans rechargement (`broadcastResource`, expéditeur exclu) | Échec d'envoi WS non bloquant (comme aujourd'hui) |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- `ELEMENTS_DDL` CHECK (ligne ~67) à étendre avec `'table'` ; `ensureElementTypes()` (migration atomique RENAME→recopie→DROP, réutilisée telle quelle : ajouter `'table'` au appel de `migrate()`, ligne ~245). Ne pas inventer d'autre mécanisme.
- `app/server/elements-routes.ts` -- `ELEMENT_TYPES` (~L48) += `'table'` ; `validatePayload()` : nouveau champ table-spécifique (refus nommé hors type, comme `'title'`/`'emoji'`) ; POST : gabarit défaut type `TABLE_DEFAULTS` (comme STICKY_DEFAULTS ~L120, FRAME_DEFAULTS). Diffusion INV-B2 déjà générique dans POST/PATCH/DELETE.
- `app/web/src/api.ts` -- miroir client `ElementType` (~L35) + champ payload table dans `ElementPayload`. Ne pas toucher `ShapeKind` (attention : un ShapeKind `'table'` existe DÉJÀ comme forme de contour — noms distincts : type d'élément vs kind de forme).
- `app/web/src/selection.ts` -- `ArmableTool` (~L77) += `'table'`, `PendingTool` kind, projections pures (`pendingToolFromArm` etc.) ; NE PAS toucher l'entrée `export-csv`.
- `app/web/src/components/ToolRail.tsx` -- bouton Tableau selon le pattern bouton pense-bête/cadre (aria-label avec geste) ; pas de popover.
- `app/web/src/views/CanvasBoard.tsx` -- armement (~L2206 `armTool`), pose au clic (`placeShapeAt`-like ~L1756 sticky L2095), rendu polymorphe par type (~L4446+) : brancher le rendu grille table ; édition cellule sur le pattern sticky (double-clic → champ inline, editingId ~L332) ; poignées de resize génériques ~L2842/L4009 doivent inclure la table.
- `app/web/src/styles.css` -- styles `.element-table` (grille CSS, cellules).
- Tests : `app/server/tests/elements.test.ts`, `db-migration.test.ts` ; harness `helpers.ts` (`startTestServer`, `Client`). Commande de test unique : `npm test` depuis `app/`.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- étendre la CHECK d'`ELEMENTS_DDL` + appel `ensureElementTypes(db, …, 'table')` -- nouvelle base ET bases existantes migrent via la reconstruction atomique existante.
- [x] `app/server/elements-routes.ts` -- `'table'` dans ELEMENT_TYPES ; validation payload table-spécifique bornée (matrice 2D de chaînes ≤ 500×30, cellules bornées) avec refus nommés hors type/plafond ; TABLE_DEFAULTS au POST sans w/h.
- [x] `app/web/src/api.ts` + `app/web/src/selection.ts` -- miroirs client du type et du payload ; armement `'table'`.
- [x] `app/web/src/components/ToolRail.tsx` + `styles.css` -- bouton Tableau (aria-label) + styles grille/cellules.
- [x] `app/web/src/views/CanvasBoard.tsx` -- pose au clic, rendu des cellules vides 5×5, édition cellule par cellule (commit PATCH payload complet), ajout de ligne à la demande ; vérifier inclusion aux poignées génériques (INV-B1).
- [x] `app/server/tests/elements.test.ts` + `db-migration.test.ts` -- couverture serveur : création sans payload → 2xx type table ; PATCH rows persistant après rechargement ; matrix invalide/plafond → 400 nommé écriture jamais partielle ; CHECK étendue sur base legacy.
- [x] `app/web/tests/selection.test.ts` -- projections d'armement `'table'` si le module expose des fonctions pures testées.

**Acceptance Criteria:**
- REQ-01: WHEN un membre arme l'outil Tableau et clique au canvas, THEN Mira crée un élément table vide aux coordonnées cliquées, persisté (POST 2xx).
- REQ-02: WHEN un édite une cellule d'une table, THEN le texte saisi est stocké serveur et affiché après rechargement.
- REQ-03: WHEN un membre demande l'ajout de lignes à une table, THEN les nouvelles lignes vides s'affichent avec les existantes et survivent au rechargement.

## Implementation Notes

- 2026-12-13 : implémentation déléguée au sous-agent session c9394e55 (politique bmad-subagent-policy, modèle Qwen4). Fichiers touchés côté S1 : `app/server/db.ts` (CHECK + `ensureElementTypes(...,'table')`), `app/server/elements-routes.ts` (`ELEMENT_TYPES`, validation `rows` bornée 500×30/cellule 400, `TABLE_DEFAULTS` 600×250, template 5×5 stocké à la création), miroirs client `api.ts` / `selection.ts` / `ToolRail.tsx`, rendu + édition cellule + ajout de ligne dans `CanvasBoard.tsx`, styles `.element-table*`, tests serveur (`elements.test.ts` describe « Éléments tableau », `db-migration.test.ts`) et web (`selection.test.ts`).
- Décision implémentation : la matrice vide 5×5 est STOCKÉE dès le POST nu (pas de rendu deviné) ; bornes serveur alignées REQ-06 S2.
- Vérification autonome du chef de file (rejeu complet) : `npm run typecheck` vert ; `npm test` = 483 tests, **482 pass / 1 fail** — l'échec est `P-2 textColor=null` (matrice E02), causé par une modification CONCURRENTES de la session parallèle « barre d'action » sur `elements-routes.ts` à 23:21 (après les 483/483 du sous-agent à 23:15) : le champ `textColor` accepte désormais `null` côté serveur alors que le test P-2 attend un 400. HORS périmètre S1 ; territoire de l'autre session, non touché.
- Matrice I/O auditée : REQ-01/REQ-02/REQ-03 couverts par tests serveur dédiés (passants) ; INV-B1 couvert par `planGroupResize` table (web) + routes PATCH/DELETE génériques ; INV-B2 couvert par `realtime.test.ts` 17/17 (broadcast `resource.changed` générique, DTO type-agnostique) — la vérification manuelle deux navigateurs reste ouverte comme prévu au ticket.
- Risque résiduel signalé par le sous-agent : resize d'une table redistribue les cellules sans bornes par cellule (cosmétique) ; vignette schématique ignore les tables (hors AC).

## Plan Change Log

## Review Triage Log

- Passe 1 (Quick, sous-agent session 752c774c) — verdicts : high 0 · medium 2 · low 1 · false 4 · maybe-false 0.
  - F1 `selection.ts` pendingToolFromArm intercepte tout armement 'table' — **medium / patch**. Vérifié : SHAPE_OPTIONS garde `{kind:'table', label:'Tableau'}` (forme de contour déjà commitée à la baseline, popover Formes L541 ToolRail arme onArm(kind)) ; le branchement table renvoie {kind:'table'} avant le repli shape → « Tableau » dans la grille pose l'élément-table au lieu de la silhouette. Régression Silencieuse d'un comportement existant (aucun test ne le couvrait).
  - F2 hunks format-engine/SelectionActionBar hors périmètre S1 dans le diff — **false**. Refutation : travail non commité de la session parallèle « barre d'action », présent AU START du build (constaté avant implémentation, option 2 acceptée par le demandeur) et consigné dans Implementation Notes ; non introduit par le changement S1 ; certification faite hors diff via rejeu ciblé + suite complète.
  - F3 inversion contrat P-2 textColor=null — **false**. Refutation : territoire de la renégociation parallèle (« null = retrait du champ ») ; son test P-2 a été réaligné par sa session propre et l'arbre courant est vert (485/485 vérifié ce soir) ; non causé par S1.
  - F4 commitTableCell / addTableRowToBottom sans réserve ni geste — **medium / patch**. Vérifié au code : `patchAndReplace` seul, contrairement à commitCardContent (E03/S1 : reserveElements → mutation réservée → recordPatchGesture → release) ; éditions de cellules et ajouts de ligne non annulables (Ctrl+Z muet), anneau « édite… » absent. REQ-02/REQ-03 miroir du pense-bête.
  - F5 perte de mute coédition matrice entière — **false**. Refutation : sémantique identique aux commits `content` de sticky/texte présents à la baseline (commitCardContent L2085, commitText) — modèle LWW global de l'app ; Design Notes du plan ont GELÉ « UNE écriture PATCH remplace la matrice entière »; un correctif serait une refonte globale hors S1. Le patch F4 aligne ce chemin sur le modèle gardé existant (réservation).
  - F6 serveur accepte rows: [] mais client rend un gabarit 5×5 — **low / patch**. Vérifié : borne minimale absente du validateur ; tableRowsOf retombe sur templateMatrix quand length===0 → rendu ≠ stocké si une ligne [] persistait. Inatteignable depuis l'UI (pas de suppression de lignes) mais la garde est une correction directe (borne minimale namée).
  - F7 INV-B2 sans test dédié rows — **false**. Refutation : broadcastResource transporte le DTO inchangé, chemin type-agnostique couvert par realtime.test.ts (17/17 passants, created/updated/deleted) ; la story désigne elle-même la vérification manuelle deux navigateurs pour cette ligne (reste ouverte dans Verification).
  - Traitement des patchs : le sous-agent d'implémentation c9394e55 ne répondait plus aux relances (session silencieuse malgré prompt renvoyé) — repli autorisé step-03 : les 3 correctifs appliqués par le chef de file lui-même (rename armement 'element-table' + non-régression contour ; discipline réserve/undo/geste commitTableCell & addTableRowToBottom calquée sur commitCardContent ; borne minimale rows serveur + tests). Rejeu complet après patchs : typecheck vert, npm test 485/485 passants. Diff re-stagé (/tmp/story-tableau-s1-diff-review.diff, 3 596 lignes).
  - Aucun defer écrit : les findings rejetés (false) ne portent pas sur le périmètre S1 ; l'échec transitoire P-2 a été résolu par la session parallèle elle-même.

## Design Notes

- **Payload** : `payload.rows: string[][]` (lignes × colonnes ; cellule vide = chaîne ""). Une seule écriture PATCH replace la matrice entière — simple, atomique, et S2 (import CSV) réutilisera exactement ce canal sans nouveau champ. Matrice absente ⇒ rendu 5×5 vide (table par défaut selon l'Assumption parente).
- **Bornes serveur** (à veto possible) : ≤ 500 lignes × 30 colonnes — alignées sur le plafond REQ-06 de S2 pour que le validateur n'ait jamais à refuser un import futur légal ; chaîne par cellule bornée courte (ex. 400 caractères, refus nommé).
- **Gestes** : édition = double-clic cellule → champ inline (focus/commit blur ou Entrée, Échap annule) — miroir exact du pense-bête REQ-09. Ajout de ligne = affordance « + » sous la dernière row quand la table est sélectionnée et déverrouillée ; un clic ajoute une ligne vide (aucune colonne en S1). Le geste exact reste au builder si un pattern canvas plus adapté apparaît à l'implémentation.
- **Gabarit** : TABLE_DEFAULTS ≈ 600×250 monde pour 5×5 (~120×~45 par cellule) — valeurs vetoables comme les autres `*_DEFAULTS`.

## Verification

**Commands:**
- `cd app && npm test` -- server elements/db-migration au vert + web unitaires, suite complète sans régression.
- `cd app && npx tsc --noEmit` (via `npm run typecheck`) -- types miroirs alignés serveur/client.

**Manual checks:**
- `cd app && npm run dev` : armer Tableau → poser → écrire 2 cellules → ajouter une ligne → déplacer la table → recharger — tout persiste ; second navigateur connecté voit les mêmes changements sans rechargement (INV-B2) ; resize et suppression se comportent comme sur un sticky.