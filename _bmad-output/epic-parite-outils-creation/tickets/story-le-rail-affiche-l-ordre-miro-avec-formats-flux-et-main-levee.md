---
id: 4
type: story
title: "Le rail affiche l'ordre Miro avec « Formats & Flux » et main levée réservés grisés"
parent: epic-parite-outils-creation
covers: [REQ-12]
okrs: [OKR-2]
invariants: [INV-1]
context: [app/web/src/components/ToolRail.tsx, app/web/src/styles.css]
after: [1]
refined: true
hitl: false
risk: low # pure présentation du rail ; aucun chemin de pose ni modèle de données touché
---

# Le rail affiche l'ordre Miro avec « Formats & Flux » et main levée réservés grisés

## Description

La tool-rail reprend l'inventaire et l'ordre de la doc officielle Toolbars ; les entrées non implantées apparaissent grisées inertes « bientôt », Modèles reste fonctionnel, undo/redo restent portés par E04.

## Requirements

- **REQ-12 — Inventaire conforme :** WHEN le board s'ouvre, THEN Mira shall afficher la tool-rail dans l'ordre de la doc officielle Miro Toolbars (Sélection ⇄ Hand · Formats & Flux · Modèles · Pense-bête · Texte · Formes et lignes · Dessin à main levée · Cadre · Émojis · Commentaire).
- **REQ-12 — Réservés inertes :** WHILE une entrée réservée « Formats & Flux » ou « Dessin à main levée » est affichée, IF elle est cliquée ou reçue au clavier, THEN Mira shall n'armer aucun outil et n'ouvrir aucun panneau.
- **REQ-12 — Microcopy unique :** WHEN une entrée réservée est survolée, THEN Mira shall afficher « Bientôt — … » comme infobulle et aria-label, sans identifiant d'épopée dans le chrome (règle revue quick S4).
- **REQ-12 — Modèles actif :** WHEN l'entrée Modèles est ouverte, THEN Mira shall présenter le popover de templates existant inchangé (vierge + Grille hebdomadaire), jamais grisé.
- **REQ-12 — Undo/redo intacts :** WHILE E04 n'est pas livré, THEN Mira shall maintenir undo/redo grisés « bientôt » au segment bas du rail.

## Invariants & Boundaries

- INV-1 — Moteur canvas intact : la restructuration du rail est purement présentation ; aucun geste ni posage modifié (rail en overlay absolu comme aujourd'hui).
- Must not change : pattern d'entrée réservée grisé « bientôt » déjà livré S4 (bouton inert + infobulle) réutilisé tel quel ; zéro emoji/glyphe décoratif dans le chrome.
- Non-goal v1 : aucune implantation de Formats & Flux ni de dessin main levée (décisions demandeur 2026-12-11) ; segment Cadre reste réservé tant que epic-cadre n'est pas rafiné.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-12] — ordre | Ouvrir un board et relever le rail de haut en bas | Ordre conforme à la matrice ci-dessus ; séparateurs par filet conservés ; zoom bottom-right non affecté | Test manuel navigateur + checklist ajoutée à `app/docs/manual-tests.md` (doctrine RAIL-*) |
| [REQ-12] — réservés | Cliquer « Formats & Flux » et « Dessin à main levée » ; Tab + Espace dessus | Aucun armement, aucun panneau ni popover ouvert ; état des outils inchangé ; infobulle/aria-label « Bientôt — … » exactement | Test manuel (clic + clavier) |
| [REQ-12] — Modèles | Ouvrir le popover Modèles | Set inchangé vs avant la story (« Créer un tableau vierge », « Grille hebdomadaire »), insert-in-place fonctionnel | Test manuel + régression des checks templates existants manuels |
| [REQ-12] — undo/redo | Regarder le segment bas du rail | Undo/redo visibles, grisés « bientôt (E04) », inertes | Test manuel |
| [INV-1] | Suite complète `npm test` ; gestures marquee/zoom après restructuration | Tests verts ; rail toujours en overlay sans re-layout canvas | Test automatisé |

Verify: relever le rail côte à côte avec la capture Miro fournie par le demandeur — ordre identique, deux boutons réservés inertes au clic ET au clavier, Modèles fonctionnel.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-12)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns « Tool-rail gauche » inventaire complet ①–⑨ + Undo/Redo)
- url — https://help.miro.com/hc/en-us/articles/360017730553-Toolbars (ordre officiel des outils épinglés) ; capture demandeur `image.png` (rail réel)

## Notes

- Decision: 2026-12-11 — « Formats & Flux » gardé d'office mais non implanté (bouton réservé) ; Modèles conservé fonctionnel — décisions demandeur.
- Note: la position de l'entrée Émojis suppose le retrait « Images libres de droits » (B6/REQ-16) ou son remplacement au même emplacement ; si B6 n'est pas fait, cette entrée reste temporarily celle existante tant que S5 n'est pas livrée.