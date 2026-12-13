---
tracker_id: ""   # with remote (url): set at publish on a tracker; cut on the repo store
type: epic
title: "L'équipe récupère tout ce qu'une manipulation maladroite a effacé, sans jamais contourner un verrou protégé"
parent: ""   # parent initiative folder name; cut on a standalone epic
covers: []   # parent CAP-N, E01.., or legacy R<n> IDs this epic owns; cut on a standalone epic
okrs: ["OKR-1"]   # OKR-N IDs this epic moves
invariants: ["INV-2"]   # binding INV-N IDs from parent or local invariants
sources: ["_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md", "_bmad-output/epic-cadre/deferred-work.md"]   # every input SPEC derived from, paths from {project-root}; re-read on update; never the memlog
companions: []   # files downstream reads beside this epic (`prd-epic`, `DESIGN.md`, `EXPERIENCE.md`, `arch-epic`, `contract.yaml`)
after: ["epic-temps-reel-equipe"]   # sibling epic folders this whole epic waits on (PRD : « besoin d'une autre édition : E03 »); story order lives in tickets.toml
refined: true   # false while unrefined (thin from slicing or standalone intake); true or cut once Requirements settle
risk: medium   # [low|medium|high; best guess until sliced, then stories' highest]
---

# Historique restaurable (E04)

## Description

Le PRD fait de la restauration l'historique des versions du board, consultation et restauration d'une version antérieure. C'est le filet de sécurité qui autorise « tout le monde peut tout supprimer » : les membres posent leurs éléments par-dessus la grid du manager sans crainte, car toute perte est rattrapable. Source PRD E04 (CAP-5) et scénario UJ-C ; note demandeur PRD : « tout le monde peux supprimer, c'est pour ça qu'il y a l'historique et la restauration ». L'épopée porte aussi l'undo/redo personnel de la tool-rail (boutons inertes depuis S4, activés sur demande du 2026-12-11).

## Outcome

Après une suppression maladroite, un membre retrouve l'état d'avant en quelques clics — verrous protégés intacts (UJ-C) ; au quotidien, chacun annule/retable ses propres gestes (boutons + raccourcis). Contre-mètres PRD : restaurations dues à un problème d'outil décroissantes ; perte silencieuse de travail en édition simultanée = zéro toléré.

## OKRs

<!-- Lignes recopiées verbatim du PRD v1.5.0 — cette épopée déplace OKR-1. -->

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| (OKR-1) | Migration complète — Grids hebdo tenus dans l'outil vs Miro | 0 % / 100 % | 1 board (celui du manager) tient la semaine sans retour à Miro pendant 2 semaines | Tous les boards migrés ; plus aucun board de planning ouvert sur Miro pendant 1 mois | 3 mois d'usage continu, personne ne redemande Miro pour le planning | Observation directe (outil interne, même équipe) — TBD stories |

## Invariants

- **INV-2 — Verrou protégé :** IF a member tries to unlock or delete an element carrying the protected lock, THEN the tool shall refuse and show who set the lock. La restauration ne contourne jamais INV-2 : les verrous du manager restent intacts (UJ-C).

## Requirements

<!-- Décision 2026-12-11 « la même chose que Miro » ancrée dans la documentation officielle Miro ; undo/redo personnel = mots du demandeur. -->

Versions restaurables :
- **REQ-01 — Snapshot horaire :** WHEN board changes go uncaptured for at least one hour, THEN the tool shall save a new version of that board.
- **REQ-02 — Fin de session :** WHEN the last member disconnects from a changed board without a covering snapshot, THEN the tool shall save a version before freeing the board.
- **REQ-03 — Consultation :** WHEN a member opens the board history, THEN the tool shall list its versions of the past 90 days with date and time.
- **REQ-04 — Restauration façon Miro :** WHEN a member restores a chosen version, THEN the tool shall create it as a separate dated board and leave the original untouched (OKR-1).
- **REQ-05 — Rétention :** IF a stored version is older than 90 days, THEN the tool shall drop it from history without action required.

Undo/redo personnel :
- **REQ-06 — Annuler ses gestes :** WHEN a member triggers undo, THEN the tool shall revert that member's most recent board change of the current session and only their own changes.
- **REQ-07 — Rétablir :** WHEN a member triggers redo after at least one undone action this session, THEN the tool shall reapply exactly the reverted change.
- **REQ-08 — Raccourcis :** The board view shall honor Ctrl+Z for undo and both Ctrl+Y and Ctrl+Shift+Z for redo while it is focused.
- **REQ-09 — Portée de session :** WHEN a member reloads or reopens the board, THEN the tool shall clear their personal history until they make a new change.
- **REQ-10 — Boutons fidèles :** The tool-rail undo/redo buttons shall be enabled only while their action is available and disabled otherwise.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| TBD au slicing (une fois le découpe accepté) | — | REQ-01..REQ-10 | INV-2 | OKR-1 |

## Done when

- [ ] UJ-C rejouable : supprimer des éléments, ouvrir l'historique, choisir la version d'avant, restaurer — un board daté reprend l'état d'avant, l'original intact, verrous protégés respectés (INV-2).
- [ ] Un membre annule puis rétablit ses propres gestes via les deux boutons et Ctrl+Z / Ctrl+Y ; aucun geste d'un autre membre n'est jamais annulé par lui.
- [ ] Les captures horaires et de fin de session se produisent sans action manuelle ; rien au-delà de 90 jours ne traîne en base (REQ-01, REQ-02, REQ-05).
- [ ] Les boutons undo/redo du rail sont actifs seulement quand l'action existe (entrée deferred-work 2026-12-11 close).

## Boundaries

- Non-goal: journal d'activité par objet et restauration d'un seul élément supprimé (onglet « Activity » de Miro) — hors périmètre E04, à renégocier si demandé.
- Non-goal: import Smartsheet/Teams (E05) ; vote/timer (E06) ; édition temps réel (E03) — l'historique Consomme l'état vivant du board, il ne le change pas.
- Touch point: tool-rail (`app/web/src/components/ToolRail.tsx`) — carte Undo/Redo placeholder « bientôt » inerte depuis S4 ; propriétaire de l'activation : epic-historique-restaurable.

## References

- prd — `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md`, sections Capabilities Matrix (CAP-5), Epic map (E04 + note demandeur), Invariants (INV-2), Journeys (UJ-C), OKRs (OKR-1 + contre-mètres)
- deferred — `_bmad-output/epic-cadre/deferred-work.md`, entrée undo/redo 2026-12-11 (placeholders inertes depuis S4, orphelins de ticket jusqu'à cette épopée)
- miro-docs — https://help.miro.com/hc/en-us/articles/360021668819-Board-history-versions (snapshots horaires + fin de session, 90 jours, restauration = board séparé daté)
- miro-docs — https://help.miro.com/hc/en-us/articles/360017730793-Undo-Redo (undo personnel ~30 actions/session, vidé au rechargement ; Ctrl+Z / Ctrl+Shift+Z)

## Notes

- Decision 2026-12-11: versions « comme Miro » tel que documenté — snapshot horaire sur changements + fin de session collaborative, rétention 90 jours, restauration = board séparé daté sans toucher l'original (demandeur : « si je te dis de faire la même chose que Miro c'est bon ? »).
- Decision 2026-12-11: les boutons undo/redo doivent fonctionner avec Ctrl+Z et Ctrl+Y (mots du demandeur) ; le Ctrl+Shift+Z documenté chez Miro est honoré en plus — veto du demandeur possible sans renégociation.
- Decision 2026-12-11: historique d'undo strictement personnel (« chacun peut l'utiliser pour son propre historique »), parité Miro « only your actions », portée session ~30 actions.
- Decision 2026-12-11: découpe en deux stories indépendantes — S1 undo/redo client-only, S2 versions façon Miro côté serveur ; aucune porte `after` sur epic-temps-reel-equipe (ses trois stories sont en review et les événements de coupure existent déjà dans realtime.ts) — proposition du PO validée par le demandeur (« je suis tes recommendations »).
- Decision 2026-12-11: run UX dédié sauté (parité Miro documentée + spines existantes, S1/S2 citent la doc officielle en références) ; passage arch dans le raffinage de S2 plutôt qu'un run complet — recommandations PO suivies par le demandeur.
- Assumption: consultation et restauration des versions ouvertes à tout membre — aucun rôle hiérarchique dans l'outil, suppression ouverte assumée PRD ; le cloisonnement d'accès Miro n'a pas d'équivalent ici. À confirmer au slice si le demandeur veut restreindre.- Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review de ce conteneur passent à done sans revue supplémentaire.
