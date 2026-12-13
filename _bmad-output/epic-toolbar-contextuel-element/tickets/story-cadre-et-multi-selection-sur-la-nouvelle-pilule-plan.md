---
title: 'Cadre et multi-sélection sur la nouvelle pilule, sans régression'
type: feature
ticket: '5'
created: '2026-12-13'
status: built
baseline_revision: '4665208fd7325344fe81b1b8dcc4bf80f06f456f'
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
  - app/web/src/selection.ts
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#interaction-primitives
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-10 · INV-T1, INV-T2 · OKR-2

**Problem:** La pilule contextuelle (S1–S4) a remplacé la barre plate, mais les deux derniers régimes de sélection — cadre mono (ratio epic-cadre REQ-13) et multi-sélection groupée (couleur/verrous/suppression E02/S6) — n'ont jamais eu de preuve bout-en-bout qu'ils survivent sans régression aux épopées livrées E02, S6 et epic-cadre.

**Approach:** Conserver tels quels la variante cadre déjà posée sur la pilule (groupe ratio mono-frame + squelette E02) et le mode groupe existant (swatches/verrous/créer un cadre/supprimer — « comme aujourd'hui », REQ-10 littérale), puis bâtir la suite de régression bout-en-bout promise par le ticket : cadre+ratio persistants, marquee multi groupé avec refus nommés E02, suppression mono/multi, gestes clavier copier/coller/dupliquer, pan/zoom wheel — chaque cas des épopées livrées rejoué au vert.

## Boundaries & Constraints

**Always:** INV-T1 (rendu canvas, `viewport.ts`, gestes pointeur inchangés ; les suites viewport/gestes existantes passent SANS modification) · INV-T2 (matrice verrous E02 nommée : tout refus — move/lock-lift/suppression par autrui sur protégé — porte le toast nommé, jamais muet) · squelette S1 partagé inchangé · pipeline `mutateReserved` + `recordPatchGesture` pour tout PATCH (inchangé ici).

**Never:** Toucher la logique d'imbrication et de portage des cadres (epic-cadre stories 3–5 : `planFrameAttach`/`withFrameMembers`/nuit) ni l'armement des outils du tool-rail · pas de modification de `viewport.ts` ni du moteur gestures (INV-T1 littéral) · rien côté serveur (`elements.test.ts` LCK-1/INV-2 est la preuve moteur, rejouée telle quelle) · ne PAS re-designer le mode groupe ni retirer les swatches groupe (REQ-10 « comme aujourd'hui » ; ils ont survécu exprès à S3/S4 « jusqu'à S5 ») · ne pas ajouter de menu ⋮ au multi (décision S1 : ⋮ mono uniquement, REQ-10 n'en dispose pas).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-10 cadre | Cadre seul sélectionné ; ouvrir la pilule | frame seedée, déverrouillée | La variante cadre s'affiche : groupe ratio (les 3 ratios purs, labels FRAME_FORMATS) + squelette E02 (verrous, Créer un cadre, Supprimer, ⋮ avec Créer un cadre/Supprimer selon l'état du planner) | — |
| REQ-10 ratio | Choisir « 16x9 » depuis la pilule, recharger le board | cadre déverrouillé largeur W | Cadre réduit au pur ratio (largeur conservée, hauteur dérivée `planFrameRatio`), PATCH persisté, survit au rechargement ; undo/redo du geste | Cadre verrouillé → ratios désactivés, aucun geste muet |
| REQ-10 multi | Marquee sur plusieurs éléments (post-it+forme), appliquer couleur depuis la pilule groupe | éléments déverrouillés + 1 protégé par AUTRUI dans le marquee | Swatches visible quand texte/forme présents ; `onColor` bulk repeint les cibles admissibles via PATCH, persists au reload ; les laissés (protégé autrui) sont INTACTS et nommés au toast agrégé | Refus E02 nommé (INV-T2), jamais muet |
| REQ-10 multi verrous/suppression | Depuis la pilule groupe : Verrouiller, puis Lever le verrou ; Supprimer sur le groupe | groupe mixte | Lock simple/protégé posés sur les cibles ; « Lever le verrou » visible dès qu'un élément est verrouillé ; suppression supprime toutes les cibles admissibles (protégé autrui intact + nommé) | Refus autrui nommés conformes à la matrice E02 |
| REQ-10 régression ⋮ | Après un multi, clic sur UN seul élément | sélection unique suivante | La pilule mono redevient pleine : ⋮ fonctionnel (Copier/Dupliquer/Supprimer/Créer un cadre câblés) — aucune trace du mode groupe au DOM | — |
| REQ-10 clavier | Ctrl+C/V/X/D hors champ puis Supprimer mono/multi ; Créer un cadre depuis la sélection | éléments seedés, focus canvas | Chaque geste se comporte comme avant la pilule Miro (copie/duplication/paste serveur conformes, copies naissent déverrouillées) | — |
| INV-T1 gestes | Pan drag + wheel zoom avec la pilule montée ; off-cadre | viewport varié | Pan/zoom inchangés, pilule repositionnée en peinture directe et masquée pendant le pan glissé (recette `hiddenByPan`) ; hors cadre visible la pilule reste cachée (INV-T3 via INV-T1) ; tracé au drag inchangé | — |
| INV-T2 matrice | Rejouer E02 complet côté UI : simple/protégé × poseur/autrui sur move, lock-lift, suppression depuis la pilule mono ET groupe | deux membres (API réelle, recette `otherApi` de copy-paste.spec.ts) | Tous les refus nommés et levers conformes à E02 — miroir UI des suites serveur LCK-1/INV-2, rejouées inchangées | Toast nommé sur chaque refus |
| REQ-10 titre | Cadre dont le titre a été édité (acquis epic-cadre REQ-08) : renommage double-clic puis rechargement | frame avec payload.title | Le titre survit et l'édition strictement Entrée/blur + Échap annule sans appel serveur — acquis préservé, la pilule n'y touche pas | — |
</frozen-after-approval>

## Code Map

- `app/web/src/components/SelectionActionBar.tsx` -- DÉJÀ CONFORME, ne pas re-designer : variante cadre mono L968–985 (groupe `.frame-ratio-group`, les 3 `FRAME_RATIO_IDS`, désactivés dès verrou, → `onFrameRatio`) greffé devant le squelette S1 ; mode groupe L1197–1250 (swatches si texte/forme dans la sélection + Verrouiller/Protéger/Lever le verrou (`anyLocked`)/Créer un cadre/Supprimer, aria-label « Actions sur la sélection (N éléments) »). Cibles probables de correctif MINIMAL si la régression révèle un écart — aucune modification attendue.
- `app/web/src/views/CanvasBoard.tsx` -- handlers consommés tels quels : `barColor` mono/groupe avec `runBulkAction('color')` (cibles = planner pur, toast agrégé nommé), `barFrameRatio` L3331 (PATCH ratio + undo), `barCreateFrame` (bounding box + marge), verrouillage/suppression bulk, `performCopy/Paste/Duplicate` L1531/1633/1647 dispatchés par `boardKeyAction` Ctrl+C/V/X/D L3054–3069, `commitFrameTitle` L2030/L4069 (titre de cadre). Montage pilule ~L3934–3953 (`onColor`, `onFrameRatio`, `onMenuCopy/Duplicate`).
- `app/web/src/selection.ts` -- pure logic consommée : `planBulkAction` L429 (+ `swatchColorActive`), `FRAME_RATIO_IDS` + libellés `FRAME_FORMATS`, `planFrameRatio` L1071, `planContextMenu` (WIRED_ENTRIES L1030 : copy/duplicate/create-frame toujours actifs ; delete/lock coupés au verrou) — AUCUNE modification attendue (si nécessaire → Plan Change Log).
- `app/server/tests/elements.test.ts` -- matrice E02 moteur existante (LCK-1 simple L317+, INV-2 protégé L343+ : refus nommés, levée par autrui sur simple) — REJOUÉE telle quelle via `npm test`, preuve INV-T1/INV-T2 côté serveur.
- Tests e2e existants à rejouer + motifs à réutiliser : `app/web/tests-e2e/pilule-contextuelle.spec.ts` (helpers `seedBoard`/`seedElement`/`listElements`/`openBoard`/`selectFirst`, cas REQ-01 cadre ancré L99, Créer un cadre ⋮ L165, INV-T2 verrou post-it L441) ; `app/web/tests-e2e/copy-paste.spec.ts` (recette second membre `otherApi` + verrou protégé autrui L433–473) ; suites unitaires concernées dans `app/web/tests/selection.test.ts` (planBulkAction S6 L498, multi-sélection marquee L113, copier/coller clavier L1753, cadre L880+) et `viewport.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/tests-e2e/pilule-regression.spec.ts` -- NOUVEAU fichier de régression bout-en-bout (helpers copiés/recettés des specs voisines, second membre via la recette `otherApi`) couvrant toute la matrice I/O ci-dessus : cadre mono + ratio persistant au reload (+ undo), titre de cadre préservé, marquee multi → couleur groupée avec laissés protégés-autrui intacts et nommés, verrous/lever/suppression groupe, ⋮ mono redevient fonctionnel après un multi, Ctrl+C/V/X/D + Supprimer mono/multi hors champ, pan/wheel zoom/recette hiddenByPan/off-cadre (INV-T1), matrice E02 UI simple/protégé × poseur/autrui.
- [x] `app/web/src/components/SelectionActionBar.tsx` · `app/web/src/views/CanvasBoard.tsx` · `app/web/src/styles.css` -- AUCUNE modification de production attendue (variantes déjà en place) ; si un cas de la régression échoue, correctif MINIMAL dans le fichier fautif uniquement + ligne dans Plan Change Log nommant l'écart et sa cause.
- [x] Vérification intégrée -- rejouer TOUTES les suites des épopées livrées concernées (unit web complètes dont selection/viewport/clipboard ; `npm test` serveur dont matrice E02 ; e2e pilule-contextuelle + copy-paste + pilule-regression) et le manuel du ticket.

**Acceptance Criteria:**
- OKR-2: WHEN un membre rejoue une session type « sélectionner → colorer → verrouiller → créer un cadre → copier/coller/dupliquer » depuis la pilule, chaque geste réussit sans ouvrir Miro, survit au rechargement du board, et l'ancien `.element-actionbar` reste absente.
- INV-T1: WHILE la suite de régression s'exécute, `viewport.ts`, le moteur gestures et les fichiers serveur sont inchangés dans ce diff (git) ET toutes leurs suites existantes passent sans modification d'assertion.

## Implementation Notes

## Plan Change Log

- 2026-12-13 — **Écart révélé par la régression, correctif MINIMAL `CanvasBoard.tsx` uniquement** (`barFrameRatio`) : le PATCH ratio du cadre ne remontait AUCUN geste avant⇄after dans la pile d'historique (pas de `recordPatchGesture`) — le bouton Annuler restait désactivé après un changement de ratio, violant la ligne REQ-10 ratio (« undo/redo du geste »). Cause : l'entrée ratio n'avait jamais été câblée sur la recette historique des autres PATCH (contrairement au code map qui annonçait « PATCH ratio + undo »). Correctif : `recordPatchGesture` avant⇄after `{x,y,w,h}` après confirmation serveur, même recette que `geometryPairs` du resize. Pipeline `mutateReserved` inchangé.
- 2026-12-13 — **Écart révélé par la régression, correctif MINIMAL `CanvasBoard.tsx` uniquement** (racine `.element-frame`) : l'édition du titre au DOUBLE-CLIC de l'en-tête était morte pour toute saisie réelle — le geste de clic capture son pointeur (`onElementPointerDown`, drag existant INV-T1), ce qui RE-CIBLE `mouseup/click/dblclick` sur la racine du div (spec Pointer Events) : le dblclick natif n'atteignait jamais `.frame-header` et la racine l'avait avalé. Cause : handler d'édition posé sur un enfant alors que la capture pointeur re-cible les clics sur le parent (les textes/formes/sticky y échappent car leur `onDoubleClick` vit SUR le nœud capturant). Correctif : marqueur DOM pur `frameHeaderHitRef` pris en phase de capture du pointerdown (« down d'origine sur l'en-tête ? ») + la racine ouvre l'édition sur dblclick que si le marqueur est vrai — AUCUN geste pointeur modifié, contrat Entrée/blur vs Échap intact (prouvé par les cas titre).
- 2026-12-13 — **Constaté, NON corrigé (hors périmètre S5)** : fenêtre de contention E03/S1 autour d'un double-clic — chaque clic réserve l'élément en vol et la room n'admet qu'une réservation par foyer ; une mutation committée dans la foulée immédiate du dernier clic peut être éconduite « Une réservation est déjà en cours. » (toast nommé, jamais muet). Pipeline `mutateReserved`/`reserveElements` gelé par les Boundaries (« inchangés ici ») — la spec de régression laisse une marge de soldo documentée avant la frappe ; un humain tape bien au-delà. À tracer en ticket dédié si le demandeur le juge réel.
- 2026-12-13 — **Adaptation d'assertions suite à une retouche demandeur parallèle** (« pilule sans les 4 boutons mono », plan `_bmad-output/epic-cadre/plan-pilule-sans-4-boutons-mono.md`, livré dans le même arbre de travail) : sur post-it/texte/forme, « Verrouiller/Protéger/Créer un cadre/Supprimer » ont quitté le squelette mono au profit du menu ⋮. Les cas S5 qui les manipulaient en mono (suppression mono clavier/souris, Supprimer désactivé sur protégé autrui) passent désormais par le MENU ⋮ — surface présente dans DEUX régimes ; `planContextMenu` garde la coupure delete au verrou, donc la preuve INV-T2 est inchangée. Le squelette S1 partagé n'est pas « modifié » par cette story : les correctifs ci-dessus touchent uniquement `CanvasBoard.tsx`.

## Review Triage Log

**Passe quick (2026-12-13)** — 6 findings ; verdicts : medium ×1 · low ×2 · false ×3. Note conformité : lentille lancée via session Qwen4 (règle transversale demandeur « Utilise tout le temps Qwen4 ») — même écart assumé que S1–S4, signalé au demandeur.

- **F1 verdict false** — Réfutation par le commit concurrent : depuis `d91d8d0` (chantier parallèle « pilule sans 4 boutons mono », build et revue propres), TOUT contenu absent du diff stagé au moment de la revue est COMMITÉ sous ce plan-là ; `{diff_file}` a été resstagé après coup — le changement S5 réel = `CanvasBoard.tsx` + `pilule-regression.spec.ts`, aucun code S5 manqué dans la revue.
- **F2 verdict false** — Même cause racine que F1 (commit concurrent en cours de run) ; énoncé du Plan Change Log (« correctifs touchent uniquement CanvasBoard ») vrai pour le travail de CETTE story. L'AC INV-T1 est jugée sur le diff resstagé : viewport.ts, moteur gestures et serveur intacts dans le diff S5.
- **F3 verdict medium → patch** — Vérifié : `pilule-regression.spec.ts` ne contient AUCUN geste drag/move sur élément verrouillé ni aucune tentative de levée côté autrui (grep drag/toast : toasts bulk couleur/suppression seulement, L268/L453) ; la ligne gelée « INV-T2 matrice » exige move + lock-lift × poseur/autrui depuis mono ET groupe. Re-prise du sous-agent implémentateur pour les deux cas manquants (rejet nommé au drag ; levée protégé autrui sur surface existante — cadre à squelette conservé, sinon état de refus « modification refusée »).
- **F4 verdict false** — L'énoncé (« Protéger » sans surface mono sur post-it/texte/forme) est un arbitrage du chantier `d91d8d0`, DÉJÀ tracé par son propriétaire dans `_bmad-output/epic-cadre/deferred-work.md` ; la matrice S5 n'exige pas de produire l'état protégé via l'UI — le semis par API réelle est la recette établie du repo (copy-paste.spec.ts L433).
- **F5 verdict low → defer** — Vérifié : fenêtre de contention E03/S1 préexistante (pipeline `mutateReserved`/`reserveElements`, gelé par Boundaries « inchangés ici ») ; le `waitForTimeout(400)` (L220) la voile sans la créer. Entrée defer ajoutée à deferred-work.md — ticket dédié si le demandeur le juge réel.
- **F6 verdict low → patch** — Vérifié : fin de fichier sans \n (`xxd` : `7d 29 3b`) ; toutes les specs sœurs en portent un. Fix direct inclus dans la reprise du sous-agent.

Routes : 1 patch re-engagé sur le sous-agent implémentateur (F3+F6, même fichier), 1 defer (F5 contention préexistante) ; aucune route intent_gap/bad_plan → pas de loopback.

## Design Notes

- Suite-first : l'investigation confirme que variante cadre (groupe ratio L968+, `onFrameRatio` câblé depuis epic-cadre story 4) et mode groupe (swatches/verrous/supprimer depuis S1/S6) DÈJÀ VIVENT sur la pilule — le livrable central de S5 est la PREUVE, pas du code UI. Le mode groupe garde ses swatches inline exprès (« comme aujourd'hui », REQ-10 littéral ; les commentaires S3/S4 les promenaient « jusqu'à S5 » pour laisser cette story trancher — elle tranche : on conserve).
- Pas de nouveau planner registre/planner (pattern S2–S4) pour le cadre : aucune capture Miro de barre-cadre n'existe dans l'épopée et la REQ exige seulement « son contrôle propre dont l'entrée ratio » — déjà satisfait ; inventer un `FRAME_BAR_ENTRIES` serait de la structure spéculative.
- Régression = nouvelle spec e2e dédiée (`pilule-regression.spec.ts`) + REJOUER les suites existantes, plutôt que dupliquer leurs assertions : « chaque cas des épopées livrées shall passer » est prouvé par exécution (Verification), la spec neuve n'ajoute que les angles non couverts (ratio persistant, marquee→pilule groupe E02 nommé, ⋮ après multi, matrice UI deux membres).
- « Titre » de la description story = acquis epic-cadre REQ-08 (`commitFrameTitle`, édition strictement Entrée/blur) à PRÉSERVER — un cas de régression le prouve ; aucun contrôle titre n'est ajouté à la pilule (hors capture, hors Boundaries épopée).
- Deux membres en e2e : la recette `otherApi` + patch verrou protégé autrui existe déjà dans copy-paste.spec.ts L433 — copier la recette, pas d'infra nouvelle.

## Verification

**Commands:**
- `cd app && npx playwright test web/tests-e2e/pilule-regression.spec.ts` -- expected: tous les cas de la matrice verts.
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/copy-paste.spec.ts` -- expected: suites S1–S4 + copier/coller existantes toujours vertes (non-régression immédiate).
- `cd app && npm test` -- expected: unit web (selection/viewport/clipboard incluses) ET serveur (matrice E02 elements.test.ts) toutes vertes, zéro assertion modifiée.

**Manual checks:**
- Rejouer à la main une session type — sélectionner, colorer, verrouiller, créer un cadre, copier/coller/dupliquer — avec la pilule ; sélectionner un cadre et changer son ratio ; marquee multi puis couleur+suppression groupe ; pan/zoom wheel autour de la pilule. Attendu : tout au vert, aucun geste existant en régression (Verify du ticket).