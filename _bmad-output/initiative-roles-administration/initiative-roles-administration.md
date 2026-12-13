---
tracker_id: ""
type: initiative
title: "Rôles et administration : qui fait quoi, et mise à jour maîtrisée par les administrateurs"
parent: ""
covers: []
okrs: []
sources:
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
companions:
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
after: []
risk: high
---

# Rôles et administration : qui fait quoi, et mise à jour maîtrisée par les administrateurs

## Description

L'application passe d'une identité simple (comptes + propriétaire de board) à un système de rôles — administrateur, créateur, éditeur — qui fonde trois capacités : la gouvernance des comptes, les mises à jour réservées aux administrateurs (icône dans la barre, téléchargement sur le poste serveur, redémarrage planifiable), et les avatars de présence dans la barre pour tout le monde. Décisions portées par l'utilisateur en chat du 2026-12-12 ; socle technique existant : comptes, sessions, `colorIndex` déterministe par membre (epic-temps-reel-equipe).

## Outcome

Chaque utilisateur voit exactement ce que son rôle lui autorise : les administrateurs gouvernent les comptes et pilotent les mises à jour de l'application depuis la barre ; tout le monde voit qui est connecté.

## OKRs

Néant — projet à usage personnel ; la réussite se prouve par les vérifications « Done when » ci-dessous.

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Les rôles : administrateur, créateur (propriétaire du board), éditeur (membre connecté) ; promotion/rétrogradation par un admin via recherche dans les paramètres de l'application ; admin global, créateur/éditeur par board | epic-roles-gouvernance-comptes (E01) | — |
| CAP-2 | Mises à jour pour l'administrateur : icône en haut à droite de la barre visible des seuls admins ; au clic « Mise à jour disponible » + bouton « Mettre à jour » qui télécharge sur le poste serveur ; recompilation/redémarrage planifiables depuis l'écran paramètres des administrateurs, avec popup d'avertissement avant redémarrage | epic-mises-a-jour-admin (E02), après E01 pour la garde roleGate | — |
| CAP-3 | Avatars de présence : pastille colorée avec initiales par membre connecté dans la barre, visible par tous les rôles, comportement identique à Miro ; couleur déterministe adossée à l'identité existante (`colorIndex`) | epic-avatars-presence (E03) | — |

## Invariants

- **INV-1 — Enforcement serveur :** L'application shall refuser côté serveur toute action hors du rôle de l'utilisateur appelant.
- **INV-2 — Mises à jour réservées :** L'application shall n'exposer ni l'icône « mises à jour » ni son panneau qu'aux utilisateurs rôles administrateur.
- **INV-3 — Droits du créateur bornés :** Le créateur shall disposer de droits limités à ses propres boards ; il ne peut pas mettre à jour l'application ni changer le rang d'un utilisateur.
- **INV-4 — Présence pour tous :** L'affichage shall montrer à chaque membre connecté la liste des membres présents sur son board, quel que soit leur rôle.

## Done when

- Un administrateur voit l'icône « mises à jour » dans la barre ; le clic affiche « Mise à jour disponible » et le bouton « Mettre à jour » déclenche le téléchargement sur le poste serveur ; il planifie la recompilation/redémarrage depuis les paramètres des administrateurs et une popup avertit du redémarrage (`INV-2`).
- Un utilisateur non-admin ne voit aucune entrée de mise à jour, et un appel direct à l'API de mise à jour est refusé par le serveur (`INV-1`, `INV-2`).
- Dans les paramètres de l'application, un admin retrouve un champ de recherche listant les utilisateurs et peut promouvoir/rétrograder un utilisateur ; le rang changé est effectif.
- Le créateur d'un board renomme son board et règle ses préférences ; il ne voit ni n'exécute aucune action d'administration (`INV-3`).
- Deux membres connectés voient chacun l'avatar de l'autre : initiales sur pastille de couleur déterministe, visible par tous les rôles (`INV-4`).

## Boundaries

- Non-goal : mise à jour automatique sans interaction (l'administrateur déclenche le téléchargement ; la planification du redémarrage se fait dans l'écran paramètres des administrateurs, avec popup d'avertissement).
- Non-goal : granularité fine des droits du créateur et de l'éditeur (Parké — extension possible plus tard selon l'utilisateur).
- Non-goal : édition des rôles hors paramètres de l'application (pas d'édition manuelle de fichiers côté serveur pour changer un rang).
- Touch point: identité temps réel existante (`colorIndex`, sessions, comptes) — consommation ; owner: epic-temps-reel-equipe (livré en revue).

## References

- arch-spine — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md, décisions AD-1..AD-6 : garde roleGate unique, tags git = source de versions (AD-3), update.sh atomique (AD-4), systemd utilisateur (AD-5), redémarrage averti 30 s ou heure choisie (AD-6)
- companion — _bmad-output/epic-temps-reel-equipe/ : socle temps réel et identité `colorIndex` consommés par CAP-1 et CAP-3
- conversation chat 2026-12-12 : décisions produit portées par l'utilisateur (rôles, mise à jour admin-only, avatars tous rôles)

## Notes

- Decision: premier compte inscrit devient administrateur ; un admin promeut/rétrograde les autres via un champ de recherche dans les paramètres de l'application (2026-12-12).
- Decision: créateur = propriétaire du board, droits limités à ses boards (renommage, préférences) ; pas de mise à jour de l'app ni de changement de rang pour un non-admin (2026-12-12).
- Decision: éditeur = tout utilisateur connecté au board ; administrateur global, créateur/éditeur par board (2026-12-12).
- Assumption: les droits sont appliqués côté serveur, pas seulement masqués côté client ; la vérification par tests API en découle.
- Decision: la planification de la recompilation/redémarrage se fait dans l'écran paramètres des administrateurs, avec message popup avertissant du redémarrage avant exécution (2026-12-12).
- Decision: les tags git (`vX.Y.Z`) sont la source de vérité des versions disponibles ; le serveur compare sa version installée au dernier tag via `git ls-remote --tags origin` et télécharge par fetch + checkout sur le poste serveur — arbitrage Winston validé par l'utilisateur (2026-12-12).
- Decision: le serveur tourne en service systemd utilisateur (`systemctl --user`, Linger=yes déjà actif) ; le redémarrage planifié est auto-déclenché par le processus lui-même, sans sudo ni root — arbitrage Winston validé par l'utilisateur (2026-12-12).
- Decision: la mise à jour s'exécute via un script unique `scripts/update.sh` lancé en sous-processus par le serveur (fetch --tags → checkout tag → npm ci → build) ; l'ancien processus continue de tourner tant que le build n'a pas réussi, et la fenêtre courte build→restart est assumée sans mécanisme de répertoire staging — arbitrage Winston validé par l'utilisateur (2026-12-12).
- Parked: extension/modification des droits du créateur et autres rôles selon l'évolution du besoin (2026-12-12).- Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review de ce conteneur passent à done sans revue supplémentaire.
