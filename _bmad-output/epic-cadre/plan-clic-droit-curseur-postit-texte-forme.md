---
title: 'Ouvrir le menu ⋮ au clic droit à l’emplacement du curseur sur post-it, texte et forme'
type: feature
ticket: ''
created: '2026-12-15'
status: built
baseline_revision: '24a69987bb5c122cd63bb06bd2beab4b72f7586c'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/styles.css
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Aujourd'hui, le clic droit simple n'ouvre le menu `⋮` que sur les post-it (et non sur les textes ni sur les formes) et le menu `⋮` s'ancre toujours à la barre d'actions au lieu de s'afficher à l'emplacement du curseur lors d'un clic droit.

**Approach:** Étendre la détection du clic droit simple (déplacement total ≤ `MARQUEE_THRESHOLD_PX`, hors `<input>`/`<textarea>`) aux trois familles `sticky`, `text` et `shape`, transmettre les coordonnées curseur `(clientX, clientY)` dans `openCtxRequest` et positionner `.ctx-menu` directement au curseur dans `paintCtxPlacement()` (avec bascule gauche/haut et bornage strict dans `.canvas-container` pour les bords et sous-menus `Organiser ›` / `Déplacer vers le calque ›`). Conserver le placement ancré à la barre lors d'un clic gauche sur le bouton `⋮` de toutes les barres d'actions (Pense-bête, Texte, Forme, etc.), le menu contextuel du tableau (`BoardContextMenu`) sur le fond vide, le pan au clic droit glissé (`> 4 px`), et le repositionnement en un clic droit lorsque `.ctx-scrim` est déjà ouvert.

**Success signal:**
1. Clic gauche sur `⋮` depuis la barre Pense-bête, Texte ou Forme ouvre `.ctx-menu` ancré à la barre (jamais à une ancienne position curseur).
2. Clic droit simple sur un post-it, un texte ou une forme (sélectionné ou non) sélectionne l'élément, supprime le menu natif navigateur et ouvre `.ctx-menu` à la position du curseur `(clientX, clientY)`, clampé dans `.canvas-container` près des bords.
3. Clic droit sur un autre post-it/texte/forme ou sur le fond vide alors que `.ctx-menu` (et `.ctx-scrim`) est ouvert bascule directement vers le bon menu à la nouvelle position du curseur en un seul clic droit.
4. Clic droit sur le fond vide continue d'ouvrir `BoardContextMenu` ; clic droit glissé (`> 4 px`) sur le fond ou sur un élément continue de panner sans ouvrir de menu ; clic droit dans `<textarea>`/`<input>` préserve le menu natif navigateur.

</frozen-after-approval>

## Implementation Notes

- Route `oneshot` retenue (~70 lignes dans `CanvasBoard.tsx`, `SelectionActionBar.tsx` et `styles.css`, plus extension des tests E2E dans `pilule-contextuelle.spec.ts`).
- `baseline_revision` capturé avant modification : `24a69987bb5c122cd63bb06bd2beab4b72f7586c`.
- Fichiers modifiés : `app/web/src/views/CanvasBoard.tsx` (détection clic droit `.element-sticky/.element-text/.element-shape`, coordonnées curseur `(clientX, clientY)` transmises dans `openCtxRequest`, helpers `openElementContextMenu` / `handleScrimRightClick`, exclusion mutuelle `boardCtxOpen`), `app/web/src/components/SelectionActionBar.tsx` (`ctxAnchorPoint`, placement curseur avec bascule gauche/haut et clamp `.canvas-container` dans `paintCtxPlacement()`, réinitialisation à `null` dans `closeAllPopovers()`, fermeture mutuelle quand `boardCtxOpen`), `app/web/src/styles.css` (`.ctx-menu[data-horiz='cursor'] { right: auto; }`), et `app/web/tests-e2e/pilule-contextuelle.spec.ts`.
- Découverte durant l'implémentation : `.selection-pill` portant `transform: translateX(-50%)`, `.ctx-scrim` ne couvre que la pilule et un clic droit hors pilule sur fond vide ouvrait `BoardContextMenu` sans refermer `.ctx-menu` ; résolu via la prop `boardCtxOpen` fermant les popovers de la pilule en `useLayoutEffect`.
- Vérification live effectuée sur `http://localhost:3000` (post-it, texte, forme à dx/dy ≤ 0,01 px, `Organiser ›`, clic gauche `⋮`, clic droit fond `.board-ctx`, clic droit glissé pan).

## Plan Change Log

## Review Triage Log

Verdicts (quick): 0 high, 3 medium, 0 low, 0 false, 0 maybe-false.

| # | Location | Verdict | Route | Evidence |
|---|----------|---------|-------|----------|
| 1 | `app/web/src/views/CanvasBoard.tsx:2650-2663`, `app/web/src/components/SelectionActionBar.tsx:2103-2111` | `medium` | `patch` | Vérifié : `.selection-pill` porte `transform: translateX(-50%)`, confinant `.ctx-scrim` à la pilule ; `handleScrimRightClick` était du code mort inatteignable (les clics droits sur le canvas hors pilule passent déjà directement par `.canvas-container`). Supprimé `handleScrimRightClick` / `onScrimRightClick` et corrigé les commentaires du test E2E. |
| 2 | `app/web/src/components/SelectionActionBar.tsx:938-997`, `app/web/src/styles.css:1663-1675` | `medium` | `patch` | Vérifié : avec `.ctx-menu` libre en `clientX`, `.ctx-sub` pouvait déborder en conteneur étroit (`!fitsRight && !fitsLeft`) et `.ctx-sub-layer` en `below`/`above` sans clamp horizontal ni plafond de hauteur inférieur à `avail`. Ajouté clamp horizontal dans `.canvas-container`, troncature ellipsis sur `.ctx-sub-layer .ctx-label` et `maxHeight` borné à `avail - 4`. |
| 3 | `app/web/tests-e2e/pilule-contextuelle.spec.ts:2353-2478` | `medium` | `patch` | Vérifié : sous viewport `1280 × 720`, la garde `if (clickY + mbox.height <= 712)` sautait toutes les assertions Y et la bascule vers le haut n'était pas exercée. Viewport passé à `1280 × 900` avec assertions inconditionnelles X/Y directes, bascule gauche + haut au bord bas-droit, et bornage strict de `Organiser ›` / `Déplacer vers le calque ›` en viewport `760 px` avec titre de cadre long. |

## Verification

**Commands:**
- `cd app && npm run typecheck && npm run build && npm test` -- expected: 0 erreur TS, `dist/web` reconstruit, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts web/tests-e2e/board-context-menu.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts (clic gauche `⋮` Pense-bête/Texte/Forme, clic droit au curseur sur post-it/texte/forme, bords viewport, scrim ouvert, édition textarea, pan clic droit glissé et non-régression `BoardContextMenu`)

**Manual checks (if no CLI):**
- Après `cd app && npm run build`, vérifier visuellement et fonctionnellement en direct sur `http://localhost:3000` le clic gauche `⋮` et le clic droit au curseur sur post-it, texte et forme, ainsi que le pan au clic droit glissé et le menu clic droit sur fond vide.
