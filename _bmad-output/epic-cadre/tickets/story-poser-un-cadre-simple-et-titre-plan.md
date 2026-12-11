---
title: 'Poser un cadre simple et titré'
type: feature
ticket: '1'
created: '2026-12-11'
status: built
baseline_revision: 'a97032631342fbb0edb1b61029745287e2dcbe85'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/api.ts
  - app/server/db.ts
  - app/server/elements-routes.ts
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/components/ToolRail.tsx
  - app/web/src/selection.ts
  - app/server/realtime.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-04, REQ-05, REQ-07, REQ-08 / INV-C1 / OKR-2

**Problem:** Le board n'a aucun regroupement visuel nommé. Story 1 = la pierre angulaire : un type d'élément persistant (`frame`) traversé client → serveur → temps réel, posable par clic ou tracé, titré inline.

**Approach:** Étendre le pattern élément existant (table `elements`, whitelist POST/PATCH, broadcast `resource.changed`) au type `'frame'` ; côté client réutiliser l'armement d'outils et le geste de tracé des formes E02 (`MARQUEE_THRESHOLD_PX`), et le motif inline Enter/Escape du titre de board.

## Boundaries & Constraints

**Always:**
- INV-C1 — cadre posé + titré survivent au rechargement (persistance serveur comme les autres éléments).
- Garanties d'échec E02 sans réinvention : rollback visuel ELN-1, jamais d'échec muet.
- Le seuil « trace minuscule ignorée » = comportement livré E02 (`MARQUEE_THRESHOLD_PX = 4`).

**Never:**
- Pas de menu des formats (story 2), pas d'attachement/déplacement porteur (story 3), pas de resize/ratio/suppression (story 4), pas d'imbrication (story 5).
- Pas de calque dédié : le cadre est un type d'élément parmi les autres.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-04 | HAPPY_PATH | Cadre armé (tool-rail ou F), clic sur un vide | POST `type:'frame'` sans w/h → cadre standard au point cliqué ; retour à Sélection | Échec réseau : toast nommé E02, pas d'élément fantôme |
| REQ-05 | HAPPY_PATH | Cadre armé, clic-glissé > seuil | POST avec le rect tracé normalisé ; retour à Sélection | Idem ci-dessus |
| REQ-05 | EDGE_CASE | Glissé ≤ 4 px | Traité en simple clic : cadre standard au point cliqué | — |
| REQ-08 | HAPPY_PATH | Double-clic sur le titre, saisie + Entrée | PATCH `payload.title` affiché ; visible sans rechargement dans l'autre éditeur (`resource.changed`) | Titre vide → édition annulée, titre inchangé |
| REQ-08 | EDGE_CASE | Échap pendant l'édition | Édition fermée, titre inchangé | — |
| INV-C1 | HAPPY_PATH | Cadre posé + titré, rechargement du board | GET elements restaure position, taille, titre identiques | — |
| OKR-2 | EDGE_CASE | Second éditeur même board | Upsert `resource.changed` existant : cadre visible sans refresh ; reconnexion → `refreshElements()` |

</frozen-after-approval>

## Code Map

**Serveur (`app/server/`) :**
- `db.ts` -- CHECK type dans `ELEMENTS_DDL` (L58–76), `ElementType` L32. Extension via `ensureElementTypes(db, …)` déjà appelé ~L185 (transaction testée par `db-migration.test.ts`).
- `elements-routes.ts` -- whitelist `ELEMENT_TYPES` L39 ; defaults par type (`SHAPE_DEFAULTS` L51–59) + `clampDim` 16–4096 L89 ; `validatePayload` L95–186 ; POST create L280, PATCH L366. z-order = ordre d'insertion.
- `realtime.ts` -- `broadcastResource()` L328–340 : déjà `{type:'resource.changed', action, element}` sur create/patch/delete → rien à changer pour le temps réel.

**Client (`app/web/src/`) :**
- `api.ts` -- `ElementType` L28 ; `ElementPayload.content?` L36–47 ; `createElement` L192 ; `patchElement` L203 (payload additif).
- `selection.ts` -- `ArmableTool` L75 ; `ARM_SHORTCUTS` L80 (**F libre**) ; `pendingToolFromArm` L216 ; `pendingToolAfterPlacement` L239 → Sélection après pose.
- `components/ToolRail.tsx` -- `PendingTool` L11 ; segment Cadre désactivé « bientôt » L296–301 à activer.
- `views/CanvasBoard.tsx` -- `pendingTool` L218, `armTool()` L1444 ; raccourcis L2094–2103 ; tracé formes : `MARQUEE_THRESHOLD_PX=4` L121, `ShapeTraceState` L126–138, pointerdown L1501, preview L1551/L2591, release L1586–1605 ; `placeShapeAt()` L1116 à mirrorer ; rendu : map des éléments dans `.world` L2504–2534 via `ElementView()` L2812+ ; motif Enter/Escape de référence = titre du board L773–866 ; garde verrou `onStartEdit` L2518.
- `viewport.ts` -- écran→monde via `pointerWorld()` (L1094–1098) : réutiliser tel quel.

**Tests à étendre :** `app/server/tests/elements.test.ts`, `app/server/tests/db-migration.test.ts`, `app/web/tests/selection.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter `'frame'` au CHECK de `ELEMENTS_DDL` et à l'appel `ensureElementTypes(db, …)` (~L185) -- extension du verrou de type via le pattern transactionnel testé.
- [x] `app/server/elements-routes.ts` -- `'frame'` dans `ELEMENT_TYPES` ; `FRAME_DEFAULTS` 960×540 (via `clampDim`) pour la pose clic ; branche `validatePayload` : champ optionnel `title` trimé ≤ 80 caractères.
- [x] `app/server/tests/elements.test.ts`, `app/server/tests/db-migration.test.ts` -- créer un frame sans w/h (→ défauts) et avec w/h, PATCHER le titre, rejeter title > 80 ; migration CHECK ancien → nouveau type.
- [x] `app/web/src/api.ts` -- `'frame'` dans `ElementType`, `title?` dans `ElementPayload`.
- [x] `app/web/src/selection.ts` + `app/web/tests/selection.test.ts` -- `'frame'` dans `ArmableTool`, entrée `f:'frame'` dans `ARM_SHORTCUTS`, mapping `pendingToolFromArm`, test F arme frame et pose → Sélection.
- [x] `app/web/src/components/ToolRail.tsx` -- variante `{kind:'frame'}` dans `PendingTool` (L11) ; activer le segment Cadre réservé comme bouton d'armement.
- [x] `app/web/src/views/CanvasBoard.tsx` -- geste tracé frame en réutilisant `ShapeTraceState` + seuil E02 (pointerdown/release/cancel/Escape) ; `placeFrameAt()` mirror de `placeShapeAt()` POSTant `type:'frame'` avec w/h ou défauts, sans auto-édition ; branche `'frame'` dans `ElementView` : rectangle blanc liseré fin + titre en en-tête (CSS `.frame-*` calqué sur `.shape-*`, styles.css) ; double-clic sur le titre → `<input>` inline Entrée=`patchElement({payload:{title}})` / Échap annule / blur sans changement n'écrit rien ; frames rendus sous les autres éléments (partition stable du tableau avant le map L2504).

**Acceptance Criteria:**
- REQ-07: WHEN un cadre est affiché, son titre court shall apparaître en en-tête (absent tant que l'utilisateur n'a pas titré).
- Les poses échouées suivent les garanties E02 existantes (toast nommé, rollback visuel), sans code d'échec dédié.

## Implementation Notes

## Plan Change Log

## Review Triage Log

**Passe quick (2026-12-11, lentille Qwen4 via session_control)** — verdicts : high 0 / medium 0 / low 0 / false 2 / maybe-false 0 ; 1 entrée defer.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| F1 — PATCH `{payload:{title:'   '}}` direct efface un titre existant côté serveur (borne vide non refusée) | false | — | Réfuté : le seul écrivain de `payload.title` dans le produit est `commitFrameTitle` (CanvasBoard ~L1358-1367) qui sort AVANT tout PATCH sur titre vide après trim ou inchangé ; la ligne matrice REQ-08 décrit le geste d'édition UI (double-clic + Entrée), couvert par ce garde. Un `title:""` stocké est d'ailleurs l'état « cadre non titré » légitime (REQ-07, absent tant que pas titré) — aucune trajectoire utilisateur ne peut déclencher l'effacement. |
| F2 — Pas de restauration du focus après fermeture de l'édition de titre du cadre (Échap/Entrée) | false | — | Réfuté : après démontage de l'input, le focus sur body EST l'état normal de l'app dès qu'on a cliqué n'importe où hors contrôle focusable ; l'armement spacePan au Space suivant se réarme au keyup (L2220) et au blur fenêtre (L2222), et ne produit aucun effet sans drag — identique partout ailleurs sur le fond. Le motif `closeTitleEdit` (L808-813) protège la sémantique native d'activation d'un BOUTON chrome focusé, cas sans équivalent ici (pas de bouton déclencheur pour un titre d'élément). Aucun contrôle ne perd son activation. |
| F3 — Course d'armement en cours de geste : `armed` lu au pointerup vs `trace.kind` capturé au pointerdown ; armée clavier pendant la capture consomme le nouvel outil sans poser | defer | defer | Réel mais PRÉEXISTANT : la même course existait pour les formes avant ce diff (arme sticky/hand pendant un tracé de forme — mécanisme identique dans `onBackgroundEnd`). Non causé par ce change ; entré dans deferred-work.md. |

## Design Notes

- **Élément vs calque** : type `'frame'` retenu — réutilise POST/PATCH/DELETE, `resource.changed`, verrous et persistance sans nouvelle infrastructure ; un calque dupliquerait tout pour zéro bénéfice ici.
- **Taille standard clic** : 960×540 (`FRAME_DEFAULTS`, constante nommée), point cliqué = coin haut-gauche ; aligné sur l'esprit des formats (story 2).
- **Titre** : `payload.title` trimé ≤ 80, `maxLength=80` côté input. Édition Enter/Escape calquée sur la pilule titre du board — PAS le textarea-blur des formes (la story exige Entrée valide / Échap annule strictement). Pas d'auto-ouverture de l'édition après pose.
- **Z-order** : frames sous les autres éléments par partition stable avant `elements.map` — fidèle à « contenant visuel », sans colonne z ni changement serveur.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites server + web vertes, dont les nouveaux cas frame