---
id: 2
type: story
title: "Le filet de sécurité : versions façon Miro restaurables"
parent: epic-historique-restaurable
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05]
okrs: [OKR-1]
invariants: [INV-2]
context: [app/server/db.ts, app/server/elements-routes.ts, app/server/app.ts, app/server/realtime.ts, app/web/src/views/HomeView.tsx, app/web/src/api.ts]
after: []
refined: true
hitl: false
risk: high
---

# Le filet de sécurité : versions façon Miro restaurables

## Description

Chaque board est capturé automatiquement — capture horaire s'il y a eu des changements non couverts, plus une capture à la déconnexion du dernier membre — et conservé 90 jours. Un membre ouvre l'historique du board, choisit une version, et celle-ci revient dans un NOUVEAU board daté sans jamais toucher l'original : le filet de sécurité qui autorise « tout le monde peut tout supprimer » (note demandeur PRD). C'est la reprise de UJ-C.

## Requirements

Critères EARS atomiques couvrant REQ-01..REQ-05 du conteneur ; comportement ancré dans la doc officielle Miro Board history: versions.

- **Capture horaire (REQ-01) :** WHEN les changements d'un board restent non capturés depuis au moins une heure, le serveur shall enregistrer une version du board.
- **Fin de session (REQ-02) :** WHEN le dernier membre se déconnecte d'un board modifié sans capture couvrante, le serveur shall enregistrer une version avant de libérer le board — réutilisant les événements de connexion existants (`realtime.ts`), jamais un nouveau canal.
- **Pas de doublon :** IF aucun changement n'a eu lieu depuis la dernière version, THEN le serveur shall ne créer aucune capture (horaire comme fin de session).
- **Consultation (REQ-03) :** WHEN un membre ouvre l'historique d'un board, l'app shall lister ses versions des 90 derniers jours avec date et heure.
- **Restauration façon Miro (REQ-04) :** WHEN un membre choisit de restaurer une version, le serveur shall créer un nouveau board daté reprenant l'état capturé ; le board d'origine reste inchangé, ses éléments intacts (INV-2) (OKR-1).
- **Verrous respectés à la capture :** si un élément porte un verrou protégé au moment de la restauration, ce verrou et son poseur shall être repris tels quels dans le board restauré (INV-2).
- **Rétention (REQ-05) :** IF une version stockée dépasse 90 jours, THEN le serveur shall la supprimer de l'historique sans action manuelle.

Verify: UJ-C rejouable sur un board réel — poser des éléments, laisser passer une capture forcée ou la fin de session du dernier onglet, ouvrir l'historique (liste datée), restaurer une version antérieure : un nouveau board daté apparaît dans les tableaux avec l'état d'avant ; le board original est inchangé ; un verrou protégé posé après la version reste respecté et son poseur affiché.

## Invariants & Boundaries

- Binding invariants: `INV-2` (verrous protégés — la restauration ne contourne jamais un verrou ni son poseur).
- Must not change: le format des éléments canvas existants ; les contrats temps réel E03 ; aucune suppression automatique d'éléments live — seules des lignes d'historique > 90 jours sont purgées.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Changements non capturés + horloge à une heure (tick injecté) | Version enregistrée en base, contenu = état courant | Test serveur (horloge injectable) sur `app/server/tests` |
| [REQ-02] | Dernier WebSocket déconnecté, board modifié sans capture | Version créée avant libération | Test serveur realtime + e2e deux onglets |
| [REQ-03 / consultation] | GET historique du board | Liste des versions ≤ 90 jours avec date/heure | Test API |
| [REQ-04 + INV-2] | POST restauration d'une version | Nouveau board daté créé, état repris ; original intact ; verrous protégés et poseurs conservés | Test API + vérification DB |
| [REQ-05] | Version de plus de 90 jours + purge (horloge injectée) | Ligne supprimée du stockage d'historique | Test serveur |
| [Pas de doublon] | Tick horaire sans changement depuis la dernière version | Aucune nouvelle ligne d'historique | Test négatif |

Verify: scénario « Verify » rejoué à la main sur le serveur dev + `cd app && npm test` vert.

## References

- parent — `_bmad-output/epic-historique-restaurable/epic-historique-restaurable.md`, sections Requirements (REQ-01..REQ-05), Invariants & Boundaries
- miro-docs — https://help.miro.com/hc/en-us/articles/360021668819-Board-history-versions (« backed up every hour if a change has been made, as well as at the end of each collaborative session » ; « stored for 90 days » ; restauration = board séparé daté, original inchangé)
- prd — `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md`, section Journeys (UJ-C), note demandeur E04

## Notes

- Decision 2026-12-11: sketch de contrat retenu au raffinage (passage arch validé par le recommandation PO) — table `versions` (id, board_id, captured_at, payload JSON complet des éléments + métadonnées) ; purge opportuniste à la première écriture du jour plutôt que job dédié ; capture horaire par timer serveur unique vérifiant « changements non couverts » via un marqueur temps de dernière modification. À ajuster si Winston est consulté en chat frais avant build.
- Assumption: consultation et restauration ouvertes à tout membre (reprise de l'Assumption du conteneur) — aucun rôle hiérarchique dans l'outil ; le cloisonnement Miro owner/editor n'a pas d'équivalent ici. À confirmer par le demandeur si restriction voulue.