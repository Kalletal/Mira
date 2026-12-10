---
id: 1
type: story
title: "Deux éditeurs collaborent en direct sur la même grid"
parent: epic-temps-reel-equipe
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09]
okrs: [OKR-1, OKR-2]
invariants: [INV-1a, INV-1b, INV-1c, INV-2]
context: [_bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md, _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md]
after: []
refined: true
hitl: false
risk: high
---

# Deux éditeurs collaborent en direct sur la même grid

## Description

Deux personnes travaillent simultanément dans le même board : édition réservée avec refus nommée du second éditeur, libération à la coupure, drag visible à chaque frame et vérité serveur après chaque commit. C'est le résultat vérifiable de l'épopée (UJ-A) et sa plus grande part de risque ; ce premier story porte aussi toute la fondation temps réel (connexion WS par room board).

## Requirements

- **REQ-01 — Connexion room board :** WHEN un membre ouvre un board, THEN le client shall se connecter à sa room temps réel sur le même port HTTP via son cookie de session existant.
- **REQ-02 — Refus non authentifié :** IF une upgrade WebSocket arrive sans session valide, THEN le serveur shall fermer la connexion avec le code nommé 4401 « Non authentifié. ».
- **REQ-03 — Réservation par lot (INV-1a) :** WHEN un membre débute un geste qui mute des éléments déverrouillés, THEN le client shall demander la réservation de ce lot avant toute mutation.
- **REQ-04 — Refus nommée (INV-1b) :** IF un élément du lot est déjà réservé à un autre membre, THEN le serveur shall refuser cet élément en nommant son détenteur par pseudo.
- **REQ-05 — Geste réduit ou annulé :** IF une réservation de geste est refusée, THEN le client demandeur shall afficher le toast nommé puis réduire le geste au sous-ensemble accordé, ou l'annuler s'il n'en reste aucun.
- **REQ-06 — Libération immédiate (INV-1c) :** WHEN la connexion d'un porteur tombe, THEN le serveur shall libérer immédiatement toutes ses réservations dans son registre en mémoire.
- **REQ-07a — Émission du porteur :** WHILE un éditeur déplace des éléments réservés, THEN le client expéditeur shall émettre chaque frame animée avec mouvement (delta depuis l'envoi précédent). *(détaille REQ-07)*
- **REQ-07b — Relai aux receveurs :** WHEN une frame de drag arrive dans sa room, THEN le serveur shall la relayer aux autres participants avec le pseudo du porteur. *(détaille REQ-07)*
- **REQ-08a — Prévisualisation sans persistance :** WHILE une prévisualisation de drag est peinte chez un receveur, THEN ce client shall ne pas toucher son état persisté local. *(détaille le « sans persisté » de REQ-07 et AD-3)*
- **REQ-09a — Broadcast serveur :** WHEN une mutation d'élément REST réussit, THEN le serveur shall diffuser son DTO final aux autres participants du board, expéditeur exclu. *(détaille REQ-09)*
- **REQ-09b — Application côté receveur :** WHEN un broadcast de mutation arrive, THEN le client receveur shall appliquer le DTO serveur tel quel comme état final. *(détaille REQ-09)*
- **REQ-08b — Expiration orpheline (3 s) :** IF aucune fin de drag n'arrive sous 3 secondes après la dernière frame d'un porteur, THEN le client receveur shall expirer sa prévisualisation.

Les lignes marquées *(détaille REQ-N)* détaillent au niveau story les clauses parent du même numéro ; `covers` reste sur les ids parents.

## Invariants & Boundaries

- Binding invariants: `INV-1a` (Réservation à l'édition), `INV-1b` (Refus du second éditeur), `INV-1c` (Libération à la coupure), `INV-2` (Verrou protégé)
- Must not change: le moteur canvas et `viewport.ts` gelés ; le commit E02/S6 (« premier refus → arrêt », rollback local) déjà testé ; les verrous persistants E02 restent une donnée board distincte du registre de réservations en mémoire.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Cookie de session valide, upgrade WS sur le board | Connexion établie dans la room du board | Test serveur (harnais `tests/helpers.ts`, port éphémère) |
| [REQ-02] | Upgrade sans cookie de session | Fermeture avec code 4401 nommé « Non authentifié. » | Test négatif serveur |
| [REQ-03, REQ-04] | A réserve l'élément E ; B tente d'éditer E | Accord pour A ; refus nommant le pseudo de A pour B | Tests serveur + manuel deux navigateurs |
| [REQ-05] | Lot partiellement réservé à un autre membre | Toast nommé affiché ; geste réduit au sous-ensemble accordé ou annulé | Manuel deux navigateurs |
| [REQ-06] | Connexion de A coupée pendant une réservation | Élément libéré immédiatement ; B peut le réserver ensuite | Test serveur + manuel |
| [REQ-07a, REQ-07b, REQ-08a] | Drag d'A avec mouvement frame par frame | Frames relayées avec pseudo du porteur ; prévisualisation peinte chez B sans mutation persistée | Manuel deux navigateurs |
| [REQ-08b] | A tombe pendant un drag ; pas de fin sous 3 s | Prévisualisation expirée chez B (pas de bloc fantôme figé) | Test module pur + manuel |
| [REQ-09a, REQ-09b] | Commit PATCH réussi après drag d'A | DTO serveur diffusé aux autres participants et appliqué tel quel ; rings retirés via libération | Tests routes serveur + manuel |

Verify: Deux navigateurs connectés sur un même board : un drag de A apparaît en direct chez B frame par frame puis se remplace par l'état commité ; B est refusé avec le nom du détenteur sur un élément réservé ; la coupure réseau de A libère ses réservations (INV-1c mesuré à la main).

## References

- parent — _bmad-output/epic-temps-reel-equipe/epic-temps-reel-equipe.md, section Requirements
- architecture — _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md (AD-1 transport WS/room/4401 ; AD-2 registre en mémoire jamais en base ; AD-3 REST vérité + `resource.changed` ; contrats motifs `edit.*`, `drag.*`)

## Notes

- Decision: 2026-12-10 — risque high : toute erreur ici = perte silencieuse de travail (contre-metriques PRD, zéro tolérance).
- Check additionnel au-delà des critères (exigé par le risque high) : validation en direct sur un vrai board de grid avant UJ-A complet, mitigation du risque porteur PRD « Qualité temps réel à ~20 éditeurs simultanés ».