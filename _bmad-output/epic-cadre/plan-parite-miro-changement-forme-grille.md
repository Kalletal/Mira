---
title: 'Parité complète Miro des barres Post-it et Forme (hors « Convertir en ») et menu « Autres formes »'
type: feature
ticket: ''
created: '2026-12-13'
status: in-progress
baseline_revision: '556828c6dbf6c21d4de63f0d80dff804360e0ade'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - app/server/elements-routes.ts
  - app/web/src/api.ts
  - app/web/src/selection.ts
  - app/web/src/components/ToolRail.tsx
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** L'audit en direct de Mira face au Miro du demandeur a montré 8 défauts sur les barres Post-it et Forme : fausses formes polygonales sur les 4 premières cases de « Autres formes » (`Carte`, `T` en lettre jaune, `Document`, `Note`), icône gauche figée, bouton `⋮` débordant hors de la pilule Forme, menu `⋮` téléporté à gauche sur le ToolRail, deux pastilles couleur identiques sur Forme (même mini-palette de 6 couleurs), ordre/icônes/séparateurs divergents de Miro (`B/I/U/S` éclatés, `S/M/L` et auteur/étiquette/émoji absents sur Post-it, `Interligne` en trop sur Post-it, `Aa` sur Forme, `≡` au lieu de `◌`), taille sans menu de presets, et popovers mal ancrés / non exclusifs.

**Approach:** Reproduire exactement les deux barres Miro observées en direct (sans « Convertir en ») :
- **Grille « Autres formes » (27 cases Miro)** : `Carte` (grisée « bientôt »), `Texte` (`T` → `type:'text'`, `w/h:null`, `#1f2328`), `Pense-bête carré` (`type:'sticky'` 200×200), `Pense-bête large` (`type:'sticky'` 300×180, ratio conservé au resize), puis les 23 vraies formes (8 visibles + `Plus de formes` → 15). Icône gauche dynamique + anneau actif sur les 3 types ; préservation serveur de `content`/`fontFamily`/`fontSize`/`frameId` + repli `STICKY_DEFAULTS`.
- **Barre Post-it (ordre & séparateurs Miro)** : `[Post-it carré/large]` | `[Aa]` (45 polices) `[Taille ▴▾ + presets 8..64]` | `[B̲]` `[Alignement]` `[Ajout d'une liste]` `[Lien]` (grisés S7) | `[S/M/L]` (câblé) `[Couleur]` (16 couleurs 4×4, coche ✓) | `[Auteur]` `[Étiquette]` `[Émoji]` (grisés) | `[Commentaire]` (S9) | `[Verrouiller]` | `[⋮]`.
- **Barre Forme (ordre & séparateurs Miro)** : `[Forme active]` | `[Nom police sans Aa]` (45 polices) | `[Taille ▴▾ + presets 8..64]` | `[B̲]` `[Alignement]` `[Hauteur de ligne]` `[Ajout d'une liste]` `[Lien]` (grisés S7) | `[A̲ Couleur texte]` (`payload.textColor`, 23 couleurs Miro) `[Surlignage]` (S7) | `[◌ Bordure]` (S8) `[Remplissage]` (24 couleurs Miro dont `transparent`) | `[Commentaire]` (S9) | `[Verrouiller]` | `[⋮]`.
- **Layout** : `width: max-content` sur `.selection-pill`, `.ctx-trigger` plat, menu `⋮` ancré à droite sinon aligné près de `⋮` (jamais sur le ToolRail), tous les popovers ancrés sous leur bouton déclencheur et mutuellement exclusifs.

**Success signal:** En vérification directe dans le navigateur sur Mira, les deux barres et leurs popovers correspondent visuellement et fonctionnellement à Miro (sans « Convertir en »), sans débordement ni fausse forme `T`, avec conversions, `S/M/L`, `textColor` et remplissage persistés au reload.

## Boundaries & Constraints

**Always:** Retrait définitif de « Convertir en » ; 45 polices embarquées conservées (REQ-13) ; `SHAPES` serveur rétro-compatible (aucune rupture de lignes existantes) ; `id`/`x`/`y`/`content`/`fontFamily`/`fontSize`/`frameId` préservés sur conversion `sticky ⇄ text ⇄ shape` ; verrous/protections E02 et `viewport.ts` intacts ; undo/redo préservé sur `shape→shape`, `sticky` S/M/L et carré⇄large, police, taille et couleurs.

**Never:** Jamais de « Convertir en » ni de 2e bouton de forme ; jamais de conversion sur `image`/`emoji`/`frame` ; ne pas régresser Texte/Cadre/Multi-sélection ; ne pas bâtir les moteurs complets de S7/S8/S9 (leurs contrôles restent `disabled` « bientôt » avec les icônes/ordre Miro).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| P-1 | HAPPY_PATH barre Post-it | Post-it sélectionné | Ordre exact Miro sans « Convertir en » (icône post-it, `Aa`, taille+presets, `B̲`/align/liste/lien, `S/M/L`, couleur 16, auteur/étiquette/émoji, commentaire, verrou, `⋮` ; sans `Interligne`) | Aucune erreur |
| P-2 | HAPPY_PATH barre Forme + `textColor`/fill | Forme sélectionnée | Ordre exact Miro (icône forme, police sans `Aa`, taille+presets, `B̲`/align/hauteur/liste/lien, `A̲` `textColor` 23 couleurs, surligneur, `◌` bordure, remplissage 24 couleurs dont `transparent`, commentaire, verrou, `⋮` dans la pilule) | `textColor` invalide → 400 nommé |
| P-3 | HAPPY_PATH Post-it carré⇄large & S/M/L | Post-it, clic `Pense-bête large` ou `S`/`L` | Reste `type:'sticky'`, `w`/`h` mis à jour + undo/redo + persisté, icône gauche suit, resize garde le ratio | Aucune erreur |
| P-4 | HAPPY_PATH conversions | Post-it ⇄ Forme ⇄ Texte via « Autres formes » | `T` → `text` (`w/h:null`, `#1f2328`) ; `Pense-bête carré/large` → `sticky` (200×200 / 300×180, couleur portée ou `#fff7ad`) ; forme → `shape` (couleur post-it portée, texte→`#ffffff`) ; `content`/`fontFamily`/`fontSize` persistés ; `Carte` disabled | Hors matrice → 400 nommé |
| P-5 | LAYOUT pilule, `⋮` & popovers | Forme/post-it en 1280×720 | `⋮` dans `.selection-pill` ; menu `⋮` à droite si place sinon près de `⋮` ; popovers ancrés sous leur bouton et mutuellement exclusifs | Aucune erreur |
| P-6 | LOCK_CASE verrou E02 | Post-it/forme verrouillé ou protégé | Contrôles de modification désactivés, aucun popover ouvert, 403 serveur inchangé | Pipeline E02 inchangé |

</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts` -- `validatePayload` (L155-294) : accepter `payload.textColor` (`#rrggbb`, `shape` seul) et `payload.color: 'transparent'` (`shape` seul). `PATCH` conversion (L620-659) : préserver `fontFamily`/`fontSize` ; repli `w ??= STICKY_DEFAULTS.w; h ??= STICKY_DEFAULTS.h` si `targetType === 'sticky'`. Garder `SHAPES` rétro-compatible.
- `app/web/src/api.ts` -- Ajouter `textColor?: string` à `ElementPayload`.
- `app/web/src/selection.ts` -- Ajouter `SWITCH_TYPE_OPTIONS` (27 entrées Miro : `card` disabled, `text`, `sticky-square`, `sticky-rect`, + 23 formes), `SWITCH_TYPE_COLLAPSED_COUNT = 12`, `activeSwitchTypeId`, `STICKY_PRESET_SIZES` (`S`: 150×150 / 225×135, `M`: 200×200 / 300×180, `L`: 260×260 / 390×234), `stickySizePreset`, `isWideSticky`, `FONT_SIZE_PRESETS = [8,10,12,14,18,24,32,48,64]`, palettes Miro (`MIRO_TEXT_COLORS` 23, `MIRO_FILL_COLORS` 24 dont `'transparent'`). Restreindre `SHAPE_OPTIONS` aux 23 formes géométriques (`ToolRail`). Aligner `STICKY_BAR_ENTRIES`/`SHAPE_BAR_ENTRIES` + séparateurs + `ShapeBarPlan.currentTextColor`. Adapter `planGroupResize`/`computeResizeFrame` (L613, L693-699) pour verrouiller `startW / startH` sur `sticky` (au lieu d'un carré forcé).
- `app/web/src/components/ToolRail.tsx` -- Exporter `IconSticky`, `IconTextBlock`, `IconNote`, `IconCard`, `IconShape` ; consommer les 23 `SHAPE_OPTIONS`.
- `app/web/src/components/SelectionActionBar.tsx` -- Icône gauche dynamique (`wiredShapeGridButton`), `.shape-grid-popover` sur `SWITCH_TYPE_OPTIONS` (`onSwitchType`), `Aa` compact sur Post-it et nom seul sur Forme, valeur taille cliquable (`onFontSizeSet`), menu `S/M/L` (`onStickySize`), icônes Miro (`B̲`, `A̲`, `◌` bordure, auteur, étiquette, émoji, cercle barré transparent), palettes Miro avec coche ✓ (`onTextColor` séparé de `onColor`), exclusion mutuelle globale (`closeAllPopovers`), ancrage sous déclencheur pour chaque popover, et `paintCtxPlacement` ancré près de `⋮` si `!fitsRight`.
- `app/web/src/views/CanvasBoard.tsx` -- Remplacer `barPickShape` par `barSwitchType(target)`, ajouter `barFontSizeSet`, `barStickySize`, `barShapeTextColor` (undoables) ; rendu `.element-shape` (L4199-4244) appliquant `payload.textColor` (repli `shapeInk(shapeFill)` avec `'transparent'` → `#1f2328`) et fond transparent.
- `app/web/src/styles.css` -- `width: max-content` sur `.selection-pill`, `.ctx-trigger` plat, styles `A̲`, pastille transparente, palettes 5 col Miro + coche ✓, menus `Taille` et `S/M/L`, ancrage gauche des popovers.
- `app/server/tests/elements.test.ts` + `app/web/tests/selection.test.ts` + `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Aligner les assertions et couvrir P-1 à P-6.

## Tasks & Acceptance

**Execution:**
- [ ] `app/server/elements-routes.ts` + `app/web/src/api.ts` + `app/server/tests/elements.test.ts` -- ajouter `textColor` et `transparent` sur `shape`, préserver `fontFamily`/`fontSize` et `STICKY_DEFAULTS` sur conversion `PATCH` -- fiabilise le modèle serveur.
- [ ] `app/web/src/selection.ts` + `app/web/tests/selection.test.ts` -- définir `SWITCH_TYPE_OPTIONS`, palettes Miro, registres Post-it/Forme, `S/M/L`, `FONT_SIZE_PRESETS`, `currentTextColor` et ratio resize post-it -- fige la logique pure testable.
- [ ] `app/web/src/components/ToolRail.tsx` + `app/web/src/components/SelectionActionBar.tsx` + `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- implémenter les deux barres Miro, popovers ancrés/exclusifs, `barSwitchType`, `S/M/L`, `A̲`/remplissage et correctifs layout (`max-content`, menu `⋮`) -- livre la parité complète.
- [ ] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- aligner les specs et couvrir P-1 à P-6 (y compris géométrie `⋮` et menu `⋮`) -- vérifie bout-en-bout sans régression.

**Acceptance Criteria:**
- P-1: WHEN un post-it est sélectionné, Mira shall afficher la barre Post-it Miro exacte sans « Convertir en » (icône post-it, `Aa`, taille+presets, `B̲`/align/liste/lien, `S/M/L`, 16 couleurs, auteur/étiquette/émoji, commentaire, verrou, `⋮` ; sans `Interligne`).
- P-2: WHEN une forme est sélectionnée, Mira shall afficher la barre Forme Miro exacte sans « Convertir en » (icône forme active, police sans `Aa`, taille+presets, `B̲`/align/hauteur/liste/lien, `A̲` indépendant, surligneur, `◌` bordure, 24 couleurs dont transparent, commentaire, verrou, `⋮` dans la pilule).
- P-3: WHEN l'utilisateur change un post-it carré⇄large ou `S`/`M`/`L`, Mira shall conserver le type post-it et sa barre, persister les dimensions, préserver le ratio au resize et supporter Ctrl+Z/Y.
- P-4: WHEN l'utilisateur convertit entre Post-it, Forme et Texte via « Autres formes », Mira shall créer le vrai type cible avec sa barre, marquer l'entrée active et préserver contenu, police et taille au reload.
- P-5: WHEN un popover ou le menu `⋮` est ouvert, Mira shall l'ancrer près de son bouton dans le cadre visible sans superposition.
- P-6: IF l'élément est verrouillé ou protégé THEN Mira shall désactiver tous les contrôles de modification et empêcher l'ouverture des popovers.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

- Palette Miro live exacte (24 couleurs Forme, 23 sans `'transparent'` pour Texte `A̲`) : `'transparent'`, `#fff6b6`, `#ffdc4a`, `#af7e04`, `#ffffff`, `#f8d3af`, `#fe9f4d`, `#9b4a08`, `#e7e7e7`, `#ffc6c6`, `#ff6464`, `#bd0a0a`, `#b0b0b0`, `#adf0c7`, `#2dc75c`, `#067429`, `#595959`, `#c6dcff`, `#659df2`, `#305bab`, `#1a1a1a`, `#dedaff`, `#8f7fee`, `#6631d7`.
- Les contrôles sans moteur (`B̲`, alignement, hauteur de ligne, liste, lien, surligneur, bordure `◌`, auteur, étiquette, émoji, commentaire, `Carte`) restent `disabled` « bientôt » (REQ-05) en attendant S7/S8/S9.

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TS, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts sans régression

**Manual checks (if no CLI):**
- Vérifier en direct dans le navigateur sur `http://localhost:3000` (captures visuelles réelles) les deux barres Post-it et Forme, la grille « Autres formes », `S/M/L`, `Taille`, `Police`, `A̲`, `Remplissage` et le menu `⋮` face aux captures Miro.
