---
type: story
title: "On redimensionne formes et images par glisse de coin, Alt pour les proportions"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
after: []
refined: true
hitl: false
risk: medium
---

# On redimensionne formes et images par glisse de coin, Alt pour les proportions

## Description

Poignées aux coins de la sélection : le manager ajuste un bloc mal placé d'une glisse (Flux 1 d'EXPERIENCE.md). S'appuie sur la sélection multi-éléments ; même chemin pointeur que cette story.

## Requirements

- **REQ-01 — Poignées affichées :** WHEN une forme ou une image est sélectionnée, THEN le board shall afficher des poignées carrées aux coins selon DESIGN.md selection-frame.
- **REQ-02 — Redimensionnement en direct :** WHEN l'utilisateur glisse une poignée de coin, THEN l'élément shall changer de dimensions en direct en coordonnées monde sous le pointeur.
- **REQ-03 — Proportions verrouillées :** WHILE l'utilisateur glisse avec Alt maintenu, THEN le redimensionnement shall conserver les proportions d'origine de l'élément.
- **REQ-04 — Tailles conservées :** WHEN la glisse est relâchée, THEN le board shall persister les nouvelles dimensions par le chemin de sauvegarde existant (E02).
- **REQ-05 — Échec réseau :** IF la sauvegarde des nouvelles dimensions échoue, THEN le board shall revenir visuellement à l'état serveur et afficher le toast nommé (ELN-1).
- **REQ-06 — Texte hors redimensionnement :** WHEN un texte est sélectionné, THEN le board shall conserver sa largeur automatique sans afficher de poignées.

## Invariants & Boundaries

- Must not change : drag de déplacement d'élément, zoom molette gelé, coordonnées monde.
- Prérequis : la story multi-sélection (sélection porte les poignées) — même fichier `CanvasBoard.tsx`, à construire après elle.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-02] | Glisse d'un coin sur une forme sélectionnée | Dimensions suivent le pointeur en direct, coins opposés fixes | Test manuel + automatisé |
| [REQ-03] | Même glisse avec Alt maintenu | Proportions d'origine conservées | Test automatisé |
| [REQ-04, REQ-05] | Relâcher la glisse ; puis coupure réseau simulée | Dimensions persistées ; en échec : rollback visuel + toast nommé | Négatif test sur ELN-1 |
| [REQ-06] | Sélection d'un texte | Aucune poignée, largeur automatique conservée | Test manuel |

Verify: recopier une semaine réelle — ajuster deux blocs existants d'une glisse de coin chacun (avec et sans Alt), recharger la page : les tailles tiennent.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, section Interaction Primitives
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (selection-frame)

## Notes

- Decision: 2026-12-08 — le demandeur a acté le redimensionnement comme geste requis ; scope renégocié au ticketing (pied d'EXPERIENCE.md + .memlog).