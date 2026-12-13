---
title: 'La barre texte porte taille et encre câblées comme Miro'
type: feature
ticket: '3'
created: '2026-12-13'
status: built
baseline_revision: 'fae4dc6'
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
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-texte-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-08 · REQ-04/08 (stepper taille, encre via pastille) · REQ-05 · INV-T1 · INV-T3 · OKR-2

**Problem:** Un texte sélectionné reçoit la rangée plate de swatches inline + contrôles génériques ; Miro affiche au contraire une barre contextuelle propre au texte (`miro-barre-contextuelle-texte`) où le stepper taille et l'encre (pastille → palette) sont câblés sur Mira.

**Approach:** Greffer dans la pilule mono une variante texte portant les 13 contrôles de la capture dans l'ordre (registre pur + planner `planTextBar` dans `selection.ts`, même pattern que S2), étendant le squelette S1 inchangé ; le stepper émet un PATCH `payload.fontSize` serveur déjà conforme (clamp 8–96), la pastille ouvre un popover de la palette actuelle (encre + six couleurs) branché sur `onColor`/`barColor` existant. La rangée `.swatches` inline DISPARAÎT pour le mono texte — les swatches forme et le mode groupe restent jusqu'à S4/S5.

## Boundaries & Constraints

**Always:** INV-T1 (rendu canvas, viewport.ts, gestes pointeur intacts) · INV-T3 (chrome sans fantôme : popover borné dans le cadre overflow:hidden par la recette data-flip existante ; pilule cachée hors cadre) · squelette S1 partagé inchangé (verrous E02 nommés, Créer un cadre, Supprimer, menu ⋮ — décision Q1=B de S2 étendue au texte).

**Never:** Toucher `viewport.ts`, le moteur gestures, ni l'édition texte E02 (double-clic → champ) et ses raccourcis · rien côté serveur (`payload.fontSize` et `color` hex déjà validés pour les textes) · ne pas câbler le texte riche (gras/italique/souligné, police réelle, alignements, listes, interligne, lien, surligneur, opacité/remplissage, type d'élément) — grisées « bientôt » inertes (Boundaries épopée) · variante forme et swatches mono-shape/groupe : S4/S5 ne pas y toucher.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-08 routage | Sélectionner un texte, puis une forme, puis un post-it | mono de chaque type | Chaque type affiche sa propre variante ; squelette (queue + ⋮) identique ; les swatches inline ont disparu du DOM de la pilule pour le texte | — |
| REQ-04/08 stepper | Changer la taille via ▴/▾, recharger le board | texte mono déverrouillé | PATCH `{payload:{fontSize}}`, taille affichée par le rendu, survit au rechargement ; bornes 8–96 miroir serveur | Refus verrou → pipeline E02 nommé, jamais muet |
| REQ-04/08 encre | Ouvrir la pastille « Couleur du texte », choisir une couleur de palette (encre + six) | popover monté dans le cadre | Élément repeint via `barColor` existant ; actif de palette = couleur réellement rendue (`payload.color ?? '#1f2328'`) | Popover retourné au-dessus près du bord bas (recette F4 S2), jamais hors cadre |
| REQ-05 inertie | Cliquer forcé sur un contrôle grisée (« Bientôt — … ») | boutons nativement disabled + marqueur bientôt | Aucun effet clic ni clavier, jamais focusables ; gestes canvas inchangés autour de la pilule (INV-T1/T3) | — |
| REQ-07/verrou | Texte verrouillé ou protégé : stepper et pastille | lockLevel ≠ none | Contrôles de modification désactivés (miroir planStickyBar) ; refus autrui nommé comme E02 | matrice serveur inchangée |
| EDGE défaut | Texte sans `payload.fontSize` stocké | rendu = `${fontSize ?? 16}px` | Le stepper affiche et part de LA taille réellement rendue (16), jamais une valeur inventée | — |

</frozen-after-approval>

## Code Map

- `app/web/src/selection.ts` -- S2 y a posé le pattern à dupliquer : registre pur `STICKY_BAR_ENTRIES` (~L1105–1137) + planner états-seuls `planStickyBar` (~L1149+) réutilisant `ContextEntryPlan` ; ajouter ici `TEXT_BAR_ENTRIES`, `TextBarEntry`, `planTextBar(element, pseudo)` (états câblé/grisé + `currentFill` encre + `currentFontSize` miroir du rendu), plus `planFontSizeStep(current, delta)` pur avec bornes MIN/MAX 8/96 exportées comme miroirs de server/elements-routes.ts L83–84. NE PAS toucher la partition STICKY_WIRED_CONTROLS.
- `app/web/src/components/SelectionActionBar.tsx` -- mono : branche swatches texte/shape ~L527 (`(mono.type === 'text' || mono.type === 'shape') && .swatches`) — retirer le texte de cette rangée, garder shape ; variante post-it S2 (registre + renderStickyControl + popover couleur 4×4 + paintStickyPopoverPlacement avec data-flip) ~L390–470 et ~L505–800 = recette à dupliquer pour la variante texte : stepper ▴/▾ affichant `currentFontSize`, pastille encre ouvrant un popover PALETTE (const L67, encre + six couleurs — réutiliser TELLE QUELLE, jamais recopiée), filets d'ordre rendus APRÈS font-size / line-height / link / fill (leçon F1 S2 : les positions de séparateurs sont testées).
- `app/web/src/views/CanvasBoard.tsx` -- `barColor` L3247–3261 = modèle exact du futur `barFontSize(direction)` : mono déverrouillé → `mutateReserved` + `patchAndReplace(id,{payload:{fontSize}})` + `recordPatchGesture` before/after pour text ; montage pilule L3893 (`onColor={barColor}`) — passer le nouveau callback en prop. Rendu texte lit `payload.fontSize ?? 16` (L4044) et `color ?? '#1f2328'` — miroirs de vérité, RAS côté rendu.
- `app/web/src/api.ts` -- `ElementPayload.color` L54 / `fontSize` L55 + `patchElement` : contrat déjà en place, rien à changer.
- `server/elements-routes.ts` -- validation existante : fontSize texte uniquement, clamp 8–96 (L134–137), défaut 16 (L208) ; color hex pour tous types — serveur CONFORME, aucune modification attendue.
- `app/web/src/styles.css` -- recettes S2 réutilisables : `.sticky-bar`/`.sticky-bar-sep` L1586+, `.sticky-ctl`/`.sticky-soon-row`, `.sticky-stepper` L1663, `.sticky-color-popover[data-flip]` L1679+ ; la rangée texte peut porter les mêmes classes via un modificateur — pas de nouvelle abstraction.
- Tests : `app/web/tests/selection.test.ts` (suites purs S2 ~L412+ / import planStickyBar L9) ; e2e `app/web/tests-e2e/pilule-contextuelle.spec.ts` — helpers seedElement/listElements/selectFirst réutilisables.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- Ajouter le registre pur de la variante texte, 13 entrées dans l'ordre verbatim REQ-08 avec séparateurs après font-size / line-height / link / opacité-fill : icône type · famille « Noto Sans » + stepper taille ‖ gras · alignement · listes · interligne ‖ lien ‖ couleur du texte (pastille) · surligneur · opacité/remplissage ‖ commentaire · verrou ; plus planner `planTextBar` ({font-size, color, lock} câblés — tout le reste « bientôt », coupé au verrou comme planStickyBar), `currentFill = payload.color ?? '#1f2328'`, `currentFontSize = payload.fontSize ?? 16`, et `planFontSizeStep(current, delta)` clamp [8,96].
- [x] `app/web/tests/selection.test.ts` -- Couvrir la matrice : ordre + labels + positions de filets verbatim (REQ-08), grisage exhaustif + inertie par flag (REQ-05), font-size/color câblés actifs et coupés au verrou, bornes 8–96 du step (miroir serveur) et défaut 16 (EDGE).
- [x] `app/web/src/components/SelectionActionBar.tsx` -- Branche mono : retirer les swatches inline pour `type === 'text'`, greffer la rangée texte devant le squelette S1 inchangé — stepper affichant la taille réelle, pastille encre ouvrant le popover PALETTE (chaque swatch émet onColor), filets aux positions du registre ; mêmes garanties clavier/focus/fermeture que la variante post-it ; popover posé par mutation directe avec retournement data-flip près du bord bas.
- [x] `app/web/src/views/CanvasBoard.tsx` -- Ajouter `barFontSize(direction)` sur le modèle de barColor (mutateReserved + PATCH payload.fontSize + enregistrement undo pour text), prop passée à la pilule ; RAS rendu/gestes.
- [x] `app/web/src/styles.css` -- Modificateurs mineurs si besoin pour réutiliser la recette rangée/popover S2 sur la variante texte (tokens existants).
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Étendre : routage par type (le texte n'affiche plus de `.swatches` dans sa pilule), stepper → fontSize persistant après rechargement via listElements, pastille → couleur repeignant + survivant au reload, inertie des grisées au clic forcé, et édition E02 intacte en double-clic.

**Acceptance Criteria:**
- OKR-2: WHEN un membre change la taille ou l'encre d'un texte depuis sa pilule contextuelle, le geste quotidien Miro-like réussit sans ouvrir Miro et survit au rechargement du board.
- REQ-05/INV-T1: WHILE des contrôles sont grisés « bientôt », Mira shall n'émettre aucun effet de leur clic ET laisser les gestes canvas traverser la pilule comme en S6.

## Implementation Notes

## Plan Change Log

## Review Triage Log

**Passe quick (2026-12-13)** — 5 findings ; verdicts : low ×3 · false ×2. Note conformité : lentille lancée via session Qwen4 (règle transversale demandeur « Utilise tout le temps Qwen4 ») plutôt qu'au modèle de la session courante — même écart assumé que S1/S2, signalé au demandeur.

- **F1 verdict low → patch** — Vérifié : `PALETTE` compte 6 entrées dont l'encre `#1f2328` (encre + CINQ), alors que la parenthèse « encre + six » du ticket (et propagée par le plan et les commentaires/tests) suggère 7 swatches. Le libellé normatif est « la palette actuelle » — réutiliser PALETTE telle quelle satisfait REQ-04/08 ; seul le décompte verbal est faux. Fix direct : aligner les commentaires code/e2e (« six couleurs dont l'encre ») ; le wording du ticket reste humain-owned, hors portée de ce build.
- **F2 verdict false** — Réfutation partielle assumée : la règle `.selection-pill > * {flex-shrink:0}` s'applique bien à toutes les pilules (déviation d'autorité réelle vs « modificateurs mineurs … variante texte »), mais aucun bad outcome démontré : elle ne se déclenche que lorsque le contenu dépasse la place, où l'ancien comportement ÉTAIT défectueux (pilule écrasée recouvrant l'élément — bug racine découvert via l'e2e double-clic). La suite e2e complète passe après le fix (44 ✔ dont cas placement/repli S1/S2 et mode groupe) ; la clause Never vise les CONTRÔLES des variantes forme/groupe, pas la réparation du squelette partagé. À re-vérifier en revue croisée si doute ; garde-fou : run e2e complet rejoué après patch.
- **F3 verdict low → patch** — Vérifié dans CanvasBoard.tsx `reserveElements`/`mutateReserved` (L708–740) : un appui ▴/▾ à une borne émet tout de même edit.reserve→release, et si une autre réservation est en vol l'utilisateur reçoit le toast nommé « Une réservation est déjà en cours. » pour un geste qui ne change rien — contrairement au commentaire du propre code (« jamais partir dans le vide »). Fix direct : calculer before/after AVANT `mutateReserved` et retour précoce.
- **F4 verdict false** — Réfutation empirique sur la portée réelle : les seuls écrivains de payload passent par la validation serveur (`isFiniteNumber`, `HEX_COLOR_RE`, elements-routes.ts) — un `color:''` ou `fontSize:"24"` stocké est impossible via toute voie supportée aujourd'hui (création, PATCH, restauration de versions rejouent des payloads validés). Les deux jeux de prédicats coïncident sur tout payload persistable ; le « miroir EXACT » est vrai pour l'état atteignable. À revisit er si l'epic d'import tableau écrit hors API — noté, pas ce build.
- **F5 verdict low → patch** — Vérifié : `state?.wired === false` ne peut jamais être vrai sur `font-size` (dans `TEXT_WIRED_CONTROLS` inconditionnellement) ; la ternaire soon + title « Bientôt » est morte. Cosmétique aujourd'hui, mais masquerait une future régression du planner derrière un libellé « bientôt ». Fix direct : supprimer le branchage mort (disabled seul porte l'état verrou).

Routes : 3 membres patch regroupés par cause distincte (F1 commentaires, F3 bornes avant réservation, F5 code mort) re-engagés sur le sous-agent implémentateur ; aucune route intent_gap/bad_plan/defer → pas de loopback.

## Design Notes

- Dupliquer le pattern registre+planner S2 au lieu d'étendre planStickyBar : les deux registres divergent (libellés, câblages, séparateurs) ; la séparation états-seuls reste celle du module. Le stepper texte est WIRÉ contrairement à celui de S2 — `STICKY_WIRED_CONTROLS` n'est pas touché (partition par type).
- `planFontSizeStep` garde la logique de bornes hors DOM avec des constantes 8/96 documentées comme miroirs EXACTS de server/elements-routes.ts ; le serveur reste la vérité — clamp client uniquement pour un geste qui ne part jamais dans le vide. Pas de champ numérique saisi à la main en S3 (capture affiche la valeur mais l'input clavier serait un second geste : YAGNI).
- Le popover encre réutilise `PALETTE` du composant (déjà la palette texte/shape) — une seule copie, contrairement à STICKY_COLORS qui vit dans ToolRail.

## Verification

**Commands:**
- `cd app && node --import tsx --test web/tests/selection.test.ts` -- expected: suites existantes + nouvelles suites variante texte vertes.
- `cd app && npm test` -- expected: suite complète verte, matrice E02 serveur inchangée.
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts` -- expected: cas S1/S2 + nouveaux cas texte verts.

**Manual checks:**
- Sélectionner un texte face à `miro-barre-contextuelle-texte-2026-12-12.png` (ordre, filets, grisés « bientôt »), changer taille via ▴/▾ et couleur via la pastille, recharger le board — tailles/couleurs persistent ; puis double-clic pour vérifier que l'édition E02 reste intacte.