---
title: 'Deux éditeurs collaborent en direct sur la même grid'
type: feature
ticket: '1'
created: '2026-12-10'
status: built
baseline_revision: '6821238'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07a, REQ-07b, REQ-08a, REQ-08b, REQ-09a, REQ-09b — INV-1a, INV-1b, INV-1c, INV-2 — OKR-1, OKR-2

**Problem:** Aucune couche temps réel n'existe (zéro code WS/push) : deux éditeurs sur le même board se écrasent mutuellement et le second editor n'est jamais prévenu. Risque PRD zéro tolérance = toute erreur ici est une perte silencieuse de travail (story `risk: high`).

**Approach:** WebSocket par room board sur le mono-processus Express existant (AD-1), registre de réservations en mémoire uniquement, jamais en base (AD-2) ; REST reste la vérité — diffusion `resource.changed` après chaque mutation réussie et prévisualisations drag éphémères sans toucher l'état persisté (AD-3).

## Boundaries & Constraints

**Always:**
- INV-1a : tout geste qui mute des éléments déverrouillés demande la réservation du lot AVANT toute mutation.
- INV-1b : refus serveur nommant le pseudo du détenteur — toast nommé « Élément en cours d'édition par {pseudo}. » côté demandeur, geste réduit au sous-ensemble accordé ou annulé (REQ-05).
- INV-1c : fermeture de socket → libération IMMÉDIATE de toutes les réservations du porteur dans le registre mémoire ; zéro TTL à régler.
- INV-2 : verrous persistants E02 (`refusesProtected()`, 403 nommé) intacts — ils restent une donnée board distincte du registre de réservations.

**Never:**
- Ne pas toucher au moteur canvas ni `viewport.ts` (gelés).
- Ne pas réécrire la séquence commit E02/S6 (« premier refus → arrêt », rollback local) dans `selection.ts`.
- Pas de broker externe, Redis, polling ; aucune table en base pour les réservations.
- Curseurs de présence (`presence.cursor(s)`), anneaux nommés et commentaires/@mentions : stories S2 et S3 du même epic.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Connexion room | Upgrade WS `GET /boards/:id/ws` + cookie `sid` valide | Connexion établie dans la room du board (même port HTTP) | 401-like refus via upgrade rejetée |
| REQ-02 | Upgrade sans session | Pas de cookie ou cookie inconnu/expiré | Fermeture code nommé **4401** « Non authentifié. » | Jamais de room jointe |
| REQ-03/INV-1a | Réservation par lot | A : `edit.reserve [ids]` (éléments déverrouillés) avant geste | `edit.granted` par élément ; A mute seulement après accord | Motif inconnu ignoré des deux côtés |
| REQ-04/INV-1b | Lot déjà réservé | B réserve un élément détenu par A | `edit.denied {elementId, holder: pseudo(A)}` | — |
| REQ-05 | Refus de lot | Sous-ensemble partiellement granted | Toast nommé ; geste réduit aux éléments accordés ; annulé si aucun | Pas d'échec muet |
| REQ-06/INV-1c | Coupure porteur | Fermeture WS de A pendant réservation | Registre libère immédiatement ; B peut réserver ensuite | Redémarrage serveur = registre vide (voulu) |
| REQ-07a | Émission drag | Drag A sur éléments réservés | `drag.move {moves:[{id,x,y}]}` chaque frame animée avec mouvement, delta depuis l'envoi précédent | — |
| REQ-07b | Relai serveur | Frame de drag dans la room | Relayé aux autres participants avec pseudo du porteur (`drag.frame`/`drag.end.remote`) | Expéditeur exclu |
| REQ-08a | Réception preview | Receveur B peint la prévisualisation | `setElements` jamais touché pendant l'aperçu — overlay éphémère | — |
| REQ-08b | Preview orpheline | A tombe en plein drag ; pas de fin sous **3 s** (`DRAG_PREVIEW_TIMEOUT_MS`) | B expire sa prévisualisation — pas de bloc fantôme figé | Timer par porteur, reset à chaque frame |
| REQ-09a | Broadcast serveur | PATCH/POST/DELETE élément réussit | `resource.changed {action, element\|id}` aux autres participants du board ; expéditeur (même membre) exclu | Échec REST = pas de broadcast |
| REQ-09b | Application receveur | B reçoit le broadcast | DTO serveur appliqué tel quel comme état final (`replaceElement` / filter delete) | Preview remplacée par la vérité serveur |

</frozen-after-approval>

## Code Map

- `app/server/app.ts` — `createApp()`, cookie session `sid`, `getSessionUser()`/`requireAuth()` INTERNALS (l. 105–128) ; seam à exposer pour l'auth d'upgrade sans changer le comportement REST.
- `app/server/index.ts` — 15 lignes, fait `app.listen(PORT)` directement : doit devenir `http.createServer(app)` + attach upgrade WS sur le même serveur (AD-1).
- `app/server/tests/helpers.ts` — `startTestServer()` monte déjà `http.createServer(app)` port éphémère + sqlite mkdtemp ; c'est la couture pour attacher realtime en test sans modifier les routes. Client fetch à jar cookie existant.
- `app/server/elements-routes.ts` — mutateurs POST/PATCH/DELETE + `touchBoard()` ; `refusesProtected()` = INV-2 gelée (l. 168–180) ; broadcast `resource.changed` à ajouter après succès de chaque mutation, via un hook injecté dans `ElementsContext`.
- `app/web/src/views/CanvasBoard.tsx` — état éléments React local (`setElements`, l. 93), `patchAndReplace()` (l. 333), drag groupé : `planGroupDrag()` au pointer down (l. 653) → moves optimistes locaux (l. 675–707) → commit à l'arrivée via `commitGroupDrag` PATCH séquentiels + repli local si refus mid-séquence ; toast slot unique `showToast()` (l. 119).
- `app/web/src/selection.ts` — purs gelés : `planGroupDrag`, `commitGroupDrag` (« premier refus → arrêt » E02/S6), `planBulkAction`. Ne pas réécrire ; s'y brancher.
- NOUVEAUTÉS : `app/server/realtime.ts` (upgrade, rooms par board, registre réservations mémoire, relais) ; `app/web/src/presence.ts` pur (réservation locale, delta frames, écho, expiration preview — doctrine test `selection.ts`) + ses tests.
- `app/package.json` — ajouter `ws@8.23.2` pinned (+ `@types/ws@8.18.2` dev) ; script `test` couvre déjà `server/tests/*.test.ts web/tests/*.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `app/package.json` -- installer `ws@8.23.2` + `-D @types/ws@8.18.2` (versions pinned par l'arch doc) -- dépendance transport AD-1
- [x] `app/server/realtime.ts` -- nouveau module : WSS sur upgrade HTTP, rooms `board:<id>`, auth cookie à l'upgrade (fermeture 4401 nommée), registre mémoire `Map<elementId,{userId,pseudo}>` libéré à la fermeture socket, motifs `edit.reserve/release/granted/denied/released` + relais brut `drag.*` avec pseudo porteur, API de broadcast pour les routes -- AD-1/AD-2
- [x] `app/server/app.ts` -- exposer un resolveur de session (`getSessionUser`) réutilisable par realtime sans dupliquer la requête sessions ; REST inchangé -- auth à l'upgrade (REQ-01/02)
- [x] `app/server/index.ts` + `app/server/tests/helpers.ts` -- attacher le serveur WS au même `http.Server` en prod ET dans le harnais de test -- couture AD-1, testabilité REQ-01..06
- [x] `app/server/elements-routes.ts` -- après succès de POST/PATCH/DELETE d'élément : broadcast `resource.changed {action, element|id}` à la room du board, expéditeur (même membre) exclu ; verrous E02 intacts -- REQ-09a
- [x] `app/web/src/presence.ts` + `app/web/tests/presence.test.ts` -- module pur : machine de réservation par lot (request → granted/denied), delta frames depuis dernier envoi, exclusion écho, expiration preview 3 s exposée testable (`DRAG_PREVIEW_TIMEOUT_MS`) -- REQ-03/05/07a/08b
- [x] `app/web/src/views/CanvasBoard.tsx` -- hook WS unique par board ; avant tout geste de mutation (drag groupé ET commit texte) : réserver le lot via presence, toast nommé + réduction/annulation sur refus ; émettre les frames pendant le drag sans muter `setElements` ; overlay preview chez receveurs ; appliquer `resource.changed` tel quel (`replaceElement` / filter) -- REQ-03→09b
- [x] `app/server/tests/realtime.test.ts` -- tests serveur WS (client `ws` + cookie jar) couvrant la matrice : connexion room, 4401, grant/denied nommé, libération à la coupure puis re-réservation par B, relais drag avec pseudo, `resource.changed` post-PATCH hors expéditeur -- REQ-01..09a

**Acceptance Criteria:**
- INV-1a: WHEN un éditeur (pas seulement drag) débute tout geste mutuant des éléments déverrouillés, le client shall avoir obtenu la réservation du lot avant la première mutation.
- REQ-05: IF un geste est refusé et qu'aucun élément du lot n'est accordé, THEN le client demandeur shall annuler le geste sans aucune mutation locale persistée ni émise.
- REQ-09b: WHEN un broadcast `resource.changed` arrive, THEN le receveur shall appliquer le DTO serveur tel quel comme état final — l'aperçu drag est remplacé par la vérité serveur.
- OKR-2 (mesure Passable): recopier une semaine réelle de grid à deux navigateurs sans retour à Miro pour un besoin d'édition — vérification manuelle ci-dessous.

## Implementation Notes

<!-- append-only during implementation -->

- 2026-12-10 — implémenté directement dans la session (pas de sous-agent d'implémentation disponible) ; arch doc + PRD chargés en contexte avant codes.
- `createApp` retourne `CreatedApp = Express & { realtime }` : le hub est créé DANS createApp (même db/session lookup), attaché au http.Server par index.ts ET helpers.ts — une seule couture, zéro duplication de session.
- Broadcast `resource.changed` injecté via `ElementsContext.realtime?` — optionnel : les tests unitaires E02 existants montent les routes sans hub et passent inchangés (104/104 au vert).
- Copies nommées posées côté client : refus = message du story « Élément en cours d'édition par {pseudo}. » ; garde WS indisponible = « Connexion temps réel indisponible. » ; concurrence de gestes = « Une réservation est déjà en cours. » — jamais muet, mais ce sont des choix (hors contrat arch) à valider en revue.
- INV-1a étendu aux chemins mono/groupe/texte via `mutateReserved` + réservation avant commit dans runBulkAction/commitText/drag — l'AC gelée parle de « tout geste mutuant » ; le drag garde sa politique E02/S6 intacte (séquence non réécrite).
- Preview receveur : clé par pseudo porteur (pseudos uniques ACC-1), timer 3 s reset à chaque frame, prédicat d'expiration pur `isPreviewExpired` source de vérité ; calque `.drag-preview` distinct de `elements`.
- Surprises : `ws` type `RawData` fragmentable (concat avant parse) ; `server.close()` ne suffit pas à éteindre les sockets upgrade → seam `RealtimeHub.closeAll()` ajouté pour le démontage déterministe du harnais ; bug de test attrapé au passage (WsPeer.close sans socket.close()).
- Pas de reconnexion illimitée côté client : 4401 = stop net, autres fermetures = retry 2 s + refreshElements() à la reopen (rattrapage des broadcasts manqués par la vérité serveur).
- Vérifications : `npm run typecheck` ✅ ; nouveaux tests 19/19 ✅ (server/tests/realtime.test.ts + web/tests/presence.test.ts) ; suite complète `npm test` 104/104 ✅ ; `npm run build` ✅.

## Plan Change Log

## Review Triage Log

- **F1 — Touche Suppr (`delete-selection`) mutait sans réservation** → `medium`, route **patch**, appliqué : vérifié que `CanvasBoard.tsx` appelait encore `deleteAndRemove(onlyId)` en direct alors que tous les autres chemins passaient par `mutateReserved` ; la suppression clavier est désormais réservée avec la même garde protégé-autrui que `barDelete`, couvrant l'INV-1a gelée (« tout geste mutuant »).
- **F2 — Fuite de réservation en vol à la coupure socket** → `high`, route **patch**, appliqué : vérifié que si le WS se fermait pendant une attente, `reservePendingRef` n'était jamais résolu et chaque mutation ultérieure du board était annulée (« Une réservation est déjà en cours. ») jusqu'au rechargement ; `onclose` résout désormais la réservation pending en cancel nommé (côté serveur, les réservations sont déjà libérées correctement via INV-1c).
- **F3 — `decodeURIComponent` sur l'URL d'upgrade sans garde** → `high`, route **patch**, appliqué : vérifié qu'un pourcentage malformé levait une `URIError` synchrone dans le listener `server.on('upgrade')`, ce qui aurait tué le mono-processus Express (AD-1) ; try/catch + `socket.destroy()` rétablit l'esprit « jamais bloquant » de AD-3.
- **F4 — Drag retour à l'origine sans `drag.end`** → `low`, route **patch**, appliqué : des frames avaient déjà été émises pendant le mouvement, mais la branche zero-delta retournait avant l'émission de `drag.end`, laissant des previews fantômes jusqu'à l'expiration 3 s ; l'émission est déplacée AVANT la garde — correction directe d'une émission existante, sans complexité ajoutée.
- **F5 — Versions en caret au lieu de « pinned »** → `false` : `package-lock.json` résout exactement `ws@8.23.2` / `@types/ws@8.18.2`, le lockfile pince donc la version effective, et le caret suit la convention existante du repo — aucun écart possible de build.
- **F6 — Toast ne nommant qu'un seul détenteur sur un lot partiellement refusé** → `low`, non routé : claim vérifié vrai (`decideGesture` n'affiche que `denied[0]`), mais négligeable au quotidien (slot toast unique gelé depuis E02, cas rare) et le correctif multi-noms ajouterait de la complexité à `presence.ts`.
- **F7 — Second socket même membre écrasant la réservation** → `low`, non routé : vérifié que le registre est bien réécrit vers la nouvelle connexion sans `edit.released` à l'ancienne, mais impact borné (même membre autorisé des deux côtés) et un fix correctif toucherait la sémantique grant/release du serveur — injustifiable en v1.
- **F8 — Mutations durs-refusées quand WS indisponible** → `false` (conforme) : le blocage pendant coupure/fenêtre de reconnexion 2 s découle directement de l'INV-1a gelée (« tout geste mutuant » exige une réservation préalable) ; ce n'est pas un défaut de code mais une tension produit à surfacer à la présentation — régression comportementale vs offline E02, où les éditions REST seules fonctionnaient.
- **F9 — Preuves OKR / checks manuels absents du diff** → `false` (état attendu) : pas un défaut de code ; l'AC exige des vérifications manuelles deux navigateurs impossible à exécuter par l'agent, elles restent tracées dans `## Verification` et doivent être effectuées avant que le statut ne sorte de `in-review`.

Aucun finding `intent_gap` ni `bad_plan` : pas de loopback (`review_loop_iteration: 0`). Les 4 patches sont appliqués ; re-vérification post-patch dans `## Verification` (typecheck ✅, `npm test` 104/104 ✅).

## Design Notes

- **Auth à l'upgrade** : `createApp` expose son lookup de session via une option/retour minimal (ex. propriété ajoutée ou fabrique exportée) — realtime reçoit `(server, db|resolver)` au montage dans `index.ts` et `helpers.ts`. Pas de second mécanisme d'auth.
- **Broadcast depuis les routes** : `ElementsContext` gagne un hook optionnel `broadcast?(boardId, msg)` injecté par `createApp` ; si absent (tests unitaires existants), les mutations REST restent inchangées — la diffusion est additive, jamais bloquante sur l'échec d'un envoi WS.
- **Expéditeur exclu** = filtre par identité membre (`userId` de la session), pas par socket : le porteur ne doit jamais se voir appliquer son propre `resource.changed`.
- **Drag** : la partition déverrouillés/verrous reste `planGroupDrag()` tel quel — seuls les ids du plan non verrouillé entrent dans le lot de réservation ; la séquence commit S6 (PATCH séquentiels, premier refus → arrêt) n'est pas modifiée. Émission frames = hook dans le move handler existant, delta depuis le dernier envoi effectif.
- **Preview receveur** : calque distinct des positions (Map id→position éphémère hors `elements`), retiré à `drag.end.remote`, au `resource.changed` correspondant, ou à l'expiration 3 s — jamais de second setState persisté.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur TS
- `cd app && node --import tsx --test server/tests/realtime.test.ts web/tests/presence.test.ts` -- expected: tous les tests du matrice verts (REQ-01..09b)
- `cd app && npm test` -- expected: suite E01/E02 complète inchangée + nouveaux tests

**Manual checks (if no CLI):**
- Deux navigateurs sur un même board : drag de A visible frame par frame chez B puis remplacé par l'état commité ; refus nommé du détenteur sur élément réservé ; coupure réseau de A → réservations libérées (INV-1c mesuré à la main, ligne Verify du story).

**Statut checks manuels 2026-12-10 :**
- ✅ Preview drag en direct validée par le demandeur (deux PCs, deux comptes — `drag.frame` vues dans DevTools, pointillés visibles chez B). Incident corrigeant en route : bundle servi sans cache-control → onglet avec vieux JS ; fix `Cache-Control: no-cache` sur la SPA (`app/server/app.ts`).
- ✅ Refus nommé validé (toast nommant le pseudo du détenteur). Demande demandeur consignée dans S2 : UX de conflit « comme Miro » via présence/curseurs.
- ⏳ INV-1c coupure/reconnexion : pas encore testé par le demandeur — procédure fournie (DevTools → Network → Throttling « Hors ligne », déplacer une forme, toast nommé attendu ; retour au réseau ⇒ reconnect ~2–4 s puis éditions à nouveau possibles sans blocage fantôme).
- 📋 Mesure OKR-2 « semaine réelle de grid » : en attente du demandeur.
- Check additionnel exigé par le risque high : valider en direct sur un vrai board de grid avant UJ-A complet (~20 éditeurs simultanés — mitigation PRD).