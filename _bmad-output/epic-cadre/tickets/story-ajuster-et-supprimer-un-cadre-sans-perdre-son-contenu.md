---
id: 4
type: story
title: "Ajuster et supprimer un cadre sans perdre son contenu"
parent: epic-cadre
covers: [REQ-12, REQ-13, REQ-14]
okrs: [OKR-2]
invariants: [INV-C1, INV-C2]
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/elements-routes.ts, app/web/src/components/SelectionActionBar.tsx, app/docs/manual-tests.md]
after: [1]
refined: true
hitl: false
risk: low
---

# Ajuster et supprimer un cadre sans perdre son contenu

## Description

Le cadre devient réglable puis jetable sans risque : on le redimensionne par ses bordures comme les autres éléments, on lui applique un ratio depuis la barre d'actions, et le supprimer ne fait sauter que la délimitation — tout le contenu reste sur le board, intact au rechargement.

## Requirements

Critères EARS atomiques (un `shall` par ligne). Le redimensionnement étend l'ensemble cibles du geste groupé déjà livré ; la suppression libérante réutilise le DELETE et le nettoyage des pointeurs membres de la story 3 — jamais un mécanisme neuf.

- **Redimensionnement bordure (REQ-12, OKR-2) :** WHEN l'utilisateur glisse une bordure d'un cadre sélectionné déverrouillé, l'app shall redimensionner le cadre au rectangle du geste.
- **Contenu épargné au resize :** WHILE un cadre se redimensionne ou prend un ratio, l'app shall ne pas déplacer les membres ni modifier leurs pointeurs.
- **Verrou refusé nommé (INV-C2) :** IF le cadre est verrouillé, THEN l'app shall refuser ce geste d'un message nommant son poseur.
- **Ratio appliqué (REQ-13, OKR-2) :** WHEN l'utilisateur choisit un ratio dans la barre d'actions du cadre, l'app shall appliquer ce ratio à son rectangle.
- **Suppression libérante (REQ-14) :** WHEN l'utilisateur supprime le cadre sélectionné, l'app shall retirer la délimitation et laisser les membres en place.
- **Contenu intact au rechargement (INV-C1) :** IF le board se recharge après une suppression libérante, THEN l'app shall restaurer les éléments restants à leurs positions identiques.
- **Protégé laissé sur place (INV-C2) :** IF un cadre supprimé contenait des éléments protégés par autrui, THEN l'app shall les laisser immobiles sur le board.
- **Temps réel :** WHEN un second éditeur a le même board ouvert, il shall voir redimensionnement et suppression sans rechargement manuel.

Verify: sur un board réel — cadre posé contenant pense-bête + forme : glisser la bordure droite élargit le cadre pendant que le contenu ne bouge pas (rechargement ×2 identique) ; choisir 4:3 dans la barre d'actions donne au cadre un rectangle de ratio 4/3 avec contenu intact ; second onglet voit les deux gestes sans refresh ; Supprimer le cadre fait sauter la délimitation — les éléments restent en place, intacts après rechargement ; un membre protégé par autrui sous le cadre supprimé reste immobile sur le board.

## Invariants & Boundaries

- INV-C1 — le rectangle redimensionné et la suppression survivent au rechargement : persistance serveur comme tout élément (GET + DTO existants).
- INV-C2 / INV-2 — cadre verrouillé refusé nommément ; éléments protégés d'autrui jamais déplacés ni perdus ; toast E02 nommé, jamais muet.
- Hors périmètre de cette story : imbrication et titres des imbriqués (story 5) ; recalcul d'_membership par géométrie après resize — l'appartenance se décide à la pose (règle couverture entière REQ-09), pas au redimensionnement.
- Le nettoyage serveur du `frameId` des membres à la suppression d'un cadre est déjà livré et testé (story 3, BLK-SRV) : cette story le vérifie de bout en bout sans le redéfinir ; les garanties E02 existantes (refus nommés, rollback, réservation avant mutation) couvrent chaque geste sans réinvention.

## References

- parent — _bmad-output/epic-cadre/epic-cadre.md
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#interaction-primitives
- miro-doc — https://help.miro.com/hc/en-us/articles/360018261813-Frames (resize par bordures + ratio via menu contextuel ; delete libérant le contenu)

## Notes

- Decision: 2026-12-11 — l'entrée « ratio » du REQ-13 se place dans la barre d'actions de sélection sur cadre mono : v1 n'a pas de menu contexte propre (`onContextMenu` neutralisé, CanvasBoard), et le « Créer un cadre » de la story 3 a posé le précédent « menu contextuel Miro → chrome existant ». Approbation demandeur.
- Decision: 2026-12-11 — resize/ratio ne recalculent jamais l'appartenance des membres : seuls le rectangle du cadre change ; pas de détachement automatique en rétrécissant (membership décidé à la pose, règle couverture entière REQ-09). Approbation demandeur.
- Decision: 2026-12-11 — risque low acté : la story étend des mécanismes livrés et testés (resize groupé `planGroupResize`/`computeResizeFrame`, PATCH x/y/w/h, nettoyage DELETE story 3) ; seule nouveauté = une entrée de barre d'actions et l'adjonction du type frame aux cibles de resize.
- Les éléments texte restent hors cibles de resize comme livré (`planGroupResize`) ; la règle s'étend aux frames sans y toucher.