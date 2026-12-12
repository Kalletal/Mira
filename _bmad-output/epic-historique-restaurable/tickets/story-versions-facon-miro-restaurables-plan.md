---
title: 'Le filet de sécurité : versions façon Miro restaurables (E04 S2)'
type: feature
ticket: '2'
created: '2026-12-12'
status: built
baseline_revision: '2e462ad'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [app/server/db.ts, app/server/elements-routes.ts, app/server/app.ts, app/server/realtime.ts, app/web/src/views/HomeView.tsx, app/web/src/api.ts]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05 ; INV-2 ; OKR-1

**Problem:** Une manipulation maladroite efface des éléments sans aucun moyen de rattrapage : le PRD (UJ-C) fait de l'historique restaurable le filet qui autorise « tout le monde peut supprimer ». Aucune capture n'existe côté serveur aujourd'hui.

**Approach:** Version façon Miro documentée — snapshot JSON complet du board pris automatiquement (tick horaire s'il y a des changements non couverts + déconnexion du dernier membre), conservé 90 jours, restauration = NOUVEAU board daté reprenant l'état capturé sans jamais toucher l'original. Consultation et restauration réservées au PROPRIÉTAIRE du board (décision demandeur 2026-12-12) ; pour les autres membres, le filet personnel reste l'undo/redo S1.

## Boundaries & Constraints

**Always:**
- INV-2 — la restauration ne contourne jamais un verrou ni son poseur : `lock_level` + `locked_by` des éléments sont repris tels quels dans le board restauré ; un verrou protégé posé APRÈS la version reste respecté sur l'original.
- La capture fin-de-session réutilise les événements de connexion/déconnexion du hub existant (`realtime.ts`) — jamais un nouveau canal temps réel.

**Never:**
- Accès : GET versions et POST restauration refusés (403 nommé) à tout membre ≠ `boards.user_id` — décision demandeur 2026-12-12 ; la capture automatique reste inchangée pour tous les boards.
- Ne pas modifier le format des éléments canvas existants (le snapshot sérialise la ligne `elements` telle quelle).
- Ne pas toucher aux contrats temps réel E03 ni à l'undo/redo personnel S1 (`app/web/src/history.ts`, pile CanvasBoard).
- Aucune suppression automatique d'éléments live — seules des lignes d'historique > 90 jours sont purgées.
- Non-goal PRD : journal d'activité par objet, restauration d'un seul élément ; import Smartsheet/Teams (E05), vote/timer (E06).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Tick horaire, board modifié depuis la dernière version (now injecté) | Nouvelle ligne versions : snapshot JSON = état courant des éléments + métadonnées, trigger « horaire » | Pas d'erreur attendue ; capture échouée = log, le serveur survit |
| REQ-02 | HAPPY_PATH | Dernier WS déconnecté d'un board modifié sans capture couvrante (test serveur realtime) | Version créée AVANT libération de la room, trigger « session-end » | Capture vide/échouée ne bloque jamais la fermeture de socket |
| Pas de doublon | NEGATIVE | Tick horaire ou fin de session sans changement depuis la dernière version (boards.updated_at ≤ dernier captured_at) | Aucune nouvelle ligne d'historique | — |
| REQ-03 | HAPPY_PATH | GET /api/boards/:id/versions, versions à 91 j et 89 j en base | Liste des versions ≤ 90 jours avec date et heure ; board inconnu → 404 nommé « Board introuvable. » | Non authentifié → 401 existant |
| REQ-04 + OKR-1 | HAPPY_PATH | POST restauration d'une version valide | Nouveau board daté créé (nom porté par la version source + date), éléments recopiés avec ids REMAPPÉS — payload.frameId réécrit vers les nouveaux ids ; original inchangé (même nb de lignes, mêmes contenu/updated_at) | Version/board introuvable → 404 nommé ; aucune copie partielle |
| INV-2 | EDGE_CASE | Verrou protected posé sur l'original après la capture, puis restauration | Board restauré reprend le verrou ET son poseur tels que capturés (locked_by intacts) ; verrous de l'ORIGINAL jamais touchés par la restauration | — |
| REQ-03/REQ-04 | ACCESS_REFUSED | GET versions ou POST restauration par un membre ≠ `boards.user_id` | 403 nommé (« Historique réservé au propriétaire du board. ») ; aucune donnée d'historique divulguée | GET /api/boards/:id porte le drapeau canViewHistory — CanvasBoard omet l'entrée Historique pour les non-propriétaires |
| REQ-05 | HAPPY_PATH | Version > 90 jours + purge (now injecté) | Ligne supprimée de l'historique sans action manuelle ; versions récentes intactes | Échec du DELETE de purge : log, service continue |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- SCHEMA unique + `migrate()` additif ; le commentaire E04 annonce déjà « versions(id, board_id, snapshot, created_at) sans migration cassante » — nouvelle table = CREATE TABLE IF NOT EXISTS dans SCHEMA, pas de ALTER. `BoardRow.updated_at` (touché par S8 sur toute mutation) = marqueur natif « changements non couverts ».
- `app/server/elements-routes.ts` -- `touchBoard()` appelle POST/PATCH/DELETE ; `elementDto`, `refusesProtected`, `lockedByPseudo` : sémantique verrous à REPRIRE pour la restauration (jamais recopiée en logique refus — la copie ne refuse rien, elle transporte).
- `app/server/app.ts` -- `createApp(options)` : montage des routes (registerElementRoutes/registerCommentRoutes), `requireAuth`, création du hub realtime. Les nouvelles routes + scheduler s'montent ici ; option `CreateAppOptions` = couture d'injection test.
- `app/server/realtime.ts` -- `leave()` retire la connexion et re-flush la présence : quand la room devient vide c'est le point de crochet fin-de-session (REQ-02). opts déjà injectables (`resolveSession`) ; `closeAll()` = démontage harnais à préserver.
- `app/server/index.ts` -- entrée prod (createApp + http.Server) ; le timer horaire appartient au module app/versions, PAS ce fichier.
- `app/web/src/api.ts` -- client API typé (`request`, ApiError) : ajouter listVersions / restoreVersion à côté des fonctions boards.
- `app/web/src/views/CanvasBoard.tsx` -- bouton « Historique bientôt » DÉSACTIVÉ (~ligne 3082 ; commentaire ~3025 « Historique reste grisée jusqu'à E04 ») = l'entrée UI prévue pour cette story ; motifs menu/scrim + panneau à copier (cf. `ThumbnailPicker.tsx` comme composant séparé). Convention : jamais de code d'épopée dans les `title`.
- `app/server/tests/helpers.ts` -- `startTestServer` + `Client` avec `wsBaseURL`/`cookieHeader` ; AUCUNE horloge injectable n'existe : la logique temporelle doit recevoir `now` en paramètre (modules purs), pas dépendre de Date.now interne.
- Tests serveur dans `app/server/tests/*.test.ts` (node --test) ; e2e Playwright dans `app/web/tests-e2e/` (cf. `undo-redo.spec.ts`).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter à SCHEMA la table `versions(id TEXT PK, board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE, captured_at TEXT NOT NULL, trigger TEXT NOT NULL CHECK (trigger IN ('horaire','session-end')), payload TEXT NOT NULL)` + index `(board_id, captured_at DESC)` ; commentaire E04. -- rationnel : snapshot complet façon note PO du ticket.
- [x] `app/server/versions.ts` -- NOUVEAU module pur : `snapshotBoard(db, boardId)` (SELECT elements ORDER BY rowid → JSON {elements:[{type,x,y,w,h,payload,lock_level,locked_by}]}), `captureVersionIfChanged(db, boardId, trigger, now)` (garde doublon via COALESCE(updated_at) vs dernier captured_at), `listVersions`, `purgeExpiredVersions(db, now)`, `restoreVersion(db, versionId, user)` (board daté + copie avec remapping id et payload.frameId), `startVersionScheduler({db, intervalMs?, purgeDateGuard?})` timer unique .unref() retournant stop(). -- rationnel : testable sans HTTP horloge injectée.
- [x] `app/server/versions-routes.ts` -- `registerVersionsRoutes(app, {db})` : GET `/api/boards/:boardId/versions` (≤ 90 j) et POST `/api/boards/:versionId/restore` → boardDTO du nouveau board ; garde PROPRIÉTAIRE (`boards.user_id`) sur les deux — refus nommé 403 pour les autres membres, y compris via l'id de version directement ; 401 via requireAuth, 404 nommés existants. -- rationnel : montage comme elements-routes/comments-routes.
- [x] `app/server/app.ts` -- monter les routes + démarrer le scheduler dans createApp (désactivable par option test) ; passer `onBoardEmpty(boardId)` à createRealtime → captureVersionIfChanged 'session-end' ; exposer `canViewHistory: row.user_id === user.id` dans GET /api/boards/:id, même sort que canCustomizeThumbnail. -- rationnel : point de montage unique déjà en place.
- [x] `app/server/realtime.ts` -- opt OPTIONAL `onBoardEmpty?(boardId: string)` appelée dans `leave()` quand la room est vide après nettoyage ; comportement existant strictement inchangé (aucun appel si non fourni). -- rationnel : hook fin-de-session sans nouveau canal.
- [x] `app/web/src/api.ts` + NOUVEAU `app/web/src/components/VersionsModal.tsx` -- types VersionDto, listVersions(boardId), restoreVersion(versionId) ; modal liste datée (façon panneau existant) avec action « Restaurer dans un nouveau board » + retour navigable vers le board créé. -- rationnel : consultation/restauration REQ-03/REQ-04 côté app.
- [x] `app/web/src/views/CanvasBoard.tsx` -- activer le bouton Historique (retirer disabled + « bientôt », title utilisateur), ouvrir VersionsModal — OMIT l'entrée quand canViewHistory est faux (board ouvert par URL hors de ses récents) ; refresh des récents après restauration. -- rationnel : entrée UI prévue E04, epic propriétaire de l'activation.
- [x] `app/server/tests/versions.test.ts` -- couvrir TOUTES les lignes de la matrice (now injecté pour REQ-01/REQ-05 ; REQ-02 via deux sockets WS du helper) + NOUVEAU `app/web/tests-e2e/versions-restauration.spec.ts` rejouant UJ-C. -- rationnel : Verify de la story.

**Acceptance Criteria:**
- OKR-1: WHEN un membre restaure une version après suppression maladroite, THEN il retrouve l'état d'avant dans un board daté sans jamais contournement de verrou protégé (UJ-C).
- WHEN le serveur démarre, THEN la purge > 90 jours tourne toute seule sans job dédié ni action manuelle.

## Implementation Notes

- Implémentation déléguée au sous-agent Qwen4 (session bionic, règle 2026-12-11) ; revue quick par une seconde session sans contexte ; triage et vérification par l'orchestrateur.
- Quirk tsx/SQLite « unrecognized token » sur littéral JSON incrusté dans le SQL de test : contourné par liaisons liées `?` (contrat existant de toute la base) — cause racine inconnue, tests stables ×3.
- Scheduler horaire actif aussi dans les serveurs de test existants (timer unref ~1 h jamais déclenché, bénin ; finding triage n°7 rejeté).
- Patches revue : garde doublon `>=` → `>` (course à la seconde) + stabilisation onError par ref dans VersionsModal (boucle GET+toast en échec).

## Plan Change Log

## Review Triage Log

Revue quick (lentille Quick, sous-agent Qwen4 sans contexte, diff /tmp/story-s2-versions-diff-24308.diff depuis 2e462ad) — 7 findings triés :

1. **Course à la seconde dans `captureVersionIfChanged`** (`>=` sur des stamps SQLite à la seconde : un changement committé dans la même seconde qu'une capture peut rester hors snapshot ET être déclaré « couvert » par la garde). Vérifié VRAI (garde lexicographique égalité → skip) ; préjudice réel mais étroit et auto-réparant (tout changement ultérieur rouvre la capture). Verdict : `low`. Rejeté en patch ? NON — le correctif est une correction directe (`>=` → `>`) sans surface ajoutée, donc conservé → ROUTE **patch**.
2. **`frenchDateOf` UTC vs affichage local dans VersionsModal** (nom du board restauré désaligné d'un jour pour les captures de fin de soirée UTC). Vérifié VRAI mais purement cosmétique, aucune donnée impactée ; trancher le fuseau serveur n'est pas dans l'intention gelée. Verdict : `low` — REJETÉ (rencontre quotidienne improbable : fenêtre 23h–00h UTC + affichage du nom seulement ; correctif = convenance fuseau non démontrée, plus qu'une correction directe).
3. **Dépendance instable `onError` dans VersionsModal** (deps `[boardId, onError]`, callback inline côté CanvasBoard). Vérifié VRAI et AGGRAVÉ : `showToast` pose un NOUVEL objet d'état → re-render parent → nouvelle identité de prop → effet relancé ; si listVersions échoue avec le modal ouvert, boucle auto-entretenue GET+toast (un requête par RTT). Verdict : `high` → ROUTE **patch**.
4. **Restauration indifférente à la rétention** (version > 90 j non purgée restaurable via POST direct alors que le GET la masque). Le fait est vrai mais l'intention gelée n'interdit pas de restaurer une version éphémère pas encore purgée ; REQ-05 purge quotidiennement, il faut être propriétaire + détenir l'UUID brut jamais exposé par l'UI. Verdict : `false` — rejeté (aucun préjudice nommé contre l'intention).
5. **DTO board recopié à la main dans versions-routes** au lieu du boardDto d'app.ts. Vérifié : les consommateurs ne lisent que id+name (navigation hash CanvasBoard, assertions e2e) ; l'état complet du board est toujours rechargé par GET /boards/:id au montage — aucune divergence visible aujourd'hui. Verdict : `false` — rejeté (propreté sans préjudice nommé).
6. **Double déclenchement du hook close+error** sur la même socket. Vérifié : le doublon de leave() est préexistant ; un second onBoardEmpty retombe sur la garde de doublon (no-op) ou, s'il s'estGlissé un vrai changement entre-temps, capture à juste titre par conception — jamais de ligne dupliquée ni de socket bloquée. Verdict : `false` — rejeté.
7. **stop() du scheduler jeté / timer horaire des serveurs de test existants**. Vérifié : timers unref d'une heure par instance d'app dans des processus de test brefs ; la prod mono-processus n'a pas à stopper (lettre du plan). Verdict : `low` — REJETÉ (aucune rencontre quotidienne ; correctif = exposer/câbler une poignée via options + helpers, plus qu'une correction directe).

Groupement : 2 entrées survivantes, causes racines distinctes → F1 (patch, 1 opérateur) et F3 (patch, stabilisation d'identité de callback). Aucune entrée intent_gap/bad_plan/defer.

## Design Notes

- **Marqueur « changements non couverts »** : `boards.updated_at` existe déjà et est bumpé par `touchBoard()` sur CHAQUE mutation (S8) — pas de colonne neuve. Doublon = `updated_at IS NULL OR dernier captured_at >= updated_at`. Fin-de-session passe par la même garde : la capture horaire couvre déjà un board non modifié.
- **Restauration à la Miro** : board séparé daté, nom `<nom source> — version restaurée du <jj/mm/aaaa>` ; les éléments gardent leur POSITION monde mais reçoivent des ids neufs (UUID) avec table de remapping ancien→nouveau pour `payload.frameId` — sans ça l'imbrication epic-cadre casserait dans le board copié. `lock_level` + `locked_by` recopiés VERBATIM (INV-2 : c'est la donnée capturée, pas un nouveau verrou posé par le restorateur).
- **Purge** : la note PO du ticket dit « opportuniste à la première écriture du jour » ; retenu : `purgeExpiredVersions` appelée par chaque tick horaire avec garde date-calendrier dans le module (au plus un scan destructif par jour) — aucun job dédié, déterministe et testable avec now injecté.
- **Timer horaire** : un SEUL setInterval (~1 h, .unref()) dans createApp scannant les boards dont updated_at > dernier captured_at ; option `versionScheduler: false` en CreateAppOptions pour le harnais de test existant (les tests déclenchent capture/tick explicitement). En prod le tick vérifie lui-même la garde de doublon, donc un intervalle plus court serait sans risque — gardé 1 h par parité Miro.
- **Propriété** : « propriétaire » = `boards.user_id` (le poseur du board — les boards restent ouverts en lecture/édition, PRD). La garde vit côté routes serveur ; le drapeau `canViewHistory` n'est qu'un confort UI par-dessus. Décision demandeur 2026-12-12 : « ce genre d'historique devrait être limité au propriétaire du board uniquement » — l'undo/redo S1 demeure le rattrapage personnel des autres membres.
- **UI** : composant modal séparé (`VersionsModal.tsx`) comme `ThumbnailPicker` — CanvasBoard fait déjà 3800 lignes ; la liste affiche « <date> à <heure> » tri décroissant et un bouton Restaurer par ligne, avec confirmation avant création du board.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests existants + versions.test.ts verts (matrice complète), pas de régression S1/E03
- `cd app && npm run typecheck` -- expected: tsc clean
- `cd app && npx playwright test tests-e2e/versions-restauration.spec.ts` -- expected: UJ-C vert sur serveur dev

**Manual checks (if no CLI):**
- Scénario Verify de la story : poser des éléments, forcer une capture (tick court en dev), supprimer, ouvrir Historique → liste datée, restaurer → nouveau board daté dans les récents avec l'état d'avant ; original inchangé ; verrou protégé posé après la version reste respecté et son poseur affiché.
