# Revue — story « tracé au drag » (commit 5b998fd, build-story2.diff)

Revue par inspection seule, sans contexte préalable. Références : plan figé de la ticket 2
(`_bmad-output/epic-parite-outils-creation/tickets/story-les-formes-se-tracent-au-drag-et-se-posent-d-un-clic-en-fond-plan.md`, REQ-05..REQ-08, INV-1, INV-2, OKR-2).

## 1. Zone tracée perdue lors d'un drag vers le haut/gauche (REQ-06)

**Localisation :** `app/web/src/views/CanvasBoard.tsx:1482` (`onBackgroundEnd`)

**Problème :** Pour un glissement dont le point de relâcher est au-dessus et/ou à gauche du point d'enfoncement, la forme est posée avec le coin haut-gauche brut du geste (`trace.startWX/startWY`) alors que la taille provient du rectangle normalisé — la forme atterrit entièrement ailleurs que la zone tracée et prévisualisée pendant le geste (ex. départ monde (500,500), arrivée (200,350) : aperçu en (200..500, 350..500), pose en (500,500)-(800,650)).

**Preuve vérifiée :** `normalizeRect(...)` n'est appliqué qu'à la taille ; la position passée à `placeShapeAt` est `{ x: trace.startWX, y: trace.startWY }`, alors que la prévisualisation live (`onPointerMove` L1440 et calque monde ~L2450) peint le rectangle normalisé — et le POST serveur stocke `body.x/body.y` tels quels comme coin haut-gauche (`app/server/elements-routes.ts`, INSERT). Le marquee, lui, exploite correctement les coins normalisés. Contredit REQ-06 « pose exactement à cette taille », l'étape 2 du test manuel réécrit et OKR-2 (colonnes de grid traçables depuis n'importe quelle direction).

## 2. Texte interne invisible dans les formes legacy à fond sombre (INV-1, éléments existants)

**Localisation :** `app/web/src/views/CanvasBoard.tsx:~2758` (`ElementView`, rendu forme `shape-content`) + `app/web/src/styles.css:~1249` (`.shape-content, .shape-content-input { color: #1f2328 }`)

**Problème :** L'encre du texte interne des formes est figée en sombre (`#1f2328`) ; or les formes E02 posées sans couleur explicite portent un REMPLISSAGE stocké `DEFAULT_COLOR = '#1f2328'` (sombre). Double-cliquer une de ces formes héritées pour éditer son texte interne produit un encre sombre sur fond sombre — illisible.

**Preuve vérifiée :** `validatePayload` fait `merged.color ??= DEFAULT_COLOR` avec `DEFAULT_COLOR = '#1f2328' // encre` utilisé comme remplissage (`app/server/elements-routes.ts:50, ~145`) ; l'ancien rendu peignait le conteneur avec `payload.color`. Le fallback client `?? SHAPE_PLACE_COLOR` (blanc) ne couvre jamais ce cas puisque le serveur garantit toujours une couleur stockée. Les Design Notes assument l'encre sombre « lisible sur le fond blanc » sans traiter les fonds sombres hérités — or INV-1 protège le rendu des éléments existants.

## 3. Vignettes de tuiles quasi vides pour les formes désormais posées en blanc

**Localisation :** `app/web/src/views/CanvasBoard.tsx:132` (`SHAPE_PLACE_COLOR`) vs `app/web/src/boardThumbArt.ts:~107` et `app/web/src/components/ThumbnailArt.tsx:20`

**Problème :** Tous les posages de forme envoient maintenant `color:'#ffffff'`, donc toute vignette (tuiles récents) d'un board riche en formes — exactement les boards « grid hebdo » d'OKR-2 — rend des rectangles blancs sur fond pastel, quasi invisibles. Auparavant une shape sans couleur explicite était stockée encre sombre et restait visible dans la vignette.

**Preuve vérifiée :** `thumbnailShapes` peint avec `const fill = el.payload.color ?? DEFAULT_INK` et `ZoneThumbArt` dessine un fond pastel `var(--tile-art-*)`. La note « rendu de vignette inchangé — schématique » des Implementation Notes est vraie du code de découpe mais pas du résultat : le changement global de couleur de posage modifie bien le rendu des vignettes pour tout contenu neuf.

## 4. Docs manuel non réalignées sur la consommation au relâcher (tâche « table récap alignée »)

**Localisation :** `app/docs/manual-tests.md:381-385` (+ titre L74)

**Problème :** La section REQ-01 héritée énonce toujours que l'outil est « consommé au clic, succès ou refus », y compris pour une forme armée « depuis le fond ET depuis un élément existant » — la story a déplacé la consommation des formes du pointerdown vers la fin de geste (clause Never du plan), donc ce texte contredit le comportement livré ; par ailleurs aucune table récapitulatif Formes/tracé n'a été ajoutée malgré la tâche « table récap alignée », et le titre du document continue d'annoncer ce bloc comme « E02 : TXT-1, SHP-1… » alors que la section SHP-1 a été renommée.

**Preuve vérifiée :** L385 : « l'outil est consommé au clic, succès ou refus » vs `onBackgroundEnd` (CanvasBoard.tsx:1479-1485) qui consomme au relâcher après le geste tracé ; grep du document : aucune ligne de table récap sur les formes ajoutée par le diff (un seul hunk dans manual-tests.md).

## 5. Docstring résiduel : « consommation SYNCHRONE au clic » fausse pour les formes tracées

**Localisation :** `app/web/src/selection.ts:~213` (`pendingToolAfterPlacement`)

**Problème :** Le docstring du pur que la story a déplacé en teste toujours affirme « la consommation est SYNCHRONE au clic, donc un posage REFUSÉ côté serveur (toast nommé INV-2) consomme aussi l'outil » — pour les formes tracées, la consommation a lieu à la fin du geste (relâcher), plus au clic d'enfoncement.

**Preuve vérifiée :** Le diff déplace le corps de la fonction dans selection.ts sans toucher ce docstring ; `onBackgroundEnd` consomme via `pendingToolAfterPlacement(armed)` au pointerup, conformément à la clause Never « ne pas consommer l'outil au ENFONCEMENT ».

## 6. Aucun fichier d'instructions agent présent dans le dépôt (constat de traçabilité)

**Localisation :** racine du dépôt et répertoires touchés par le diff (`app/`, `app/server/`, `app/web/src/`, `_bmad-output/`)

**Problème :** Aucune recherche de `AGENTS.md` / `CLAUDE.md` (ni équivalent) ne retourne de fichier — les règles de revue proviennent exclusivement du plan figé (INV-1/INV-2, clauses Never) et des conventions inline du code existant.

**Preuve vérifiée :** Recherche glob `**/{AGENTS.md,CLAUDE.md}` sur tout le workspace : aucun résultat ; rien dans le diff ne viole de règle issue d'un fichier d'instructions inexistant.

---

## Vérifications négatives notées (rien à signaler)

- INV-1 moteur : pan Espace/H/bouton droit/molette traités AVANT la branche outil (`CanvasBoard.tsx:1377-1385`) ; seuil anti-clic identique au marquee (même formule Manhattan, `MARQUEE_THRESHOLD_PX = 4`, L1438 vs L1456) ; prévisualisation sur calque monde `.world` avec épaisseur écran constante (`1.5 / vpRef.current.scale`) — motif marquee conservé.
- INV-2 : refus serveur → toast nommé, rien ajouté à `elements` côté client, outil consommé identiquement au succès (manuel étape 9) ; bornes serveur intactes — `clampDim(body.w/body.h)` appliqué au POST (`elements-routes.ts:270-271`).
- Bornes gelées : défauts rectangle/ellipse/diamond inchangés dans `SHAPE_DEFAULTS` et re-vérifiés par les tests existants ([elements.test.ts:145-152] attend [180,120]/[150,150]) ; kind invalide (`hexagone`) toujours refusé nommé.
- Raccourcis clavier inchangés : `ARM_SHORTCUTS = { v, h, t, r: rectangle, o: ellipse, d: diamond }` (selection.ts:77) — les 4 nouveaux kinds armables au popover uniquement, comme prévu par le plan.
- Popover REQ-05 : rendu générique des `shapeEntries` → 7 entrées avec icônes et labels FR ; `shapesActive` couvre les 7 via `SHAPE_KINDS.includes(...)` (règle S4 conservée) ; aria-label mis à jour.
- Aucune référence résiduelle à `.diamond-fill` / `.element-ellipse` / `.element-diamond` dans `app/web/src` après le remplacement des classes de rendu.
- Pas de suppression sur contenu vide pour les formes : `commitShapeContent` PATCH sans chemin DELETE (contrairement au texte E02), avec pipeline de réservation `reserveElements`/`releaseElements` identique à `commitText`.
- Multi-pointeur ignoré par design (`event.isPrimary` en tête de `onPointerDown`) — cohérent avec le choix EXPERIENCE.md « tactile/multitouch écarté ».