---
title: 'Ajuster et supprimer un cadre sans perdre son contenu'
type: feature
ticket: '4'
created: '2026-12-11'
status: built
baseline_revision: 'ee1621f7d27288f5f693b741324b3738590b803a'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
  - app/server/elements-routes.ts
  - app/web/src/components/SelectionActionBar.tsx
  - app/docs/manual-tests.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-12, REQ-13, REQ-14 / INV-C1, INV-C2 / OKR-2

**Problem:** Le cadre posé et rangé (stories 1–3) ne se règle pas : ses poignées de resize l'excluent (`planGroupResize` ne cible que shape/image/sticky/émoji), aucun geste ne lui applique de ratio, et rien ne prouve de bout en bout que le supprimer libère son contenu sans perte.

**Approach:** Étendre les mécanismes livrés — `frame` rejoint l'ensemble cibles du resize groupé existant ; une entrée « ratio » mono-cadre naît dans la barre d'actions (décision 2026-12-11) via le PATCH w/h clampé déjà en place ; la suppression libérante réutilise le DELETE et le nettoyage `frameId` de la story 3, vérifiés de bout en bout.

## Boundaries & Constraints

**Always:**
- INV-C1 — rectangle redimensionné et suppression survivent au rechargement : persistance serveur comme tout élément (GET + DTO existants).
- INV-C2 / INV-2 — cadre verrouillé refusé nommément ; éléments protégés d'autrui jamais déplacés ni perdus ; toast E02 nommé, jamais muet.
- Garanties E02 déjà livrées couvrent chaque geste (refus nommés, rollback ELN-1, réservation avant mutation) sans réinvention.

**Never:**
- Pas de recalcul d'_membership par géométrie après resize — l'appartenance se décide à la pose (couverture entière REQ-09) ; jamais de détachement automatique en rétrécissant.
- Pas de menu contexte propre (v1 : `onContextMenu` neutralisé dans CanvasBoard).
- Imbrication et titres des imbriqués = story 5 — hors périmètre.
- Les éléments texte restent hors cibles de resize comme livré (`planGroupResize`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-12 | HAPPY_PATH | Cadre déverrouillé sélectionné, glisser une poignée de bordure | Le cadre se redimensionne au rectangle du geste ; PATCH x/y/w/h au relâcher | Échec réseau : toast nommé E02 + `refreshElements()` (pipeline livré) |
| INV-C1/C2 | WHILE | Cadre en cours de resize ou prenant un ratio | Les membres ne bougent pas, leurs pointeurs `frameId` sont intacts — aucun élargissement via `withFrameMembers` sur ce chemin | — |
| INV-C2 | ERROR_CASE | Cadre verrouillé, tentative de geste de resize | Refus nommé au poseur — décision 2026-12-11 (A) : sémantique livrée étendue aux frames sans exception ; sélection mixte = toast `lockNote` agrégé au premier mouvement confirmé, mono verrouillée = le drag depuis l'élément nomme déjà son poseur via LCK-1 | Jamais muet |
| REQ-13 | HAPPY_PATH | Ratio choisi dans la barre d'actions du cadre mono | Décision 2026-12-11 (A) — entrées **16:9, 4:3, 1:1** ; application en conservant la largeur courante et en dérivant `h = round(w / ratio)` ; contenu intact | Bornes serveur clampDim 16–4096 : le PATCH part dans les bornes répliquées client |
| REQ-14 | HAPPY_PATH | Supprimer le cadre sélectionné (barre ou Suppr) | DELETE existant : délimitation retirée, membres en place ; nettoyage serveur du `frameId` déjà livré et testé (BLK-SRV story 3) | Refus protégé autrui nommé tel quel + realignement (pipeline livré) |
| INV-C1 | HAPPY_PATH | Board rechargé ×2 après suppression libérante | Les éléments restants reviennent à leurs positions identiques, pointeurs nettoyés | — |
| INV-C2 | EDGE_CASE | Cadre supprimé contenant des éléments protégés par autrui | Ils restent immobiles sur le board (aucune mutation les cible) | — |
| OKR-2 | HAPPY_PATH | Second éditeur même board ouvert | `resource.changed` existant sur PATCH/DELETE : resize, ratio et suppression visibles sans rechargement manuel | Reconnexion → `refreshElements()` déjà en place |

</frozen-after-approval>

## Code Map

**Serveur (`app/server/`) — AUCUNE modification prévue :**
- `elements-routes.ts` -- PATCH x/y/w/h : `clampDim` 16–4096 (L89) + `validatePayload` générique par type ; DELETE cadre : transaction de nettoyage du `frameId` des membres en passe unique (~L532–561), déjà livré story 3 et testé (`app/server/tests/elements.test.ts` L643 « BLK-SRV (REQ-11) »). `refusesProtected` couvre PATCH/DELETE.
- `realtime.ts` -- `broadcastResource()` : `{type:'resource.changed'}` déjà émis sur create/patch/delete → temps réel gratuit pour les trois gestes.

**Client (`app/web/src/`) :**
- `selection.ts` -- `planGroupResize` (L542) : filtre de types L~556 à étendre de `'frame'` ; garde verrous + `lockNote` différée existantes inchangées ; `computeResizeFrame` est générique (aucune politique sticky/emoji à ajouter au frame — ratio libre). `MIN_DIMENSION`/`MAX_DIMENSION` 16–4096 répliquent le clamp serveur. Registre des ratios story 2 : `FRAME_FORMATS` / `frameFormatSize` (L237–284) — source de vérité des proportions du menu Cadre.
- `views/CanvasBoard.tsx` -- `resizePlanSources()` L2008 : filtre de types pré-extracteur à étendre ; `onResizeStart` L2033 + montage du calque de poignées L2384 (commentaires « shape/image/sticky/émoji » à mettre à jour) ; pipeline réservation→live→PATCH au relâcher livré tel quel. Verrou : toast nommé LCK-1 sur le geste de DRAG depuis l'élément (~L1839). Suppression : `barDelete` L2413 + `deleteAndRemove` L1296 (génériques, frame déjà couvert) ; branchement de la barre ~L2921.
- `components/SelectionActionBar.tsx` -- mode mono L~140–215 : précédent d'entrée spécifique au type = « Créer un cadre » (`onCreateFrame`) ; l'entrée ratio se pose sur `mono.type === 'frame'` avec un nouveau callback prop, routed au board comme les autres.

**Docs/tests :** `app/web/tests/selection.test.ts` (planners purs), `app/docs/manual-tests.md` (matrice manuelle E02/stories).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- ajouter `'frame'` aux types cibles de `planGroupResize` + commentaire du contrat ; pas de nouvelle politique de ratio pour le frame (ratio libre comme l'image) -- REQ-12.
- [x] `app/web/src/views/CanvasBoard.tsx` -- inclure `'frame'` dans `resizePlanSources()` et mettre à jour les commentaires du calque de poignées/garde ; confirmer que le chemin resize n'étend JAMAIS via `withFrameMembers` (membres épargnés) -- REQ-12 + INV-C1/C2.
- [x] `app/web/src/components/SelectionActionBar.tsx` -- entrée « ratio » mono-cadre (`mono.type === 'frame'`) émettant un nouveau callback ; chrome et replis existants inchangés -- REQ-13.
- [x] `app/web/src/views/CanvasBoard.tsx` -- handler du ratio : cadre mono uniquement, pipeline `mutateReserved` + `patchAndReplace({payload:{w,h}})` avec la largeur conservée et `h = round(w / ratio)` (décision A) ; bornes 16–4096 répliquées client comme le resize -- REQ-13.
- [x] `app/web/tests/selection.test.ts` -- cas planner : frame déverrouillé sélectionné = cible ; frame verrouillé exclu + `lockNote` nommant son poseur dans une sélection mixte ; membres jamais ajoutés par le chemin resize ; ratio → w/h exacts (largeur conservée, hauteur dérivée).
- [x] `app/docs/manual-tests.md` -- entrée de vérification bout-en-bout de la story : bordure élargit pendant que le contenu ne bouge (rechargement ×2), 4:3 via barre d'actions, second onglet sans refresh, Supprimer libère sans perte, membre protégé autrui immobile.

**Acceptance Criteria:**
- Les échecs de PATCH/DELETE suivent les garanties E02 existantes (toast nommé, rollback visuel, `refreshElements()`), sans code d'échec dédié.
- Temps réel : WHEN un second éditeur a le même board ouvert, il shall voir redimensionnement et suppression sans rechargement manuel (`resource.changed` livré — vérifié en manuel, aucun code).

## Implementation Notes

- Déviation assumée vs libellé de la tâche ratio : le PATCH émet `{w, h}` en TOP-LEVEL du corps (chemin clampé `clampDim` déjà livré que les poignées utilisent), pas dans `payload` — `validatePayload` refuse toute géométrie dans un payload de frame et l'ignorerait silencieusement (no-op). Justifié en commentaire dans `barFrameRatio`. Aucun changement serveur.
- Ajouts hors liste initiale : pur `planFrameRatio` + `FRAME_RATIO_IDS` (sous-ensemble du registre story 2, lookup prototypage-sûre), règle CSS `.frame-ratio-group`, garde verrou `lockLevel === 'none'` dans le handler après revue quick (F2).

## Plan Change Log

## Review Triage Log

**Passe quick (2026-12-12, lentille Qwen4 via session_control)** — verdicts : high 0 / medium 0 / low 3 / false 0 / maybe-false 0 ; 0 entrée defer.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| F1 — ancrage du ratio documenté en sens opposés (Design Notes « coin opposé » vs CAD-2.2 « haut-gauche fixe », CanvasBoard ~L2436) | low | patch | Vérifié : `barFrameRatio` n'émet que `{w,h}` et le serveur conserve x/y → ancrage haut-gauche réel ; la ligne manuelle CAD-2.2 (manual-tests L1122) est exacte, c'est la phrase « ancré au coin opposé » du Design Notes (texte agent-owned) qui est fausse — déjà corrigée dans ce log, zéro diff de code. |
| F2 — `barFrameRatio` omet la garde verrou que portent ses voisins (barColor/barLock/barDelete) | low | patch | Vérifié : `refusesProtected` ne refuse que le 'protected' autrui (elements-routes L300) et la réservation regarde son porteur, pas les verrous — un PATCH w/h sur frame simple-verrouillé passerait ; seule trajectoire = clic sur rendu périmé pendant une bascule de verrou (fenêtre ms), mais INV-C2 exige le ceinturon des voisins. Plus petite correction : une condition `lockLevel === 'none'` dans le handler — directe, sans surface ajoutée. |
| F3 — commentaire « Le cadre VERROUILLÉ n'a pas d'entrée rendue » faux (CanvasBoard ~L2435) | low | patch | Vérifié : SelectionActionBar rend TOJOURS le groupe ratio pour un mono-cadre avec boutons `disabled` (`mono.lockLevel !== 'none'`), conformément à CAD-2.3 — le commentaire contredit le code du même diff et pourrait faire « corriger » le rendu par un futur lecteur ; correction = décrire l'entrée désactivée.

## Design Notes

- **Poignées de coin seules** : « bordure » du REQ-12 = le bord que la poignée tire (se/ne tirent le bord droit), géométrie livrée story redimensionnement — « par ses bordures comme les autres éléments » interdit d'inventer des poignées de bord dédiées. Le frame rejoint donc le calque existant sans nouvelle forme de geste.
- **Resize ≠ portage** : le chemin resize n'appelle pas `withFrameMembers` (contrairement au drag groupé story 3) — redimensionner un cadre ne touche QUE son rectangle ; l'expansion membres reste propre au déplacement. C'est la garantie structurelle du « contenu épargné » et de la règle REQ-09.
- **Ratio = PATCH w/h, pas nouveau champ** : le serveur refuse déjà tout hors w/x/y/title/frameId sur un frame (validatePayload) ; passer par payload {w,h} réutilise clampDim + `resource.changed` sans migration ni DTO neuf. Décision demandeur 2026-12-11 (A) — trois ratios purs du registre story 2 (**16:9, 4:3, 1:1**), largeur conservée et hauteur dérivée (`h = round(w / ratio)`). Le portage du refus verrou suit la sémantique livrée des autres types (A) — aucune divergence frame.
- **Suppression : zéro code produit** — DELETE + nettoyage transactionnel de la story 3 est exactement la suppression libérante demandée ; le travail restant est la vérification bout-en-bout (tests planner côté client si une régression y serait visible, sinon manuel documenté).

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites server + web vertes, dont les nouveaux cas planner selection.test.ts