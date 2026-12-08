---
type: story
title: "Le premier lot de templates : tableau vierge et Grille hebdomadaire"
okrs: [OKR-1, OKR-2]
invariants: []
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/views/CanvasBoard.tsx
refined: true
hitl: false
risk: low
---

# Le premier lot de templates : tableau vierge et Grille hebdomadaire

## Description

« Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set : première carte « Créer un tableau vierge », puis des templates internes dont « Grille hebdomadaire » en tête. Les templates sont pré-assemblés en éléments simples sur le canvas — aucun format structuré (limite PRD assumée). Le lot exact est gelé par les spines : ces deux cartes seulement.

## Requirements

- **REQ-01 — Carrousel accueil :** WHEN l'accueil s'affiche, THEN la home shall montrer le carrousel « Commencer de zéro » avec la carte vierge en première position puis « Grille hebdomadaire », vignettes selon DESIGN.md template-card.
- **REQ-02 — Création depuis un template :** WHEN l'utilisateur choisit une carte de template, THEN l'outil shall créer un nouveau board pré-rempli des éléments du template (OKR-1).
- **REQ-03 — Tableau vierge inchangé :** WHEN la carte « Créer un tableau vierge » est choisie, THEN le board créé shall être entièrement vide.
- **REQ-04 — Grille hebdomadaire assemblée :** WHEN « Grille hebdomadaire » est choisie, THEN le board shall contenir des textes et formes pré-posés en grid de planification, colonnes Lundi→Vendredi selon PRD (OKR-2).
- **REQ-05 — Segment tool-rail ② :** WHEN l'utilisateur arme le segment Modèles de la tool-rail, THEN un popover léger shall présenter le même set que le carrousel accueil.

## Invariants & Boundaries

- Must not change : les éléments posés restent des éléments canvas simples (divs monde) — aucun objet natif structuré type Table/Timeline (hors-périmètre PRD).
- Must not change : la création « de partir du vide » existante du board vierge.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Ouverture de l'accueil sans board puis avec boards | Carrousel visible, carte vierge première, grille hebdo en tête | Test manuel + screenshot automatisé |
| [REQ-02, REQ-03, REQ-04] | Choix de chaque carte depuis l'accueil | Board créé : vide pour la carte vierge ; headers Lundi→Vendredi posés pour la grille | Test automatisé bout-en-bout |
| [REQ-05] | Ouverture du popover segment ② dans un board | Même set affiché, vignettes conformes template-card | Test manuel |

Verify: créer une semaine de depart depuis « Grille hebdomadaire » à l'accueil, puis retirer trois cases et compléter — la grid tient la semaine sans retour à Miro (OKR-1 Passable).

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Information Architecture + Component Patterns
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (template-card)
- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, sections Scope and non-goals + Epic map E01

## Notes

- Decision: 2026-12-08 — premier lot gelé : carte vierge + Grille hebdomadaire uniquement (décisions demandeur ; tout ajout ultérieur est renégociation).
- Open question: placement des éléments quand un template est posé depuis le segment ② d'un board ouvert (centre du viewport ? sous la souris ?) — à trancher au build avec le demandeur.