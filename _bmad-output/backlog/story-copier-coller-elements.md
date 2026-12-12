---
id: 0   # standalone backlog/ — pas d'entrée tickets.toml, id coupé (convention feuilles backlog)
type: story
title: "Copier, coller, couper et dupliquer des éléments à la Miro"
parent: ""   # standalone backlog/
covers: []   # REQ-01..REQ-09 locaux (feuille backlog autonome)
okrs: []
invariants: ["INV-2"]
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/web/src/api.ts]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
---

# Copier, coller, couper et dupliquer des éléments à la Miro

## Description

Un membre copie sa sélection (mono ou groupe) et la re-colle sur le board au droit du curseur — comme Miro — via Ctrl/Cmd+C·V, plus la coupe Ctrl/Cmd+X et la duplication directe Ctrl/Cmd+D. Le presse-papiers est interne à l'app, en mémoire de session ; les copies sont des créations serveur normales, donc immédiatement réelles pour tout le monde et annulables d'un Ctrl+Z (pile undo/redo de epic-historique-restaurable story 1).

## Requirements

- **REQ-01 — Copier la sélection :** WHEN Ctrl/Cmd+C est déclenché hors champ éditable avec une sélection, THEN Mira shall mémoriser cette sélection et sa disposition relative dans le presse-papiers de session.
- **REQ-02 — Coller au curseur :** WHEN Ctrl/Cmd+V est déclenché avec un contenu en presse-papiers, THEN Mira shall coller sous la dernière position du pointeur — sinon au centre visible.
- **REQ-03 — Presse-papiers persistant dans la session :** WHILE le presse-papiers contient une sélection, THEN chaque Ctrl/Cmd+V successif shall re-coller la MÊME sélection sans la consommer.
- **REQ-04 — Presse-papiers de session uniquement :** IF le board est rechargé ou rouvert, THEN Mira shall vider son presse-papiers.
- **REQ-05 — Collage sélectionné et déplaçable :** WHEN un collage aboutit côté serveur, THEN Mira shall sélectionner les copies immédiatement — prêtes à déplacer au geste suivant.
- **REQ-06 — Collage annulable d'un geste :** WHEN des copies sont collées, THEN la pile undo/redo shall enregistrer ce collage comme UNE SEULE entrée (Ctrl+Z tout retire).
- **REQ-07 — Cadres copiés avec leur contenu :** WHEN la sélection contient un cadre ET ses membres, THEN le collage shall recréer ce contenu rattaché au NOUVEAU cadre (jamais à l'original).
- **REQ-08 — Couper :** WHEN Ctrl/Cmd+X est déclenché hors champ éditable, THEN Mira shall copier puis supprimer la sélection par le pipeline gardé existant.
- **REQ-08b — Coupe refusée nommément :** IF une suppression coupée est refusée (INV-2), THEN Mira shall laisser l'élément sur place avec son toast nommé.
- **REQ-09 — Dupliquer sans toucher le presse-papiers :** WHEN Ctrl/Cmd+D est déclenché, THEN Mira shall recréer la sélection décalée et la sélectionner, SANS modifier le presse-papiers.
- **REQ-10 — Vide : no-op silencieux :** IF le presse-papiers est vide ou la sélection absente pour copier/couper/dupliquer, THEN Mira shall ne rien émettre côté serveur ni client.

## Invariants & Boundaries

- Binding invariants: `INV-2 — Verrou protégé` : la coupe et le collage ne suppriment ni ne contournent jamais un verrou d'autrui ; les suppressions passent par le pipeline gardé existant avec refus nommé.
- Must not change: aucune signature d'API, aucun format de payload (les copies sont des POST standards) ; comportements temps réel inchangés (les copies arrivent chez les autres via `resource.changed` existant) ; commentaires et vignettes restent hors du presse-papiers.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01/REQ-02] | Copier un bloc, bouger le pointeur ailleurs, Ctrl+V | La copie apparaît sous le curseur ; POST créés, élément visible chez l'autre onglet | Test e2e headless (Playwright, infra de la story undo/redo) + test unit position |
| [REQ-03/REQ-04] | Deux Ctrl+V successifs sans re-copier ; puis rechargement | Deux copies identiques du même original ; presse-papiers vidé au rechargement (Ctrl+V = no-op) | Test e2e headless |
| [REQ-05/REQ-06] | Coller puis Ctrl+Z | Copies sélectionnées après collage ; un seul Ctrl+Z les retire toutes, Ctrl/Cmd+Y les remet | Test unit pile + assertions DOM e2e |
| [REQ-07] | Copier un cadre avec 3 membres, coller | Le nouveau cadre contient les 3 membres recréés rattachés à son NOUVEL id ; l'original intact | Test e2e headless (rechargement pour preuve serveur) |
| [REQ-08 / INV-2] | Couper un élément protégé d'autrui ; couper un sien | Refus nommé, élément sur place ; le sien est copié puis supprimé et annulable | Tests unit garde + e2e |
| [REQ-09] | Ctrl+D deux fois | Deux doublons décalés empilés ; presse-papiers inchangé (Ctrl+V re-colle l'ancienne copie) | Test e2e headless |

Verify: scénario à la main sur serveur dev — copier un groupe de 3 blocs, coller sous le curseur dans l'autre onglet visible, Ctrl+Z tout retire, Ctrl+D duplique, coupe d'un bloc protégé refusée nommément ; plus `cd app && npm test` et `npm run test:e2e` verts.

## References

- miro-docs — https://help.miro.com/hc/en-us/articles/360017731033-Shortcuts-and-hotkeys (Ctrl/Cmd+C·V, coupe Ctrl+X, duplication Ctrl+D et Alt+drag)
- miro-community — https://community.miro.com/ideas/copying-from-one-frame-to-another-at-the-exact-same-location-15421 (« sinon le collage se fait à l'emplacement du curseur » — ancrage REQ-02) ; https://help.miro.com/hc/articles/360018261813 (copier/coller de cadres, contenu rattaché au cadre destination)
- precedent undo — `_bmad-output/epic-historique-restaurable/tickets/story-chacun-annule-ses-propres-gestes-plan.md` (pile personnelle, granularité une entrée par geste, remapping d'id)
- ux — `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md`, primitives clavier du board

## Notes

- Decision 2026-12-12 (demandeur) : presse-papiers interne à l'app, mémoire de session — pas d'interopérabilité presse-papiers système en v1.
- Decision 2026-12-12 (demandeur) : les QUATRE raccourcis sont au périmètre (Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+D). Le demandeur note qu'un ou des menus d'édition in-app abritant ces actions faudraillent venir par la suite — candidat v2 à tracer séparément.
- Decision 2026-12-12 (demandeur) : collage ancré sous le curseur (parité Miro confirmée en community), pas au centre fixe ni sur l'original.
- Decision 2026-12-12 (demandeur) : les copies sont créées DÉVERROILLÉES même si l'original portait un verrou — le verrou n'est pas une donnée du payload et POST n'en accepte aucun ; confirmer au build si un jour l'interop lock est demandée.