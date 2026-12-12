---
title: 'Smart guides Miro : guidelines d'alignement + aimantation pendant le drag'
type: feature
ticket: 'story-smart-guides-alignement-drag'
created: '2026-12-12'
status: built
baseline_revision: '23864f4'
route: 'full'
route_source: auto
risk: medium
review: 'quick'
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
  - app/web/tests/selection.test.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08 — OKR-2

**Problem:** Mira n'affiche aucune guideline d'alignement pendant le glisser-déposer et n'aime
nulle part : aligner des blocs bord à bord ou centre à centre se fait à l'œil. Miro affiche des
guidelines bleues (bords, centres, égal espacement) et aiguille l'objet sur ces lignes — outil de
drag identifié absent à la revue story 5 (décision demandeur 2026-12-12, option A).

**Approach:** un module pur `smartGuides.ts` (doctrine `planGroupDrag` : géométrie testable hors
DOM) calcule, depuis le delta brut du geste, les décalages aimantés et les lignes de guide ;
`CanvasBoard.onElementPointerMove` écrit les deltas aimantés dans la ref du geste — preview,
broadcast WS, commit E02 et `settleFrameDrop` consomment tous `lastDx/lastDy`, donc tout le reste
du moteur de drag reste inchangé. Les guidelines sont un calque DOM temporaire dans `.world`.

## Boundaries & Constraints

**Always:** INV-2 — un élément verrouillé d'autrui ne bouge jamais pendant un geste, même ciblé
comme guide ; position monde entière (delta arrondi une fois) ; aucun résidu visuel après le geste.

**Never:** pas de « snap to grid » Miro ni bascule board « Align objects » en v1 (candidats v2 au
Notes du ticket — Mira n'a pas de surface Preferences) ; ne pas modifier la sémantique du drag
(group : même delta pour tous), le toast agrégé des verrous, `commitGroupDrag` (politique Q1a),
les refus nommés E02 / rollback ELN-1, ni la logique interne de `settleFrameDrop` et de
`planGroupDrag` ; pas de persistance des guidelines ; zoom molette gelé E01 non touché.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01/02 | Alignement au voisinage | Bord ou centre du déplacé à ≤ seuil d'une ligne (bord/centre, voisine libre) | Guideline affichée ; delta aimanté : l'élément se colle à la ligne avant relâcher | No error expected |
| REQ-03 | Loin de tout voisin | Delta brut hors seuil de toute cible | Position libre du pointeur (delta brut), aucune guideline | No error expected |
| REQ-04 | Relâcher / annuler le geste | Pointer-up ou pointer-cancel, quel que soit le delta | Toutes les guidelines retirées ; aucun résidu au rechargement (non persistées) | No error expected |
| REQ-05 | Voisin seul verrouillé d'autrui | Cible dans le seuil avec lockLevel ≠ none | Guideline/aimantation l'utilisent comme cible ; l'élément protégé reste IMMOBILE (INV-2, déjà garanti par planGroupDrag — inchangé) | No error expected |
| REQ-06 | Position aimantée relâchée | commitGroupDrag sur deltas aimantés + coupure réseau simulée | Position aimantée persistée rechargée ×2 ; échec : rollback ELN-1 nommé, chemin E02 inchangé | Refus serveur nommé toasté (existant) |
| REQ-07/08 | Bloc entre deux voisins alignés | Équidistance des deux gaps ≤ seuil sur l'axe | Guide d'espacement médian affiché ; bloc calé sur les gaps égaux exacts avant relâcher | No error expected |
| EDGE-GROUP | Glisse multi-sélection / portage cadre (stories 3–5) | Plusieurs éléments déplacés ensemble | Aimantation calculée sur la boîte UNION du geste ; membres verrous exclus des cibles ; `settleFrameDrop` évalue sa couverture sur la boîte FINALE aimantée | No error expected |
| EDGE-ZOOM | Geste à n'importe quel zoom/pan | Seuil exprimé en pixels écran ÷ échelle viewport | Comportement identique (seuil monde constant à l'écran) ; lignes tracées dans `.world`, trait d'épaisseur écran constante | No error expected |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` -- moteur de drag : `GroupDragState` (~L107, ref F4), `onElementPointerDown` L1823 (`planGroupDrag` + réservation E03/S1), `onElementPointerMove` ~L1948 (delta brut arrondi → `drag.lastDx/lastDy` → preview setElements → WS drag.move), `onElementPointerUp` ~L1991 (commit via `commitGroupDrag(drag.entries, lastDx, lastDy)` ; garde zéro-delta), `settleFrameDrop` L2050 (boîte finale = startX+lastDx), `onElementPointerCancel`. Calques overlays : marquee (~L2891) et resize-overlay rendus dans `.world` avec trait écran constant (`borderWidth: 1.5/scale`, variable `--cursor-inv-scale`) — modèle à répliquer pour les guidelines ; `vpRef {scale,x,y}` L281.
- `app/web/src/selection.ts` -- types purs réutilisables : `Point`, `Rect`, `CommitEntry` (L119), helpers `normalizeRect`, `rectFullyContains` ; `planGroupDrag` L179, `withFrameMembers` L744, `planFrameNestTarget` L836. À importer, pas à modifier.
- `app/web/src/viewport.ts` -- doctrine de module pur + test miroir (`Viewport`, math monde↔écran). Nouveau module `smartGuides.ts` suit la même doctrine (cf. `presence.ts`).
- `app/web/tests/selection.test.ts` -- harness : `node:test` + `assert/strict` via tsx, imports `'../src/<module>'`, DOM-free ; garde E02 à re-passer tel quel.
- `app/web/src/styles.css` -- styles overlays existants (`.resize-overlay` L1107, `.lock-badge` L1476) — ajouter la classe de guideline ici.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- contrat parité gestuelle OKR-2 (Interaction Primitives L79+, Component Patterns L52+).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/smartGuides.ts` -- nouveau module pur : types `GuideTargetBox`, `SmartGuideLine { axis:'v'|'h', coord, from, to }` ; export nommé du seuil par défaut `SMART_GUIDE_SNAP_PX = 8` ; planner alignement (bords L/R/T/B + centres sur la boîte union des éléments déplacés) et planner d'équidistance entre deux cibles même axe ; signature suggérée `planSmartDrag(unionBox, rawDx, rawDy, targets, thresholdWorld): { dx, dy, guides }` -- géométrie testable hors DOM comme planGroupDrag.
- [x] `app/web/tests/smartGuides.test.ts` -- tests node:test couvrant chaque ligne de la matrice : snap bord/centre par axe (le plus proche gagne), hors seuil = delta brut inchangé, verrou valide cible, équidistance entre deux voisins alignés, exclusion des ids du geste, deltas entiers.
- [x] `app/web/src/views/CanvasBoard.tsx` -- injecter le calage dans `onElementPointerMove : après calcul du delta brut arrondi, appeler planSmartDrag (cibles = tous les éléments hors ids du geste, seuil monde = SMART_GUIDE_SNAP_PX / vpRef.scale) ; écrire dx/dy AIMANTÉS dans drag.lastDx/lastDy` -- preview, WS et commit suivent sans modifier le moteur ; état React `guideLines` rendu comme calque dans `.world` (trait écran constant), vidé à pointer-up TOUS chemins (garde zéro-delta incluse) et pointer-cancel.
- [x] `app/web/src/styles.css` -- classe `.smart-guide` : ligne bleue Miro (#0052CC ou token accent existant si équivalent), position absolue monde, épaisseur écran constante via le pattern `--cursor-inv-scale`.

**Acceptance Criteria:**
- REQ-04: WHEN le geste se termine par relâcher OU annulation OU rechargement de page, Mira shall ne laisser AUCUNE guideline affichée sur le canvas.
- EDGE-ZOOM: WHILE le viewport est zoomé ou pané à toute échelle entre MIN_SCALE et MAX_SCALE, Mira shall appliquer le même seuil visuel (8 px écran) et tracer des guidelines continues sur les bords/centres du monde.

## Implementation Notes

- 2026-12-12 — revue quick : finding F3 patché par le sous-agent implémentateur (re-engagée session 9ec2af68) : cache de mesures DOM par id (`worldSizeCacheRef` + `measuredSize`) sur le chemin smart-guides uniquement ; w/h stockés lus en direct, pas de cache zéro pour élément non monté. Nuance assumée v1 : la mesure mémorisée d'un texte sans dimensions peut devenir légèrement périmée après édition qui le redimensionne — acceptable pour la référence de guides (calage final exact inchangé) ; un ticket ultérieur pourrait persister w/h des textes au repos si la parité l'exige.

## Plan Change Log

## Review Triage Log

Passe quick (Qwen4, session 9ec2af68 côté implémentation / fe924cf1 lentille) — verdicts : high 0 · medium 1 · low 1 · false 4.

- F1 « membres verrous de la sélection restent cibles d'aimantation vs ligne EDGE-GROUP » — **false** : le bloc gelé même se tranche lui-même — REQ-05 fait des verrous des cibles SANS distinction de propriétaire (d'autrui ou non), et REQ-01 parle de « voisin » au sens large ; la clause EDGE-GROUP décrit l'invariant stories 3–5 (immobiles + toast nommé, garanti par planGroupDrag intact — INV-2 vérifiée), pas une interdiction de cible. Aucun défaut utilisateur à la localité citée.
- F2 « `if (!unionBox) return;` modifie la sémantique du drag quand tout disparaît en plein geste » — **false** : unionBox null exige ZÉRO entrée résolue ; le preview suivant serait un no-op map sur des ids disparus et le WS ne ferait qu'émettre les positions fantômes d'éléments supprimés — l'arrêter est conforme au contrat E03/S1 (« les receveurs effacent leur prévisualisation »). Commit/rollback/refus (la vraie surface moteur) inchangés par ce garde.
- F3 « mesure DOM (querySelector+offsetWidth) à chaque pointermove sur les textes sans w/h » — **medium** : vérifié — `elementWorldBox` L1764 retombe sur le DOM quand w/h null ; `placeTextAt` L1315 pose du texte SANS dimensions et le serveur ne leur donne pas de w/h → chaque mouvement re-mesure tous les textes non dimensionnés (targets map + gestureUnionBox), cassant le contrat « calcul pur » du handler et la doctrine peinture GPU (commentaire applyViewport). Routed **patch** : mémoïser les mesures par id dans une ref.
- F4 « fenêtre d'équidistance = moitié de l'écart-littéral des gaps (×2) » — **false** : le REQ-07 du ticket lui-même dit « WHEN… atteint la position équidistante … DANS LE SEUIL NOMMÉ » — la distance à la position équidistante ≤ seuil, exactement `|eqStart − raw|` ; la ligne matrice est fidèle à cette clause gouvernante. Le calage final reste sur les gaps égaux exacts quel que soit le reading.
- F5 « artefact copier/coller dans le diff » — **false** : `story-copier-coller-elements.md` vient du commit 6d00f91 (tracé ticket par une session parallèle, indépendant) — contamination de la plage baseline→HEAD, pas un fichier de ce change ; ce build n'y touche jamais.
- F6 « REQ-04 rechargement ×2 + rendu EDGE-ZOOM : preuve 100 % manuelle » — **low, REJETÉ** : vrai que les deux AC lignes reposent sur le protocole navigateur non exécuté, mais la doctrine du plan et la colonne Check Method du ticket (« Test manuel ») l'assignent au demandeur ; inspection code confirmée propre (aucune persistance, vidage inconditionnel aux 3 chemins de fin). Le fix serait une couverture e2e neuve — bien au-delà d'une correction directe ; rejet selon la règle low. Le protocole reste listé dans ## Verification.

Survivants après regroupement : F3 seul (patch).

## Design Notes

- **Point d'injection unique** : `onElementPointerMove` réécrit `drag.lastDx/lastDy` à chaque
  mouvement ; le commit E02, la garde zéro-delta, le broadcast WS et `settleFrameDrop` relisent
  déjà cette ref — aimanter là garantit REQ-06 et la cohérence géométrique story 5 sans toucher
  aucun de ces chemins. Ne PAS aimanter dans `onElementPointerUp`.
- **Équidistance (REQ-07/08)** : lecture retenue depuis le Verify du ticket (« insérer un troisième
  bloc entre deux alignés : il se cale sur l'espacement médian ») — pour deux cibles T1<T2 même axe,
  position calée où gap gauche == gap droit : `x = (T1.right + T2.x − w)/2`, guides de spacing aux
  milieux des gaps. v1 réutilise le style bleuté des lignes d'alignement.
- **Priorité multi-cibles** : par axe, la ligne candidate la PLUS PROCHE du delta brut gagne ;
  alignements (bord/centre) priorités sur l'équidistance en cas de conflit.
- Ne pas fusionner dans `selection.ts` malgré le préfixe « calque planGroupDrag » du ticket : ce
  module fait ~900 lignes et la doctrine presence.ts/viewport.ts privilégie un module pur dédié +
  test miroir.

## Verification

**Commands:**
- `(cd app && node --import tsx --test web/tests/smartGuides.test.ts)` -- expected: tous verts (module neuf)
- `(cd app && node --import tsx --test web/tests/selection.test.ts)` -- expected: inchangés, verts (E02/portage non régressés)
- `(cd app && npm run typecheck)` -- expected: tsc sans erreur

**Manual checks (if no CLI):**
- Docs : `app/docs/manual-tests.md` suivre le protocole manuel de la story (guidelines surgissent au voisinage, blocs collent bord à bord et centre à centre, espacement médian entre deux alignés, rechargement ×2 sans résidu).