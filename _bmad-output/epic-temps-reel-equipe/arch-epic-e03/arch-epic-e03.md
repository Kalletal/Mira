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