---
id: 0   # standalone backlog/ — pas d'entrée tickets.toml, id coupé (convention feuilles backlog)
type: story
title: "Menu clic droit du board : parité totale avec le menu contextuel de Miro"
parent: ""   # standalone backlog/
covers: []   # REQ-01..REQ-22 locaux (feuille backlog autonome)
okrs: []
invariants: ["INV-2"]
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/components/SelectionActionBar.tsx, app/web/src/comments.ts, app/web/src/selection.ts, app/web/src/viewport.ts, app/web/src/styles.css]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
---

# Menu clic droit du board : parité totale avec le menu contextuel de Miro

## Description

Aujourd'hui un clic droit simple sur le board Mira ne provoque rien — le handler `onContextMenu` se contente de bloquer le menu natif. Dans Miro, le même geste ouvre un menu contextuel complet (capture demandeur épinglée en référence) : Coller, Déverrouiller tout, Ajouter du texte / un pense-bête / un commentaire, Démarrer le chat au curseur, Définir la vue de démarrage et sa variante « actuelle », Afficher le quadrillage (G), Afficher les commentaires du tableau (maj+C), Aligner sur le quadrillage, Clipser les objets ✓, Afficher la taille de l'objet, Suggérer une taille d'objet ✓, Souris ou pavé tactile, Tout afficher (Alt+1).

Méthode imposée par le demandeur : d'abord construire la coque visuelle identique à la capture ; ensuite relever sur le VRAI Miro, entrée par entrée, via le serveur MCP chrome-devtools-mcp ce que fait chaque ligne (action, état coché, raccourci, sous-menu) ; puis reproduire l'ensemble dans Mira en s'appuyant sur ses fondations existantes (presse-papiers de session, verrous, commentaires, `fitToContent`, rail d'outils) ; et terminer par une vérification, encore via chrome-devtools-mcp, que chaque entrée de Mira se comporte à l'identique du relevé Miro.

## Requirements

- **REQ-01 — Ouverture au clic droit simple :** WHEN un clic droit sans glissement survient sur le board THEN Mira shall ouvrir son menu contextuel ancré sous le curseur.
- **REQ-02 — Pan conservé :** IF le geste est un glissé du bouton droit THEN Mira shall panorer la vue comme aujourd'hui, SANS ouvrir le menu.
- **REQ-03 — Champs éditable protégés :** IF le clic droit survient dans un champ éditable THEN Mira shall préserver le menu natif du navigateur, comme aujourd'hui.
- **REQ-04 — Structure paritaire :** WHEN le menu s'ouvre THEN il shall présenter les mêmes entrées que la capture de référence, même ordre, mêmes libellés, rappels de raccourcis et séparateurs.
- **REQ-05 — Coque au système popovers DESIGN.md :** Mira shall dessiner le menu avec la famille visuelle `.ctx-menu` / élévation existante (rayon `lg`, ombre unique) clamped dans le viewport près des bords.
- **REQ-06 — Fermeture par Échap ou clic extérieur :** WHEN le menu est ouvert THEN appuyer sur Échap ou cliquer hors du menu shall le fermer, avec restitution du focus selon l'Accessibility Floor.
- **REQ-07 — Relevé Miro préalable au build :** WHEN la story est reprise THEN l'agent shall consigner dans son plan le comportement de chaque entrée testée sur vrai Miro via chrome-devtools-mcp.
- **REQ-08 — « Coller » câblé au presse-papiers de session :** WHEN l'entrée est déclenchée THEN Mira shall coller sous le curseur via le pipeline copier-coller existant (`story-copier-coller-elements` REQ-02).
- **REQ-09 — État de « Coller » conforme à Miro :** IF le presse-papiers est vide THEN Mira shall reproduire l'état documenté par le relevé pour cette entrée, sans plantage ni action silencieuse.
- **REQ-10 — « Ajouter du texte » :** WHEN l'entrée est déclenchée THEN Mira shall créer un texte ancré au point du clic droit, comportement conforme au relevé Miro.
- **REQ-11 — « Ajouter un pense-bête » :** WHEN l'entrée est déclenchée THEN Mira shall poser un post-it au point du clic via le pipeline existant (couleurs par défaut), comportement conforme au relevé.
- **REQ-12 — « Ajouter un commentaire » :** WHEN l'entrée est déclenchée THEN Mira shall ouvrir son compositeur de commentaire ancré à ce point, comportement conforme au relevé Miro.
- **REQ-13 — « Déverrouiller tout » :** WHEN l'entrée est déclenchée THEN Mira shall déverrouiller les éléments verrouillés PAR L'UTILISATEUR COURANT ; ceux d'autrui restent intacts (INV-2).
- **REQ-14 — « Afficher le quadrillage » bascule et persiste :** WHEN l'entrée est déclenchée THEN Mira shall masquer ou afficher la grille du canvas et persister ce réglage par tableau, comme relevé sur Miro.
- **REQ-15 — Coches fidèles à l'état réel :** IF une entrée est cochée chez Miro THEN sa coche Mira shall refléter le réglage courant réel, jamais un visuel figé.
- **REQ-16 — « Afficher les commentaires du tableau » :** WHEN l'entrée est déclenchée THEN Mira shall basculer la visibilité des épingles de commentaires comme documenté par le relevé Miro.
- **REQ-17 — « Aligner sur le quadrillage » :** WHEN l'entrée existe et est déclenchée THEN Mira shall reproduire le comportement documenté par le relevé lors des déplacements d'éléments.
- **REQ-18 — « Clipser les objets » bascule persistante :** IF le relevé confirme un réglage persistant THEN Mira shall répliquer ce basculement avec la même persistance et son effet observable documenté.
- **REQ-19 — « Afficher la taille de l'objet » :** WHEN l'entrée est déclenchée THEN Mira shall reproduire l'affichage de taille documenté par le relevé Miro sur les éléments.
- **REQ-20 — « Suggérer une taille d'objet » bascule persistante :** IF le relevé confirme un réglage persistant THEN Mira shall répliquer ce basculement avec la même persistance et son effet observable documenté.
- **REQ-21 — « Tout afficher » sur tout le contenu :** WHEN l'entrée est déclenchée THEN Mira shall ajuster le zoom pour montrer l'intégralité du contenu via `fitToContent` existant (équivalent Alt+1 de Miro).
- **REQ-22 — Raccourcis clavier paritaires actifs :** WHEN un raccourci du menu est pressé hors champ éditable THEN Mira shall exécuter l'action de son entrée.

## Invariants & Boundaries

- Binding invariants: `INV-2 — Verrou protégé` : « Déverrouiller tout » ne touche jamais un verrou d'autrui ; les actions du menu passent par les pipelines gardés existants (refus nommé en cas de refus).
- Must not change: le pan au glissé clic droit et le menu natif dans les champs éditables ; la granularité undo/redo existante (chaque action du menu passe par son pipeline habituel) ; les menus ⋮ existants (pilule du board, pilule de sélection, ligne BoardsTable).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01/02/03] Clic droit simple ; glissé clic droit ; clic droit dans un champ | Menu ancré sous le curseur ; pan sans menu ; menu natif navigateur dans les champs | Test e2e headless + vérification manuelle | 
| [REQ-04/05/15] Comparaison côte à côte capture Miro vs menu Mira | Même ordre, libellés, rappels raccourcis, séparateurs, coches, sous-menus ; coques DESIGN.md clampées viewport | **chrome-devtools-mcp** : captures comparatives Miro réel / Mira |
| [REQ-07] Reprise de la story | Section « Relevé par entrée » remplie dans le plan : action, état, raccourci, sous-menu de chaque ligne testée sur vrai Miro via chrome-devtools-mcp | Revue du plan (relecteur humain ou agent) |
| [REQ-08/09] Copier un bloc puis menu ; menu sans presse-papiers | Colle sous le curseur via pipeline session ; état de « Coller » conforme au relevé si vide | Test e2e headless + vérification chrome-devtools-mcp sur Mira |
| [REQ-10/11/12] Déclencher chaque « Ajouter … » depuis un point du canvas | Texte / post-it / compositeur créés ancrés à ce point, comme le relevé Miro | Test e2e headless + **chrome-devtools-mcp** sur Mira et vrai Miro |
| [REQ-13/INV-2] Verrouiller ses éléments et ceux d'un autre compte ; « Déverrouiller tout » | Les siens déverrouillés, ceux d'autrui intacts (badge verrou visible) | Test e2e headless deux onglets/comptes |
| [REQ-14/15/16] Bascule quadrillage puis rechargement ; bascule commentaires (maj+C) | Grille masquée/affichée persistante par tableau ; coches fidèles ; épingles commentées selon relevé | Test e2e headless + chrome-devtools-mcp sur Mira |
| [REQ-17–20] Déclencher / basculer chaque réglage puis agir (drag, redimension) | Effets observables identiques au comportement consigné dans le relevé ; persistance comme Miro si le relevé la confirme | **chrome-devtools-mcp** : même scénario jouée sur vrai Miro et Mira, comparée |
| [REQ-21/22] « Tout afficher » (Alt+1) avec contenu dispersé ; presser G hors champ éditable | Zoom ajusté sur tout le contenu ; quadrillage basculé au raccourci | Test e2e headless + vérification manuelle |

Verify: scénario à la main sur serveur dev — clic droit simple ouvre un menu visuellement identique à la capture, chaque entrée joue le même effet que dans Miro relevé (comparaison directe via chrome-devtools-mcp : vrai Miro d'un côté, Mira de l'autre) ; plus `cd app && npm test` et `npm run test:e2e` verts.

## References

- reference-capture — `_bmad-output/backlog/miro-contexte-menu-clic-droit-reference-2026-12-14.png` (menu Miro du demandeur, source des entrées/ordres)
- copy-paste-story — `backlog/story-copier-coller-elements.md`, REQ-01..REQ-03 (contrat presse-papiers de session branché par « Coller » ; son Note anticipait ce menu d'édition in-app)
- ux-design — `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md`, sections Components, Elevation & Depth, Shapes, Do's and Don'ts (popovers ancrés près de l'élément) ; `EXPERIENCE.md`, sections Component Patterns et Accessibility Floor
- mcp-server — chrome-devtools-mcp configuré dans la session (pilotage Chrome/Brave pour le relevé Miro puis la vérification Mira)

## Notes

- Decision 2026-12-14 (demandeur) : périmètre = parité totale du menu clic droit avec Miro, capture en référence ; méthode imposée dans l'ordre — coque visuelle d'abord, relevé des comportements sur vrai Miro via chrome-devtools-mcp ensuite, reproduction dans Mira, vérification finale identique via le même serveur MCP.
- **Instruction revue (demandeur)** : tout agent de revue DOIT lancer le serveur MCP chrome-devtools-mcp pour vérifier que chaque entrée fonctionne à l'identique du vrai Miro — la relecture statique seule ne conclut pas sur ce ticket.
- Decision 2026-12-14 (demandeur, OK global) : les entrées sans équivalent Mira en v1 — « Démarrer le chat au curseur » et « Définir la vue de démarrage » ×2 — sont présentes pour la parité structurelle mais grisées ; à activer quand epic-temps-reel-equipe apportera les cursors.
- Decision 2026-12-14 (demandeur) : une session Chrome authentifiée sur miro.com est disponible pour le relevé via chrome-devtools-mcp ; sans elle, le build bloque à REQ-07 et doit lever ce point avant tout câblage.
- Risk retenu `medium` — 15 entrées touchent canvas, undo/redo, commentaires et réglages persistés ; un câblage faux donne une UI trompeuse.