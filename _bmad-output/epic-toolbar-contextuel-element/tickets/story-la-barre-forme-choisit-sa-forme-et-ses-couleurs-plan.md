---
title: 'La barre forme choisit sa forme et ses couleurs comme Miro'
type: feature
ticket: '4'
created: '2026-12-13'
status: built
baseline_revision: '33c4f76536993c55c1bbbdcea74771d5b4cd4cd9'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-forme-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-09 · REQ-04/09 (sélecteur de forme, couleurs câblées) · REQ-05 · INV-T1 · OKR-2

**Problem:** Une forme sélectionnée affiche encore la rangée plate de swatches inline + contrôles génériques ; Miro affiche au contraire une pilule propre à la forme (`miro-barre-contextuelle-forme`) où le sélecteur ▢ convertit l'élément parmi les 7 formes et repeint via `payload.color`.

**Approach:** Greffer dans la pilule mono une variante forme portant les contrôles de la capture dans l'ordre (registre pur + planner `planShapeBar` dans `selection.ts`, même pattern que S2/S3), étendant le squelette S1 inchangé ; le sélecteur ▢ ouvre un popover listant les 7 `ShapeKind` avec libellés FR du tool-rail et PATCH `{payload:{shape}}` (serveur déjà conforme) ; les pastilles couleur ouvrent le popover PALETTE branché sur `barColor` existant. Les swatches inline mono-shape DISPARAISENT — comme le texte en S3, le mode groupe attend S5.

**Décisions demandeur (2026-12-13, réponse à l'Open Question Q1) :** « Convertir en » est RETIRÉ de la variante forme — ne pas du tout le reprendre (précédent post-it 9e9ac41). Le sélecteur ▢ permet de changer rapidement de forme directement. Les pastilles couleur texte ET remplissage sont câblées via `payload.color` (Mira ne stocke qu'une seule couleur par forme ; l'encre du texte interne s'inverse automatiquement). Police+recherche, taille, type de texte (B/I/U/S), alignements, interligne, liste, lien, surlignage et style/trait/épaisseur restent visibles mais grisés « bientôt » — moteurs sans engine côté Mira aujourd'hui.

## Boundaries & Constraints

**Always:** INV-T1 (rendu canvas, viewport.ts, gestes pointeur et tracé de forme au drag intacts) · squelette S1 partagé inchangé (verrous E02 nommés, Créer un cadre, Supprimer, menu ⋮ — décision Q1=B de S2 étendue à la forme) · pipeline mutation réservée `mutateReserved` + `recordPatchGesture` avant/après pour tout PATCH émis.

**Never:** Toucher `viewport.ts`, le moteur gestures ni le tracé au drag et les 7 `ShapeKind` client/serveur · rien côté serveur (`payload.shape` validé 7 valeurs, `color` hex déjà conformes — elements-routes.ts) · ne PAS réimplémenter « Convertir en » (retiré à la demande du demandeur, ni câblé ni grisé) · ne pas câbler police (+recherche), taille, type de texte, alignements, interligne, liste, lien, surlignage, trait/épaisseur/style de bordure (grisés « bientôt » inertes — Boundaries épopée, serveur rejette `fontSize` sur les formes) · variante cadre et sélection multi : S5 n'y touche pas.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-09 routage | Sélectionner une forme, puis un texte, puis un post-it | mono de chaque type | La forme affiche sa variante ; squelette (queue + ⋮) identique ; les swatches inline `.swatches` ont disparu du DOM pour la forme comme le texte en S3 | — |
| REQ-09 sélecteur ▢ | Ouvrir le sélecteur sur un rectangle | forme sélectionnée déverrouillée | Popover listant les 7 formes (libellés FR tool-rail), la forme réelle de l'élément marquée active | — |
| REQ-04/09 conversion | Choisir « ellipse » dans ▢, recharger le board | forme mono déverrouillée | PATCH `{payload:{shape:'ellipse'}}` via `barShapeChange`, rendu `.element-shape-ellipse`, survit au rechargement ; undo enregistre before/after shape | Refus verrou → pipeline E02 nommé, jamais muet |
| REQ-04/09 couleurs | Choisir une couleur via la pastille « couleur du texte » OU « remplissage/couleur et opacité » (popover PALETTE, champ unique `payload.color`) | forme mono déverrouillée | Élément repeint via `barColor` existant ; actif de palette = couleur réellement rendue (`payload.color ?? '#ffffff'`, miroir du rendu) ; persiste au reload | Popover retourné près des bords (recette data-flip), jamais hors cadre |
| REQ-05 inertie | Cliquer forcé sur police / taille / type de texte / alignement / interligne / liste / lien / surlignage / trait-épaisseur (« bientôt ») | boutons nativement disabled + marqueur bientôt | Aucun effet clic ni clavier, jamais focusables ; gestes canvas inchangés autour de la pilule (INV-T1) ; « Convertir en » ABSENT du DOM | — |
| REQ-07/verrou | Forme verrouillée ou protégée : sélecteur ▢ et pastille | lockLevel ≠ none | Contrôles de modification désactivés (miroir planStickyBar/planTextBar) ; refus autrui nommé comme E02 | matrice serveur inchangée |
| EDGE défaut | Forme sans `payload.shape` ni `color` stockés | rendu = shape 'rectangle', fill '#ffffff' | Le sélecteur marque rectangle actif et la pastille affiche le blanc réellement rendu (`#ffffff`, JAMAIS l'encre texte) — miroirs exacts du rendu | — |

</frozen-after-approval>

## Code Map

- `app/web/src/selection.ts` -- S3 y a posé le pattern à dupliquer : registre pur `TEXT_BAR_ENTRIES` (L1222–1240) + séparateurs `TEXT_BAR_SEPARATORS_AFTER` (registre à part entière, L1245) + planner états-seuls `planTextBar` (L1281+) réutilisant `ContextEntryPlan`. Ajouter ici `SHAPE_BAR_ENTRIES`, `ShapeBarEntry` (ou réutiliser le type texte), `planShapeBar(element, pseudo)` ({shape, color, lock} câblés — tout le reste « bientôt », coupé au verrou comme planTextBar), miroirs du rendu : forme réelle `payload.shape ?? 'rectangle'` et `currentFill = payload.color ?? '#ffffff'` (SHAPE_PLACE_COLOR, DIFFÈRE de l'encre texte #1f2328). NE PAS toucher les partitions STICKY/TEXT_WIRED_CONTROLS.
- `app/web/src/components/SelectionActionBar.tsx` -- mono : rangée swatches inline forme L735–749 (`mono.type === 'shape' && .swatches`) = À RETIRER ; recette à dupliquer pour la variante forme : branche mono texte ~L720–733 + `renderTextControl` (~L512+), popover PALETTE existant (const L74 — réutiliser TELLE QUELLE, jamais recopiée) avec placement `paintColorPopover`/data-flip (~L278). Ajouter le popover-sélecteur ▢ listant les 7 formes + marqueur actif.
- `app/web/src/views/CanvasBoard.tsx` -- `barColor` L3249 gère DÉJÀ 'shape' (PATCH payload.color + undo, avant = `payload.color ?? SHAPE_PLACE_COLOR`) : RAS ; ajouter `barShapeChange(shape)` sur le modèle de `barFontSize` L3273 (mutateReserved + PATCH `{payload:{shape}}` + recordPatchGesture before/after) ; montage pilule ~L3925 (`onColor`, `onFontSizeStep`) — passer le nouveau callback en prop. Rendu forme L4108–4115 lit `payload.shape ?? 'rectangle'`, fill `payload.color ?? SHAPE_PLACE_COLOR` ('#ffffff' L199), encre auto par luminance (shapeInk) — miroirs de vérité, RAS côté rendu/gestes.
- `app/server/elements-routes.ts` -- PATCH color hex tous types (L128–132), shape validé contre les 7 SHAPES pour type 'shape' uniquement (L139–145) : serveur CONFORME, aucune modification.
- `app/web/src/components/ToolRail.tsx` -- libellés FR des 7 formes à réutiliser verbatim dans le popover ▢ (`shapeEntries` L219–227 + aria L315 ; ordre help Miro identique aux SHAPES serveur) — ne pas importer l'icône, copier la wording seule.
- `app/web/src/styles.css` -- recettes S2/S3 réutilisables : `.sticky-bar`/`.sticky-bar-sep` L1586+, `.sticky-ctl`/`.sticky-soon-row`, popover couleur data-flip ; pas de nouvelle abstraction, modificateurs mineurs si besoin.
- Tests : `app/web/tests/selection.test.ts` (suites purs S2/S3 à étendre) ; e2e `app/web/tests-e2e/pilule-contextuelle.spec.ts` — helpers seedElement/listElements/selectFirst réutilisables, seed forme existant L70/L115.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- Ajouter le registre pur de la variante forme : « Convertir en » ABSENT (demandeur 2026-12-13), puis ▢ sélecteur · famille police ‖ stepper taille ‖ type de texte · alignement · interligne · liste ‖ lien ‖ couleur du texte · surlignage · style/trait-bordure · remplissage-couleur-opacité ‖ commentaire, avec séparateurs aux positions des ‖ REQ-09 adapté ; plus planner `planShapeBar` ({shape, color (les DEUX pastilles), lock} câblés — le reste « bientôt » coupé au verrou), miroirs `currentShape = payload.shape ?? 'rectangle'`, `currentFill = payload.color ?? '#ffffff'`.
- [x] `app/web/tests/selection.test.ts` -- Couvrir la matrice : ordre + labels + positions de filets (REQ-09 adapté, « Convertir en » absent), sélecteur ▢ listant les 7 formes avec actif = forme réelle, grisage exhaustif + inertie par flag (REQ-05), shape/les-deux-couleurs câblés actifs et coupés au verrou, EDGE défauts rectangle/#ffffff.
- [x] `app/web/src/components/SelectionActionBar.tsx` -- Retirer la rangée swatches inline mono-shape ; greffer la rangée forme devant le squelette S1 inchangé — popover ▢ (7 formes FR verbatim tool-rail, actif marqué, PATCH émis au choix), les DEUX pastilles couleur (« couleur du texte », « remplissage ») ouvrant le popover PALETTE existant (chaque swatch émet onColor), filets aux positions du registre ; mêmes garanties clavier/focus/fermeture que les variantes post-it/texte ; placement par mutation directe + retournement data-flip près des bords.
- [x] `app/web/src/views/CanvasBoard.tsx` -- Ajouter `barShapeChange(shape)` sur le modèle de barFontSize (mutateReserved + PATCH payload.shape + undo before/after, forme déverrouillée uniquement), prop passée à la pilule ; RAS rendu/gestes/tracé au drag.
- [x] `app/web/src/styles.css` -- Modificateurs mineurs pour réutiliser la recette rangée/popover S2/S3 sur la variante forme (tokens existants).
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Étendre : routage par type (la forme n'affiche plus de `.swatches` dans sa pilule), sélecteur ▢ → conversion en ellipse/triangle persistant via listElements après rechargement, pastille couleur → repaint + survie au reload, inertie des grisées au clic forcé, undo/redo du geste shape, et tracé au drag inchangé (INV-T1).

**Acceptance Criteria:**
- OKR-2: WHEN un membre convertit une forme ou la repeint depuis sa pilule contextuelle, le geste quotidien Miro-like réussit sans ouvrir Miro et survit au rechargement du board.
- REQ-05/INV-T1: WHILE des contrôles sont grisés « bientôt », Mira shall n'émettre aucun effet de leur clic ET laisser les gestes canvas traverser la pilule comme en S6 ; WHEN une forme est tracée au drag, son rendu et sa silhouette restent identiques à avant.

## Implementation Notes

- **Implémentation 2026-12-13** — registre pur `SHAPE_BAR_ENTRIES`/`SHAPE_OPTIONS` + planner `planShapeBar`
  (sélecteur ▢, les DEUX pastilles → champ unique payload.color et lock câblés ; miroirs `payload.shape ?? 'rectangle'`
  et `payload.color ?? '#ffffff'`) dans selection.ts ; rangée forme greffée devant le squelette S1 inchangé,
  swatches inline mono-forme retirés du DOM ; popover ▢ (7 formes, actif = forme réellement rendue) et popovers
  PALETTE existants réutilisés tels quels, recette placement data-flip partagée ; `barShapeChange` sur le modèle de
  barFontSize (mutateReserved + PATCH payload.shape + recordPatchGesture before/after). Aucun fichier serveur touché.
- **Type de texte grisées** : la décision demandeur « type de texte (B/I/U/S) restent visibles mais grisés » est
  matérialisée par quatre entrées distinctes du registre (`bold` · `italic` · `underline` · `strikethrough`), toutes
  !wired — le glyphe « S » porte un style line-through CSS. Le verrou ferme la rangée comme les variantes post-it/texte
  (partie câblée du planner `{shape, color, lock}`).
- **Containment ⋮ élargi** : la rangée forme élargit la pilule mono-forme (~1000 px) — le cas « ni à droite ni à gauche,
  menu plus large que les deux miroirs » n'était pas couvert par paintCtxPlacement (débord horizontal vu en e2e bord
  bas-droit). Correctif minimal : clamp horizontal inline dans le conteneur quand aucun côté ne tient ; la pose
  naturelle existante est inchangée dès qu'un côté suffit.
- **EDGE défaut couleur via l'API réelle** : un POST de forme SANS color reçoit `DEFAULT_COLOR = '#1f2328'` côté serveur
  (elements-routes « jamais noir » ne vaut que pour les posages client) ; le miroir pur `?? '#ffffff'` (SHAPE_DEFAULT_FILL)
  reste la vérité du rendu et est prouvé par les suites unitaires. L'e2e sème donc la couleur explicitement.
- **Undo/redo e2e** : la pile d'historique est personnelle ET EN MÉMOIRE (doctrine E04) — le cas shape-playwright
  rejoue undo/redo dans la session du geste, puis vérifie la survie au rechargement séparément.

## Plan Change Log

## Review Triage Log

**Passe quick (2026-12-13)** — 6 findings ; verdicts : low ×2 · false ×3 · maybe-false ×1. Note conformité : lentille lancée via session Qwen4 (règle transversale demandeur « Utilise tout le temps Qwen4 ») plutôt qu'au modèle de la session courante — même écart assumé que S1/S2/S3, signalé au demandeur.

- **F1 verdict low → defer** — Vérifié : `--font-size-ui-sm` n'est déclaré NULLE PART (seul `--font-size-ui: 14px` existe, styles.css L54 ; grep définition vide) alors que la règle neuve `.shape-option` et 38 usages antérieurs le consomment → déclaration invalide, taille héritée. Cosmétique, préexistant à toute l'app (pas causé par ce diff qui suit la convention existante). Fix « définir le token » toucherait 39 sites visuels d'un coup — au-delà du risque de cette story : entrée deferred-work.md.
- **F2 verdict maybe-false → rejet** — Non démontrable en géométrie réelle : `paintColorPopover` (L306–317) flippe verticalement only, VRAI ; mais le popover est centré sur la PILULE qui est elle-même bornée dans le cadre par planActionBarPlacement (pilule ≥ ~300 px de large contre popover min-width 180 → bords toujours intérieurs), et le flip « above » près du bord bas couvre le cas vertical usuel. Un écrasement ne surviendrait que sur fenêtre hors-spec (< ~450 px de haut — outil poste de travail, EXPERIENCE.md « non vise »). Ce qui trancherait : un e2e à cadre court (ex. 1024×430) avec sélection près des bords — hypothèse de mal réel LOW si vraie → rejet avec la même note.
- **F3 verdict false** — Réfutation par atteignabilité (precedent F4 S3) : les trois règles de repli divergent uniquement pour une chaîne stockée dégénérée ('', kind invalide). Aucune voie supportée ne peut l'écrire : tool-rail et tracé au drag n'armant que des kinds valides, PATCH validé contre SHAPES (elements-routes L141), restauration de versions rejouant des payloads validés. Le undo enregistre/promeut le `before` stocké tel quel — aller-retour cohérent même sur donnée déjà corrompue par API directe. La laxité truthy-only de la CREATION serveur est préexistante et hors périmètre (frozen : rien côté serveur).
- **F4 verdict false** — Réfutation sémantique : « Rectangle (R) »/« Ellipse (O) » sont des notes d'accélérateur CLAVIER du tool-rail, pas la dénomination de la forme ; les Design Notes du plan actent « une seule terminologie FR côté UI », le mot à mot visait l'ordre et les noms. Miro lui-même n'affiche pas les raccourcis dans son sélecteur de formes. Tests pinant le wording raccourci = contrat voulu, pas dérive.
- **F5 verdict false** — Réfutation par la plateforme + le code : `renderShapeControl` mappe TOUT contrôle non câblé ou coupé au verrou sur l'attribut natif `disabled` (boutons jamais focusables ni cliquables — garantie navigateur, pas une logique à prouver) ; les suites unitaires assertent l'exhaustivité du grisage (`!wired ⟹ !enabled`) SUR TOUTES les 13 entrées dont font-family ; l'e2e prouve l'inertie au clic forcé sur des représentatifs des trois familles. La ligne de matrice REQ-05 est satisfaite en comportement, pas besoin de rejouer chaque id.
- **F6 verdict low → patch** — Vérifié : la tâche e2e du plan demande « conversion en ellipse/triangle persistant » ; le test livré ne convertit que rectangle→ellipse. Mauvais outcome négligeable (même chemin PATCH, registre des 7 kinds couvert unitairement) mais déviation littérale d'une case cochée — fix direct : étendre le test existant d'un pas triangle→retour. **Appliqué** par re-prise du sous-agent implémentateur (session 9e56d527) : conversions rectangle→ellipse→triangle dans « REQ-09 sélecteur ▢ », test vert ; vérification complète rejouée de mon côté après patch (140/140 · 444/444 · e2e 27/27).

Routes : 1 defer (F1 token global préexistant), 1 patch re-engagé sur le sous-agent implémentateur (F6) ; aucune route intent_gap/bad_plan → pas de loopback.

## Design Notes

- Dupliquer le pattern registre+planner (S2/S3) plutôt qu'étendre : les registres divergent par type (câblages shape vs fontSize, miroir fill #ffffff vs encre #1f2328) ; la séparation états-seuls du module reste celle de S2. Le popover ▢ suit la recette popover couleur existante (même placement data-flip) plutôt qu'une nouvelle abstraction — le composant a déjà trois popovers posés par mutation directe.
- `barShapeChange` ne crée aucune logique serveur : le contrat PATCH est éprouvé (tracé au drag posait déjà shape/color à la création, elements-routes L139–145 valide les 7 valeurs). Le undo passe par recordPatchGesture comme barColor/barFontSize — pas de gesture bespoke.
- Libellés ▢ copiés du tool-rail (`shapeEntries`) pour une seule terminologie FR côté UI (« Cercle » vs « Ellipse » : garder le wording tool-rail, la capture Miro ne porte aucun label texte).
- Les deux pastilles couleurs (texte A̲, remplissage ▨) écrivent `payload.color` — champ unique stocké par Mira pour une forme (l'encre du texte interne s'inverse automatiquement par luminance). Décision demandeur 2026-12-13 validant la relecture REQ-04/09 (« ou ») ; si un jour Miro exige deux champs distincts, ce sera un epic moteur payload.

## Verification

**Commands:**
- `cd app && node --import tsx --test web/tests/selection.test.ts` -- expected: suites existantes + nouvelles suites variante forme vertes.
- `cd app && npm test` -- expected: suite complète verte, matrice E02 serveur inchangée.
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts` -- expected: cas S1/S2/S3 + nouveaux cas forme verts.

**Manual checks:**
- Poser un rectangle depuis le tool-rail, face à la barre forme fournie par le demandeur 2026-12-13 (ordre, filets, grisés « bientôt », AUCUNE entrée « Convertir en »), le convertir en cercle puis triangle via le sélecteur ▢ de sa pilule, changer ses couleurs via les pastilles (texte et remplissage), recharger — état persiste ; tracer une nouvelle forme au drag et vérifier silhouette/gestes inchangés (INV-T1).