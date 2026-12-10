---
id: 2
type: story
title: "Qui édite où en direct : curseurs et emplacement réservé"
parent: epic-temps-reel-equipe
covers: [REQ-10, REQ-11, REQ-12]
okrs: [OKR-1]
invariants: []
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md]
after: [1]
refined: true
hitl: false
risk: low
---

# Qui édite où en direct : curseurs et emplacement réservé

## Description

Chaque membre voit les curseurs des autres bouger en direct sur le canvas, avec expiration à 5 s sans rafraîchissement ; un élément réservé affiche l'anneau d'édition et le nom de son éditeur. C'est la face « voir qui édite où » du PRD E03, posée sur la fondation WS de la story 1.

## Requirements

- **REQ-10a — Émission éphémère :** WHILE un membre déplace son pointeur sur un board ouvert, THEN le client shall émettre sa position monde au plus une fois par frame animée avec mouvement, en delta depuis l'envoi précédent.
- **REQ-10b — Agrégation serveur ~10 Hz :** WHEN des positions de curseurs arrivent dans sa room, THEN le serveur shall les fusionner et diffuser un seul message agrégé par fenêtre d'environ 100 ms, expéditeur exclu.
- **REQ-10c — Rendu multi-éditeurs :** WHEN un message agrégé arrive, THEN chaque client shall afficher le curseur et le pseudo des autres membres avec la couleur d'avatar prévue au DESIGN.md.
- **REQ-11 — Expiration 5 s :** IF la position d'un éditeur n'est pas rafraîchie depuis plus de 5 secondes, THEN le client shall retirer son curseur du rendu.
- **REQ-12a — Anneau sur emplacement réservé :** WHEN un élément est réservé à un autre membre par la story 1, THEN le client shall afficher l'anneau d'édition `colors.primary` et le nom de cet éditeur sur l'emplacement.
- **REQ-12b — Retrait du ring :** WHEN une réservation est libérée ou refusée, THEN le client shall retirer l'anneau d'édition de cet emplacement.

## Invariants & Boundaries

- Binding invariants: aucun direct (INV-1a/b sont portées par la story 1 ; ce story affiche leur état)
- Must not change : aucune persistance des positions de pointeur — jamais en base (AD-6) ; moteur canvas et `viewport.ts` gelés.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-10a, REQ-10b] | A bouge son pointeur ; B et C connectés dans la même room | Un seul message agrégé par fenêtre ~100 ms reçu par chacun, expéditeur exclu | Test module pur `web/src/presence.ts` (agrégation/delta) + manuel deux navigateurs |
| [REQ-10c] | Message agrégé reçu | Curseur et pseudo de l'autre éditeur affichés en direct sur le canvas | Manuel deux navigateurs |
| [REQ-11] | A ne bouge plus ; 5 s passent sans rafraîchissement | Le curseur de A disparaît du rendu chez B | Test module pur (règle d'expiration) + manuel |
| [REQ-12a, REQ-12b] | A démarre un geste d'édition réservé ; puis le libère | Anneau `colors.primary` + nom de A affiché pendant le geste ; retiré à la libération | Manuel deux navigateurs |

Verify: Deux navigateurs connectés : chacun voit le curseur de l'autre bouger en direct avec son pseudo ; le curseur disparaît après 5 s d'inactivité ; un élément réservé affiche l'anneau et le nom de son éditeur, retirés à la libération.

## References

- parent — _bmad-output/epic-temps-reel-equipe/epic-temps-reel-equipe.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#state-patterns (« Anneau {colors.primary} + curseur/nom de l'éditeur ») ; _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
- architecture — _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md (AD-6 présence agrégée côté serveur ; motifs `presence.cursor` / `presence.cursors` ; module pur `web/src/presence.ts`)

## Notes

- Demande demandeur 2026-12-10 (retour test réel S1) : UX de conflit « comme Miro » — la présence/curseurs doit rendre visible qui édite quoi AVANT le geste, pour que le refus nommé bloquant devienne rare ; si l'utilisateur veut aller plus loin (last-write-wins au lieu du refus), c'est une renégociation des INV-1a/b gelées à faire consciemment.
