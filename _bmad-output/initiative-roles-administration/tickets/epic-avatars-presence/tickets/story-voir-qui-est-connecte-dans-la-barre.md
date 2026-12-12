---
tracker_id: ""
id: 1
type: story
title: "Voir qui est connecté dans la barre"
parent: "epic-avatars-presence"
covers: ["E03-REQ-01", "E03-REQ-02", "E03-REQ-03"]
okrs: []
invariants: ["INV-4"]
context: ["app/web/src/presence.ts", "app/server/realtime.ts", "_bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
---

# Voir qui est connecté dans la barre

## Description

La barre affiche une pastille par membre présent : initiales sur fond de couleur déterministe `colorIndexFor(userId)`, comme Miro. Les arrivées et départs mettent la barre à jour en direct via le canal WS existant — aucun second bus, aucune nouvelle attribution de couleur.

## Requirements

- **E03-REQ-01 — Affichage des pastilles:** WHEN un membre ouvre ou rejoint un board, THEN la barre shall afficher une pastille par membre présent, soi inclus : initiales sur couleur déterministe issue de `colorIndexFor`.
- **E03-REQ-02 — Synchronisation live:** WHEN des membres rejoignent ou quittent le board, THEN les pastilles shall apparaître et disparaître via le canal WS existant sans rechargement.
- **E03-REQ-03 — Départ net:** IF un membre perd sa connexion, THEN sa pastille shall être retirée de la barre de tous les autres membres.

## Invariants & Boundaries

- Binding invariants: `INV-4` (présence visible de tous les rôles)
- Must not change: curseurs et emplacements réservés du realtime existant ; format des messages WS typés.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01 | Deux navigateurs sur le même board | Chacun voit sa propre pastille et celle de l'autre : initiales + couleur `colorIndexFor` identique des deux côtés | Automated test (web) + spot manuel |
| E03-REQ-02 | Troisième onglet rejoint le board | Sa pastille apparaît chez les autres sans rechargement | Automated test |
| E03-REQ-03 | Fermeture brutale d'un onglet | Sa pastille disparaît chez les autres | Automated test (déconnexion socket) |

Verify: deux navigateurs connectés au même board voient chacun la pastille colorée de l'autre ; fermer un onglet fait disparaître sa pastille sans recharger.

## References

- parent — _bmad-output/initiative-roles-administration/tickets/epic-avatars-presence/epic-avatars-presence.md, section Requirements
- architecture — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (couleurs : source unique `colorIndexFor`, avatars consommateurs)

## Notes

- Decision: la pastille de soi-même est affichée dans la barre, comme celles des autres membres (2026-12-12).