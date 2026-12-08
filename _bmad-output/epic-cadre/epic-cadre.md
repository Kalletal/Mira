---
type: epic
title: "Les cadres regroupent visuellement des éléments du canvas"
covers: []
okrs: []
invariants: []
sources:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
companions:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
after: []
refined: false
risk: low
---

# Les cadres regroupent visuellement des éléments du canvas

## Description

Le segment ⑤ de la tool-rail (EXPERIENCE.md Component Patterns) : un cadre délimité avec titre court qui regroupe visuellement des éléments — comme chez Miro, pour nommer un bloc de la grid. Porté en épopée autonome par le demandeur (relève du ticketing, 2026-12-08) ; hors carte d'épopées E01→E06 du PRD, renégociation assumée au même titre que multi-sélection/redimensionnement.

## Outcome

Un manager cadre visuellement les blocs figés de sa grid et leur donne un titre court — la lecture d'un coup d'œil remplace l'enfilade d'éléments épars ; cible OKR-2 (parité gestuelle Miro).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| — | À relier à un OKR au raffinage (voir Notes) | — | — | — | — | — | — |

## Invariants

- Aucun invariant propre arrêté ; les invariants produit INV-1a/b/c et INV-2 du PRD lient l'épopée dès le raffinage si cadre et verrous se croisent.

## Done when

- Un utilisateur peut tracer un cadre, lui donner un titre court, et y ranger visuellement des éléments existants (décision v1 : regroupement simple, non imbriqué — memlog 2026-12-08).
- Vérification intégrée : tracé → titrage → rangement survit au rechargement du board.

## Boundaries

- Non-goal v1 : cadres imbriqués les uns dans les autres (regroupement non imbriqué, décision memlog 2026-12-08).
- Touch point: tool-rail segment ⑤ Cadre — inventaire EXPERIENCE.md Component Patterns ; owner: cette épopée.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Information Architecture + Component Patterns (segment ⑤)
- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, section Epic map (absence du cadre dans E01→E06)

## Notes

- Decision: 2026-12-08 — le demandeur fait du cadre sa propre épopée (« porte-épopée »), conformément à la relève du pied d'EXPERIENCE.md ; v1 non imbriqué.
- Open question: profondeur d'implémentation (modèle de données : cadre comme élément parmi d'autres, ou calque dédié ?) — à fixer au raffinage avec le demandeur.
- Open question: rattachement OKR de l'épopée (OKR-2 plausible via parité gestuelle, non écrit nulle part) — à trancher au raffinage.