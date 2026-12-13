---
tracker_id: ""   # with remote (url): set at publish on a tracker; cut on the repo store
type: epic
title: "Le tableau d'un board Miro vit dans Mira : export CSV importé, structure intacte, cellules modifiables"
parent: ""   # parent initiative folder name; cut on a standalone epic
covers: []   # parent CAP-N, E01.., or legacy R<n> IDs this epic owns; cut on a standalone epic
okrs: ["OKR-1"]   # OKR-N IDs this epic moves
invariants: ["INV-B1", "INV-B2"]   # binding INV-N IDs from parent or local invariants
sources: ["_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md"]   # every input SPEC derived from, paths from {project-root}; re-read on update; never the memlog
companions: []   # files downstream reads beside this epic (`prd-epic`, `DESIGN.md`, `EXPERIENCE.md`, `arch-epic`, `contract.yaml`)
after: []   # sibling epic folders this whole epic waits on; story order lives in tickets.toml
refined: true   # false while unrefined (thin from slicing or standalone intake); true or cut once Requirements settle
risk: high   # [low|medium|high; best guess until sliced, then stories' highest]
---

# Transfert de tableau Miro → Mira via CSV

## Description

Le demandeur veut transférer un vrai board Miro (ses grid/hebdo) vers Mira. Aucun type d'élément tableau n'existe dans l'app aujourd'hui (`text`, `shape`, `image`, `sticky`, `emoji`, `frame` — cf. CHECK de la table `elements`). Cette épopée ajoute le widget tableau au canvas, puis l'import d'un CSV exporté depuis Miro qui remplit ce widget sans perdre la structure des colonnes. C'est la variante « Miro + fichier exporté » de la capacité d'import unidirectionnel du PRD (E05/CAP-6) ; le chemin le plus risqué est le nouveau type polymorphe de bout en bout, y compris migration DB et rendu canvas.

## Outcome

Le demandeur transfère ses tableaux Miro dans Mira sans ressaisie : l'export CSV d'un board Miro s'affiche avec les mêmes colonnes, lignes et cellules, modifiables ensuite dans Mira — ce qui rapproche l'OKR-1 « grid hebdo tenus dans l'outil vs Miro ».

## OKRs

<!-- Ligne recopiée verbatim du PRD v1.5.0 — cette épopée déplace OKR-1 en fournissant le widget cible des grid/hebdo migrés. -->

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| (OKR-1) | Migration complète — Grids hebdo tenus dans l'outil vs Miro | 0 % / 100 % | 1 board (celui du manager) tient la semaine sans retour à Miro pendant 2 semaines | Tous les boards migrés ; plus aucun board de planning ouvert sur Miro pendant 1 mois | 3 mois d'usage continu, personne ne redemande Miro pour le planning | Observation directe (outil interne, même équipe) — TBD stories | S2 |

## Invariants

- **INV-B1 — Élément ordinaire :** L'élément tableau shall supporter sélection, déplacement, redimensionnement et suppression comme les autres types d'éléments du board.
- **INV-B2 — Persistance et collaboration :** WHEN un élément tableau change, THEN Mira shall persister le changement côté serveur et le diffuser aux membres en temps réel.

## Requirements

<!-- Découpe EARS dérivée des réponses demandeur 2026-12-13 (modifiable = oui ; critère = structure identique) ; limites reprises comme Assumption. -->

- **REQ-01 — Table vide depuis la barre :** WHEN a member arms the table tool and clicks on canvas, THEN Mira shall create an empty `table` element at that spot.
- **REQ-02 — Édition des cellules :** WHEN a member edits a cell of a table, THEN Mira shall store the typed text in that cell and display it afterwards.
- **REQ-03 — Ajout de lignes :** WHEN a member adds rows to a table, THEN the table shall show those new empty rows next to the existing ones.
- **REQ-04 (OKR-1) — Import CSV :** WHEN a member imports a readable CSV file into a board, THEN Mira shall create a table element filled with that file's headers and rows.
- **REQ-05 — Fichier illisible :** IF a CSV fails to parse as comma or semicolon delimited UTF-8 text, THEN Mira shall refuse the import and display the reason explicitly.
- **REQ-06 — Refus au plafond :** IF an imported file exceeds 500 rows or 30 columns, THEN Mira shall refuse the import and name the exceeded limit explicitly.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Tableau vide posé depuis la tool-rail, cellules éditées en place, lignes ajoutables — la grille marche à la main de bout en bout (migration DB incluse) | REQ-01, REQ-02, REQ-03 | INV-B1, INV-B2 | — |
| **S2** | Export CSV d'un board Miro réel importé dans Mira : même structure visible ; plafonds refusés proprement | REQ-04, REQ-05, REQ-06 | INV-B2 | OKR-1 |

## Done when

- [ ] Poser un tableau vide depuis la tool-rail, éditer des cellules en place et ajouter des lignes ; tout survit au rechargement du board et apparaît chez les autres membres (REQ-01–REQ-03, INV-B1, INV-B2).
- [ ] L'export CSV d'un vrai board Miro importé dans Mira affiche la même structure de colonnes, lignes et cellules sans ressaisie (REQ-04 ; OKR-1 vers « grid tenus dans l'outil »).
- [ ] Un fichier au-delà du plafond ou illisible est refusé avec la raison affichée — aucune table partielle ni troncature silencieuse n'est créé (REQ-05–REQ-06).

## Boundaries

- Non-goal: export CSV **depuis** Mira (« Exporter au format .csv » reste grisé « bientôt » dans la barre contextuelle ; epic-toolbar-contextuel-element en est propriétaire).
- Non-goal: connexion directe à l'API Miro (OAuth, synchro temps réel entre les deux outils) — le transfert passe par le fichier exporté côté Miro.
- Non-goal: édition structurelle avancée au-delà de l'édition cellule et l'ajout de lignes (ajout/suppression/réordonnancement de colonnes, fusion de cellules, mise en forme riche, tri/filtre) — à renégocier sur demande.
- Touch point: `app/web/src/selection.ts` entrée `export-csv` — reste désactivée ; propriétaire : epic-toolbar-contextuel-element.

## References

- prd — `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md`, sections E05 « Import Smartsheet & Teams » / CAP-6 (antécédent import unidirectionnel) et OKR-1 (migration grids hebdo)
- miro-docs — https://help.miro.com/hc/en-us/articles/360017572754 (export board/tableau en CSV ; la structure du tableau est conservée ; disponibilité soumise aux paramètres de contenu du board)

## Notes

- Decision 2026-12-13: le tableau importé doit être modifiable dans Mira — édition des cellules + ajout de lignes (mots du demandeur : « Oui »).
- Decision 2026-12-13: critère de réussite = exporter un tableau réel depuis Miro en CSV et retrouver les mêmes colonnes, lignes et cellules visibles dans Mira (« Oui c'est ça »).
- Decision 2026-12-13: cette épopée est une variante autonome de PRD E05 centrée sur Miro + fichier CSV ; elle ne remplace pas la version Smartsheet/Teams de E05 (toujours V2 parké), et l'export CSV depuis Mira reste hors périmètre.
- Assumption: plafond d'import 500 lignes × 30 colonnes reprenant les limites de référence Miro citées dans la conversation du demandeur ; refus explicite plutôt que troncature silencieuse — modifiable sur veto.
- Assumption: mécaniques mineures proposées par le PO (veto possible) : table vide par défaut 5×5 ; CSV UTF-8 dialecte virgule ou point-virgule, champs entre guillemets honorés.