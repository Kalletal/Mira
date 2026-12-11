---
title: 'Pense-bête façon Miro : menu de couleurs figées, curseur post-it, carré posé avec saisie centrale et resize carré verrouillé'
type: feature
ticket: 3
created: '2026-12-11'
status: built
baseline_revision: 2c32d0abfc89ec783e08580aef5078bd754186cc
route: full
route_source: auto
risk: medium # nouveau type d'élément de bout en bout (modèle serveur + rendu + geste) — plus large qu'un correctif visuel
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/ToolRail.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/server/index.ts
  - app/server/elements-routes.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-09, REQ-10, REQ-11 · INV-1, INV-2 · OKR-2

**Problem:** Le modèle d'éléments (texte/forme/image) ne porte aucun pense-bête ; le contrat Miro renégocié 2026-12-11 exige : outil armer (rail ou N) → menu de couleurs figées → mini post-it sous le curseur → clic pose un carré au fond choisi avec saisie texte active au centre, retour Sélection après la pose, resize gardant le carré.

**Approach:** Nouveau type d'élément `sticky` de bout en bout (charge additive serveur : couleur + texte interne) ; segment « Pense-bête » dans le rail avec menu 16 couleurs figées et raccourci N purs testables ; aperçu local mini post-it suivant le pointeur quand l'outil est armé avec couleur ; pose au clic à la taille par défaut ~200×200 monde avec édition auto au centre (pipeline additive déjà livré pour les formes en S2) ; plan de resize pur étendu : les stickies gardent une échelle uniforme.

**Decision (demandeur, 2026-12-11) — Q1 résolue : option A.** Palette propre à Mira de pastels lisibles inspirés de Miro (aucune dépendance aux hex invérifiables des captures) ; les valeurs candidates sont tracées en Design Notes et affiner après test manuel est ouvert.

## Boundaries & Constraints

**Always:**
- INV-1 — Moteur canvas intact : rendu du post-it = élément monde existant ; marquee/zoom/drag inchangés ; bornes MIN/MAX serveur (16–4096) clampent la pose comme le resize.
- INV-2 — Refus nommé : posage refusé → toast nommé, aucun post-it fantôme ; l'outil est consommé comme tout posage de l'épopée (REQ-01).
- Les poignées et gestes de resize livrés par story-redimensionnement-elements restent intacts pour shapes/images ; le carré verrouillé s'y greffe comme cas uniforme documenté.

**Never:**
- Ne pas changer : conversion carré → rectangle, pile « Bloc » (sticky stack), palette personnalisée, limite ~3 000 caractères — non-goals v1 du ticket.
- Ne pas réordonner le rail : la position de l'entrée Pense-bête est provisoire ; l'ordre Miro complet est story 4 (REQ-12).
- Ne pas toucher au rendu/tracé des formes livré en S2 ni aux tests resize/Alt existants.
- Aucune couleur personnalisée dans le menu — palette figée uniquement.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-09 | Persistance additive | Poser 2 stickies de 2 couleurs avec textes, recharger ×2 puis session suivante | Types « sticky », couleurs et textes restitués à l'identique sur les deux surfaces client | — |
| REQ-10 — armement | Rail ou clavier | Clic entrée Pense-bête ; `N` hors zone de saisie sans modificateur | Les deux chemins arment l'outil et ouvrent le menu des 16 couleurs figées près du rail (pur : mapping clavier testé dans selection.test.ts) | — |
| REQ-10 — curseur | Couleur choisie puis survol du canvas | Pointeur parcourt le fond avec l'outil armé | Mini post-it au fond choisi suit le pointeur ; disparait quand l'outil est désarmé ou une couleur pas encore choisie | — |
| REQ-10 — pose | Fond + outil armé avec couleur choisie | Clic simple (enfoncement + relâcher sans glisser) | Carré posé au fond choisi (~défaut serveur 200×200, clampé), saisie texte activée au centre, frappe immédiate visible et persistée ; retour Sélection | Refus serveur : toast nommé INV-2, outil consommé pareil, aucun fantôme |
| REQ-10 — usage unique | Posage réussi OU refusé | Un pose suivi d'un second clic fond sans réarmer | Retour Sélection dans les deux cas (pendingToolAfterPlacement) ; le second clic ne repose rien | — |
| REQ-11 | Carré verrouillé | Sticky sélectionné seul ou mélangé à une shape : tirer chaque coin grand puis petit | Échelle uniforme sur le sticky — toujours un carré, ancré au coin opposé de la poignée ; les éléments co-sélectionnés suivent leurs règles propres (pas d'héritage carré) ; MIN/MAX bornés par axe avant contrainte | Comportement livré des shapes inchangé |
| INV-1/INV-2 | Régression complète | `npm test` suite entière | Tests ZOM/PAN/marquee/drag/resize verts dont Alt existant et defaults serveur gelés ; refus simulé → toast nommé + twin local | Refresh réel après refus (pattern ELN-1) |

</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts:36` -- `ELEMENT_TYPES ['text','shape','image']` → ajouter `'sticky'` ; `SHAPE_DEFAULTS` (ligne ~40) donne le pattern : défaut sticky 200×200 appliqué au POST sans w/h comme les shapes (`clampDim` garde 16–4096).
- `app/server/elements-routes.ts:87-95` -- `validatePayload` : brancher la charge additive `content` sur `sticky` (même garde que shape/texte, ≤ MAX_TEXT_LENGTH) ; `color` hex déjà validé pour tous types — rien à changer côté couleur.
- `app/web/src/api.ts:23-36` -- `ElementType` += `'sticky'` ; le payload existant porte déjà content/color.
- `app/web/src/selection.ts:70` (`ARM_SHORTCUTS`) + `~67` (`ArmableTool`) -- ajouter la touche `n` → armement sticky (les raccourcis existants R/O/D/H/V/T inchangés) ; union étendue.
- `app/web/src/selection.ts:441-502` (`ResizePlanSource`/`planGroupResize`) -- le filtre `type !== 'shape' && type !== 'image'` doit ADMETTRE `'sticky'` comme redimensionnable ; `ResizeEntry` porte désormais une politique de ratio (libre vs carré verrouillé).
- `app/web/src/selection.ts:518+` (`computeResizeFrame`) -- appliquer la contrainte uniforme aux entrées sticky : side = plus grande des deux dimensions obtenues (l'échelle ne rétrécit jamais sous le geste), plancher MIN_DIMENSION conservé ; les Alt existants et shapes/images inchangés.
- `app/web/src/components/ToolRail.tsx:130+` (`shapeEntries`, popover) -- nouveau segment Pense-bête (position provisoire entre Modèles et Texte — story 4 réordonnera) : icône outline note + popover grille des 16 couleurs figées ; chaque couleur arme l'outil AVEC sa couleur.
- `app/web/src/components/ToolRail.tsx` (`PendingTool`) -- union += `{ kind:'sticky'; color:string }`.
- `app/web/src/views/CanvasBoard.tsx:~1390` (branche outil onPointerDown) + `~1475` (onBackgroundEnd) -- sticky armé : pose AU CLIC (pas de tracé drag en v1) depuis le fond comme depuis un élément, consommation synchrone `pendingToolAfterPlacement` existante ; nouvelle fonction `placeStickyAt(world, color)` calquée sur placeShapeAt (+ setEditingId auto).
- `app/web/src/views/CanvasBoard.tsx:~1430` (onPointerMove) -- aperçu mini post-it : nœud DOM unique mis à jour en MUTATION DIRECTE (doctrine peinture GPU des curseurs distants — pas de re-render par frame), positionné aux coordonnées écran locales du pointeur ; monté seulement quand sticky armé + couleur choisie.
- `app/web/src/views/CanvasBoard.tsx` (`ElementView` ~2700+) -- branche rendu `'sticky'` : carré plein au fond stocké, textarea interne centrée réutilisant le pattern forme S2 (`commitShapeContent` généralisable — une shape N'est JAMAIS supprimée sur contenu vide ; même règle pour sticky, décision tracée en Design Notes) ; double-clic = éditer.
- `app/web/src/styles.css:~1216+` -- styles `.element-sticky` (carte papier : fond couleur stockée, coins légèrement arrondis optionnels) + classe de l'aperçu curseur mini post-it (taille écran fixe ~48 px).
- À NE PAS TOUCHER : rendu/tracé formes S2, `viewport.ts`, bornes MIN/MAX serveur, tests resize/Alt existants, ordre définitif du rail (story 4), conversion sticky→rect (non-goal).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/elements-routes.ts` -- type `'sticky'` accepté (ELEMENT_TYPES + défauts POST 200×200 clampés) ; content additive pour sticky.
- [x] `app/web/src/api.ts` + `ToolRail.tsx` -- ElementType/PendingTool étendus ; segment rail Pense-bête provisoire + popover 16 couleurs figées (icônes/swatches), armement avec couleur.
- [x] `app/web/src/selection.ts` -- ARM_SHORTCUTS += n→sticky ; planGroupResize admet sticky ; ResizeEntry porte la politique de ratio ; computeResizeFrame impose l'échelle uniforme aux stickies sans toucher le comportement Alt/shapes/images.
- [x] `app/web/src/views/CanvasBoard.tsx` -- placeStickyAt (fond choisi, édition auto au centre) ; branche onPointerDown/onBackgroundEnd pour sticky (usage unique conserve) ; aperçu mini post-it en peinture directe suivant le pointeur ; branche ElementView 'sticky' + commit contenu additive jamais destructif.
- [x] `app/web/src/styles.css` -- carte papier `.element-sticky` + aperçu curseur.
- [x] `app/server/tests/elements.test.ts` -- sticky : défauts 200×200, couleurs persistées, content POST+PATCH, kind image/content refusé nommé inchangé.
- [x] `app/web/tests/selection.test.ts` -- cas purs : `n` arme sticky (hors champ/sans modificateur) ; planGroupResize inclut sticky et exclut toujours le texte ; computeResizeFrame : sticky reste carré sur les 4 coins, mélanges respectent les règles par type, Alt inchangé.
- [x] `app/docs/manual-tests.md` -- section « Pense-bête » (armement N/rail + menu figé, curseur post-it, pose éditable au centre, retour Sélection succès/refus, resize carré) ; prérequis et table récap alignés.

**Acceptance Criteria:**
- REQ-10: WHEN l'outil est armé depuis le rail ou la touche N THEN Mira ouvre un menu de 16 couleurs figées, le curseur montre un mini post-it au fond choisi, et chaque clic pose un carré éditable au centre avant retour à Sélection.
- OKR-2: WHEN la story est livrée THEN recopier une semaine réelle inclut des pense-bêtes posés en un geste (choix couleur → clic → frappe immédiate) sans ouvrir Miro.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Revue Quick (lens `quick`, sous-agent sans contexte, modèle Qwen4 selon la règle persistante demandeur — note : le workflow demande « même capacité que la session courante », la consigne explicite du demandeur 2026-12-11 prime pour les revues).

| Finding | Verdict | Preuve |
|---|---|---|
| Migration `migrateElementsSticky` non atomique (3 execs auto-commit, RENAME → recréation DDL → INSERT…SELECT/DROP/INDEX) — un crash entre les étapes orpheline la table legacy dans `elements_pre_sticky`, puis `SCHEMA` rejoue `CREATE TABLE IF NOT EXISTS elements` (déjà « sticky ») avant la garde → lignes pré-story perdues pour de bon | medium | Confirmé [db.ts:194-207] : aucun BEGIN/COMMIT, `openDb` exécute SCHEMA puis migrate(). Fenêtre minuscule mais perte de données silencieuse (REQ-09). Route : **patch** — envelopper les trois étapes dans une transaction explicite. |
| Double-clic rapide après un posage au clic → `onDoubleClickBackground` voit `pendingTool` déjà consommé et pose un texte fantôme en édition | low | Mécanisme réel (CanvasBoard ~1589) mais IDENTIQUE aux posages texte/forme depuis E02/S4 — consommation synchrone antérieure à cette story ; le sticky l'hérite sans l'aggraver, artefact récupérable par suppression. Route : **defer** (pré-existant, correctif global hors périmètre plan). |
| Divergence couleur S6 : mono recolorie un sticky seul alors que le groupe exclut silencieusement les stickies | false | Inatteignable depuis l'UI : SelectionActionBar ne monte les swatches QUE si la sélection contient ≥1 texte ou shape (ligne 153 mono, ligne 223 groupe) — `barColor` ne peut pas se déclencher sur un sticky seul ; en sélection mêlée le comportement suit le précédent image livré (`planBulkAction`, branche 'color'). |
| Le mini post-it curseur reste figé quand le pointeur quitte `.canvas-container` (surveille par onPointerMove du conteneur uniquement) | low | Réel mais transitoire et cosmétique : la matrice borne l'attente au survol du CANVAS (« WHILE … le pointeur parcourt le canvas »), l'artefact se corrige seul au prochain mouvement dans le canvas. Rejeté : le correctif exigerait un câblage d'évènement dédié pour un artefact momentané. |
| Commentaires d'état de scope périmés (« shape/image déverrouillée ») aux abords de `resizePlanSources()` qui inclut désormais 'sticky' | low | Confirmé (~1840 et ~2179-2183 CanvasBoard) ; la convention du dépôt fait des commentaires la spec tracée (le plan exige le cas uniforme « documenté »). Route : **patch** — correction directe, aucun changement de comportement. |

Aucune entrée intent_gap / bad_plan → pas de loopback. Patches #1 et #5 renvoyés au sous-agent d'implémentation step-03 (réengagement) ; defer #2 consigné dans `_bmad-output/epic-cadre/deferred-work.md`.

## Design Notes

- **Palette 16 couleurs** : valeurs exactes en attente de la décision demandeur (Open Question) — le plan ne fige aucune valeur avant réponse ; l'implémentation portera la palette retenue dans UN seul tableau constant côté ToolRail.
- Resize carré verrouillé : pour une entrée sticky, side = MAX des deux dimensions calculées (l'échelle uniforme « couvre » au minimum le geste — jamais de rétrécissement en dessous), puis plancher MIN_DIMENSION ; ancrage au coin opposé existant conservé. Pur et testable sur les 4 coins.
- Aperçu curseur : calque DOM hors `.world` positionné en coordonnées écran (le post-it doit garder une taille écran fixe, quel que soit le zoom) — peinture directe via ref dans onPointerMove, même doctrine que les curseurs distants S2 ; masqué dès que l'outil se désarme.
- Contenu d'un sticky : pipeline `content` additive partagé avec les formes (PATCH {payload:{content}}, jamais de suppression sur contenu vide) — la fonction de commit forme sera généralisée plutôt que dupliquée, même motif déjà répété une fois.
- Position provisoire du segment rail entre Modèles et Texte : EXPERIENCE.md ④ le place après « Formats & Flux » (réservé, story 4) — insérer maintenant créerait un faux ordre ; story 4 (REQ-12) fixera la position définitive sans conflit.
- Pas de tracé drag pour les stickies en v1 : le ticket ne le demande que par clic ; Miro le propose aussi mais hors REQ — reste candidat ultérieur comme les lignes connectées.
- **Palette retenue (Q1 → option A, valeurs candidates affiner après test manuel)** — 6 familles × 2 intensités + 4 neutres, toutes lisibles en encre sombre : jaune #fff7ad / #ffe066 · abricot #ffd9b3 / #ffb266 · rose #ffc9de / #f783ac · vert #d3f9d8 / #8ce99a · bleu #bfdcff / #6ea8fe · violet #e0d4ff / #b197fc · neutres #f7f5ef (craie) / #ece7dd (sable) / #d9dde3 (brume) / #b8bec7 (gris clair). Un seul tableau constant côté ToolRail ; le mini post-it curseur et la pose consomment la couleur choisie à l'identique.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests verts dont defaults gelés [180,120]/[150,150], resize/Alt et ZOM/PAN intacts + nouveaux cas sticky.
- `cd app && npm run typecheck` -- expected: aucune erreur tsc.

**Manual checks (CLI non applicable) :**
- N ouvre le menu 16 couleurs ; une couleur choisie → mini post-it suit le curseur ; clic : carré posé au fond choisi avec texte déjà saisissable au centre, retour Sélection sans recliquer l'outil ; resize d'un coin reste carré sur les 4 coins ; recharger ×2 — couleurs et textes tiennent.