---
id: 3
type: story
title: "Le pense-bête façon Miro : menu de couleurs, carré posé, saisie centrale"
parent: epic-parite-outils-creation
covers: [REQ-09, REQ-10, REQ-11]
okrs: [OKR-2]
invariants: [INV-1, INV-2]
context: [app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx, app/server/index.ts, app/server/elements-routes.ts]
after: [2]
refined: true
hitl: false
risk: medium # nouveau type d'élément de bout en bout (modèle serveur + rendu + geste) — plus large qu'un correctif visuel
---

# Le pense-bête façon Miro : menu de couleurs, carré posé, saisie centrale

## Description

L'outil Pense-bête (rail ou N) ouvre le menu des couleurs figées ; le curseur montre un mini post-it et le clic pose un carré au fond choisi avec la saisie texte activée au centre ; le resize garde le carré. Applique en plus l'usage unique de l'épopée (REQ-01) sur les gestes de cet outil.

## Requirements

- **REQ-09 — Type « sticky note » persisté :** WHEN un pense-bête est posé, THEN Mira shall créer un élément de type pense-bête portant sa couleur de fond.
- **REQ-09 — (suite persistance) :** WHEN le board est rechargé après la pose d'un pense-bête, THEN le serveur shall restituer l'élément avec son type et sa couleur à l'identique (charge additive).
- **REQ-10 — Menu de couleurs figées :** WHEN l'outil Pense-bête est armé depuis le rail ou la touche N, THEN Mira shall ouvrir un menu de couleurs figées façon Miro sans aucune couleur personnalisée.
- **REQ-10 — (curseur d'aperçu) :** WHILE une couleur du menu est choisie et que le pointeur parcourt le canvas, THEN Mira shall afficher un mini post-it au fond choisi sous le curseur.
- **REQ-10 — Pose carrée éditable :** WHEN un clic pose avec l'outil Pense-bête armé, THEN Mira shall créer un carré au fond choisi et activer la saisie texte en son centre.
- **REQ-10 — (usage unique) :** WHEN le pense-bête est posé, THEN Mira shall revenir au mode Sélection après la pose.
- **REQ-11 — Carré verrouillé :** WHILE un pense-bête sélectionné est redimensionné par ses coins, THEN Mira shall conserver le ratio carré avec une échelle uniforme.

## Invariants & Boundaries

- INV-1 — Moteur canvas intact : rendu du post-it = élément monde existant ; marquee/zoom/drag inchangés.
- INV-2 — Refus nommé : pose refusée → toast nommé, aucun post-it fantôme (repli local twin).
- Must not change : poignées et gestes de resize livrés par story-redimensionnement-elements — le carré verrouillé s'y greffe comme cas uniforme documenté ; bornes MIN/MAX serveur respectées.
- Non-goal v1 : conversion carré → rectangle, pile « Bloc » (sticky stack), palette personnalisée ; limite de caractères Miro non requise en v1.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-10] — armement | Cliquer l'entrée Pense-bête du rail ; presser N hors zone de saisie et sans modificateur | Les deux chemins arment l'outil et ouvrent le menu couleurs à côté de la barre ; palette figée, aucune pipette ni couleur libre | Test manuel + cas purs de mapping clavier dans `selection.test.ts` |
| [REQ-10] — curseur + pose | Choisir une couleur puis survoler le fond et cliquer | Curseur affichant un mini post-it au fond choisi ; clic → carré posé, saisie texte active au centre (frappe immédiate), retour Sélection après pose | Test manuel navigateur (comparaison captures Miro `2/image.png`, `3/image.png`) |
| [REQ-09] — persistance | Poser deux post-its de deux couleurs avec texte, recharger ×2 puis session suivante | Types et couleurs restitués à l'identique ; textes saisis conservés sur les deux surfaces client | Test automatisé serveur (payload additive) + test manuel |
| [REQ-11] — carré verrouillé | Sélectionner un post-it, tirer chaque coin vers grand puis vers petit | Échelle uniforme : toujours un carré quel que soit le geste ; les autres éléments sélectionnés ne sont pas affectés | Test manuel + cas purs du plan de resize (uniforme sticky) |
| [INV-1/INV-2] | Suite complète `npm test` ; posage refusé côté serveur simulé | Tests verts (dont marquee/zoom) ; toast nommé et rollback, jamais d'échec muet | Test automatisé + test manuel |

Verify: N ouvre le menu, une couleur choisie → curseur post-it → clic : carré posé avec texte déjà saisissable au centre ; resize d'un coin reste carré ; recharger ×2 — tout tient.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-09..REQ-11)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#interaction-primitives « Pense-bête (Sticky notes) »)
- url — https://help.miro.com/hc/en-us/articles/360017572054-Sticky-Notes (menu couleurs, pose, carré) ; captures demandeur `2/image.png`, `3/image.png`

## Notes

- Decision: 2026-12-11 — pense-bête implémenté en v1 outils sur décision demandeur (« il faut le pense-bête »).
- Assumption: taille par défaut du carré alignée sur la valeur Miro observée (ordre de 200×200 monde) ; palette figée reprise des captures et de la doc officielle.
- L'armement N + posage pense-bête doit passer par armTool/pendingToolAfterPlacement pour le retour Sélection (déjà vérifié du ticket S1) ; cohabiter avec handMode et le pan Espace/clic droit existants.
