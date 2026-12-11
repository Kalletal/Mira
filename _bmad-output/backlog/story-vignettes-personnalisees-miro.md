---
type: story
title: "Le propriétaire personnalise la vignette d'un board : zone du tableau ou image uploadée, façon Miro"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md
refined: true
hitl: false
risk: medium # première écriture serveur (asset vignette par board) + upload ; si faux, perte de confiance sur les données des boards
---

# Le propriétaire personnalise la vignette d'un board : zone du tableau ou image uploadée, façon Miro

## Description

Parité avec le mécanisme réel de Miro vérifié par captures demandeur 2026-12-11 : la **puce icône** à côté du nom ouvre les choix de vignette — accessible depuis le menu carte ET depuis la barre d'un board ouvert ; le choix de zone se fait dans un **cadre carré 1:1** (déplaçable, redimensionnable au ratio constant) sous voile tamisé avec « ✓ Appliquer en tant que vignette » / « Annuler ». La vignette personnalisée remplace l'illustration par défaut (`story-illustrations-defaut-colorees`, done) et persiste côté serveur. Le **source emoji + recherche FR** est découpé dans la story sœur `story-vignette-emoji-recherche` (décision demandeur 2026-12-11). Contrat UX de foi : `_bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md` (+ maquette `mockups/vignette-flux.html`).

## Requirements

- **REQ-01 — Entrée carte :** WHEN le menu ⋮ d'une tuile des récents s'ouvre pour un board personnalisable THEN Mira shall proposer « Choisir une zone » et « Uploader une image ».
- **REQ-02 — Entrée barre du board :** WHEN la puce icône de la barre d'un board ouvert est cliquée par un membre personnalisant THEN Mira shall afficher les mêmes actions zone/upload.
- **REQ-03 — Sélection d'une zone carrée :** WHEN le cadre carré est confirmé dans le mode recadrage THEN Mira shall mémoriser cette zone comme vignette du board.
- **REQ-04 — Parité du mode recadrage :** WHILE le mode recadrage est ouvert, la surface shall montrer voile tamisé et cadre 1:1 glissable à équerres au ratio constant.
- **REQ-05 — Barre haute paritaire :** WHILE le mode recadrage est ouvert, Mira shall afficher la barre « ✓ Appliquer en tant que vignette » / « Annuler » selon le contrat UX.
- **REQ-06 — Upload d'image :** WHEN une image PNG/JPEG valide est envoyée THEN Mira shall l'afficher comme vignette dans les tuiles des récents.
- **REQ-07 — Refus explicite upload :** IF un format ou une taille refusés arrivent THEN le serveur shall refuser avec un message explicite nommant la raison.
- **REQ-08 — Vignette intacte au refus :** IF l'upload est refusé THEN la vignette existante shall rester inchangée.
- **REQ-09 — Persistance :** WHEN l'accueil est rouvert dans une session suivante THEN Mira shall afficher à nouveau la vignette personnalisée, zone comme image.
- **REQ-10 — Retour au défaut :** WHEN « Revenir à l'illustration par défaut » est choisi THEN Mira shall afficher de nouveau l'illustration colorée par défaut.
- **REQ-11 — Créateur côté serveur :** WHEN un board est créé THEN le serveur shall enregistrer son créateur (migration additive idempotente, précédent S8).
- **REQ-12 — Refus côté serveur :** IF une demande de vignette émane d'un membre non-créateur THEN le serveur shall la refuser avec un message explicite.
- **REQ-13 — Actions réservées au créateur :** WHEN un board n'est pas personnalisable par le membre THEN Mira shall omette les actions de vignette du menu ⋮ et de la puce barre.
- **REQ-14 — Exceptions tableaux existants :** WHILE un board n'a pas de créateur enregistré, Mira shall autoriser la personnalisation par tout membre connecté.

## Invariants & Boundaries

- Must not change : aucun aperçu automatique du contenu des boards — la vignette ne naît que d'une action explicite (décision demandeur 2026-12-11) ; hash-routes gelées (`#/`, `#/board/{id}`) ; couleurs d'encre des éléments inchangées ; gabarit tuile 16/9 de `story-tuiles-recents-miro` et illustration par défaut de `story-illustrations-defaut-colorees`.
- Non-goal v1 : vignettes ailleurs que les récents (Rechercher/NavDrawer), édition/recadrage ultérieur d'une vignette existante — à re-scoper si le demandeur les réclame.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-02, REQ-13] | Menu ⋮ tuile et puce barre : créateur, puis non-créateur | Actions présentes pour le premier, absentes des deux surfaces pour le second ; « Revenir à l'illustration par défaut » seulement si vignette active (REQ-10) | Test manuel + test automatisé serveur (omission/responsabilité) |
| [REQ-03, REQ-04, REQ-05] | Choisir une zone : cadre carré déplacé/redimensionné puis confirmé | La zone s'affiche en aperçu de la tuile **au format carré conservé** ; voile+cadre 1:1+barre conformes au contrat (`EXPERIENCE.md#flux-choix-zone`) et à la maquette écran 3 | Test manuel (comparaison capture Miro) + test automatisé serveur |
| [REQ-06, REQ-07, REQ-08] | Upload PNG/JPEG valide puis fichier refusé (format/taille hors plafond) | Valide : vignette affichée ; refusé : message explicite nommant la raison, vignette précédente intacte | Test automatisé serveur + test manuel |
| [REQ-09] | Rechargement complet ×2 et session suivante | La vignette (zone ou image) reparaît à l'identique, comme REQ-02 de `story-illustrations-defaut-colorees` pour l'illustration | Test automatisé serveur + test manuel |
| [REQ-11..REQ-14] | Nouveau board modifié par un non-créateur ; board legacy sans créateur modifié par un autre membre | Refus explicite sur le premier ; accepté sur le second (exception v1) ; actions absentes du chrome pour le premier | Test automatisé serveur + test manuel |

Verify: personnaliser deux boards (zone carrée sur l'un, upload sur l'autre), recharger l'accueil — les deux vignettes tiennent et la zone se recadre comme la capture Miro ; uploader un fichier hors plafond : message clair, rien ne casse ; réinitialiser l'un → illustration par défaut revenue.

## References

- ux — _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md (#points-dentree, #flux-choix-zone, #flux-upload, #etats-microcopy) — contrat de foi du flux
- ux — _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/mockups/vignette-flux.html — maquette interactive (écran 3 = parité recadrage)
- url — https://help.miro.com/hc/en-us/articles/360017571294-Home-page (menu carte : « change board thumbnails »)
- url — https://community.miro.com/ask-the-community-45/lost-thumbnails-and-where-to-change-them-29391 (« Select from board » restauré, oct. 2026)
- url — https://saltfish.ai/tutorials/miro/how-to-change-board-thumbnail-miro (flux drag de zone + upload documentés)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Components (pill-floating, popovers) et Colors
- story — _bmad-output/backlog/story-tuiles-recents-miro.md (gabarit tuiles où se pose la vignette, done)
- repo — app/README.md, Notes d'architecture (« Images posées » : stockage local + serving /assets — précédent réutilisable pour les vignettes uploadées)

## Notes

- Decision: 2026-12-11 — demandeur : « à l'identique de Miro dès la première version ; s'il y a des oublis, ils seront sujets à une v2 ». Preuves : captures du jour (puce icône carte + barre, sélecteur emoji/zone/upload, mode recadrage carré 1:1).
- Decision: 2026-12-11 — découpe acceptée (« Ok pour la a ») : socle ici (stockage multi-sources zone+image, créateur, entrées carte ET barre, parité recadrage carré), emoji + recherche FR dans `story-vignette-emoji-recherche` après.
- Decision: 2026-12-11 — le non-goal « pas de vignette depuis le board ouvert » est levé : l'entrée puce barre (REQ-02) fait partie du socle.
- Decision: 2026-12-11 — plafond upload PNG/JPEG **confirmé à 5 Mo** par le demandeur (« Oui plafond à 5mo ») ; REQ-07/REQ-08 restent génériques, la valeur s'applique au build (client + serveur).
- Decision: 2026-12-11 — la vignette zone **reste un carré** : aucun recadrage vers le 16/9 (« la zone est un carré pas du 16/9 ») ; dans les tuiles Mira, affichage en contain au ratio conservé.
- Dépendance : `story-vignette-emoji-recherche` s'appuie sur ce socle (mêmes entrées, même stockage) et réinitialise vers l'illustration livrée par `story-illustrations-defaut-colorees`.