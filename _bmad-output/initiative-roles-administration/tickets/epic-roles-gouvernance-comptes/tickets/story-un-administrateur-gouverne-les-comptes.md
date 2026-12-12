---
tracker_id: ""
id: 1
type: story
title: "Un administrateur gouverne les comptes"
parent: "epic-roles-gouvernance-comptes"
covers: ["E01-REQ-01", "E01-REQ-02", "E01-REQ-04", "E01-REQ-05", "E01-REQ-06"]
okrs: []
invariants: ["INV-1"]
context: ["app/server/app.ts", "app/server/db.ts", "_bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md"]
after: []
assignee: ""
refined: true
hitl: false
risk: high
---

# Un administrateur gouverne les comptes

## Description

Le modèle de rangs entre en service : premier compte = administrateur, garde `roleGate` unique sur toutes les routes mutationnelles, écran paramètres des administrateurs avec recherche par pseudo et promotion/rétrogradation. Toute la vérification d'accès de l'application transite désormais par cette seule porte (AD-1).

## Requirements

- **E01-REQ-01 — Premier admin:** WHEN le premier compte s'inscrit sur une installation vide, THEN l'application shall lui attribuer le rôle « administrateur ».
- **E01-REQ-02 — Garde unique:** WHEN une route mutationnelle est appelée, THEN le serveur shall la faire passer par la garde `roleGate` et refuser tout hors-rôle par erreur française nommée.
- **E01-REQ-04 — Recherche de comptes:** WHEN l'administrateur ouvre les paramètres de l'application, THEN la liste des comptes shall être filtrable par pseudo avec rang affiché.
- **E01-REQ-05 — Promotion/rétrogradation:** WHEN l'administrateur change le rang d'un utilisateur listé, THEN le serveur shall appliquer ce nouveau rang aux actions suivantes de cet utilisateur.
- **E01-REQ-06 — Refus hors-rôle sur la gouvernance:** IF un non-administrateur appelle une route de gouvernance des rangs, THEN le serveur shall refuser avec erreur nommée sans modifier l'état.

## Invariants & Boundaries

- Binding invariants: `INV-1` (enforcement serveur)
- Must not change: format d'erreur `{ error: "message nommé en français" }` existant ; convention « aucune synonymie » admin/créateur/éditeur.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | Inscription du premier compte sur base vide | Rôle « administrateur » stocké et retourné au profil | Automated test (comptes) |
| E01-REQ-04/05 | Admin filtre « carol », promeut → bob | Liste filtrée ; rang de bob = admin aux actions suivantes | Automated test API + test manuel UI |
| E01-REQ-06 | POST promotion avec session non-admin | 4xx + `{ error: "…" }` nommé, base inchangée | Negative test |
| E01-REQ-02 | Route mutationnelle existante sans droit | Refus par la garde unique, message nommé | Automated test (représentative) |

Verify: en navigateur, un admin promeut « carole » depuis les paramètres ; carole accède aussitôt à l'écran de gouvernance ; un non-admin appelant l'API directe reçoit une erreur française nommée.

## References

- parent — _bmad-output/initiative-roles-administration/tickets/epic-roles-gouvernance-comptes/epic-roles-gouvernance-comptes.md, section Requirements
- architecture — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-1 garde roleGate, AD-2 admin stocké)

## Notes

- Assumption: la détection « premier compte » s'appuie sur l'absence de tout compte en base au moment de l'inscription.