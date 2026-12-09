---
id: 3
type: story
title: "La pilule titre du board porte le nom éditable et le menu ⋮, sans flèche texte"
parent: epic-refonte-ux-mira
covers: [REQ-05, REQ-06, REQ-07, REQ-08]
invariants: [INV-2]
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, app/web/src/views/CanvasBoard.tsx, app/server/app.ts]
after: [1, 2]
refined: true
hitl: false
risk: medium
---

# La pilule titre du board porte le nom éditable et le menu ⋮, sans flèche texte

## Description

Le header plat du board devient une pilule top-left flottante (☰ + nom éditable inline persisté + badge « Interne » + menu ⋮) selon EXPERIENCE.md ; la flèche texte « ← Mes boards » disparaît au profit de la navigation ☰/drawer déjà livrée par la story 2. Le renommage introduit le premier endpoint PATCH côté serveur.

## Requirements

- **REQ-05 — Sans flèche :** WHEN un board est ouvert, l'app shall retirer le bouton « ← Mes boards » de son chrome ; la navigation arrière passe par ☰/drawer.
- **REQ-06 — Édition inline :** WHEN l'utilisateur clique le nom dans la pilule, l'app shall ouvrir l'édition inline du nom dans la pilule même.
- **REQ-06 — Persistance :** WHEN l'utilisateur valide à Entrée, l'app shall persister le nouveau nom par PATCH serveur et réafficher le nom validé.
- **REQ-06 — Annulation :** WHILE l'édition est active, appuyer sur Échap shall annuler l'édition sans appel serveur, le nom affiché restant le précédent.
- **REQ-07 — Refus nommé au PATCH :** IF le PATCH de renommage échoue, THEN l'app shall afficher le toast serveur nommé et restaurer le nom affiché au dernier persisté (ELN-1).
- **REQ-08 — Menu v1 :** WHEN ouvert depuis la pilule, le menu ⋮ shall proposer uniquement Renommer · Préférences · Historique.
- **REQ-08 — Entrées réservées :** WHILE ni les préférences ni l'historique ne sont livrés (thème-sombre backlog / E04), le menu shall afficher Préférences et Historique grisées « bientôt », inertes.
- **REQ-08 — Renommer :** WHEN l'utilisateur choisit Renommer dans le menu, l'app shall ouvrir l'édition inline du nom, comme le clic sur celui-ci.
- **REQ-08 — Fermeture Échap :** WHILE le menu ⋮ est ouvert, appuyer sur Échap shall le fermer et rendre le focus à son déclencheur.

## Invariants & Boundaries

- Binding invariants : `INV-2` (refus nommés préservés) — le refus serveur du PATCH s'affiche nommé et restaure l'état affiché (ELN-1).
- Must not change : le moteur canvas, viewport.ts et les gestes (INV-1 épopée) ; la logique d'édition E02 et sa toolbar ; le drawer de navigation livré en story 2.
- Hors périmètre : écrans de garde du board (« Board introuvable », erreur de chargement) — leur retour texte est re-charté par la story 9 (REQ-24), pas ici.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-05] | Board ouvert avec chrome affiché | Plus de bouton « ← Mes boards » ; ☰ du drawer reste le seul retour arrière | Test navigateur manuel |
| [REQ-06, REQ-08] | Clic sur le nom OU ⋮ → Renommer ; saisir puis Entrée ; recharger la page (F5) | Édition inline dans la pilule ; nouveau nom persisté et réaffiché après F5 | Test navigateur manuel + contrôle serveur |
| [REQ-06] | Échap pendant l'édition | Nom affiché restauré au précédent, aucune requête PATCH émise | Test navigateur manuel (onglet réseau) |
| [REQ-07] | Renommer puis coupure réseau avant validation du PATCH | Toast nommé + nom affiché restauré au dernier persisté ; pas d'échec muet | Test navigateur manuel (API arrêtée) |
| [REQ-08] | Ouvrir le menu ⋮ | Uniquement Renommer actif ; Préférences et Historique grisées « bientôt », inertes | Test navigateur manuel |
| [REQ-08] | Échap menu ouvert | Menu fermé, focus rendu au bouton ⋮ d'ouverture | Test navigateur manuel |

Verify: renommer un board via clic ou ⋮ persiste après rechargement ; Échap annule l'édition et ferme le menu avec focus rendu ; coupure réseau pendant le PATCH → toast nommé + nom restauré ; plus de flèche « ← Mes boards » sur un board ouvert.

## References

- parent — _bmad-output/epic-refonte-ux-mira/epic-refonte-ux-mira.md, section Requirements (REQ-05..REQ-08)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, section Component Patterns (Pilule titre board + menu ⋮)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (pill-floating)
- reference — imports/menu-tableau-preferences-undo-reference.png (capture Miro élaguée au périmètre v1 : Préférences et Historique grisés)

## Notes

- Decision: 2026-12-09 — approbation demandeur : la route de renommage n'existe pas côté serveur (`POST`/`GET /api/boards…`, `app/server/app.ts`) ; cette story l'introduit (PATCH du nom sur un board existant).
- Decision: 2026-12-09 — approbation demandeur : un nouveau nom vide après trim est refusé localement, édition ouverte maintenue, comme la création E01 (« Le nom du board est requis »).
- Decision: 2026-12-09 — approbation demandeur : les écrans de garde du board (introuvable / erreur de chargement) gardent leur bouton retour texte jusqu'à la story 9, qui re-chart ces écrans exacts (REQ-24).