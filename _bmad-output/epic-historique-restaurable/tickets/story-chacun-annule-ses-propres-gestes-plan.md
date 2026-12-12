---
title: 'Chacun annule et rétablit ses propres gestes'
type: feature
ticket: 1
created: '2026-12-12'
status: built
baseline_revision: '23864f455e61077beb7c7504ab1c68b357c12abf'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/api.ts, app/web/src/styles.css]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-06, REQ-07, REQ-08, REQ-09, REQ-10

**Problem:** Les boutons Undo/Redo de la tool-rail sont des placeholders inertes « bientôt » depuis S4 ; un membre ne peut pas défaire ses propres gestes du canvas, contrairement à Miro qui n'autorise à annuler que ses propres actions.

**Approach:** Pile d'undo strictement personnelle en mémoire côté client : chaque geste local abouti (pose, suppression, déplacement, redimensionnement, édition) empile son opération inverse rejouée via les endpoints existants create/delete/patch — zéro changement serveur ; raccourcis clavier et boutons fidèles à l'état de la pile.

## Boundaries & Constraints

**Always:** Les opérations inverses passent par les endpoints existants qui appliquent déjà les gardes serveur (verrous protégés) ; une opération inverse refusée suit la convention existante toast + `refreshElements()`. La pile est strictement personnelle, en mémoire uniquement — jamais de persistance ni d'état partagé.

**Never:** Aucun changement serveur : pas de signature d'API, pas de comportement temps réel, pas de format de payload. Les commentaires et vignettes (hors éléments canvas) restent hors de la pile. Les changements d'autres membres (`resource.changed`) ne sont jamais enregistrés ni annulables depuis ce board. Pas de snapshots/versions — cela appartient à la story S2 `story-versions-facon-miro-restaurables`. Ne pas intercepter Ctrl+Z/Y quand un champ éditable (titre, texte, commentaire) a le focus.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 | Annuler une pose | Élément posé dans la session courante, Undo déclenché | DELETE émis contre l'élément ; il disparaît du board affiché ; pile pointée sur l'entrée annulée (Redo disponible) | Refus serveur (verrou posé entre-temps) : toast + resync `refreshElements()` |
| REQ-06 | Geste d'autrui intouchable | Autre membre modifie/supprime un élément (`resource.changed`) dans ce board | La pile personnelle ne contient aucune entrée pour ce changement ; Ctrl+Z n'affecte que ses propres gestes | Aucun attendu — les événements distants ne passent jamais par les points d'enregistrement |
| REQ-07 | Rétablir après annulation | Undo effectuée, Redo déclenché dans la même session | Le changement annulé est réappliqué exactement (recréation à l'identique avec remapping d'id si élément recréé) ; bouton Undo redevient actif | Refus serveur : toast + resync, entrée consommée |
| REQ-08 | Raccourcis board focalisé | Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z avec le board en focus clavier | Annulation puis rétablissement comme via les boutons ; hors champ éditable uniquement | Touches ignorées dans un champ éditable ou hors focus board (convention existante `boardKeyAction`) |
| REQ-09 | Portée de session | Rechargement/réouverture du board, ou 31e geste successif | Pile vidée au rechargement (boutons grisés jusqu'au prochain geste) ; borner à une trentaine d'entrées (les plus anciennes tombent) | Aucun attendu — purge mémoire pure |
| REQ-10 | Boutons fidèles | Après chaque pose/geste, annulation, rétablissement, dégraissage redo | Chaque bouton Undo/Redo actif seulement si son action existe dans la session courante, grisé sinon (convention `:disabled` existante) | Aucun attendu |

**Décision 2026-12-12 :** question e2e tranchée par le demandeur — option B : introduire Playwright en devDependency et écrire l'e2e headless (dont le scénario deux pages), tenant littéralement le check « Test e2e headless (Playwright, pattern perf.mjs) » de la story.

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` -- Tout le pipeline de gestes. Points d'enregistrement (« my actions », déjà exclus des broadcasts serveur → pas de double enregistrement) : création via réponse POST `api.createElement` (placements `placeTextAt` :1136, `placeShapeAt` :1151, `placeFrameAt` :1179, `placeStickyAt` :1475, emoji :1267, templates :1308) ; suppression optimiste `deleteAndRemove` :1347 + bulk `commitBulkParallel` selection.ts:476 ; édition/mouvement/resize via le mutateur central `patchAndReplace` :1331 (drag commit `onElementPointerUp` :1991 → `commitGroupDrag`, resize commit :2200 → `commitGroupResize`, texte `commitText` :1489, contenu :1445/:1458, bulk `runBulkAction` :1371). Events distants appliqués uniquement via `resource.changed` :1009 ; resync `refreshElements()` :895. Keydown principal :2331–2419 → `boardKeyAction`.
- `app/web/src/selection.ts` -- Modules purs testables. `boardKeyAction(input)` :102+ mappe déjà Ctrl/Meta+A, Delete, ARM_SHORTCUTS — y ajouter Ctrl/Cmd+Z / +Y / +Shift+Z ; planners drag (:144) et resize (:860) révèlent les paires avant/après à enregistrer.
- `app/web/src/components/ToolRail.tsx` -- Carte Undo/Redo placeholder :470–483 (`rail-btn rail-soon`, `disabled`, title « Bientôt — annuler/rétablir ») ; icônes `IconUndo`/`IconRedo` :100–101. Pattern à remplacer par des boutons props (canUndo/canRedo/onUndo/onRedo).
- `app/web/src/styles.css` -- Convention désactivé : `.tool-rail button[data-tool-rail]:disabled { color: var(--color-ink-muted); cursor: default; }` :843–848 — réutilise, aucun CSS neuf attendu.
- `app/server/tests/helpers.ts` -- `startTestServer()` + `Client` (cookies) : seam serveur réel pour tout test e2e/scripté ; unit web = node:test sur modules purs (`app/web/tests/*.test.ts`, pattern imports directs + `node:assert/strict`).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/history.ts` -- Créer le module pur de pile undo/redo : entrée = un geste (liste d'opérations inverses avec remapping d'id create/delete), cap 30 entrées, API push/canUndo/canRedo/undoEntry/redoEntry consommer-produire la pile ; logique sans DOM ni réseau -- cœur testable isolé.
- [x] `app/web/src/views/CanvasBoard.tsx` -- Enregistrer les gestes aux points de commit ci-dessus (un geste = une entrée : pose, suppression simple/bulk, drag, resize, édition texte/forme/couleur) ; exécuter annuler/rétablir en rejouant les opérations inverses via `api.createElement/patchElement/deleteElement` + mise à jour d'état/DOM existante ; brancher l'état de la pile (canUndo/canRedo) et le keydown sur la ToolRail -- aucune logique hors element-API.
- [x] `app/web/src/selection.ts` -- Étendre `boardKeyAction` pour Ctrl/Cmd+Z (annuler), Ctrl/Cmd+Y et Ctrl/Cmd+Shift+Z (rétablir) en respectant le garde « pas dans un champ éditable » existant -- REQ-08 réutilisant la mappe pure déjà testée.
- [x] `app/web/src/components/ToolRail.tsx` -- Remplacer la carte placeholder :470–483 par boutons Undo/Redo actifs selon props, titles/aria-label finaux (« Annuler » / « Rétablir ») -- REQ-10 via convention `:disabled` existante.
- [x] `app/web/tests/history.test.ts` -- Tests unit du module pur : cap 30, vidage, remapping d'id recréation→re-suppression, dégraissage redo après nouveau geste, cas du matrice I/O -- edge cases non couverts par le manuel.
- [x] `app/package.json` + config Playwright (`app/playwright.config.ts`) -- Ajouter `@playwright/test` en devDependency, script `test:e2e`, un seul projet chromium headless démarrant le serveur via la seam existante (build + `tsx server/index.ts`, port dédié) -- décision demandeur 2026-12-12 option B.
- [x] `app/web/tests-e2e/undo-redo.spec.ts` -- E2E headless couvrant la matrice I/O observable : poser→Ctrl+Z (DELETE visible, élément disparu), Ctrl+Y et Ctrl+Shift+Z réappliquent, déplacer/redimensionner/éditer s'annulent, scénario deux pages (geste A survit à Ctrl+Z dans B), rechargement → boutons grisés ; assertions DOM sur l'état des deux boutons partout -- tient le check e2e de la story.

**Acceptance Criteria:**
- REQ-06..REQ-10: WHEN un des scénarios de la matrice I/O se produit, THEN l'app produit exactement le comportement attendu — prouvable sans pointer le code (DOM observable + pile unitaire).

## Implementation Notes

- Implémenté par sous-agent Qwen4 (session d153b011), rien n'est commité. Fichiers : nouveau `app/web/src/history.ts` (pile pure, cap 30, remapping ids) + `app/web/tests/history.test.ts`, infra e2e (`app/playwright.config.ts`, script `test:e2e`, devDependency `@playwright/test`, `.gitignore`), spec `app/web/tests-e2e/undo-redo.spec.ts` ; modifiés : CanvasBoard.tsx (enregistrement aux commits REST confirmés ; rejouer via deleteElementCore — cœur sans enregistrement — / patchAndReplace / api.createElement, jamais de ré-empilement), selection.ts + tests (raccourcis avec garde inField), ToolRail.tsx (boutons props `data-history-button`, plus de « bientôt »).
- Choques notés : PATCHs d'imbrication/attachement des frames restent HORS pile (l'inverse de la pose = DELETE du cadre seul) ; lock/unlock hors pile ; couleur mono/bulk enregistrée uniquement pour text/shape.
- Superposition propre avec les changements parallèles « smart guides » (fichiers distincts, CanvasBoard.tsx reçoit les deux jeux d'edits sans conflit).
- Validation orchestratrice 2026-12-12 : `npm test` 317 ✓ · typecheck ✓ · `npm run test:e2e` 7/7 ✓ (chromium déjà installé) — chaque ligne de la matrice I/O couverte par un test exécuté et passé.
- Passe revue quick + patches F1–F6/F9 appliqués par le même sous-agent ; revalidation orchestratrice après patch : `npm test` **319 ✓** · typecheck ✓ · `npm run test:e2e` 7/7 ✓. Rien de différé (deferred-work.md inchangé).
- Validation demandeur 2026-12-12 : scénario « 30 post-its posés via l'UI réelle → 30 Ctrl+Z → tout disparaît ; 30 Ctrl+Y → les 30 retrouvés » rejoué en headless Playwright (spec temporaire, supprimé après) — cap 30/30 tenu des deux côtés, persistance serveur vérifiée au rechargement. Demandeur : « C'est validé. ». Nuance notée au demandeur : les pressions pendant un rejeu en vol sont ignorées par la garde anti-concurrence volontaire (marteler le clavier peut perdre des pressions).
- Limite connue (revue F7, verdict false — conforme au texte gelé) : sur une entrée multi-opérations, un refus en cours de rejeu stoppe la séquence et CONSOMME l'entrée (politique Q1a prescrite par la matrice gelée REQ-06/REQ-07) ; les opérations déjà rejouées restent appliquées sans voie de redo pour compléter — renégociation humaine possible si un jour souhaité.

## Plan Change Log

## Review Triage Log

### Passe 1 — quick (Qwen4, session d4bf2ae5) · verdicts : 3 medium, 5 low, 1 false, 0 maybe-false

Note de contexte : aucun loopback bad_plan/intent_gap n'est déclenché ; un revert global des changements code serait dangereux ici — une session parallèle (« smart guides ») édite les mêmes fichiers (CanvasBoard.tsx) en même temps. Les corrections réelles sont donc tenues localisées en patch.

- F1 Verrous perdus à la recréation — verdict `medium`, route **patch**. Vérifié : l'INSERT de POST `/api/boards/:id/elements` (server/elements-routes.ts:461) ne porte aucun verrou et `elementToCreateSpec` ne reconstruit que type/x/y/w/h/payload ; DELETE n'autorise la suppression que des protégés AUTRUI (refusesProtected :333-340) — ses propres protégés et tout simple-lock sont supprimables, donc annulables → recréation déverrouillée = écart réel à REQ-07 « réappliqué exactement ».
- F2 Imbrication frames non restaurée/remappée — verdict `medium`, route **patch**. Vérifié : la suppression d'un cadre nettoie transactionnellement le payload.frameId des membres (elements-routes.ts, passe DELETE frame) ; annuler cette suppression recrée un cadre vide à id neuf sans rattacher les survivants ; remapHistoryIds ne réécrit que op.id. Écart réel à REQ-07.
- F3 Suppression bulk partiellement aboutie jamais enregistrée — verdict `medium`, route **patch**. Vérifié : commitBulkParallel (selection.ts) renvoie `{ok, done}` après Promise.all ; la branche delete de runBulkAction (CanvasBoard ~1573-1574) n'enregistre que dans le else de !result.ok alors que des DELETE confirmés sont persistés — incohérent avec drag/resize/template (préfixe persisté).
- F4 Undo/redo sans garde pendant un geste actif — verdict `low`, route **patch**. Vérifié : les branches undo/redo du keydown n'examinent pas groupDragRef/groupe-resize/tracé, contrairement à clear-selection qui annule ces états en priorité ; Ctrl+Z en plein drag DELETE l'élément porté puis le pointer-up committe sur des ids morts (refus nommé + refresh — récupérable mais incohérent). Correctif direct (garde early-return), donc non rejetable low.
- F5 Course d'invalidation redo — verdict `low`, route **patch**. Vérifié : push() purge bien la pile redo, mais restoreForRedo/restoreAfterRedo s'exécutent après l'await du rejeu sans détection de geste intervenu entre-temps → canRedo peut repasser à vrai après une action divergente (viole l'invariant REQ-10 documenté dans history.ts).
- F6 Boutons non resynchronisés pendant le rejeu — verdict `low`, route **patch**. Vérifié : syncHistoryState() n'est appelé qu'en fin de performUndo/performRedo ; entre takeUndo et la fin du rejeu les boutons gardent l'état précédent sans retour visuel (écart transitoire REQ-10). Correctif direct (un appel après take).
- F7 Entrée consommée après rejeu multi-op partiellement appliqué — verdict `false`. Réfutation : le comportement implémenté est EXACTEMENT celui prescribe la matrice gelée (« refus serveur → toast + resync, entrée consommée », stop au premier refus « politique Q1a ») ; le code n'en dévie pas. Changer cette sémantique serait une renégociation humaine du bloc gelé REQ-06/REQ-07 — consignée en limite connue dans Implementation Notes, pas un défaut de diff.
- F8 Snapshots capturés avant await (périmés si resync distante pendant la fenêtre) — verdict `low`, REJETÉ. Fenêtre microscopique entre rendu et clic suppression qu'un utilisateur ne rencontrera pas au quotidien, et le correctif exige un nouvel état gardé (ref d'éléments frais ou captation fonctionnelle sur trois sites) — au-delà d'une correction directe.
- F9 reuseExistingServer e2e hors CI — verdict `low`, route **patch**. Vérifié : playwright.config.ts réutilise tout serveur résiduel sur 4183 sans rebuild ni base neuve → fausse foi possible sur la preuve e2e (décision demandeur option B). Correctif d'une ligne.

## Design Notes

- **Granularité** : une entrée de pile = un geste utilisateur complet (un drag multi-éléments ou un bulk = N opérations inverses dans UNE entrée), fidèle au « ~30 actions » Miro.
- **Remapping d'id** : annuler une suppression recrée les éléments via POST → nouveaux ids serveur ; la pile garde le mapping ancien→nouveau en mémoire pour que Redo (re-suppression) cible les bons ids, et que les gestes suivants sur ces éléments restent cohérents. Recréation à l'identique = même payload (x/y/w/h/type/couleurs/contenu), id neuf accepté comme chez Miro.
- **Pas de dédoublonnage** : le serveur exclut déjà l'émetteur des broadcasts (`resource.changed` :1011) — enregistrer uniquement sur les chemins de réponse REST suffit, aucun événement temps réel ne renvoie ses propres gestes.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests (y compris history.test.ts et la mappe raccourcis) verts
- `cd app && npx tsc --noEmit` (-- ou script typecheck existant) -- expected: zéro erreur de types
- `cd app && npm run test:e2e` -- expected: spec undo/redo verte (une fois `npx playwright install chromium` fait)

**Manual checks:**
- Rejouer à la main le scénario « Verify » de la story sur le serveur dev : poser puis Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z ; déplacer/redimensionner/éditer s'annulent pareil ; geste d'un onglet jamais annulable depuis l'autre ; rechargement → boutons grisés.