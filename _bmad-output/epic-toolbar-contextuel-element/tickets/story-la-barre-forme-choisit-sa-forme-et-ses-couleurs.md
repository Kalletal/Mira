---
id: 4
type: story
title: "La barre forme choisit sa forme et ses couleurs comme Miro"
parent: epic-toolbar-contextuel-element
covers: [REQ-09]
okrs: [OKR-2]
invariants: [INV-T1]
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/styles.css
after: [3]
refined: true
hitl: false
risk: low
---

# La barre forme choisit sa forme et ses couleurs comme Miro

## Description

La forme sélectionnée affiche sa variante conforme à `miro-barre-contextuelle-forme-2026-12-12.png` : le sélecteur ▢ convertit l'élément parmi les 7 formes existantes (PATCH éprouvé), couleurs texte et remplissage câblées ; Convertir en, trait/épaisseur/motif restent grisés « bientôt ».

## Requirements

- **REQ-09 — Variante forme :** WHEN une forme est sélectionnée, la pilule shall afficher les contrôles de `miro-barre-contextuelle-forme` dans l'ordre.
  (Contrôles : sélecteur de forme ▢ · Convertir en ‖ famille + stepper taille ‖ gras/alignements/listes/interligne ‖ lien ‖ couleur du texte · trait · épaisseur · motif ‖ commentaire · verrou · ⋮.)
- **REQ-04/09 — Sélecteur de forme câblé :** WHEN l'utilisateur choisit une des 7 formes dans le sélecteur, Mira shall convertir la sélection via `payload.shape` et persister côté serveur.
- **REQ-04/09 — Couleurs câblées :** WHEN l'utilisateur choisit la couleur du texte ou le remplissage depuis les pastilles, Mira shall repeindre l'élément via `payload.color`.
- **REQ-05 — Sans engine grisés :** WHILE les contrôles sans engine sont affichés, Mira shall les désactiver avec « bientôt », inertes au clic (liste : parenthèse REQ-09).

## Invariants & Boundaries

- Binding invariants: `INV-T1` (moteur canvas/gestes intacts)
- Must not change : le tracé de forme au drag et les 7 `ShapeKind` existants client/serveur ; la sélection multi (S5).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-09] | Sélectionner une forme, ouvrir le sélecteur ▢ | Les 7 formes sont listées ; la forme de l'élément est marquée active | Test manuel + test automatisé du rendu |
| [REQ-04/09] | Choisir « cercle », recharger le board | L'élément devient un cercle et survit au rechargement via `payload.shape` | Test automatisé PATCH `{payload:{shape}}` + manuel |
| [REQ-04/09] | Changer couleur du texte puis remplissage depuis les pastilles | L'élément se repeint ; persiste après rechargement | Test automatisé + manuel |
| [REQ-05 / INV-T1] | Cliquer « Convertir en » et un contrôle de trait grisés | Aucun effet, mention « bientôt » visible ; gestes canvas inchangés | Test automatisé handler inerte + sans régression |

Verify: poser un rectangle depuis le tool-rail, le transformer en cercle puis triangle depuis sa barre, changer ses couleurs, recharger — l'état persiste et le tracé au drag reste intact.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md, section Requirements
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-forme-2026-12-12.png
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns

## Notes