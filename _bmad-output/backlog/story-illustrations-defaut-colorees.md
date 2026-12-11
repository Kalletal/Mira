---
type: story
title: "Les tuiles des récents affichent une illustration colorée à la place de la grille vide"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
refined: true
hitl: false
risk: low # frontend seul, aucune donnée touchée ; impact business si faux = cosmétique sur l'accueil
---

# Les tuiles des récents affichent une illustration colorée à la place de la grille vide

## Description

Les tuiles Miro-like des « éléments récents » affichent aujourd'hui un placeholder quadrillage sobre (livré par `story-tuiles-recents-miro`). Le demandeur veut, comme le tableau de bord Miro — dont les vignettes par défaut sont des illustrations colorées et non le contenu réel ([Miro design language](https://help.miro.com/hc/en-us/articles/25286391619986-Miro-s-new-design-language-overview)) : une composition **colorée dans l'esprit Miro** sur la surface d'aperçu, jamais le quadrillage vide du board. La vignette personnalisée (zone/upload) est la story sœur `story-vignettes-personnalisees-miro` ; ici on ne soigne que l'état par défaut.

## Requirements

- **REQ-01 — Illustration par défaut :** WHEN un board sans vignette personnalisée s'affiche en tuile THEN Mira shall montrer une composition colorée aux couleurs de marque, jamais le quadrillage vide.
- **REQ-02 — Stabilité :** WHEN le même board reparaît à une visite suivante THEN son illustration par défaut shall rester identique entre les rechargements.
- **REQ-03 — Squelette aligné :** WHILE les récents se chargent THEN le squelette tuiles shall garder le gabarit pleine carte sans re-layout au peuplement.

## Invariants & Boundaries

- Must not change : vue liste `{components.board-row}`, ouverture des boards (`#/board/{id}`), préférence d'affichage persistée — tout est repris de la story done `story-tuiles-recents-miro`.
- Non-goal : rendu du contenu réel du board (décision demandeur 2026-12-11 — aperçus automatiques écartés, parité Miro = vignette personnalisée manuelle).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Vue tuiles, boards sans vignette personnalisée | Composition colorée visible sur chaque aperçu ; plus aucun quadrillage vide seul | Test manuel + screenshots des deux thèmes (clair/sombre) |
| [REQ-02] | Rechargement complet ×2 de l'accueil | Même illustration par board à chaque affichage, stable entre sessions | Test manuel recharger + changer d'onglet |

Verify: ouvrir l'accueil en vue tuiles — chaque carte sans vignette personnalisée montre une composition colorée lisible sur les deux thèmes ; recharger deux fois : identique par tableau.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Colors (palette de marque) + Components template-card
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/imports/recents-tuiles-miro-reference.png (gabarit tuile déjà livré)
- url — https://help.miro.com/hc/en-us/articles/25286391619986-Miro-s-new-design-language-overview (vignettes par défaut = icônes illustrées colorées, jamais le contenu réel)
- story — _bmad-output/backlog/story-tuiles-recents-miro.md (gabarit tuiles, done)

## Notes

- Decision: 2026-12-11 — demandeur : « pour l'illustration sobre, fais quelque chose de coloré, dans le style de Miro. Ne laisse pas juste le quadrillage du board vide » ; parité complète avec le comportement Miro confirmée pour la vignette personnalisée (story sœur).
- Decision: 2026-12-11 — illustration **déterministe par board** (dérivée de l'identité du tableau) validée par le demandeur (« oui teste ça ») : garantit la REQ-02 sans stockage ; la vérification passe par le cas [REQ-02] de la table.
- Dépendance : `story-vignettes-personnalisees-miro` réinitialise vers l'illustration livrée ici.
