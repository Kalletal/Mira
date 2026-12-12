---
id: 2
type: story
title: "La barre post-it affiche ses contrôles à la Miro"
parent: epic-toolbar-contextuel-element
covers: [REQ-06]
okrs: [OKR-2]
invariants: [INV-T2]
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/styles.css
after: [1]
refined: true
hitl: false
risk: medium
---

# La barre post-it affiche ses contrôles à la Miro

## Description

Le premier type porteur : le pense-bête sélectionné obtient sa variante de pilule conforme à `miro-barre-contextuelle-post-it-2026-12-12.png`. Le routage par type est posé ici — architecture réutilisée par S3 (texte) et S4 (forme).

## Requirements

- **REQ-06 — Variante post-it :** WHEN un pense-bête est sélectionné, la pilule shall afficher les contrôles de `miro-barre-contextuelle-post-it` dans l'ordre.
  (Contrôles : Convertir en · police « Auto » + stepper taille · gras/italique/souligné · alignement · puces · lien · interligne ‖ pastille couleur ‖ commentaire · verrou · ⋮.)
- **REQ-06 — Routage par type :** WHILE un autre type est sélectionné, la pilule shall afficher les contrôles de ce type ; le squelette S1 (queue + ⋮) reste partagé et inchangé.
- **REQ-04/06 — Couleur câblée :** WHEN l'utilisateur choisit une couleur dans la pastille du post-it, Mira shall repeindre le pense-bête via `payload.color` persistant côté serveur.
- **REQ-05 — Contrôles sans engine grisés :** WHILE la variante post-it est affichée, les contrôles de texte riche (police/stepper/B·I·S/alignement/puces/lien/interligne) et Convertir en shall être désactivés avec « bientôt », inertes au clic.
- **INV-T2 — Verrous respectés :** WHILE le post-it est verrouillé, les contrôles de modification shall rester désactivés ; verrouiller/déverrouiller depuis la queue reste nommé comme E02.

## Invariants & Boundaries

- Binding invariants: `INV-T1` (héritée : gestes intacts) · `INV-T2` (matrice verrous E02 inchangée)
- Must not change : le comportement de pose et d'édition texte du post-it existant ; les raccourcis clavier copier/coller.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-06] | Sélectionner un post-it | La pilule affiche les contrôles de la capture dans l'ordre ; sélection d'un texte ensuite : contrôle du type affiché (pas celui du post-it) | Test manuel + test automatisé du routage par type |
| [REQ-04/06] | Choisir une couleur de remplissage, recharger le board | Le post-it est repeint ; la couleur choisie persiste après rechargement | Test automatisé PATCH `{payload:{color}}` + manuel |
| [REQ-05] | Cliquer « Convertir en » ou un contrôle de texte riche | Aucun effet ; état désactivé avec « bientôt » visible | Test automatisé du handler inerte |
| [INV-T2] | Verrouiller le post-it puis tenter couleur/drag protégé | Contrôles désactivés ; refus nommé si protection posée par autrui | Test automatisé matrice E02 + manuel |

Verify: poser un post-it, l'éditer depuis sa nouvelle barre (couleur surtout), recharger et revérifier — puis sélectionner un texte pour constater que son contrôle diffère.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md, section Requirements
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns

## Notes