---
id: 8
type: story
title: "La forme règle son trait et l'opacité de son remplissage depuis sa barre"
parent: epic-toolbar-contextuel-element
covers: [REQ-18, REQ-19]
okrs: [OKR-2]
invariants: [INV-T1, INV-T2]
context: [app/web/src/components/SelectionActionBar.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/elements-routes.ts]
after: [7]
refined: true
hitl: false
risk: low
---

# La forme règle son trait et l'opacité de son remplissage depuis sa barre

## Description

« Épaisseur et style du trait » et « Remplissage, couleur et opacité » des grises « bientôt » de la barre forme deviennent fonctionnels : le contour se règle (épaisseur, style) et le remplissage prend une opacité — champs payload additifs sur le pattern éprouvé `shape`/`color`, rendus et persistés après rechargement.

## Requirements

- **[REQ-18] — Épaisseur :** WHEN l'épaisseur du trait est réglée depuis la barre d'une forme, Mira shall appliquer au contour rendu et persister la valeur bornée.
- **[REQ-18] — Style :** IF un style de trait (plein / pointillés / autres offered) est choisi THEN Mira shall rendre le contour dans ce style et le persister pour les trois… pour l'élément forme sélectionné.
- **Bornes miroirs :** WHILE le sélecteur est ouvert, Mira shall n'exposer que des valeurs acceptées par le serveur ; toute valeur hors bornes émise par un PATCH manuel shall être bornée ou refusée nommément côté serveur.
- **[REQ-19] — Opacité du remplissage :** IF l'opacité du remplissage est réglée depuis la barre THEN Mira shall appliquer cet alpha AU REMPLISSAGE SEUL (jamais au trait ni à l'encre) et le persister.
- **Persistance croisée :** WHEN épaisseur, style ou opacité sont changés, Mira shall les conserver après rechargement du board pour toute forme.
- **Couleur existante préservée :** WHILE la décision « un seul `payload.color` par forme » (2026-12-13) tient, l'opacité shall s'y greffer sans introduire une seconde couleur stockée.
- **[REQ-18]/[REQ-19] verrous (INV-T2) :** WHILE la forme est verrouillée ou protégée par autrui, ces contrôles shall rester désactivés ; refus nommés E02 inchangés.

## Invariants & Boundaries

- Binding invariants : `INV-T1` (rendu canvas/viewport/gestes inchangés), `INV-T2` (matrice verrous E02).
- Must not change : sélecteur ▢ des 7 formes et pastilles couleur livrés en S4 ; le lettrage/taille de la barre forme (S6) ; le menu ⋮.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-18] | Régler épaisseur 4 + pointillés sur un rectangle | Contour rendu épais pointillé ; reload → tenu | Test e2e `pilule-contextuelle.spec.ts` |
| [REQ-19] | Opacité du fill à 50 % | Remplissage translucide rendu, trait et encre intacts ; reload → tenu | Test e2e + revue visuelle |
| Bornes | PATCH `strokeWidth` hors bornes via API | Valeur bornée ou erreur nommée côté serveur | Negative test serveur |
| INV-T2 | Forme verrouillée protégée autrui sélectionnée | Contrôles trait/opacité désactivés, aucun PATCH émis | Test e2e + unitaire planner |

Verify: sélectionner une forme, régler épaisseur pointillés puis opacité 50 % ; recharger — contour et fill translucide toujours là ; changer la couleur (S4) continue de marcher normalement.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md (section Requirements, REQ-18..REQ-19)
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-forme-2026-12-12.png (« Épaisseur et style du trait », « Remplissage, couleur et opacité » grisés aujourd'hui)
- code — app/web/src/selection.ts (`SHAPE_BAR_ENTRIES`, `planShapeBar`), app/server/elements-routes.ts (payload additif forme)

## Notes

- Assumption: le jeu d'épaisseurs et de styles exposé suit la capture Miro ; les constantes bornées miroirs client/serveur reprennent la doctrine S3 (`fontSize`).