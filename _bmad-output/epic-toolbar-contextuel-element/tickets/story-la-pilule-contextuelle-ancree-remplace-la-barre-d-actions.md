---
id: 1
type: story
title: "La pilule contextuelle ancrée remplace la barre d'actions et porte le menu ⋮ identique"
parent: epic-toolbar-contextuel-element
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-07]
okrs: [OKR-2]
invariants: [INV-T1, INV-T2, INV-T3]
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - app/web/src/clipboard.ts
after: []
refined: true
hitl: false
risk: medium
---

# La pilule contextuelle ancrée remplace la barre d'actions et porte le menu ⋮ identique

## Description

Premier maillon de l'épopée : la pilule Miro remplace la barre plate `.element-actionbar` pour toute mono-sélection, avec son menu ⋮ terminal repris à l'identique de la capture demandeur. C'est le chemin le plus risqué — il prouve l'intégration (ancrage existant conservé), câble les actions qui existent et pose le squelette grisée-« bientôt » réutilisé par S2–S5.

## Requirements

- **REQ-01 — Remplacement :** WHEN un élément est sélectionné en mono-sélection, Mira shall remplacer la barre `.element-actionbar` par la pilule ancrée près de l'élément.
- **REQ-02 — Menu identique :** WHEN le ⋮ terminal est ouvert sur une mono-sélection, Mira shall lister les 16 entrées de `miro-menu-plus-element`, ordre et séparateurs conformes.
  (Inventaire verbatim : Copier · Copier le lien · Copier en tant qu'image (PNG) · Dupliquer · Supprimer ‖ Ajouter un commentaire · Copier le style · Coller le style · Effacer le contenu ‖ Organiser ▸ · Lier · Verrouiller · Créer un cadre · Enregistrer comme modèle · Exporter au format .csv (Excel) · Info.)
- **REQ-02 — Sous-menu Organiser :** WHILE le sous-menu Organiser est ouvert, Mira shall afficher Avancer · Mettre au premier plan · Reculer · Mettre à l'arrière-plan · Déplacer vers le calque.
  (Sous-menu : même ordre que la capture.)
- **REQ-03 — Raccourcis affichés :** WHILE le menu ⋮ est ouvert, chaque entrée portant un raccourci dans la capture shall l'afficher (Ctrl + C, Ctrl + D, Delete…).
- **REQ-04 — Actions câblées :** WHEN une entrée dispose d'une fonctionnalité Mira existante, Mira shall exécuter l'action ; Copier/Dupliquer/Supprimer réutilisent les actions presse-papiers et sélection courantes.
- **REQ-05 — Grisées « bientôt » :** IF une entrée n'a pas de fonctionnalité derrière elle, THEN Mira shall la désactiver avec « bientôt », sans effet au clic.
  (Liste exhaustive A1 : Boundaries de l'épopée.)
- **REQ-07 — Verrous préservés :** WHILE l'élément est verrouillé, la pilule shall refléter son état avec lever/retrait nommés comme E02.
- **INV-T3 — Pas de fantôme :** WHEN la sélection est pannée hors cadre visible, la pilule et le menu shall rester cachés (comportement S6 conservé).

## Invariants & Boundaries

- Binding invariants: `INV-T1` (moteur canvas/viewport/gestes intacts) · `INV-T2` (verrous E02 nommés) · `INV-T3` (chrome sans fantôme, gestes jamais traversés)
- Must not change : l'ancrage live sous zoom/pan et le repli pastille « ⋯ » existants ; la multi-sélection (variante groupée traitée en S5) ; l'édition texte E02 et son mode champ.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Sélectionner un post-it, puis un texte, puis une forme, puis un cadre | La pilule ancrée s'affiche pour chaque type ; plus aucun élément `.element-actionbar` dans le DOM ni le CSS | Test manuel + test automatisé du rendu de la barre |
| [REQ-02/03] | Ouvrir le ⋮ sur une mono-sélection | 16 entrées, ordre et séparateurs conformes à la capture ; raccourcis affichés ; sous-menu Organiser conforme | Comparaison capture ↔ UI (revue visuelle) |
| [REQ-04] | Choisir Copier puis Ctrl+V ; Dupliquer ; Supprimer ; Créer un cadre depuis le ⋮ | Les actions agissent comme avant (éléments copiés/dupliqués/supprimés, cadre posé englobant la sélection) | Test automatisé + manuel |
| [REQ-05] | Cliquer une entrée grisée (ex. Exporter au format .csv) | Aucun effet ; état désactivé visible avec « bientôt » ; le menu peut rester ouvert ou se fermer sans action | Test automatisé du handler inerte |
| [REQ-07 / INV-T2] | Poser un verrou protégé depuis la barre, le tenter en autrui | Refus nommé affiché (toast E02) ; lever/retrait fonctionnels depuis la pilule et le ⋮ | Test automatisé (matrice E02 reprise) + manuel |
| [INV-T3] | Panner la sélection hors du cadre visible | La pilule disparaît ; wheel/pan/drag canvas inchangés partout | Test manuel zoom/pan existant sans régression |

Verify: ouvrir un board peuplé, sélectionner chaque type d'élément, dérouler le ⋮ face à `miro-menu-plus-element-2026-12-12.png`, exécuter Copier/Dupliquer/Supprimer/Créer un cadre et les verrous — rien de l'existant ne casse.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md, section Requirements
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-menu-plus-element-2026-12-12.png
- capture-etat-actuel — _bmad-output/epic-toolbar-contextuel-element/mira-barre-actuelle-postit-2026-12-12.png
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns, section Interaction Primitives

## Notes

- Decision: 2026-12-12 — risque medium retenu : la story remplace le chrome de sélection partagé par trois épopées livrées (E02/S6, epic-cadre) ; vérification au-delà des critères : rejouer la matrice verrous E02 complète et le geste pan/zoom existant.