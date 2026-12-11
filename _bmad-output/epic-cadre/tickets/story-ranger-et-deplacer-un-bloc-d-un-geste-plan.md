---
title: 'Ranger et déplacer un bloc d''un geste'
type: feature
ticket: '3'
created: '2026-12-11'
status: built
baseline_revision: 'f7ed3a0ac26c290e82398119e4f57c8b6831eadd'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
  - app/server/db.ts
  - app/server/elements-routes.ts
  - app/server/realtime.ts
  - app/web/src/components/SelectionActionBar.tsx
  - app/docs/manual-tests.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-06, REQ-09, REQ-10, REQ-11 / INV-C2 / OKR-2

**Problem:** Les cadres posés (stories 1–2) ne regroupent rien : un manager doit bouver élément par élément pour ranger sa grid. Le cadre doit devenir un PORTAGE — les éléments qu'il entoure lui rejoignent et se déplacent d'un seul geste, verrous protégés laissés immobiles.

**Approach:** Membre-ship explicite via `payload.frameId` (addition additive du payload existant, zéro migration de schéma) ; l'attachement et le portage réutilisent les planners purs et la réservation par lot déjà livrés (`planGroupDrag`, `reserveElements`, relais `drag.frame`) — la story étend les ensembles cibles, jamais le mécanisme.

## Boundaries & Constraints

**Always:**
- INV-C2 / INV-2 — un élément protégé (verrou posé, poseur nommé) shall refuser tout déplacement involontaire via son cadre parent : laissé immobile pendant le portage avec toast nommé agrégé existant ; refus serveur 403 nommé déjà en place (`refusesProtected`).
- Les garanties E02 couvrent chaque PATCH d'attachement comme de déplacement : premier refus → arrêt, rollback local des non-persistés (motif `commitGroupDrag`/`commitBulkAction`).
- La réservation par lot précède toute mutation (même pipeline reserve/edit que le drag groupé).

**Never:**
- Pas d'imbrication cadre-dans-cadre ni de frames comme membres (story 5 — REQ-15/16/17) : `frameId` refusé côté serveur sur un élément de type frame.
- Pas de resize/ratio/suppression libérante (story 4 — REQ-12/13/14), hors le nettoyage d'intégrité référenciel à la suppression d'un cadre (REQ-11, ligne matrice).
- Pas de nouveau mécanisme de drag, de réservation ou de preview : uniquement l'élargissement des ensembles existants.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 | HAPPY_PATH | Sélection de ≥ 2 éléments, entrée « Créer un cadre » de la barre d'actions | Un cadre est posé englobant la sélection (marge constante nommée) ; les éléments sélectionnés non verrouillés rejoignent le cadre (`frameId` persisté) ; la sélection finale = le nouveau cadre | Échec POST : toast nommé E02, pas de fantôme |
| REQ-06 | EDGE_CASE | Sélection d'un seul élément ou d'éléments protégés uniquement | Le cadre se pose englobant la sélection ; seuls les éléments déverrouillés rejoignent — protégés exclus avec toast nommé agrégé | Refus de réservation d'un membre → exclu du lot, note nommée, le reste s'attache |
| REQ-09 | HAPPY_PATH | Pose d'un cadre (clic ou tracé, stories 1–2) recouvrant entièrement des éléments non verrouillés existants | Ces éléments rejoignent le cadre juste après sa pose (`payload.frameId` PATCHé par membre, réservé au préalable) ; second éditeur le voit sans refresh (`resource.changed`) | Idem ligne REQ-06 (premier refus → arrêt + rollback) |
| REQ-10 | HAPPY_PATH | Cadre sélectionné glissé par sa bordure ou son titre en Sélection | Le cadre ET ses membres non verrouillés se déplacent d'un seul geste (même delta) ; preview `drag.frame` relayée pendant le geste ; persistance séquentielle avec rollback partiel comme le drag groupé livré | Refus milieu de vol → premier refus arrête, positions locales restaurées pour les non-persistés |
| REQ-10/INV-C2 | EDGE_CASE | Portage d'un cadre contenant un élément protégé par autrui | L'élément protégé reste IMMOBILE pendant tout le geste ; toast nommé agrégé « verrouillé(s) par X — laissé(s) en place » (lockNote existant étendu aux membres) ; serveur 403 nommé si PATCH direct sur protégé | Réservation d'un membre refusée → cible retirée du lot avec note nommée (règle du drag groupé livré L1802–1820), le geste continue sur les cibles accordées |
| REQ-11 | EDGE_CASE | Membre dont le cadre parent a été supprimé (frameId fantôme) | Le planner ignore le pointeur fantôme (aucun crash, aucun déplacement parasite) ; la suppression d'un cadre nettoie côté serveur le frameId de ses membres (UPDATE passe unique) — pas de dérive accumulée | — |
| INV-C1 | PASS-THROUGH | Board rechargé après attachement/portage | Les frameId et positions restaurées à l'identique via GET elements + DTO existant | — |

</frozen-after-approval>

## Code Map

**Planners purs — `app/web/src/selection.ts` :**
- `planGroupDrag()` L179–196 : entrée `(DragPlanSource[], selectedIds)` → `{moving, lockNote}` ; INV-C2 déjà câblée (seuls `lockLevel ?? 'none' === 'none'`, note agrégée nommée L193–196) ; `commitGroupDrag()` L130–157 : PATCH séquentiel injecté `apply(id,{x,y})`, premier refus → arrêt, `{ok, persisted}` pour rollback.
- Template bulk : `planBulkAction`/`commitBulkAction` (L363–465). Préviews pures dans `presence.ts`.

**Pipeline drag/geste — `app/web/src/views/CanvasBoard.tsx` :**
- `onElementPointerDown()` L1728 → refus verrou nommé L1782–1790 → `planGroupDrag` L1796 → réservation lot + geste sur accord L1802–1820 ; move delta unique L1838 (toast lockNote une fois) ; up : `drag.end` puis `commitGroupDrag` L1913 + rollback L1918.
- Réservation : `reserveElements` L586, `edit.granted/denied` L953–968, `mutateReserved` L607 ; bulk template `runBulkAction` L1278–1340 (réserve TOUT le lot avant mutation).
- Pose cadre : `placeFrameAt` ~L1149 ; appelants clic/tracé ~L1663–1673 et depuis élément L1761 — c'est ici que s'accroche le passe d'attachement.
- Barre d'actions : montage L2834–2845, handlers `bar*` mono/multi L2341–2360 ; z-order frames-first L2315 ; branche ElementView frame + zone titre double-clic L3102+.
- Preview drag relayée : émission diff `sendWs('drag.start'|'drag.move')` L1859–1867, réception `updateHolderPreview` L707.

**Serveur — `app/server/elements-routes.ts` (+ db.ts, realtime.ts en contexte sans changement attendu) :**
- PATCH L391 : champs x/y/w/h/payload/lockLevel ; INV-2 serveur via `refusesProtected()` L254–267 (403 nommé protégé d'autrui, déjà appliqué à tout PATCH dont x/y) ; UPDATE+broadcast `resource.changed` L466–473.
- `validatePayload` L105–213 : fusion ADDITIVE par clé, whitelist nommée — l'ajout de la clé d'attachement se place ici (types ≠ frame ; cible string/null).
- DELETE du cadre → passe de nettoyage des membres (intégrité référenciel) ; dto/GET transmettent le payload tel quel.

**Chrome & doc :** `SelectionActionBar.tsx` — entrées codées en dur, props `on*`, mono/multi déjà routées vers la board ; `app/docs/manual-tests.md` — doctrine README : tout geste navigateur y est vérifié (FRM-1..4 ajoutés story 2, même style attendu ici).

**Tests :** `app/server/tests/elements.test.ts` (fixtures alice/bob), `app/web/tests/selection.test.ts`. Pas de harnais DOM.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- deux fonctions pures : `planFrameAttach(elements, frameRect)` (membres = entité non-frame entièrement couverte par le rect et déverrouillée ; note agrégée nommée comme lockNote) et l'extension du plan de portage (`withFrameMembers` ou variante de planGroupDrag : expansion des cibles avec les membres via payload.frameId, fantômes ignorés) -- cœur testable de REQ-09/10/11.
- [x] `app/web/tests/selection.test.ts` -- couvrir : containment total vs partiel, exclusions verrou/frame avec note nommée, fantôme ignoré, expansion mono ET multi du portage -- matrice complète côté pur.
- [x] `app/server/elements-routes.ts` + `app/server/tests/elements.test.ts` -- whitelist `frameId` dans validatePayload (string id ou null = détachement ; refusé sur type frame et sur cible inexistante/autre board par erreur nommée) ; nettoyage du frameId des membres à la suppression d'un cadre (passe unique) -- intégrité référenciel.
- [x] `app/web/src/api.ts` -- `frameId?: string | null` typé dans ElementPayload + helpers client si besoin -- miroir DTO.
- [x] `app/web/src/views/CanvasBoard.tsx` -- passe d'attachement après pose réussie (placeFrameAt et les deux appelants format/story 1) : réserver le lot des membres puis PATCH frameId séquentiel, refus nommé + arrêt au premier refus comme commitGroupDrag ; portage cadre : expansion de idsToMove via la pure avant planGroupDrag/réservation — preview drag et rollback déjà relayés sans changement -- REQ-09/10.
- [x] `app/web/src/components/SelectionActionBar.tsx` + montage board -- entrée « Créer un cadre » (toute sélection ≥ 1) : POST du cadre englobant la bounding box + marge constante nommée, puis le même pipeline d'attachement -- REQ-06.
- [x] `app/docs/manual-tests.md` -- passe manuelle BLK-* dans le style FRM existant : créer depuis sélection, attachement au posage, portage bordure/titre (contenu + cadre ensemble), protégé immobile avec toast nommé, second onglet synchronisé -- doctrine README sur les gestes navigateur.

**Acceptance Criteria:**
- OKR-2: WHEN un manager glisse le titre d'un cadre contenant son bloc hebdo, le bloc entier shall suivre en un seul geste sans qu'aucun autre élément bouge — « déplacer d'un bloc » mesurable comme chez Miro.
- Les tests story 1–2 (armement F, formats, elements/frame serveur) shall rester verts à l'identique — le portage étend des ensembles, il ne redéfinît aucun comportement livré.

## Implementation Notes

## Plan Change Log

## Review Triage Log

- **F1 (quick) — nettoyage DELETE du cadre non atomique (`app/server/elements-routes.ts`, handler delete)** — verdict `low` → routé **patch**. Vérifié : les UPDATE de nettoyage des membres puis le DELETE du cadre s'auto-commitent statement par statement, sans transaction ; un crash entre deux statements détacherait des membres dont le parent survit (dérive non récupérable au rechargement) — la doctrine « ATOMICITÉ » du repo (`app/server/db.ts`, `ensureElementTypes`) exige exactement ce garde. Fenêtre minuscule (crash en pleine requête), correctif direct (transaction explicite sur le precedent existant, zéro surface publique) : gardé et patché plutôt que rejeté.
- **F2 (quick) — « Créer un cadre » attache des éléments hors sélection (`attachMembersToFrame` / `barCreateFrame`)** — verdict `false`. Infirmé : aucune ligne de la matrice gelée ne restreint l'attachement aux seuls éléments sélectionnés ; REQ-06 exige que les sélectionnés déverrouillés rejoignent (satisfait), et REQ-09 définit l'ensemble d'attachement géométriquement (couverture entière) pour TOUTE pose de cadre — `barCreateFrame` route volontairement par le même pipeline `placeFrameAt` (Design Notes story 3, hors gel). Aucun exigeant non satisfait au point cité.
- **F3 (quick) — absence de garde in-flight sur `attachMembersToFrame`** — verdict `low` → rejeté. Vérifié : `reserveElements` résout `{kind:'cancel'}` quand le slot mono-lot est pris ([CanvasBoard.tsx] reservePendingRef), donc deux attaches quasi simultanées laissent la seconde sans membre attaché avec toast nommé « Une réservation est déjà en cours. » — mais fenêtre = aller-retour ws (millisecondes), jamais muet, récupération idempotente par repostage d'un cadre ; le correctif ajouterait un garde de complexité neuve au-delà d'une correction directe. Rejet conforme à la règle low + correctif non-direct.

## Design Notes

- **Membre-ship = `payload.frameId` sur l'ÉLÉMENT (pas de liste de membres dans le cadre)** : une seule source de vérité par élément, fusion additive du payload déjà testée, zéro migration CHECK/colonne — et la story 5 (imbrication) étendra naturally ce même champ en chaîne parents. La liste dans le frame dupliquerait l'état (risque de dérive entre les deux lectures).
- **Containment = couverture ENTIÈRE** d'un élément par le rect du cadre pour l'attachement (pas d'intersection partielle) — prédiction simple et testable, fidèle à « posé AUTOUR d'éléments » ; les frames ne sont jamais des membres avant la story 5.
- **Marge englobante REQ-06** : constante nommée unique côté client (~24 monde), appliquée aux quatre côtés ; le cadre naît déjà attaché (même pipeline).
- **Portage mono ET multi** : un cadre sélectionné seul se porte aussi (REQ-10 ne qualifie pas la sélection) — l'expansion des membres précède planGroupDrag pour que réservation, preview et rollback existants couvrent le bloc sans nouveau chemin.
- **Titre vs portage** : pointerdown sur `.frame-header` démarre le geste de portage ; le double-clic ouvre toujours l'édition (clic sans mouvement = pas de delta → aucun PATCH), comme les éléments texte aujourd'hui.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites server + web vertes dont attachement/portage et non-régression stories 1–2
- `cd app && npm run typecheck` -- expected: clean (câblage React hors couverture tests — leçon F1 revue story 2)