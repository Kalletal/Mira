---
tracker_id: ""
type: epic
title: "Avatars de présence"
parent: "initiative-roles-administration"
covers: ["CAP-3"]
okrs: []
invariants: ["INV-4"]
sources: []
companions:
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
after: []
refined: true
risk: low
---

# Avatars de présence

## Description

Quand cet épic est livré, la barre affiche une pastille colorée avec les initiales pour chaque membre connecté au board — comportement identique à Miro. Les avatars consomment le canal temps réel et la couleur existante `colorIndexFor(userId)` sans rien réattribuer (convention spine).

## Outcome

Chaque utilisateur voit d'un coup d'œil qui est présent sur son board, quel que soit son rôle, mis à jour en direct aux arrivées et départs.

## OKRs

Néant — critères binaires « Done when » (projet personnel).

## Invariants

- **INV-4 — Présence pour tous :** L'affichage shall montrer à chaque membre connecté la liste des membres présents sur son board, quel que soit leur rôle.

## Requirements

- **E03-REQ-01 — Affichage des pastilles:** WHEN un membre ouvre ou rejoint un board, THEN la barre shall afficher une pastille par membre présent, soi inclus : initiales sur couleur déterministe issue de `colorIndexFor`.
- **E03-REQ-02 — Synchronisation live:** WHEN des membres rejoignent ou quittent le board, THEN les pastilles shall apparaître et disparaître via le canal WS existant sans rechargement.
- **E03-REQ-03 — Départ net:** IF un membre perd sa connexion, THEN sa pastille shall être retirée de la barre de tous les autres membres.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Voir qui est connecté dans la barre : pastilles initiales+couleurs alimentées par le realtime existant, synchronisées aux arrivées/départs | E03-REQ-01, E03-REQ-02, E03-REQ-03 | INV-4 | — |

## Done when

- Deux membres connectés voient chacun l'avatar de l'autre : initiales sur pastille de couleur déterministe, visible quel que soit le rôle (`INV-4`).
- Un départ supprime la pastille chez les autres sans rechargement.
- Deux clients affichent la même couleur pour un même membre (déterminisme `colorIndexFor`).

## Boundaries

- Non-goal : curseurs et empreintes de édition — déjà livrés par epic-temps-reel-equipe, inchangés ici.
- Touch point: canal WS et `colorIndexFor` du realtime existant — consommation ; owner: epic-temps-reel-equipe (livré en revue).

## References

- parent — _bmad-output/initiative-roles-administration/initiative-roles-administration.md, section Capabilities (CAP-3)
- arch-spine — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (conventions : couleur unique `colorIndexFor`, pas de nouveau bus)

## Notes

- Decision: la pastille de soi-même est affichée dans la barre, comme celles des autres membres (2026-12-12).