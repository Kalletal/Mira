---
tracker_id: ""
id: 2
type: story
title: "Créateur et éditeur : droits par board"
parent: "epic-roles-gouvernance-comptes"
covers: ["E01-REQ-03", "E01-REQ-07", "E01-REQ-08"]
okrs: []
invariants: ["INV-1", "INV-3"]
context: ["app/server/app.ts", "app/server/realtime.ts", "_bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md"]
after: [1]
assignee: ""
refined: true
hitl: false
risk: medium
---

# Créateur et éditeur : droits par board

## Description

Les rôles de board sont dérivés, jamais stockés (AD-2) : créateur = propriétaire du board (`boards.user_id`), éditeur = membre connecté. Les routes de board existantes passent par la garde `roleGate` héritée de S1 ; le créateur gouverne son board sans pouvoir rien faire d'administratif.

## Requirements

- **E01-REQ-03 — Rang stocké ou dérivé:** L'application shall stocker le rang administrateur sur le compte et dériver créateur et éditeur, jamais les stocker (AD-2).
- **E01-REQ-07 — Droits bornés du créateur:** WHEN le créateur agit sur son board (renommage, préférences), THEN le serveur shall l'autoriser ; s'il agit hors de ses boards ou tenté une action d'administration, THEN il shall refuser.
- **E01-REQ-08 — Droits de l'éditeur:** WHEN un utilisateur connecté à un board edite ce board, THEN le serveur shall l'autoriser ; IF l'utilisateur n'est pas membre connecté du board, THEN le serveur shall refuser.

## Invariants & Boundaries

- Binding invariants: `INV-1` (enforcement serveur), `INV-3` (créateur borné à ses boards)
- Must not change: comportement temps réel existant des membres connectés (curseurs, emplacements réservés).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-07 | Créatrice renomme + change préférences de son board | Actions autorisées, effet immédiat | Automated test API |
| E01-REQ-07b | Créatrice tente une route d'administration (rangs) | Refus nommé `{ error: "…" }` | Negative test |
| E01-REQ-08 | Membre connecté édite un élément du board | Autorisé | Automated test API |
| E01-REQ-08b | Utilisateur sans session/pas membre édite en API directe | Refus nommé, état inchangé | Negative test |

Verify: carole (créatrice) renomme son board et règle son thème ; bob connecté édite ; un appel direct sans droit est refusé avec erreur nommée.

## References

- parent — _bmad-output/initiative-roles-administration/tickets/epic-roles-gouvernance-comptes/epic-roles-gouvernance-comptes.md, section Requirements
- architecture — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-2 rôles dérivés)