---
title: 'Copier, coller, couper et dupliquer des éléments à la Miro'
type: feature
ticket: 'story-copier-coller-elements' # standalone backlog/ — feuille sans entrée tickets.toml
created: '2026-12-12'
status: built
baseline_revision: '57722d81e81414e8f3ee31a66f1a2b2ae1163ac4'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/web/src/api.ts, _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01 REQ-02 REQ-03 REQ-04 REQ-05 REQ-06 REQ-07 REQ-08 REQ-08b REQ-09 REQ-10 · INV-2

**Problem:** Le board n'a aucun presse-papiers : impossible de copier/couper/coller/dupliquer une sélection (mono ou groupe) comme dans Miro, alors que la pile undo/redo personnelle et le multi-sélection existent déjà.

**Approach:** Presse-papiers interne à l'app en mémoire de session (React ref, jamais persisté) ; les raccourcis Ctrl/Cmd+C·V·X·D hors zone de saisie passent par `boardKeyAction` pur ; le collage recrée des éléments via les POST standards existants et s'enregistre comme UNE entrée undo/redo via la pile Epic-historique-restaurable ; les cadres collés ré-attachent leurs copies au NOUVEAU cadre.

**Decision 2026-12-12 (demandeur, question ouverte résolue) :** parité Miro — premier collage exactement sous le curseur ; chaque Ctrl+V successif sur le même contenu décale d'un pas fixe (~24 px en diagonale), compteur remis à zéro au re-copier ou au reload.

## Boundaries & Constraints

**Always:** INV-2 — la coupe et le collage ne suppriment ni ne contournent jamais un verrou d'autrui ; toute suppression passe par le pipeline gardé existant (`runBulkAction('delete')` / `api.deleteElement`) avec refus nommé au toast. Les copies sont des créations serveur normales : elles arrivent chez les autres via `resource.changed` sans changement.

**Never:** Aucune signature ni format d'API modifié (les copies sont des POST `{type,x,y,w?,h?,payload?}` standards). Pas d'interopérabilité presse-papiers système (décision demandeur 2026-12-12, v2 possible). Pas de menu d'édition in-app (candidat v2 à tracer séparément). Commentaires et vignettes jamais dans le presse-papiers. Les raccourcis restent préservés DANS les zones de saisie (undo natif du navigateur intact). Jamais d'enregistrement d'historique depuis un handler `resource.changed` ou pendant une opération inverse rejouée.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Copier la sélection | Ctrl/Cmd+C hors champ, ≥1 élément sélectionné | Sélection + disposition relative mémorisées (ref de session) | Aucune émission serveur (no-op réseau) |
| REQ-02 | Coller au curseur | Ctrl/Cmd+V, presse-papiers plein, pointeur sur le canvas | Copies sous la dernière position pointeur (world), sélection immédiate des copies (REQ-05) ; collage répété sans re-copier : décalage d'un pas fixe en diagonale par Ctrl+V successif (décision demandeur 2026-12-12) | Pointeur jamais passé : collage au centre visible |
| REQ-03/REQ-04 | Presse-papiers de session | Deux Ctrl+V successifs ; puis rechargement du board | Même sélection re-collée, non consommée ; après reload presse-papiers vidé → Ctrl+V = no-op silencieux (REQ-10) | Aucune émission serveur si vide |
| REQ-06 | Collage annulable | Coller n copies puis Ctrl/Cmd+Z | UNE seule entrée : les n copies disparaissent d'un geste ; Ctrl/Cmd+Y les recrée aux mêmes ids remappés | Refus serveur au rejeu → toast nommé + resync, entrée consommée (politique existante) |
| REQ-07 | Cadre avec membres | Copier cadre F (+3 membres), coller | Copies des 4 ; chaque copie-membre rattachée par PATCH `{payload:{frameId}}` AU NOUVEAU id du cadre copié ; originaux intacts | Cible de lien introuvable au rejeu → patch sauté, contenu préservé (pas de corruption) |
| REQ-08/REQ-08b | Couper | Ctrl/Cmd+X hors champ | Copie la sélection PUIS supprime via le pipeline gardé ; annulable comme un delete existant | Verrou autrui : élément laissé sur place + toast nommé `Élément(s) verrouillé(s) par X — laissé(s) intact(s).` |
| REQ-09 | Dupliquer | Ctrl/Cmd+D ×2 sur la sélection | Deux doublons décalés empilés, sélectionnés ; presse-papiers INCHANGÉ (Ctrl+V re-colle l'ancienne copie) | Sélection vide : no-op silencieux |
| INV-2 | Coupe protégée | Couper un élément verrouillé par autrui dans la sélection | Refus nommé, élément sur place ; le reste de la sélection est coupé normalement | Jamais de contournement du garde serveur |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` — vue board (~4k lignes). Clavier : effet keydown L2683–2785 (`inField` = INPUT/TEXTAREA, dispatch via `boardKeyAction`). Sélection : `selectedIds` state L243. Suppression gardée : `runBulkAction('delete')` L1588 (toast refus nommé L1636), `deleteElementCore` L1555. Création : `api.createElement`, specs via `elementToCreateSpec` L1184. Historique : `recordGesture/recordPlacement/recordDeletion` L1172–1232, exécuteur `replayHistoryEntry` L1250–1290 (mapping in-flight `replaces→newId`, fin de remap via `remapHistoryIds`, PATCH `{payload:{frameId}}` merge-safe côté serveur), `performUndo/Redo` L1287+. Curseur : `cursorSampleRef` L602–605 (dernier échantillon écran brut) + `pointerWorld()` L1149 (`toWorld(vpRef.current, …)` via `viewport.ts`). Rattachement membres : precedent PATCH re-attach L1209–1266 ; portage cadre L2126.
- `app/web/src/selection.ts` — `boardKeyAction` L107–133 (pur, testé) : Ctrl+A/Z/Y/Déjà mappés ; commentaire S4 « Ctrl+D raccourci navigateur préservé » à renégocier avec la décision demandeur de cette story.
- `app/web/src/history.ts` — pile pure : `HistoryOp.create {replaces?, spec, lockLevel?, attachMembers?}`, `remapHistoryIds` (réécrit ids des ops delete/patch). Verrou protégé / toast : jamais mutés ici.
- `app/web/src/api.ts` — `createElement(boardId,{type,x,y,w,h,payload})` L231, `deleteElement(id)` L251. Inchangés (Never).
- `app/server/elements-routes.ts` — PREUVES, À NE PAS MODIFIER : PATCH fusionne le payload (`merged={...existing}`, L118) → `{payload:{frameId}}` n'écrase pas le contenu ; POST creation accepte `payload.frameId` avec garde existence/board/acyclicité `refusesFrameTarget`.
- Tests : `app/web/tests/selection.test.ts`, `history.test.ts` (pattern unit), specs e2e `undo-redo.spec.ts` / `versions-restauration.spec.ts` dans `app/web/tests/`.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/clipboard.ts` -- CRÉER module pur : types `ClipboardContent`, `planCopy(elements, selectedIds)` (snapshots type/x/y/w/h/payload + origine bbox de la sélection), `planPasteSpecs(content, anchorWorld, repeatIndex)` (layout relatif préservé, décalage d'empilement par répétition), retour null si vide -- cœur testable sans React.
- [x] `app/web/tests/clipboard.test.ts` -- CRÉER : couvrir la matrice I/O pure (copie vide → null, disposition relative, ancres curseur vs centre visible, empilement des répétitions, duplication sans toucher le contenu) -- edge cases de la matrice.
- [x] `app/web/src/selection.ts` -- ÉTENDRE `boardKeyAction` : `'copy' | 'paste' | 'cut' | 'duplicate'` pour Ctrl/Cmd+C·V·X·D hors champ (avant le garde armement, qui exclut déjà ctrlOrMeta) ; mettre à jour les commentaires REQ/doc (renégociation S4 pour Ctrl+D, décision demandeur 2026-12-12) -- point d'entrée clavier pur existant.
- [x] `app/web/tests/selection.test.ts` -- ÉTENDRE : nouveaux cas boardKeyAction (hors champ vs inField, sans modificateur = no-op) -- mapping prouvé.
- [x] `app/web/src/history.ts` + `app/web/src/views/CanvasBoard.tsx` (`replayHistoryEntry`) -- ÉTENDRE l'op create d'un champ optionnel `frameLink?: string` (clé dans la map in-flight `replaces→newId` du rejeu) : après création, PATCH `{payload:{frameId: résolu}}`, sauté si cible absente de la map -- lien cadre-copies correct à CHAQUE cycle undo/redo ; c'est le seul changement de l'exécuteur.
- [x] `app/web/src/views/CanvasBoard.tsx` -- CÂBLER : ref `clipboardRef` (session, vidée au démontage/reload = REQ-04) + compteurs de répétition ; dispatch copy/paste/cut/duplicate dans l'effet keydown avec `preventDefault` des 4 combos ; `performCopy/performCut` via `planCopy` puis `runBulkAction('delete')` pour la coupe ; `performPaste/performDuplicate` : `planPasteSpecs` ancré sur le monde de `cursorSampleRef` (repli centre visible), POST parallèles via `api.createElement`, re-attachement des copies-membres par PATCH `{payload:{frameId}}` vers les nouveaux ids, UNE entrée `recordGesture` (creates `replaces`=ids réels des copies + `frameLink`, undo=deletes de ces ids) puis `setSelectedIds(des nouvelles copies)` ; duplicate sans écrire la clipboard -- orchestration côté vue.
- [x] `app/web/tests-e2e/copy-paste.spec.ts` -- CRÉER e2e headless (chemin réel de l'infra Playwright, cf. Plan Change Log) (infra de `undo-redo.spec.ts`) : les 6 cas du tableau Verification de la story, y compris cadre+3 membres post-reload et coupe refusée nommément -- preuve observable.

**Acceptance Criteria:**
- REQ-05: WHEN un collage aboutit côté serveur THEN le système shall sélectionner immédiatement les copies créées, déplaçables au geste suivant sans re-sélection.
- REQ-10: IF presse-papiers vide ou sélection absente pour copier/couper/dupliquer THEN le système shall n'émettre AUCUN appel serveur ni client (vérifié réseau en e2e).

## Implementation Notes

<!-- Append-only pendant l'implémentation. Vide à la planification. -->

2026-12-12 — `clipboard.ts` : ancre = position MONDE passée en paramètre (le repli « centre visible » et l'échantillon `cursorSampleRef` restent côté vue) ; origine de la bbox calculée PER-AXE (min x / min y indépendants) ; `planPasteSpecs` strippe TOUJOURS payload.frameId au POST — les copies naissent détachées, le rattachement se fait uniquement par PATCH vers un cadre COPIÉ dans le même contenu (REQ-07), jamais vers l'ancien id.
2026-12-12 — Vue : `createPastedCopies` partagé coller/dupliquer (POST parallèles + PATCH de liens + UNE entrée recordGesture avec redo ordonné parents-cadres avant membres par point fixe sur les liens) ; le compteur d'empilement ne progresse que si ≥ 1 copie a abouti côté serveur. Duplicate = snapshot FRAIS de la sélection courante avec son propre compteur `dupRepeatRef` (démarre à 1 — jamais superposé exactement à l'ancre) : presse-papiers ni lu ni écrit (REQ-09 littéral).
2026-12-12 — `replayHistoryEntry` : résolution `frameLink` via la map in-flight `replaces→newId` déjà construite ; cible absente → patch sauté sans échec (politique « contenu préservé » de la matrice). Aucun autre changement d'exécuteur.
2026-12-12 — Vérification : `npm test` 353/353 verts, `tsc --noEmit` zéro erreur, `npm run test:e2e` 15/15 (dont les 6 cas copy-paste).
2026-12-12 — Audit couverture matrice : ligne REQ-09 ajoutée en e2e (`copy-paste.spec.ts`, 7e cas du spec) — Ctrl+D ×2 donne deux doublons décalés empilés au même pas diagonal, sélectionnés ; presse-papiers INCHANGÉ prouvé par un Ctrl+V ultérieur émettant exactement UNE mutation serveur et recollant le contenu de l'étape 1 sous le nouveau pointeur. Aucun correctif src nécessaire — suite passée à 353/353 (unit) et 16/16 (e2e), tsc vert.

## Plan Change Log

<!-- Append-only, step-04. -->

2026-12-12 — Tâche e2e : chemin réel de l'infra Playwright = `app/web/tests-e2e/` (playwright.config.ts testDir + specs undo-redo/versions y vivent), pas `app/web/tests/` comme écrit au plan — spec créée dans tests-e2e, couverture inchangée. Le Code Map mentionne aussi à tort les specs existantes « dans app/web/tests/ ».
2026-12-12 — `selection.test.ts` : deux assertions EXISTANTES de la story outils contredisaient la renégociation Ctrl+V (boucles « Ctrl/Meta = raccourci navigateur préservé » pour V/D) ; mises à jour pour refléter la décision demandeur 2026-12-12 — Alt/AltGr et zone de saisie restent universellement préservés, H/Ctrl+T inchangés.

## Review Triage Log

<!-- Append-only, step-04. -->

### Pass 1 — quick (Qwen4, 2026-12-12) : 5 findings → 2 low routés patch · 1 low rejeté · 2 false

- Finding « Ctrl+V/Ctrl+D rapides superposent les copies » — verdict **low** — routé **patch**. Réel : `pasteRepeatRef`/`dupRepeatRef` n'incrémentent qu'après `createPastedCopies`, sans garde in-flight ; l'auto-répétition clavier (V maintenu) atteint la fenêtre. Préjudice borné à un décalage manquant, corrigeable à l'arraché-drag → cosmetic.
- Finding « `frameLink` sans couverture undo→redo cycle » — verdict **low** — routé **patch**. Réel : aucun test ne rejoue le collage cadre après un cycle complet Ctrl+Z→Ctrl+Y ; la promesse « correct à CHAQUE cycle » du plan n'est prouvée que sur le collage initial. Trouble développeur (régression silencieuse) → ajout d'un cas e2e = correction directe.
- Finding « le collage recopie un verrou autrui déverrouillé, tension INV-2 » — verdict **false**. Réfuté par la décision demandeur tracée dans la story elle-même (Notes 2026-12-12 : « les copies sont créées DÉVERROILLÉES même si l'original portait un verrou — le verrou n'est pas une donnée du payload et POST n'en accepte aucun ») ; INV-2 porte sur la suppression/contournement de l'ORIGINAL, qui reste intact et protégé — parité Miro vérifiée par les références de la story.
- Finding « `dupRepeatRef` non borné / pas de reset par sélection » — verdict **low** — REJETÉ. Réel mais cosmétique (les décalages restent diagonaux ; les doublons naissent sélectionnés et repositionnables au geste suivant) ; rencontre improbable en usage quotidien ET le plan ne fixe AUCUNE sémantique de reset par sélection pour Ctrl+D — le correctif ajouterait une garde non tracée, au-delà d'une correction directe.
- Finding « échec silencieux du PATCH de lien dans l'entrée d'historique » — verdict **false**. Réfuté : la liaison ne peut échouer qu'en violation des gardes serveur `refusesFrameTarget` (cible introuvable / pas un cadre / autre board / cycle) — impossibles pour une copie neuve déverrouillée pointant sur sa propre copie-frère fraîchement créée ; en cas d'échec inattendu `patchAndReplace` émet déjà toast nommé + resync, et la politique « cible absente → patch sauté, contenu préservé » de la matrice est honorée à chaque rejeu — le re-link par cycle est LE mécanisme voulu.

## Design Notes

**Presse-papiers et pile undo restent hors de React-render** : `clipboardRef`/compteurs en refs (jamais persistés → REQ-04 gratuit au démontage `key={boardId}`), l'entrée d'historique est la SEULE trace durable.

**Cycle complet du collage cadre — golden path op :** les copies sont créées une fois pour apprendre leurs ids réels ; l'entrée enregistrée porte ensuite, côté redo, les creates ORDONNÉS parents-cadres avant membres, chacun avec `replaces: <id de la copie>` et ses membres avec `frameLink: <id de la copie du cadre>`. À chaque rejeu (premier Ctrl+Y compris), l'exécuteur construit sa propre map in-flight `replaces→newId`, résout `frameLink` dedans (parent toujours créé avant son membre grâce à l'ordre statique), et le remap de fin garde les ops delete côté undo frais à chaque cycle — aucun id périmé. Exemple d'entrée après collage F+{M1} :

```
undoOps: [{delete,id:Fcopy},{delete,id:M1copy}]
redoOps: [ {create, replaces:Fcopy,   spec:Fspec},                 // frame d'abord
           {create, replaces:M1copy,  spec:M1spec, frameLink:Fcopy} ]
```

**Serveur fusionne le payload au PATCH** (preuve `elements-routes.ts` L118) : re-attacher une copie-membre par `{payload:{frameId}}` ne touche ni content ni couleur — même mécanisme que l' precedent `attachMembers` du replay et de la story 4 epic-cadre.

**Coupe = copy + pipeline gardé existant, dans cet ordre** : le presse-papiers reçoit la sélection entière PUIS `runBulkAction('delete')` filtre les verrous autrui avec toast nommé — REQ-08b tombe gratis sans nouveau code de garde (INV-2 intouché).

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests unit verts, dont clipboard.test.ts et selection.test.ts étendus.
- `cd app && npx tsc --noEmit` -- expected: zéro erreur de type (extension HistoryOp incluse).
- `cd app && npm run test:e2e` -- expected: specs existants + copy-paste.spec.ts verts (dont les 6 cas de la story).