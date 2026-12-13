---
title: 'La barre post-it affiche ses contrôles à la Miro'
type: feature
ticket: '2'
created: '2026-12-13'
status: built
baseline_revision: 'ee040c3'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-04/06 · REQ-05 · REQ-06 (variante post-it + routage par type) · INV-T1 · INV-T2 · OKR-2

**Problem:** Un pense-bête sélectionné reçoit la même pilule générique que les autres types ; Miro affiche au contraire une barre contextuelle propre au post-it (`miro-barre-contextuelle-post-it-2026-12-12.png`) avec sa pastille couleur de remplissage, et le routage par type doit être posé ici pour S3 (texte) et S4 (forme).

**Approach:** Ajouter dans la pilule mono une variante post-it portant les contrôles de la capture dans l'ordre — tous grisés « bientôt » sauf la pastille couleur (câblée sur le PATCH `payload.color` existant via `barColor`, serveur déjà conforme pour sticky) et le commentaire (grisé, Q2=A S1). Le routage par type s'appuie sur un registre + planner purs dans `selection.ts`, même pattern que `planContextMenu`.

**Décision (demandeur 2026-12-13) :** Q1=B — squelette S1 partagé INCHANGÉ : la rangée de contrôles post-it + la pastille couleur se greffent DEVANT les boutons E02 existants (Verrouiller/Protéger nommés, Créer un cadre, Supprimer) ; menu ⋮ inchangé. Aucun bouton retiré pour le type post-it ; parité capture complète éventuellement revisitée en S5.

## Boundaries & Constraints

**Always:** INV-T1 (canvas/viewport/gestes intacts) · INV-T2 (matrice verrous E02 inchangée, contrôles de modification désactivés post-it verrouillé, refus nommés au toast) · squelette S1 partagé inchangé : ancrage live `place()`/`reposition()`, repli ⋯, menu ⋮ et ses handlers, gestures traversant la pilule par stopPropagation.

**Never:** Toucher `viewport.ts`, le moteur de gestures, l'édition texte E02 ni les raccourcis copier/coller ; ne pas changer le comportement de pose et d'édition texte du post-it existant ; ne pas câbler le texte riche (police/stepper/B·I·S/alignement/puces/lien/interligne), « Convertir en », commentaire, z-order/calques — grisés « bientôt » inertes (Boundaries épopée) ; rien côté serveur (`payload.color` déjà validé hex pour tous types) ; ne pas rebrancher la variante texte/forme — S3/S4.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 routage | Sélectionner un post-it puis sélectionner un texte | mono sticky → variante post-it affichée ; ensuite mono texte | Contrôles du type affiché (pas ceux du post-it) ; squelette S1 partagé inchangé entre les types | — |
| REQ-04/06 couleur | Choisir une couleur dans la pastille, recharger le board | PATCH `{payload:{color}}` via `barColor`→`mutateReserved` | Post-it repeint (fill déjà lu depuis `payload.color`) ; couleur persiste après rechargement | Refus verrou → pipeline E02 existant : toast nommé, jamais muet |
| REQ-05 inertie | Cliquer « Convertir en » ou un contrôle de texte riche / commentaire sur la variante post-it | bouton disabled natif + marqueur « bientôt » | Aucun effet, ni clic ni clavier ; jamais focusable (convention rail-soon) | — |
| INV-T2 verrouillé | Post-it verrouillé/protégé : ouvrir la pastille, tenter une couleur | contrôles de modification désactivés (y compris pastille couleur) | Aucun geste muet ; refus autrui nommé comme E02 | matrice serveur rejouée inchangée |
| EDGE défaut | Post-it sans `payload.color` au payload | rendu avec fill par défaut (`STICKY_FALLBACK_FILL`) | La pastille/actif de palette reflète le fill réellement affiché, pas une couleur inventée | — |

</frozen-after-approval>

## Code Map

- `app/web/src/components/SelectionActionBar.tsx` -- branche mono (~L275–390) : swatches text/shape L~318 (jamais affichés pour sticky), verrous E02, Créer un cadre / Supprimer, bouton ⋮ + menu ; c'est ici que la variante post-it s'insère. `planContextMenu` (~L246) = pattern planner-consommé à répliquer par type ; palette texte `PALETTE` L65 — NE PAS réutiliser pour le sticky (palette figée 16 couleurs).
- `app/web/src/selection.ts` -- doctrine purs+node:test : registres purs (`CONTEXT_MENU_GROUPS` L950, `ORGANIZER_ENTRIES` L984) + planners états-seuls (`planContextMenu` L1042–1067, `ContextEntryPlan`, `ContextLockSummary`) — la variante post-it ajoute ici son registre et son planner, réutilisables S3/S4.
- `app/web/src/components/ToolRail.tsx` -- `STICKY_COLORS` L21 : palette FIGÉE de 16 couleurs exportée (source de vérité unique des couleurs post-it) ; grille popover 4×4 existante ~L386–395 = recette visuelle à répliquer côté pilule.
- `app/web/src/views/CanvasBoard.tsx` -- `barColor` L3242–3255 : mono → `mutateReserved` + PATCH `{payload:{color}}` quel que soit le type (l'early-return ne gatedue QUE la pile undo texte/forme) ; montage pilule L3887–3905 ; rendu sticky lit `el.payload.color ?? STICKY_FALLBACK_FILL` L4125 (`'#ffffff'` L204). Pipeline couleur : RIEN à changer.
- `app/web/src/api.ts` -- `ElementPayload.color` L54 + `patchElement` L323 ; contrat PATCH générique déjà en place.
- `app/server/elements-routes.ts` -- validation payload : `color` hex pour tous types, sticky avec `merged.color ??= STICKY_PLACE_COLOR` L128–132/L204–216 — serveur déjà conforme (tests elements.test.ts L174+ rejouent).
- `app/web/src/styles.css` -- `.selection-pill` L1383, `.swatch`/anneau actif L1564–1574, lignes menu grisées `.ctx-item`/`.ctx-soon` L1470–1528 ; recette popover grille 4×4 L1950+.
- Tests : `app/web/tests/selection.test.ts` (suites purs ~L412+) ; e2e `app/web/tests-e2e/pilule-contextuelle.spec.ts` — helpers seedBoard/seedElement/listElements réutilisables pour les cas post-it.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- Ajouter le registre pur de la variante post-it (contrôles verbatim de la capture dans l'ordre : Convertir en · police « Auto » + stepper taille · gras/italique/souligné · alignement · puces · lien · interligne ‖ pastille couleur ‖ commentaire · verrou) + planner `planStickyBar(element, pseudo)` renvoyant états câblé/grisé par contrôle (texte riche et Convertir en/commentaire grisés ; couleur câblée sauf verrou) — logique testable hors DOM, réutilisable S3/S4.
- [x] `app/web/tests/selection.test.ts` -- Tester l'ordre/labels conformes à la capture (REQ-06), le grisage exhaustif + inertie par flag (REQ-05), la couleur câblée active sur fill courant et coupée au verrou (INV-T2).
- [x] `app/web/src/components/SelectionActionBar.tsx` -- Branche mono : routage par type — variante post-it affichant la rangée de contrôles du planner (boutons disabled « bientôt » pour les grisés) + pastille couleur ouvrant un popover des 16 `STICKY_COLORS` (import, jamais recopié), chaque swatch émettant `onColor` ; greffée DEVANT le squelette S1 inchangé (décision Q1=B : verrous nommés E02, Créer un cadre, Supprimer, menu ⋮).
- [x] `app/web/src/styles.css` -- Style de la rangée post-it + popover couleur 4×4 ancré sur la pilule (tokens existants, recette rail-popover ; pas de nouvelle abstraction).
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Étendre la spec : routage par type (post-it affiche sa variante, un texte ensuite n'affiche pas ses contrôles), couleur PATCH `{payload:{color}}` persistant après rechargement du board, inertie des grisés au clic forcé.

**Acceptance Criteria:**
- REQ-06: WHEN un post-it est sélectionné, la pilule affiche les contrôles de `miro-barre-contextuelle-post-it-2026-12-12.png` dans l'ordre du ticket ; WHEN un autre type est sélectionné ensuite, ses propres contrôles s'affichent (pas ceux du post-it).
- OKR-2: WHEN un membre repeint un pense-bête depuis la pilule, le geste quotidien d'édition Miro-like fonctionne et survit au rechargement du board.

## Implementation Notes

## Plan Change Log

- 2026-12-13 — Implémentation livrée : registre `STICKY_BAR_ENTRIES` + planner `planStickyBar` (selection.ts, réutilisables S3/S4) ; variante post-it greffée devant le squelette S1 inchangé avec popover couleur 4×4 (`STICKY_COLORS` importé de ToolRail) et rangée styled `.sticky-*` ; tests purs + e2e étendus. Vérification : `npm test` (424 ✔), `npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts` (16/16 ✔). Aucun écart au plan ; échec PRÉEXISTANT nav-settings-entry.spec.ts hors périmètre (non rejoué ici, spec isolée verte).

## Review Triage Log

**Passe quick (2026-12-13)** — 6 findings ; verdicts : medium ×2 · low ×2 (+1 rejet règle-low) · false ×1. Note conformité : lentille lancée via session Qwen4 (règle transversale demandeur « Utilise tout le temps Qwen4 ») plutôt qu'au modèle de la session courante — même écart assumé que S1, signalé au demandeur. Évènement de run : l'arbre a été stashé/restauré par le demandeur en cours de passe (« WIP story 2.2 barre postit », pop sur bionic/s2-barre-postit) ; la lentille a lu le diff stagé (fichier), pas l'arbre — revue valide.

- **F1 verdict medium → patch** — Vérifié dans SelectionActionBar.tsx L543–548 : le filet est rendu AVANT le contrôle pour `line-height` et `color`, soit aux positions [link|SEP] et [line-height|SEP], alors que l'ordre du ticket (« interligne ‖ pastille couleur ‖ commentaire ») et le commentaire du propre diff (« APRÈS l'interligne et APRÈS la pastille couleur ») demandent [line-height|SEP] et [color|SEP]. Filet excédentaire entre Lien et Interligne, filet manquant entre Pastille et Commenter — parité capture REQ-06 cassée silencieusement (aucun test ne vérifie les filets). Fix direct : rendre le filet après ces deux entrées + une assertion e2e de position.
- **F2 verdict false** — Réfutation empirique : le scénario décrit (« clic sur .element-text intercepté par la scrim, test incapable de passer ») contredit 4 exécutions réelles vertes (vérif implémentateur ×1, orchestratrice ×2 à 16/16, relance ciblée ×1 post-restauration), dont l'assertion `popover toHaveCount(0)` + `.sticky-bar toHaveCount(0)` après le clic — ces assertions ne deviennent vraies que si la sélection a bien changé et le popover démonté. Le mécanisme de blocage invoqué n'a pas lieu ; claim spécifique démenti à la localisation citée.
- **F3 verdict low → patch** — Vérifié : le fallback disabled générique de renderStickyControl (L425–429) étiquette inconditionnellement « Bientôt — X » / aria « X — bientôt », y compris pour `lock` câblé coupé par verrou ({enabled:false, wired:true}) — là où le menu ⋮ voisin (L489–490) conditionne explicitement sur !wired. Tooltip/lecteur d'écran trompeur quotidien sur post-it verrouillé ; aucune portée comportementale. Fix direct : répliquer la ramification conditionnelle du menu ⋮.
- **F4 verdict medium → patch** — Vérifié : `.sticky-color-popover` est ancré exclusivement sous la pilule (top calc(100%+…)) dans .canvas-container overflow:hidden ; la pose par défaut de planActionBarPlacement place la pilule au-dessus d'une sélection proche du bord bas, donc le popover pend vers/dans le bord et se coupe — rangées de swatches inatteignables. Le menu ⋮ S1 a déjà une recette mesurée de retournement (paintCtxPlacement/subVertFlip) : fix borné en réplique directe (variante data-flip haut + mesure), aucune surface publique ajoutée.
- **F5 verdict low → rejet (règle low)** — Réel mais rencontre improbable au quotidien : exigerait qu'un futur change désynchronise trois copies de '#ffffff' (Server STICKY_PLACE_COLOR préexistant, CanvasBoard STICKY_FALLBACK_FILL préexistant, nouveau STICKY_DEFAULT_FILL documenté comme miroir assumé du rendu). Le nettoyage propre (constante partagée relocalisée entre views/pur) ajoute de la complexité transversale — au-delà d'une correction directe. Rejeté avec cette note ; à revisit er si S3/S4 touchent les palettes.
- **F6 verdict low → patch** — Vérifié par xxd : pilule-contextuelle.spec.ts se termine sur `});` sans newline final (`\ No newline at end of file` au diff) — correction directe d'une ligne, embarquée avec le patch F1 (même fichier).

Routes : 4 membres patch (re-engagement implémentateur Qwen4), aucune route intent_gap/bad_plan/defer → pas de loopback.

## Design Notes

- Routage par type = registre pur + planner (même séparation états/effets que `planContextMenu`) : le composant ne contient aucune décision câblé/grisé, ce qui prépare S3/S4 sans nouvelle abstraction.
- Pastille couleur ≠ swatches texte : politique figée du post-it (16 couleurs rail) — popover 4×4 réutilisant `STICKY_COLORS` importé depuis ToolRail, source de vérité unique ; le dot affiche le fill courant (`payload.color ?? fill rendu`).
- Contrôles texte riches rendus en boutons nativement disabled avec « bientôt » (convention rail-soon S1) — aucune logique d'engine introduite.

## Verification

**Commands:**
- `cd app && node --import tsx --test web/tests/selection.test.ts` -- expected: suites existantes + nouvelles suites post-it vertes.
- `cd app && npm test` -- expected: suite complète (web+server) verte, matrice E02 serveur inchangée.
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts` -- expected: cas S1 + nouveaux cas post-it verts (l'échec PRÉEXISTANT nav-settings-entry.spec.ts hors périmètre).

**Manual checks:**
- Poser un post-it, l'éditer depuis la nouvelle barre (couleur surtout) face à `miro-barre-contextuelle-post-it-2026-12-12.png` (ordre, grisés « bientôt »), recharger et revérifier ; sélectionner un texte pour constater que sa variante diffère.
