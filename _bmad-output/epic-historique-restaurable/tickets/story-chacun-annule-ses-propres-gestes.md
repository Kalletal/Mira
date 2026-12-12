---
id: 1
type: story
title: "Chacun annule et rétablit ses propres gestes"
parent: epic-historique-restaurable
covers: [REQ-06, REQ-07, REQ-08, REQ-09, REQ-10]
okrs: []
invariants: []
context: [app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/api.ts, app/web/src/styles.css]
after: []
refined: true
hitl: false
risk: medium
---

# Chacun annule et rétablit ses propres gestes

## Description

Un membre défait et rétablit SES propres actions du canvas via les boutons Undo/Redo de la tool-rail et les raccourcis clavier — comme Miro, qui n'autorise à annuler que ses propres gestes. La carte dédiée sous le rail cesse d'être un placeholder « bientôt » inerte depuis S4. Zéro changement serveur : l'annulation rejoue des opérations inverses via les endpoints existants (create/delete/patch).

## Requirements

Critères EARS atomiques couvrant REQ-06..REQ-10 du conteneur ; parité comportementale Miro documentée ci-dessous.

- **Annuler ses gestes (REQ-06) :** WHEN l'utilisateur déclenche Annuler, l'app shall rétablir son changement de board le plus récent de la session — et uniquement des siens.
- **Gestes d'autrui intouchables (REQ-06) :** IF un changement provient d'un autre membre (temps réel), THEN l'historique personnel shall ne jamais le contenir ni l'annuler.
- **Rétablir (REQ-07) :** WHEN l'utilisateur déclenche Rétablir après au moins une annulation dans la session, l'app shall réappliquer exactement le changement annulé.
- **Raccourcis (REQ-08) :** tant que le board a le focus clavier, Ctrl+Z shall annuler et Ctrl+Y comme Ctrl+Shift+Z shall rétablir.
- **Portée de session (~30 actions, REQ-09) :** WHEN l'utilisateur recharge ou rouvre le board, l'historique personnel shall être vidé jusqu'au prochain changement ; la pile shall borner à une trentaine d'actions.
- **Boutons fidèles (REQ-10) :** chaque bouton Undo/Redo de la rail shall être actif seulement quand son action existe dans la session courante, grisé sinon — y compris l'état initial « rien à annuler » et le dégraissage après une réapplication.
- **Gestes couverts :** WHEN un changement local aboutit côté serveur (pose, suppression, déplacement, redimensionnement, édition texte/forme/couleur), la pile shall enregistrer son opération inverse sans double enregistrement par événement temps réel renvoyé.

Verify: sur un board réel à deux onglets — poser puis Ctrl+Z fait disparaître l'élément posé, Ctrl+Y (puis Ctrl+Shift+Z) le remet ; déplacer/redimensionner/éditer s'annulent de la même façon ; dans l'autre onglet, les gestes ne sont jamais annulables depuis celui-ci ; rechargement : boutons grisés jusqu'au prochain geste. Les deux boutons suivent exactement cet état.

## Invariants & Boundaries

- Binding invariants: aucun INV-N du PRD ne lie cette story (l'historique client rejoue via les endpoints existants qui appliquent déjà INV-1b/INV-2).
- Must not change: aucune signature d'API, aucun comportement temps réel, aucun format de payload ; les commentaires et vignettes hors éléments canvas restent en dehors de la pile.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-06] | Poser un élément puis Ctrl+Z | L'élément disparaît ; DELETE émis et élément retiré du board affiché | Test e2e headless (Playwright, pattern perf.mjs) + test unitaire pile |
| [REQ-07] | Annuler puis Ctrl+Y | L'élément réapparaît à sa position d'origine | Test e2e headless |
| [REQ-06 / autrui] | Geste dans l'onglet A, Ctrl+Z dans l'onglet B (même board) | Le geste de A survit ; seule la pile de B est annulable | Test e2e deux pages |
| [REQ-08] | Ctrl+Shift+Z après annulation | Le changement réappliqué (variante Miro honorée) | Test unitaire raccourcis |
| [REQ-09] | Rechargement de page | Pile vidée, boutons désactivés jusqu'au prochain geste | Test e2e headless |
| [REQ-10] | Après chaque annulation/rétablissement | Les deux boutons reflètent l'état réel (actif/grisé) | Assertions DOM dans les mêmes tests |

Verify: le scénario « Verify » ci-dessus rejoué à la main sur le serveur dev, plus `cd app && npm test` vert.

## References

- parent — `_bmad-output/epic-historique-restaurable/epic-historique-restaurable.md`, section Requirements (REQ-06..REQ-10)
- miro-docs — https://help.miro.com/hc/en-us/articles/360017730793-Undo-Redo (« only your actions », ~30 actions/session vidées au rechargement, boutons activés après le premier geste)
- deferred — `_bmad-output/epic-cadre/deferred-work.md`, entrée undo/redo 2026-12-11 (placeholders S4 fermés par cette story)

## Notes

- Decision 2026-12-11: redo honoré sur Ctrl+Y (mots demandeur) ET Ctrl+Shift+Z (parité doc Miro) — veto du demandeur possible sans renégociation.