---
id: 2
type: story
title: "Les formes se tracent au drag et se posent d'un clic en fond blanc éditable"
parent: epic-parite-outils-creation
covers: [REQ-05, REQ-06, REQ-07, REQ-08]
okrs: [OKR-2]
invariants: [INV-1, INV-2]
context: [app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx, app/server/index.ts, app/server/elements-routes.ts]
after: []
refined: true
hitl: false
risk: medium # étend le modèle d'éléments (texte porté par la forme) et ajoute un geste de tracé — chemin gelé INV-1 à respecter
---

# Les formes se tracent au drag et se posent d'un clic en fond blanc éditable

## Description

Armer une forme la tracer à la taille du geste ou la poser d'un clic : taille par défaut Miro, fond blanc (jamais noir) et curseur texte déjà actif au centre ; le popover couvre rectangle, carré arrondi, cercle/ellipse, losange, étoile, triangle et bulle. Corrige le constat demandeur initial (« rectangle prédéfini sur fond noir »).

## Requirements

- **REQ-05 — Popover formes étendu :** WHEN l'entrée Formes du rail est ouverte, THEN Mira shall proposer rectangle, carré à coins arrondis, cercle/ellipse, losange, étoile, triangle et bulle de dialogue.
- **REQ-06 — Tracé au drag-to-size :** WHILE une forme est armée, WHEN le pointeur est glissé sur le fond après l'enfoncement, THEN Mira shall prévisualiser la forme à la taille du geste pendant le drag.
- **REQ-06 — (suite relâcher) :** WHEN le drag de tracé est relâché, THEN Mira shall poser la forme exactement à la taille tracée et revenir à Sélection.
- **REQ-06 — (seuil clic parasite) :** IF le geste ne dépasse pas le seuil anti-clic parasite existant, THEN Mira shall traiter le geste comme un clic seul au sens de REQ-07.
- **REQ-07 — Clic seul paritaire :** WHEN un clic simple pose une forme armée, THEN Mira shall la poser à la taille par défaut Miro avec fond blanc — jamais noir.
- **REQ-07 — (suite édition auto) :** WHEN une forme vient d'être posée, THEN Mira shall activer l'édition de texte automatiquement au centre de la forme.
- **REQ-08 — Redimensionnement libre des formes :** WHILE une forme sélectionnée est redimensionnée par ses coins, THEN Mira shall laisser tout ratio libre entre carré et rectangle (pense-bêtes exclus).

## Invariants & Boundaries

- INV-1 — Moteur canvas intact : la prévisualisation du tracé vit sur le calque monde existant ; marquee, zoom molette et gestures drag inchangés.
- INV-2 — Refus nommé : posage refusé par le serveur → toast nommé, forme non persistée (repli local twin du chemin de posage existant).
- Must not change : les bornes MIN/MAX serveur gelées par story-redimensionnement-elements s'appliquent au tracé comme aux poignées ; l'encre saisie reste la palette existante.
- Non-goal v1 : lignes connectées et « Plus de formes » étendu (candidats ultérieurs, EXPERIENCE.md ⑥) ; conversion pense-bête.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-05] | Ouvrir le popover Formes ; armer puis poser chacune des 7 formes | Les 7 entrées présentes, chacune avec son glystre distinct ; segment Formes actif tant qu'une forme quelconque est armée (règle S4 conservée) | Test manuel + cas purs du mapping `ShapeKind` étendu |
| [REQ-06] | Armer rectangle, clic-glissé d'environ 300×150 monde, relâcher ; recharger ×2 | Prévisualisation live pendant le drag ; forme posée à ± la taille tracée (coordonnées monde exactes) ; dimensions conservées au rechargement | Test manuel + automatisé serveur (w/h persistés) |
| [REQ-06 / REQ-07] | Clic sans glisser avec une forme armée | Pas de prévisualisation figée ni de marquee déclenché ; pose à la taille par défaut Miro, fond blanc, curseur texte déjà actif au centre ; frappe immédiate visible dans la forme | Test manuel navigateur + check automatisé du payload posé |
| [REQ-07 — apparence] | Poser les 7 formes d'un clic puis lire leur rendu | Fond blanc sur toutes les formes, aucun rendu noir par défaut (losange et bulle inclus) ; contraste texte conforme DESIGN.md | Test manuel + revue du diff de rendu |
| [REQ-08] | Sélectionner une forme posée, tirer un coin vers large puis vers haut ; Alt maintenu | Ratio libre sans contrainte carrée ; Alt conserve les proportions (comportement resize livré) ; tests resize existants verts | Régression `npm test` + test manuel |
| [INV-1/INV-2] | Suite complète `npm test` ; coupure réseau au relâcher d'un tracé | Tests ZOM/PAN/marquee/resize verts ; rollback visuel + toast nommé, aucune forme fantôme | Test automatisé + test manuel |

Verify: tracer une colonne rectangulaire au drag exactement comme la grid hebdo du PRD ; poser un clic simple → carré blanc éditable aussitôt ; les 7 formes se tracent et se redimensionnent librement ; recharger ×2 — tout tient.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-05..REQ-08)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#interaction-primitives « Formes — posage et apparence paritaires »)
- url — https://help.miro.com/hc/en-us/articles/360017730713 Shapes (inventaire Miro) ; captures demandeur `4/image.png` (popover réel observé)

## Notes

- Decision: 2026-12-11 — popover étendu v1 + fond blanc + édition texte auto au centre, décision demandeur (« iso du comportement de Miro »).
- Assumption: la forme porte désormais un court texte interne (charge additive côté serveur) pour alimenter l'édition centrale — extension du modèle d'éléments à déclarer au build.
- Le clic posant consomme désormais pendingTool via pendingToolAfterPlacement (selection.ts) — la nouvelle trajectoire drag-to-size doit conserver cette consommation (retour Sélection au relâcher du geste) et cohabiter avec handMode.
