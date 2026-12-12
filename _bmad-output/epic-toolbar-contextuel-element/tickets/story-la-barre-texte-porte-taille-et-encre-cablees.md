---
id: 3
type: story
title: "La barre texte porte taille et encre câblées comme Miro"
parent: epic-toolbar-contextuel-element
covers: [REQ-08]
okrs: [OKR-2]
invariants: [INV-T1, INV-T3]
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/styles.css
after: [2]
refined: true
hitl: false
risk: low
---

# La barre texte porte taille et encre câblées comme Miro

## Description

Le texte sélectionné affiche sa variante conforme à `miro-barre-contextuelle-texte-2026-12-12.png` : les deux contrôles qui ont un engine côté Mira sont câblés — stepper de taille (`payload.fontSize`) et couleur d'encre (pastille unique ouvrant la palette) ; la rangée de swatches inline actuelle disparaît.

## Requirements

- **REQ-08 — Variante texte :** WHEN un texte est sélectionné, la pilule shall afficher les contrôles de `miro-barre-contextuelle-texte` dans l'ordre.
  (Contrôles : icône type · famille « Noto Sans » + stepper taille ‖ gras · alignements · listes · interligne ‖ lien ‖ couleur du texte · surligneur · opacité/remplissage ‖ commentaire · verrou · ⋮.)
- **REQ-04/08 — Stepper taille câblé :** WHEN l'utilisateur modifie la taille dans le stepper, Mira shall appliquer `payload.fontSize` et le rendre persistant côté serveur.
- **REQ-04/08 — Encre via pastille :** WHEN l'utilisateur ouvre la pastille couleur du texte, Mira shall présenter la palette actuelle (encre + six couleurs) et repeindre l'élément au choix ; aucune rangée de swatches inline ne subsiste dans la pilule.
- **REQ-05 — Sans engine grisés :** WHILE les contrôles sans engine sont affichés, Mira shall les désactiver avec « bientôt », inertes au clic (liste : parenthèse REQ-08).

## Invariants & Boundaries

- Binding invariants: `INV-T1` (moteur canvas/gestes intacts) · `INV-T3` (chrome sans fantôme, pas de croisement de gestes)
- Must not change : le mode édition texte E02 (double-clic → champ) et son contenu ; les raccourcis clavier.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-08] | Sélectionner un texte, puis une forme, puis un post-it | Chaque type affiche sa propre variante ; le squelette (queue + ⋮) reste identique | Test manuel + test automatisé du routage |
| [REQ-04/08] | Changer la taille au stepper ; recharger le board | La taille appliquée survit au rechargement via `payload.fontSize` | Test automatisé PATCH + manuel |
| [REQ-04/08] | Ouvrir la pastille couleur, choisir une couleur de palette | L'élément est repeint ; les swatches inline ont disparu du DOM de la pilule | Test automatisé rendu + manuel |
| [REQ-05 / INV-T1] | Cliquer un contrôle grisée ; wheel/pan pendant l'édition | Aucun effet sur les grisées ; gestes canvas inchangés autour de la pilule | Test automatisé handler inerte + sans régression gestes |

Verify: sélectionner un texte, changer taille et couleur depuis sa barre, recharger — puis éditer le texte en double-clic pour constater que l'édition E02 reste intacte.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md, section Requirements
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-texte-2026-12-12.png
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns, section Interaction Primitives

## Notes