---
title: 'La pilule contextuelle ancrée remplace la barre d''actions et porte le menu ⋮ identique'
type: feature
ticket: '1'
created: '2026-12-12'
status: built
baseline_revision: '9cd15f5'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/epic-toolbar-contextuel-element/miro-menu-plus-element-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-07 · INV-T1, INV-T2, INV-T3 · OKR-2

**Problem:** Sélectionner un élément affiche une barre plate générique (Verrouiller/Protéger/Créer un cadre/Supprimer) alors que Miro affiche une pilule contextuelle ancrée se terminant par un menu ⋮ complet ; le demandeur exige la reprise « à l'identique » de `miro-menu-plus-element-2026-12-12.png`.

**Approach:** Remplacer le rendu `.element-actionbar` par une pilule ancrée (même planner d'ancrage, mêmes replis) portant les contrôles existants + un menu ⋮ terminal listant verbatim les 16 entrées de la capture : celles dont Mira a déjà l'engine sont câblées sur les handlers actuels, le reste grisées « bientôt » inertes.

**Decisions (demandeur 2026-12-12) :** Q1=A — les contrôles E02 existants restent visibles dans la pilule en S1 (swatches texte/forme, état verrou + lever/retrait nommé, ratio cadre, Créer un cadre, Supprimer), le ⋮ s'ajoute en terminal ; rien ne migre avant S2–S5. Q2=A — « Ajouter un commentaire » et « Effacer le contenu » sont grisées « bientôt » (pas d'engine ancré sur la sélection).

## Boundaries & Constraints

**Always:** INV-T1 (canvas/viewport/gestes intacts) · INV-T2 (matrice verrous E02 inchangée, refus nommés au toast) · INV-T3 (aucun chrome fantôme hors cadre visible ; gestes canvas traversent la pilule par `stopPropagation` comme aujourd'hui).

**Never:** Toucher `viewport.ts`, le moteur de gestures, l'édition texte E02 ni son mode champ. Ne pas rebrancher la multi-sélection en profondeur — sa variante viendra en S5 (ne rien perdre du comportement groupe actuel). Ne pas câbler z-order/calques, Copier le lien, copie PNG, style, Lier, modèle, Export .csv, Info (« bientôt ») ni le texte riche. Garder l'ancrage live sous zoom/pan (`reposition()` imperative handle) et le repli pastille « ⋯ ». Ne pas réintroduire `.element-actionbar` dans le DOM ou le CSS.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Mono-sélection post-it/texte/forme/cadre | Pilule ancrée affichée près de l'élément ; plus aucun `.element-actionbar` au DOM/CSS | — |
| REQ-02/03 | OPEN_MENU | Clic sur ⋮ en mono-sélection | 16 entrées, ordre/séparateurs conformes à la capture ; raccourcis affichés (Ctrl + C…) ; sous-menu Organiser conforme | Entrées sans engine : désactivées, aucune ouverture d'action |
| REQ-04 | WIRED_ACTION | Choisir Copier / Dupliquer / Supprimer / Créer un cadre dans le ⋮ | Same effets que les actions presse-papiers/sélection courantes (Ctrl+C/D/Delete, cadre englobant) | Refus verrou autrui → toast nommé E02 existant, jamais muet |
| REQ-05 | DISABLED_ENTRY | Clic sur une entrée grisée (ex. Exporter au format .csv) | Aucun effet ; état désactivé visible avec « bientôt » | Inerte au clic et au clavier (bouton disabled) |
| REQ-07 / INV-T2 | LOCKED_STATE | Élément verrouillé/protégé (dont protégé autrui) | Pilule reflète l'état ; lever/retrait nommés comme E02 ; modification autrui refusée au toast nommé | Notes `mutateReserved`/serveur conservées verbatim |
| INV-T3 | OFFSCREEN | Sélection pannée hors cadre visible | Pilule et menu ⋮ cachés (visibility hidden, comme la barre S6) | Aucune interception de geste |

</frozen-after-approval>

## Code Map

- `app/web/src/components/SelectionActionBar.tsx` -- à remplacer : branches mono/groupe, ancrage `place()` via `planActionBarPlacement`, handle impératif `reposition()`, repli pastille ⋯, `contain()` anti-traversée.
- `app/web/src/views/CanvasBoard.tsx` -- montage L3867–3882 (props barColor/barLock/barUnlock/barDelete/onCreateFrame/onFrameRatio) ; handlers barre L3227–3290 ; presse-papiers : refs L1496–1507, `performCopy()` ~L1523, `performDuplicate()` ~L1642, `createPastedCopies` L1548 ; clavier via `boardKeyAction` (selection.ts L118–149 : Ctrl+C/V/X/D, Delete) dispatché L3003–3110 ; toasts `showToast()` L340.
- `app/web/src/selection.ts` -- purs testés : `planActionBarPlacement`, `COLLAPSED_ACTION_BAR_SIZE`, `rectsIntersect`, `boardKeyAction` ; c'est ici (doctrine purs+node:test) que vit le planner du menu ⋮ à ajouter.
- `app/web/src/clipboard.ts` -- `planCopy()` L79 / `planPasteSpecs()` L122 réutilisés par Copier/Dupliquer via les fonctions du board, pas recopiés.
- `app/web/src/styles.css` -- `.element-actionbar` L1381–1425 (+`.action-pill`, `.swatches`, `.frame-ratio-group`) ; coquille partagée `.pill-floating` L127–140 ; recette ⋮ avec sous-menus existante : `.board-menu`/`.board-menu-sub`/`.board-menu-scrim` L1021–1093 (entrées désactivées muted L1035–1056).
- Pattern « bientôt » : `ToolRail.tsx` L253–256 (`rail-soon`, bouton disabled jamais focusable) — même convention pour les entrées grises.
- Tests : `app/web/tests/selection.test.ts` (suites S6 ancrage ~L412, groupe ~L480) ; matrice E02 serveur `app/server/tests/elements.test.ts` (rejouer, ne pas modifier). Pas de test DOM du composant aujourd'hui.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- Ajouter un registre pur du menu contextuel : 16 entrées verbatim (labels, raccourcis affichés, séparateurs, sous-menu Organiser) + planner `planContextMenu(selection, pseudo)` décidant câblé/grisé « bientôt » par entrée et l'état verrou — logique testable hors DOM.
- [x] `app/web/tests/selection.test.ts` -- Tester le planner : ordre/séparateurs conformes à la capture (REQ-02), raccourcis (REQ-03), grisage exhaustif A1 + inertie signalée par flag (REQ-05), verrous mono et protégé autrui (REQ-07/INV-T2).
- [x] `app/web/src/components/SelectionActionBar.tsx` -- Remplacer la barre plate par la pilule contextuelle : contrôles existants conservés en surface + bouton ⋮ terminal ouvrant le menu du planner ; Copier/Dupliquer/Supprimer/Créer un cadre câblés sur callbacks ; entrées grises `disabled` avec « bientôt » ; conserver `place()`/`reposition()`, repli ⋯, `contain()` (INV-T3).
- [x] `app/web/src/views/CanvasBoard.tsx` -- Câbler les nouveaux callbacks de la pilule sur `performCopy`/`performDuplicate` et les handlers barre existants ; aucune modification des chemins verrous/presse-papiers eux-mêmes.
- [x] `app/web/src/styles.css` -- Retirer `.element-actionbar`, ajouter le style pilule + menu ⋮ (coquille `.pill-floating`, tokens radius/z du `.board-menu`) ; garder les règles des swatches/ratio tant que S3–S5 ne les retirent pas.
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Spec e2e permanente ajoutée après audit de matrice (REQ-01 DOM/CSS par type, dispatch réel ⋮ REQ-04 × 4 cas, inertie REQ-05) — le smoke temporaire de l'implémenteur avait couvert ces lignes puis été supprimé.

**Acceptance Criteria:**
- REQ-01: WHEN un post-it, un texte, une forme ou un cadre est sélectionné, la pilule ancrée s'affiche et aucun élément `.element-actionbar` n'existe plus au DOM ni dans styles.css.
- INV-T2: WHEN l'élément est protégé par un autre membre, les entrées d'action refusent avec le toast nommé E02 existant (matrice serveur rejouée inchangée).
- OKR-2: WHEN un membre édite depuis la sélection, Copier/Dupliquer/Supprimer/Créer un cadre fonctionnent depuis la pilule comme avant (geste quotidien Miro-similar).

## Implementation Notes

- 2026-12-12 (sous-agent implémentation, session Qwen4) — `CONTEXT_MENU_GROUPS` : 16 entrées groupées [5,4,1,3,2,1] ; positions des filets relevées pixel par pixel sur la capture ; raccourcis à la casse exacte Miro (« shift » minuscule). `ORGANIZER_ENTRIES` 5 entrées verbatim.
- Décisions d'interprétation signalées pour revue : « Verrouiller » du menu câblé sur `barLock('simple')` (engine E02, absent des listes Never ; coupée dès qu'un verrou est posé) ; « Supprimer » coupé sur protégé autrui (miroir du bouton pilule) ; Organiser reste interactivable comme navigation, ses 5 entrées internes toujours grisées ; ⋮ mono uniquement (multi = S5) ; pas de fermeture Échap dédiée (scrim/re-clic), cohérent avec les menus existants.
- Menu posé ENFANT de la pilule : suit l'ancrage live et se masque avec elle hors cadre (INV-T3) ; retournement mesuré before-paint sous/near-edge (`data-vert`/`data-horiz`, conteneur overflow hidden).
- Échec e2e PRÉEXISTANT non lié constaté : `nav-settings-entry.spec.ts:45` attend un drawer sans « Favoris » (ajout story S11 antérieur à la baseline, spec jamais mise à jour) — hors périmètre S1, à traiter ailleurs.
- Vérifications orchestratrice : selection.test 113/113 ✓ ; npm test 417/417 ✓ ; playwright pilule-contextuelle 9/9 ✓ (spec relancée et lue personnellement).

## Plan Change Log

## Review Triage Log

**Passe quick (2026-12-12)** — 7 findings ; verdicts high/medium : 3 medium · low : 2 · false : 1 · rejet règle-low : 1. Note conformité : lentille lancée via session Qwen4 (règle transversale demandeur « Utilise tout le temps Qwen4 ») plutôt qu'au modèle de la session courante — écart assumé et signalé au demandeur.

- **F1 verdict medium → patch** — Vérifié : `organizerTop` est mesuré (useLayoutEffect ~L176) mais jamais lu ; `.ctx-sub` n'a aucun `top` en CSS ni inline → panneau ancré en position statique de flux, pas sur la rangée Organiser. Divergence visible de la capture à chaque ouverture du sous-menu (REQ-02 « conforme »). Fix direct : consommer l'état mesuré en style inline.
- **F2 verdict medium → patch** — Vérifié dans styles.css/TSX : le menu par défaut (`right: 0`) s'étend vers la GAUCHE ; la condition `overflowsRight = pb.right + pad > cb.right && pb.left - mw >= cb.left` teste un débordement à droite quasi impossible (pilule clamped) et sa vérification de « tiens » est inversée par rapport au CSS `left: 0`. Près du bord gauche du canvas le menu reste clippé par overflow:hidden. Harm réel : entrées invisibles sur sélection proche du bord — scénario quotidien.
- **F3 verdict medium → patch** — Vérifié : EXPERIENCE.md L96 (context: du plan) exige « menus ⋮ = popovers fermés par Échap avec restitution du focus » ; le menu livré n'a ni handler Escape ni restitution. La note d'implémentation « non exigé par la matrice » ne dispense pas du document UX normatif listé au context:. Fix direct et borné.
- **F4 verdict low → patch** — Vérifié : fermeture de `ctxOpen` sur `[selectionKey]` en useEffect post-peinture ; un changement de sélection clavier (Ctrl+A etc.) menu ouvert laisse une frame du popover rendu pour l'élément B. Fix direct : useLayoutEffect.
- **F5 verdict false** — Réfutation : la scrim couvre tout hors-popover tant qu'il est ouvert, exactement comme la recette `.board-menu-scrim` livrée (menus tableau/topbar) — clic-hors = fermeture du disclosure est le pattern existant et la comportement Miro ; les entrées du popover restent interactives (z-56 au-dessus de la scrim). Aucun critère gelé ni doc UX ne exige l'inverse.
- **F6 verdict low → rejet (règle low)** — Réel mais encounter quotidien improbable (gesture zoom/pan PENDANT que le menu est ouvert) et tout fix sérieux ajouterait une mesure pendant le geste, contre la doctrine « aucun state au geste » du composant ; fermeture/réouverture rafraîchit. Rejeté sans preuve supplémentaire.
- **F7 verdict low → patch** — Vérifié : `renderCtxItem(entry, groupIndex)` ne lit jamais groupIndex ; suppression directe de la signature et de l'appel (fix trivial, donc conservé plutôt que rejeté).

Routes : 4 membres patch (même re-engagement implémentateur), aucune route intent_gap/bad_plan/defer → pas de loopback.

## Design Notes

- Le menu ⋮ n'est pas une nouvelle abstraction : c'est la recette `.board-menu`/`.board-menu-sub` + scrim existante, recopiée en classes propres à la pilule (doctrine styles.css : menus composés par contexte, tokens partagés).
- Les entrées câblées réutilisent les handlers du board ; le planner pur ne décide que l'état (câblé/grisé), jamais l'effet — même séparation logique/effet que `planBulkAction`.

## Verification

**Commands:**
- `cd app && node --import tsx --test web/tests/selection.test.ts` -- expected: toutes les suites S6 existantes vertes + nouvelles suites menu.
- `cd app && npm test` -- expected: suite complète (web+server) verte, matrice E02 serveur inchangée.

**Manual checks:**
- Sélectionner chaque type d'élément sur un board peuplé ; ouvrir le ⋮ face à `miro-menu-plus-element-2026-12-12.png` (ordre, séparateurs, raccourcis).
- Rejouer la matrice verrous E02 depuis la pilule et zoom/pan existant sans régression (note risque medium de la story).

