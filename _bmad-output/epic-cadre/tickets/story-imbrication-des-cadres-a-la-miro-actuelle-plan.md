---
title: 'Imbrication des cadres à la Miro actuelle'
type: feature
ticket: '5'
created: '2026-12-12'
status: built
baseline_revision: '2aa40ce1e3d71361f94ac73267128aa83d16f841'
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
  - app/web/tests/selection.test.ts
  - app/docs/manual-tests.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-15, REQ-16, REQ-17 / INV-C1, INV-C2 / OKR-2

**Problem:** Les cadres s'empilent côte à côte sans hiérarchie : un cadre déposé sur un autre ne pénètre pas dans son parent, le portage d'un parent ne cascadaît pas au-delà du premier niveau, et aucun titre caché au repos n'existe pour les futurs imbriqués. Parité Miro actuelle attendue par le demandeur (REQ-15/16/17).

**Approach:** Réutiliser le membre-ship story 3 tel quel — la garde serveur « frameId refusé sur un élément de type frame » est LEVÉE ici avec ses validations d'existence/même board conservées ; l'expansion de portage devient transitive (BFS) ; une détection pure de cible d'imbrication au dépôt complète le geste, avec échappement Ctrl.

## Boundaries & Constraints

**Always:**
- INV-C1 — rattachement parent persisté comme tout élément : `payload.frameId` du frame PATCHé/POSTé via les routes existantes (GET + DTO transmettent déjà le payload) ; rechargement ×2 identique.
- INV-C2 / INV-2 — contenus verrouillés d'autrui laissés immobiles pendant le portage, toast nommé agrégé (`lockNote` existant du plan de drag) ; refus serveur 403 nommé `refusesProtected` inchangé.
- Refus nommés E02 sur cibles fantômes / croisées entre boards (`refusesFrameTarget`) conservés tels quels ; premier refus → arrêt + rollback local, doctrine commitGroupDrag/commitBulkAction.
- Décision demandeur 2026-12-12 (Option B) — détachement automatique au glisser-sortir : WHEN un cadre ayant un parent est relâché et que sa boîte finale n'est plus entièrement contenue par CE parent, THEN l'app shall le détacher (`payload.frameId` = null). L'échappement Ctrl soumet aussi ce geste : Ctrl maintenu, aucun frameId n'est ni posé ni levé.
- Profondeur illimitée : aucune borne de niveau ni dans la détection au dépôt ni dans l'expansion transitive (BFS cycle-safe).

**Never:**
- Pas de nouveau mécanisme drag/réservation/persistance — uniquement élargissement des ensembles et champs existants.
- Pas de masquer/afficher, présentation plein écran par cadre, panneau Frames latéral (Boundaries de l'épopée).
- Pas de modification du contrat « resize ≠ portage » story 4 (planGroupResize n'étend jamais).
- Décision demandeur 2026-12-12 : les smart guides Miro (guides d'alignement/aimantation par proximité en drag) sont HORS de cette story — tracés séparément comme entrée dédiée ; ici, aucun snap ni guide pendant le geste, la hiérarchie reste purement structurelle.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-15 | HAPPY_PATH | Cadre déposé/glisé entièrement DANS un cadre déverrouillé existant (au dépôt d'un cadre armé OU au relâcher du portage d'un frame) | Le déposé obtient `payload.frameId` = parent ; imbriqué à toute profondeur, règle identique sans limite de niveau | Refus serveur nommé → toast E02, rechargement realigne ; jamais muet |
| REQ-15/INV-C1 | HAPPY_PATH (décision B) | Cadre IMBRIQUÉ porté et relâché entièrement hors de son parent géométrique | Détachement : `payload.frameId` = null PATCHé au relâcher — visible après rechargement ×2 ; le titre redevient visible comme tout frame de premier niveau | Refus serveur nommé → toast E02, refreshElements realigne |
| REQ-16 | EDGE_CASE (décision B) | Cadre imbriqué porté hors de son parent PENDANT que Ctrl est maintenu au relâcher | Ni rattachement ni détachement : le frameId d'origine survit intacte à ce geste | — |
| REQ-15/REQ-10 | HAPPY_PATH | Glisser un cadre parent en Sélection | Le portage emporte descendants ET membres non verrouillés à toute profondeur (même delta, réservation/preview `drag.frame`/rollback existants) | Verrous laissés immobiles + toast nommé ; refus milieu de vol → premier refus arrête, rollback partiel comme story 3 |
| REQ-16 | HAPPY_PATH | Ctrl maintenu pendant le dépôt d'un cadre sur un autre | Pose par simple superposition : aucun `frameId` posé ni modifié pour ce geste, aucune trace d'imbrication (rechargement ×2 identique) | — |
| REQ-17 | HAPPY_PATH | Cadre imbriqué au repos / survolé ou sélectionné | Titre caché au repos ; au survol ou à la sélection : titre affiché + léger contour sur le rectangle | — |
| INV-C1 | PASS-THROUGH | Board rechargé (×2) après imbrication de trois niveaux déposés/glisés | Cadres, rattachements et positions restaurés à l'identique via GET elements + DTO existants | — |
| REQ-15 | ERROR_CASE | Dépôt ciblant soi-même ou un descendant / cible inexistante / autre board (pointeur saisi hors UI) | Client ne cible jamais ; serveur refuse par erreur nommée (cycle : « imbriquer dans soi-même ou l'un de ses descendants » + fantôme/cross-board inchangés) | 400 nommé, aucune mutation partielle |
| Temps réel | PASS-THROUGH | Second éditeur même board ouvert | Imbrication et portage vus sans rechargement via `resource.changed` / relais drag existants | — |

</frozen-after-approval>

## Code Map

**Serveur — `app/server/elements-routes.ts`:**
- L155–167 : garde de FORME `frameId` dans `validatePayload` — la ligne « type === 'frame' → refus » est LEVÉE ici (forme inchangée : string non vide | null).
- `refusesFrameTarget()` L269–290 : existence + type frame + même board déjà validés pour POST et PATCH — conservés ; le garde ANTI-CYCLE s'ajoute ici (remonte la chaîne parents en db, refus nommé).
- DELETE du cadre L525–570 : passe de nettoyage des membres transactionnelle avec filtre `type != 'frame'` — À ÉLARGIR aux frames enfants.
- PATCH broadcast `resource.changed` + DTO `elementDto()` transmettent payload tel quel — sans changement (INV-C1, temps réel).

**Planners purs — `app/web/src/selection.ts`:**
- `withFrameMembers()` L727–745 : expansion PLATE d'un niveau avec frames exclues — devient BFS transitif cycle-safe incluant les frames membres.
- `planFrameAttach()` L699–715 + `rectFullyContains()` : règle « couverture ENTIÈRE » réutilisée pour la cible d'imbrication et les membres-frame ; exclusion silencieuse des frames à lever.
- `commitBulkAction` / `commitGroupDrag` : pipelines de persistance « premier refus → arrêt », réutilisés sans changement.

**Vue — `app/web/src/views/CanvasBoard.tsx`:**
- `onElementPointerDown()` L1790–1885 : point d'entrée du geste ; appel `withFrameMembers` L1826–1840 (la sélection devient le bloc étendu).
- `onElementPointerUp()` L1936–2000 : commit x/y via `commitGroupDrag`, libération réservation en `finally` — c'est là que se branche le PATCH d'imbrication (avant libération), avec `event.ctrlKey`.
- `placeFrameAt()` L1158–1176 + appelants clic/tracé L1704–1719, depuis élément L1808 : pose de cadre armé — passe d'imbrication du posé dans un parent contenante ; `attachMembersToFrame()` L1184–1213 (réservation lot + commitBulkAction) réutilisée pour les membres-frame.
- Rendu frame L3213–3267 : `.element-frame` avec `.frame-header`/`.frame-title`, classe sélection `selected` (L3066) — hook CSS du titre caché ; ordre de rendu frames-first L2383 à trier par profondeur.

**CSS — `app/web/src/styles.css`:** `.element-frame` L1331, `.frame-header`/`.frame-title` L1338–1354 — règles d'état imbriqué/hover/selected.
**Tests :** `app/server/tests/elements.test.ts` (fixtures alice/bob), `app/web/tests/selection.test.ts`. Pas de harnais DOM. **Doc :** `app/docs/manual-tests.md` (style FRM-*).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- (1) rendre `withFrameMembers` transitif (BFS depuis les frames sélectionnés, frames admissibles comme membres, set visited anti-cycle/fantôme) ; (2) lever l'exclusion frames de `planFrameAttach` et du portage ; (3) ajouter la pure `planFrameNestTarget(elements, box, excludeIds)` — cadre déverrouillé le plus profond entièrement conteneur de `box` (`rectFullyContains`), exclusions : soi-même/membres du geste, null si Ctrl ou aucune cible -- cœur testable REQ-15/16/REQ-10.
- [x] `app/web/tests/selection.test.ts` -- couvrir : portage 3 niveaux + fantôme au milieu de chaîne, exclusion verrou avec note nommée à chaque niveau, planFrameNestTarget (profondeur choisie, self-exclusion, Ctrl → null, cible verrouillée ignorée), attach de membres-frame avec exclusions verrou.
- [x] `app/server/elements-routes.ts` + `app/server/tests/elements.test.ts` -- lever la garde type-frame du frameId (forme conservée) ; ajouter le refus anti-cycle nommé dans refusesFrameTarget (chaîne parents remontée en db : cible = soi ou descendant → 400 nommé) ; élargir le filtre de nettoyage DELETE aux frames enfants ; tests alice/bob : nesting valide, cycle refusé, cross-board/fantôme inchangés, cascade DELETE.
- [x] `app/web/src/views/CanvasBoard.tsx` -- brancher les deux gestes : (a) pointerup d'un GESTE DONT L'ORIGINE est un frame → sur la boîte finale et hors Ctrl : planFrameNestTarget → re-rattachement, OU parent actuel déjà non entièrement contenu → détachement {payload:{frameId:null}} — un seul PATCH dans la fenêtre de réservation (avant libération), refus nommé toasté ; (b) placeFrameAt → même détection du posé, PASSAGE DE Ctrl aux appelants clic/tracé/depuis élément ; si cible trouvée ou non, attache des membres-frame via le pipeline existant -- REQ-15/16.
- [x] `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- classe de frame imbriqué dérivée de payload.frameId au rendu ; tri du rendu frames-first par profondeur (parents avant enfants, cap anti-boucle) ; CSS : titre caché pour l'imbriqué non survolé/non sélectionné (:hover/.selected → titre + léger contour tokenisé), épaisseur d'écran constante comme les autres bordures -- REQ-17.
- [x] `app/docs/manual-tests.md` -- passe manuelle IMB-* style FRM-* : imbriquer A4 dans Personnalisé (rechargement ×2), glisser le parent 3 niveaux emportant l'enfant déverrouillé avec verrou autrui immobile + toast, Ctrl superpose sans trace, titre caché/visible au survol+sélection avec contour, second onglet synchronisé.

**Acceptance Criteria:**
- OKR-2: WHEN un manager pose une semaine complète dans des cadres imbriqués trois niveaux profonds et déplace le plus grand parent d'un geste, le bloc entier (cadres + éléments non verrous) shall suivre en un seul geste sans qu'aucun autre élément bouge — parité gestuelle Miro mesurable.
- Les tests stories 1–4 shall rester verts à l'identique : l'imbrication étend des ensembles et lève UN garde nommé, elle ne redéfinit aucun comportement livré.

## Implementation Notes

## Plan Change Log

## Review Triage Log

- **F1 (quick) — état `is-nested` périmé après suppression distante d'un cadre** (`app/web/src/views/CanvasBoard.tsx`, handler `resource.changed/'deleted'`) — verdict `medium` → routé **patch**. Vérifié : le handler ne filtre que l'id supprimé et ne touche aucun payload sibling, alors que la passe serveur élargie a nettoyé les pointeurs des enfants ; chez un éditeur live, les cadres libérés gardent classe `.is-nested`, titre caché et tri de profondeur faux jusqu'au rechargement/reconnexion — harm réel (incohérence d'affichage prolongée en session collaborative) mais purement visuel et auto-récupératif. Correctif direct : miroir local du nettoyage serveur dans le handler 'deleted'.
- **F2 (quick) — poser un cadre sur une structure imbriquée aplatit la hiérarchie** (`planFrameAttach` / `attachMembersToFrame`) — verdict `low` → rejeté. Vérifié : l'absorption PLATE sous parent unique par couverture entière est la sémantique REQ-09 déjà livrée story 3 (un élément couvert rejoint le nouveau cadre, son rattachement précédent cédant au dernier PATCH), étendue aux frames de façon identique conformément à la tâche « lever l'exclusion frames » ; la note Design Notes citée porte sur le chemin de DÉTACHEMENT, pas la pose. Geste rare (cadre posé couvrant un groupe entier), récupérable par re-dépôt ; un absorbage préservateur de sous-arbre ajouterait une complexité non demandée — low + correctif non-direct = rejet.
- **F3 (quick) — détachement décision-B écarté si le commit de position échoue partiellement** (`onElementPointerUp`, branche `else if`) — verdict `low` → rejeté. Vérifié : la fenêtre exige verrou posé en plein geste + origine dans le préfixe persisté + relâchement entièrement hors parent ; l'état auto-récupère au geste COMPLET suivant (settleFrameDrop réévalue contenu/parent) ou au rechargement, et `refreshElements()` realigne déjà la géométrie. Un correctif conforme exigerait de raisonner sur quel préfixe a persisté — bien au-delà d'une correction directe ; choix documenté en commentaire par l'implémenteur.
- **F4 (quick) — logique de profondeur dupliquée et recalculée dans le comparateur de tri** (`selection.ts frameNestDepth` vs `CanvasBoard frameNestDepthOf`) — verdict `low` → routé **patch**. Vérifié : deux implémentations du même concept introduites par ce diff, la seconde (`.find` intégral par saut) appelée dans le comparateur de `Array.prototype.sort` à chaque rendu y compris les moves du drag. Harm développeur nommé : dérive future des deux sources de vérité ; coût négligeable aux échelles du projet mais gaspille le chemin de rendu le plus chaud. Correctif direct : une seule implémentation exportée + profondeurs précalculées avant le tri.
- **F5 (quick) — émission d'une requête « known-bad-by-construction » vers son propre descendant à la pose** — verdict `false`. Infirmé : la pose émet EXACTEMENT UN PATCH d'imbrication vers une cible unique PRÉEXISTANTE choisie par planFrameNestTarget (id posé exclu), puis patche tous les membres vers CETTE cible fixe ; aucun chemin ne re-cible un élément déjà sous son propre sous-arbre — la requête décrite n'est jamais émise, le garde serveur reste la garantie dure.
- **F6 (quick) — `barCreateFrame` ne propage pas Ctrl** — verdict `false`. Infirmé : REQ-16 (gelé) définit Ctrl comme « maintenu pendant le DÉPÔT d'un cadre sur un autre » — geste canvas armé/tracé/depuis élément, tous câblés ; l'appui sur un bouton de barre n'est couvert par aucune ligne gelée, et la story 3 avait délibérément routé barCreateFrame par le même pipeline d'attachement (précédent triage F2). Aucun exigeant non satisfi au point cité.
- **F7 (quick) — marche anti-cycle silencieuse sur payload corrompu** (`refusesFrameTarget`) — verdict `false`. Infirmé : la coupure de chaîne sur ligne absente/corrompue signifie qu'AUCUN chemin parent existe dans l'état stocké de la db — un cycle ne se formerait que si la ligne était réparée hors bande, or aucune migration/passe ne touchera jamais le payload des lignes corrompues. La « garantie dure » tient sur l'état réel de la db ; rejeter sur chaîne indécidable changerait le comportement de cas hoyennement valides aujourd'hui.
- **F8 (quick) — couverture tests : marche corruption / cycle cross-chain POST** — verdict `false`. Le rapporteur lui-même note « observation about coverage breadth rather than a missing mandated test » ; toutes les lignes ERROR_CASE gelées ont un test exécuté et passing. Aucun défaut de code nommé — rejeté conformément à la règle sur les findings sans déviation code.

## Design Notes

- **Cible d'imbrication = couverture ENTIÈRE** (calque planFrameAttach, intervalles fermés) : prédiction simple et testable « déposé DANS l'autre » ; un chevauchement partiel superpose sans imbriquer. Cadre cible verrouillé → ignoré silencieusement (le dépôt n'est pas un déplacement dudit cadre).
- **Niveau choisi** : si plusieurs cadres contiennent entièrement la boîte, le plus profond gagne (le déposé entre dans l'imbriqué le plus spécifique — effet Miro attendu) ; à profondeur égale, premier trouvé.
- **Anti-cycle serveur obligatoire** : un PATCH de frame peut viser n'importe quel parent — seul `refusesFrameTarget` (déjà sur POST+PATCH) garantit l'acyclicité en remontant la chaîne parents ; le client exclut lui-même les ids du geste pour ne jamais tenter le coup.
- **Détachement au relâcher (décision B)** : porte uniquement sur le parent GÉOMÉTRIQUE de l'origine du geste, évalué sur sa boîte finale arrondie — pas un scan global ; `rectFullyContains(parent, box)` faux ⇒ PATCH frameId null. Le détachement d'un enfant n'affecte PAS ses propres descendants (ils suivent la transivité, pointeurs intacts). Un cadre déjà hors-parent ne se « re-detache » pas : pas de parent = aucun PATCH.
- **Portage = fermeture transitive**, pas recursion par niveau : un BFS depuis les frames sélectionnés suffit — membres et descendants partagent le même delta, donc `drag.*`, réservation et rollback couvrent la hiérarchie sans nouveau chemin. Un visited set protège des pointeurs fantômes et de toute corruption résiduelle.
- **Ctrl** ne modifie que CE geste : pas de planFrameNestTarget (pas de PATCH frameId au relâcher ni à la pose) et les frames sont exclues des membres attachés lors d'une pose — superposition pure, rien d'annulé par antériorité.
- **Titre caché via CSS pur** (`.is-nested:not(:hover):not(.selected)` sur le header), pas de state React : survol et sélection sont déjà des classes/états DOM ; l'édition reste accessible une fois la frame sélectionnée (header visible).

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites server + web vertes dont imbrication/portage transatif, anti-cycle serveur, non-régression stories 1–4
- `cd app && npm run typecheck` -- expected: clean (câblage React hors couverture tests)
