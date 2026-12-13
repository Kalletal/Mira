---
title: 'Parité complète Miro des barres Post-it et Forme (hors « Convertir en ») et menu « Autres formes »'
type: feature
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: '556828c6dbf6c21d4de63f0d80dff804360e0ade'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: ['quick']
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

**Never:** Jamais de « Convertir en » ni de 2e bouton de forme ; jamais de conversion sur `image`/`emoji`/`frame` ; ne pas régresser Texte/Cadre/Multi-sélection. **(Renégocié par le demandeur 2026-12-13 — « je veux que tout soit implémenté », « tout d'un coup toi-même, le visu et le fonctionnement »)** AUCUN contrôle grisé ni « bientôt » ne subsiste dans les deux barres : TOUTES les entrées sont fonctionnelles (formatage gras/italique, alignement, hauteur de ligne, listes, liens, surlignage, bordure, auteur, étiquettes, émoji intégré, fil de commentaires). L'implémentation est écrite par l'agent principal dans sa session (directive humaine du 2026-12-13), la revue quick + sous-agent épinglé restent obligatoires.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| P-1 | HAPPY_PATH barre Post-it | Post-it sélectionné | Ordre exact Miro sans « Convertir en » (icône post-it, `Aa`, taille+presets, `B̲`/align/liste/lien, `S/M/L`, couleur 16, auteur/étiquette/émoji, commentaire, verrou, `⋮` ; sans `Interligne`) | Aucune erreur |
| P-2 | HAPPY_PATH barre Forme + `textColor`/fill | Forme sélectionnée | Ordre exact Miro (icône forme, police sans `Aa`, taille+presets, `B̲`/align/hauteur/liste/lien, `A̲` `textColor` 23 couleurs, surligneur, `◌` bordure, remplissage 24 couleurs dont `transparent`, commentaire, verrou, `⋮` dans la pilule) | `textColor` invalide → 400 nommé |
| P-3 | HAPPY_PATH Post-it carré⇄large & S/M/L | Post-it, clic `Pense-bête large` ou `S`/`L` | Reste `type:'sticky'`, `w`/`h` mis à jour + undo/redo + persisté, icône gauche suit, resize garde le ratio | Aucune erreur |
| P-4 | HAPPY_PATH conversions | Post-it ⇄ Forme ⇄ Texte via « Autres formes » | `T` → `text` (`w/h:null`, `#1f2328`) ; `Pense-bête carré/large` → `sticky` (200×200 / 300×180, couleur portée ou `#fff7ad`) ; forme → `shape` (couleur post-it portée, texte→`#ffffff`) ; `content`/`fontFamily`/`fontSize` persistés ; `Carte` disabled | Hors matrice → 400 nommé |
| P-5 | LAYOUT pilule, `⋮` & popovers | Forme/post-it en 1280×720 | `⋮` dans `.selection-pill` ; menu `⋮` à droite si place sinon près de `⋮` ; popovers ancrés sous leur bouton et mutuellement exclusifs | Aucune erreur |
| P-6 | LOCK_CASE verrou E02 | Post-it/forme verrouillé ou protégé | Contrôles de modification désactivés, aucun popover ouvert, 403 serveur inchangé | Pipeline E02 inchangé |
| P-7 | Renégociation — formatage posé fonctionnel | Sélection post-it/forme/texte ; clics `B̲`/italique, alignement, hauteur de ligne, puces, lien, surligneur (forme), bordure (forme) | Payload persisté (`bold`/`italic`/`align`/`lineHeight`/`bullets`/`linkUrl`/`textHighlight`/`strokeColor`), rendu immédiat, Ctrl+Z/Y, survit au reload ; AUCUNE entrée « bientôt » dans les deux barres (hors verrous E02) | URL invalide → refus nommé, pas de mutation |
| P-8 | Renégociation — sticky auteur/étiquettes/émoji/commentaire | Post-it sélectionné : menu Auteur, Étiquette + saisie, émoji inséré dans le texte, commentaire posé | `author` / `tags[]` / contenu étendu d'émoji / `comments[]` persistés et rendus ; commentaires listés au rechargement | Pseudo inconnu → refus nommé serveur |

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

**Renégociation 2026-12-13 — tâches additionnelles (tout fonctionnel, écrites par l'agent principal) :**

- [x] `app/server/elements-routes.ts` + `app/web/src/api.ts` + tests serveur -- valider/fusionner les nouveaux champs payload (`bold`, `italic`, `align`, `lineHeight`, `bullets`, `linkUrl`, `textHighlight`, `strokeColor`, `author`, `tags`) selon le type ; refus nommés (URL, pseudo, hex). COMMENTAIRES : réutilisation du moteur E03/S3 existant (`comments-routes.ts`), PAS de champ payload — écart assumé en Design Notes.
- [x] Rendus `CanvasBoard.tsx` + `styles.css` -- appliquer les formats au contenu des trois types ; chips auteur/étiquettes (`.sticky-meta`) ; composer commentaires ancré sur l'élément (`setCommentDraft`).
- [x] `SelectionActionBar.tsx` + `selection.ts` -- câbler TOUTES les entrées restantes et supprimer toute branche « bientôt » des TROIS barres (link avec mini-saisie d'URL ; émoji = popup 16 fréquents insérés en fin de contenu, v1 fonctionnelle). Entrée « Opacité et remplissage » RETIRÉE de la barre texte (inexistante chez Miro pour une boîte texte).
- [x] Tests E2E P-7/P-8 + purge des assertions « bientôt » -- preuve bout-en-bout zéro grisé : `pilule-contextuelle` 38/38, `pilule-regression` 9/9 ; unitaires 474/474 (dont 6 nouveaux tests serveur P-7/P-8).

**Execution:**
- [x] `app/server/elements-routes.ts` + `app/web/src/api.ts` + `app/server/tests/elements.test.ts` -- ajouter `textColor` et `transparent` sur `shape`, préserver `fontFamily`/`fontSize` et `STICKY_DEFAULTS` sur conversion `PATCH` -- fiabilise le modèle serveur.
- [x] `app/web/src/selection.ts` + `app/web/tests/selection.test.ts` -- définir `SWITCH_TYPE_OPTIONS`, palettes Miro, registres Post-it/Forme, `S/M/L`, `FONT_SIZE_PRESETS`, `currentTextColor` et ratio resize post-it -- fige la logique pure testable.
- [x] `app/web/src/components/ToolRail.tsx` + `app/web/src/components/SelectionActionBar.tsx` + `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- implémenter les barres Miro, popovers ancrés/exclusifs, `barSwitchType`, `S/M/L`, `A̲`/remplissage et correctifs layout (`max-content`, menu `⋮`) -- livre la parité complète.
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- aligner les specs et couvrir P-1 à P-6 (y compris géométrie `⋮` et menu `⋮`) -- vérifie bout-en-bout sans régression (38/38 ; les 9 cas cassés par la session parallèle au HEAD ont été réalignés — miroirs littéraux + contrat « vrais types »).

**Acceptance Criteria:**
- P-1: WHEN un post-it est sélectionné, Mira shall afficher la barre Post-it Miro exacte sans « Convertir en » (icône post-it, `Aa`, taille+presets, `B̲`/align/liste/lien, `S/M/L`, 16 couleurs, auteur/étiquette/émoji, commentaire, verrou, `⋮` ; sans `Interligne`).
- P-2: WHEN une forme est sélectionnée, Mira shall afficher la barre Forme Miro exacte sans « Convertir en » (icône forme active, police sans `Aa`, taille+presets, `B̲`/align/hauteur/liste/lien, `A̲` indépendant, surligneur, `◌` bordure, 24 couleurs dont transparent, commentaire, verrou, `⋮` dans la pilule).
- P-3: WHEN l'utilisateur change un post-it carré⇄large ou `S`/`M`/`L`, Mira shall conserver le type post-it et sa barre, persister les dimensions, préserver le ratio au resize et supporter Ctrl+Z/Y.
- P-4: WHEN l'utilisateur convertit entre Post-it, Forme et Texte via « Autres formes », Mira shall créer le vrai type cible avec sa barre, marquer l'entrée active et préserver contenu, police et taille au reload.
- P-5: WHEN un popover ou le menu `⋮` est ouvert, Mira shall l'ancrer près de son bouton dans le cadre visible sans superposition.
- P-6: IF l'élément est verrouillé ou protégé THEN Mira shall désactiver tous les contrôles de modification et empêcher l'ouverture des popovers.

## Implementation Notes

- Audit 2026-12-13 (reprise post-commit `a209620`) : le WIP couvre déjà la majeure partie de la portée initiale — registres Miro (`SWITCH_TYPE_OPTIONS`, presets, palettes), handlers `barSwitchType`/`barFontSizeSet`/`barStickySize`/`barShapeTextColor`, serveur `textColor`+`transparent`, E2E 38/38 verts. Débranchés (« bientôt ») : text-style, align, bullets, link, author, tag, emoji, comment sur Post-it ; + line-height, highlight, stroke-style sur Forme.
- Directive humaine 2026-12-13 (« Non, tu fais tout d'un coup toi-même, le visu et le fonctionnement. ») : l'agent principal implémente DIRECTEMENT — dérogation humaine explicite à la délégation step-03 ; revue quick + sous-agent épinglé maintenue en step-04.
- Computer-use Linux : extension installée mais rechargement GNOME requis + captures bloquées côté session — analyse live Miro remise au re-login du demandeur ; l'implémentation s'appuie sur les captures repo (`miro-menu-formes-*-2026-12-13.png`, barres `-2026-12-12.png`) et la validation E2E headless.

## Plan Change Log

- 2026-12-13 (agent principal, step-03) — Second passage variante TEXTE : `TEXT_WIRED_CONTROLS` étendu à la rangée ENTIÈRE ; entrée `fill` retiré du registre texte et de ses filets (`TEXT_BAR_SEPARATORS_AFTER` = font-size/line-height/link) ; branches câblées bold/align/bullets/line-height/link/highlight/comment dans `renderTextControl` via les helpers partagés (popovers mutuellement exclusifs, ancrés sous le déclencheur). Specs réalignées : miroir `TEXT_ROW_MIRROR` sans « fill »+« sep », compteur de filets 4→3, test « REQ-05 grisées texte » remplacé par « P-7 zéro grisé + clic fonctionnel (bold persisté) ». Correction annexe : assertion Playwright à 2 arguments invalide en spec E2E (typecheck).
- 2026-12-13 (agent principal, step-04 post-revue) — Lot correctifs revue quick : surligneur câblé sur les TROIS types côté client ; Échap ferme tous les popovers format (+ champs link/auteur/étiquette : Échap laisse remonter) ; classe z-index étendue aux popovers format ; `textColor: null` = retrait serveur (undo d'un geste A̲ initial restaure l'ABSENCE, retour à l'encre automatique) ; conversion inter-types PORTE le format posé ; doublons d'étiquettes refusés (serveur nommé + client) ; bordure ◌ suit la SILHOUETTE des polygones via tracé SVG `non-scaling-stroke` au-dessus de la peinture.

## Review Triage Log

Revue quick exécutée par sous-agent épinglé Qwen4 (session `caf958d9`, modèle local exigé par la politique sous-agents) sur le diff complet baseline→arbre. Triage agent principal, claim par claim dans le code :

| # | Finding du relecteur | Verdict | Preuve / action |
|---|---|---|---|
| 1 | Surligneur barre texte câblé mais inerte (`barHighlightSet` early-return hors shape) — geste muet P-7 | **medium, RÉEL** | Vérifié : garde `type !== 'shape'` bien présente côté client alors que serveur accepte les 3 types. PATCHÉ : la garde couvre text/shape/sticky ; suite E2E verte. |
| 2 | Échap ne ferme pas les popovers format + piège clavier dans les champs de saisie | **medium, RÉEL** | `anyOpen` testait seulement les 8 drapeaux historiques ; stopPropagation des inputs avalait Échap. PATCHÉ : 9 nouvelles branches nommées avec restitution du focus + passe Échap dans link/auteur/tag. |
| 3 | Bordure ◌ rectangulaire autour des formes polygonales (clip-path enfants) | **medium, RÉEL** | Confirmé : border inline sur le conteneur vs silhouette dans les calques `shape-g-*`. PATCHÉ : tracé SVG silhouette (`SHAPE_TRANSPARENT_POLYGONS`, non-scaling-stroke) au-dessus de la peinture pour les 21 polygones ; bordure CSS conservée aux box nues (rectangle et consorts — exactes). Résiduel assumé : kinds arrondis sans donnée polygonale (card/table/cylinder) gardent la bordure box. |
| 4 | Undo d'un geste A̲ fige une encre DÉRIVÉE (`before = renderedShapeTextColor` peut ne jamais avoir été stockée) | **medium, RÉEL** | Confirmé dans `barShapeTextColor`. PATCHÉ : before = valeur STOCKÉE ou null ; le serveur traite `textColor: null` comme retrait → l'undo restaure l'absence et reluit le suivi automatique. |
| 5 | Classe z-index `.sticky-color-open` absente pour les popovers format (incohérence P-5) | **low→medium, RÉEL** | Confirmé : `anyPopoverOpen` limité aux 8 historiques. PATCHÉ : étendu aux 9 popovers format. |
| 6 | Conversions inter-types jettent en silence le format posé | **maybe-false côté matrice (P-4 gelée ne liste que content/police/taille), RÉEL comme arbitrage** | Relecteur lui-même sans ID tracé littéralement violé. Arbitrage pris : le FORMAT suit désormais la conversion (revalidé champ par champ) ; auteur/étiquettes restent des métadonnées post-it (décision assumée, Design Notes). Test serveur ajouté. |
| 7 | `textColor: null` refusé alors que les champs voisins instaurent « null = retrait » — pas de chemin de retour à l'encre auto | **low→medium, RÉEL comme écart de convention** | PATCHÉ en même temps que #4 : null = retrait serveur, message nommé mis à jour ; test P-2 ajusté. |
| 8 | Doublons d'étiquettes acceptés et rendus (chips ambiguës au retrait) | **low, RÉEL** | Confirmé côté serveur ET composeur. PATCHÉ : refus nommé serveur + garde client (bouton désactivé, saisie ignorée). Test serveur ajouté. |

Aucun finding rejeté comme `false`. Relecture des rapports tronqués via introspection (`read_message`).

## Design Notes

- Palette Miro live exacte (24 couleurs Forme, 23 sans `'transparent'` pour Texte `A̲`) : `'transparent'`, `#fff6b6`, `#ffdc4a`, `#af7e04`, `#ffffff`, `#f8d3af`, `#fe9f4d`, `#9b4a08`, `#e7e7e7`, `#ffc6c6`, `#ff6464`, `#bd0a0a`, `#b0b0b0`, `#adf0c7`, `#2dc75c`, `#067429`, `#595959`, `#c6dcff`, `#659df2`, `#305bab`, `#1a1a1a`, `#dedaff`, `#8f7fee`, `#6631d7`.
- **(Renégociation 2026-12-13)** Moteurs de formatage POSÉs par payload sur les trois types (sticky/texte/forme), appliqués à TOUT le contenu de l'élément, persistés et undoables : `bold`, `italic` (menu Type de texte), `align: left|center|right`, `lineHeight` (menu Interligne/Hauteur de ligne), `bullets` (liste à puces — chaque ligne du contenu porte un marqueur), `linkUrl` (+ linkification contrôlée du rendu, repli texte brut si URL invalide), `textHighlight` ('transparent' ou #rrggbb — surligneur), `strokeColor`/`strokeWidth` (bordure `◌`). Contenu toujours une STRING plate — pas de HTML stocké (pas de risque XSS) ; rendu stylisé par CSS/spans.
- Sticky : `author` (saisi à la main puis validé CONTRE users côté serveur — refus nommé « Auteur inconnu » ; pas de table members/board-side), `tags: string[]` ≤ 12 × ≤ 40 car. (chips ✍️/étiquettes `.sticky-meta` sous le contenu) ; émoji v1 = popup des 16 émojis fréquents INSÉRÉS en fin du contenu (`STICKY_INSERT_EMOJIS`, pas encore le panneau recherche complet) ; commentaires = RÉUTILISATION du moteur E03/S3 existant (table comments + `comments-routes.ts` + composer CanvasBoard via `setCommentDraft`), ancré au coin bas-droit de l'élément — PAS de champ payload (`payload.comments` abandonné, écart assumé vs la note initiale).
- Barre texte : l'entrée « Opacité et remplissage » de la capture 2026-12-12 est RETIRÉE du registre (Miro n'expose pas de remplissage pour une boîte texte) — rangée à DOUZE contrôles, filets après font-size/line-height/link.
- `Carte` : à câbler comme frame-grille légère OU sortie de la grille selon capture live Miro — arbitrage visuel requis (unique disabled toléré jusqu'à décision).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TS, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts sans régression

**Manual checks (if no CLI):**
- Vérifier en direct dans le navigateur sur `http://localhost:3000` (captures visuelles réelles) les deux barres Post-it et Forme, la grille « Autres formes », `S/M/L`, `Taille`, `Police`, `A̲`, `Remplissage` et le menu `⋮` face aux captures Miro.
