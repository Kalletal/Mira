---
id: 5
type: story
title: "Cadre et multi-sélection sur la nouvelle pilule, sans régression"
parent: epic-toolbar-contextuel-element
covers: [REQ-10]
okrs: [OKR-2]
invariants: [INV-T1, INV-T2]
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
  - app/web/src/styles.css
after: [4]
refined: true
hitl: false
risk: medium
---

# Cadre et multi-sélection sur la nouvelle pilule, sans régression

## Description

Dernier remaniement du chrome de sélection : les variantes cadre (titre, ratio conservé — acquis epic-cadre) et multi-sélection (actions groupées couleur/verrous/suppression) vivent sur la nouvelle pilule ; une suite de régression bout-en-bout prouve que rien des épopées livrées E02/S6 et epic-cadre n'a bougé.

## Requirements

- **REQ-10 — Variante cadre :** WHEN un cadre est sélectionné seul, la pilule shall offrir son contrôle propre dont l'entrée ratio (epic-cadre REQ-13) ; le ⋮ conserve Créer un cadre/Supprimer selon l'état.
- **REQ-10 — Multi-sélection groupée :** WHILE plusieurs éléments sont sélectionnés, la pilule shall appliquer couleur/verrous/suppression au groupe comme aujourd'hui (comportements E02/S6 inchangés).
- **REQ-10 — Régression bout-en-bout :** WHEN la suite de régression est exécutée, chaque cas des épopées livrées concernées par la barre shall passer : verrous nommés E02, Créer un cadre (epic-cadre REQ-06), ratio cadre (REQ-13), copier/coller/dupliquer clavier, suppression mono/multi.
- **INV-T1 — Moteur intact :** les cas gestes/viewport existants shall passer sans modification de `viewport.ts`.

## Invariants & Boundaries

- Binding invariants: `INV-T1` (moteur intacts) · `INV-T2` (verrous E02 nommés)
- Must not change : la logique d'imbrication et de portage des cadres (epic-cadre stories 3–5) ; l'armement des outils du tool-rail.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-10] | Sélectionner un cadre seul | La variante cadre s'affiche avec l'entrée ratio ; choisir un format réduit le cadre (REQ epic-cadre 13) | Test automatisé + manuel |
| [REQ-10] | Marquee multi-sélection, appliquer couleur et suppression depuis la pilule | Le groupe est traité comme aujourd'hui ; ⋮ fonctionnel en mono au sein de la sélection unique suivante | Test automatisé + manuel |
| [INV-T2 / suite] | Rejouer la matrice verrous E02 complète (simple/protégé, poseur, autrui) | Tous les refus nommés et levers conformes à E02 | Suite de régression automatisée |
| [Suite] | Ctrl+C/V/X/D hors champ ; Supprimer mono/multi ; Créer un cadre depuis la sélection ; pan/zoom wheel | Chaque geste se comporte comme avant la pilule Miro | Suite de régression automatisée + manuel ciblé |

Verify: rejouer à la main une session type — sélectionner, colorer, verrouiller, créer un cadre, copier/coller/dupliquer — puis lancer la suite de régression : tout au vert, aucun geste existant en régression.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#interaction-primitives
- parent-epique — _bmad-output/epic-cadre/epic-cadre.md, section Requirements (REQ-06 Créer depuis la sélection, REQ-13 Ratio)

## Notes

- Decision: 2026-12-12 — risque medium retenu : premier contact de la nouvelle pilule avec trois épopées livrées ; vérification au-delà des critères : rejouer intégralement la matrice verrous E02 et le geste pan/zoom.