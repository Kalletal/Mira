---
title: 'Conversion d''élément « Type d''élément » câblée sur les trois barres (parité Miro)'
type: feature
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: '8d01016'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-05 (assouplie par cette décision), REQ-06, INV-T1, INV-T2, OKR-2 — épopée epic-toolbar-contextuel-element ; retour demandeur direct 2026-12-13 post-commit 8d01016.

**Problem:** L'icône « Type d'élément » des barres post-it/texte s'affiche en tête mais sans effet de survol (rendue nativelement disabled, hors `:hover:not(:disabled)`) et sans action — le demandeur signale les deux comme anomalies : il attend un bouton vivant qui agit, par parité Miro.

**Approach:** Décisions demandeur 2026-12-13 sur OQ : **A — conversion réelle** (« Convertir en » quitte les hors-périmètres de l'épopée) et effet identique **sur les trois barres** (post-it, texte, forme). Le clic ouvre un menu « Convertir en » listant les types cibles ; la conversion est un PATCH serveur `type` borné à la matrice {sticky ⇄ text ⇄ shape}, image/emoji/frame jamais convertibles ; contenu et position portés, verrous E02 appliqués sans exception. L'icône survole comme les contrôles câblés.

## Boundaries & Constraints

**Always:** INV-T1 (moteur canvas/gestes inchangés), INV-T2 (matrice verrous E02 intacte — la conversion passe par le même garde PATCH côté serveur, refus nommé sinon) ; contenu `content` porté à l'identique entre sticky/text/shape (les trois sont contentOwner du validateur existant).

**Never:** Toucher au menu ⋮ ni aux grises « bientôt » restantes (« on y reviendra après », décision 2026-12-13) ; conversions impliquant image, emoji ou frame — hors matrice, refus serveur nommé si tenté ; changer le glyphe element-type ni la position en tête de rangée posés par 8d01016 ; toucher aux stories S7/S8/S9 (édition riche, trait/opacité, commentaires).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05' | HAPPY_PATH sticky→texte | post-it « Bonjour » sélectionné, menu Convertir en → Texte | PATCH type=text ; id/x/y conservés, content « Bonjour », rendu texte immédiat et persisté au reload | — |
| REQ-05' | HAPPY_PATH texte→post-it | texte sélectionné, cible Post-it | post-it né au même origin avec le même contenu ; couleur = défaut sticky | — |
| REQ-06/INV-T2 | ERROR_CASE verrou autrui | élément protégé E02 d'un autre posateur, conversion tentée (clic forcé/API) | refus serveur nommé, matrice verrous inchangée, élément intact | toast/refus existants du PATCH |
| INV-T1 | EDGE image/emoji/frame jamais cibles | aucun menu de conversion sur ces sélections ; API : PATCH type hors matrice sticky/text/shape → 400 nommé | état inchangé | payload/payload INCHANGÉ au refus (discipline S6) |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- `ElementType` polymorphe : une seule table `elements` (type + payload JSON), CHECK inclut déjà tous les types. PAS de migration nécessaire pour la conversion.
- `app/server/elements-routes.ts` -- PATCH existant : `validatePayload(type, patch)` (~ligne 107) valide content/color/fontSize/fontFamily par type ; c'est ICI qu'on accepte le champ optionnel `type` dans le body (matrice {sticky,text,shape} − type courant), revalidé via validatePayload de la cible. Refus nommé hors matrice ; verrous E02 déjà appliqués sur ce PATCH — inchangés.
- `app/web/src/selection.ts` -- `STICKY_BAR_ENTRIES` / `TEXT_BAR_ENTRIES` : élément-type en tête (déjà présent, à sortir des !wired) ; `SHAPE_BAR_ENTRIES` (~ligne 1448) : AJOUTER `{ id: 'element-type', label: "Type d'élément" }` en tête pour la parité trois barres (décision demandeur). Les planners plan{Sticky,Text,Shape}Bar portent les états `!wired` à aligner.
- `app/web/src/components/SelectionActionBar.tsx` -- rendu contrôles : lignes ~585–655 (post-it), ~704–730 (texte), ~806–830 (forme) — `soon ⇒ disabled` ; element-type doit cesser d'être « soon » et obtenir onClick → popover « Convertir en ». Precedent de popover ancré : sélecteur ▢ (`shape-shape-popover`, grille SHAPE_ICONS de ToolRail, paintShapeSelectorPopoverPlacement) à réutiliser pour l'ancrage.
- `app/web/src/components/ToolRail.tsx` -- exports SVG (SHAPE_ICONS + icônes sticky/texte du case 'element-type' — extraire/exporter plutôt que recopier).
- `app/web/src/api.ts` -- client PATCH éléments : étendre le payload de type du body pour la conversion.
- `app/web/src/styles.css` -- `.sticky-ctl:hover:not(:disabled)` (~1625) : hover automatique une fois l'entrée câblée ; styles popover « Convertir en » (réutiliser .sticky-color-popover / shape grid).
- `app/web/tests/selection.test.ts` + `app/server/tests/update.test.ts` -- attentes verbatim STICKY/TEXT/SHAPE_BAR_ENTRIES et !wired à ré-aligner ; tests serveur : matrice conversion acceptée/refusée, payload porté.
- `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- attente DOM « element-type » en tête (~421) et test « Retours 2026-12-13 — icône ... désactivée » (~1077) à ré-aligner (désormais ACTIF) + nouveau scénario e2e conversion bout-en-bout.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/elements-routes.ts` -- accepter le champ optionnel `type` au PATCH, borné sticky/text/shape − courant, revalidant le payload porté via validatePayload(cible) ; refus 400 nommé sinon (payload inchangé). Pas de changement sur les verrous E02.
- [x] `app/server/tests/update.test.ts` -- cas matrice : (implémentés dans `server/tests/elements.test.ts` — c'est LA suite du PATCH /api/elements ; update.test.ts couvre les mises à jour admin) chaque paire de conversion porte content/id/x/y ; hors matrice et image/emoji/frame → 400 nommé, payload intact ; sous verrou autrui refus existant inchangé.
- [x] `app/web/src/api.ts` + `app/web/src/selection.ts` -- client PATCH étendu ; element-type sort des !wired sur les trois registres (SHAPE_BAR_ENTRIES reçoit l'entrée en tête).
- [x] `app/web/src/components/ToolRail.tsx` -- exporter les glyphes element-type de sticky/texte (+ réutiliser SHAPE_ICONS) comme source unique du menu.
- [x] `app/web/src/components/SelectionActionBar.tsx` + `styles.css` -- clic element-type ⇒ popover « Convertir en » ancré sous l'icône (recette ▢), cibles = les deux autres types de la matrice avec glyphe+label, hover identique aux contrôles câblés ; sélection PATCH via barConvert.
- [x] `app/web/tests/selection.test.ts` + `pilule-contextuelle.spec.ts` -- ré-aligner attentes verbatim et le test « Retours 2026-12-13 » (désormais actif) ; e2e bout-en-bout : sticky→texte contient/porté, persisté au reload, refus nommé si protégé autrui.

**Acceptance Criteria:**
- WHEN le demandeur survole l'icône « Type d'élément », Mira shall afficher le même effet de survol que Police/Taille sur les trois barres.
- WHEN une conversion est choisie depuis n'importe laquelle des trois barres, Mira shall changer le type de l'élément en place (même id, position et contenu conservés) et le rendu et persistance suivent au reload.
- IF la cible hors matrice ou l'élément protégé autrui THEN Mira shall refuser avec nommage existant, sans mutation (INV-T2).

## Implementation Notes

## Plan Change Log

## Review Triage Log

- Pass quick (session bf20609b, modèle épinglé Qwen4) — 4 findings : F1 medium / F2 medium / F3 low / F4 low ; 0 false, 0 maybe-false.
- F1 « conversion non annulable (barConvert sans recordPatchGesture, HistoryPatch sans champ type) » — verdict MEDIUM. Vérifié : CanvasBoard.barConvert omet bien le geste ; rationale hors AC figé (aucune exigence undo dans Intent/AC). Cause racine = limitation PRÉEXISTANTE de l'infra history → route defer (entrée deferred-work.md) ; candidat story future proposé au demandeur à la présentation.
- F2 « popover Convertir en centré sous la pilule, pas ancré sous l'icône — déviation de la tâche plan » — verdict MEDIUM. Vérifié : .sticky-convert-popover garde left:50%/translateX(-50%) de la base ; paintConvertPopoverPlacement ne peint que le flip vertical ; le déclencheur est en tête d'une rangée large → désalignement réel, déjà signalé par le demandeur sur ▢ (commit 8d01016). Route PATCH (fix direct : recette follow-the-trigger existante + assertion géométrique e2e).
- F3 « refus image-SOURCE jamais testé à l'intégration » — verdict LOW. Vérifié : le test Never boucle [emoji, frame] uniquement ; sticky→image cible couvert. Harm = régression silencieuse possible sur la branche Never. Route PATCH (ajout trivial : itération image dans la boucle).
- F4 « matrice REQ-05' texte→post-it sans preuve rendu/reload e2e » — verdict LOW. Vérifié : le test parité s'arrête au polling serveur ; défaut sticky couvert en unit. Route PATCH (deux assertions miroir du test sticky→texte).

## Design Notes

- Conversion = UPDATE du type sur la ligne polymorphe existante + revalidation payload : l'id/versions/gestes d'undo existants continuent de s'appliquer, aucun delete+create (préserve le fil realtime et les versions).
- Le popover « Convertir en » réutilise la recette ▢ (ancrage sous icône, flip data-flip) plutôt qu'un nouveau composant : même lane que shape-shape-popover, moins de CSS.
- Barre forme : element-type AJOUTÉ en tête par parité demandeur — le sélecteur ▢ existant reste inchangé juste à sa droite (rôle distinct : forme ↔ formes ≠ type d'élément).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TS, tous tests unitaires verts
- `cd app && npx playwright test tests-e2e/pilule-contextuelle.spec.ts tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: specs entières vertes (attentes ré-alignées)