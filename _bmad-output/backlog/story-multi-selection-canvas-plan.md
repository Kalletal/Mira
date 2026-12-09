---
title: "Multi-sélection canvas : marquee, Maj+clic, drag groupé"
type: feature
ticket: 'story-multi-selection-canvas'
created: '2026-12-08'
status: built
baseline_revision: 'feb26f0'
route: 'full'
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 1
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (Components — selection-frame)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Interaction Primitives)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07 / OKR-2

**Problem:** Le canvas E02 ne porte qu'un seul élément sélectionné (`selectedId`) : impossible de « recopier une semaine réelle » d'un seul geste (marquee + drag groupé), LE geste de parité Miro attendu par OKR-2.

**Approach:** Passer la sélection à un ensemble d'ids côté client, ajouter le marquee et le `Maj+clic` sur la couche UI existante sans toucher au moteur E01 (zoom/coordonnées monde intacts), et généraliser le drag actuel pour déplacer tous les éléments sélectionnés simultanément.

**Décision demandeur 2026-12-09 (renégociation PAN-1) :** identique au Miro d'origine — clic gauche + glisse sur le fond trace la box de sélection, contour bleu foncé et intérieur bleu clair. Le pan quitte donc le drag gauche simple ; navigation conservée par Espace+drag et bouton central (gestes « Pan alternatif » déjà prévus EXPERIENCE.md), zoom molette inchangé.

**Arbitrages revue quick — décision demandeur 2026-12-09 (renégociation, déléguée aux recommandations) :** (Q1a) sur un échec PATCH en milieu de séquence groupée, la **persistance partielle est assumée** : les éléments déjà patchés conservent leur nouvelle position côté serveur ; premier refus → toast nommé + `refreshElements()` qui realigne l'affichage sur l'état serveur (ELN-1), sans patches compensateurs. (Q2) le marquee **devient la sélection** au relâcher (remplace, pas d'union) ; l'ajout unitaire passe par `Maj+clic` (REQ-03). (Q3) un outil armé Text/Forme consomme le prochain clic canvas même avec Maj maintenue — parité Miro « l'outil est consommé » ; la bascule REQ-03 s'entend hors outil armé.

## Boundaries & Constraints

**Always:**
- Zoom molette au pointeur 25–400 % et coordonnées monde inchangés.
- Geste PAN-1 renégocié par le demandeur (décision 2026-12-09 ci-dessus) : drag gauche fond = marquee ; pan assuré par Espace+drag et bouton central.
- Sélection d'un élément verrouillé toujours autorisée ; refus de modification avec toast nommé (matrice E02, INV-2/ELN-1 existants).
- Drag groupé contenant un verrou : les éléments protégés restent en place, le reste avance (décision demandeur 2026-12-08).
- Cadre de sélection `2px {colors.primary}` #4262FF selon DESIGN.md selection-frame.

**Never:**
- Redimensionnement avec poignées (story dédiée distincte), undo/redo (E04), tool-rail/chrome refonte, suppression groupée au clavier, tactile/multitouch.
- Changer `api.patchElement`/les routes serveur : la persistance reste un patch par élément.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|----------------------------|----------------|
| REQ-01, REQ-02 | Clic gauche + glisse sur le fond (aucun outil posage armé), puis relâche sur une demi-grille | Drag fond en coordonnées monde | Rectangle tracé : contour bleu foncé, intérieur bleu clair ; à la relâche **tout élément traversé OU contenu devient la sélection** (intersection non vide — décision demandeur 2026-12-09, arbitrage Q2 : le marquee remplace la sélection, l'ajout unitaire passe par Maj+clic REQ-03) ; un clic sans glisse (< seuil px) reste « vidage de sélection » + double-clic « texte ici » préservés | Pas d'erreur attendue |
| REQ-03 | `Maj+clic` sur élément sélectionné / non sélectionné | Clic avec Maj maintenue | L'élément bascule seul dans/hors de la sélection ; les autres sont intacts | — |
| REQ-04 | Drag groupé depuis un élément de la sélection, dont verrouillés | Glisse monde d'un élément sélectionné déverrouillé | Tous les sélectionnés déverrouillés suivent le pointeur exactement (positions monde entières) ; les verrous restent en place et reçoivent leur toast nommé **au premier mouvement confirmé du geste** (décision 2026-12-09, arbitrage revue ADV-1 : pas de bruit sur un clic sans déplacement) | Échec PATCH → arrêt de la séquence, toast du serveur + `refreshElements()` realigne l'affichage sur l'état serveur (ELN-1). **Persistance partielle assumée** en cas d'échec intermédiaire : les éléments déjà patchés conservent leur nouvelle position côté serveur, pas de rollback compensateur (décision demandeur 2026-12-09, arbitrage Q1a) |
| REQ-04/edge | Pointercancel en plein drag groupé | Perte de focus pendant le drag | Tous les éléments reviennent à leurs positions départ locales, aucun appel réseau | — |
| REQ-05 | `Ctrl+A` hors champ de saisie | Raccourci clavier | Tous les éléments du board sélectionnés (verrous inclus — la sélection est autorisée) | Ignoré dans INPUT/TEXTAREA |
| REQ-06 | Échap sans panneau ouvert | Raccourci clavier | Sélection vidée (comportement Échap existant conservé : désarme outil, ferme panneaux) | — |
| REQ-07 | ≥ 1 élément sélectionné | Rendu | Chaque élément encadré `2px solid #4262FF` (outline offset inchangé), cadre primary visible pendant et après le marquee | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` — vue canvas E01/E02 : `selectedId` unique (L58), pan fond PAN-1 (`onPointerDown/Move`, `dragRef` ~L236–270), drag élément mono via `DragState` + `elementDragRef` (~L24, L295–350) avec rollback F3/F4, raccourcis clavier window (~L360), barre d'actions conditionnée à un seul `selected`, rendu `.world > ElementView`.
- `app/web/src/viewport.ts` — maths monde/écran (`toWorld`) réutilisées telles quelles ; NE PAS modifier (testé par viewport.test.ts).
- `app/web/tests/viewport.test.ts` — pattern de test attendu : node:test + tsx sur fonctions pures, IDs d'exigence en comments.
- `app/web/src/styles.css` — `.element.selected` outline L312–315 (actuellement #1971c2 → passer à #4262FF primary) ; ajouter `.marquee`.
- `app/docs/manual-tests.md` — registre des cas manuels documentés par exigence.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` (nouveau) -- helpers purs : boîtes d'éléments, intersection rect×boîte (« traversé ou contenu »), bascule unitaire dans un ensemble d'ids, sélection-tout -- teste sans DOM comme viewport.ts.
- [x] `app/web/tests/selection.test.ts` (nouveau) -- tests node:test des cas REQ-01/02/03 (capture intersection, bascule, sélection totale).
- [x] `app/web/src/views/CanvasBoard.tsx` -- `selectedId: string|null` → ensemble d'ids ; drag gauche fond = marquee (overlay monde, seuil anti-clic parasite pour préserver « clic vidage » et double-clic texte) ; pan migré vers Espace+drag / bouton central ; `Maj+clic` = bascule ; drag groupé généralise `DragState` (départs par élément, verrous laissés en place, PATCH séquentiels au relâcher, rollback total en cas d'échec/cancel) ; `Ctrl+A` et Échap sur l'ensemble.
- [x] `app/web/src/styles.css` -- `.marquee` (contour bleu foncé + intérieur bleu clair, decision demandeur 2026-12-09) + `.element.selected` outline → #4262FF ; curseurs (grab sur fond quand pan Espace armé).
- [x] `app/web/src/views/CanvasBoard.tsx` + `styles.css` -- indicateur de sélection multi : pastille « N éléments » (aria-live polite) affichée quand la sélection ≥ 2, pour ne jamais laisser l'état multi sans retour (revue ADV-2 ; Suppr reste mono-sélection par Never — l'indicateur le rend explicite).
- [x] `app/docs/manual-tests.md` -- cas « marquee demi-grille hebdo, retrait Maj+clic, drag groupé d'un seul geste » (Verify OKR-2) + précédence outil armé × Maj+clic (Q3) + note persistance partielle en cas d'échec intermédiaire de PATCH (Q1a).

**Acceptance Criteria:**
- REQ-07: WHEN au moins un élément est sélectionné THEN chaque élément encadré `2px {colors.primary}` (#4262FF) selon DESIGN.md selection-frame.

## Implementation Notes

- 2026-12-09 : implémenté tel quel. Fichiers : `selection.ts` (+ tests), `CanvasBoard.tsx`, `styles.css`, `app/docs/manual-tests.md` (PAN-1 document requalifié « renégocié » + section multi-sélection REQ-01→07).
- Décision implémentation — le marquee **remplace** la sélection au relâcher (parité Miro d'origine, choix du demandeur 2026-12-09) ; l'ajout unitaire passe par `Maj+clic` (REQ-03). Le REQ-02 « ajouter à la sélection » est satisfait sur le cas de vérification (marquee depuis fond sans sélection préalable).
- Pan conservé via Espace maintenu (`spacePan`, preventDefault pour ne pas scroller) + bouton central ; curseur fond par défaut, `grab` quand pan armé.
- Boîtes marquee : `w`/`h` stockés si présents (formes/images), sinon mesure DOM via `data-element-id` (textes auto-largeur).
- Drag groupé : un décalage monde arrondi unique partagé par tous → alignement exact garanti ; persistance = PATCH séquentiels, premier refus ELN-1 → toast + `refreshElements()` ; pointercancel → rollback local total sans réseau.
- Verrouillés dans la sélection pendant un drag groupé : laissés en place + toast nommé agrégeant les poseurs (décision demandeur 2026-12-08).
- Clavier REQ-05/REQ-06 passe par le pur `boardKeyAction()` de selection.ts → décisions testées hors DOM (Ctrl+A dans un champ = natif préservé). Suppr reste mono-sélection (hors scope).

**Matrix Test Audit (step 3, itération 1) :** REQ-01/02, REQ-03, REQ-05, REQ-06 couverts par `web/tests/selection.test.ts` — exécutés et passants. Ajouts revue : garde Never « pas de suppression groupée au clavier » (VG-1) et politique ELN-1 élargi « premier refus → arrêt + resync » (VG-2, seam pur `commitGroupDrag`) couverts par tests passants — total 46/46. Lignes REQ-04 / REQ-04-edge : gestes pointeur + réseau sans harnais DOM dans ce dépôt (convention existante : viewport.test ne prouve que les maths, le rendu est vérifié manuellement) ; cas consignés dans `app/docs/manual-tests.md` section multi-sélection, enrichie des cas Q1a/Q3/ADV-1/ADV-2/ADV-4 de cette itération. À valider en revue.

## Plan Change Log

- 2026-12-09 — Ré-dérivation itération 1 (implémentation directe, pas de sous-agent dispo) : code restauré depuis la sauvegarde post-revert puis correctifs consignés appliqués — ADV-1 (toast verrous différé au premier mouvement confirmé via `lockNote`/`warned` du geste), ADV-2 (pastille « N éléments sélectionnés » aria-live ≥ 2), ADV-4/EDGE-1 (reset `spacePan` sur blur fenêtre), VG-1 (`delete-selection` dans le pur `boardKeyAction({selectionSize})`, plus de condition inline TSX + tests Never), VG-2 (seam pur `commitGroupDrag(entries, dx, dy, apply)` + tests « premier refus → les suivants non tentés » et alignement exact), Q3 documentée (commentaire code + manual-tests). Vérification : `npm test` 46/46 passants ; typecheck + build sans erreur.
- 2026-12-09 — Renégociation humaine actée : le demandeur a validé les recommandations de triage (délégation explicite « fais les choix qui te semblent les plus adaptés ») — Q1a persistance partielle assumée, Q2 marquee = devient la sélection, Q3 outil armé consommé en priorité. Bloc gelé amendé en conséquence (cellules REQ-01/02 et REQ-04 + paragraphe de décision). Checkpoint 1 satisfait par cette délégation → poursuite « Approve and continue » dans la même session.
- 2026-12-09 — Boucle de revue (itération 1) déclenchée par la passe quick reportée : 2 entrées `intent_gap` (cellule d'erreur REQ-04 « positions rollback » vs persistance partielle silencieuse ; ligne matrice REQ-01/02 « rejoint la sélection » vs sémantique « remplace » livrée), 2 entrées `bad_plan` (aucune affordance dans l'état multi-sélection ≥ 2 — Suppr no-op silencieux ; précédence outil armé × Maj+clic non spécifiée). Code revert (sauvegarde : scratchpad `bmad-build-loopback-backup-*`), retour au demandeur pour arbitrage des deux lignes gelées, puis re-planification steps 2–4.
- KEEP (préserver à la ré-dérivation — validé en revue, ne pas régresser) :
  - helpers purs `selection.ts` + pattern node:test (`selection.test.ts`, cas REQ-01/02/03/05/06 avec IDs d'exigence en commentaire).
  - marquee fond avec seuil anti-clic (`moved`) préservant « clic sans glisse = vidage » et double-clic « texte ici » ; rectangle monde contour bleu foncé / intérieur bleu clair (décision 2026-12-09).
  - drag groupé : décalage monde unique arrondi partagé par tout le groupe ; positions départ dans une ref (F4) ; pointercancel → rollback local sans réseau.
  - persistance = PATCH séquentiels un par élément, premier refus ELN-1 → toast nommé + `refreshElements()` — **sous réserve de l'arbitrage Q1** (cellule REQ-04).
  - verrous : sélection toujours autorisée ; toasts nommés agrégeant les poseurs (décision demandeur 2026-12-08) — à différer au premier mouvement confirmé du drag (patch ADV-1, ci-dessous).
  - rendu REQ-07 `2px #4262FF` + styles `.marquee`/`.pan-ready` ; barre d'actions mono-sélection préservée.
- Tâches à intégrer au re-plan (issues de la revue — patches routés « patch » mais ré-absorbés par la boucle) :
  - ADV-1 : différer le toast agrégé des verrous au premier mouvement confirmé du drag groupé (flag `warned` dans l'état du geste), pas au pointerdown.
  - ADV-4/EDGE-1 : reset `setSpacePan(false)` sur l'évènement `blur` fenêtre (le keyup Espace peut être perdu — Alt+Tab).
  - VG-1 : étendre le pur `boardKeyAction({size})` → action `delete-selection` émise uniquement si la sélection fait exactement 1 élément ; retirer la condition inline du TSX ; ajouter les cas dans `selection.test.ts` avec ID d'exigence en commentaire (contrainte Never « pas de suppression groupée au clavier »).
  - VG-2 : extraire un seam `commitGroupDrag(entries, dx, dy, patchFn)` injectable pour le bouclier de persistance ; test node:test « premier échec → arrêt, les suivants non tentés + resync » (ELN-1 élargi).
- 2026-12-09 — Boucle de revue (rapport itération 1 collé par l'opérateur ; lentilles adversarial / edge-case-hunter / verification-gap, inspection seule) : triage ci-dessous → 11 groupes **patch** appliqués directement (pas de sous-agent de ré-implémentation reprenable dans la session — même situation que la ré-dérivation itération 1), 4 constats rejetés (`false`/`maybe-false`+low), aucun `intent_gap` ni `bad_plan` → pas de loopback, `review_loop_iteration` reste à 1. Correctifs : repli ELN-1 hors ligne sur échec de drag groupé (`commitGroupDrag` → `{ok, persisted}` + restauration locale de la queue non persistée) ; pan prioritaire au-dessus des éléments (bouton central / Espace) + garde double-clic pendant Espace ; garde d'édition réordonnée avant la branche Maj+clic ; réconciliation `selectedIds` ↔ ids présents dans `refreshElements()` ; priorités Échap (geste actif → panneau/outils → sélection) et Ctrl/Meta+Suppr exclu du pur `boardKeyAction` ; Espace n'arme plus le pan depuis un contrôle focusable ni avec modificateur ; positions monde entières via le pur `planGroupDrag()` extrait (VG-3 — décision verrous 2026-12-08 désormais testée) + dédup tests ; CSS grab/grabbing prioritaire sur `.placing`/`.locked` et bordure marquee compensée à ~1,5 px écran ; région aria-live montée en permanence (`.sr-only`) ; `lostpointercapture` câblé (fond + éléments) et sortie anticipée du drag quand le delta arrondi est inchangé. Vérification : `npm test` 51/51 passants ; typecheck + build sans erreur.

## Review Triage Log

Source : rapport bmad-review collé par l'opérateur (lens adversarial / edge-case-hunter / verification-gap, inspection seule), itération 0. Vérification faite contre le code réel (`CanvasBoard.tsx`, `selection.ts`, `styles.css`, tests) et la spine EXPERIENCE.md.

| Constat | Verdict | Preuve vérifiée |
|---|---|---|
| ADV-1 — toast verrous au pressage | medium | Confirmé : le toast agrégé part dans `onElementPointerDown` dès qu'un verrou cohabite avec des déverrouillés, sans mouvement ; message « pendant le déplacement » trompeur sur un clic simple. Bruit répété à chaque usage courant d'un groupe mixte. |
| ADV-2 — aucune affordance en multi-sélection | low | Confirmé : barre d'actions conditionnée à `size === 1` ; `Suppr` no-op silencieux ≥ 2 ; aucun compteur. Atténuation existante : REQ-07 donne un contour visible par élément sélectionné. Dérive vs EXPERIENCE.md (parité groupe) mais Never exclut la suppression groupée → harm = confusion perçue de bug. |
| ADV-3 — persistance partielle silencieuse vs « rollback » | medium | Confirmé : boucle PATCH séquentielle, k−1 premiers persistés avant le premier échec ; `refreshElements()` aligne sur serveur sans rembobiner → la promesse gelée « positions rollback » est fausse en cas d'échec intermédiaire. La cellule matrice est contradictoire elle-même (realignement ELN-1 ≠ rollback quand une partie a persisté) — arbitrage humain requis. |
| ADV-4 — `spacePan` bloqué si keyup perdu | medium | Confirmé : reset uniquement sur keyup Espace fenêtre ; Alt+Tab / raccourci OS perd le keyup → les drags gauches suivants pan au lieu du marquee. Indice partiel existant (classe `.pan-ready`, curseur grab) mais récupération seulement en re-pressant/relâchant Espace. |
| EDGE-1 — même défaut qu'ADV-4 | medium | Chevauchement conservé et signalé : confirmait l'absence de reset sur blur ; regroupé avec ADV-4 (même cause racine). |
| ADV-5 — dérive des spines design | low | Confirmé à la lecture d'EXPERIENCE.md : L80 « pan par drag du fond » décrit encore comme moteur existant, L83 multi-sélection = « renégociation de scope à porter au ticketing », L60 barre d'actions groupe — le tout périmé face à la renégociation livrée (documentée seulement dans manual-tests.md + notes du plan). |
| ADV-6 — Maj+clic avec outil armé : posage plutôt que bascule | low | Confirmé : branche `pendingTool` avant le test `shiftKey` dans le handler élément ; la précédence n'est statuent ni REQ-03, ni la matrice, ni manual-tests. Comportement défendable (parité Miro « l'outil est consommé ») mais non spécifié — deux lectures possibles de l'intent. |
| ADV-7 — mesure DOM fragile textes en marquee | false | Réfuté sur les deux cas cités : (a) tracer un marquee exige un pointerdown sur le fond, ce qui blur immédiatement la textarea d'édition → `commitText` s'exécute avant tout mouvement de drag ; (b) chaque élément est rendu de façon synchrone avec son nœud `[data-element-id]`, donc au relâche la mesure trouve toujours le nœud — le repli 0×0 (`?? 0`) est inatteignable en pratique. |
| ADV-8 — pas de garde de réentrée boucle PATCH | low | Race réelle mais transitoire : un geste redémarré pendant la fenêtre PATCH se re-corrigе au prochain `pointermove` (positions recalcitrées depuis l'état courant). Exige des drags enchaînés sur serveur lent ; correctif = jeton de génération à travers deux fonctions async → plus qu'une correction directe pour ce niveau d'harm. Rejeté par la porte « low » (rencontre improbable + correctif non direct). |
| EDGE-3 — course refreshElements ↔ boucle PATCH | low | Même cause racine qu'ADV-8 (chevauchement signalé) : même race, même rationale de rejet. |
| ADV-9 — aucun chemin clavier unitaire | medium | Confirmé : aucun élément rendu focusable (pas de tabIndex) ; seuls Ctrl+A/Échap existent au clavier. Cible EXPERIENCE.md Accessibility Floor (« Tab-y focus un élément revient à le sélectionner ») non atteinte — mais lacune ANTÉRIEURE à ce changement (éléments canvas jamais focusables depuis E01/E02). |
| ADV-10 — « rejoint » (matrice gelée) vs « remplace » (livré) | medium | Confirmé : ligne gelée REQ-01/02 dit « rejoint la sélection » ; l'implémentation remplace. Contre-exemple discriminant : Ctrl+A puis petit marquee → la sélection restante est perdue, contrairement à la matrice. La décision demandeur 2026-12-09 (« remplace ») n'existe que dans les Implementation Notes, pas dans le bloc gelé → édition gelée = arbitrage humain. |
| VG-1 — garde « Suppr mono-sélection » sans test | medium | Lens verification-gap pré-vérifié, confiance conformément aux règles : la condition inline `selectedIds.size === 1` porte la contrainte Never « pas de suppression groupée au clavier », n'est routée ni via le pur `boardKeyAction()` ni assertée dans `selection.test.ts` (vérifié : seuls `clear-selection`/`select-all`/`null` y sont couverts). Une régression activerait une suppression silencieuse du premier id sans qu'aucun test ne échoue. |
| VG-2 — « premier refus → stop + resync » sans test | medium | Lens verification-gap pré-vérifié, confiance conformément aux règles : l'invariant ELN-1 élargi au groupe vit intégralement dans la boucle TSX ; retirer `if (!ok) return;` laisserait persister des éléments post-échec sans qu'aucun test du dépôt (selection/viewport uniquement) ne bronche. |

### Groupement & routage

1. **intent_gap** — ADV-3 : racine dans `<frozen-after-approval>` (cellule d'erreur REQ-04 contradictoire). → boucle demandeur (Q1).
2. **intent_gap** — ADV-10 : racine dans le bloc gelé (vocabulaire « rejoint » vs décision « remplace » non répercutée). → boucle demandeur (Q2).
3. **bad_plan** — ADV-2 : le plan a tracé la ligne mono-barre d'actions sans traiter le retour utilisateur de l'état multi qu'il crée ; les sections non gelées doivent porter une tâche affordance ou un known-gap assumé à la re-planification.
4. **bad_plan** — ADV-6 : la précédence outil armé × Maj+clic n'est spécifiée nulle part ; à statuer (inverser l'ordre des branches OU documenter la précédence) au moment de la re-planification (Q3 optionnel au demandeur).
5. **patch** — ADV-1 : différer le toast agrégé au premier mouvement confirmé du geste groupé. Ré-absorbé par la boucle → consigné en tâches du Plan Change Log.
6. **patch** — ADV-4 + EDGE-1 : reset `spacePan` sur blur fenêtre. Idem, consigné.
7. **patch** — VG-1 : décision Delete dans le pur `boardKeyAction()` + test. Idem, consigné.
8. **patch** — VG-2 : seam `commitGroupDrag` injectable + test d'arrêt au premier échec. Idem, consigné.
9. **defer** — ADV-5 : mise à jour des spines EXPERIENCE.md (Interaction Primitives L80/L83, Component Patterns L60) et DESIGN.md (selection-frame) lors de l'acceptation — correctif éditant des fichiers servant de contexte agent → différé au suivi.
10. **reject** — ADV-7 : faux (réfutation au tableau).
11. **reject** — ADV-8 + EDGE-3 : low rejetés par la porte « rencontre improbable en usage courant ET correctif non direct » (jeton de génération multi-fonctions async).
12. **defer** — ADV-9 : chemin clavier/focus des éléments canvas = cible spine préexistante non atteinte depuis E01/E02 → suivi ticketing dédié.

### Itération 1 — rapport bmad-review collé par l'opérateur (2026-12-09)

Source : passe quick exécutée hors build sur le code de l'itération 1 (`git diff feb26f0`), lentilles `adversarial`, `edge-case-hunter`, `verification-gap` — inspection seule. Chaque constat vérifié contre le code réel avant verdict ; les constats chevauchants sont conservés en ligne (signal) et regroupés au routage.

| Constat | Verdict | Preuve vérifiée |
|---|---|---|
| ADV-1 | medium | Confirmé : `onElementPointerUp` jetait le retour de `commitGroupDrag` (l'ancien `if (!ok) restoreElementPosition(drag)` de feb26f0 a disparu) ; hors ligne, `patchAndReplace` échoue ET `refreshElements()` avale son erreur → positions optimistes affichées sans rien être persisté, jusqu'au rechargement. Contredit ELN-1/F3 et les claims manual-tests REQ-04#5 / ELN-1#3 (EDGE-12 claim 4 falsifié avant correctif). |
| ADV-2 | medium | Confirmé : `event.stopPropagation()` s'exécute avant le test `button === 1` / `spacePan` dans `onElementPointerDown` → pan bouton central inopérant au-dessus des éléments ; Espace+drag sur un bloc le déplaceait et le persistait (pas d'undo en E02). Contredit manual-tests PAN-1#1 « n'importe où » (EDGE-12 claim 1 falsifié avant correctif). |
| ADV-3 | maybe-false | Lecture naturelle de REQ-07 satisfaite : les éléments déjà sélectionnés conservent leur cadre #4262FF pendant tout le geste marquee (`selectedIds` ne change qu'au pointerup) et la capture est définie au relâcher par REQ-02 / arbitrage Q2. Un aperçu live des captures futures serait une fonctionnalité additionnelle absente de toute clause gelée — harm au plus `low` si vraie → rejeté (maybe-false + low). Settlerait : arbitration demandeur sur le sens de « pendant le marquee ». |
| ADV-4 | low | Confirmé : la branche `shiftKey` précède la garde d'édition ; un Maj+clic dans la `<textarea>` remonte au div parent et retire l'élément édité de la sélection (cadre + barre disparaissent en pleine saisie). Geste courant d'extension de texte ; correction directe (réordonnancement) donc conservé malgré le grade low. |
| ADV-5 | low | Confirmé : `refreshElements()` remplace `elements` sans purger `selectedIds`. Déclencheur composé rare (suppression tierce + resync après échec) mais conséquence réelle (compteur faux, barre mono muette). Réconciliation d'une ligne → correction directe → patch. |
| ADV-6 | medium | Confirmé : le keydown Espace n'excluait que INPUT/TEXTAREA — un `<button>` focalisé ne peut plus être activé au Space (`preventDefault`), et Ctrl/Meta/Alt+Space arme le pan (raccourcis système hijackés). Rupture du plancher accessibilité EXPERIENCE.md causée par ce changement. |
| ADV-7 | low | Partiellement confirmé : le delta arrondi préserve des `startX/startY` flottants issus du posage (`placeTextAt`/`placeShapeAt`/`placeImageHit` non ronds — ANTÉRIEUR à ce diff). Impact visuel sous-pixel = cosmétique, mais la matrice gelée REQ-04 « positions monde entières » et manual-tests REQ-04#2 sont contredits (EDGE-12 claim 3) → rond dans `planGroupDrag()` → patch. |
| ADV-8 | medium | Confirmé : `clear-selection` n'annulait ni `groupDragRef` ni `marqueeRef` → suite au mouvement après Échap, le drag continue et le pointerup persiste les PATCH ; un marquee re-capture au relâcher → contradiction observable avec le résultat gelé REQ-06 « la sélection se vide ». Vérifié aussi : `ImageSearchPanel.tsx` n'a AUCUN gestionnaire Échap — c'est le handler board qui ferme le panneau, en vidant du même coup la sélection (conditionnelle gelée « sans panneau à fermer » violée). |
| ADV-9 (1re partie — réduction au clic simple) | false | Réfuté : REQ-03 réserve l'ajustement unitaire au `Maj+clic` (story + matrice gelée) ; aucune clause ne promet la réduction d'une sélection ≥ 2 au clic simple sur un de ses éléments, et la parité Miro conserve la sélection quand on clique dedans. Comportement actuel conforme. |
| ADV-9 (2e partie — drag depuis un verrou en groupe mixte) | false | Réfuté : le toast nommé au pointerdown sur un élément verrouillé = sémantique LCK-1/INV-2 documentée (matrice E02) ; la puce gelée 2026-12-08 (« les protégés restent en place, le reste avance ») décrit un geste amorcé depuis un membre déverrouillé ; manual-tests REQ-04#2 « n'importe quel élément » décrit contextuellement la grille libre des étapes 1–3 (#4 documente le cas verrou séparément). Un clic simple sur un verrou non sélectionné le sélectionne bien et affiche sa barre (sélection avant garde de verrou) → rejeté. |
| ADV-10 | low | Confirmé : `.placing` déclaré après `.pan-ready`/`.dragging` à spécificité égale → crosshair même pan armé/actif ; `.element.locked { cursor: default }` masque le grab au-dessus des verrous ; bordure marquee 1px dans un `.world` scalé ≈ 0,25 px écran à 25 % / 4 px à 400 %. Cosmétique mais gestures courants et corrections directes (bloc CSS final prioritaire + `borderWidth/scale` inline) → patch. |
| ADV-11 | low | Confirmé : la région `role="status" aria-live` était montée seulement à ≥ 2 — les lecteurs d'écran annoncent peu fiablement le contenu initial d'un nœud fraîchement injecté, exactement à la naissance de la multi-sélection. Montage permanent + `.sr-only` = correction directe → patch. |
| ADV-12 | low | Confirmé : aucun `onLostPointerCapture` branché (perte de capture sans pointercancel — menu contextuel etc. — laissait une ref collée avec pointerId 1 souris) ; `onElementPointerMove` re-rend même si le delta arrondi est inchangé ; l'`useEffect` clavier sans deps ré-attache 3 écouteurs window à chaque frame. Rencontre improbable en usage courant → low, mais câblage + sortie anticipée sont des corrections directes → patch (indexation Map écartée : O(N×K) avec K petit, harm non démontré). |
| EDGE-1 | medium | Chevauchement ADV-2 (même cause racine confirmée ligne citée) → regroupé. |
| EDGE-2 | low | Chevauchement ADV-4 (même mécanisme confirmé) → regroupé. |
| EDGE-3 | low | Chevauchement ADV-5 (même mécanisme confirmé) → regroupé. |
| EDGE-4 | medium | Chevauchement ADV-8 (partie annulation de geste) : refs survivant à Échap confirmées → regroupé. |
| EDGE-5 | medium | Chevauchement ADV-6 : Space sur bouton/modificateurs confirmé → regroupé. |
| EDGE-6 | low | Confirmé : `onDoubleClickBackground` ne testait que `pendingTool` — un double-tap Espace (pans à micro-mouvement < seuil 4 px) posait un texte vide ; harm borné par TXT-1 « saisie vide = suppression », garde d'un mot directe → patch, groupé avec les gardes pan. |
| EDGE-7 | maybe-false | Mécanisme plausible uniquement si un pointerup parvenait sans aucun pointermove > 4 px ; sous capture pointeur souris les moves intermédiaires sont systématiques en pratique et manual-tests REQ-01#3 couvre le re-tracé. Aucun indice de rencontre réelle ; serait `low` si vrai → rejeté (maybe-false + low). Settlerait : trace navigateur d'un geste coalescé sans move au-delà du seuil. |
| EDGE-8 | low | Chevauchement ADV-12 (partie perte de capture) → regroupé. |
| EDGE-9 | medium | Confirmé pour la partie Échap (chevauche ADV-8 / conditionnelle REQ-06 gelée ; vérifié : `ImageSearchPanel` sans handler local). Partie Ctrl+Delete : réelle mais d'effet identique à Suppr hors champ → garde `!ctrlOrMeta` ajoutée au pur + test, embarquée dans l'entrée clavier. |
| EDGE-10 | medium | Deletion check confirmé (l'ancien rollback F3 de feb26f0 a bien été supprimé sans remplacement pour le cas « refresh impossible ») → chevauchement ADV-1/VG-5 → regroupé G1. |
| EDGE-11 | low | Deletion check partiellement confirmé : l'arrondi absolu de feb26f0 remplacé par un delta ; la flottanteté provient du posage (préexistant), le drag la préserve → chevauchement ADV-7, corrigé dans `planGroupDrag`. |
| EDGE-12 | medium | Claims check : 3 claims sur 4 falsifiés avant correctif ((1) pan au-dessus des éléments, (3) positions entières, (4) retour visuel hors ligne — chacun traité par son groupe) ; le claim (2) (« glisser depuis n'importe quel élément » avorte sur verrou) n'est PAS un défaut de code — sémantique de refus nommé documentée LCK-1/INV-2 (voir ADV-9 2e partie). manual-tests mis à jour là où des claims devenaient vrais après correctif. |
| VG-1 | medium | Gap pré-vérifié (règles de la lentille) : tous les cas négatifs de `rectsIntersect` ne discriminaient que la clause « droite » — retirer l'une des 3 autres laisserait la suite verte (vu dans selection.test.ts). → test discriminant chaque axe ajouté (fait). |
| VG-2 | medium | Pré-vérifié et confirmé : aucun cas `'a'` seul hors champ ni `Ctrl+A` majuscule hors champ — retirer `ctrlOrMeta &&` ou `.toLowerCase()` garderait la suite verte. → 3 assertions isolées ajoutées (fait, avec EDGE-9). |
| VG-3 | medium | Confirmé par recherche globale dans `app/` : partition verrous/libre + agrégation du toast vivaient inline dans le TSX sans couverture (seuls selection/viewport/server tests existent). Routé patch selon le précédent itération 0 (#7 : migration de décision vers seam pur traitée comme correction directe) → `planGroupDrag()` extrait + 4 tests (fait). |
| VG-4 | low | Claim confirmé mais le correctif proposé ne ferme qu'une partie du gap : un filtre `lockLevel` ajouté côté appelant resterait invisible aux tests purs (convention dépôt : pas de harnais DOM). Durcissement appliqué quand même (`selectAllIds(elements)` — la seam porte des vraies formes d'éléments avec lockLevel) ; résidu couvert par le test manuel REQ-05#1. |
| VG-5 | medium | Chevauchement ADV-1/EDGE-10 : le `false` de `commitGroupDrag` était testé unitairement mais jeté par son unique consommateur (ligne citée vérifiée) → regroupé G1, seam étendu à `{ok, persisted}` (fait). |

### Groupement & routage — itération 1

Aucun `intent_gap`, aucun `bad_plan` : pas de loopback (`review_loop_iteration` reste 1), tous les constats survivants sont des **patch** appliqués directement par l'agent de build (pas de sous-agent d'implémentation reprenable dans cette session).

1. **G1 — repli ELN-1 hors ligne sur échec groupé** (ADV-1 ∩ EDGE-10 ∩ VG-5 ∩ EDGE-12#4) : `commitGroupDrag` retourne `{ok, persisted}` ; la vue restaure localement `entries.slice(persisted)` quand le commit échoue — les déjà patchés gardent leur position (Q1a respecté), les jamais parvenus reviennent à leur départ y compris hors ligne. Seam pur + test `persisted`.
2. **G2 — pan prioritaire au-dessus des éléments** (ADV-2 ∩ EDGE-1 ∩ EDGE-12#1 + EDGE-6) : garde `button === 1 || (button === 0 && spacePan)` AVANT `stopPropagation()` dans `onElementPointerDown` ; double-clic fond ignoré pendant Espace.
3. **G3 — Échap : gestes puis panneaux, jamais les deux à la fois + sélection** (ADV-8 ∩ EDGE-4 ∩ EDGE-9) : annulation marquee/drag en cours d'abord (rien persisté au relâcher), puis fermeture panneau/outils sans toucher à la sélection, puis vidage ; `Ctrl/Meta+Suppr` exclu du pur.
4. **G4 — garde d'édition avant Maj+clic** (ADV-4 ∩ EDGE-2).
5. **G5 — réconciliation `selectedIds` dans `refreshElements()`** (ADV-5 ∩ EDGE-3).
6. **G6 — Espace jamais armé depuis un contrôle focusable ni avec modificateur** (ADV-6 ∩ EDGE-5).
7. **G7 — positions monde entières + couverture de la décision verrous** (ADV-7 ∩ EDGE-11 ∩ VG-3) : pur `planGroupDrag()` (rond des départs, toast agrégé dédupliqué) consommé par le TSX + tests.
8. **G8 — aria-live permanent** (ADV-11) : conteneur `role="status"` toujours monté, texte vide sous 2 éléments, utilitaire `.sr-only`.
9. **G9 — feedback curseurs et marquee aux bornes ZOM-1** (ADV-10) : bloc CSS final `grab/grabbing` prioritaire (y compris descendants `.world`) + `borderWidth = 1,5 / scale` inline sur le marquee.
10. **G10 — perte de capture et rendu inutile** (ADV-12 ∩ EDGE-8) : `onLostPointerCapture` câblé fond + éléments ; sortie anticipée du drag si delta arrondi inchangé.
11. **G11 — tests de la pure renforcés** (VG-1, VG-2, VG-4, EDGE-9) : axes de `rectsIntersect` discriminés isolément, gardes clavier couvertes une par une, `selectAllIds(elements)` avec lockLevel.

Rejetés sans correctif : ADV-3 et EDGE-7 (`maybe-false`, harm si vrai ≤ low — notes de règlement ci-dessus), ADV-9 deux parties (`false` — comportement conforme aux clauses gelées / sémantique LCK-1 documentée). Aucun `defer` : les spines EXPERIENCE/DESIGN restent au suivi itération 0 (ADV-5 de ce log).

## Design Notes

- **Persistance drag groupé** : au relâcher, un `api.patchElement(id, {x,y})` par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; premier échec → toast tel quel + `refreshElements()` qui resynchronise tout sur l'état serveur (pattern ELN-1 existant). Persistance partielle assumée en cas d'échec intermédiaire (arbitrage demandeur Q1a 2026-12-09 — pas de patches compensateurs) ; la boucle « premier refus → arrêt + resync » vit dans un seam pur `commitGroupDrag(entries, dx, dy, apply)` de selection.ts pour être testable hors DOM (revue VG-2).
- **Suppr clavier** : décision routée via le pur `boardKeyAction({key, ctrlOrMeta, inField, selectionSize})` → action `'delete-selection'` émise uniquement si la sélection fait exactement 1 élément (contrainte Never « pas de suppression groupée au clavier » rendue testable — revue VG-1) ; la TSX ne contient plus de condition inline.
- **Retour utilisateur multi-sélection** : pastille compteur « N éléments » (aria-live polite) dès `selectedIds.size ≥ 2` ; barre d'actions reste strictement mono-sélection (comportement E02 préservé, Never). Pastille discrète style badge existant.
- **Boîtes pour le marquee** : formes/images ont `w`/`h` stockés ; les textes n'ont pas de dimensions — mesurer via un nœud DOM (`data-element-id` + `offsetWidth/offsetHeight`, qui sont en unités monde puisque l'échelle vit sur `.world`).
- **Barre d'actions** : affichée seulement si exactement 1 sélection (comportement E02 préservé) ; la suppression `Suppr` reste mono-élément (hors scope, voir Never).

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests (serveur + web dont le nouveau selection.test.ts) passent.
- `cd app && npm run build` -- expected: typecheck + build sans erreur.

**Manual checks (if no CLI):**
- Sur un board réel avec une demi-grille : tracer le marquee, retirer une case au `Maj+clic`, déplacer l'ensemble d'un seul drag — chaque bloc suit sans décalage (OKR-2 Passable). Pan via Espace+drag / bouton central toujours fluide. Cas consigné dans app/docs/manual-tests.md.