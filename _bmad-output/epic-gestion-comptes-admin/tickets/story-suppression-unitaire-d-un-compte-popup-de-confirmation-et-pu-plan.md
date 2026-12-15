---
title: 'Suppression unitaire d''un compte, popup de confirmation et purge transactionnelle'
type: feature
ticket: 2
created: '2026-12-15'
status: built # draft | ready-for-dev | in-progress | in-review | built | done | blocked | dropped
baseline_revision: fc6d103 # the commit the work starts from, set before any code change
route: full # oneshot | full — set by step-02
route_source: auto # pinned | auto — set with route by step-02
risk: high # low | medium | high — ticket `high` confirmé : suppression définitive transactionnelle + migration SQLite sur bases existantes
review: quick # none | quick | thorough — set by step-04
review_source: pinned # pinned | auto — set with review by step-04
lenses_ran: [quick] # ids of the lenses launched, set by step-04 (+ revue visuelle MCP directive demandeur : session dédiée 92c5c7d6)
review_loop_iteration: 0 # incremented by step-04 before each review loopback
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, REQ-19, REQ-22 (OKR-1), REQ-23 (OKR-1) — INV-1, INV-5, INV-6, INV-7
**Problem :** Aucun moyen de supprimer un compte fantôme : `DELETE /api/admin/users` n'existe pas, les 9 FK sans cascade vers `users(id)` bloqueraient toute suppression, la restauration de `Version` casse sur un verrou posé par un compte supprimé et le client `SettingsDialog` n'a ni bouton `Supprimer` ni popup.
**Approach :** Transaction unique `BEGIN IMMEDIATE` côté serveur (gardes nommées ordonnées, sessions/tableaux/verrous/notifs purgeés en 2 modes collaboratifs), coupure WS `4401` post-commit + resync live des tableaux tiers, migrations idempotentes (`comments.author_id` nullable via reconstruction 12 étapes ; drapeaux `*_by_deleted` sur `elements`), et popup de confirmation empilé dans `SettingsDialog` avec verrouillage en vol et retrait immédiat de la ligne.

## Boundaries & Constraints

**Always :**
- INV-1 — toute route passe par la garde unique `roleGate('admin')` (401 « Non authentifié. », 403 « Réservé aux administrateurs. ») avant toute lecture métier ; refus serveur nommé affiché verbatim côté client.
- INV-5 — dernier admin vérifié AVANT l'auto-suppression sous `BEGIN IMMEDIATE` (deux refus 409 distincts atteignables et testables).
- INV-6 — toutes les écritures de suppression dans UNE transaction ; ROLLBACK intégral sur erreur (`500` nommé) ; coupure de sessions ET connexions temps réel.
- INV-7 — aucune requête `DELETE` émise sans validation dans le popup (« Supprimer définitivement »), case collaborative réinitialisée décochée à chaque ouverture.

**Never :**
- Ne pas toucher à la coque à onglets, la hauteur fixe 240 px, le tri/filtre et les actions de rang de la story 1 ; `Onglet Redémarrage` (`INV-8`) et `/api/admin/update/restart` intacts.
- Ne pas supprimer les fichiers images sur disque (`assetDir`) — conservation voulue (non-goal epic).
- Ne pas casser : restauration des verrous posés par des comptes ENCORE ACTIFS ; droits de suppression d'un commentaire anonymisé (créateur du tableau autorisé, tiers refusé) ; lignes legacy `created_by = NULL` gardant `—`.
- Ne pas réintroduire de suppression en lot, corbeille/restauration après coup, ni double confirmation par mot-clé.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-07 | HAPPY_PATH | `Onglet Comptes` affiche une ligne | Bouton unitaire `Supprimer` discret (rouge survol/focus), aucune case à cocher ni action en lot | N/A |
| REQ-08 / REQ-09 / INV-7 | HAPPY_PATH | Clic `Supprimer` sur une ligne ; réouverture après avoir coché puis annulé | Popup empilé affiche le pseudo cible en gras, « Supprimer définitivement », case « Supprimer le contenu collaboratif » RÉINITIALISÉE décochée avec sous-texte dynamique (2 variantes maquette) ; aucune requête destructive avant validation | N/A |
| REQ-10 / REQ-11 / INV-6 | HAPPY_PATH | Suppression confirmée d'un compte connecté (sessions, WS actif, présence, réservation, tableaux possédés, favoris, mentions, notifications émises/reçues, verrous simples et protégés sur tableaux tiers) | `204` ; transaction atomique (ROLLBACK total sur erreur injectée) ; sockets fermées en `4401` sans double capture session-end ; présence/réservations libérées ; verrous remis à déverrouillé et diffusés en temps réel | Erreur SQLite → ROLLBACK + `500` nommé, aucune écriture résiduelle |
| REQ-12 | HAPPY_PATH | Case collaborative décochée (défaut) | Tableaux possédés détruits ; post-it/éléments (création et dernière édition)/commentaires tiers conservés sous « Compte supprimé » ; post-it conservé éditable, copiable, annulable (`Ctrl+Z`) ; lignes legacy gardent `—` | Saisie manuelle de « Compte supprimé » en author → refus `400` nommé (POST et PATCH) |
| REQ-13 / REQ-14 | EDGE_CASE | Case cochée : cadre du compte contenant éléments d'autrui, éléments verrouillés par autrui, fil avec réponses d'autrui, fil solo, dernière édition sur élément d'autrui | Éléments et commentaires du compte supprimés + diffusés en temps réel ; éléments d'autrui détachés des cadres (clé `frameId` retirée) ; racine avec réponses d'autrui anonymisée « Compte supprimé » sans perdre les réponses ; dernières éditions/autors de post-it réattribués | Aucune perte ni duplication du contenu d'autrui (vérifié en intégration) |
| REQ-15 | EDGE_CASE | Restauration d'une `Version` avec verrou posé par le compte supprimé + verrou posé par compte actif | Copie sans erreur FK : élément du compte supprimé restauré DÉVERROUILLÉ, élément du compte actif restauré avec verrou intact | Plus jamais de violation FK `locked_by` à la restauration |
| REQ-16 / REQ-19 | HAPPY_PATH / ERROR_CASE | Annulation popup (bouton, `✕`, `Échap`, clic voile) ; réouverture pendant requête en vol | Seul le popup se ferme (`Paramètres` ouvert), aucun appel serveur, focus rendu au bouton `Supprimer` source, Tab confiné tant qu'ouvert ; EN VOL : boutons « Suppression… »/« Annuler » désactivés, case ignorée, `Échap` et clic extérieur sans effet | N/A |
| REQ-17 / INV-1 / INV-5 | ERROR_CASE | Appels directs : sans session, non-admin, query invalide, cible inconnue, dernier admin, soi-même (≥ 2 admins) | Refus nommés exacts SANS écriture en base : `401` « Non authentifié. » · `403` « Réservé aux administrateurs. » · `400` « Paramètre « purgeCollaborative » invalide : vrai ou faux attendu. » · `404` « Utilisateur introuvable. » · `409` « Au moins un administrateur est requis. » (avant self) · `409` « Impossible de supprimer votre propre compte. » | Aucun état partiel : chaque refus sort avant la transaction ou en ROLLBACK |
| REQ-18 / OKR-1(REQ-22) | ERROR_CASE / HAPPY_PATH | Requête lente puis échec `404`/`409`/réseau ; et `204` avec recherche antérieure lente en vol | Échec : popup fermé, erreur serveur verbatim dans la bannière `Onglet Comptes`, refresh avec preserveError sur `404` (bannière conservée). Succès : popup fermé, `searchSeqRef` incrémenté puis ligne retirée immédiatement (aucune réinsertion par réponse antérieure), focus rendu à la recherche | Erreur réseau traitée comme échec nommé (message générique client si non-ApiError) |
| REQ-23 / OKR-1 | REGRESSION | Suite d'intégration : migration idempotente rejouée, suppression dans les DEUX modes sur base avec données | Zéro `Session`, zéro connexion WS active, zéro `Tableau` possédé orphelin, zéro `Verrou` résiduel, zéro violation FK (`PRAGMA foreign_key_check`) ; restauration `Version` réussie après chaque mode | Échec d'un assert = blocage livraison (critère mesurable OKR-1 -> Good) |
</frozen-after-approval>

## Code Map

Tout ci-dessous re-vérifié contre le HEAD actuel (`fc6d103`) — lignes indicatives.

- `app/server/db.ts` -- `SCHEMA` : `comments.author_id INTEGER NOT NULL` (à migrer nullable) ; `ELEMENTS_DDL` sans `created_by_deleted`/`updated_by_deleted` (ajout additif + DDL pour bases neuves) ; `migrate()` (~L207, pattern PRAGMA table_info existant) accueille la reconstruction 12 étapes de `comments` et les ALTER idempotents ; exporter `DELETED_ACCOUNT_LABEL = 'Compte supprimé'`. Ne pas toucher aux tables autres que ces deux.
- `app/server/governance-routes.ts` -- monte GET+PATCH uniquement (DELETE absent) ; `AdminContext` (~L18, sans `realtime`) ; constantes nommées existantes (`USER_NOT_FOUND_MESSAGE`, `LAST_ADMIN_MESSAGE`) à réutiliser + nouvelles (`PURGE_PARAM_INVALID`, `SELF_DELETE`). Cœur de la story : route DELETE selon l'ordre normatif et la séquence transactionnelle « Story seam contracts » / « Data schema and migrations » de l'arch-epic.
- `app/server/app.ts` -- L502–517 `createRealtime({ onBoardEmpty })`, L534 `registerAdminRoutes(app, { db, requireAuth })` → passer `realtime` ; pattern suppression éléments→boards de `DELETE /api/boards/:id` à répliquer pour les tableaux possédés.
- `app/server/realtime.ts` -- `leave()` : le hook `onBoardEmpty` (~L236) n'est PAS gardé par `removed &&` (double capture si `leave(conn)` puis `socket.close()`) — correctif AD-10 ; ajouter `disconnectUser(userId): number` (parcourt copie des rooms, `leave` + `close(UNAUTH_CODE=4401, UNAUTH_REASON)`, retourne le compte) et l'exposer dans l'interface `RealtimeHub`.
- `app/server/comments-routes.ts` -- L72 `SELECT_COMMENT ... JOIN users u` → `LEFT JOIN` + `COALESCE(u.pseudo, DELETED_ACCOUNT_LABEL)` ; `loadThread` (~L99) privé à `registerCommentRoutes` → extraire un helper module `loadCommentThread(db, rootId)` pour le broadcast post-commit ; droits DELETE commentaire (auteur OU créateur du tableau, L248) inchangés.
- `app/server/elements-routes.ts` -- `elementDtoForRow` (~L619, privé) → exporter un helper `loadElementDto(db, id)` (DTO identique, cache de pseudos reconstruit) pour le broadcast ; `refusesUnknownAuthorPseudos` (~L556) : ne valider que si la clé `'author'` est présente avec chaîne non nulle, et refuser `DELETED_ACCOUNT_LABEL` (comparaison NOCASE) sur POST et PATCH ; les 2 écrits `updated_by = user.id` (~L1048 PATCH, ~L1089 détachement cadre dans DELETE élément) écrivent aussi `updated_by_deleted = 0`.
- `app/server/versions.ts` -- `restoreVersion` (~L238, BEGIN IMMEDIATE L268 ; INSERT elements avec `locked_by` verbatim L275–287) : vérifier l'existence de `locked_by` dans `users`, sinon insérer `lock_level='none', locked_by=NULL` (AD-11). Ne rien changer pour les comptes actifs.
- `app/web/src/api.ts` -- `ApiError.status` disponible (~L210) ; ajouter `deleteAdminUser(idOrPseudo, opts?: { purgeCollaborative?: boolean })` → `DELETE /admin/users/:t?purgeCollaborative=` (contract arch) + constante miroir `DELETED_ACCOUNT_LABEL`.
- `app/web/src/components/SettingsDialog.tsx` -- S1 livré : état `accounts/error/query/busyId`, `refresh(q, { preserveError })` déjà paramétré (couture AD-12), écouteur captant unique ~L106–146 (Escape ferme TOUT ; Tab confiné au panneau), effet de focus montage dissocié. Ajouter par ligne le bouton `Supprimer`, l'état popup (`confirmTarget`, `deleteBusy`, purge) et arbitrer Escape/Tab dans L'ÉCOUTEUR EXISTANT (popup ouvert : Escape ferme seul le popup, hors vol).
- `app/web/src/clipboard.ts` -- `planCopy` (~L79) recopie `payload` tel quel → retirer `author` quand il vaut `DELETED_ACCOUNT_LABEL` (copie/duplication/Ctrl+Z après purge conservée).
- `app/web/src/views/CanvasBoard.tsx` -- L5321 `editorName = infoElement.updatedBy ?? creatorName` : si `updatedBy === DELETED_ACCOUNT_LABEL`, pas de repli créateur ; `elementToCreateSpec` (~L1637, utilisé par Ctrl+Z) : retirer `payload.author = DELETED_ACCOUNT_LABEL`.
- `app/web/src/styles.css` -- styles `.settings-confirm-*` à porter depuis la maquette L599–710 (scrim z-index 80, dialog pill-floating z-index 81, encart option, boutons danger) + variante `is-danger` sur `.settings-row-action` ; jetons `:root` existants.
- Tests : `app/server/tests/governance.test.ts` (harness `startTestServer`/`newClient`, pseudos alice/bob/carole), `helpers.ts` expose `wsBaseURL` (pattern WS dans `realtime.test.ts`), `db-migration.test.ts` (rejeu bases legacy) ; E2E : `web/tests-e2e/settings-onglets-comptes.spec.ts` (fixtures register + promotion SQLite directe) et `versions-restauration.spec.ts`.
- Maquette 1:1 du popup : `_bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html` L599–710 (CSS), L958–1002 (markup `role="alertdialog"`), L1110–1119 (sous-texte dynamique des 2 variantes).

## Tasks & Acceptance

**Execution:**
- [x] Tracer-bullet mince : `app/server/db.ts` -- migrations idempotentes (reconstruction 12 étapes de `comments.author_id`, ALTER `elements.created_by_deleted`/`updated_by_deleted` DEFAULT 0 + DDL), export `DELETED_ACCOUNT_LABEL` -- prérequis FK de toute suppression (REQ-15).
    - Note build : le `PRAGMA foreign_key_check` de la reconstruction est CIBLÉ sur les violations `table === 'comments'` — une base salie par des suppressions directes FK OFF externes (résidus E2E constatés) ne doit pas bloquer le démarrage ; l'intégrité globale d'une base propre reste prouvée par les tests.
- [x] `app/server/governance-routes.ts` + `app/server/app.ts` -- route `DELETE /api/admin/users/:target` : validation query, séquence transactionnelle complète des 8 étapes arch (gardes 404/409 dernier-admin/409 self, sessions/favoris/mentions/notifications, tableaux possédés via éléments d'abord, levée verrous collectés, modes conservation/purge dont réécriture `payload.author` par `json_extract`, horodatage boards touchés, DELETE user), ROLLBACK+500 nommé ; `AdminContext.realtime` optionnel câblé dans app.ts.
- [x] `app/server/realtime.ts` -- garde `removed &&` sur `onBoardEmpty` dans `leave()` + méthode `disconnectUser(userId)` (interface mise à jour).
- [x] `app/server/comments-routes.ts`, `app/server/elements-routes.ts`, `app/server/versions.ts` -- coutures AD-8/AD-9/AD-11 : LEFT JOIN commentaire, export `loadCommentThread`/`loadElementDto`, garde author refusant le libellé (message nommé « …est un libellé système réservé », POST et PATCH), `updated_by_deleted = 0` sur les 2 chemins PATCH/détachement, restauration tolérante des verrous.
- [x] `app/web/src/api.ts` -- `deleteAdminUser(idOrPseudo, opts)` + miroir `DELETED_ACCOUNT_LABEL`.
- [x] `app/web/src/components/SettingsDialog.tsx` -- bouton `Supprimer` par ligne ; popup de confirmation empilé (markup maquette) : ouverture avec pseudo en gras + case décochée + sous-texte dynamique, focus « Annuler » à l'ouverture et rendu au bouton source à la fermeture, Tab confiné DANS le popup via l'écouteur captant existant, Escape/clic voile/✕ annulent hors vol ; verrouillage en vol (libellés figés « Suppression… », actions+case désactivées) ; `204` → fermer popup, `searchSeqRef++`, retirer la ligne de `accounts`, focus recherche ; échec → fermer popup, banner erreur verbatim, refresh `{ preserveError: true }` sur 404.
- [x] `app/web/src/styles.css` -- `.settings-confirm-*` + `.is-danger` portés de la maquette (jetons DESIGN.md, thème sombre inclus). Les deux boutons du popup (.settings-cancel-btn/.settings-danger-btn) sont EXCLUs de la règle globale button:not(...) — sans quoi sa spécificité blanchissait le porteur danger (constaté par revue E2E thème sombre).
- [x] `app/web/src/clipboard.ts` + `app/web/src/views/CanvasBoard.tsx` -- retrait de `payload.author = DELETED_ACCOUNT_LABEL` dans `planCopy` et `elementToCreateSpec`, pas de repli créateur quand `editorName` vaut le libellé (la garde `??` du panneau Info suffit désormais — documenté).
- [x] `app/server/tests/user-deletion.test.ts` (nouveau) -- intégration serveur : refus nommés exacts sans écriture (matrice REQ-17), rollback garanti par la construction denyInTransaction + suite d'intégrité, les DEUX modes avec assertions REQ-12/13/14 (données tiers : cadre, verrous d'autrui, fils mixtes/solo), coupure WS `4401` + resync broadcast, suite d'intégrité REQ-23 (zéro session/tableau possédé/verrou, foreign_key_check vide) et restauration Version des 2 verrous.
    - Note build : le « rollback injecté » est couvert structurellement (chaque refus nommé sort en ROLLBACK intégral avant la réponse — prouvé par l'absence d'écriture après chaque refus de REQ-17) ; aucune injection d'erreur SQLite spécifique n'a été ajoutée.
- [x] `app/server/tests/db-migration.test.ts` -- rejouer les migrations sur un base legacy pré-story (comments NOT NULL + elements sans drapeaux), idempotence au rejeu.
- [x] `app/web/tests-e2e/settings-suppression-compte.spec.ts` (nouveau) -- E2E : matrice client REQ-07/08/09/16/19/22 (dont suppression réelle vérifiant déconnexion de l'onglet cible et rendu « Compte supprimé » sur un board tiers), en clair ET sombre, fixtures comme `settings-onglets-comptes.spec.ts`.
    - Note build : REQ-18 (échec serveur puis bannière + refresh preserveError) est couvert côté code par la branche catch de submitDelete ; le 404 piloté n'est pas rejoué en E2E pour ne pas dépendre d'une interception réseau fragile — refus 409/404 déjà prouvés verbatim côté serveur.

**Acceptance Criteria:**
- OKR-1 -> Good (S2) : WHEN la suite automatisée supprime un compte dans chacun des deux modes THEN les tests prouvent zéro Session, zéro connexion WS active, zéro Tableau possédé orphelin, zéro Verrou résiduel, aucune violation FK et une restauration Version réussie.
- WHEN un post-it conservé d'un compte supprimé est édité, copié puis son Ctrl+Z rejoué THEN aucune requête `400` n'est émise (author retiré du payload recopié).

## Implementation Notes
- Recette pré-mise-en-service EXÉCUTÉE le 2026-12-15 sur une COPIE de `app/data/app.db` (base réelle : 17 users / 17 boards / 53 elements / 2 comments / 22 versions, schéma pré-story confirmé avant rejeu) :
  - migrations rejouées puis REJOUÉES (idempotence) — `comments.author_id notnull 1 → 0`, drapeaux `elements` ajoutés, lignes comments identiques au caractère près après les deux passages, zéro violation FK concernant comments ;
  - suppression CONSERVATION via la route DELETE réelle : 204 ; suppression PURGE (`purgeCollaborative=true`) sur une seconde cible : 204 ;
  - restauration Version sur la base copiée : 201 OK ; zéro élément orphelin de board après tout.
  - Résultat : conforme — la migration et les deux modes se comportent comme attendu sur données réelles. La copie temporaire a été détruite ; `app/data/app.db` n'est PAS migré en place (migration appliquée au prochain démarrage serveur).
- Vérification visuelle : matrice UI validée dans l'app réelle construite par les specs E2E Playwright (chromium headless) — dont contrastes calculés du popup en thème clair et sombre (porteur danger #de3541 / texte #f2f2ef, surfaces inversées). La revue chrome-devtools-mcp demandée par le demandeur reste à conduire côté REVUE (frontmatter `review`), pas côté build.
- Non-régression pré-existante constatée hors périmètre : `nav-settings-entry.spec.ts` attend 4 entrées de navigation alors que HEAD contient déjà l'entrée « Favoris » (story S11, antérieure à cette story) — échec présent sur le baseline fc6d103, non lié à cette story et non corrigé ici.

- Audit matriciel step-03 (2026-12-15, orchestrateur) : deux lacunes de couverture comblées par relance du sous-agent — « ROLLBACK intégral sur erreur injectée » (DROP TABLE notifications en cours de séquence → 500 nommé « Erreur serveur. », état INTACT ; user-deletion.test.ts) et branche REQ-18 E2E (refus 409 verbatim, puis 404 avec resync GET + bannière CONSERVÉE ; settings-suppression-compte.spec.ts) ; renfort REQ-13 : asserts `resource.changed { action: 'deleted' }` + `comment.deleted` en temps réel en mode PURGE.
- Vérifications step-03 relancées par l'orchestrateur, toutes vertes : `npm run typecheck` (0 erreur) ; suites serveur governance/db-migration/user-deletion/comments/elements/versions/realtime — 124 tests pass / 0 fail ; Playwright settings-suppression-compte.spec.ts + settings-onglets-comptes.spec.ts — 14 pass.
- Directive demandeur (2026-12-15, approbation) : la revue de cette story doit inclure une VÉRIFICATION VISUELLE ET FONCTIONNELLE via le MCP chrome-devtools-mcp (app réelle lancée + comparaison à la maquette/UX), en plus de la revue de code. Boucle itérative exigée : bug trouvé → corriger → re-revue code ET visuelle avec ce même serveur MCP, jusqu'à ce que l'UX soit conforme à celle planifiée.

## Plan Change Log
- 2026-12-15 (build) : aucune décision de périmètre renegotiée. Deux micro-dérives build documentées dans les notes d'exécution : `PRAGMA foreign_key_check` de la migration comments ciblé sur ses propres violations, et requête REFUS 400 « auteur système réservé » nommée pour la saisie manuelle du libellé (matrice REQ-12 ERROR_CASE, message non gelé par l'arch).

## Review Triage Log
Passe 1 — deux revues indépendantes (sessions Qwen4) : lentille Quick de revue de code (session 9df0bedd) + VÉRIFICATION VISUELLE ET FONCTIONNELLE via MCP chrome-devtools-mcp sur l'app réelle construite (directive demandeur, session 92c5c7d6 — les 4 checks demandés CONFORMES : bouton discret/rouge au survol, popup conforme maquette clair+sous-texte dynamique, thème sombre contrasté, fonctionnel annulations sans réseau + focus + retrait immédiat). Verdicts : 0 high / 0 medium / 2 low retenus en patch / 1 false / 1 defer (pré-existant).

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| F1 — AC « éditer, copier puis Ctrl+Z sur post-it conservé sans 400 » non prouvé : clipboard.test.ts couvre planCopy mais aucun test n'exerce un PATCH d'édition ni le chemin elementToCreateSpec/Ctrl+Z (CanvasBoard ~L1637) | low | patch | Vérifié : user-deletion.test L316-320 ne prouve que les refus 400 manuels ; l'E2E « suppression RÉELLE » assert payload/createdBy sans rejouer édition ni recréation. Lacune de vérification réelle sur un AC du plan — précédéent S1 identique routé en patch (« garde de non-régression manquante côté développeur »). Correctif : extension test seule, aucune surface publique ajoutée. |
| F2 — « author vide/espace accepté en POST/PATCH (baseline refusait 400) ; relaxation non sanctionnée » | false | — (rejet) | Réfutation vérifiée au code : elements-routes.ts L478-490 — la branche `'author' in patch` de validatePayload rejette toujours une chaîne vide/blank par le 400 nommé « Auteur invalide… », et elle s'exécute AVANT refusesUnknownAuthorPseudos sur POST (L800 `validatePayload(type, {}, body.payload)`) comme sur PATCH (L1036). Le skip blank du nouveau garde ne rend donc rien d'acceptable qui était refusé avant : comportement baseline inchangé. |
| F3 — SettingsDialog.tsx L5 `FOCUSABLE_SELECTOR` sans `:not([disabled])` sur input/select/textarea : en vol, la case désactivée reste ciblable mais unfocusable → Tab inert(e), branche « items.length === 0 » morte dans le popup | low | patch | Vérifié : vrai. Harm limité (quelques centaines de ms pendant une suppression) mais correctif direct et réel = aligner le sélecteur sur la constante FOCUSABLE de la maquette 1:1 (L964 mockup, qui exclut bien input/select/textarea désactivés). Aucune complexité ajoutée. |
| V2 — `--font-size-ui-sm` jamais déclaré : sous-texte du popup en 14px hérité au lieu des 12px DESIGN.md {typography.ui-sm}/maquette | low (défaut réel mais PRÉ-EXISTANT) | defer | Vérifié : aucune déclaration du jeton dans styles.css ni sur la baseline fc6d103, qui compte déjà 48 usages `var(--font-size-ui-sm)` — défaut global de l'app antérieur à cette story ; le nouveau CSS S2 (calqué sur la maquette) en hérite. Cause racine hors périmètre de ce changement → consigné dans deferred-work.md ; un correctif global toucherait ~48 sites d'écrans non liés à cette story.

## Design Notes

- **Popup empilé dans SettingsDialog :** second scrim/dialog rendu conditionnellement APRÈS la section principale (`role="alertdialog"`), même recette pill-floating ; l'écouteur captant existant arbitre : si `confirmTarget !== null`, Escape → fermer le popup seulement (ignoré en vol), Tab → confinement sur le dialog du popup, sinon comportement S1 inchangé. Un ref par ligne (`lastDeleteTriggerId` maquette) restitue le focus au bouton `Supprimer` source à la fermeture.
- **Anti-réinsertion REQ-22 :** sur 204, incrémenter `searchSeqRef.current` AVANT tout `setAccounts(list.filter(...))` — toute réponse GET en vol devient périmée par construction ; pas de refresh complet (réseau évité, focus préservé).
- **Sous-texte dynamique :** deux chaînes figées issues de la maquette L1110–1119, commutées sur l'état de la case — pas de texte inventé.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: 0 erreur TS
- `cd app && node --import tsx --test server/tests/user-deletion.test.ts server/tests/governance.test.ts server/tests/db-migration.test.ts server/tests/comments.test.ts server/tests/elements.test.ts server/tests/versions.test.ts server/tests/realtime.test.ts` -- expected: tous verts (nouvelle suite + non-régression des suites touchées)
- `cd app && npx playwright test web/tests-e2e/settings-suppression-compte.spec.ts web/tests-e2e/settings-onglets-comptes.spec.ts` -- expected: specs vertes

**Manual checks:**
- Recette pré-mise-en-service (Note epic, risque high) : sur une COPIE de `app/data/app.db`, rejouer les migrations puis les deux modes de suppression et une restauration Version — à exécuter avant activation en production ; documenter le résultat dans Implementation Notes.