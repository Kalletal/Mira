# Prompt de revue — Quick Lens (session autonome, E03/S2)

Tu es un relecteur de code indépendant, sans contexte préalable. Tu ne modifies aucun fichier et tu ne lances aucun sous-agent : tu relis et tu rends tes constats en texte dans ton message final.

## Ton prompt original (placeholders résolus par inlining — les fichiers pointés sont reproduits intégralement plus bas)

Read /home/gilles/Documents/ProjetsIA/Miro/_bmad-output/epic-temps-reel-equipe/tickets/story-qui-edite-ou-en-direct-curseurs-et-emplacement-reserve-plan.md — the plan holding the acceptance criteria and intent — and the files its frontmatter `context:` lists. There are no agent instruction files (`AGENTS.md`, `CLAUDE.md`) at the repository root or in any touched directory (app/, app/server/, app/web/) — verified absent, so there are no extra rules beyond the plan. Then read the unified diff below — it is the change under review: E03/S2 « Qui édite où en direct : curseurs et emplacement réservé » (REQ-10..REQ-12 sur le fondement WS temps réel de S1), baseline commit `6aab75f`.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Return your findings as text in your final message.

NB pour la relecture : seuls les fichiers du diff sont sous revue ; le code S1/E01/E02 préexistant autour d'eux est fourni tel quel par les hunks de contexte et les fichiers contextuels complets plus bas (arch-epic-e03 = contrats AD-1..AD-6, EXPERIENCE.md State Patterns, DESIGN.md jetons). Le bloc `<frozen-after-approval>` du plan est l'intention humaine gelée — un écart entre diff et ce bloc est un finding ; le respect de ce bloc n'est pas discutable.

================================================================
SECTION 1 — PLAN FILE (intention + matrice I/O + critères d'acceptation)
================================================================
---
title: 'Qui édite où en direct : curseurs et emplacement réservé'
type: feature
ticket: '2'
created: '2026-12-10'
status: in-review
baseline_revision: '6aab75f'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-10, REQ-11, REQ-12 — OKR-1 (aucun invariant direct : INV-1a/b/c sont portées par S1, cette story affiche leur état)

**Problem :** Sur le fondement WS de S1, aucun signal visuel ne montre qui édite où : les deux éditeurs avancent à l'aveugle et le refus nommé bloquant (INV-1b) arrive toujours trop tard. Demande demandeur 2026-12-10 : UX de conflit « comme Miro » — rendre visible la présence AVANT le geste pour que le refus devienne rare.

**Approach :** Présence éphémère agrégée côté serveur (AD-6) : chaque client émet sa position monde à une frame près ; le serveur fusionne la room et diffuse UN `presence.cursors` par fenêtre ~100 ms, expéditeur exclu ; rendu DOM en calque sur `.world` avec expiration 5 s. Emplacement réservé : anneau `{colors.primary}` + pseudo du détenteur affiché chez les autres clients via un motif additif symétrique d'`edit.released`. Palette de présence dédiée façon Miro validée par le demandeur (2026-12-10) : **20 teintes** vives et distinguables — dimensionnées pour ~20 utilisateurs simultanés, affectation déterministe `userId mod 20`, consignées comme token `presence-palette` dans DESIGN.md.

## Boundaries & Constraints

**Always:**
- Toute clause EARS du story intacte : émission ≤1/frame animée avec mouvement en delta (REQ-10a) ; agrégat unique ~100 ms expéditeur exclu (REQ-10b) ; curseur+pseudo en couleur d'avatar (REQ-10c) ; retrait à 5 s sans rafraîchissement (REQ-11) ; anneau `{colors.primary}` + nom pendant la réservation, retiré à la libération/refus (REQ-12a/b).
- AD-6 : aucune persistance des positions de pointeur — jamais en base, registre éphémère mémoire uniquement.
- L'état persisté `elements` reste vierge de toute donnée de présence (doctrine AD-3/S1) ; les anneaux lisent le registre WS receveur, pas `setElements`.

**Never:**
- Ne pas toucher au moteur canvas ni `viewport.ts` (gelés) — réutiliser `toWorld`, la transformation GPU `.world` et l'astuce d'échelle inverse du marquee.
- Pas de renégociation INV-1a/b : refus nommé reste le comportement ; last-write-wins serait une décision demandeur consciente, hors périmètre.
- Pas de polling côté client pour les curseurs ; pas de timer serveur par curseur (une fenêtre d'agrégation par room).
- Commentaires/@mentions/notifications : story 3 du même epic (`E03/S3`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-10a | Émission curseur | Pointeur A bouge sur le canvas, socket ouverte | `presence.cursor {x,y}` monde ≤ 1 par frame animée avec mouvement, rien si position inchangée ; jamais émis sans connexion ouverte | WS fermée : emission ignorée silencieusement (reconnexion gérée par S1) |
| REQ-10b | Agrégation serveur | Positions de A et B dans la room, rafales > 100 ms | UN `presence.cursors {users:[{userId,pseudo,colorIndex,x,y}]}` par fenêtre ~100 ms ; chaque destinataire ne reçoit que sa propre ligne exclue (agrégat filtré) | Payload malformé (`x`/`y` non numériques, users absent) : ligne ignorée, connexion survit |
| REQ-10c | Rendu multi-éditeurs | `presence.cursors` reçu chez B | Curseur de A peint sur le canvas (calque monde) + pseudo, couleur = `CURSOR_COLORS[colorIndex]` ; A ne se voit jamais lui-même | colorIndex hors palette : repli index 0 déterministe |
| REQ-11 | Expiration 5 s | A cesse de bouger ; > CURSOR_TIMEOUT_MS sans rafraîchissement | Le curseur de A est retiré du rendu chez B (aucun ghost figé) ; sortie immédiate si la socket de A ferme (ligne retirée + re-flush) | Timer client pur testable hors DOM |
| REQ-12a | Anneau réservé par un autre | A obtient `edit.granted` sur un élément ; serveur notifie les autres (`edit.reserved {elementId, pseudo}`) | Chez B et C : anneau d'édition `{colors.primary}` + nom de A affichés sur l'emplacement pendant la réservation | Élément supprimé/rechargé entre-temps : registre nettoyé au `resource.changed` deleted / reset connexion |
| REQ-12b | Retrait du ring | `edit.released {elementId, byPseudo}` (libération ou coupure INV-1c) | L'anneau et le nom disparaissent de l'emplacement chez les autres clients | Doublon d'événement : suppression idempotente |

</frozen-after-approval>

## Code Map

- `app/server/realtime.ts` — hub S1 : `sendToBoard(boardId, msg, exceptConn)`, `handleReserve()` (grant/denied nommé), `releaseReservation()` → broadcast `edit.released` sortant, `leave()` libère réservations à la fermeture. Y greffer : buffer de présence par room + flush agrégé, motif `presence.cursor`, annonce `edit.reserved` au grant, sortie du curseur dans `leave()`.
- `app/web/src/presence.ts` — module pur S1 (doctrine `selection.ts`) ; ajouter la section curseurs : constante d'expiration 5 s, garde « émettre seulement si déplacé », agrégation/merge daté, purge expirée. Ne pas modifier les fonctions de réservation/drag existantes.
- `app/web/tests/presence.test.ts` — harnais tests purs web existant (S1) ; compléter pour la section curseurs.
- `app/server/tests/realtime.test.ts` — tests WS serveur avec clients `ws` + cookie jar S1 (rooms, 4401, grant/denied) ; compléter matrice agrégation/anneau.
- `app/web/src/views/CanvasBoard.tsx` — `pointerWorld()` (l. ~493) convertit écran→monde via `toWorld(vpRef)` ; `onPointerMove` (l. ~779) point d'accroche emission ; dispatch WS unique `socket.onmessage` (switch l. ~386, `edit.released` y est un no-op commenté « l'anneau arrive en S2 ») ; calques monde dans `.world` : preview drag (l. ~1359) et marquee avec échelle inverse (`borderWidth / vpRef.current.scale`, l. ~1380) = pattern réutilisable ; `applyViewport()` (l. ~473) mute le transform GPU sans re-render.
- `app/web/src/styles.css` — tokens DESIGN.md en variables CSS ; ajouter classes curseur + anneau d'édition.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` State Patterns « Édition en cours » : l'anneau `{colors.primary}` + nom de l'éditeur est la spec visuelle du ring. Palette encre actuelle : `PALETTE` dans `app/web/src/components/SelectionActionBar.tsx` (l. 42).

## Tasks & Acceptance

**Execution:**
- [ ] `app/server/realtime.ts` -- motif `presence.cursor {x,y}` validé (nombres finis), buffer « dernière position par userId » par room, flush UNIQUE agrégat `presence.cursors` par fenêtre ~100 ms (`PRESENCE_FLUSH_MS`) avec `colorIndex = userId mod n` déterministe ; chaque destinataire reçoit la variante sans sa propre ligne ; `leave()` retire le curseur et re-flush ; au grant, annonce additionnelle `edit.reserved {elementId, pseudo}` aux autres -- AD-6/REQ-10a-b/REQ-12a
- [ ] `app/web/src/presence.ts` -- section pure « curseurs » : `CURSOR_TIMEOUT_MS = 5000`, garde d'émission delta (rien si inchangé), merge daté de l'agrégat, purge `>= timeout` testable hors DOM ; export `CURSOR_COLORS` (les 20 teintes épinglées en Design Notes) — la taille pinne le `userId mod 20` serveur -- REQ-10c/REQ-11
- [ ] `app/web/src/views/CanvasBoard.tsx` -- emission rAF-coalescée du pointeur monde (une fois par frame avec mouvement, delta) sur le calque conteneur existant ; dispatch `presence.cursors` → état React + purge périodique 5 s ; calque curseurs dans `.world` en coordonnées monde avec compensation d'échelle via variable CSS posée par `applyViewport()` ; registre receveur `reservedBy` alimenté par `edit.reserved`/`edit.released` (+ nettoyages `resource.changed` deleted, reset/déconnexion), anneau + nom rendus sur l'emplacement -- REQ-10→12b
- [ ] `app/web/src/styles.css` + `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- classes `.remote-cursor` (glyph pointeur couleur avatar + pastille pseudo `{typography.ui-sm}`) et `.edit-ring` (contour 2 px `{colors.primary}`, offset) + puce nom de l'éditeur ; token `presence-palette` (les 20 hex) consigné dans la section colors de DESIGN.md -- REQ-10c/EXPERIENCE.md
- [ ] `app/web/tests/presence.test.ts` -- garde delta, merge daté d'agrégat, expiration ≥ 5 s exacte et purge idempotente ; taille palette pinée à 20 (dérive client↔serveur impossible) -- matrice REQ-10a/b-c/REQ-11
- [ ] `app/server/tests/realtime.test.ts` -- trois sockets : rafale de curseurs → UN agrégat par fenêtre reçu par chaque autre, ligne expéditeur exclue, pseudo+colorIndex présents ; payload malformé ignoré sans tuer la connexion ; fermeture socket du porteur → curseur retiré (re-flush) ; `edit.reserved` vu par les autres au grant puis anneau levé via `edit.released` existant à la libération -- matrice REQ-10b/REQ-12a/b

**Acceptance Criteria:**
- OKR-1 (mesure directe) : deux navigateurs sur le même board voient chacun bouger en direct le curseur nommé de l'autre, avec expiration après 5 s d'inactivité — vérification manuelle ci-dessous.
- REQ-12a/b : WHEN la réservation d'un élément est accordée puis libérée (y compris par coupure INV-1c), THEN les autres clients shall afficher puis retirer l'anneau nommé sans rechargement ni ghost.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

- **Exclusion de l'expéditeur côté serveur, doctrine S1 :** `/api/me` n'expose que `pseudo` (pas d'userId client) ; à chaque flush, chaque connexion reçoit donc la variante de l'agrégat sans SA ligne — même principe que le relais drag brut (`sendToBoard(except)`), « l'expéditeur ne se voit jamais » au niveau socket. Un message agrégé par fenêtre PAR destinataire : pas de tempête N×N, un seul format `presence.cursors` côté client (remplacement d'état complet, pas de merge incrémental). Coût borné : ≤ 20 membres × quelques octets × 10 Hz sur LAN (budget arch AD-6).
- **Motif additif `edit.reserved` :** la table de contrat arch liste `edit.released` (« ring retiré chez les autres ») sans motif d'apparition ; l'annonce au grant est le mécanisme symétrique minimal et sûr — « tout motif inconnu est ignoré des deux côtés » protège le déploiement mixte. À recopier dans la table de contrat arch (note au demandeur, hors build — les docs d'arch ne se modifient pas en build).
- **Palette présence « comme Miro », 20 teintes (demandeur 2026-12-10) :** aucune valeur hex d'avatars Miro n'est documentée publiquement (auto-générées — community.miro.com/ask-the-community-45/username-color-24021) ; on calque le REGISTRE : 20 teintes vives, hautement distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyph pour les claires), disjointes des 6 encres du board. Set épinglé dans `CURSOR_COLORS` (presence.ts) + token `presence-palette` consigné dans DESIGN.md ; affectation serveur déterministe `userId mod 20`, test pinne la taille à 20. Au-delà de 20 simultanés les teintes se réutilisent — la pastille pseudo nommée lève toute ambiguïté (Miro fait pareil). Pas de stockage, pas de table avatars en base (AD-6/AD-2).
- **Rendu curseurs :** calque DOM dans `.world` en coordonnées monde comme la preview drag ; glyph flèche simple rempli avec la couleur avatar + pastille pseudo. Taille écran constante malgré le zoom via `transform: scale(var(--cursor-inv-scale))`, variable posée en mutation directe par `applyViewport()` (aucun re-render React par frame — doctrine peinture GPU). Émission : rAF-coalescé sur les pointermove du conteneur existant, gated par la garde delta pure.
- **Anneau :** contour via classe CSS sur le div élément existant (`outline: 2px solid var(--color-primary)` + offset) plus une puce nom ancrée au bord haut de l'emplacement — aucun recalage géométrique ; la sélection et les verrous E02 restent inchangés (lisibilité additive).

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur TS
- `cd app && node --import tsx --test server/tests/realtime.test.ts web/tests/presence.test.ts` -- expected: matrice S1 inchangée + nouveaux tests curseurs/anneau verts
- `cd app && npm test` -- expected: suite E01/E02 complète inchangée + nouveaux tests
- `cd app && npm run build` -- expected: bundle SPA OK

**Manual checks (if no CLI):**
- Deux navigateurs connectés au même board : chaque éditeur voit le curseur nommé de l'autre bouger en direct ; l'arrêt du pointeur fait disparaître le curseur après ~5 s ; un geste d'édition réservé affiche l'anneau `{colors.primary}` + nom chez l'autre, retiré à la libération et à la coupure réseau (ligne Verify du story).

================================================================
SECTION 2 — CONTEXT: arch-epic-e03.md (contrats techniques AD-1..AD-6)
================================================================
---
title: "E03 — Temps réel d'équipe"
template: arch-epic
version: 1.1.0
status: final
created: '2026-12-10'
updated: '2026-12-10'
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

# E03 — Temps réel d'équipe

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine) — CAP-3, INV-1a/b/c, décisions demandeur
- [Codebase grounding](#codebase-grounding) — Express 5, node:sqlite, coutures dispo
- [Story seam contracts](#story-seam-contracts) — motifs WS, REST ajouté, module pur `presence.ts`
- [Data schema and migrations](#data-schema-and-migrations) — comments/mentions/notifications ; réservations jamais en base
- [Component and state flows](#component-and-state-flows) — réservation, drag live, commentaire+mention
- [Invariants and decisions](#invariants-and-decisions) — AD-1 à AD-6
- [Stack](#stack) — ws pinned ; zéro dépendance Graph
- [Spine impact and deferred](#spine-impact-and-deferred)
- [Open questions](#open-questions)

## Context and inherited spine

Aucun `arch-spine` parent n'existe pour ce repo : le paradigme compact est établi en place ci-dessous (mono-processus, serveur Express unique). Source portante : [PRD whiteboard-planning](../../prd-whiteboard-planning/prd-whiteboard-planning.md) — capacité **CAP-3 (Collaboration temps réel)**, invariants **INV-1a réservation à l'édition**, **INV-1b refus du second éditeur**, **INV-1c libération à la coupure**, OKR visés : **OKR-1** et **OKR-2** (bande Passable : « recopier une semaine réelle »). Budget de charge énoncé par le PRD : ~20 éditeurs simultanés, contention réduite par l'exclusion même.

Décisions demandeur 2026-12-10 (session arch E03) :
- **Hébergement** : outil interne sans accès internet public ; aujourd'hui machine personnelle du demandeur, à héberger plus tard sur le réseau d'entreprise accessible par VPN. Aucune hypothèse de reverse proxy HTTPS ne sera encodée — la couche transport reste configurable.
- **@mentions** : le demandeur attendait « un mail et un Teams » — voir Open questions (tension réseau interne vs egress).
- **Drag live** : les déplacements sont visibles en direct à chaque frame pendant le drag d'un éditeur.

Spines UX ([EXPERIENCE.md](../../ux-designs/ux-miro-2026-12-08/EXPERIENCE.md), [DESIGN.md](../../ux-designs/ux-miro-2026-12-08/DESIGN.md)) : emplacement d'édition réservé (« Anneau {colors.primary} + curseur/nom de l'éditeur » — State Patterns) ; segment Commentaire de la tool-rail et du menu ⋮ grisés « bientôt » en attente d'E03.

## Codebase grounding

Inspecté le 2026-12-10 (commit `903342c`) :

- **Serveur** (`app/server/`) : Express 5 + TypeScript via tsx. `db.ts` — **node:sqlite** intégré (`DatabaseSync`, API synchrone), tables `users`, `sessions` (cookie httpOnly `sid`, token aléatoire, 30 jours), `boards`, `elements` ; migrations additives idempotentes via le helper `migrate()` (PRAGMA table_info + ALTER TABLE) — pattern réutilisable tel quel pour E03. Fichier DB : `DB_PATH ?? app/data/app.db`.
- **Auth** : `requireAuth(req,res)` renvoie `{id, pseudo}` ou 401 nommé ; sessions en base — une connexion WS peut authentifier via le même cookie sans nouveau mécanisme.
- **Éléments** (`elements-routes.ts`) : GET/POST `/api/boards/:boardId/elements`, PATCH/DELETE `/api/elements/:id` ; verrous persistants E02 appliqués serveur (`refusesProtected()` → 403 avec pseudo du poseur, INV-2) ; chaque mutation appelle `touchBoard()`. **Aucun code push/SSE/WebSocket n'existe** — rien à migrer.
- **Démarrage** : `index.ts` fait `app.listen(PORT ?? 3000)` ; le harnais de test (`tests/helpers.ts`) monte déjà `http.createServer(app)` sur un port éphémère + sqlite mkdtemp — couture disponible pour attacher un serveur WS sans modifier les routes.
- **Client** : état des éléments en React local dans `CanvasBoard.tsx` (fetch unique au montage, `patchAndReplace()` par mutation, `refreshElements()` comme seul resync) ; drag groupé E02/S6 déjà optimiste en local (`planGroupDrag`, commit à l'arrivée via PATCH séquentiels) — la diffusion live s'y branchera sans toucher au moteur canvas gelé (INV-1 rechrome). Aucun polling ni timer de rafraîchissement n'existe aujourd'hui.
- **Tests** : `node:test` purs côté web (`selection.ts`, `viewport.ts`) ; client fetch à cookie jar pour les routes serveur.

## Story seam contracts

Toutes les coutures internes à l'épopée — pas de `contract.yaml` : rien n'est consommé hors du repo. Le contrat machine vit ici, dans ce doc.

### Transport et enveloppe
- Endpoint : `GET /boards/:boardId/ws` (upgrade WebSocket sur le même port HTTP). Authentification par le cookie de session existant (`sid`) vérifié à l'upgrade via `getSessionUser` ; refus → fermeture nommée 4401 « Non authentifié. ».
- Enveloppe JSON `{ "type": <motif>, ...champs }` ; les motifs sont listés ci-dessous — tout motif inconnu est ignoré des deux côtés (extensibilité sans versionnage en v1).

### Client → serveur
| Motif | Champs | Sens |
|---|---|---|
| `presence.cursor` | `x`, `y` (coordonnées monde) | Position du pointeur — éphémère, jamais persistée ; cadence client bornée à une frame animée avec delta depuis l'envoi précédent |
| `drag.start` / `drag.move` / `drag.end` | `moves: [{id, x, y}]` (le porteur envoie ses éléments réservés) | Prévisualisation live du drag — relais brut aux participants de la room ; `drag.end` précède le commit REST |
| `edit.reserve` | `elementIds: [string]` | Demande de réservation d'édition par lot ; réponse `edit.granted` / `edit.denied` par élément |
| `edit.release` | `elementIds: [string]` | Libération explicite en fin de geste |

### Serveur → client (room = un board)
| Motif | Champs | Sens |
|---|---|---|
| `presence.cursors` | `users: [{userId, pseudo, colorIndex, x, y}]` | Agrégat des curseurs de la room — un seul message par flush serveur (~10 Hz), expéditeur exclu |
| `drag.frame` / `drag.end.remote` | mêmes champs que l'émission ; + `pseudo` porteur | Relai live du drag émetteur ; les receveurs peignent une prévisualisation sans toucher à leur state persisté |
| `edit.granted` / `edit.denied` | `{elementId, holder?}` | Accord de réservation ; refus porte le pseudo du détenteur (INV-1b) — toast nommé côté demandeur |
| `edit.released` | `{elementId, byPseudo}` | Ring d'édition retiré chez les autres clients |
| `resource.changed` | `{action: 'created'|'updated'|'deleted', element?|id}` | Émis par le serveur après toute mutation REST d'élément réussie (les mutateurs existants `elements-routes.ts`) ; expéditeur exclu, receveurs appliquent le DTO serveur tel quel |
| `comment.created` / `comment.deleted` | DTO complet / `{id}` | Même doctrine : resync live des commentaires après commit REST |

### REST ajouté (persistance — la vérité reste le serveur)
- `POST/GET/DELETE /api/boards/:boardId/comments` (une réponse se crée par POST avec le `parentId` de sa racine ; l'édition d'un commentaire publié n'est pas au périmètre v1) ; validations bornées nommées comme les payloads textes existants (`MAX_COMMENT_LENGTH = 2000`, mention inconnue listée dans la réponse — voir AD-4).
- `GET /api/notifications?unread=1` + `POST /api/notifications/read` (marquage) — alimente la cloche.

### Pure module web (testable hors DOM)
- `web/src/presence.ts` : agrégation/delta des curseurs, fusion des frames de drag par fenêtre d'envoi, règles d'écho (expéditeur exclu), état de réservation local (`reservedBy`, `me`) — le test unitaire suit la doctrine `selection.ts`.

## Data schema and migrations

Additif et idempotent via le helper `migrate()` existant de `db.ts` (pattern documenté réutilisable). Aucune table supprimée, aucune colonne modifiée.

| Table | Colonnes | Notes |
|---|---|---|
| `comments` | `id TEXT PK`, `board_id FK boards`, `parent_id FK comments NULL` (fil plat : racine ou réponse), `author_id FK users`, `x REAL`, `y REAL` (position monde de l'épingle — racine uniquement ; les réponses héritent de la position de leur racine), `body TEXT NOT NULL`, `created_at` | Épingles libres façon Miro (décision demandeur 2026-12-10) ; index `(board_id, parent_id)` |
| `mentions` | `id INTEGER PK AUTOINCREMENT`, `comment_id FK comments`, `user_id FK users`, unique `(comment_id, user_id)` | Détachée du texte : la liste des destinataires d'une mention est une donnée, pas un parse à relire |
| `notifications` | `id TEXT PK`, `user_id FK users`, `kind CHECK IN ('mention')`, `comment_id FK comments NULL`, `created_at`, `read_at NULL` | Canal in-app toujours actif (AD-5) ; index `(user_id, read_at)` pour le compteur de la cloche |

**Réservations : jamais en base.** Registre en mémoire du processus seul (`Map<elementId, {userId, pseudo, connection}>`) — voir AD-2. Un redémarrage serveur vide les réservations : c'est exactement le comportement INV-1c voulu (aucun verrou fantôme après crash).

Rollback : tables additives sans contrainte sur l'existant ; les rejeter en base ne casse aucune route E01/E02.

## Component and state flows

### Cycle de vie d'une réservation (INV-1a → 1c)

```mermaid
stateDiagram-v2
    [*] --> Libre
    Libre --> ReservéParMoi : edit.reserve accordé (drag, édition texte)
    ReservéParMoi --> Libre : geste fini (edit.release) ou commit REST terminé
    Libre --> Refusé : edit.reserve → détenteur = autre membre
    Refusé --> Libre : toast nommé « Élément en cours d'édition par {pseudo}. » affiché ; geste annulé côté demandeur
    ReservéParMoi --> Libre : coupure connexion — fermeture WS, libération immédiate (INV-1c)
```

### Drag live en direct à chaque frame (décision demandeur)

```mermaid
sequenceDiagram
    participant A as Éditeur A (porteur)
    participant S as Serveur (room board X)
    participant B as Clients B, C…
    A->>S : edit.reserve [éléments déverrouillés du plan]
    S-->>A : granted (+ denied nommés s'il y en a — geste réduit au sous-ensemble accordé)
    loop chaque frame animée avec mouvement
        A->>S : drag.move {moves:[{id,x,y}]} (delta depuis dernier envoi)
        S-->>B : relai brut drag.frame (+pseudo porteur) → prévisualisation peinte sans persisté local
    end
    A->>S : drag.end
    A->>A : commit REST existant (PATCH séquentiels, refus → rollback E02/S6)
    S-->>B : resource.changed par commit réussi (vérité serveur)
    B->>B : prévisualisation remplacée par le DTO ; rings retirés via edit.released
```

Panne : coupure de A pendant le drag → fermeture WS → réservations libérées (INV-1c) et `drag.end` jamais reçu : les receveurs expirent la prévisualisation au bout d'un délai borne (`DRAG_PREVIEW_TIMEOUT_MS = 3000`) — pas de bloc fantôme figé à mi-chemin.

### Commentaire + @mention

```mermaid
sequenceDiagram
    participant A as Auteur
    participant S as Serveur
    participant M as Mentionnés (B, C…)
    A->>S : POST commentaires (épinglé x,y ; corps avec « @pseudo »)
    S->>S : valide le corps ≤ 2000 ; résout les @pseudo existants (ignore case) → lignes mentions
    S-->>M : ligne notifications pour chaque mentionné + cloche incrémente
    S-->>A : comment.created (DTO + fils) — épingle apparaît live chez tous
    S-)S : Notifier.dispatch (async, best-effort)
    Note over S : mail/Teams Graph si configurés ; échec → log nommé, jamais muet ni bloquant (AD-5)
```

### Composants
- Serveur : `realtime.ts` (upgrade WS, rooms, registre de réservations en mémoire, relais) branché sur le même `http.Server` que les tests ; routes commentaires/notifications dans la famille existante `elements-routes.ts` ; `notifier.ts` = seam d'adaptateurs (in-app toujours, Graph Office 365 configurable).
- Client : `presence.ts` pur (delta/agrégation/écho/réservations) + hook de connexion WS unique par board dans `CanvasBoard.tsx`, qui injecte les événements dans l'état éléments existant (`setElements`) sans toucher au moteur canvas ni à `viewport.ts` ; cloche dans le chrome existant, épingle Commentaire = dégrisage du segment rail réservé S4.

## Invariants and decisions

### AD-1 — WebSocket par room board sur le mono-processus existant
- **Binds:** `server/realtime.ts`, `index.ts` (attach upgrade), client hook de connexion.
- **Prevents:** broker externe, Redis, service de sync distribué — machinerie non demandée pour ~20 éditeurs en VPN interne ; polling de remplacement.
- **Rule:** Un seul processus Express détient la DB node:sqlite et les rooms WS. Le serveur `ws` s'attache au même port HTTP (l'upgrade est dérivé du `http.Server` rendu par l'app, y compris dans le harnais de test). L'authentification réutilise la session cookie existante ; une upgrade sans session ferme avec 4401 nommé.
- **Why:** budget PRD ~20 éditeurs simultanés ; le nœud monotâche + SQLite synchrone tient cette charge sur LAN/VPN sans état partagé.

### AD-2 — Réservations d'édition explicites, registre en mémoire uniquement
- **Binds:** motifs `edit.reserve/release/granted/denied/released`, geste drag et édition texte côté client.
- **Prevents:** verrous persistants fantômes après crash (contraire à INV-1c) ; confusion avec les verrous E02 qui restent une donnée board distincte.
- **Rule:** WHEN un membre débute un geste qui mute un élément, THEN le client demande la réservation par lot avant mutation. IF un élément est déjà réservé à un autre, THEN le serveur refuse et nomme le détenteur (INV-1b). WHILE la connexion du porteur tombe, THEN le registre libère l'élément immédiatement (INV-1c).
- **Why:** « libéré dans les secondes » se tient par fermeture de socket — zéro TTL à régler.

### AD-3 — REST reste la vérité ; le live est un calque éphémère
- **Binds:** mutateurs `elements-routes.ts` (broadcast `resource.changed` après succès), prévisualisations drag, module pur `presence.ts`.
- **Prevents:** double source de vérité ; réécriture du commit E02/S6 (« premier refus → arrêt », rollback local) déjà testé.
- **Rule:** le client publie ses frames de drag à chaque frame animée avec mouvement (delta depuis l'envoi précédent) ; toute persistance passe par les PATCH existants, et seul le DTO serveur est appliqué comme état final (`resource.changed`, expéditeur exclu).

### AD-4 — Commentaires = épingles libres au board, fils plats d'un niveau
- **Binds:** tables `comments`/`mentions`, routes commentaires, épingle rail Commentaire.
- **Prevents:** attachage élément par élément en v1 (report assumé décision demandeur 2026-12-10) ; imbrication infinie de fils.
- **Rule:** une réponse porte la même position monde que sa racine. Le corps est borné à 2000 caractères comme les textes E02. Une mention ne vaut que pour un pseudo existant (ignore case) ; un pseudo inconnu n'est pas stocké et la réponse de création le liste dans `ignoredMentions`.

### AD-5 — Notifications : canal in-app permanent, canaux externes Office 365 par seam configurable
- **Binds:** table `notifications`, seam `notifier.ts`, variables d'env Graph.
- **Prevents:** blocage d'E03 sur l'infra inconnue ; échec de notification muet (ELN héritée).
- **Rule:** toute mention crée une ligne notification in-app. Si la configuration Graph est absente, le sender externe se désactive et l'in-app suffit. IF un envoi externe échoue, THEN le serveur journalise le refus nommé, sans relance automatique et sans blocage de la requête déclenchante.
- **Why:** SMTP basique Office 365 est désactivé par défaut fin décembre 2026 ([Exchange Team](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)) — Graph (`Mail.Send` + messages Teams, vérifié [permissions Microsoft Graph](https://learn.microsoft.com/en-us/graph/permissions-reference)) est le seul chemin ; il exige une app-registration Azure et une egress sortante — prérequis d'infra, pas de design (Open questions).

### AD-6 — Présence éphémère agrégée côté serveur
- **Binds:** motifs `presence.cursor(s)`, rendu des curseurs clients.
- **Prevents:** tempête N×N de messages curseur ; toute persistance de positions de pointeur.
- **Rule:** le client envoie sa position au plus une fois par frame animée avec mouvement ; le serveur fusionne les positions d'une room et diffuse UN message agrégé par fenêtre ~100 ms, expéditeur exclu. Les curseurs s'affichent en permanence (décision demandeur 2026-12-10) — toute position non rafraîchie depuis > 5 s disparaît du rendu.

Vérification OKR/INV : AD-1..AD-6 respectent INV-1a/b/c par construction et préservent INV-2 (verrous E02 intacts, refus nommés) ; charge ~20 éditeurs × frames de drag throttlées delta = quelques Ko/s sur LAN — dans les bandes OKR-1/OKR-2 Passable.

## Stack

Nouvelle dépendance pinned (versions vérifiées le 2026-12-10 via npm) :

| Name | Version |
|---|---|
| ws | 8.23.2 |
| @types/ws (dev) | 8.18.2 |

Le sender Graph Office 365 n'introduit AUCUNE dépendance : `fetch` natif Node + OAuth client-credentials (jeton tenant-scoped en mémoire). `nodemailer`/SMTP écarté — auth basique désactivée par défaut sur Exchange Online fin décembre 2026 (AD-5).

## Spine impact and deferred

Aucun `arch-spine` parent : rien à enregistrer. Différé au niveau inférieur (`bmad-build` contre le code à chaque story) :
- Rendu des curseurs (calque DOM vs canvas, perf 20 pointeurs), couleur d'avatar déterministe, forme de la cloche et du badge non-lus — habillage UI selon DESIGN.md/EXPERIENCE.md au build ;
- Dégrisage effectif du segment Commentaire rail/menu ⋮ (emplacements réservés S4) ;
- Découpe en stories et ordre (Sofia) — ce doc fournit les contrats, pas le plan de tickets ;
- Attachage des commentaires aux éléments (extension actée plus tard, AD-4).

## Open questions

1. **Activation mail/Teams Graph** — owner : demandeur + admin firme, à la première machine d'hébergement connue. Il faut : app-registration Azure (Mail.Send application + capacité Teams message), admin consent du tenant, règle egress sortante vers les endpoints Microsoft depuis l'hôte d'hébergement, et l'URL publique de l'app pour les liens profonds des mails (`PUBLIC_BASE_URL`). Revisit condition : décision d'hébergement prise. Le seam AD-5 rend cette question non bloquante pour aucune story.
2. **[ASSUMPTION: borne 2000 caractères pour un commentaire]** — calquée sur la famille MAX_TEXT_LENGTH E02 mais sans source PRD ; à corriger si le demandeur veut plus long.

================================================================
SECTION 3 — CONTEXT: EXPERIENCE.md (State Patterns « Édition en cours »)
================================================================
---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-09
---

## Foundation

Web applicatif **desktop/laptop d'abord** (session unique par onglet, hash-routes existantes conservées : `#/`, `#/board/{id}`). L'identité visuelle vit dans [`DESIGN.md`](./DESIGN.md) — tokens `{colors.*}`, `{typography.*}`, pilules flottantes `pill-floating` ; cette spine ne redéfinit que le comportemental. Aucune système de composants externe aujourd'hui (CSS maison, React 19) : les spec visuelles de DESIGN.md.Components sont la cible à atteindre, l'existant E02 est la base à rechromer, pas à réécrire (le moteur canvas GPU — `.world` transformée, coordonnées monde, zoom molette au pointeur 25–400 % — est gelé et inchangé).

Exclusions produit assumées, héritées du PRD et confirmées par le demandeur : **aucun outil IA** (pas de « Par quoi on commence ? », pas de questions en langage naturel dans la recherche, pas de Sidekicks), **ni Marketplace/intégrations tiers**, ni médias vidéo/audios. Toute surface qui tenterait ces contours est hors contrat.

## Information Architecture

```
Auth (connexion / inscription — comptes maison pseudo+mot de passe)
  └─ Accueil  #/            ← titre d'accueil, recherche, « Commencer de zéro », tableaux récents
       ├─ [drawer] Panneau latéral   (Accueil · Favoris* · Rechercher* · compte → menu profil → déconnexion)
       └─ Board    #/board/{id}      ← canvas plein cadre + chrome flottant
```

| Surface | Atteinte depuis | Rôle |
|---|---|---|
| Auth — Connexion / Inscription | Ouverture sans session ; sortie du menu profil | Une carte centrée sur `{colors.surface-page}`, tab Connexion/Inscription, messages d'erreur explicites (ACC-3 : jamais détailler un échec de connexion) |
| Accueil | Après auth ; « Accueil » dans le drawer | Salutation serif `{typography.greeting}` (« Belle soirée, {pseudo} ») · recherche (voir Voice below — pas de question IA) · carrousel « Commencer de zéro » · tableau « Revenir aux éléments récents » avec bascule liste/tuiles, colonnes Nom (+ Modifié par), Dernière ouvert |
| Drawer panneau latéral | ☰ dans la pilule du board ; burger accueil | 280 px en drawer au-dessus du contenu (ferme Échap/clic-hors) : entrées nav + compte en bas → menu **Profil** · **Se déconnecter**. *Entrées « Favoris », « Parcourir », « Espaces » de la capture Miro écartées : v1 = Accueil / Mes tableaux / Rechercher (minimalisme confirmé par le demandeur, 2026-12-08) — l'équipe de 20 n'a pas besoin d'espaces imbriqués* |
| Board — canvas + chrome | Ligne du tableau récents ; lien direct | Voir la section dédiée ci-dessous |

Le menu « ⋮ » de la pilule du board ouvre le contexte tableau, calqué sur la capture `imports/menu-tableau-preferences-undo-reference.png` mais élagué au périmètre : **Renommer** (édition inline du nom), **Préférences** (thème **Clair / Sombre**, grille visible/cachée, densité) ; hors périmètre v1 : états, écrans interactifs, attribution de statut. Undo/Rétablir restent visibles ici ET en bas de tool-rail avec leurs raccourcis (`Ctrl+Z` / `Ctrl+Y`) — portés par E04 (voir Interaction Primitives).

Les **templates proposés** (carrousel « Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set) : première carte « Créer un tableau vierge », puis des templates internes dont **« Grille hebdomadaire »** en tête — pré-assemblés en éléments simples sur le canvas, sans aucun format structuré (maximum conforme au PRD). Le premier lot exact s'affine au ticketing.

## Voice and Tone

Microcopy française, verbes concrets, zéro exclamation decorative. Le ton Miro (« Par quoi on commence ? ») est séduisant mais glisse vers l'IA : Mira reste factual et chaleureux sobrement.

| À faire | À éviter |
|---|---|
| « Belle soirée, Gilles » (salutation serif, seule exception lyrique) | « Bien ouais, on retourne travailler ! 🚀 » |
| Refus verrou : « Élément protégé par Cédric — modification refusée » (INV-2 : le poseur est nommé, tel quel depuis E02) | « Action impossible » sans sujet ni auteur |
| « Tableau introuvable. ← Retour à mes tableaux » | Écran 404 technique / vue bloquée |
| Recherche : placeholder « Rechercher un tableau » — tableaux seuls en v1, comme le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959)) ; membres = @mentions E03 | « Rechercher ou poser une question » (contour IA, exclu) |
| Toast réseau : « Position restaurée — la modification n'a pas abouti. » | Silencieux par échec (ELN-1 l'interdit déjà côté code) |

## Component Patterns

Comportements ; le visuel vit dans `DESIGN.md.Components`. Inventaire du chrome, dérivé des captures du demandeur avec les exclusions notées :

| Composant | Emplacement | Règles de comportement |
|---|---|---|
| Pilule titre board | top-left flottante | ☰ ouvre le drawer · nom = édition inline au clic (Entrée valide, Échap annule ; PATCH serveur) · badge « Interne » non cliquable · ⋮ → menu contexte tableau ci-dessus. Le bouton « ← Mes boards » quitte la pilule : la navigation arrière passe par ☰/drawer et le logo (comme Miro), plus de flèche texte |
| Tool-rail gauche | flottante, bord gauche | Haut→bas, segments séparés par filet : **① Sélection** (V — outil par défaut permanent) · **② Modèles/templates** (popover léger ; v1 acté — « tableau vierge » en première carte puis templates internes dont « Grille hebdomadaire », voir Information Architecture) · **③ Texte** (T) · **④ Formes et lignes** (popover rectangle / ellipse / losange — périmètre E02 ; flèches et lignes = candidate ultérieure, hors v1) · **⑤ Cadre** — regroupe visuellement des éléments : cadre délimité + titre court, regroupement simple non imbriqué en v1 (profondeur d'implémentation à fixer au ticketing) · **⑥ Image (autocollant)** → panneau recherche images libres de droits · **⑦ Commentaire** (E03 — réservé grisé « bientôt » tant qu'E03 n'est pas livré). Segment bas séparé : **Undo / Redo** — visibles mais grisés « bientôt (E04) » jusqu'à la livraison de l'historique, puis actifs. *Exclus définitivement : Formats et flux IA, stylo/pen, emojis & gif, médias, intégrations.* |
| Outils persistants | global board | Contrairement à l'existant (outil consommé au 1er clic), un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le geste Miro. Clic suivant = poser un autre élément du même type |
| Barre d'actions contextuelle | ancrée près de l'élément sélectionné | Apparaît au-dessus de la sélection (sous si near-edge) : swatches palette encre+6, verrouiller / protéger (nom du poseur affiché), supprimer. Se replie sur une pastille « ⋯ » si écran étroit. Multi-sélection (actée) : mêmes actions appliquées au groupe — couleur, verrou, suppression |
| Contrôles zoom | bottom-right flottante | − · % cliquable (menu : 25/50/100/200/400) · + · ajuster-au-contenu et « zoom sur la sélection ». Molette = zoom au pointeur (gelé E01, inchangé) |
| Panneau recherche images | drawer droit 320 px | Comportement IMG-1 conservé (requête → grille Pixabay → clic posage) ; améliorations : posage **au clic dans le panneau** conservé mais l'image arrive au centre du viewport visible avec jitter (existant, OK) ; ajout depuis URL écarté (upload hors périmètre PRD) |
| Toasts refus/erreur | bas-canvas centré | Refus INV-2 et ELN-1 affichés tels quels, nommant le poseur ; variante danger `DESIGN.md`. Jamais d'échec muet (déjà garanti côté code E02 — conservé) |

## State Patterns

| État | Surface | Traitement |
|---|---|---|
| Chargement accueil / board | global | Skeletons sobres aux couleurs `{colors.surface-sunken}` (lignes du tableau, pilule+tool-rail en gris) — jamais de spinner centré seul ; le canvas charge vide puis peuplé |
| Accueil sans board | Accueil | Écran vide serif : « Rien pour l'instant. » + une seule action « Créer un tableau vierge ». Pas d'illustration bruyante |
| Board 404 / supprimé (BRD-2) | Board | Carte propre « Tableau introuvable » + retour accueil — conservé de l'existant, re-charté |
| Éléments en cours de chargement | Canvas | Le chrome (pilule, rail, zoom) est **immédiatement interactif** ; le canvas affiche la grille puis les éléments — aucun état bloqué |
| Refus serveur (INV-1b/INV-2, ELN-1) | Toast + rollback | Message nommé → l'élément revient visuellement à son état serveur (existant E02 : conservé tel quel, c'est un acquis de parité) |
| Hors-ligne / réseau coupé | global | Bandeau pilule haut-centre ambre `{colors.badge-soft-bg}` « Hors connexion — vos actions reprendront au retour » ; le canvas reste navigable (pan/zoom sont locaux) |
| Verrous | Élément + barre contexte | Badge cadenas `lock-simple` / bouclier `lock-protected` sur l'élément ; drag ou double-clic refusé → toast nommé ; la sélection reste toujours autorisée (matrice E02, inchangée) |
| Édition en cours (futur E03) | Élément | Anneau `{colors.primary}` + curseur/nom de l'éditeur (INV-1a/b) — la spine réserve le emplacement visuel dès maintenant pour que E03 se greffe sans refonte |

## Interaction Primitives

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Renégociation demandeur 2026-12-09 : le drag gauche sur le fond quitte le pan pour tracer la box de sélection — parité Miro d'origine. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris — gestes principaux de navigation depuis la renégociation 2026-12-09. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — livrée (story `backlog/story-multi-selection-canvas`, implémentée + testée, validation demandeur en attente) : clic gauche + glisse sur le fond trace une box de sélection contour bleu foncé / intérieur bleu clair qui capture tout élément traversé ou contenu dans le rectangle ; la box remplace la sélection au relâcher (parité Miro), `Maj+clic` ajoute/retire un à un ; drag groupé des éléments sélectionnés — les verrous restent en place avec toast nommé. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable).
- **Redimensionnement** — acté par le demandeur (2026-12-08) : poignées aux coins de la sélection ; texte auto-largeur conservé, formes/images redimensionnables par glisse de coin ; Alt = proportions verrouillées. *Même renégociation de scope au ticketing.*
- **Undo / Redo** — portage acté par le demandeur (2026-12-08) : c'est **E04, Historique & restauration**, qui porte l'implémentation. D'ici là, boutons rail/menu ⋮ et raccourcis `Ctrl+Z`/`Ctrl+Y` affichés grisés « bientôt » ; une fois E04 livré, le geste se comporte comme celui de Miro.
- **Raccourcis clavier board** : V sélection · T texte · R rectangle / O ellipse / D losange · Suppr suppression (existant) · Échap = désarme outil, ferme panneaux, désélectionne (ordre décroissant comme Miro) · `Ctrl+A` tout sélectionner.
- **Tactile/multitouch** : écarté — confirmé non nécessaire par le demandeur (2026-12-08) ; l'équipe travaille sur poste. Le code actuel ignore le multi-pointeur par design, on le laisse ainsi.

**Clavier global :** `/` focuse le champ de recherche de l'accueil, Entrée ouvre le premier résultat (pas de palette/commande en v1) ; Tab suit l'ordre de lecture partout.

## Accessibility Floor

Comportemental (contraste et tokens vivent dans DESIGN.md) : cible **WCAG 2.2 AA** sur chrome et contrôles — atteignable avec les tokens actuels `{colors.ink}`/`{colors.primary}` ; la grille canvas et le jaune badge restent sous contrôle de ratio car non porteurs d'information seule (le verrou protégé est aussi nommé textuellement dans sa barre/toast). Focus visible `{colors.primary}` partout, y compris sur éléments du canvas — le Tab-y focus un élément revient à le sélectionner (v1). Toasts et refus en `aria-live=polite` (déjà le cas zoom/lock en E02 — étendu aux confirmations). Rôles `toolbar` conservés ; menus ⋮ = popovers fermés par Échap avec restitution du focus.

## Responsive & Platform

| Breakpoint | Comportement chrome |
|---|---|
| ≥ 1280 px | Chrome complet : drawer accessible, tool-rail étiquetée au hover (tooltips), barre contextuelle complète |
| 1024–1279 px | Tool-rail icônes seules resserrées ; panneau image en overlay plein écran plutôt que colonne |
| < 1024 px | Non vise — Mira est un outil poste de travail (tactile écarté, décision demandeur) ; en dessous, simple dégradation consultative sans garantie |

## Inspiration & Anti-patterns

- **Lifté de Miro (références du demandeur) :** le chrome flottant plein cadre ; pilule titre top-left + tool-rail gauche + zoom bottom-right ; drawer latéral avec compte en bas ; accueil salutation-serif + carrousel templates + tableau des récents ; outils persistants jusqu'Échap ; undo/redo au bas du rail et via `Ctrl+Z/Y`.
- **Conservé de l'existant E01/E02 (acquis, ne pas régresser) :** zoom molette au pointeur 25–400 %, fond pointillé/grille qui suit le viewport, double-clic → texte ici, refus nommés INV-1/INV-2 avec rollback visuel ELN-1, jamais de vue bloquée.
- **Rejeté — IA sous quelque forme que ce soit** (question en langage naturel, generateurs, sidekick) : hors périmètre PRD et exclusion explicite du demandeur ; la recherche ne reste que tableaux/membres.
- **Rejeté — Marketplace, intégrations tierces, médias vidéo/audio** : idem (hors-périmètre PRD).
- **Rejeté — structures natives lourdes** (Tables, Timeline/Gantt gérés comme objets) : le PRD exclut les formats structurés ; la grille hebdo reste dessinée à main nue sur canvas libre `[NOTE]` un template « Grille hebdomadaire » pré-assemblé en éléments est le maximum autorisé sans renégociation.

## Key Flows

### Flow 1 — La semaine ordinaire (UJ-A du PRD, protagonistes : Cédric le manager puis l'équipe)

1. Cédric ouvre Mira ; accueil : « Belle soirée, Cédric », tableau « Revenir aux éléments récents » en tête avec *Daily DEP*.
2. Il clique la ligne — chrome flottant apparaît sur canvas vierge ; il arme Formes → rectangle et trace au clic-glissé les colonnes Lundi→Vendredi de sa grid (drag-to-size), puis ajuste un bloc d'un drag de poignée.
3. Il double-clique le fond : un curseur texte surgit, il tape « CÉDRIC », choisit sa couleur d'encre dans la barre contextuelle ancrée au-dessus du bloc, arme le bouclier → **protégé** sur les blocs figés.
4. Pendant ce temps, Sam arme Texte (T) et pose ses missions colorées sur sa ligne ; l'outil reste armé, elle enchaîne les posages sans re-cliquer l'icône — comme chez Miro.
5. **Climax :** la grid entière de la semaine est posée : Cédric zoome à 25 % avec la molette au pointeur pour lire tout le département d'un coup (zoom widget affichant « 25 % »), ajuste un bloc mal placé d'un drag, `Ctrl+Z` annule un mot mal frappé. Personne n'a ouvert Miro ; chaque geste quotidien est le geste attendu.

Défaillance : Sam tente de déplacer un bloc protégé → toast « Élément protégé par Cédric — modification refusée », le bloc reste intact (INV-2) ; réseau coupé pendant son drag → retour visuel à la position serveur + toast (ELN-1).

### Flow 2 — Le rattrapage (UJ-C du PRD, protagoniste : Sam après une fausse manœuvre) `[surface E04 — conçue maintenant, livrée plus tard]`

1. Sam sélectionne trop d'éléments et supprime par erreur plusieurs blocs.
2. Menu ⋮ de la pilule → **Historique** (emplacement réservé dès v1 du menu, entrée désactivée « bientôt »).
3. `[E04]` Il choisit la version d'avant dans le temps-ligne des versions, restaure ; les verrous protégés de Cédric reviennent intacts (INV-2), son propre travail d'heures est conservé tant que la version choisie le contient.
4. **Climax :** en quelques clics, le board redevient celui d'avant l'accident — c'est ce filet qui autorise « tout le monde peut supprimer » (PRD).

### Flow 3 — L'atelier d'équipe (UJ-B) `[surface E06/E03 — greffe réservée]`

Pendant un point, on arme Commentaire/vote depuis la tool-rail (entrées « bientôt » → actives en E03/E06) ; les curseurs et avatars des éditeurs apparaissent sur le canvas sans qu'aucune autre surface n'ait à être refondue — l'emplacement visuel est réservé dès maintenant dans State Patterns.

---
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*

================================================================
SECTION 4 — CONTEXT: DESIGN.md (jetons + presence-palette)
================================================================
---
name: Mira
description: Système visuel du whiteboard collaboratif de planning interne (~20 personnes). Posture « même thème que Miro » : chrome flottant sur canvas plein cadre, thèmes clair et sombre (calqués sur Miro), icônes fines monochromes, bleu d'action unique et accent jaune. Références capturées dans imports/ (captures Miro réelles fournies par le demandeur, 2026-12-08).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - imports/accueil-miro-reference.png
  - imports/sidebar-navigation-menu-profil-reference.png
  - imports/board-canvas-chrome-reference.png
  - imports/topbar-pill-board-titre-reference.png
  - imports/menu-tableau-preferences-undo-reference.png
created: 2026-12-08
updated: 2026-12-08
colors:
  # Chrome et surfaces — blanc cassé Miro, jamais de gris pur en fond de page.
  surface-base: '#FFFFFF'      # pilules, cartes, panneaux flottants
  surface-canvas: '#FFFFFF'    # fond du board (le canvas est blanc)
  surface-page: '#FBFAF8'      # accueil/auth — blanc chaud très légèrement teinté
  surface-sunken: '#F4F3F0'    # sections en creux (bandeau « Commencer de zéro », hover doux)
  ink: '#1A1B1E'               # texte principal + boutons charbon (« Inviter des membres »)
  ink-muted: '#6B7280'         # texte secondaire, métadonnées, placeholders
  line: '#E5E4E0'              # filets et bordures chauds sur surfaces claires
  grid-canvas: '#EBEAE6'       # grille/pointillés du canvas infini — doit rester sous le seuil d'attention
  # Marque — deux couleurs, c'est tout.
  primary: '#4262FF'           # bleu Miro-like : CTA (« Partager »), sélection d'éléments, focus clavier
  brand-yellow: '#FFD302'      # jaune de marque (logo Mira) ; badges type « Interne » en déclinaison pâle
  badge-soft-bg: '#FFF6C9'     # fond des badges pastille (« Interne », états) sur texte ink
  danger: '#DE3541'            # suppression, erreurs — uniquement pour cela
  lock-simple: '#8A8F98'       # verrou simple (anti-accident), discret
  lock-protected: '#B08900'    # verrou protégé, relié au jaune de marque en version lisible
  # Thème sombre — calqué sur le thème dark de Miro : gris-noyeux, jamais noir pur ;
  # accents et couleurs d'encre des éléments inchangés.
  surface-base-dark: '#232427'      # pilules, popovers, panneaux flottants
  surface-canvas-dark: '#16171A'    # fond du board en thème sombre
  surface-page-dark: '#1B1C1E'      # accueil/auth sombre
  surface-sunken-dark: '#303134'    # sections creuses / hover / outil actif, sombre
  ink-on-dark: '#F2F2EF'            # texte/icônes sur surfaces sombres (équivalent de {colors.ink})
  line-dark: '#3A3B3E'              # filets et bordures sombres
  grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
  badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
  # Présence temps réel E03/S2 (AD-6) — curseurs des autres éditeurs : 20 teintes vives et hautement
  # distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyphe pour les claires),
  # disjointes des 6 encres du board ; affectation déterministe userId mod 20 côté serveur.
  # Source d'exécution unique : CURSOR_COLORS dans app/web/src/presence.ts — le build ne dérive jamais
  # de cette liste (taille pinée par les tests client ET serveur). Validée par le demandeur 2026-12-10.
  presence-palette:
    - '#7D11D4'
    - '#F2CE0D'
    - '#36CBE2'
    - '#EF068C'
    - '#48D411'
    - '#0F0DF2'
    - '#E26A36'
    - '#06EF90'
    - '#BE11D4'
    - '#CAF20D'
    - '#3692E2'
    - '#EF063E'
    - '#11D41B'
    - '#5C0DF2'
    - '#E2A436'
    - '#06EFDE'
    - '#D411AA'
    - '#7DF20D'
    - '#3658E2'
    - '#EF1C06'
typography:
  ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: 14px
    lineHeight: 1.45
  ui-sm: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 12px }
  greeting:                      # titre d'accueil « Belle soirée, Mira » — le moment éditorial
    fontFamily: "'Source Serif Pro', Georgia, serif"   # serif éditorial calqué sur la home Miro (substitut libre)
    fontSize: 44px
    fontWeight: '500'
    lineHeight: 1.1
    letterSpacing: '-0.01em'
  board-title: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14px, fontWeight: '600' }
rounded:
  sm: 4px          # inputs, petits contrôles
  md: 8px          # boutons, vignettes template
  lg: 12px         # cartes, popovers menus
  xl: 16px         # pilules flottantes (topbar board, barre zoom), panneaux latéraux
  full: 9999px     # boutons icônes ronds dans la tool-rail, swatches, badges
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  gutter-page: 40px    # marge latérale accueil/auth (plein écran large)
components:
  pill-floating:               # la pièce maîtresse du chrome : topbar board, barre zoom, tool-rail segmentée
    background: '{colors.surface-base}'
    radius: '{rounded.xl}'
    border: '1px solid {colors.line}'
    shadow: '0 2px 12px rgba(26,27,30,0.08)'   # ombre douce « pose sur le canvas », jamais dure
    padding: '{spacing.2} {spacing.3}'
  icon-button-rail:            # bouton icône de la tool-rail verticale
    size: 40px
    radius: '{rounded.full}'
    foreground: '{colors.ink}'
    background-active: '{colors.surface-sunken}'   # outil actif : fond en creux, PAS un remplissage noir
  button-primary-charcoal:     # « Inviter des membres », actions globales
    background: '{colors.ink}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '10px 20px'
  button-action-blue:          # « Partager » et CTA d'action sur contenu
    background: '{colors.primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '8px 16px'
  template-card:               # vignette du carrousel « Commencer de zéro »
    background: '{colors.surface-base}'
    border: '1px solid {colors.line}'
    radius: '{rounded.lg}'
    preview-height: 96px       # aperçu miniature du contenu, label sous la carte
  board-row:                   # ligne du tableau « Revenir aux éléments récents »
    background: transparent
    hover: '{colors.surface-sunken}'
    padding: '12px {spacing.4}'
    divider-bottom: '1px solid {colors.line}'
  swatch-palette:              # couleur d'encre/forme (barre de contexte)
    size: 20px
    radius: '{rounded.full}'
    ring-active: '2px solid {colors.primary} (offset 2px)'
  selection-frame:             # cadre de sélection sur élément du canvas
    stroke: '2px {colors.primary}'
    handles: 8px carrés blancs bordés primary aux coins
---

## Brand & Style

Mira est l'outil de planning hebdomadaire d'une équipe interne d'environ 20 personnes : grids dessinées à la main sur un canvas infini, blocs colorés, verrous, images. Le produit n'a pas de vocation marché — il doit surtout **disparaître derrière le travail** : quand quelqu'un ouvre Mira, ce qu'il voit c'est son tableau, pas l'outil.

La posture visuelle est celle que le demandeur a posée sans ambiguïté : « vraiment similaire à Miro ». Cela se traduit par trois discipline :

1. **Le canvas est le produit.** Toute la chrome (pilules de titre, tool-rail, contrôles de zoom) flotte au-dessus d'un fond blanc plein cadre avec sa grille discrète. Aucun bandeau applicatif massif, aucune barre système opaque : les panneaux flottants laissent voir le travail autour d'eux.
2. **Deux couleurs de marque, c'est tout.** Le bleu `{colors.primary}` signifie « action et sélection » ; le jaune `{colors.brand-yellow}` est la signature de la marque (logo). Tout le reste est une échelle neutre chaude — blanc cassé, encre charbon, filets gris-beige. Les couleurs vives n'appartiennent qu'aux **éléments du board** (palette d'encre des textes/formes), jamais au chrome.
3. **Les icônes sont un système, pas des décorations.** Trait fin 1,5–2 px, monochrome `{colors.ink}`, dessin géométrique sobre — l'équivalent visuel de la police d'icônes Miro. Zéro emoji dans le chrome (les emoji actuels ▭ ◯ ◇ 🔒 🛡 🖼 sont bannis du rendu cible).

Moment éditorial unique : le **titre d'accueil** (« Belle soirée, {pseudo} ») en serif `{typography.greeting}` — la seule place où Mira ose une voix d'éditorialiste. Partout ailleurs, la police UI neutre parle.

Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboard planning ») ; le renommage effectif dans l'app et la documentation est une tâche d'implémentation, pas un sujet de design.

## Colors

- **Encre `#1A1B1E`** — texte, icônes, boutons charbon globaux (« Inviter des membres », « + » nouveau board). Le charbon remplace le noir pur : plus doux sur blanc cassé.
- **Blanc surface `#FFFFFF` / page `#FBFAF8` / creux `#F4F3F0` (sunken)** — trois niveaux de blanc chaud qui hiérarchisent sans bordures : carte flottante > page > section creuse. Le « sunken » sert aussi au hover doux des lignes et à l'état actif des boutons-icônes.
- **Filet `#E5E4E0`** — la bordure par défaut ; tiède, presque invisible. Ne pas refroidir vers le gris bleuté (tromperait avec du Tailwind default).
- **Grille canvas `#EBEAE6`** — la grille du monde infini doit être perçue comme texture, jamais comme contenu : mêmes valeurs que les filets, densité fine (~28 px monde), suit zoom/pan. Grille de **fines lignes 1 px** (et non des points), comme le Miro actuel — elle donne la lecture « tableau blanc ».
- **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
- **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
- **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.
- **Présence `{colors.presence-palette}`** — les 20 teintes de présence temps réel (E03/S2) peignent uniquement les curseurs distants : jamais le chrome, jamais des éléments. La pastille pseudo nommée porte l'identité quand les teintes se réutilisent au-delà de ~20 éditeurs simultanés (registre Miro). L'emplacement réservé par un autre éditeur reste `{colors.primary}` — anneau + nom d'éditeur (State Patterns EXPERIENCE.md) : le bleu de marque dit « en cours d'édition », la palette de présence dit « qui est où ».

**Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.

## Typography

Une seule voix UI — `{typography.ui}` 14 px/1.45 (12 px en métadonnées) : menus, boutons, labels de colonnes, toasts. Le canvas rend le **contenu des éléments** dans la couleur et la taille choisies par l'auteur (palette d'encre), en police UI. Une variante « manuscrite » type post-it reste une candidate lointaine, hors du présent contrat.

Le serif du `{typography.greeting}` apparaît **uniquement** dans le titre d'accueil et l'écran vide « aucun board ». C'est la ponctuation, pas une voix — le serif ne descend jamais en dessous d'un usage-titre et ne quitte pas ces deux surfaces.

## Layout & Spacing

Échelle 4/8/12/16/24/32. Accueil et auth : contenu centré, `gutter-page` 40 px, sections empilées (salutation → recherche → carrousel templates → tableau des récents), largeur utile ~1200 px avec aération généreuse — l'accueil respire comme la home Miro, dense uniquement dans le tableau.

Board : composition **plein cadre** — `.canvas-container` occupe tout l'espace sous-jacent ; chaque élément de chrome est un overlay flottant ancré (top-left pilule titre, left-middle tool-rail, bottom-right zoom). Le panneau latéral de navigation remplace/chevauche le canvas quand il est ouvert (drawer 280 px : il chevauche le contenu, au lieu de réduire le canvas — comme Miro).

Breakpoints : la cible est **desktop/laptop** ; sous 1024 px la tool-rail devient icônes seules resserrée et le panneau latéral un drawer (détail comportemental → EXPERIENCE.md Responsive & Platform).

## Elevation & Depth

Une seule ombre de chrome : `0 2px 12px rgba(26,27,30,0.08)` sur toute pilule flottante — douce, diffuse, « posée sur le canvas ». Aucune élévation par dégradé ni bordure épaisse. Les cartes templates et lignes du tableau sont **aplaties** (bordure `{colors.line}` seule) : l'élévation est réservée à ce qui flotte au-dessus du travail — chrome, popovers, toasts.

## Shapes

Rayons en cascade : `sm` 4 (inputs), `md` 8 (boutons standards, vignettes), `lg` 12 (popovers, cartes), `xl` 16 (**pilules flottantes** — c'est le rayon signature du chrome Miro-like), `full` pour tout ce qui est bouton-icône rond ou pastille. Les pilules de chrome portent presque toujours le rayon `{rounded.xl}` : un coin à 8 px sur une barre flottante trahirait le prototype.

## Components

- **Pill floating (topbar board)** — ancre haut-gauche avec `{spacing.2} {spacing.3}`, contenu : ☰ ouverture du panneau latéral → logo Mira → pastille couleur du board + nom (édition inline au clic) → badge « Interne » (`{colors.badge-soft-bg}` sur `{typography.ui-sm}`) → ⋮ menu. Séparateurs verticaux `line` entre groupes, comme la capture de référence.
- **Tool-rail verticale** — carte blanche flottante ancrée à gauche (margin 12 px du bord), boutons-icônes `{components.icon-button-rail}` empilés, regroupements par filet : [sélection · modèles · texte · formes et lignes · cadre · image/autocollant · commentaire] puis segment séparé **undo/redo en bas**. Outil actif = fond `{colors.surface-sunken}`, jamais noir plein. Inventaire détaillé → EXPERIENCE.md Component Patterns ; exclusions IA/média/intégrations notées là aussi.
- **Contrôles de zoom (bottom-right)** — pilule flottante : ajuster-au-contenu, − , pourcentage cliquable (reset 100 % via chevron menu), + . Le pourcentage est un contrôle, pas une étiquette grise muette — c'est la correction n°1 de l'existant.
- **Barre d'actions contextuelle** — popover flottante ancrée **près de l'élément sélectionné** (au-dessus par défaut, repliée sous si near-edge) : palette `{components.swatch-palette}`, verrouiller 🔒→icône cadenas `lock-simple`, protéger → bouclier `lock-protected` avec nom du poseur, supprimer en `danger`. Fin de l'ancrage « collé au topbar » actuel.
- **Template-card** — vignette 16/9 `{components.template-card}`, aperçu miniature real-ish (miniaturisation du contenu réel ou illustration sobre aux couleurs du produit), label `{typography.ui-sm}` sous la carte ; première carte = « + Créer un tableau vierge », puis les templates internes dont **Grille hebdomadaire** (décision demandeur 2026-12-08 ; pré-assemblage en éléments simples, conforme au PRD — voir EXPERIENCE.md Information Architecture).
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas de colonne éditeur ni « En ligne » en v1 : le dashboard réel de Miro ne les affiche pas ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294)) et la donnée serveur n'existe pas ; bascule grille/liste à droite comme la home Miro.
- **Panneau latéral** — 280 px, fond `{colors.surface-page}`, logo + bouton « + » charbon rond en haut ; entrées Accueil / Mes tableaux / Rechercher avec icônes outline (minimalisme acté — Favoris/Parcourir/Espaces écartés) ; compte utilisateur ancré en bas → menu profil (Profil, Se déconnecter — sans IA ni Marketplace).
- **Toast** — pilule `lg` centrée bas-canvas, fond `{colors.ink}` texte blanc pour confirmations discrètes ; variante rouge `danger` réservée aux refus serveur (les messages INV-2 nommant le poseur passent par là).

## Do's and Don'ts

| À faire | À éviter |
|---|---|
| Faire flotter tout le chrome sur un canvas plein cadre (`xl`, ombre douce) | Bandeaux/topbars opaques pleine largeur ; chrome massif |
| Deux couleurs de marque (bleu action/sélection, jaune signature) + neutres chauds | Couleurs vives dans le chrome ; plus d'une CTA bleue par écran |
| Icônes fines monochromes en système cohérent | Emoji comme icônes ; glyphes Unicode bricolés |
| Réserver la couleur vive aux éléments du board (palette d'encre) | Colorer les textes/forms avec les couleurs de marque |
| Serif `{typography.greeting}` sur accueil + écran vide uniquement | Étendre le serif aux titres UI, menus ou boards |
| Barre d'actions ancrée près de l'élément sélectionné | Barre contextuelle ancrée à un bord quelconque déconnecté du sujet |
| Zoom = widget bottom-right avec −/%/+ cliquables | Zoom affiché en texte muet non contrôlable |
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |

================================================================
SECTION 5 — UNIFIED DIFF since 6aab75f (untracked files inclus)
================================================================
diff --git a/_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md b/_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
index 75fed99..a1a8818 100644
--- a/_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
+++ b/_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
@@ -38,6 +38,32 @@ colors:
   line-dark: '#3A3B3E'              # filets et bordures sombres
   grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
   badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
+  # Présence temps réel E03/S2 (AD-6) — curseurs des autres éditeurs : 20 teintes vives et hautement
+  # distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyphe pour les claires),
+  # disjointes des 6 encres du board ; affectation déterministe userId mod 20 côté serveur.
+  # Source d'exécution unique : CURSOR_COLORS dans app/web/src/presence.ts — le build ne dérive jamais
+  # de cette liste (taille pinée par les tests client ET serveur). Validée par le demandeur 2026-12-10.
+  presence-palette:
+    - '#7D11D4'
+    - '#F2CE0D'
+    - '#36CBE2'
+    - '#EF068C'
+    - '#48D411'
+    - '#0F0DF2'
+    - '#E26A36'
+    - '#06EF90'
+    - '#BE11D4'
+    - '#CAF20D'
+    - '#3692E2'
+    - '#EF063E'
+    - '#11D41B'
+    - '#5C0DF2'
+    - '#E2A436'
+    - '#06EFDE'
+    - '#D411AA'
+    - '#7DF20D'
+    - '#3658E2'
+    - '#EF1C06'
 typography:
   ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
     fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
@@ -129,6 +155,7 @@ Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboa
 - **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
 - **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
 - **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.
+- **Présence `{colors.presence-palette}`** — les 20 teintes de présence temps réel (E03/S2) peignent uniquement les curseurs distants : jamais le chrome, jamais des éléments. La pastille pseudo nommée porte l'identité quand les teintes se réutilisent au-delà de ~20 éditeurs simultanés (registre Miro). L'emplacement réservé par un autre éditeur reste `{colors.primary}` — anneau + nom d'éditeur (State Patterns EXPERIENCE.md) : le bleu de marque dit « en cours d'édition », la palette de présence dit « qui est où ».
 
 **Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.
 
diff --git a/app/server/realtime.ts b/app/server/realtime.ts
index acf0253..eabc68e 100644
--- a/app/server/realtime.ts
+++ b/app/server/realtime.ts
@@ -1,6 +1,9 @@
 import http from 'node:http';
 import type { RawData, WebSocket } from 'ws';
 import { WebSocketServer } from 'ws';
+// AD-6 : la palette de présence vit côté client (module pur) et est importée ici — SOURCE DE VÉRITÉ
+// UNIQUE du `userId mod n` ; dérive client↔serveur structurellement impossible (presence.ts est sans DOM).
+import { CURSOR_COLORS } from '../web/src/presence';
 
 /**
  * E03/S1 — transport temps réel (AD-1) : un WebSocket par room board sur le mono-processus Express.
@@ -40,6 +43,16 @@ export interface RealtimeHub {
 export const UNAUTH_CODE = 4401;
 export const UNAUTH_REASON = 'Non authentifié.';
 
+/** AD-6 : fenêtre d'agrégation des curseurs — UN `presence.cursors` par room et par fenêtre ~100 ms,
+ *  jamais de timer par curseur (REQ-10b). */
+export const PRESENCE_FLUSH_MS = 100;
+
+/** Affectation déterministe de la teinte d'avatar : `userId mod n`, n = taille de la palette partagée
+ *  avec le client. Exposée pour les tests (drift client↔serveur piné des deux côtés). */
+export function colorIndexFor(userId: number): number {
+  return ((Math.trunc(userId) % CURSOR_COLORS.length) + CURSOR_COLORS.length) % CURSOR_COLORS.length;
+}
+
 const BOARD_WS_RE = /^\/boards\/([^/]+)\/ws$/;
 
 interface Conn {
@@ -47,6 +60,14 @@ interface Conn {
   user: SessionUser;
 }
 
+/** AD-6 : dernière position connue d'un membre dans une room — registre ÉPHÉMÈRE mémoire, jamais en base. */
+interface PresenceRow {
+  pseudo: string;
+  colorIndex: number;
+  x: number;
+  y: number;
+}
+
 function send(socket: WebSocket, message: Record<string, unknown>): void {
   if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
 }
@@ -58,6 +79,11 @@ export function createRealtime(opts: {
   const rooms = new Map<string, Set<Conn>>();
   /** AD-2 : registre mémoire uniquement — elementId → détenteur (avec sa connexion pour libérer). */
   const reservations = new Map<string, { userId: number; pseudo: string; conn: Conn }>();
+  /** AD-6 / REQ-10b : buffer de présence par room — dernière position du pointeur PAR membre.
+   *  Rien n'est persisté (AD-6) ; un redémarrage vide le registre comme les réservations. */
+  const presenceBuffers = new Map<string, Map<number, PresenceRow>>();
+  /** Une seule fenêtre d'agrégation en vol par room — jamais de timer par curseur (REQ-10b). */
+  const presenceTimers = new Map<string, ReturnType<typeof setTimeout>>();
 
   function sendToBoard(boardId: string, message: Record<string, unknown>, except?: Conn): void {
     const room = rooms.get(boardId);
@@ -68,6 +94,52 @@ export function createRealtime(opts: {
     }
   }
 
+  /** AD-6 : vide la fenêtre d'agrégation d'une room (timer annulé — le prochain curseur rouvrira une fenêtre). */
+  function clearPresenceTimer(boardId: string): void {
+    const timer = presenceTimers.get(boardId);
+    if (timer !== undefined) {
+      clearTimeout(timer);
+      presenceTimers.delete(boardId);
+    }
+  }
+
+  /** REQ-10b : UN agrégat `presence.cursors` par fenêtre — chaque destinataire reçoit LA VARIANTE sans SA
+   *  propre ligne (exclusion par identité membre, même doctrine que resource.changed) : pas de tempête N×N,
+   *  un seul format côté client. Un agrégat vide EST la levée explicite : le re-flush forcé d'un départ
+   *  (`forceEmpty`, leave) retire le curseur du parti immédiatement chez les suivants (REQ-11 « sortie
+   *  immédiate »), même quand le buffer se vide — receveurs effacent leur état sur `users: []`. */
+  function flushPresence(boardId: string, opts?: { forceEmpty?: boolean }): void {
+    clearPresenceTimer(boardId);
+    const buffer = presenceBuffers.get(boardId);
+    if (!buffer) return;
+    // Sans force : un buffer vide ne change rien depuis le dernier envoi — pas de message inutile.
+    // Avec force (départ d'un porteur) : le retrait DOIT partir, fussent plus aucune ligne en room.
+    if (buffer.size === 0 && !opts?.forceEmpty) return;
+    const rows = Array.from(buffer.entries(), ([userId, row]) => ({ userId, ...row }));
+    const room = rooms.get(boardId);
+    if (!room) return;
+    for (const conn of room) {
+      send(conn.socket, { type: 'presence.cursors', users: rows.filter((candidate) => candidate.userId !== conn.user.id) });
+    }
+  }
+
+  /** REQ-10a : la position du pointeur entre dans le buffer room — dernière position par userId (les
+   *  rafales d'une fenêtre se condensent en une ligne). Payload malformé : ligne ignorée, la connexion survit. */
+  function handleCursor(boardId: string, conn: Conn, message: Record<string, unknown>): void {
+    const { x, y } = message;
+    if (typeof x !== 'number' || !Number.isFinite(x)) return; // x/y non numériques : ligne ignorée.
+    if (typeof y !== 'number' || !Number.isFinite(y)) return;
+    let buffer = presenceBuffers.get(boardId);
+    if (!buffer) {
+      buffer = new Map();
+      presenceBuffers.set(boardId, buffer);
+    }
+    buffer.set(conn.user.id, { pseudo: conn.user.pseudo, colorIndex: colorIndexFor(conn.user.id), x, y });
+    if (!presenceTimers.has(boardId)) {
+      presenceTimers.set(boardId, setTimeout(() => flushPresence(boardId), PRESENCE_FLUSH_MS));
+    }
+  }
+
   /** Libère une réservation et annonce sa levée aux autres clients (INV-1c). */
   function releaseReservation(boardId: string | null, elementId: string): void {
     const entry = reservations.get(elementId);
@@ -81,13 +153,20 @@ export function createRealtime(opts: {
     );
   }
 
-  /** Quitte la room et libère IMMÉDIATEMENT toutes ses réservations (INV-1c, fermeture de socket). */
+  /** Quitte la room et libère IMMÉDIATEMENT toutes ses réservations (INV-1c, fermeture de socket).
+   *  E03/S2 : son curseur quitte le buffer et la room est re-flushée sans délai — REQ-11 « sortie
+   *  immédiate si la socket du porteur ferme » : les autres clients retirent le curseur tout de suite. */
   function leave(conn: Conn & { boardId?: string }): void {
     for (const [elementId, entry] of Array.from(reservations.entries())) {
       if (entry.conn === conn) releaseReservation(conn.boardId ?? null, elementId);
     }
     const room = conn.boardId ? rooms.get(conn.boardId) : undefined;
     room?.delete(conn);
+    if (conn.boardId !== undefined && presenceBuffers.get(conn.boardId)?.delete(conn.user.id)) {
+      flushPresence(conn.boardId, { forceEmpty: true }); // REQ-11 : retrait immédiat même à buffer vidé.
+    } else if (conn.boardId) {
+      clearPresenceTimer(conn.boardId); // rien à retirer : la fenêtre en vol ne reverra que des lignes valides.
+    }
   }
 
   function handleReserve(boardId: string, conn: Conn, message: Record<string, unknown>): void {
@@ -101,6 +180,9 @@ export function createRealtime(opts: {
       } else {
         reservations.set(elementId, { userId: conn.user.id, pseudo: conn.user.pseudo, conn });
         send(conn.socket, { type: 'edit.granted', elementId });
+        // E03/S2 (REQ-12a) : motif additif symétrique d'edit.released — l'apparition de l'anneau nommé
+        // chez les AUTRES clients ; le détenteur sait déjà qu'il tient l'élément (expéditeur exclu).
+        sendToBoard(boardId, { type: 'edit.reserved', elementId, pseudo: conn.user.pseudo }, conn);
       }
     }
   }
@@ -125,6 +207,10 @@ export function createRealtime(opts: {
     if (typeof message !== 'object' || message === null) return;
     const msg = message as Record<string, unknown>;
     switch (msg.type) {
+      case 'presence.cursor':
+        // E03/S2 (AD-6 / REQ-10a-b) : position monde éphémère — buffer room + fenêtre d'agrégation.
+        handleCursor(conn.boardId ?? '', conn, msg);
+        break;
       case 'edit.reserve':
         handleReserve(conn.boardId ?? '', conn, msg);
         break;
@@ -200,6 +286,9 @@ export function createRealtime(opts: {
         }
       }
       rooms.clear();
+      presenceBuffers.clear();
+      // Filet : plus aucun timer de flush ne survivra au démontage du harnais de test.
+      for (const boardId of Array.from(presenceTimers.keys())) clearPresenceTimer(boardId);
     },
 
     broadcastResource(boardId: string, change: ResourceChange, excludeUserId?: number | null): void {
diff --git a/app/server/tests/realtime.test.ts b/app/server/tests/realtime.test.ts
index 4123b75..8f93d74 100644
--- a/app/server/tests/realtime.test.ts
+++ b/app/server/tests/realtime.test.ts
@@ -2,6 +2,10 @@ import assert from 'node:assert/strict';
 import { after, before, describe, it } from 'node:test';
 import WebSocket from 'ws';
 import { newClient, startTestServer, type TestServer } from './helpers';
+// E03/S2 : l'affectation déterministe et la palette PARTAGÉE avec le client (même module pur importé)
+// — pinser leur cohérence ici verrouille la dérive client↔serveur des DEUX côtés.
+import { PRESENCE_FLUSH_MS, colorIndexFor } from '../realtime';
+import { CURSOR_COLORS } from '../../web/src/presence';
 
 /**
  * Cas de la matrice E03/S1 : connexion room board (REQ-01), fermeture 4401 nommée (REQ-02),
@@ -211,4 +215,141 @@ describe('temps réel E03/S1 — room board', () => {
     peerA.close();
     peerB.close();
   });
+});
+
+/**
+ * Cas de la matrice E03/S2 côté serveur : agrégation ~100 ms UN `presence.cursors` par fenêtre avec ligne
+ * expéditeur exclue et colorIndex déterministe (REQ-10a/b/c, AD-6), payload malformé ignoré sans tuer la
+ * connexion, fermeture du porteur → curseur retiré sans délai (re-flush immédiat, REQ-11), annonce
+ * `edit.reserved` au grant puis levée par `edit.released` à la libération/coupure (REQ-12a/b).
+ */
+describe('temps réel E03/S2 — curseurs de présence', () => {
+  let server: TestServer;
+
+  before(async () => {
+    server = await startTestServer();
+  });
+  after(async () => {
+    await server.close();
+  });
+
+  /** Trois membres connectés sur le même board — socle de l'agrégat multi-destinataires. */
+  async function roomOf(pseudos: string[]) {
+    const clients = [];
+    for (const [index, pseudo] of pseudos.entries()) {
+      const client = newClient(server.baseURL);
+      await client.register(pseudo, `password-${index + 1}`);
+      clients.push(client);
+    }
+    const board = (await clients[0].createBoard('Grid présence')).body.board;
+    const peers: WsPeer[] = [];
+    for (const client of clients) {
+      peers.push((await WsPeer.open(server.wsBaseURL, board.id as string, client.cookieHeader)).peer);
+    }
+    return { peers };
+  }
+
+  type CursorUser = Record<string, unknown>;
+
+  /** Chaque entrée = un agrégat `presence.cursors` reçu — ses lignes users déjà extraites. */
+  function cursorsOf(peer: WsPeer): CursorUser[][] {
+    return peer.inbox.filter((message) => message.type === 'presence.cursors').map((message) => message.users as CursorUser[]);
+  }
+
+  it('REQ-10b/REQ-10c — rafales condensées en UN agrégat par fenêtre : chaque autre reçoit la ligne des deux autres, pseudo + colorIndex déterministes', async () => {
+    assert.equal(PRESENCE_FLUSH_MS, 100); // borne ~100 ms du contrat AD-6, gelée ici.
+    const { peers } = await roomOf(['cur-alice', 'cur-bob', 'cur-carole']);
+
+    // Rafale simultanée des trois pointeurs — bien dans la même fenêtre d'agrégation.
+    peers[0].send({ type: 'presence.cursor', x: 1, y: 2 });
+    peers[1].send({ type: 'presence.cursor', x: 3, y: 4 });
+    peers[2].send({ type: 'presence.cursor', x: 5, y: 6 });
+
+    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS * 4));
+
+    for (const [index, peer] of peers.entries()) {
+      const flushes = cursorsOf(peer);
+      assert.equal(flushes.length, 1, `un seul agrégat par fenêtre pour le membre ${index}`);
+      const users = flushes[0];
+      assert.equal(users.length, 2); // la ligne de soi est exclue — « l'expéditeur ne se voit jamais ».
+      for (const row of users) {
+        assert.ok(typeof row.pseudo === 'string' && row.pseudo);
+        assert.equal(row.colorIndex, colorIndexFor(Number(row.userId))); // affectation userId mod n.
+      }
+    }
+    // La palette partagée est pinée à 20 teintes côté client ET serveur (drift impossible).
+    assert.equal(CURSOR_COLORS.length, 20);
+
+    for (const peer of peers) await peer.close();
+  });
+
+  it('payload malformé : ligne ignorée sans tuer la connexion — la valide suivante passe', async () => {
+    const { peers } = await roomOf(['curd-alice', 'curd-bob']);
+
+    // Trois formats cassés d'affilée, puis une position valide.
+    peers[0].send({ type: 'presence.cursor' }); // x/y absents.
+    peers[0].send({ type: 'presence.cursor', x: 'abc', y: 5 }); // non numérique.
+    peers[0].send({ type: 'presence.cursor', x: null, y: null });
+    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS * 3));
+    assert.equal(cursorsOf(peers[1]).length, 0); // rien de malformé ne part dans la room.
+
+    peers[0].send({ type: 'presence.cursor', x: 11, y: 22 }); // la connexion a survécu : la valide passe.
+    await waitFor(() => (cursorsOf(peers[1]).length >= 1 ? true : undefined), 'agrégat après lignes malformées');
+    const users = cursorsOf(peers[1]).at(-1) as CursorUser[];
+    assert.equal(users.length, 1); // aucune ligne fantôme des payloads cassés.
+    const row = users[0];
+    assert.equal(row.pseudo, 'curd-alice');
+    assert.deepEqual({ x: row.x, y: row.y }, { x: 11, y: 22 }); // seule la position valide est retenue.
+    assert.equal(typeof row.userId, 'number');
+    assert.equal(row.colorIndex, colorIndexFor(Number(row.userId)));
+
+    for (const peer of peers) await peer.close();
+  });
+
+  it('REQ-11 — la fermeture du porteur retire son curseur immédiatement chez les autres (re-flush)', async () => {
+    const { peers } = await roomOf(['dropcur-alice', 'dropcur-bob']);
+
+    peers[0].send({ type: 'presence.cursor', x: 8, y: 9 });
+    const premier = await waitFor(() => cursorsOf(peers[1])[0], 'premier agrégat');
+    assert.equal(premier.length, 1);
+
+    peers[0].terminate(); // coupure réseau brutale — pas de goodbye.
+    // Le re-flush du départ porte une ligne vide : retrait immédiat, sans attendre l'expiration client 5 s.
+    const deuxiemes = await waitFor(() => (cursorsOf(peers[1]).length >= 2 ? cursorsOf(peers[1]) : undefined), 're-flush de départ');
+    assert.deepEqual(deuxiemes.at(-1), []);
+
+    await peers[1].close();
+  });
+
+  it('REQ-12a/REQ-12b — l\'anneau nommé : edit.reserved vu par les autres au grant, levé par edit.released à la libération et à la coupure', async () => {
+    const { peers } = await roomOf(['ring-alice', 'ring-bob', 'ring-carole']);
+
+    // A réserve un élément : les AUTRES clients voient l'annonce de l'anneau, pas le détenteur.
+    peers[0].send({ type: 'edit.reserve', elementIds: ['e-ring'] });
+    assert.equal((await peers[0].next('edit.granted')).elementId, 'e-ring');
+    for (const other of [peers[1], peers[2]]) {
+      const announced = await other.next('edit.reserved');
+      assert.equal(announced.elementId, 'e-ring');
+      assert.equal(announced.pseudo, 'ring-alice'); // l'anneau porte le nom du détenteur (REQ-12a).
+    }
+    await new Promise((resolve) => setTimeout(resolve, 50));
+    assert.ok(!peers[0].inbox.some((message) => message.type === 'edit.reserved')); // expéditeur exclu.
+
+    // Libération explicite : l\'anneau se lève chez les autres — pas chez le détenteur.
+    peers[0].send({ type: 'edit.release', elementIds: ['e-ring'] });
+    for (const other of [peers[1], peers[2]]) {
+      const released = await other.next('edit.released');
+      assert.equal(released.elementId, 'e-ring');
+      assert.equal(released.byPseudo, 'ring-alice'); // motif existant S1 — levée idempotente côté client.
+    }
+
+    // Coupure INV-1c pendant une réservation : même levée nommée pour les autres clients.
+    peers[0].send({ type: 'edit.reserve', elementIds: ['e-ring'] });
+    await peers[0].next('edit.granted');
+    peers[0].terminate();
+    const dropped = await peers[1].next('edit.released');
+    assert.equal(dropped.byPseudo, 'ring-alice');
+
+    await peers[2].close();
+  });
 });
\ No newline at end of file
diff --git a/app/web/src/presence.ts b/app/web/src/presence.ts
index 6cabcfe..466414a 100644
--- a/app/web/src/presence.ts
+++ b/app/web/src/presence.ts
@@ -120,4 +120,102 @@ export function removePreviewIds(state: DragPreview, ids: ReadonlySet<string>):
 export function isPreviewExpired(state: DragPreview | null, now: number, timeoutMs = DRAG_PREVIEW_TIMEOUT_MS): boolean {
   if (!state || state.positions.size === 0) return false; // rien à expirer.
   return now - state.lastFrameAt >= timeoutMs;
+}
+
+// ---------- Curseurs E03/S2 (AD-6) : présence éphémère agrégée, jamais persistée ----------
+
+/** Palette de présence « comme Miro » — 20 teintes vives et hautement distinguables entre voisines,
+ *  lisibles sur fond blanc, disjointes des 6 encres du board (demandeur 2026-12-10). SOURCE DE VÉRITÉ
+ *  UNIQUE : le serveur importe cette liste pour son `userId mod n` — dérive client↔serveur impossible,
+ *  la taille est pinée par les tests des deux côtés. Token `presence-palette` consigné dans DESIGN.md.
+ *  Au-delà de 20 simultanés les teintes se réutilisent ; la pastille pseudo nommée lève toute ambiguïté. */
+export const CURSOR_COLORS = [
+  '#7D11D4', '#F2CE0D', '#36CBE2', '#EF068C', '#48D411',
+  '#0F0DF2', '#E26A36', '#06EF90', '#BE11D4', '#CAF20D',
+  '#3692E2', '#EF063E', '#11D41B', '#5C0DF2', '#E2A436',
+  '#06EFDE', '#D411AA', '#7DF20D', '#3658E2', '#EF1C06',
+] as const;
+
+/** REQ-11 : une position non rafraîchie depuis >= CURSOR_TIMEOUT_MS est retirée du rendu — pas de ghost figé. */
+export const CURSOR_TIMEOUT_MS = 5000;
+
+/** Ligne d'un membre dans l'agrégat `presence.cursors` (contrat AD-6 serveur) : la position arrive en monde. */
+export interface CursorRow {
+  userId: number;
+  pseudo: string;
+  colorIndex: number;
+  x: number;
+  y: number;
+}
+
+/** Curseur rendu chez un receveur — état ÉPHÉMÈRE (AD-6), JAMAIS recopié dans `elements` persisté. */
+export interface RemoteCursor {
+  row: CursorRow;
+  /** Réception la plus récente de cet utilisateur — base de l'expiration REQ-11. */
+  seenAt: number;
+}
+
+/** Point monde émis pour le pointeur local (REQ-10a) : coordonnées monde absolues du conteneur. */
+export interface CursorPoint {
+  x: number;
+  y: number;
+}
+
+/** REQ-10a — garde d'émission delta : la position ne part que SI elle a bougé depuis le dernier envoi
+ *  effectif (« ≤1 par frame animée AVEC mouvement ») ; premier point toujours émis. Renvoie le point à
+ *  transmettre ou null (rien à dire). Pure — testable hors DOM comme diffPositions() des frames de drag. */
+export function nextCursorEmission(last: CursorPoint | null, next: CursorPoint): CursorPoint | null {
+  if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) return null; // position invalide : jamais émise.
+  if (last && last.x === next.x && last.y === next.y) return null;
+  return { x: next.x, y: next.y };
+}
+
+/** REQ-10c — couleur d'avatar de la ligne : repli index 0 déterministe si colorIndex hors palette
+ *  (entier absent, négatif ou >= taille) ; un entier valide reste dans la teinte affectée. */
+export function cursorColorFor(colorIndex: unknown): string {
+  const idx = typeof colorIndex === 'number' && Number.isInteger(colorIndex) ? colorIndex : -1;
+  return CURSOR_COLORS[idx >= 0 && idx < CURSOR_COLORS.length ? idx : 0];
+}
+
+/** REQ-10b — l'agrégat RECEVEUR remplace intégralement l'état courant (doctrine Design Notes : un seul
+ *  format `presence.cursors`, pas de merge incrémental ; ligne de soi déjà exclue côté serveur). Chaque
+ *  ligne est horodatée à la réception pour l'expiration REQ-11 ; les lignes malformées sont ignorées —
+ *  jamais d'échec muet côté protocole, mais un payload douteux ne peint rien et survit. */
+export function replaceCursors(
+  current: ReadonlyMap<number, RemoteCursor>,
+  users: unknown,
+  now: number,
+): Map<number, RemoteCursor> {
+  const next = new Map<number, RemoteCursor>();
+  if (!Array.isArray(users)) return next; // agrégat malformé : état vidé de ce qu'il portait.
+  for (const entry of users) {
+    if (typeof entry !== 'object' || entry === null) continue;
+    const row = entry as Record<string, unknown>;
+    const { userId } = row;
+    if (typeof userId !== 'number' || !Number.isFinite(userId)) continue;
+    if (typeof row.x !== 'number' || !Number.isFinite(row.x)) continue;
+    if (typeof row.y !== 'number' || !Number.isFinite(row.y)) continue;
+    next.set(userId, {
+      row: { userId, pseudo: String(row.pseudo ?? ''), colorIndex: typeof row.colorIndex === 'number' ? row.colorIndex : -1, x: row.x, y: row.y },
+      seenAt: now,
+    });
+  }
+  // Référence conservée si l'état est déjà vide et reste vide (idempotence pour les purges successifs).
+  if (next.size === 0 && current.size === 0) return new Map(current);
+  return next;
+}
+
+/** REQ-11 — purge des curseurs dont la réception date de >= timeoutMs : aucun ghost figé après un arrêt
+ *  du pointeur. Pure et idempotente (mêmes entrées → même sortie, état vide retourné tel quel). */
+export function purgeExpiredCursors(
+  current: ReadonlyMap<number, RemoteCursor>,
+  now: number,
+  timeoutMs = CURSOR_TIMEOUT_MS,
+): Map<number, RemoteCursor> {
+  if (current.size === 0) return new Map(current);
+  const next = new Map<number, RemoteCursor>();
+  for (const [userId, cursor] of current) {
+    if (now - cursor.seenAt < timeoutMs) next.set(userId, cursor);
+  }
+  return next;
 }
\ No newline at end of file
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 60bd23b..ac95503 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -975,6 +975,64 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   opacity: 0.75;
 }
 
+/* E03/S2 (REQ-10c / REQ-11) — curseurs distants : calque monde éphémère dans .world, pointé par
+   --cursor-color posée en inline depuis CURSOR_COLORS[colorIndex] (palette de présence DESIGN.md,
+   token presence-palette). Taille d'écran constante malgré le zoom via l'échelle inverse posée en
+   mutation directe par applyViewport() (--cursor-inv-scale, même trick que le borderWidth marquee).
+   Pointer-events nul : le curseur d'un autre ne vole jamais un geste au canvas. */
+.remote-cursor {
+  position: absolute;
+  transform-origin: top left;
+  transform: scale(var(--cursor-inv-scale, 1));
+  pointer-events: none;
+}
+
+.remote-cursor-glyph {
+  display: block; /* le glyphe est l'ancre : sa pointe vit sur (left, top) monde. */
+}
+
+/* Pastille pseudo nommée (typography {ui-sm}) — lève toute ambiguïté quand les teintes se réutilisent
+   au-delà de 20 simultanés (registre Miro : le nom porte l'identité, la couleur l'œil). */
+.remote-cursor-label {
+  position: absolute;
+  left: 13px;
+  top: 15px;
+  background: var(--cursor-color);
+  color: var(--color-surface-base);
+  font-size: var(--font-size-ui-sm);
+  font-weight: 600;
+  line-height: 1.2;
+  padding: 1px 8px;
+  border-radius: var(--radius-full);
+  white-space: nowrap;
+  text-shadow: 0 1px 1px rgba(26, 27, 30, 0.55); /* lisibilité sur les teintes claires — liseré du glyphe côté SVG */
+}
+
+/* E03/S2 (REQ-12a) — anneau d'édition nommé : contour {colors.primary} détaché comme le cadre de
+   sélection (.element.selected), épaisseur d'écran constante via l'échelle inverse (--cursor-inv-scale).
+   Règle placée APRÈS .element.selected : un élément à la fois sélectionné ET réservé chez autrui affiche
+   l'anneau nommé — c'est lui qui porte l'information de collaboration (INV-1b prévenue). */
+.element.edit-ring {
+  outline: calc(2px * var(--cursor-inv-scale, 1)) solid var(--color-primary);
+  outline-offset: calc(2px * var(--cursor-inv-scale, 1));
+}
+
+/* Puce nom ancrée au bord haut de l'emplacement (Design Notes S2) : qui édite, sans recaler la géométrie. */
+.edit-ring-name {
+  position: absolute;
+  top: 0;
+  left: 0;
+  transform: translateY(calc(-100% - 6px));
+  background: var(--color-primary);
+  color: var(--color-surface-base);
+  font-size: var(--font-size-ui-sm);
+  line-height: 1.2;
+  padding: 1px 8px;
+  border-radius: var(--radius-full);
+  white-space: nowrap;
+  pointer-events: none;
+}
+
 .element.locked {
   cursor: default;
 }
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 3f4d9d1..7c66b7f 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -22,18 +22,24 @@ import {
 } from '../selection';
 import {
   DRAG_PREVIEW_TIMEOUT_MS,
+  cursorColorFor,
   decideGesture,
   diffPositions,
   emptyTally,
   isPreviewExpired,
   isTallyComplete,
   mergeDragFrame,
+  nextCursorEmission,
+  purgeExpiredCursors,
   removePreviewIds,
+  replaceCursors,
   snapshotPositions,
   tallyReserve,
+  type CursorPoint,
   type DragPreview,
   type GestureDecision,
   type Move,
+  type RemoteCursor,
 } from '../presence';
 
 interface Props {
@@ -161,6 +167,21 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   /** Calque éphémère peint chez les receveurs — JAMAIS recopié dans `elements`. */
   const [previewMoves, setPreviewMoves] = useState<Move[]>([]);
 
+  // ---------- E03/S2 : curseurs distants et emplacement réservé nommé (REQ-10..REQ-12) ----------
+  // AD-6 : présence éphémère — état React + registre horodaté pur (presence.ts), JAMAIS dans `elements`.
+
+  /** Registre horodaté des curseurs receveurs, une entrée par userId — alimenté par l'agrégat unique. */
+  const cursorsRef = useRef(new Map<number, RemoteCursor>());
+  const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([]);
+  /** Registre RECEVEUR elementId → pseudo du détenteur (REQ-12a/b) : anneau + nom peints tant que
+   *  l'autre membre édite ; nettoyages idempotents sur edit.released / ressource.deleted / coupure. */
+  const [reservedBy, setReservedBy] = useState<Record<string, string>>({});
+  /** Dernier point monde émis — base de la garde delta REQ-10a (rien sans mouvement). */
+  const lastCursorSentRef = useRef<CursorPoint | null>(null);
+  /** Coalescing rAF : dernier échantillon écran + frame déjà planifiée — « ≤ 1 par frame animée ». */
+  const cursorSampleRef = useRef<{ clientX: number; clientY: number } | null>(null);
+  const cursorRafScheduledRef = useRef(false);
+
   function sendWs(type: string, payload: Record<string, unknown>): void {
     const socket = wsRef.current;
     if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...payload }));
@@ -247,6 +268,42 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     syncPreviewOverlay();
   }
 
+  /** Emission du pointeur monde (REQ-10a) : coalescée en rAF sur les pointermove du conteneur, gated
+   *  par la garde delta pure nextCursorEmission(). La socket fermée avale silencieusement l'échantillon —
+   *  la reconnexion est gérée par S1, le delta repart propre (lastCursorSent remis à null). */
+  function emitCursorPoint(event: { clientX: number; clientY: number }): void {
+    cursorSampleRef.current = { clientX: event.clientX, clientY: event.clientY };
+    if (cursorRafScheduledRef.current) return; // plusieurs moves par frame : un seul envoi au repaint.
+    cursorRafScheduledRef.current = true;
+    window.requestAnimationFrame(() => {
+      cursorRafScheduledRef.current = false;
+      const sample = cursorSampleRef.current;
+      const socket = wsRef.current;
+      if (!sample || !containerRef.current) return;
+      if (!socket || socket.readyState !== WebSocket.OPEN) return; // jamais émis sans connexion ouverte.
+      const world = pointerWorld(sample);
+      const emission = nextCursorEmission(lastCursorSentRef.current, world);
+      if (!emission) return; // position inchangée depuis l'envoi précédent : rien à dire (REQ-10a).
+      sendWs('presence.cursor', { x: emission.x, y: emission.y });
+      lastCursorSentRef.current = emission;
+    });
+  }
+
+  /** Expiration client pure des curseurs distants (REQ-11) : balayage périodique du registre horodaté —
+   *  seuil 5 s dans purgeExpiredCursors(), tick ici n'est qu'un réveil ; la comparaison de taille évite un
+   *  re-render inutile à chaque tick. */
+  const CURSOR_PURGE_TICK_MS = 1000;
+  useEffect(() => {
+    if (!board) return;
+    const timer = window.setInterval(() => {
+      const purged = purgeExpiredCursors(cursorsRef.current, Date.now());
+      if (purged.size === cursorsRef.current.size) return; // rien expiré : pas de re-render utile.
+      cursorsRef.current = purged;
+      setRemoteCursors(Array.from(purged.values()));
+    }, CURSOR_PURGE_TICK_MS);
+    return () => window.clearInterval(timer);
+  }, [board]);
+
   // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------
 
   const [titleEditing, setTitleEditing] = useState(false);
@@ -404,6 +461,35 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
             // Prévisualisation receveur — calque éphémère hors `elements` persisté (REQ-08a).
             updateHolderPreview(String(msg.pseudo ?? ''), msg.moves);
             break;
+          case 'presence.cursors': {
+            // E03/S2 (REQ-10b/REQ-10c) : l'agrégat REMPLACE l'état receveur (un seul format, pas de
+            // merge incrémental — doctrine Design Notes) ; la ligne de soi est déjà exclue côté serveur.
+            cursorsRef.current = replaceCursors(cursorsRef.current, msg.users, Date.now());
+            setRemoteCursors(Array.from(cursorsRef.current.values()));
+            break;
+          }
+          case 'edit.reserved': {
+            // E03/S2 (REQ-12a) : l'anneau nommé d'un AUTRE membre apparaît sur son emplacement —
+            // motif additif symétrique d'edit.released ; doublon = no-op idempotent.
+            const elementId = typeof msg.elementId === 'string' ? msg.elementId : null;
+            if (!elementId) break;
+            const pseudo = String(msg.pseudo ?? '');
+            setReservedBy((prev) => (prev[elementId] === pseudo ? prev : { ...prev, [elementId]: pseudo }));
+            break;
+          }
+          case 'edit.released': {
+            // E03/S2 (REQ-12b) : levée de l'anneau chez les autres clients — libération OU coupure
+            // INV-1c portent le même motif ; suppression idempotente si déjà parti.
+            const elementId = typeof msg.elementId === 'string' ? msg.elementId : null;
+            if (!elementId) break;
+            setReservedBy((prev) => {
+              if (!(elementId in prev)) return prev;
+              const next = { ...prev };
+              delete next[elementId];
+              return next;
+            });
+            break;
+          }
           case 'drag.end.remote':
             clearHolderPreview(String(msg.pseudo ?? ''));
             break;
@@ -417,6 +503,13 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
               setSelectedIds((prev) => { if (!prev.has(id)) return prev; const next = new Set(prev); next.delete(id); return next; });
               setEditingId((current) => (current === id ? null : current));
               clearPreviewsForIds(new Set([id]));
+              // E03/S2 : l'anneau d'un élément supprimé n'a plus d'emplacement — registre nettoyé.
+              setReservedBy((prev) => {
+                if (!(id in prev)) return prev;
+                const next = { ...prev };
+                delete next[id];
+                return next;
+              });
             } else {
               const el = msg.element as BoardElement | undefined;
               if (!el || typeof el.id !== 'string') break;
@@ -442,6 +535,12 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       socket.onclose = (event) => {
         if (destroyed || wsRef.current !== socket) return;
         wsRef.current = null;
+        // E03/S2 : présence perdue avec la connexion — curseurs et anneaux distants retirés du rendu
+        // (reset propre à la reconnexion ; le delta repart de zéro), jamais de ghost figé.
+        cursorsRef.current = new Map();
+        setRemoteCursors([]);
+        lastCursorSentRef.current = null;
+        setReservedBy({});
         // Réservation en vol perdue avec l'ancienne connexion : on résout en cancel nommé plutôt que
         // de laisser le geste suspendu à jamais et toutes les mutations futures bloquées par
         // « Une réservation est déjà en cours. » (reliquat client — le registre serveur, lui, libère
@@ -467,6 +566,11 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       wsRef.current?.close();
       for (const entry of previewsRef.current.values()) window.clearTimeout(entry.timer);
       previewsRef.current.clear();
+      // E03/S2 : démontage/changement de board — même reset présence, rien ne survit entre deux rooms.
+      cursorsRef.current = new Map();
+      setRemoteCursors([]);
+      lastCursorSentRef.current = null;
+      setReservedBy({});
     };
   }, [board, boardId, refreshElements]);
 
@@ -475,6 +579,10 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     // Transformation GPU uniquement : pas de re-layout.
     if (worldRef.current) {
       worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
+      // E03/S2 : variable d'échelle inverse posée en mutation directe (doctrine peinture GPU — pas de
+      // re-render par frame) ; les curseurs distants et l'anneau nommé la consomment pour rester à une
+      // taille d'écran constante malgré le zoom, comme le borderWidth du marquee.
+      worldRef.current.style.setProperty('--cursor-inv-scale', String(1 / vp.scale));
     }
     const container = containerRef.current;
     if (container) {
@@ -777,6 +885,10 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   }
 
   function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
+    // E03/S2 (REQ-10a) : le pointeur monde est émis AVANT les branches pan/marquee — coalescé en rAF,
+    // gated par la garde delta pure ; il porte aussi pendant un drag d'élément (capture, bulle intacte).
+    emitCursorPoint(event);
+
     const drag = dragRef.current;
     if (drag && drag.pointerId === event.pointerId) {
       vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
@@ -1334,6 +1446,7 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
                 el={el}
                 selected={selectedIds.has(el.id)}
                 editing={el.id === editingId}
+                reservedPseudo={reservedBy[el.id] ?? null}
                 onFocusSelect={(event) => onElementFocusSelect(event, el)}
                 onPointerDown={(event) => onElementPointerDown(event, el)}
                 onPointerMove={onElementPointerMove}
@@ -1384,6 +1497,28 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
                 }}
               />
             )}
+            {/* E03/S2 (REQ-10c/REQ-11) : curseurs des autres éditeurs — calque monde éphémère, glyph
+                flèche couleur d'avatar + pastille pseudo nommée ; expiré à 5 s sans rafraîchissement ou
+                immédiatement au retrait de la ligne serveur. A ne se voit jamais lui-même (exclusion socket). */}
+            {remoteCursors.map((cursor) => (
+              <div
+                key={`cursor-${cursor.row.userId}`}
+                className="remote-cursor"
+                aria-hidden="true"
+                style={{ left: cursor.row.x, top: cursor.row.y, '--cursor-color': cursorColorFor(cursor.row.colorIndex) } as React.CSSProperties}
+              >
+                <svg width="18" height="20" viewBox="0 0 15 17" className="remote-cursor-glyph">
+                  <path
+                    d="M1.4 0.9 L1.4 13.6 L4.7 10.7 L6.9 16.2 L9.4 15.1 L7.2 9.8 L11.6 9.4 Z"
+                    fill="var(--cursor-color)"
+                    stroke="#1A1B1E"
+                    strokeWidth="1.1"
+                    strokeLinejoin="round"
+                  />
+                </svg>
+                <span className="remote-cursor-label">{cursor.row.pseudo}</span>
+              </div>
+            ))}
           </div>
           {/* S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection — montée dans
               .canvas-container pour des coordonnées 1:1 avec la projection écran ; les gestes canvas
@@ -1426,6 +1561,7 @@ function ElementView({
   el,
   selected,
   editing,
+  reservedPseudo,
   onFocusSelect,
   onPointerDown,
   onPointerMove,
@@ -1438,6 +1574,9 @@ function ElementView({
   el: BoardElement;
   selected: boolean;
   editing: boolean;
+  /** E03/S2 (REQ-12a) : pseudo du membre qui édite cet élément chez les AUTRES clients —
+   *  anneau d'édition + nom tant que la réservation tient, retiré à edit.released/coupure. */
+  reservedPseudo?: string | null;
   /** REQ-25 : foyer clavier sur l'élément = le sélectionner (le parent tranche :focus-visible). */
   onFocusSelect: (event: React.FocusEvent<HTMLDivElement>) => void;
   onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
@@ -1449,7 +1588,7 @@ function ElementView({
   onStartEdit: () => void;
   commitText: (content: string) => void;
 }) {
-  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}`;
+  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}${reservedPseudo ? ' edit-ring' : ''}`;
 
   if (el.type === 'text') {
     return (
@@ -1486,6 +1625,7 @@ function ElementView({
           <span className="text-content">{String(el.payload.content ?? '')}</span>
         )}
         {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
+        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
       </div>
     );
   }
@@ -1511,6 +1651,7 @@ function ElementView({
       >
         {isDiamond && <span className="diamond-fill" style={{ background: String(el.payload.color ?? '#1f2328') }} />}
         {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
+        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
       </div>
     );
   }
@@ -1532,6 +1673,7 @@ function ElementView({
     >
       <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
       {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
+      {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
     </div>
   );
 }
\ No newline at end of file
diff --git a/app/web/tests/presence.test.ts b/app/web/tests/presence.test.ts
index 82e183d..9877dff 100644
--- a/app/web/tests/presence.test.ts
+++ b/app/web/tests/presence.test.ts
@@ -1,7 +1,10 @@
 import assert from 'node:assert/strict';
 import { describe, it } from 'node:test';
 import {
+  CURSOR_COLORS,
+  CURSOR_TIMEOUT_MS,
   DRAG_PREVIEW_TIMEOUT_MS,
+  cursorColorFor,
   decideGesture,
   denialToast,
   diffPositions,
@@ -9,7 +12,10 @@ import {
   isPreviewExpired,
   isTallyComplete,
   mergeDragFrame,
+  nextCursorEmission,
+  purgeExpiredCursors,
   removePreviewIds,
+  replaceCursors,
   snapshotPositions,
   tallyReserve,
 } from '../src/presence';
@@ -125,4 +131,115 @@ describe('présence E03/S1 — prévisualisations receveur (REQ-08a/REQ-08b)', (
     const state = mergeDragFrame(null, [{ id: '', x: 0, y: 0 }, null as never], 10);
     assert.equal(state.positions.size, 0); // id absent ignoré, payload nul ignoré.
   });
+});
+
+/**
+ * Cas de la matrice E03/S2 côté pur : garde d'émission delta du curseur (REQ-10a), remplacement daté de
+ * l'agrégat `presence.cursors` et lignes malformées ignorées (REQ-10b), couleur d'avatar avec repli index 0
+ * déterministe + palette pinée à 20 teintes (REQ-10c — dérive client↔serveur impossible, le serveur importe
+ * la MÊME liste pour son userId mod n) et expiration exacte à 5 s avec purge idempotente (REQ-11).
+ */
+describe('présence E03/S2 — garde d\u2019émission du curseur (REQ-10a)', () => {
+  it('le premier point est toujours émis', () => {
+    assert.deepEqual(nextCursorEmission(null, { x: 42, y: -7 }), { x: 42, y: -7 });
+  });
+
+  it('rien si la position est inchangée depuis le dernier envoi effectif', () => {
+    const last = { x: 10, y: 20 };
+    assert.equal(nextCursorEmission(last, { x: 10, y: 20 }), null);
+  });
+
+  it('émis dès qu\u2019un des deux axes bouge — delta depuis l\u2019envoi précédent', () => {
+    assert.deepEqual(nextCursorEmission({ x: 10, y: 20 }, { x: 10, y: 21 }), { x: 10, y: 21 });
+  });
+
+  it('position non numérique : jamais émise', () => {
+    assert.equal(nextCursorEmission(null, { x: Number.NaN, y: 3 }), null);
+    assert.equal(nextCursorEmission({ x: 1, y: 1 }, { x: 2, y: Number.POSITIVE_INFINITY }), null);
+  });
+});
+
+describe('présence E03/S2 — agrégat receveur (REQ-10b/REQ-10c)', () => {
+  const ligneA = { userId: 7, pseudo: 'alice', colorIndex: 7, x: 5, y: 6 };
+
+  it('l\u2019agrégat remplace intégralement l\u2019état et horodate chaque réception', () => {
+    const premier = replaceCursors(new Map(), [ligneA], 1000);
+    assert.equal(premier.size, 1);
+    assert.deepEqual({ ...premier.get(7)!.row }, ligneA);
+    assert.equal(premier.get(7)!.seenAt, 1000);
+
+    // Remplacement complet : une ligne absente du second agrégat quitte l\u2019état (pas de merge incrémental).
+    const deuxieme = replaceCursors(premier, [{ ...ligneA, x: 9 }, { userId: 8, pseudo: 'bob', colorIndex: 8, x: 1, y: 2 }], 1500);
+    assert.equal(deuxieme.size, 2);
+    assert.deepEqual({ x: deuxieme.get(7)!.row.x }, { x: 9 });
+
+    const vide = replaceCursors(deuxieme, [], 1600); // levée explicite (re-flush d\u2019un départ).
+    assert.equal(vide.size, 0);
+  });
+
+  it('les lignes malformées sont ignorées — jamais d\u2019état corrompu', () => {
+    const etat = replaceCursors(new Map(), [ligneA], 0);
+    const filtre = replaceCursors(
+      etat,
+      [
+        ligneA,
+        { pseudo: 'sans-id', x: 1, y: 2 }, // userId absent.
+        { userId: 9, pseudo: 'bob', x: 'abc', y: 2 }, // x non numérique.
+        { userId: 10, pseudo: 'carole', x: 3 }, // y absent.
+        null,
+      ],
+      10,
+    );
+    assert.deepEqual(Array.from(filtre.keys()), [7]); // seule la ligne valide survit.
+
+    const casse = replaceCursors(etat, 'pas-un-tableau' as never, 20);
+    assert.equal(casse.size, 0); // users absent/malformé : état vidé, rien de peint.
+  });
+
+  it('couleur d\u2019avatar : teinte affectée pour un index valide (REQ-10c)', () => {
+    for (let i = 0; i < CURSOR_COLORS.length; i += 1) assert.equal(cursorColorFor(i), CURSOR_COLORS[i]);
+  });
+
+  it('couleur d\u2019avatar : hors palette → repli index 0 déterministe', () => {
+    const repli = CURSOR_COLORS[0];
+    assert.equal(cursorColorFor(CURSOR_COLORS.length), repli);
+    assert.equal(cursorColorFor(-3), repli);
+    assert.equal(cursorColorFor('deux' as never), repli);
+    assert.equal(cursorColorFor(undefined), repli);
+  });
+
+  it('palette pinée à 20 teintes — la taille pince le userId mod n du serveur (AD-6)', () => {
+    // Dérive client↔serveur impossible : realtime.ts importe CURSOR_COLORS de CE module ; ce test échoue
+    // dès qu\u2019une teinte est ajoutée/retirée sans replanifier l\u2019affectation déterministe.
+    assert.equal(CURSOR_COLORS.length, 20);
+    // Teintes vives et distinguables : toutes hexadécimales 6 chiffres, deux ensembles distincts entre elles.
+    for (const couleur of CURSOR_COLORS) assert.match(couleur, /^#[0-9A-F]{6}$/);
+    assert.equal(new Set(CURSOR_COLORS).size, 20);
+  });
+});
+
+describe('présence E03/S2 — expiration des curseurs (REQ-11)', () => {
+  const etatDeux = new Map([
+    [1, { row: { userId: 1, pseudo: 'alice', colorIndex: 1, x: 0, y: 0 }, seenAt: 5000 }],
+    [2, { row: { userId: 2, pseudo: 'bob', colorIndex: 2, x: 4, y: 4 }, seenAt: 9000 }],
+  ]);
+
+  it('la borne est bien 5 s sans rafraîchissement — pas une milliseconde de moins', () => {
+    assert.equal(CURSOR_TIMEOUT_MS, 5000); // borne du story, gelée ici.
+    const vivants = purgeExpiredCursors(etatDeux, 9999);
+    assert.equal(vivants.size, 2); // 4999 ms après alice : encore rendu.
+  });
+
+  it('expiré dès exactement 5 s — pas de ghost figé', () => {
+    const purges = purgeExpiredCursors(etatDeux, 10_000);
+    assert.deepEqual(Array.from(purges.keys()), [2]); // alice atteint >= timeout ; bob reste.
+  });
+
+  it('purge idempotente et état vide retourné tel quel', () => {
+    const premier = purgeExpiredCursors(etatDeux, 99_999);
+    assert.equal(premier.size, 0);
+    const deuxieme = purgeExpiredCursors(premier, 100_000); // re-purge : toujours vide, jamais d\u2019erreur.
+    assert.equal(deuxieme.size, 0);
+    assert.equal(purgeExpiredCursors(new Map(), 0).size, 0);
+  });
 });
\ No newline at end of file
diff --git a/_bmad-output/epic-temps-reel-equipe/tickets/story-qui-edite-ou-en-direct-curseurs-et-emplacement-reserve-plan.md b/_bmad-output/epic-temps-reel-equipe/tickets/story-qui-edite-ou-en-direct-curseurs-et-emplacement-reserve-plan.md
new file mode 100644
index 0000000..4fa25ec
--- /dev/null
+++ b/_bmad-output/epic-temps-reel-equipe/tickets/story-qui-edite-ou-en-direct-curseurs-et-emplacement-reserve-plan.md
@@ -0,0 +1,104 @@
+---
+title: 'Qui édite où en direct : curseurs et emplacement réservé'
+type: feature
+ticket: '2'
+created: '2026-12-10'
+status: in-review
+baseline_revision: '6aab75f'
+route: full
+route_source: auto
+risk: low
+review: quick
+review_source: pinned
+lenses_ran: []
+review_loop_iteration: 0
+context:
+  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** REQ-10, REQ-11, REQ-12 — OKR-1 (aucun invariant direct : INV-1a/b/c sont portées par S1, cette story affiche leur état)
+
+**Problem :** Sur le fondement WS de S1, aucun signal visuel ne montre qui édite où : les deux éditeurs avancent à l'aveugle et le refus nommé bloquant (INV-1b) arrive toujours trop tard. Demande demandeur 2026-12-10 : UX de conflit « comme Miro » — rendre visible la présence AVANT le geste pour que le refus devienne rare.
+
+**Approach :** Présence éphémère agrégée côté serveur (AD-6) : chaque client émet sa position monde à une frame près ; le serveur fusionne la room et diffuse UN `presence.cursors` par fenêtre ~100 ms, expéditeur exclu ; rendu DOM en calque sur `.world` avec expiration 5 s. Emplacement réservé : anneau `{colors.primary}` + pseudo du détenteur affiché chez les autres clients via un motif additif symétrique d'`edit.released`. Palette de présence dédiée façon Miro validée par le demandeur (2026-12-10) : **20 teintes** vives et distinguables — dimensionnées pour ~20 utilisateurs simultanés, affectation déterministe `userId mod 20`, consignées comme token `presence-palette` dans DESIGN.md.
+
+## Boundaries & Constraints
+
+**Always:**
+- Toute clause EARS du story intacte : émission ≤1/frame animée avec mouvement en delta (REQ-10a) ; agrégat unique ~100 ms expéditeur exclu (REQ-10b) ; curseur+pseudo en couleur d'avatar (REQ-10c) ; retrait à 5 s sans rafraîchissement (REQ-11) ; anneau `{colors.primary}` + nom pendant la réservation, retiré à la libération/refus (REQ-12a/b).
+- AD-6 : aucune persistance des positions de pointeur — jamais en base, registre éphémère mémoire uniquement.
+- L'état persisté `elements` reste vierge de toute donnée de présence (doctrine AD-3/S1) ; les anneaux lisent le registre WS receveur, pas `setElements`.
+
+**Never:**
+- Ne pas toucher au moteur canvas ni `viewport.ts` (gelés) — réutiliser `toWorld`, la transformation GPU `.world` et l'astuce d'échelle inverse du marquee.
+- Pas de renégociation INV-1a/b : refus nommé reste le comportement ; last-write-wins serait une décision demandeur consciente, hors périmètre.
+- Pas de polling côté client pour les curseurs ; pas de timer serveur par curseur (une fenêtre d'agrégation par room).
+- Commentaires/@mentions/notifications : story 3 du même epic (`E03/S3`).
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| REQ-10a | Émission curseur | Pointeur A bouge sur le canvas, socket ouverte | `presence.cursor {x,y}` monde ≤ 1 par frame animée avec mouvement, rien si position inchangée ; jamais émis sans connexion ouverte | WS fermée : emission ignorée silencieusement (reconnexion gérée par S1) |
+| REQ-10b | Agrégation serveur | Positions de A et B dans la room, rafales > 100 ms | UN `presence.cursors {users:[{userId,pseudo,colorIndex,x,y}]}` par fenêtre ~100 ms ; chaque destinataire ne reçoit que sa propre ligne exclue (agrégat filtré) | Payload malformé (`x`/`y` non numériques, users absent) : ligne ignorée, connexion survit |
+| REQ-10c | Rendu multi-éditeurs | `presence.cursors` reçu chez B | Curseur de A peint sur le canvas (calque monde) + pseudo, couleur = `CURSOR_COLORS[colorIndex]` ; A ne se voit jamais lui-même | colorIndex hors palette : repli index 0 déterministe |
+| REQ-11 | Expiration 5 s | A cesse de bouger ; > CURSOR_TIMEOUT_MS sans rafraîchissement | Le curseur de A est retiré du rendu chez B (aucun ghost figé) ; sortie immédiate si la socket de A ferme (ligne retirée + re-flush) | Timer client pur testable hors DOM |
+| REQ-12a | Anneau réservé par un autre | A obtient `edit.granted` sur un élément ; serveur notifie les autres (`edit.reserved {elementId, pseudo}`) | Chez B et C : anneau d'édition `{colors.primary}` + nom de A affichés sur l'emplacement pendant la réservation | Élément supprimé/rechargé entre-temps : registre nettoyé au `resource.changed` deleted / reset connexion |
+| REQ-12b | Retrait du ring | `edit.released {elementId, byPseudo}` (libération ou coupure INV-1c) | L'anneau et le nom disparaissent de l'emplacement chez les autres clients | Doublon d'événement : suppression idempotente |
+
+</frozen-after-approval>
+
+## Code Map
+
+- `app/server/realtime.ts` — hub S1 : `sendToBoard(boardId, msg, exceptConn)`, `handleReserve()` (grant/denied nommé), `releaseReservation()` → broadcast `edit.released` sortant, `leave()` libère réservations à la fermeture. Y greffer : buffer de présence par room + flush agrégé, motif `presence.cursor`, annonce `edit.reserved` au grant, sortie du curseur dans `leave()`.
+- `app/web/src/presence.ts` — module pur S1 (doctrine `selection.ts`) ; ajouter la section curseurs : constante d'expiration 5 s, garde « émettre seulement si déplacé », agrégation/merge daté, purge expirée. Ne pas modifier les fonctions de réservation/drag existantes.
+- `app/web/tests/presence.test.ts` — harnais tests purs web existant (S1) ; compléter pour la section curseurs.
+- `app/server/tests/realtime.test.ts` — tests WS serveur avec clients `ws` + cookie jar S1 (rooms, 4401, grant/denied) ; compléter matrice agrégation/anneau.
+- `app/web/src/views/CanvasBoard.tsx` — `pointerWorld()` (l. ~493) convertit écran→monde via `toWorld(vpRef)` ; `onPointerMove` (l. ~779) point d'accroche emission ; dispatch WS unique `socket.onmessage` (switch l. ~386, `edit.released` y est un no-op commenté « l'anneau arrive en S2 ») ; calques monde dans `.world` : preview drag (l. ~1359) et marquee avec échelle inverse (`borderWidth / vpRef.current.scale`, l. ~1380) = pattern réutilisable ; `applyViewport()` (l. ~473) mute le transform GPU sans re-render.
+- `app/web/src/styles.css` — tokens DESIGN.md en variables CSS ; ajouter classes curseur + anneau d'édition.
+- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` State Patterns « Édition en cours » : l'anneau `{colors.primary}` + nom de l'éditeur est la spec visuelle du ring. Palette encre actuelle : `PALETTE` dans `app/web/src/components/SelectionActionBar.tsx` (l. 42).
+
+## Tasks & Acceptance
+
+**Execution:**
+- [ ] `app/server/realtime.ts` -- motif `presence.cursor {x,y}` validé (nombres finis), buffer « dernière position par userId » par room, flush UNIQUE agrégat `presence.cursors` par fenêtre ~100 ms (`PRESENCE_FLUSH_MS`) avec `colorIndex = userId mod n` déterministe ; chaque destinataire reçoit la variante sans sa propre ligne ; `leave()` retire le curseur et re-flush ; au grant, annonce additionnelle `edit.reserved {elementId, pseudo}` aux autres -- AD-6/REQ-10a-b/REQ-12a
+- [ ] `app/web/src/presence.ts` -- section pure « curseurs » : `CURSOR_TIMEOUT_MS = 5000`, garde d'émission delta (rien si inchangé), merge daté de l'agrégat, purge `>= timeout` testable hors DOM ; export `CURSOR_COLORS` (les 20 teintes épinglées en Design Notes) — la taille pinne le `userId mod 20` serveur -- REQ-10c/REQ-11
+- [ ] `app/web/src/views/CanvasBoard.tsx` -- emission rAF-coalescée du pointeur monde (une fois par frame avec mouvement, delta) sur le calque conteneur existant ; dispatch `presence.cursors` → état React + purge périodique 5 s ; calque curseurs dans `.world` en coordonnées monde avec compensation d'échelle via variable CSS posée par `applyViewport()` ; registre receveur `reservedBy` alimenté par `edit.reserved`/`edit.released` (+ nettoyages `resource.changed` deleted, reset/déconnexion), anneau + nom rendus sur l'emplacement -- REQ-10→12b
+- [ ] `app/web/src/styles.css` + `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- classes `.remote-cursor` (glyph pointeur couleur avatar + pastille pseudo `{typography.ui-sm}`) et `.edit-ring` (contour 2 px `{colors.primary}`, offset) + puce nom de l'éditeur ; token `presence-palette` (les 20 hex) consigné dans la section colors de DESIGN.md -- REQ-10c/EXPERIENCE.md
+- [ ] `app/web/tests/presence.test.ts` -- garde delta, merge daté d'agrégat, expiration ≥ 5 s exacte et purge idempotente ; taille palette pinée à 20 (dérive client↔serveur impossible) -- matrice REQ-10a/b-c/REQ-11
+- [ ] `app/server/tests/realtime.test.ts` -- trois sockets : rafale de curseurs → UN agrégat par fenêtre reçu par chaque autre, ligne expéditeur exclue, pseudo+colorIndex présents ; payload malformé ignoré sans tuer la connexion ; fermeture socket du porteur → curseur retiré (re-flush) ; `edit.reserved` vu par les autres au grant puis anneau levé via `edit.released` existant à la libération -- matrice REQ-10b/REQ-12a/b
+
+**Acceptance Criteria:**
+- OKR-1 (mesure directe) : deux navigateurs sur le même board voient chacun bouger en direct le curseur nommé de l'autre, avec expiration après 5 s d'inactivité — vérification manuelle ci-dessous.
+- REQ-12a/b : WHEN la réservation d'un élément est accordée puis libérée (y compris par coupure INV-1c), THEN les autres clients shall afficher puis retirer l'anneau nommé sans rechargement ni ghost.
+
+## Implementation Notes
+
+## Plan Change Log
+
+## Review Triage Log
+
+## Design Notes
+
+- **Exclusion de l'expéditeur côté serveur, doctrine S1 :** `/api/me` n'expose que `pseudo` (pas d'userId client) ; à chaque flush, chaque connexion reçoit donc la variante de l'agrégat sans SA ligne — même principe que le relais drag brut (`sendToBoard(except)`), « l'expéditeur ne se voit jamais » au niveau socket. Un message agrégé par fenêtre PAR destinataire : pas de tempête N×N, un seul format `presence.cursors` côté client (remplacement d'état complet, pas de merge incrémental). Coût borné : ≤ 20 membres × quelques octets × 10 Hz sur LAN (budget arch AD-6).
+- **Motif additif `edit.reserved` :** la table de contrat arch liste `edit.released` (« ring retiré chez les autres ») sans motif d'apparition ; l'annonce au grant est le mécanisme symétrique minimal et sûr — « tout motif inconnu est ignoré des deux côtés » protège le déploiement mixte. À recopier dans la table de contrat arch (note au demandeur, hors build — les docs d'arch ne se modifient pas en build).
+- **Palette présence « comme Miro », 20 teintes (demandeur 2026-12-10) :** aucune valeur hex d'avatars Miro n'est documentée publiquement (auto-générées — community.miro.com/ask-the-community-45/username-color-24021) ; on calque le REGISTRE : 20 teintes vives, hautement distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyph pour les claires), disjointes des 6 encres du board. Set épinglé dans `CURSOR_COLORS` (presence.ts) + token `presence-palette` consigné dans DESIGN.md ; affectation serveur déterministe `userId mod 20`, test pinne la taille à 20. Au-delà de 20 simultanés les teintes se réutilisent — la pastille pseudo nommée lève toute ambiguïté (Miro fait pareil). Pas de stockage, pas de table avatars en base (AD-6/AD-2).
+- **Rendu curseurs :** calque DOM dans `.world` en coordonnées monde comme la preview drag ; glyph flèche simple rempli avec la couleur avatar + pastille pseudo. Taille écran constante malgré le zoom via `transform: scale(var(--cursor-inv-scale))`, variable posée en mutation directe par `applyViewport()` (aucun re-render React par frame — doctrine peinture GPU). Émission : rAF-coalescé sur les pointermove du conteneur existant, gated par la garde delta pure.
+- **Anneau :** contour via classe CSS sur le div élément existant (`outline: 2px solid var(--color-primary)` + offset) plus une puce nom ancrée au bord haut de l'emplacement — aucun recalage géométrique ; la sélection et les verrous E02 restent inchangés (lisibilité additive).
+
+## Verification
+
+**Commands:**
+- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur TS
+- `cd app && node --import tsx --test server/tests/realtime.test.ts web/tests/presence.test.ts` -- expected: matrice S1 inchangée + nouveaux tests curseurs/anneau verts
+- `cd app && npm test` -- expected: suite E01/E02 complète inchangée + nouveaux tests
+- `cd app && npm run build` -- expected: bundle SPA OK
+
+**Manual checks (if no CLI):**
+- Deux navigateurs connectés au même board : chaque éditeur voit le curseur nommé de l'autre bouger en direct ; l'arrêt du pointeur fait disparaître le curseur après ~5 s ; un geste d'édition réservé affiche l'anneau `{colors.primary}` + nom chez l'autre, retiré à la libération et à la coupure réseau (ligne Verify du story).
\ No newline at end of file
