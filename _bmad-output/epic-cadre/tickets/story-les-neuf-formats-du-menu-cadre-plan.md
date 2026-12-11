---
title: 'Les neuf formats du menu Cadre'
type: feature
ticket: '2'
created: '2026-12-11'
status: built
baseline_revision: 'e56bf356b29f93e06e3efbacb24dcd233708c75d'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 1
context:
  - app/web/src/components/ToolRail.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/selection.ts
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03 / OKR-2 (pas d'invariant propre à cette story)

**Problem:** Depuis la story 1, Cadre s'arme directement et pose toujours le même gabarit ; les neuf formats Miro du menu Cadre manquent encore. Sans eux, un manager ne peut pas nommer un bloc A4 ou une zone 16:9 dans sa grid.

**Approach:** Greffer sur le même armement un menu figé de formats (motif « menu figé » Pense-bête : RailPopover + signal d'ouverture) ; le format choisi arme le cadre suivant avec ses dimensions, portées en constante pure testable. Aucun changement serveur — les w/h persistés portent déjà la taille (INV-C1 acquis depuis la story 1).

**Lecture retenue du verify du ticket :** un format FIXE armé se pose « tel quel » au clic comme au glisser-déposer (dimensions du format, point déposé = coin haut-gauche) ; seul **Personnalisé** conserve le geste libre de la story 1 (clic = gabarit standard, tracé drag = taille tracée). Décision à renégocier si la lecture est mauvaise.

## Boundaries & Constraints

**Always:**
- Le seuil « trace minuscule ignorée » et tout le geste Personnalisé restent EXACTEMENT ceux livrés en story 1/E02 (`MARQUEE_THRESHOLD_PX = 4`).
- Les garanties d'échec E02 (toast nommé, jamais muet) couvrent la pose du cadre formaté comme les autres.

**Never:**
- Aucune ligne sous licence Miro au menu : ni Diapositives, ni Diagramme/Engage, ni Activités Engage, ni Prototype (décision demandeur 2026-12-11).
- Pas d'attachement/déplacement porteur (story 3), pas de resize/ratio/suppression (story 4), pas d'imbrication (story 5) — le ratio se choisit ici, il ne se change plus après pose.
- Pas de changement serveur (ni type, ni payload, ni route).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Clic sur le segment Cadre OU touche F (hors champ/modificateurs) | Le menu figé des neuf formats s'affiche ancré à la rail ; aucun cadre n'est posé ni armé avant choix | Échap ou clic hors menu : fermeture sans armer, l'outil courant est préservé |
| REQ-02 | HAPPY_PATH | Menu ouvert | Neuf entrées dans l'ordre : Personnalisé / A4 / Lettre / 16:9 / 4:3 / 1:1 / Mobile / Tablette / Bureau — aucune ligne licence Miro | — |
| REQ-03 | HAPPY_PATH | Clic sur « A4 » dans le menu | Menu se referme, Cadre armé PORTE A4 (dimensions du format) ; segment actif | — |
| REQ-03 | EDGE_CASE | Choix « Personnalisé » puis pose | Comportement story 1 intact : clic = gabarit standard, tracé drag = taille tracée, seuil E02 partagé | Échec réseau : toast nommé E02, pas d'élément fantôme |
| REQ-04/05* | HAPPY_PATH | Format fixe armé (ex. A4), clic OU glisser-déposer sur le fond | Cadre aux dimensions EXACTES du format posé au point (clic) / déposé (glissé tel quel, jamais tracé en taille libre) ; retour à Sélection après pose | Idem ligne Personnalisé |
| REQ-07/08* | PASS-THROUGH | Cadre formaté posé puis titré | Titre et persistance inchangés vs story 1 (INV-C1 acquis) ; le rechargement restaure la taille du format | — |

\* lignes de non-régression : le titre/persistance sont couverts par les tests existants story 1, vérifiés comme intacts.

</frozen-after-approval>

## Code Map

**Motif menu figé (Pense-bête) à répliquer — `app/web/src/components/ToolRail.tsx` :**
- `type RailPopover = 'shapes' | 'templates' | 'sticky' | null` L104 ; `togglePopover()` L132–135 ; **signal d'ouverture board→rail** pour sticky : useEffect sur `stickyPaletteSignal > 0 → setPopover('sticky')` L139–141.
- Capture clavier capture-phase : window keydown, stopPropagation de toute touche, Échap = preventDefault + closePopover(true) L146–157 ; scrim clic-hors + restauration focus via `railTriggerRefs` (`closePopover` L123–130, `.rail-popover-scrim` L348).
- Choix → armement AVEC payload puis fermeture : swatches sticky ~L351–369 (`onArmSticky(color); setPopover(null)`), entrées shapes ~L371–379. Grille CSS du menu figé sticky : `.rail-popover.sticky-palette` 4×4 (styles.css L1382–1395) — modèle des tuiles formats.
- Segment Cadre actuel (story 1, à TRANSFORMER en déclencheur de menu) : L297–310 (`onClick → onArm('frame')`, active/aria sur `activeTool === 'frame'`). Ancrage popover : CSS pur `.tool-rail` relative (styles.css L807–812) + `.rail-popover` absolue à droite centrée verticalement (L852–862).

**Flux frame posage — `app/web/src/views/CanvasBoard.tsx` :**
- `PendingTool {kind:'frame'}` (ToolRail L15) ; projection activeTool `'frame'` L2508 ; `armTool()` L1482–1494 (**signal sticky à mirorer** : L1490–1493 incrémente `stickyPaletteSignal`) ; `armStickyWithColor()` L1498–1501 = **template du re-armement avec payload**.
- Geste frame : démarrage trace ~L1543–1552, release `onBackgroundEnd` L1610–1657 (moved → tracé normalisé ; ≤ seuil → clic), pose depuis un élément L1726–1730 ; **`placeFrameAt(world, size?)` L1142–1158** — size omis ⇒ défaut serveur 960×540 ; c'est ici que la taille du format injecte (mêmes rounded ints que le tracé).

**Module pur testable — `app/web/src/selection.ts` :**
- `ArmableTool` L80 ('frame'), `ARM_SHORTCUTS.f='frame'` L87, gardes `boardKeyAction` inField/modificateurs ~L103–118, `pendingToolFromArm('frame') → {kind:'frame'}` L229 (choke point unique), `pendingToolAfterPlacement` → null L243–245.
- Tests purs existants story 1 : selection.test.ts L824–845 (« Cadre — armement F, projetage et consommation »). **Aucun harnais DOM ToolRail** (doctrine manuelle) → toute logique formats doit vivre pure dans selection.ts pour être testée.

**Continuité story 1** : plan `story-poser-un-cadre-simple-et-titre-plan.md` — Design Notes « Élément vs calque », z-order frames-first, `FRAME_DEFAULTS` serveur 960×540 inchangés ; commit e56bf35.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- registre pur `FRAME_FORMATS` : les neuf ids/labels dans l'ordre REQ-02 (Personnalisé sans dimensions fixes) + fonction pure `frameFormatSize(formatId)` → {w,h} arrondis ou null, lookup PROTOTYPAGE-SÛRE (`Object.hasOwn` / map sans prototype — F2 revue quick : 'constructor'/'toString' doivent retourner null, jamais NaN) ; extension `PendingTool.frame` avec champ optionnel de format et re-armement pur miroir de sticky -- source de vérité unique des proportions, testable.
- [x] `app/web/tests/selection.test.ts` -- couvrir : ordre exact des neuf formats et absence de toute ligne licence ; dimensions par id (A4/Lettre proportions papier vérifiables, 16:9=960×540) ; Personnalisé → pas de taille fixe ; F ouvre toujours le menu via armement nu `{kind:'frame'}` sans format -- matrice REQ-02/REQ-03.
- [x] `app/web/src/components/ToolRail.tsx` -- variante RailPopover `'formats'` : le clic sur le segment Cadre ET le signal board OUVRENT le menu SANS ARMER aucun cadre (contrat GELÉ REQ-01) ; tuiles à neuf entrées avec aperçu de proportions + label, choix → callback d'armement AVEC format puis fermeture ; Échap/scrim ferment sans jamais toucher pendingTool (outil courant intégralement préservé) ; l'état actif du segment ne naît que d'un armement réel après choix -- REQ-01/02/03 côté chrome.
- [x] `app/web/src/views/CanvasBoard.tsx` -- signal board→rail « ouvre le menu Cadre » émis par armTool('frame') et la touche F SANS setPendingTool : la branche frame d'armTool n'émet QUE le signal (pas de miroir de l'armement-nu-de-sticky — F1 revue quick) ; aucun chemin d'ouverture ne modifie pendingTool, seul le choix de tuile arme ; callback d'armement avec format posant `{kind:'frame', <format>}` ; pose : format fixe → `placeFrameAt(point, frameFormatSize(format))` au clic ET tel quel au relâcher de glisser (jamais tracé en taille libre), Personnalisé/nu → geste story 1 intact -- matrice REQ-03/REQ-04.
- [x] `app/web/src/styles.css` -- classes `.rail-popover.formats-*` : grille des tuiles formats calquée sur la palette sticky, aperçu rect aux proportions du format sur jetons DESIGN.md existants (jamais de littéraux hors jeton) -- apparence menu figé paritaire capture demandeur.

**Acceptance Criteria:**
- OKR-2: WHEN un utilisateur arme Cadre puis choisit A4 et clique, le cadre posé shall avoir les proportions papier A4 sans réglage supplémentaire — geste tracer/titrer/ranger d'une grid faisable comme chez Miro.
- Les tests de non-régression story 1 (selection.test « armement F », éléments/frame serveur) shall rester verts à l'identique : la transformation du segment ne casse aucun AC gelé antérieur.

## Implementation Notes

- Implémentation déléguée (Qwen4 via session_control) ; loopback bad_plan itération 1 (F1/F2) puis patch post-revue itération 2 : docs/manual-tests.md resynchronisé (RAIL-1 + nouvelle passe FRM-1..FRM-4 epic-cadre) et boîte d'aperçu unifiée en constantes nommées FRAME_PREVIEW_BOX_PX / FRAME_PREVIEW_MIN_SIDE_PX (ToolRail), géométrie inchangée.

## Plan Change Log

- **Entrée 1 (2026-12-11, revue quick story 2 — finding F1 high / bad_plan)** : le câblage ordonné par les sections non gelées (« armTool('frame') et touche F l'émettent », miroir exact de sticky) armait un cadre NU dès l'ouverture du menu, contrairement à la ligne matrice GELÉE REQ-01 (« aucun cadre posé ni armé avant choix » ; « fermeture sans armer, l'outil courant est préservé »). Amendement : contrats reformulés dans Tasks (le menu s'ouvre SANS armer ; seul un choix de tuile arme ; Échap/scrim/closePopover ne touchent jamais pendingTool) et Design Notes — mécanique du popover répliquée, PAS la sémantique d'armement-nu-de-sticky. F2 (low, lookup prototypage-sûre de frameFormatSize) voyage dans le même loopback via l'amendement de la tâche selection.ts. État known-bad évité : cadre nu armé à chaque F → pose surprise 960×540 après Échap + perte de l'outil précédemment armé ; dimensions NaN pour des ids hérités ('constructor') violant le contrat « jamais deviné ». KEEP : registre FRAME_FORMATS et ses tests (ordre/labels/sans licence/dimensions), markup tuiles + jetons CSS, posage clic ET dépôt à dimensions exactes sans prévisualisation live pour format fixe, geste Personnalisé story 1 et MARQUEE_THRESHOLD_PX intacts, mécanique popover (capture clavier, scrim, restauration focus), API pures frameFormatSize/pendingToolFromFrameFormat — les tests purs story 1 restent verts à l'identique : boardKeyAction→{arm:'frame'} et pendingToolFromArm('frame')→{kind:'frame'} sont inchangés, seule la branche armTool change.

## Review Triage Log

**Passe quick itération 1 (2026-12-11, lentille Qwen4 via session_control)** — verdicts : high 1 / medium 0 / low 1 / false 0 / maybe-false 0.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| F1 — l'ouverture du menu arme un cadre NU avant choix ; Échap/scrim ne désarment pas et perdent l'outil courant | high | bad_plan (loopback itération 1) | Vérifié : `armTool` fait `setPendingTool(pendingToolFromArm('frame'))` AVANT d'émettre le signal, et closePopover ne touche jamais pendingTool — contredit la ligne matrice GELÉE REQ-01 (« aucun cadre posé ni armé avant choix » ; « fermeture sans armer »). Racine hors gel : mes tâches ordonnaient le miroir exact de sticky. Amendement + revert + re-dérivation en cours (Plan Change Log entrée 1). |
| F2 — `frameFormatSize` fuit les clés Object.prototype ('constructor' → {w:NaN,h:NaN}) contre son contrat « id inconnu jamais deviné » | low | porté dans le même loopback (tâche selection.ts amendée) | Vérifié : lookup plat sans garde de propriété propre — `FRAME_FORMAT_SIZES['constructor']` résout une fonction héritée truthy → Math.round(undefined)=NaN. Inatteignable par l'UI typée aujourd'hui, mais la pure est le chokepoint défensif déclaré ; correctif direct (Object.hasOwn) embarqué dans la re-dérivation F1. |

**Passe quick itération 2 (2026-12-11, lentille Qwen4 via session_control, post-loopback F1/F2)** — verdicts : high 0 / medium 0 / low 4 / false 0 / maybe-false 0 ; aucun loopback — 2 findings patch (ré-ingagement du sous-agent d'implémentation v2), 2 rejetés/annotés.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| F1-iter2 — l'invariant REQ-01 « ouvrir n'arme pas » vit en code impératif React sans couverture de test ; une régression réintroduisant setPendingTool resterait verte | low | annoté (résiduel noté) + couvert partiellement par le patch doc manuel | Vérifié : la suite ne pin que les pures — même structure que le signal sticky (précédent accepté) ; pas de harnais DOM dans ce repo (doctrine manuelle, pré-existant à epic-cadre). Résiduel : extraction d'un chokepoint pur de gating si un jour un harnais émerge. |
| F2-iter2 — docs/manual-tests.md L382/L394/L464 décrivent encore Cadre réservé grisé-inerte ; gestes frame (menu sans armement, posage format fixe tel quel, Personnalisé, Échap/scrim préservent) nulle part dans la doc manuelle normative du README | low | patch (mise à jour doc) | Vérifié : lignes confirmées au grep ; la pérorité est antérieure à la story 1 (Cadre y était déjà activé sans màj), mais cette story GÈLE la sémantique définitive — le moment de resynchroniser. |
| F3-iter2 — grille `repeat(3, auto)` vs « calquée sur la palette sticky » (4×4) du texte de tâche | low | rejeté — aucun correctif | Écart intentionnel et défendable : 9 tuiles → 3×3 naturel, parité capture demandeur (~3 colonnes) ; forcer repeat(4) orphelinerait une tuile. Aucun tort quotidien — mention tracée ici suffit à la traçabilité. |
| F4-iter2 — constante « boîte aperçu 20 px » dupliquée entre calcul JS du ToolRail (L401–402) et littéral CSS (.format-free .format-preview) sans source unique | low | patch (unification minimale) | Vérifié : deux occurrences confirmées ; dérive silencieuse possible au prochain raffinage visuel — géométrie seule, aucun jeton concerné. |

## Design Notes

- **Menu figé, pas popover mesuré** : répliquer la MÉCANIQUE du motif sticky (signal + RailPopover + scrim + capture clavier) plutôt qu'un nouveau mécanisme d'ancrage — mêmes classes CSS de base, seules les tuiles sont nouvelles. Le menu s'ancre à la rail entière comme les autres popovers ; pas de positionnement par segment en JS.
- **Pas l'armement-nu-de-sticky (F1 revue quick)** : contrairement à sticky dont l'armement nu « redemande le menu au clic fond », Cadre armé NU ne doit JAMAIS naître de l'ouverture du menu — REQ-01 gelée : aucun cadre armé avant choix, fermeture sans armer, outil courant préservé. Le seul producteur d'armement frame est le choix d'une tuile (Personnalisé → nu = geste libre story 1).
- **Tailles world des formats** (constantes nommées, ajustables au raffinage visuel) : A4 595×842 · Lettre 612×792 (points papier, portrait) · 16:9 960×540 (aligné FRAME_DEFAULTS story 1) · 4:3 800×600 · 1:1 720×720 · Mobile 390×844 · Tablette 820×1180 · Bureau 1280×800. Personnalisé : null (geste libre story 1).
- **Glisser avec format fixe** : le relâcher posage tel quel AU POINT DÉPOSÉ sans tracer — la trace drag live (`traceRect`) ne doit PAS s'afficher pour un format fixe (le geste ne dessine pas une taille) ; seul Personnalisé prévisualise. Le seuil E02 reste la règle clic-vs-geste pour Personnalisé uniquement.
- **Re-armement avec format** : miroir de `armStickyWithColor` pour le CHOIX — le segment Cadre reste actif tant qu'un cadre (formaté ou Personnalisé-nu) est armé ; choisir un autre format re-projette l'armement, comme un swatch sticky re-colore.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites server + web vertes dont les nouveaux cas formats et la non-régression story 1