---
tracker_id: ""
type: epic
title: "Mises à jour admin"
parent: "initiative-roles-administration"
covers: ["CAP-2"]
okrs: []
invariants: ["INV-1", "INV-2", "INV-4"]
sources: []
companions:
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
after:
  - epic-roles-gouvernance-comptes
refined: true
risk: high
---

# Mises à jour admin

## Description

Quand cet épic est livré, l'administrateur voit une icône « mises à jour » en haut à droite de la barre ; au clic, le panneau affiche « Mise à jour disponible » et le bouton « Mettre à jour » lance `scripts/update.sh` en sous-processus (backup base rotation 5 → fetch tags → checkout tag → npm ci → build). La planification du redémarrage — immédiat avec compte à rebours de 30 s ou heure choisie — se fait dans l'écran paramètres des administrateurs, avec popup d'avertissement envoyée aux membres connectés avant l'arrêt via le notifier WS existant.

## Outcome

L'administrateur met l'application à jour depuis la barre sans toucher au terminal : détection par tags git (AD-3), installation atomique avec filet de sécurité (AD-4), redémarrage averti via systemd utilisateur sans root (AD-5, AD-6).

## OKRs

Néant — critères binaires « Done when » (projet personnel).

## Invariants

- **INV-1 — Enforcement serveur :** L'application shall refuser côté serveur toute action hors du rôle de l'utilisateur appelant.
- **INV-2 — Mises à jour réservées :** L'application shall n'exposer ni l'icône « mises à jour » ni son panneau qu'aux utilisateurs rôles administrateur.
- **INV-4 — Présence pour tous :** L'affichage shall montrer à chaque membre connecté la liste des membres présents sur son board, quel que soit leur rôle.

## Requirements

- **E02-REQ-01 — Détection de version:** WHEN l'administrateur interroge l'état de mise à jour, THEN le serveur shall comparer la version installée (`git describe --tags`) au dernier tag `vX.Y.Z` via `git ls-remote --tags origin`.
- **E02-REQ-02 — Icône admin-seule:** WHEN un non-administrateur se connecte, THEN l'interface shall ne jamais lui afficher l'icône « mises à jour », et l'API shall refuser ses appels avec erreur nommée.
- **E02-REQ-03 — Panneau disponible:** WHEN l'administrateur clique sur l'icône IF une mise à jour existe, THEN le panneau shall afficher « Mise à jour disponible » avec la version cible et un bouton « Mettre à jour ».
- **E02-REQ-04 — Panneau à jour:** WHEN l'administrateur ouvre le panneau IF aucune version plus récente n'existe, THEN il shall indiquer que la version installée est la dernière.
- **E02-REQ-05 — Installation atomique:** WHEN l'administrateur clique « Mettre à jour », THEN le serveur shall exécuter `scripts/update.sh` en sous-processus et afficher progression puis résultat.
- **E02-REQ-06 — Échec sans casse:** IF `update.sh` échoue, THEN le serveur shall continuer à servir l'ancienne version intacte et afficher une erreur nommée.
- **E02-REQ-07 — Redémarrage planifié:** WHEN l'administrateur planifie un redémarrage (immédiat ou heure choisie) après build réussi, THEN le serveur shall déclencher `systemctl --user restart mira.service`.
- **E02-REQ-08 — Avertissement des membres:** WHEN un redémarrage est imminent, THEN le notifier WS shall afficher une popup d'avertissement à chaque membre connecté avant l'arrêt.
- **E02-REQ-09 — Hors systemd:** IF aucune unité systemd utilisateur n'est disponible (dev), THEN le serveur shall indiquer un redémarrage manuel sans tenter `systemctl`.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Détecter, télécharger et installer : état de version serveur + icône/panneau admin dans la barre + lancement de update.sh avec filet d'échec | E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06 | INV-1, INV-2 | — |
| **S2** | Planifier le redémarrage averti : écran paramètres admins (immédiat 30 s / heure choisie) + popup WS aux membres + restart systemd ou manuel hors service | E02-REQ-07, E02-REQ-08, E02-REQ-09 | INV-1, INV-4 préservée | — |

## Done when

- L'administrateur voit l'icône dans la barre ; le clic affiche « Mise à jour disponible » et le bouton télécharge sur le poste serveur.
- Un non-admin ne voit aucune entrée de mise à jour ; un appel API direct est refusé par le serveur (`INV-1`, `INV-2`).
- Une installation qui échoue laisse l'ancienne version servie avec erreur nommée affichée.
- Le redémarrage planifié avertit les membres connectés par popup avant l'arrêt, en mode immédiat (30 s) ou à heure choisie (`INV-4` préservée).

## Boundaries

- Non-goal : staging multi-répertoires et fenêtre build→restart longue (assumée courte sans staging — AD-4).
- Non-goal : scale horizontal ou services metered ; seul egress assumé : fetch GitHub.
- Touch point: garde roleGate issue de epic-roles-gouvernance-comptes — consommation ; owner: cet épic pour les routes update.

## References

- parent — _bmad-output/initiative-roles-administration/initiative-roles-administration.md, section Capabilities (CAP-2)
- arch-spine — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-3..AD-6)

## Notes

- Decision: le panneau affiche aussi l'état « version installée est la dernière » quand aucune mise à jour n'existe — confirmé par l'utilisateur (2026-12-12, E02-REQ-04 conservée).