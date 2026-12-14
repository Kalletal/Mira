---
title: 'Corrections visuelles et fonctionnelles de tous les menus de la barre post-it'
type: bugfix
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: 'f9855502cbb5bb697cf67a9d1f9f8b4a69f97494'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/server/elements-routes.ts
  - app/web/src/selection.ts
  - app/web/src/components/ToolRail.tsx
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/epic-toolbar-contextuel-element/releves-live/parite-menus-postit-2026-12-14.md
  - _bmad-output/epic-toolbar-contextuel-element/releves-live/regle-dist-web-et-parite-menu-police-2026-12-14.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** L'audit visuel et fonctionnel complet des 14 menus de la barre post-it a révélé : (1) un cadre bleu autour des boutons actifs/focalisés du menu « Autres formes » ; (2) des paddings/espacements incohérents d'un popover à l'autre (plus des classes CSS manquantes écrasant les puces de suppression d'étiquette et le bouton d'envoi commentaire) ; (3) un point `•` non supprimable et un déplacement du texte à l'augmentation/diminution de taille causés par la boucle cassée de `barListSet`, le centrage flex rigide et le clipping `overflow: hidden` ; (4) un saut de position et la perte complète des styles (gras/italique/souligné/barré/alignement/vAlign) lors du passage en édition `<textarea>` ; (5) un alignement horizontal et vertical inopérant (`justify-content: center` + `before='left'` + `.sticky-content` en `position: absolute`) ; (6) un menu Liste non ancré, jamais refermé et bloqué en boucle sur la liste numérotée ; (7) un lien posé totalement incliquable (`<a>` de `0×0px` autour d'un span `pointer-events: none`), sans normalisation d'URL, et « Copier le lien » désactivé dans `⋮` ; (8) plusieurs défauts annexes détectés sur les autres menus (preset taille `4` clampé à `8`, auteur inopérant sur post-it sans `author`, recherche émoji qui ne filtre rien et bloque `Échap`, `+` couleur perso qui n'applique pas la couleur + ✓ invisible sur noir + palettes ToolRail/barre désynchronisées, commentaire coupé hors bord droit du viewport, déverrouillage `protected` inopérant via `⋮` et `clear-content` actif sous verrou).

**Approach:** Corriger systématiquement le rendu, l'édition, les handlers et le CSS des 14 menus de la barre post-it, uniformiser les paddings/espacements et états actifs sur une échelle cohérente inspirée de Miro sans cadre bleu sur « Autres formes », puis couvrir **chaque menu** par des tests fonctionnels E2E + une vérification visuelle en direct après `npm run build` (et redémarrage serveur pour les champs serveur `6e929ff` / `MIN_FONT_SIZE`).

**Success signal:** Tous les 14 menus de la barre post-it passent les tests fonctionnels (styles B/I/U/S conservés en édition sans saut de texte, alignements 2×3 effectifs, puces & numérotation propres sans point fantôme, lien cliquable + Copier le lien opérationnel, taille 4..64, S/M/L, couleur/perso, auteur, étiquette, recherche émoji, commentaire borné dans l'écran, verrou/déverrouillage), sans cadre bleu sur « Autres formes » et avec des paddings équilibrés et uniformes.

## Boundaries & Constraints

**Always:** Conserver l'absence définitive de « Convertir en » ; préserver les verrous/protections E02 et la matrice serveur (refus 403 autrui intact) ; préserver `viewport.ts` et les gestes canvas ; reconstruire `app/dist/web` (`cd app && npm run build`) avant toute vérification visuelle.

**Never:** Ne pas casser les variantes Forme, Texte, Cadre ou Multi-sélection ; ne pas injecter de HTML brut dans le contenu (chaîne plate React uniquement) ; ne pas supprimer de tests de régression existants (`pilule-regression.spec.ts`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| F-1 | VISUAL « Autres formes » & paddings uniformes | Ouverture de chacun des popovers de la barre post-it | Aucun `outline` bleu sur les boutons de « Autres formes » (fond discret actif) ; paddings/rayons/gaps homogènes et aérés façon Miro ; états actifs visibles (`.is-active`/`.active`) | Aucune erreur |
| F-2 | EDIT parité affichage ⇄ `<textarea>` & taille | Post-it avec Gras+Italique+Souligné+Barré + alignement ; changement de taille `4..64` puis double-clic | Texte stable (pas de saut vertical/horizontal, pas de clipping négatif en haut, pas de point `•` fantôme) ; l'édition `<textarea>` conserve tous les styles et la même position | Hors bornes `[4,96]` clampé |
| F-3 | ALIGN horizontal & vertical (2×3) | Clic Gauche / Centre / Droite et Haut / Milieu / Bas sur un post-it | Le bloc texte se déplace réellement à gauche/centre/droite et haut/milieu/bas ; persiste au reload ; Ctrl+Z rétablit (y compris `vAlign: null`) | Aucune erreur |
| F-4 | LISTES puces `•` et numérotée `1.` | Ouverture menu Liste, clic `•`, puis `1.`, puis reclic `1.` | Popover ancré sous le bouton Liste, se ferme au clic/scrim/Échap ; `•` pose puces, `1.` pose `1. 2.`, reclic retire proprement la liste (zéro point non supprimable résiduel) | Aucune erreur |
| F-5 | LIEN barre + « Copier le lien » (`⋮`) | Saisie `example.com` ou `https://example.com` + Appliquer ; clic sur le lien ; clic `⋮` → « Copier le lien » | URL normalisée `https://`, lien cliquable réel (box > 0×0, ouvre nouvel onglet sans être avalé par drag) + bouton Retirer ; « Copier le lien » actif copie l'URL d'élément + toast | URL non-http (`javascript:`) refusée avec erreur visible |
| F-6 | AUTRES MENUS (auteur, émoji, couleur+, taille 4, étiquette, commentaire, verrou) | Test fonctionnel de chaque menu restant sur un post-it | `Auteur` affiche/masque le pseudo ; `Émoji` filtre la recherche et ferme sur `Échap` ; `+` applique immédiatement la couleur perso + ✓ lisible sur noir ; taille `4` persistée ; chips étiquette lisibles ; commentaire borné dans le viewport ; `⋮` affiche « Déverrouiller » et lève son propre verrou simple/protégé | Verrou protégé autrui : contrôles coupés + 403 |

</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts` -- Abaisser `MIN_FONT_SIZE` de `8` à `4` (L157) pour aligner serveur et preset taille `4` ; garder toute validation existante (`underline`/`strikethrough`/`vAlign`/`orderedList`/`hideAuthor`/`linkUrl`) intacte.
- `app/web/src/selection.ts` -- Aligner `MIN_FONT_SIZE = 4` (`planFontSizeStep`, L1362/1488) ; ajouter `'copy-link'` et `'link'` à `WIRED_ENTRIES` (`planContextMenu`, L1062) ; désactiver `clear-content` si `lockLevel !== 'none'` (L1082-1089) ; libellé dynamique `'Déverrouiller'` sur l'entrée `lock` quand déverrouillable. Exporter `MIRO_STICKY_PALETTE` (16 teintes Miro exactes) comme source unique partagée avec `ToolRail.tsx`.
- `app/web/src/components/ToolRail.tsx` -- Consommer `MIRO_STICKY_PALETTE` pour `STICKY_COLORS` (L23-31) afin que les post-its posés matchent l'état actif de la palette barre.
- `app/web/src/components/SelectionActionBar.tsx` --
  - **Liste (`bullets`)** : ajouter `bulletsPopRef`, ancrer via `paintAnchoredPopover(bulletsPopRef.current, '.sticky-bar [data-control="bullets"]')` dans `place()`, ajouter `setBulletsOpen(false)` dans `closeAllPopovers()` et `bulletsOpen` dans `onPillEscape` + `anyPopoverOpen`.
  - **Alignement & Styles** : `monoAlign` défaut `'center'` sur sticky/shape (L1007-1008), `monoVAlign` défaut `'middle'` ; inclure `underline || strikethrough` dans `is-active` de `text-style` (L1073/1208/1390).
  - **Lien & `⋮` Copier le lien** : normaliser `example.com` → `https://example.com` avant `onLinkSet`, afficher erreur inline si protocole interdit (sans fermer), ajouter bouton « Retirer » si lien existant ; câbler `copy-link` (`onMenuCopyLink`) et `link` (ouvre le popover Lien) dans `runWiredEntry`.
  - **Couleur perso `+`** : appeler `onColor(value)` à la sélection ; couleur de la coche ✓ calculée par luminance (`#ffffff` sur teintes sombres comme `#1a1a1a`, `#1a1a1a` sur claires).
  - **Émoji** : filtrer réellement les sections/émojis par mots-clés FR/EN selon `emojiQuery` (message « Aucun résultat » si vide) ; laisser `Escape` remonter ; réinitialiser `emojiQuery` à la fermeture.
  - **Verrou `⋮`** : afficher `'Déverrouiller'` quand l'élément est déjà verrouillé et déverrouillable.
- `app/web/src/views/CanvasBoard.tsx` --
  - **`formattedContentNode` & édition `<textarea>` (L33-66, L4798-4920, L5016-5071)** : passer `formattedContentStyle` complet au `<textarea rows={1}>` dans un wrapper `sticky-edit-wrap` / `shape-edit-wrap` partageant exactement le layout flex `align`/`vAlign` du mode lecture (zéro saut, zéro perte de style) ; placer le lien `<a className="content-link">` **à l'intérieur** de `.sticky-content` (`pointer-events: auto`, `onPointerDown` stopPropagation) pour qu'il soit réellement cliquable sans bloquer le drag hors texte ; supporter `vAlign` directement sur `.sticky-content` / `.shape-content` (`flex-start` / `safe center` / `flex-end`) et `width: 100%` sur le bloc texte interne pour que `text-align: left/center/right` déplace réellement le texte.
  - **Handlers** : corriger `barAlignSet` (défaut `'center'` sur sticky/shape), `barVAlignSet` (undo `before` = `null`, jamais `undefined`), `barListSet` (`ordered` → `{ bullets: false, orderedList: !wasOrdered }`), `barToggleHideAuthor` (si `payload.author` absent, attribuer `pseudo` + `hideAuthor: false` au 1er clic, puis basculer `hideAuthor` ensuite), `barLock` (autoriser la levée de son propre verrou `protected`), `barCopyLink` (copier l'URL profonde de l'élément dans le presse-papiers + toast confirmé), et clamper `.comment-composer` / `.comment-thread` dans le viewport `.canvas-container`.
- `app/web/src/styles.css` --
  - Retirer `outline: 2px solid var(--color-primary)` de `.shape-grid-popover .shape-grid-option.active` (remplacer par fond discret `var(--color-surface-sunken)`) et neutraliser le cadre bleu de clic sur `.shape-grid-popover button:focus:not(:focus-visible)` / `.shape-grid-option:focus-visible`.
  - Uniformiser les paddings/gaps/rayons de tous les popovers de la barre (échelle homogène Miro) ; ajouter `.sticky-ctl.is-active`, `.format-style-glyph-option.active`, `.format-align-icon.active`, `.format-style-option` ; remplacer `--color-surface` par `--color-surface-base` ; `flex-wrap: wrap` sur `.format-palette-custom-row` et `.format-tag-popover` ; corriger `.comment-composer-input` (`padding: 2px 6px`) et exclure `.comment-composer-send` du reset `button:not(...)` (L295) ; remplacer le centrage `top:50%; translate:-50% -50%; width:max-content` de `textarea.sticky-content-input` par un remplissage fluide dans `.sticky-edit-wrap` aligné sur `.sticky-content`.
- `app/server/tests/elements.test.ts` + `app/web/tests/selection.test.ts` + `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Aligner les tests `MIN_FONT_SIZE=4` / palettes / `copy-link` et ajouter une suite E2E couvrant **tous les 14 menus** (F-1 à F-6).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/elements-routes.ts` + `app/server/tests/elements.test.ts` -- passer `MIN_FONT_SIZE` à `4` et couvrir les champs de formatage/conversion -- aligne le serveur sur le preset taille `4` et fige les contrats API.
- [x] `app/web/src/selection.ts` + `app/web/src/components/ToolRail.tsx` + `app/web/tests/selection.test.ts` -- partager `MIRO_STICKY_PALETTE`, passer `MIN_FONT_SIZE` à `4`, câbler `copy-link`/`link` et couper `clear-content` sous verrou -- unifie les registres et palettes.
- [x] `app/web/src/components/SelectionActionBar.tsx` + `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- corriger cadre bleu, paddings uniformes Miro, parité édition `<textarea>`/affichage, alignements 2×3, listes `•`/`1.`, lien cliquable + Copier le lien, couleur `+`/✓, auteur, recherche émoji, clamping commentaire et déverrouillage `⋮` -- résout l'ensemble des bugs visuels et fonctionnels.
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- ajouter les tests fonctionnels complets de tous les menus de la barre post-it (F-1 à F-6) et exécuter `npm run build` + vérif visuelle en direct -- verrouille chaque menu contre toute régression.

**Acceptance Criteria:**
- F-1: WHEN le menu « Autres formes » ou tout autre menu de la barre post-it est ouvert, Mira shall n'afficher aucun cadre bleu autour des boutons de « Autres formes » et appliquer des paddings, rayons et espacements équilibrés et uniformes à la Miro.
- F-2: WHEN la taille du texte d'un post-it varie (`4` à `64`) ou que l'utilisateur double-clique pour éditer/sélectionner le texte, Mira shall maintenir la position du texte sans saut ni point fantôme non supprimable et préserver tous les styles (`B/I/U/S`, alignement, police, taille) pendant l'édition.
- F-3: WHEN l'utilisateur actionne l'alignement horizontal (`Gauche`/`Centre`/`Droite`) ou vertical (`Haut`/`Milieu`/`Bas`), Mira shall déplacer réellement le texte dans le post-it, persister l'état au rechargement et le rendre annulable.
- F-4: WHEN l'utilisateur ouvre le menu Liste et active ou désactive les puces (`•`) ou la liste numérotée (`1.`), Mira shall ancrer le menu sous son bouton, le refermer proprement et appliquer/retirer la liste sans résidu.
- F-5: WHEN l'utilisateur applique un lien depuis la barre ou clique « Copier le lien » dans `⋮`, Mira shall rendre le lien réellement cliquable sur le post-it (avec option Retirer) et copier le lien de l'élément avec confirmation.
- F-6: WHEN l'utilisateur utilise Auteur, Étiquette, Recherche Émoji, Couleur personnalisée `+`, Commentaire et Verrouiller/Déverrouiller, Mira shall exécuter chaque action sans bug visuel ni débordement hors écran.

## Implementation Notes

- `app/web/src/App.tsx` : regex `BOARD_ROUTE` élargie (`/^#\/board\/([^?#]+)(?:\?.*)?$/`) pour que les liens profonds copiés par `⋮` → « Copier le lien » (`#/board/<id>?element=<elId>`) ouvrent directement le tableau.
- `app/web/src/api.ts` : `ElementPayload.vAlign` autorise `null` pour l'annulation propre (`Ctrl+Z` vers absence de champ).
- `app/web/src/components/SelectionActionBar.tsx` : gestionnaire `Escape` en capture sur `window` tant qu'une couche (popover ou menu `⋮`) est ouverte afin qu'une suppression de puce d'étiquette retirant le nœud focalisé ne désélectionne pas le post-it au `Escape` suivant.
- `app/web/src/views/CanvasBoard.tsx` : réplication de `textDecoration` sur `.content-text-block` en plus du conteneur flex `.sticky-content`/`.shape-content` (spec CSS Text Decoration sur flex items) et contraste adaptatif de `.sticky-meta` sur post-it sombre (`#1a1a1a`).
- Vérification visuelle par captures headless réelles des 14 menus + édition `<textarea>` + pastille noire `#1a1a1a` + commentaire borné effectuée après `cd app && npm run build` (un débordement mineur du bouton « Retirer » dans le popover Lien a été détecté visuellement puis corrigé via `max-width: min(440px, calc(100vw - 24px))` et re-capturé).

## Plan Change Log

## Review Triage Log

| # | Location | Verdict | Route | Evidence |
|---|----------|---------|-------|----------|
| 1 | `app/web/src/styles.css:1645-1657`, `1815-1819`, `app/web/src/components/SelectionActionBar.tsx:2483-2492` | `medium` | `patch` | Vérifié : `.sticky-ctl.format-style-option` (`width: auto; white-space: nowrap`) sur `[data-stroke-none]` dans la grille 4 colonnes `.format-stroke-popover` n'a pas `grid-column: 1 / -1`, provoquant un débordement sur les 3 premières pastilles de bordure Forme et un décalage de grille. |
| 2 | `app/web/src/components/SelectionActionBar.tsx:2092-2101`, `app/web/src/views/CanvasBoard.tsx:872-898` | `high` | `patch` | Vérifié : `onChange` React sur `<input type="color">` mappe l'évènement natif `input` continu pendant le glisser, inondant `mutateReserved` (`reservePendingRef` → toasts « Une réservation est déjà en cours. » + risque de perte de la couleur finale) et enregistrant les teintes intermédiaires ; `.slice(0, 12)` jette les nouvelles couleurs au-delà de 12. |
| 3 | `app/web/src/views/CanvasBoard.tsx:76-87`, `2735-2743` | `medium` | `patch` | Vérifié : `<a className="content-link">` fait `event.stopPropagation()` inconditionnellement sur `onPointerDown`, avalant le pan clic droit/central, Espace/mode Hand et la pose d'un outil armé démarrés sur le texte d'un lien. |
| 4 | `app/web/src/components/SelectionActionBar.tsx:819-953`, `741`, `1810-1827` | `medium` | `patch` | Vérifié : le listener capture `window` `Escape` n'est filtré que sur `anyLayerOpen` ; quand `hiddenByPan` ou `renderCollapsed` masque/démonte la pilule sans fermer les popovers, `Escape` est intercepté avant les éditeurs ou le board. |
| 5 | `app/web/src/components/SelectionActionBar.tsx:137-157` | `medium` | `patch` | Vérifié : `normalizeLinkInput` considère `localhost:3000` et `example.com:8080/page` comme des schémas interdits (`hasScheme` matche `localhost:` / `example.com:`) malgré l'autorisation explicite de `localhost`. |
| 6 | `app/web/src/styles.css:116-125`, `4455-4470` | `medium` | `patch` | Vérifié : `.comment-composer-send` utilise `background: var(--color-primary)` avec `color: var(--color-surface-base)` sans figurer dans le bloc `[data-theme='dark']` (`color: var(--color-ink-on-dark)`), rendant la flèche `↑` gris foncé sur bleu en thème sombre. |
| 7 | `app/web/src/components/SelectionActionBar.tsx:129-131`, `2614-2627` | `low` | `patch` | Vérifié : `normalizeSearch` ne plie pas les ligatures `œ`/`æ` (`cœur` ne matche pas `coeur` dans `Personnes` et matche le titre `Gestes & cœurs` pour tous ses 34 items). |

## Design Notes

- **Uniformisation des popovers (Miro)** : règle partagée sur `.sticky-color-popover` et ses variantes — même rayon `--radius-lg` (12px), padding `6px` pour les barres d'icônes/listes courtes (`B/I/U/S`, Alignement 2×3, Liste `•/1.`, S/M/L, Taille, Police) et `10px 12px` pour les panneaux structurés (Autres formes, Lien, Étiquette, Couleur, Émoji), gap cohérent `4px` / `6px`, boutons `32×32px` ou `h: 30px` aérés sans collage aux bordures.
- **Édition sans saut (`sticky-edit-wrap`)** : même géométrie `position: absolute; inset: 0; padding: 8%; display: flex; flex-direction: column; justify-content: <vAlign>;` que `.sticky-content`, avec `<textarea rows={1}>` à `width: 100%` et exactement le même `formattedContentStyle` (gras, italique, souligné, barré, alignement, police, taille, hauteur de ligne).
- **Auteur non intrusif** : un post-it nouvellement posé reste visuellement vierge (pas de `.sticky-meta` inattendue), mais le 1er clic sur le bouton Auteur attribue le pseudo courant et affiche la puce auteur ; les clics suivants basculent `hideAuthor` entre visible et masqué.

## Verification

**Commands:**
- `cd app && npm run typecheck && npm run build && npm test` -- expected: 0 erreur TS, `dist/web` reconstruit, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts (incluant la matrice fonctionnelle complète F-1 à F-6)

**Manual checks (if no CLI):**
- Après `cd app && npm run build` (et redémarrage serveur si nécessaire pour les champs serveur), inspecter en direct dans le navigateur tous les 14 menus de la barre post-it sur `http://localhost:3000` (captures visuelles réelles) pour confirmer l'absence de cadre bleu, l'uniformité des paddings et le bon fonctionnement de chaque menu.
