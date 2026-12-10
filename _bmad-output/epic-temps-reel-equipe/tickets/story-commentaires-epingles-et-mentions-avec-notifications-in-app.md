---
id: 3
type: story
title: "Commentaires épinglés et @mentions avec notifications in-app"
parent: epic-temps-reel-equipe
covers: [REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, REQ-19]
okrs: [OKR-2]
invariants: [INV-2]
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md]
after: [1]
refined: true
hitl: false
risk: medium
---

# Commentaires épinglés et @mentions avec notifications in-app

## Description

Une auteur épingle un commentaire à une position du board, mentionne des membres qui existent ; les mentionnés reçoivent une notification in-app à la cloche, l'épingle et ses réponses apparaissent en direct chez tous. Ce story dégrise le segment Commentaire réservé depuis E02 et referme un geste quotidien nommé au PRD (OKR-2).

## Requirements

- **REQ-13a — Épingle libre épinglée :** WHEN une auteur publie un commentaire, THEN l'outil shall le stocker à la position monde choisie avec un corps borné à `MAX_COMMENT_LENGTH = 2000` caractères.
- **REQ-13b — Refus de corps trop long :** IF un corps dépasse 2000 caractères, THEN le serveur shall refuser la création par erreur nommée comme les payloads textes E02.
- **REQ-14a — Réponse fil plat :** WHEN une auteur répond à la racine d'un commentaire via `parentId`, THEN l'outil shall stocker la réponse en héritant de la position monde de sa racine.
- **REQ-14b — Refus d'imbrication profonde :** IF un parentId cible déjà une réponse, THEN le serveur shall refuser comme fil plat d'un niveau uniquement (AD-4).
- **REQ-15 — Résolution des mentions :** WHEN un corps contient « @pseudo » correspondant à un membre existant, THEN le serveur shall créer une ligne de mention vers ce membre en ignorant la casse.
- **REQ-16 — Mentions inconnues listées :** IF un « @pseudo » ne correspond à aucun membre, THEN le serveur shall ne pas le stocker et le lister dans `ignoredMentions` de la réponse de création.
- **REQ-17a — Notification in-app :** WHEN une mention est créée, THEN le serveur shall créer une ligne notification pour chaque mentionné.
- **REQ-17b — Cloche non-lus :** WHEN un membre ouvre son board, THEN l'outil shall afficher à la cloche son compteur de notifications non-lues depuis `GET /api/notifications?unread=1`, marquables via `POST /api/notifications/read`.
- **REQ-18a — Resync création live :** WHEN une création de commentaire REST réussit, THEN le serveur shall diffuser le DTO complet (racine et fils) aux autres participants qui l'appliquent tel quel.
- **REQ-18b — Resync suppression live :** WHEN une suppression de commentaire REST réussit, THEN le serveur shall diffuser son id aux autres participants qui retirent l'épingle correspondante.
- **REQ-19a — Seam Graph désactivable :** IF la configuration Office 365 est absente, THEN le serveur shall désactiver l'envoi externe sans aucun échec — le canal in-app suffit (AD-5).
- **REQ-19b — Échec jamais bloquant ni muet :** IF un envoi externe échoue, THEN le serveur shall journaliser le refus nommé sans relance automatique et sans blocage de la requête déclenchante.
- **UI — Dégrisage levé :** WHEN cette story livre, THEN l'outil shall activer le segment Commentaire de la tool-rail et du menu ⋮ jusqu'alors grisés « bientôt » (emplacements réservés S4).

## Invariants & Boundaries

- Binding invariants: `INV-2` (Verrou protégé) — toute suppression d'un élément portant un verrou protégé reste refusée avec le pseudo du poseur
- Must not change : les routes et validations E01/E02 existantes ; édition d'un commentaire publié (hors périmètre v1, AD-4).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-13a] | POST commentaire avec corps ≤ 2000 et x,y monde | Épingle stockée à la position choisie ; visible live chez les autres participants (REQ-18a) | Test routes serveur + manuel deux navigateurs |
| [REQ-13b, REQ-14b] | Corps > 2000 caractères ; parentId pointant une réponse | Erreurs nommées ; aucune ligne stockée | Tests négatifs serveur |
| [REQ-15, REQ-16] | Corps avec « @marc » existant et « @inconnu » | Mention créée pour Marc (ignore case) ; `ignoredMentions: ["@inconnu"]` dans la réponse de création | Test routes serveur |
| [REQ-17a, REQ-17b] | Commentaire mentionnant Marc | Ligne notification créée ; cloche de Marc affiche 1 non-lu ; marquage lu via l'API | Test routes serveur + manuel |
| [REQ-18a, REQ-18b] | Création puis suppression d'un commentaire dans deux navigateurs | Épingle apparaît puis disparaît live chez l'autre participant sans rechargement | Manuel deux navigateurs |
| [REQ-19a] | Configuration Graph absente (cas par défaut) | Publication réussie ; aucun envoi externe tenté ni journalisé comme échec | Test serveur (seam désactivé) |
| [REQ-19b] | Envoi externe configuré qui échoue (stub d'échec) | Refus nommé journalisé ; la requête POST retourne normalement | Test serveur stub |
| [INV-2] | Suppression tentée d'un élément à verrou protégé (posée par un autre) | 403 avec pseudo du poseur, inchangé depuis E02 | Tests existants rejoués + manuel |

Verify: A épinglé « @marc » sur un board ouvert dans deux navigateurs : l'épingle apparaît en direct chez B ; la cloche de Marc compte 1 non-lu et se remet à lu ; une réponse hérite de la position racine ; « @inconnu » n'est pas stocké et listé dans `ignoredMentions` ; le segment Commentaire du rail est actif.

## References

- parent — _bmad-output/epic-temps-reel-equipe/epic-temps-reel-equipe.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#state-patterns (segment ⑦ Commentaire « réservé grisé tant qu'E03 n'est pas livré ») ; _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
- architecture — _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md (AD-4 épingles libres/fils plats ; AD-5 notifications in-app permanentes + seam Graph ; tables `comments`/`mentions`/`notifications` ; routes `/api/boards/:boardId/comments`, `/api/notifications`)

## Notes

- Assumption: borne 2000 caractères par commentaire calquée sur la famille MAX_TEXT_LENGTH E02 sans source PRD — à corriger si le demandeur veut plus long (open question arch n°2).