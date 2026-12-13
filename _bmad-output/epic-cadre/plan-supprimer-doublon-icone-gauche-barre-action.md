---
title: 'Supprimer le doublon d''icône de changement de forme à gauche de la barre contextuelle'
type: bugfix
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: '3c83fe65a64e3b62e1077348c8e4a179b9b0e511'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/selection.ts
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sur la barre contextuelle d'une forme (affichée notamment dès qu'un post-it est changé de forme en conservant sa couleur depuis `3c83fe6`), les deux icônes à gauche (« Autres formes » et « Forme » `▢`) ouvrent toutes les deux la grille des 27 formes et déclenchent la même action. Les barres post-it et texte n'ont déjà qu'une seule icône à gauche.

**Approach:** Supprimer le deuxième bouton (`shape` `▢`), son popover `.shape-shape-popover`, ses styles dédiés et sa prop dédiée ; conserver uniquement la première icône `element-type` (« Autres formes », grille Miro 12 + « Plus de formes » → 27) sur les trois barres.

**Success signal:** Une forme (y compris un post-it converti en forme) n'affiche qu'une seule icône de formes à gauche suivie directement par « Police », et le changement de forme reste fonctionnel, persistant et annulable via cette icône unique.

## Boundaries & Constraints

**Always:** Conserver `element-type` (« Autres formes » → `.shape-grid-popover`) actif sur les trois barres avec mise en évidence de la forme courante (`shapePlan.currentShape`), ancrage sous l'icône (`anchorPopoverLeftToTrigger`), retournement `data-flip`, fermeture Échap + restitution du focus, délégation `barPickShape` → `barShapeChange` (undo/redo conservé), transmission de couleur post-it→forme (`3c83fe6`) et désactivation complète sous verrou/protection E02.

**Never:** Ne pas modifier `STICKY_BAR_ENTRIES`, `TEXT_BAR_ENTRIES`, `barShapeChange`, les routes serveur, le rendu canvas (`viewport.ts`), ni le menu `⋮` ; ne jamais réintroduire « Convertir en » ; ne pas empiéter sur les stories S7–S9 de `epic-toolbar-contextuel-element` (texte riche, trait/opacité, commentaires).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| S-1 | HAPPY_PATH barre forme sans doublon | Forme sélectionnée (ou post-it converti en forme) | `element-type` à l'index 0, `font-family` à l'index 1 ; aucun bouton « Forme » `▢` ni popover `.shape-shape-popover` | Aucune erreur |
| S-2 | HAPPY_PATH changement de forme + undo/redo | Clic sur « Autres formes » d'une forme libre, sélection d'une autre forme | Grille ancrée sous l'icône, forme courante active, PATCH `{payload:{shape}}` persisté au reload, Ctrl+Z/Y rétablit/rejoue | Aucune erreur |
| S-3 | PARITY barres post-it et texte | Post-it ou texte sélectionné | Une seule icône « Autres formes » suivie de « Police » ; conversion post-it→forme conserve la couleur | Aucune erreur |
| S-4 | LOCK_CASE forme verrouillée/protégée | Forme avec `lockLevel !== 'none'` | Icône « Autres formes » désactivée, grille non ouverte | Pipeline E02 inchangé |

</frozen-after-approval>

## Code Map

- `app/web/src/selection.ts` -- Retirer `{ id: 'shape', label: 'Forme' }` de `SHAPE_BAR_ENTRIES` (L1486) et `'shape'` de `SHAPE_WIRED_CONTROLS` (L1515) ; aligner JSDoc (L1471-1483, L1510-1514, L1550). **Conserver** `SHAPE_DEFAULT_SHAPE` (L1415) et `ShapeBarPlan.currentShape` (L1532, L1572-1579), utilisés par `.shape-grid-popover`.
- `app/web/src/components/SelectionActionBar.tsx` -- Supprimer `Props.onShapeChange` (L52, L180), `shapeSelectorOpen` / `shapeSelDotRef` / `shapeSelPopRef` (L205-211, L278), `paintShapeSelectorPopoverPlacement` (L387-391, L461, L468), la branche Escape (L520, L534-538) et `className` (L1027), le rendu `entry.id === 'shape'` (L883-902) et `.shape-shape-popover` (L1288-1317). Restreindre `openShapePopover` (L827-831) à `'color' | 'fill'`. **Conserver** `anchorPopoverLeftToTrigger` (L368-382) utilisé par `paintShapeGridPopoverPlacement`.
- `app/web/src/views/CanvasBoard.tsx` -- Retirer la prop `onShapeChange={barShapeChange}` (L4006). **Conserver** `barShapeChange` (L3304-3313), appelé par `barPickShape` (L3344) avec `recordPatchGesture`.
- `app/web/src/styles.css` -- Retirer `.sticky-color-popover.shape-shape-popover`, `[data-flip='above']`, `.shape-shape-popover .shape-option` et `.active` (L1761-1796) ; nettoyer le commentaire L1855. **Conserver** `.shape-grid-popover` (L1841+).
- `app/web/tests/selection.test.ts` -- Retirer `'shape'` de l'ordre attendu de `SHAPE_BAR_ENTRIES` (L1875-1880), aligner les assertions câblé/verrouillé sur `'element-type'` (L1960-1966, L1980-1990) ; **conserver** les tests `currentShape` (L1992-2016).
- `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Migrer les helpers/tests `[data-control="shape"]` et `.shape-shape-popover` vers `[data-control="element-type"]` et `.shape-grid-popover` : routage (L562), helpers (L709-717), conversions + undo/redo (L728-779), fermeture au changement de sélection (L859), forme verrouillée (L866-891), ancrage/grille (L1109-1145), et ordre rangée forme (L1262-1270 : `nth(0) === 'element-type'`, `nth(1) === 'font-family'`, `[data-control="shape"]` absent).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- retirer `shape` de `SHAPE_BAR_ENTRIES` et `SHAPE_WIRED_CONTROLS` en gardant `currentShape` -- supprime le doublon dans le registre source.
- [x] `app/web/src/components/SelectionActionBar.tsx` + `app/web/src/views/CanvasBoard.tsx` -- supprimer le bouton `shape`, `.shape-shape-popover`, son état/refs/placement/Escape et la prop `onShapeChange` (conserver `barShapeChange`) -- élimine le doublon et le code mort.
- [x] `app/web/src/styles.css` -- retirer les règles CSS `.shape-shape-popover` et nettoyer le commentaire L1855 -- supprime le CSS mort sans affecter `.shape-grid-popover`.
- [x] `app/web/tests/selection.test.ts` -- mettre à jour l'ordre `SHAPE_BAR_ENTRIES` et les tests câblé/verrouillé (cas S-1 et S-4) -- protège le registre contre toute régression.
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- migrer les scénarios forme/verrou/ancrage vers `element-type` et épingler l'absence du doublon (cas S-1 à S-4) -- valide bout-en-bout la parité, l'undo/redo et les verrous.

**Acceptance Criteria:**
- S-1: WHEN une forme (y compris un post-it converti en forme) est sélectionnée, Mira shall afficher une seule icône de changement de forme à gauche (« Autres formes »), immédiatement suivie du contrôle « Police », sans bouton « Forme » `▢` ni second menu de formes.
- S-2: WHEN l'utilisateur choisit une nouvelle forme depuis l'icône « Autres formes » d'une forme libre, Mira shall appliquer cette forme, la conserver après rechargement et permettre de l'annuler/rejouer avec Ctrl+Z / Ctrl+Y.
- S-4: IF une forme est verrouillée ou protégée THEN Mira shall désactiver l'icône « Autres formes » et empêcher l'ouverture de sa grille.

## Implementation Notes

- Implémentation réalisée sur les 6 fichiers de la Code Map (`app/web/src/selection.ts`, `app/web/src/components/SelectionActionBar.tsx`, `app/web/src/views/CanvasBoard.tsx`, `app/web/src/styles.css`, `app/web/tests/selection.test.ts`, `app/web/tests-e2e/pilule-contextuelle.spec.ts`).
- Correctif découvert en E2E dans `paintColorPopover` (`app/web/src/components/SelectionActionBar.tsx`) : sur viewport 1280×720 (`y=320`), `.shape-grid-popover` déplié à 27 formes (~408 px) basculait en `above` alors que l'espace au-dessus (256 px) était inférieur à l'espace en dessous (392 px), rognant le haut du popover hors écran. `paintColorPopover` choisit désormais `below` si cela tient, `above` si cela tient, sinon le côté le plus haut en bornant `maxHeight` + `overflowY: 'auto'` (même principe que `paintCtxPlacement`).
- Vérification avant revue : `npm run typecheck && npm test` (0 erreur TS, 465/465 verts) ; `npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` (47/47 verts).

## Plan Change Log

## Review Triage Log

- Pass `quick` (sous-agent indépendant `research` `7b5bbdf8-601c-43a3-80b5-ca8387d50542`, modèle de session hérité ; repli documenté sur l'outil natif `invoke_subagent`, ce harness ne disposant pas de `bionic_tool`/`session_control`) — verdicts : `0 high / 1 medium / 1 low / 0 false / 0 maybe-false`.
- **F1** (`app/web/src/components/SelectionActionBar.tsx`, `paintColorPopover` L335–357) — verdict **`medium`**, route **`patch`**. Vérifié : la remise à zéro de `pop.style.maxHeight`/`overflowY` avant lecture de `pop.offsetHeight` réinitialise `pop.scrollTop` à chaque `useLayoutEffect(() => { place(); })` (re-rendu `CanvasBoard`, présence WS, resize) sur tout popover borné en hauteur (`.shape-grid-popover` déplié ou `.sticky-font-popover`). Action : sauvegarde et restauration de `pop.scrollTop` autour de la mesure dans `paintColorPopover` via ré-engagement du sous-agent d'implémentation.
- **F2** (`app/web/src/components/SelectionActionBar.tsx`, `openShapePopover` L813–816 et `wiredShapeGridButton` L656) — verdict **`low`**, route **`patch`**. Vérifié : le retrait de `'selector'` de `openShapePopover` rompt au clavier (`Tab` depuis `element-type` vers `color`/`fill`) l'exclusivité mutuelle sur la barre forme entre `.shape-grid-popover` et `.text-palette` ; de plus la fermeture clavier sur `element-type` via `setShapeGridOpen((open) => !open)` (pré-existant `cd39fc6`) ne réinitialisait pas `shapeGridExpanded`. Action : appeler `closeShapeGrid()` dans `openShapePopover`, et basculer `wiredShapeGridButton` via `closeShapeGrid()` à la fermeture et fermeture de `shapeTextColorOpen`/`shapeFillOpen` à l'ouverture.
- Post-patch : F1 et F2 appliqués par le sous-agent d'implémentation (`3998c4ee-13f5-4ce3-a1a7-01981a84926e`) ; re-vérification complète verte (`npm run typecheck && npm test` : 0 erreur TS, 465/465 ; Playwright : 47/47) ; rien différé.

## Design Notes

- Suppression directe du reliquat de `2029319` (`shape` `▢` + `.shape-shape-popover`) : `element-type` (`.shape-grid-popover`) expose déjà les 27 formes de `SHAPE_OPTIONS`, l'état actif (`currentShape`), l'ancrage sous l'icône et `barShapeChange` (undo/redo compris).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TypeScript et 100 % des tests unitaires verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: toutes les specs E2E vertes sans régression
