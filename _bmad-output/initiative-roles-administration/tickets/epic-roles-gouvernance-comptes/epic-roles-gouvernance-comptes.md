---
tracker_id: ""
type: epic
title: "Rôles & gouvernance des comptes"
parent: "initiative-roles-administration"
covers: ["CAP-1"]
okrs: []
invariants: ["INV-1", "INV-3"]
sources: []
companions:
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
after: []
refined: true
risk: high
---

# Rôles & gouvernance des comptes

## Description

Quand cet épic est livré, chaque compte de l'application porte un rang — administrateur stocké sur le compte (AD-2), créateur dérivé du propriétaire du board, éditeur dérivé de la connexion — et toute route mutationnelle passe par une garde serveur unique `roleGate` (AD-1). L'administrateur promeut et rétrograde les utilisateurs via un champ de recherche dans les paramètres de l'application.

## Outcome

L'utilisateur administrateur gouverne les rangs depuis l'interface ; chaque utilisateur ne peut exécuter que ce que son rôle autorise, vérifié côté serveur sur chaque requête.

## OKRs

Néant — critères binaires « Done when » (projet personnel).

## Invariants

- **INV-1 — Enforcement serveur :** L'application shall refuser côté serveur toute action hors du rôle de l'utilisateur appelant.
- **INV-3 — Droits du créateur bornés :** Le créateur shall disposer de droits limités à ses propres boards ; il ne peut pas mettre à jour l'application ni changer le rang d'un utilisateur.

## Requirements

- **E01-REQ-01 — Premier admin:** WHEN le premier compte s'inscrit sur une installation vide, THEN l'application shall lui attribuer le rôle « administrateur ».
- **E01-REQ-02 — Garde unique:** WHEN une route mutationnelle est appelée, THEN le serveur shall la faire passer par la garde `roleGate` et refuser tout hors-rôle par erreur française nommée.
- **E01-REQ-03 — Rang stocké ou dérivé:** L'application shall stocker le rang administrateur sur le compte et dériver créateur et éditeur, jamais les stocker (AD-2).
- **E01-REQ-04 — Recherche de comptes:** WHEN l'administrateur ouvre les paramètres de l'application, THEN la liste des comptes shall être filtrable par pseudo avec rang affiché.
- **E01-REQ-05 — Promotion/rétrogradation:** WHEN l'administrateur change le rang d'un utilisateur listé, THEN le serveur shall appliquer ce nouveau rang aux actions suivantes de cet utilisateur.
- **E01-REQ-06 — Refus hors-rôle sur la gouvernance:** IF un non-administrateur appelle une route de gouvernance des rangs, THEN le serveur shall refuser avec erreur nommée sans modifier l'état.
- **E01-REQ-07 — Droits bornés du créateur:** WHEN le créateur agit sur son board (renommage, préférences), THEN le serveur shall l'autoriser ; s'il agit hors de ses boards ou tenté une action d'administration, THEN il shall refuser.
- **E01-REQ-08 — Droits de l'éditeur:** WHEN un utilisateur connecté à un board edite ce board, THEN le serveur shall l'autoriser ; IF l'utilisateur n'est pas membre connecté du board, THEN le serveur shall refuser.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Un administrateur gouverne les comptes : modèle de rangs + garde roleGate + écran paramètres avec recherche et promotion/rétrogradation | E01-REQ-01, E01-REQ-02, E01-REQ-04, E01-REQ-05, E01-REQ-06 | INV-1 | — |
| **S2** | Créateur et éditeur : droits dérivés par board appliqués sur les routes existantes via la garde unique | E01-REQ-03, E01-REQ-07, E01-REQ-08 | INV-1, INV-3 | — |

## Done when

- Un administrateur retrouve dans les paramètres de l'application un champ de recherche listant les comptes ; promouvoir/rétrograder un utilisateur rend le nouveau rang effectif.
- Le premier compte inscrit est administrateur sans manipulation manuelle.
- Tout appel hors-rôle (API directe comprise) est refusé par erreur française nommée, état inchangé (`INV-1`).
- Le créateur renomme son board et règle ses préférences ; toute action d'administration ou hors de ses boards est refusée (`INV-3`).

## Boundaries

- Non-goal : granularité fine des droits au-delà admin/créateur/éditeur (Parké côté initiative).
- Touch point: sessions et comptes existants — extension du schéma `users` ; owner: cet épic.
- Touch point: garde roleGate consommée par epic-mises-a-jour-admin ; owner: cet épic.

## References

- parent — _bmad-output/initiative-roles-administration/initiative-roles-administration.md, section Capabilities (CAP-1)
- arch-spine — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-1, AD-2)

## Notes

- Decision: découpage E01/E02/E03 repris verbatim de la table « Capacités → epics » de l'arch-spine ; ordre de build E01 → E02, E03 indépendant (2026-12-12).