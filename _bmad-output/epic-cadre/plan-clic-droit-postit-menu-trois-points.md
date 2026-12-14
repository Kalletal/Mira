---
title: 'Ouvrir le menu ⋮ par clic droit sur un post-it'
type: feature
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: 'ddd3505ec369e32d4e8db916ff73da3ef8e29ae5'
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
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sur un post-it, le menu contextuel des 3 points (`⋮`) ne s'ouvre aujourd'hui qu'en cliquant sur le bouton `⋮` de la barre d'actions ; un clic droit simple sur le post-it ne fait rien.

**Approach:** Détecter un clic droit sans glissement (mouvement ≤ seuil `MARQUEE_THRESHOLD_PX`) sur un post-it (`.element-sticky`, hors champ de saisie `<textarea>`/`<input>`) pour sélectionner ce post-it et ouvrir automatiquement son menu `⋮`, tout en conservant intact le pan au clic droit glissé (`> 4 px`) et le menu contexte natif en édition de texte.

**Success signal:** Un clic droit simple sur un post-it (déjà sélectionné ou non) sélectionne le post-it et ouvre immédiatement le menu `⋮` sans menu natif du navigateur ; un clic droit glissé sur un post-it ou sur le fond continue de panner et masquer la pilule ; un clic gauche ultérieur n'ouvre jamais `⋮` par erreur.

</frozen-after-approval>

## Implementation Notes

- Route `oneshot` retenue (~45 lignes dans `CanvasBoard.tsx` et `SelectionActionBar.tsx`, plus test E2E dédié).

## Plan Change Log

## Review Triage Log

Verdicts (quick): 0 high, 1 medium, 2 low, 0 false, 0 maybe-false.

| # | Location | Verdict | Route | Evidence |
|---|----------|---------|-------|----------|
| 1 | `app/web/src/components/SelectionActionBar.tsx:677-684`, `1123-1125` | `medium` | `patch` | Vérifié : le `useEffect` passif `if (hiddenByPan \|\| renderCollapsed) closeAllPopovers()` pouvait flusher avec `renderCollapsed === true` après le `useLayoutEffect` d'ouverture `openCtxRequest` ; converti en `useLayoutEffect` exécuté avant l'ouverture `openCtxRequest`. |
| 2 | `app/web/src/views/CanvasBoard.tsx:2722-2741` | `low` | `patch` | Vérifié : `onBackgroundEnd` vérifie désormais aussi le déplacement final `finalMovedPx <= MARQUEE_THRESHOLD_PX` au `pointerup` en plus de `!finishedDrag.moved`. |
| 3 | `app/web/tests-e2e/pilule-contextuelle.spec.ts:2351-2394` | `low` | `patch` | Vérifié : ajout des assertions `contextmenu` (`defaultPrevented === true` sur post-it, `false` dans `<textarea>` sans ouverture de `⋮`). |

## Verification

**Commands:**
- `cd app && npm run typecheck && npm run build && npm test` -- expected: 0 erreur TS, `dist/web` reconstruit, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts (y compris clic droit post-it et non-régression pan au clic droit glissé)

**Manual checks (if no CLI):**
- Après `cd app && npm run build`, vérifier visuellement et fonctionnellement en direct sur `http://localhost:3000` qu'un clic droit sur un post-it ouvre le menu `⋮` et qu'un clic droit glissé continue de panner.
