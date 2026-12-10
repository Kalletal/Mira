---
title: 'Commentaires épinglés et @mentions avec notifications in-app'
type: feature
ticket: '3'
created: '2026-12-10'
status: built
baseline_revision: '10172ce'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-13a, REQ-13b, REQ-14a, REQ-14b, REQ-15, REQ-16, REQ-17a, REQ-17b, REQ-18a, REQ-18b, REQ-19a, REQ-19b ; INV-2 ; OKR-2

**Problem:** Le segment Commentaire est réservé grisé depuis E02 : personne ne peut épingler un commentaire sur le board ni être notifié d'une @mention. Geste quotidien nommé au PRD (OKR-2), bloquant pour « tenir sa journée sans ouvrir Miro ».

**Approach:** Épingles libres façon Miro persistées en base (tables additives `comments`/`mentions`/`notifications`), routes REST validations nommées comme la famille E01/E02, résolutions @pseudo existants ignore-casse avec listing des inconnues ; resync live `comment.created`/`comment.deleted` après commit REST réussi (doctrine AD-3) ; notifications in-app à la cloche + seam notifier Graph désactivable (AD-5) ; dégrisage du segment rail.

## Boundaries & Constraints

**Always:** INV-2 — toute suppression d'un élément portant un verrou protégé reste refusée avec le pseudo du poseur (`refusesProtected()` E02 intact, hors commentaires : ce verrou ne vise pas les épingles) ; messages d'erreur nommés dans la langue des payloads existants ; toute diffusion live exclut l'expéditeur et n'est jamais bloquante sur une mutation réussie.

**Never:** édition d'un commentaire publié (hors v1, AD-4) ; attachage aux éléments (AD-4) ; renégocier les contrats S1/S2 gelés (fenêtre présence, motifs WS existants) ; nouvelle dépendance npm — le sender Graph éventuel n'utiliserait que `fetch` natif ; routes et validations E01/E02 inchangées.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-13a | Happy path création racine | POST `/api/boards/:id/comments` corps ≤ 2000 + x,y monde | Épingle stockée à la position ; DTO diffusé live aux autres participants | Aucun attendu |
| REQ-13b | Corps trop long | corps > 2000 caractères | Refus nommé comme la famille MAX_TEXT_LENGTH E02, aucune ligne stockée | 4xx + message nommé |
| REQ-13a | Champs manquants/malformés | pas de corps / x,y non finis | Refus nommé, aucune ligne | 4xx + message nommé |
| REQ-14a | Réponse fil plat | POST avec `parentId` = racine existante du board | Stockée en héritant de la position monde de sa racine ; DTO complet (racine+fils) diffusé | Aucun attendu |
| REQ-14b | Imbrication profonde | `parentId` cible une réponse existante | Refus nommé « fil plat d'un niveau », aucune ligne | 4xx + message nommé |
| REQ-15 | Mention connue | corps contenant « @MARc » pour le membre « marc » | Ligne mentions vers l'id de Marc (ignore casse), dédoublonnée par commentaire | Aucun attendu |
| REQ-16 | Mention inconnue | corps contenant « @inconnu » | Non stockée ; listée dans `ignoredMentions` de la réponse de création, token avec son '@' tel que écrit | Pas d'erreur : la requête réussit |
| REQ-17a/b | Notification + cloche | Commentaire mentionnant Marc ; GET `/api/notifications?unread=1` ; POST `/api/notifications/read` | Ligne notification créée à la création ; compteur non-lus visible à la cloche de Marc ; marquage lu effectif, compteur retombe | Aucun attendu |
| REQ-18a | Resync création live | Création réussie dans le navigateur A, socket B ouverte | `comment.created` (DTO complet) reçu par B et appliqué tel quel ; A exclu | Sans room/broadcast : la requête réussit quand même |
| REQ-18b | Resync suppression live | Suppression réussie côté A | `comment.deleted {id}` reçu par B qui retire l'épingle ; A exclu | Idem |
| REQ-19a | Seam désactivé (défaut) | Aucune config Office 365 | Publication réussit ; aucun envoi externe tenté, aucun échec journalisé | Aucun attendu |
| REQ-19b | Envoi externe en échec | Sender stub configuré qui rejette | Refus nommé journalisé ; pas de relance ; POST retourne normalement | Log nommé, jamais muet ni bloquant |
| REQ-18b | Droits de suppression (référence Miro) | DELETE par l'auteur, ou par le propriétaire du board (`boards.user_id`) | Supprimée + `comment.deleted` diffusé ; par un tiers non-propriétaire : refus nommé (« Seul l'auteur peut supprimer ce commentaire. »), aucune ligne touchée | 4xx nommé |
| INV-2 | Verrou protégé existant | Suppression d'un élément verrouillé posé par un autre (E02) | Inchangé depuis E02 : refus nommé avec pseudo du poseur — les tests E02 sont rejoués tels quels | 4xx + message nommé |
| UI | Dégrisage levé | Segment Commentaire tool-rail (+ ⋮ le cas échéant) | Actif et armable ; plus de `disabled`/« bientôt » sur ce segment | — |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- SCHEMA : tables additives via `CREATE TABLE IF NOT EXISTS` dans la constante SCHEMA (pattern S8 documenté) ; `findByPseudo()` déjà NOCASE (réutilisée pour résoudre les mentions globalement — pas de table de membres par board en v1).
- `app/server/elements-routes.ts` -- NE PAS MUTER (verrous INV-2, flux commit E02/S6). Pattern à calquer : `ElementsContext {db, requireAuth, realtime?}`, erreurs nommées FR (`validatePayload`), broadcast après succès seulement (l. 297, 385, 402) avec exclusion expéditeur.
- NOUVEAU `app/server/comments-routes.ts` -- routes commentaires + notifications dans la famille des fichiers de routes ; câblé depuis `createApp`.
- `app/server/app.ts` -- l. 338–345 : instanciation realtime + `registerElementRoutes(app, ctx)` ; ajouter ici le branchement du nouveau fichier et du notifier (même forme).
- NOUVEAU `app/server/notifier.ts` -- seam AD-5 : factory avec sender externe optionnel absent par défaut ; désactivé = no-op silencieux ; échec sender = log nommé sans throw. Testable par injection de stub.
- `app/server/realtime.ts` -- `RealtimeHub.broadcastResource` (l. 319) est le moule : ajouter une méthode miroir pour les motifs `comment.created` / `comment.deleted` via le même `sendToBoard(…, except)`; types exportés à côté de `ResourceChange`.
- `app/server/tests/helpers.ts` -- `startTestServer()` (http éphémère + sqlite mkdtemp) et client fetch jar cookie ; tests live WS déjà écrits dans `realtime.test.ts` (`WsPeer`) — réutilisés pour REQ-18.
- NOUVEAU `app/web/src/comments.ts` -- module pur doctrine `presence.ts` : réducteurs d'application des événements `comment.created`/`deleted` sur la liste locale + sélection du fil ; tests dans `web/tests/comments.test.ts`.
- `app/web/src/views/CanvasBoard.tsx` -- état éléments (`setElements`) et couches monde (curseurs S2 en calque DOM dans `.world`) : les épingles suivent le même patron position-monde/scale inverse ; switch `onmessage` existant reçoit les motifs commentaires ; chrome header (l. ~1445) pour la cloche ; chargement initial via GET au montage du board.
- `app/web/src/components/ToolRail.tsx` -- l. 217–223 : segment Commentaire grisé `rail-soon disabled` à activer (props d'armement comme les autres outils) ; vérifier si le menu ⋮ a un entrée commentaire (à ce jour il n'en a pas — seul Préférences/Historique y sont grisés).
- `app/web/src/styles.css` -- styles épingles/popover/cloche avec tokens DESIGN.md existants (`pill-floating`, badge soft, `radius-full`).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter tables `comments`, `mentions` (unique `(comment_id,user_id)`), `notifications` + index `(board_id,parent_id)`, `(user_id,read_at)` dans SCHEMA -- schéma arch AD-4/AD-5.
- [x] `app/server/notifier.ts` -- factory seam Graph désactivée par défaut, envoi best-effort avec log nommé des échecs, sans dépendance (REQ-19a/b).
- [x] `app/server/comments-routes.ts` -- POST/GET/DELETE commentaires + GET/POST notifications ; validations nommées (2000 chars, fil plat), résolution mentions NOCASE dédoublonnée, `ignoredMentions`, lignes notifications à la création, broadcasts via hub après succès seulement.
- [x] `app/server/app.ts` -- câbler routes + notifier (`createApp`).
- [x] `app/server/realtime.ts` -- méthode hub pour motifs commentaires (miroir de `broadcastResource`).
- [x] `app/web/src/comments.ts` + tests purs -- réducteurs événements WS sur liste locale.
- [x] `app/web/src/views/CanvasBoard.tsx` + `ToolRail.tsx` + `styles.css` -- épingles monde + composeur au clic (outil armé), popover fil/réponse/suppression, cloche non-lus dans le header, motifs WS branchés sur le réducteur pur, dégrisage segment rail.
- [x] `app/server/tests/comments.test.ts` (+ stub notifier) -- matrice I/O complète côté serveur ; rejeu des tests existants E02 (INV-2).

**Acceptance Criteria:**
- REQ-18: WHEN un commentaire est créé ou supprimé via REST et que la room a d'autres participants, THEN les receveurs appliquent le DTO/id serveur sans rechargement et l'expéditeur ne se reçoit pas son propre événement.
- UI/OKR-2: WHEN E03/S3 est livré, THEN un membre épinglé depuis le rail armé publie un commentaire mentionnant un collègue qui le voit à sa cloche — geste quotidien complet hors Miro.

## Implementation Notes

- **Route full exécutée en direct** (pas de sous-agent d'implémentation dans ce harness — prévu par step-03).
- Fichiers créés : `server/notifier.ts` (seam AD-5, zéro dépendance), `server/comments-routes.ts`, `web/src/comments.ts` (réducteurs purs), `web/src/components/NotificationBell.tsx`, `server/tests/comments.test.ts`, `web/tests/comments.test.ts`. Modifiés : `db.ts` (3 tables additives + index), `realtime.ts` (`broadcastComment` miroir de `broadcastResource`), `app.ts` (câblage + options test `externalMentionSender`/`notifierLog`), `api.ts`, `selection.ts` (ArmableTool += 'comment', PAS de raccourci clavier), `ToolRail.tsx` (segment actif), `CanvasBoard.tsx`, `styles.css`.
- **Décisions prises en implémentation :** (1) `notifications.actor_id` ajouté au schéma arch (additif) pour que le nom « {pseudo} vous a mentionné » survive à la suppression du fil — sinon le SET NULL de comment_id faisait disparaître l'acteur ; (2) CASCADE SQL sur comments.parent_id / mentions.comment_id / notifications.user_id pour que la suppression d'une racine emporte son fil malgré PRAGMA foreign_keys = ON ; (3) réponses exposent x,y HÉRITÉS dans le DTO (pin REQ-14a depuis l'API) ; (4) la mention de soi-même crée une ligne mentions mais PAS de notification (comportement Miro, cohérent avec « comme Miro » du demandeur) — piné par test ; (5) composeur/réponse bornés côté client à maxLength 2001 pour que le refus nommé serveur reste atteignable et visible.
- Fermeture composeur/popover en v1 : Échap, re-clic sur l'épingle, publication — pas de clic-hors global (à noter si la revue le demande).
- Ligne matrice « UI dégrisage » couverte par vérification manuelle + typecheck (le repo ne teste que des modules purs ; pas d'harnais DOM). `pendingToolFromArm('comment')` est exercé via le câblage ToolRail→CanvasBoard.
- **Patches revue quick appliqués** : (1) NotificationBell — listener window pointerdown supprimé, clic-hors par le scrim seul (pattern ⋮) ; (2) MENTION_RE étendu `\p{L}\p{N}_-` final + dédup ignoredMentions insensible à la casse, tests ponctuation/casse ajoutés ; (3) POST commentaires vérifie le board AVANT la charge utile (404 prime), test ajouté. Suite 151/151 + build rejoués après patches.

## Plan Change Log

## Review Triage Log

Revue quick exécutée EN EXTERNE (pas de sous-agent dans ce harness — prompt autonome inliné écrit puis remis par le demandeur ; constats rapportés en lecture seule).

- **Finding 1** — NotificationBell : clic-hors capture sur window traite les clics INTERNES du popover → « Tout marquer comme lu » démonté avant son click (REQ-17b menacée). Verdict **medium**. Preuve : le handler n'exclut que triggerRef, le popover est un frère ; le pattern scrim-only du repo (.board-menu-scrim fixed inset:0, menu ⋮) fait le même travail sans menace. Route **patch** — appliqué : listener supprimé, scrim seul.
- **Finding 2** — MENTION_RE avale la ponctuation finale (« @marc, » → pseudo « marc, » non résolu) + ignoredMentions dédoublonné par comparaison exacte (« @Inconnu »/« @inconnu » en double). Verdict **medium**. Preuve : findByPseudo NOCASE sur « marc, » rate ; même cause racine (lecture du token). Route **patch** — appliqué : regex à terminaison [\p{L}\p{N}_-] flags giu (accents FR inclus), dédup par lowercase, tests ajoutés.
- **Finding 3** — POST commentaires valide la charge avant l'existence du board → « position requise » au lieu de « Board introuvable. » sur board mort. Verdict **low**. Preuve : ordre réel des gardes lu dans comments-routes.ts ; GET fait l'inverse. Fix = réordonnancement direct (moins qu'une suppression) donc non rejeté — route **patch** — appliqué, test 404-prime ajouté.

Aucun finding false/maybe-false ; aucun intent_gap/bad_plan → pas de loopback (review_loop_iteration reste 0).

## Design Notes

- **Résolution des mentions :** globale via `findByPseudo` (NOCASE) — le schéma n'a pas de table de membres par board ; « membre existant » = tout utilisateur enregistré, cohérent v1. Tokens extraits du corps par `/@[^\s@]+/g`, dédoublonnés par `(comment_id,user_id)` déjà unique en base ; les inconnus reviennent dans `ignoredMentions` avec leur '@'.
- **Réponses :** une réponse ne porte pas de position propre — GET renvoie chaque fil {racine, réponses} triées par date ; le DTO diffusé à la création d'une réponse est le fil complet (REQ-18a « racine et fils »).
- **Cloche (décision demandeur 2026-12-10 : « comme Miro ») :** icône + badge compteur rouge dans le pill du topbar (tokens `pill-floating`/badge soft), clic → popover listant les non-lus (« {pseudo} vous a mentionné… ») avec bouton « Tout marquer comme lu ». Fetch `GET /api/notifications?unread=1` au montage du board + à l'ouverture du popover ; le POST read part au clic. Pas de motif WS dédié (hors contrat arch, l'in-app REST suffit).
- **Suppression (décision demandeur 2026-12-10 : « comme Miro ») :** auteur seulement, plus le propriétaire du board — Miro : chacun supprime ses propres commentaires ; un membre ordinaire ne supprime pas ceux d'un autre ([test modérateur community.miro.com](https://community.miro.com/ask-the-community-45/comments-don-t-have-delete-option-24681)) ; refus nommé sinon. Pas de hiérarchie guest/visitor en v1.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur TS
- `cd app && node --import tsx --test server/tests/comments.test.ts web/tests/comments.test.ts` -- expected: matrice I/O S3 verte
- `cd app && npm test` -- expected: suite E01/E02/E03 complète verte (tests existants inchangés, dont INV-2)
- `cd app && npm run build` -- expected: bundle SPA OK

**Manual checks (if no CLI):**
- Deux navigateurs même board : A arme le rail et épingle « @marc bravo » → l'épingle apparaît live chez B ; la cloche de Marc (3e onglet ou autre poste) compte 1 non-lu et retombe à lu après ouverture ; une réponse hérite visuellement de la position racine ; « @inconnu » listé dans un toast nommé côté A, pas d'épingle fantôme pour lui.