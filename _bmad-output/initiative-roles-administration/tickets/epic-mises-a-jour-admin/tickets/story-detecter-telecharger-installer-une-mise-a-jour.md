---
tracker_id: ""
id: 1
type: story
title: "Détecter, télécharger et installer une mise à jour"
parent: "epic-mises-a-jour-admin"
covers: ["E02-REQ-01", "E02-REQ-02", "E02-REQ-03", "E02-REQ-04", "E02-REQ-05", "E02-REQ-06"]
okrs: []
invariants: ["INV-1", "INV-2"]
context: ["app/server/app.ts", "_bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md"]
after: ["epic-roles-gouvernance-comptes"]
assignee: ""
refined: true
hitl: true
risk: high
---

# Détecter, télécharger et installer une mise à jour

## Description

L'administrateur découvre qu'une version existe sans quitter le board : icône en haut à droite de la barre (admin-seule), panneau « Mise à jour disponible » avec version cible, bouton « Mettre à jour » qui exécute `scripts/update.sh` en sous-processus sur le poste serveur. L'échec est sans casse : l'ancienne version continue d'être servie.

## Requirements

- **E02-REQ-01 — Détection de version:** WHEN l'administrateur interroge l'état de mise à jour, THEN le serveur shall comparer la version installée (`git describe --tags`) au dernier tag `vX.Y.Z` via `git ls-remote --tags origin`.
- **E02-REQ-02 — Icône admin-seule:** WHEN un non-administrateur se connecte, THEN l'interface shall ne jamais lui afficher l'icône « mises à jour », et l'API shall refuser ses appels avec erreur nommée.
- **E02-REQ-03 — Panneau disponible:** WHEN l'administrateur clique sur l'icône IF une mise à jour existe, THEN le panneau shall afficher « Mise à jour disponible » avec la version cible et un bouton « Mettre à jour ».
- **E02-REQ-04 — Panneau à jour:** WHEN l'administrateur ouvre le panneau IF aucune version plus récente n'existe, THEN il shall indiquer que la version installée est la dernière.
- **E02-REQ-05 — Installation atomique:** WHEN l'administrateur clique « Mettre à jour », THEN le serveur shall exécuter `scripts/update.sh` en sous-processus et afficher progression puis résultat.
- **E02-REQ-06 — Échec sans casse:** IF `update.sh` échoue, THEN le serveur shall continuer à servir l'ancienne version intacte et afficher une erreur nommée.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`
- Must not change: `scripts/update.sh` préserve la base (backup horodaté, rotation 5) — AD-4 ; aucune nouvelle dépendance npm.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | Tag `vX.Y+1` créé côté distant, version installée ancienne | État renvoie disponible=true + versions comparées | Automated test (route, remote git factice) |
| E02-REQ-02 | Session non-admin : rendu barre + GET état update | Icône absente ; API refus nommé | Negative test UI + API |
| E02-REQ-03/04 | Panneau ouvert dans les deux cas de version | « Mise à jour disponible » + cible, sinon « dernière version » | Test manuel navigateur (POSTE SERVEUR) — hitl |
| E02-REQ-05/06 | Lancement réel puis échec simulé (build cassé factice) | Progression affichée ; sur échec, ancienne version servie + erreur nommée | Test manuel sur poste serveur avec tag local — hitl |

Verify: sur le poste serveur, créer un tag local plus récent, voir « Mise à jour disponible », lancer la mise à jour et constater progression puis résultat ; casser volontairement le build pour vérifier que l'ancienne version tourne encore.

## References

- parent — _bmad-output/initiative-roles-administration/tickets/epic-mises-a-jour-admin/epic-mises-a-jour-admin.md, section Requirements
- architecture — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-3 tags git, AD-4 update.sh atomique)

## Notes

- Assumption: panneau « version à jour » quand aucune mise à jour n'existe (E02-REQ-04) — comportement naturel non spécifié par l'utilisateur ; à valider.
- hitl: la vérification finale s'exécute sur le poste serveur réel (tags git, checkout, build) — une personne conduit ce test.