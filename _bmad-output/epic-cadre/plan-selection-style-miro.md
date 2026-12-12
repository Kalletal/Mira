---
title: 'Sélection façon Miro — fin liseré bleu + petits cercles aux coins'
type: feature
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: 'ee040c3f5dc24d87d16f768c7576977bd692e2e9'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** La sélection de Mira affiche un contour 2px épais et des poignées carrées ; Miro affiche un fin liseré bleu long des côtés et de petits cercles dans les angles. Le demandeur veut « faire comme Miro » (captures fournies).

**Approach:** Changer uniquement l'apparence : `.element.selected` et le cadre `.resize-overlay` passent à un trait fin (~1 px écran, constante via `--cursor-inv-scale`), et les quatre poignées de coin deviennent des cercles blancs cerclés primary. Décision demandeur 2026-12-13, option A : **pas** des points bleus médians fonctionnels ; aucun geste ni hitbox ne change. DESIGN.md (recette `selection-frame`) est mis à jour pour refléter la nouvelle apparence.

**Signal de succès :** sélectionner une forme/sticky/émoji affiche un rectangle bleu fin avec quatre petits cercles aux coins, stable à tout zoom, sans changement des gestes existants.

</frozen-after-approval>

## Implementation Notes

Route oneshot : changement purement CSS (~40 lignes) + mise à jour d'une définition de charte ; aucun impact logique (classes DOM et handlers inchangés — l'e2e `undo-redo.spec.ts` s'ancre sur `.resize-handle.resize-se`, conservé).

- Décisions implémentation : le contour `.element.selected` passe aussi en épaisseur d'écran constante (`--cursor-inv-scale`) — sinon il divergerait du cadre `.resize-overlay` (déjà constant) dès qu'on dézoome ; offset resserré à 1 px écran pour coller au registre Miro. Poignées portées de 8 → 9 px Ø avec `border-radius: var(--radius-full)`.
- Fichiers touchés : `app/web/src/styles.css` (4 blocs), `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` (recette selection-frame).
- Vérification exécutée : `npm run build` OK, `npm test` 417/417 verts.
- Correction post-livraison (signalement demandeur) : deux liserés parallèles sur une sélection simple — l'outline propre `.element.selected` ET le contour de `.resize-overlay` se superposaient. Fix : CanvasBoard pose la classe `resize-framed` sur les éléments couverts par la boîte à poignées ; CSS `.element.selected.resize-framed { outline: none }`. Un seul cadre visible, comme Miro ; les textes (jamais sous la boîte) gardent leur liseré.
- Revue quick (sous-agent session 69167c3e/05f7bd57, modèle Qwen4) : constats détaillés dans `plan-selection-style-miro.lens-quick.md`. Patches appliqués : doc de test manuel, date `updated:` DESIGN.md, commentaires CanvasBoard.tsx et .element.edit-ring remis en cohérence.

## Review Triage Log

- `app/docs/manual-tests.md:170` — **low → patch** : critère « encadré 2px » périmé vs nouvelle recette ; mis à jour vers le liseré fin + cercles (décision datée).
- `_bmad-output/backlog/story-multi-selection-canvas*.md` REQ-07 « 2px » — **low, rejected** : documents d'histoire `built`, remplacés par la décision datée du plan et la recette DESIGN.md à jour ; réécrire des specs historiques ferait plus de mal que de bien.
- `_bmad-output/backlog/story-redimensionnement-elements*.md` REQ-01 « carrées 8px » — **low, rejected** : même groupe racine (traçabilité documentaire historique), même verdict.
- `styles.css` .element.edit-ring vs commentaire « détaché comme le cadre de sélection » — **low → patch** : commentaire seul corrigé ; l'anneau collaboration garde 2 px volontairement (lisibilité E03/S2 hors périmètre gelé).
- `CanvasBoard.tsx:3655` commentaire « poignées carrées » — **low → patch** : wording « pastilles rondes ».
- DESIGN.md frontmatter `updated: 2026-12-08` — **low → patch** : porté à 2026-12-13.

## Plan Change Log

## Review Triage Log

## Verification

**Commands:**
- `cd app && npm run build` -- expected: typecheck + bundling sans erreur (aucun code TS touché, garde-fou)
- `cd app && npm test` -- expected: suites unitaires vertes