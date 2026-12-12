# Constats — revue quick story-selection-style (2026-12-13)

Note de contexte : aucun fichier d'instructions agent (AGENTS.md / CLAUDE.md ou équivalent) n'existe à la racine du dépôt ni dans les répertoires touchés par le diff (`app/`, `app/web/src/`) — vérifié par recherche exhaustive ; les seules « règles » applicables sont celles tracées dans le plan, DESIGN.md et les stories backlog.

- **Location :** `app/docs/manual-tests.md:170-172`
  **Problème :** critère d'acceptation opérationnel périmé — le test manuel multi-sélection (REQ-01 → REQ-07) énonce encore « Cadre de sélection : chaque élément sélectionné est encadré `2px #4262FF` (DESIGN.md selection-frame) ».
  **Preuve :** le diff passe `.element.selected` à un filet d'écran constant ~1 px avec offset 1 px (`app/web/src/styles.css:1613-1616`) ; ce document de test suivi par la QA n'est pas mis à jour par le diff et contredit directement la recette DESIGN.md qu'il cite comme source.

- **Location :** `_bmad-output/backlog/story-multi-selection-canvas.md:28` (et sa plan `_bmad-output/backlog/story-multi-selection-canvas-plan.md:44,83`)
  **Problème :** critère tracé REQ-07 non satisfait littéralement — « le board shall encadrer chaque élément en `2px {colors.primary}` selon DESIGN.md selection-frame », alors que le nouveau contour fait ~1 px écran. La décision demandeur 2026-12-13 renégocie ce point via la mise à jour de DESIGN.md, mais le plan porte `ticket: ''` : aucune trace côté ticketing que l'ID REQ-07 est remplacé.
  **Preuve :** le commentaire CSS réécrit (`app/web/src/styles.css:1609`) continue d'étiqueter la règle « REQ-07 » tout en décrivant un stroke différent de celui littéral du REQ-07 — traçabilité ambigue pour un futur agent lisant les deux fichiers.

- **Location :** `_bmad-output/backlog/story-redimensionnement-elements.md:23` et matrice de `_bmad-output/backlog/story-redimensionnement-elements-plan.md:42`
  **Problème :** critère tracé REQ-01 non satisfait littéralement — la story exige « des poignées carrées aux coins selon DESIGN.md selection-frame » ; sa plan précise « Poignées carrées 8px blanches bordées primary », alors que le diff passe les poignées à Ø9 px rondes.
  **Preuve :** `app/web/src/styles.css:1665-1673` (`width/height: calc(9px * var(--cursor-inv-scale, 1))`, `border-radius: var(--radius-full)`). Même mécanique que REQ-07 : renégociation explicite dans le plan et DESIGN.md, mais aucun enregistrement de remplacement sur l'ID tracé.

- **Location :** `app/web/src/styles.css:1739-1746` vs `app/web/src/styles.css:1609-1616`
  **Problème :** divergence `.element.selected` / `.element.edit-ring` — le commentaire d'`.element.edit-ring` (E03/S2) affirme que son contour est « détaché comme le cadre de sélection (.element.selected) » et que la règle, placée APRÈS, prend le relais quand un élément est à la fois sélectionné et réservé chez autrui ; or l'anneau nommé reste en `calc(2px * inv)` / offset `2px` pendant que le cadre de sélection passe à 1 px / offset 1 px : les deux contours divergent d'un facteur 2 et le commentaire documente un invariant qui n'existe plus.
  **Preuve :** l'intent gelé ne cible que `.element.selected` et `.resize-overlay` ; soit l'anneau E03/S2 garde volontairement sa recette — auquel cas le commentaire adjacent est faux, soit c'est une omission.

- **Location :** `app/web/src/views/CanvasBoard.tsx:3655`
  **Problème :** commentaire de code périmé dans la vue — le bloc JSX qui monte réellement les poignées commente encore « cadre + poignées carrées aux coins de la sélection redimensionnable », alors que les poignées sont des pastilles rondes.
  **Preuve :** les mentions voisines ont été mises à jour par le diff (« pastilles » dans styles.css), mais ce commentaire — seul point où les classes `resize-handle resize-*` sont rendues (`CanvasBoard.tsx:3659-3670`) — décrit toujours des carrés.

- **Location :** `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md:13`
  **Problème :** métadonnée non rafraîchie — le frontmatter garde `updated: 2026-12-08` alors que la recette `selection-frame` (lignes 130-132) vient d'être modifiée.
  **Preuve :** le diff date explicitement la décision « demandeur 2026-12-13 » ; ce champ, signature temporelle d'une charte servant de contexte agent, indique une charte antérieure au changement qu'elle contient.

---

Points vérifiés sans anomalie (non constats) : `--cursor-inv-scale` est bien posé sur `.world` par `applyViewport()` (`app/web/src/views/CanvasBoard.tsx:1296`) et hérité par les éléments, le calque de resize et ses poignées ; `--radius-full` existe (`9999px`, styles.css:69) donc le Ø9 px reste circulaire à tout zoom sans contre-échelle nécessaire ; les classes DOM `.resize-handle.resize-se` ancrées par l'e2e `app/web/tests-e2e/undo-redo.spec.ts:203` sont conservées, et le point de drag `(box.x+4, box.y+4)` reste à l'intérieur d'une poignée passée de 8 à 9 px ; aucun test unitaire n'assertionne la taille/couleur du contour ou des poignées ; `pointer-events` et hitboxes inchangés conformément à « aucun geste ni hitbox ne change ».