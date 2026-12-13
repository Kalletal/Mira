---
id: 1
type: story
title: "Le tableau vide se pose depuis la barre d'outils et s'édite cellule par cellule"
parent: epic-import-tableau-miro
covers: [REQ-01, REQ-02, REQ-03]
okrs: []
invariants: [INV-B1, INV-B2]
context:
  - app/server/db.ts
  - app/server/elements-routes.ts
  - app/web/src/api.ts
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/components/ToolRail.tsx
  - app/web/src/selection.ts
after: []
refined: true
hitl: false
risk: high
---

# Le tableau vide se pose depuis la barre d'outils et s'édite cellule par cellule

## Description

Premier type du modèle polymorphe ajouté de bout en bout : l'outil Tableau de la tool-rail arme une table vide que le membre pose, édite cellule par cellule et complète par des lignes. C'est la cible sur laquelle S2 viendra importer les CSV Miro ; c'est aussi le chemin risqué (migration DB + rendu canvas).

## Requirements

- **REQ-01 — Table vide depuis la barre :** WHEN a member arms the table tool and clicks on canvas, THEN Mira shall create an empty `table` element at that spot.
  (Table par défaut 5×5 selon l'Assumption du parent ; nouveau type `table` accepté par la CHECK de `app/server/db.ts`, l'allowlist serveur et `ElementType` client.)
- **REQ-02 — Édition des cellules :** WHEN a member edits a cell of a table, THEN Mira shall store the typed text in that cell and display it afterwards.
  (Édition en place dans la cellule ; contenu persistant côté serveur via le payload polymorphe existant.)
- **REQ-03 — Ajout de lignes :** WHEN a member adds rows to a table, THEN the table shall show those new empty rows next to the existing ones.
  (Ajout d'une ligne à la demande du membre ; position et geste exacts laissés au builder conformes aux patterns canvas existants.)

## Invariants & Boundaries

- Binding invariants: `INV-B1` (élément ordinaire : sélection, déplacement, redimensionnement, suppression) · `INV-B2` (persistance serveur + diffusion temps réel de tout changement de tableau)
- Must not change : le comportement des six types existants (`text`, `shape`, `image`, `sticky`, `emoji`, `frame`) ; la matrice de verrous nommés E02 ; l'entrée `export-csv` désactivée de `selection.ts`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Armer l'outil Tableau, cliquer le canvas | Une table vide apparaît à l'emplacement cliqué ; un `table` persisté est renvoyé par l'API (2xx) | Test automatisé serveur (création + validation type) + manuel canvas |
| [REQ-01/INV-B1] | Sélectionner, déplacer, redimensionner, supprimer la table posée | Chaque geste se comporte comme sur les autres types ; suppression retire l'élément | Manuel + test automatisé des routes PATCH/DELETE génériques |
| [REQ-02] | Éditer une cellule, recharger le board | Le texte saisi est affiché après rechargement (persisté) ; un autre membre voit la même valeur | Test automatisé PATCH payload + manuel deux sessions |
| [REQ-03] | Ajouter des lignes à la table | Les nouvelles lignes vides s'affichent et survivent au rechargement | Manuel + test automatisé |
| [INV-B2] | Poser/éditer une table en session temps réel | Le changement est diffusé aux autres membres connectés sans rechargement | Manuel deux navigateurs |

Verify: armer l'outil Tableau, poser une table vide, écrire dans deux cellules, ajouter une ligne, déplacer la table, recharger — tout est là ; un second navigateur connecté voit les mêmes modifications.

## References

- parent — _bmad-output/epic-import-tableau-miro/epic-import-tableau-miro.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns
- miro-docs — https://help.miro.com/hc/en-us/articles/360011986519 (tableau Miro, parité visuelle visée)

## Notes

- Assumption: taille de table vide par défaut 5×5 (proposition PO, veto possible) ; le builder suit les patterns `SHAPE_DEFAULTS` / poses existants.