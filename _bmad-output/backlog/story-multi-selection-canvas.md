---
type: story
title: "On peut sélectionner plusieurs éléments et les déplacer d'un seul geste"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
refined: true
hitl: false
risk: medium
---

# On peut sélectionner plusieurs éléments et les déplacer d'un seul geste

## Description

C'est LE geste « recopier une semaine réelle » de la parité Miro (OKR-2) : marquee sur le fond, `Maj+clic` pour ajuster la sélection, drag groupé. S'ajoute au canvas existant sans toucher au moteur gelé ; `CanvasBoard.tsx` porte aujourd'hui un seul élément sélectionné (`selectedId`).

## Requirements

- **REQ-01 — Marquee tracé :** WHEN l'utilisateur glisse depuis le fond avec l'outil Sélection armé, THEN le canvas shall tracer un rectangle de sélection en coordonnées monde.
- **REQ-02 — Marquee capture :** WHEN le marquee est relâché, THEN le board shall ajouter à la sélection tout élément traversé ou contenu dans le rectangle (OKR-2).
- **REQ-03 — Ajustement unitaire :** WHEN l'utilisateur fait `Maj+clic` sur un élément, THEN le board shall l'ajouter ou le retirer de la sélection sans altérer les autres.
- **REQ-04 — Drag groupé :** WHEN l'utilisateur glisse depuis un élément déjà sélectionné, THEN le board shall déplacer tous les éléments sélectionnés ensemble en coordonnées monde exactes.
- **REQ-05 — Tout sélectionner :** WHEN l'utilisateur appuie sur `Ctrl+A`, THEN le board shall sélectionner tous les éléments du board (OKR-2).
- **REQ-06 — Désélection :** WHEN l'utilisateur appuie sur Échap sans panneau à fermer, THEN le board shall vider la sélection.
- **REQ-07 — Visuel de sélection :** WHEN au moins un élément est sélectionné, THEN le board shall encadrer chaque élément en `2px {colors.primary}` selon DESIGN.md selection-frame.

## Invariants & Boundaries

- Must not change : zoom molette au pointeur 25–400 %, coordonnées monde, geste gelé PRD/E01.
- Must not change : sélection d'un élément verrouillé reste autorisée (matrice E02), refus de modification inchangés avec toast nommé.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-02] | Marquee tracé sur une demi-grille d'éléments | Tous les éléments traversés/contenus sélectionnés, cadre primary visible | Test manuel + test automatisé du geste pointeur |
| [REQ-03] | `Maj+clic` sur un élément sélectionné puis non sélectionné | L'element bascule seul, le reste intact | Test automatisé |
| [REQ-04] | Drag d'un élément de la sélection | Tous les éléments suivent, positions monde exactes à la grille | Test manuel sur grid réelle (OKR-2) |
| [REQ-05, REQ-06] | `Ctrl+A` puis Échap | Tout sélectionné, puis tout désélectionné | Test automatisé |

Verify: sur un board réel, tracer le marquee sur une demi-grille hebdo, retirer une case au `Maj+clic`, déplacer l'ensemble d'un seul drag — chaque bloc suit sans décalage. (OKR-2 Passable.)

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, section Interaction Primitives
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (selection-frame)
- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, section OKRs (OKR-2)

## Notes

- Decision: 2026-12-08 — le demandeur acté la multi-sélection comme geste requis ; renégociation de scope portés au ticketing (pied d'EXPERIENCE.md + .memlog).
- Decision: 2026-12-08 — capture du marquee retenue « traversé ou contenu » (recommandation Sofia validée par le demandeur).
- Decision: 2026-12-08 — drag groupé contenant un verrou : les éléments protégés restent en place, le reste avance (validé par le demandeur).