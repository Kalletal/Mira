---
title: "Architecture technique d'epic — Gestion et suppression des comptes dans les paramètres administrateur"
template: arch-epic
label: "Epic Technical Design"
version: 1.1.0
status: final
created: "2026-12-15"
updated: "2026-12-15"
sources:
  - _bmad-output/epic-gestion-comptes-admin/epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md
  - _bmad-output/initiative-roles-administration/initiative-roles-administration.md
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
  - app/server/db.ts
  - app/server/app.ts
  - app/server/governance-routes.ts
  - app/server/role-gate.ts
  - app/server/elements-routes.ts
  - app/server/comments-routes.ts
  - app/server/versions.ts
  - app/server/versions-routes.ts
  - app/server/realtime.ts
  - app/web/src/api.ts
  - app/web/src/clipboard.ts
  - app/web/src/components/SettingsDialog.tsx
  - app/web/src/components/BoardsTable.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - app/web/src/element-export.ts
  - app/server/tests/governance.test.ts
  - app/server/tests/db-migration.test.ts
  - app/web/tests-e2e/nav-settings-entry.spec.ts
---

# Architecture technique d'epic — Gestion et suppression des comptes dans les paramètres administrateur

## Table of Contents

- [Context and inherited spine](#context-and-inherited-spine) — périmètre, exigences portées, OKR cible, invariants et décisions parentes
- [Codebase grounding](#codebase-grounding) — audit du schéma SQLite, des routes, du temps réel et de l'interface `Paramètres`
- [Story seam contracts](#story-seam-contracts) — endpoints HTTP, exports partagés, garde post-it, extensions `RealtimeHub` et client `SettingsDialog`
- [Data schema and migrations](#data-schema-and-migrations) — graphe FK, migrations `comments` et `elements`, séquence transactionnelle et tolérance `Version`
- [Component and state flows](#component-and-state-flows) — flux de suppression transactionnelle + temps réel, cycle d'état modal et clavier de `Paramètres`
- [Invariants and decisions](#invariants-and-decisions) — décisions `AD-7` à `AD-12` vérifiées contre `OKR-1 -> Good` et `INV-1`, `INV-5`..`INV-8`
- [Spine impact and deferred](#spine-impact-and-deferred) — impact nul sur le socle parent et décisions différées au build par story
- [Open questions](#open-questions) — points ouverts non bloquants et prérequis de vérification pré-mise en service

## Context and inherited spine

- **Conteneur epic :** [epic-gestion-comptes-admin.md](../epic-gestion-comptes-admin.md) (risque `high`, 2 stories `S1` et `S2`, couvrant `REQ-01` à `REQ-23`).
- **PRD :** [prd-epic-gestion-comptes-admin.md](../prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md) (enjeux : usage interne / personnel).
- **Initiative et socle d'architecture parent :** [initiative-roles-administration.md](../../initiative-roles-administration/initiative-roles-administration.md) (capacités gouvernance des comptes `CAP-1` et mises à jour admin `CAP-2`) et [arch-spine-roles-administration.md](../../initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md).
- **Résultat clé cible :** nettoyage autonome des comptes fantômes (`OKR-1 -> Good` : zéro `Session` active, zéro connexion temps réel active, zéro `Tableau` possédé orphelin et zéro `Verrou` bloquant sur les tableaux d'autrui, sans casser la restauration d'historique ; prouvé par `REQ-22` et `REQ-23`).
- **Invariants portés :**
  - Enforcement serveur (`INV-1`, hérité de [initiative-roles-administration.md — Invariants](../../initiative-roles-administration/initiative-roles-administration.md#invariants)).
  - Protection du compte courant et du dernier administrateur (`INV-5`).
  - Atomicité et coupure de session (`INV-6`).
  - Confirmation avant suppression définitive (`INV-7`).
  - Préservation du redémarrage planifié (`INV-8`).
- **Décisions parentes héritées en lecture seule :**
  - Une seule garde de rôle côté serveur (`AD-1`, [arch-spine-roles-administration.md — Invariants and decisions](../../initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md#invariants-and-decisions)) — toute route admin traverse `createRoleGuard` / `roleGate`.
  - Créateur et éditeur dérivés, admin stocké (`AD-2`) — seul `users.is_admin` vit en base ; `boards.user_id` définit le créateur.
  - Redémarrage averti : immédiat avec compte à rebours 30 s ou heure choisie (`AD-6`) — hébergé intact dans `Onglet Redémarrage` (`INV-8`, `REQ-21`).

## Codebase grounding

Modules vérifiés dans le dépôt live (`app/`) :

- **Persistance SQLite (`node:sqlite`, `PRAGMA foreign_keys = ON`, WAL) — [db.ts](../../../app/server/db.ts) :**
  - `users` (`id`, `pseudo` `UNIQUE COLLATE NOCASE`, `password_hash`, `is_admin`, `created_at`).
  - Neuf références FK vers `users(id)` **sans `ON DELETE CASCADE`** bloquent `DELETE FROM users` : `sessions.user_id`, `boards.user_id`, `board_favorites.user_id`, `elements.locked_by`, `elements.created_by`, `elements.updated_by`, `comments.author_id` (`NOT NULL`), `mentions.user_id`, `notifications.actor_id`.
  - Une référence FK vers `users(id)` **avec `ON DELETE CASCADE`** : `notifications.user_id`.
  - `elements.board_id` n'a pas `ON DELETE CASCADE` (suppression explicite préalable comme dans `DELETE /api/boards/:id`, [app.ts](../../../app/server/app.ts)) ; `board_favorites`, `comments` (→ `mentions`, `notifications.comment_id SET NULL`) et `versions` cascadent sur `board_id`.
  - Contrairement à `elements` (sans table enfant, reconstruit par `ensureElementTypes`), `comments` est référencée par `mentions.comment_id`, `notifications.comment_id` et sa propre colonne `parent_id`. Un `ALTER TABLE comments RENAME` sous `PRAGMA foreign_keys = ON` réécrirait ces FK vers la table renommée ; la reconstruction doit utiliser la procédure SQLite 12 étapes (`PRAGMA foreign_keys = OFF` hors transaction → `BEGIN IMMEDIATE` → `CREATE TABLE comments_new` → copie `ORDER BY rowid ASC` → `DROP TABLE comments` → `ALTER TABLE comments_new RENAME TO comments` → index → `PRAGMA foreign_key_check` → `COMMIT` → `PRAGMA foreign_keys = ON` en `finally`), vérifiée sur le runtime Node 24 du poste.
- **Gouvernance admin et porte unique — [governance-routes.ts](../../../app/server/governance-routes.ts), [role-gate.ts](../../../app/server/role-gate.ts), [app.ts](../../../app/server/app.ts) :**
  - `registerAdminRoutes(app, { db, requireAuth })` monte `GET /api/admin/users` (tri actuel `ORDER BY id`, exclusion serveur du compte courant en place) et `PATCH /api/admin/users/:target` (cible `id` numérique ou `pseudo COLLATE NOCASE`, garde dernier admin `409`).
  - `AdminContext` ne reçoit pas encore `realtime` ; le câblage vit dans [app.ts](../../../app/server/app.ts).
  - Enveloppe d'erreur uniforme `{ error: "<message nommé en français>" }` ; `DELETE /api/boards/:id` et `DELETE /api/elements/:id` renvoient `204 No Content`.
- **Éléments, panneau Info, post-it et historique client — [elements-routes.ts](../../../app/server/elements-routes.ts), [CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx), [clipboard.ts](../../../app/web/src/clipboard.ts), [element-export.ts](../../../app/web/src/element-export.ts) :**
  - Les lignes `elements` antérieures à la story M-7 portent `created_by = NULL` et `updated_by = NULL` (`elementDtoForRow` renvoie `null`, le panneau Info affiche `—`).
  - Deux chemins écrivent `updated_by = user.id` dans [elements-routes.ts](../../../app/server/elements-routes.ts) : `PATCH /api/elements/:id` (ligne 1048) et le détachement des membres dans `DELETE /api/elements/:id` sur un cadre (ligne 1089).
  - `elementDtoForRow` (ligne 619) est actuellement privée au module `elements-routes.ts`.
  - `CanvasBoard.tsx` (ligne 5321) calcule `editorName = infoElement.updatedBy ?? creatorName` : passer `updated_by` à `NULL` sans drapeau réattribuerait la dernière édition au créateur.
  - Les post-it stockent `payload.author` en pseudo brut dans le JSON, et `refusesUnknownAuthorPseudos` vérifie `findByPseudo(db, merged.author)` sur tout `PATCH` portant `payload`, ce qui bloquerait l'édition d'un post-it dont l'auteur a été supprimé.
  - `planCopy` ([clipboard.ts](../../../app/web/src/clipboard.ts)) et `elementToCreateSpec` ([CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx), utilisé par `Ctrl+Z` après suppression) recopient `payload` tel quel vers `POST /api/boards/:boardId/elements` ; [element-export.ts](../../../app/web/src/element-export.ts) lit `payload.author` puis `createdBy`.
- **Commentaires et notifications — [comments-routes.ts](../../../app/server/comments-routes.ts) :**
  - `SELECT_COMMENT` fait un `JOIN users u ON u.id = c.author_id` qui masquerait tout commentaire à `author_id = NULL`, et `loadThread` (ligne 99) est privée à `registerCommentRoutes`.
  - `DELETE /api/comments/:commentId` autorise l'auteur ou le créateur du tableau (`owner_id`) : un commentaire anonymisé (`author_id = NULL`) reste supprimable par le créateur du tableau et refusé aux tiers.
  - `GET /api/notifications` fait un `JOIN users a ON a.id = n.actor_id` ; purger `notifications WHERE user_id = ? OR actor_id = ?` garantit zéro violation FK et zéro entrée fantôme chez autrui.
- **Versions historiques — [versions.ts](../../../app/server/versions.ts), [versions-routes.ts](../../../app/server/versions-routes.ts) :**
  - `snapshotBoard` sérialise `lock_level` et `locked_by` (entier `user_id`) dans `versions.payload`.
  - `restoreVersion` réinsère `element.locked_by` sans vérifier son existence dans `users`, provoquant une violation FK si le poseur du verrou a été supprimé (`REQ-15`).
- **Temps réel WebSocket — [realtime.ts](../../../app/server/realtime.ts), [CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx) :**
  - `RealtimeHub` expose `attach`, `broadcastResource`, `broadcastComment`, `announce`, `closeAll` (pas encore de coupure ciblée par `userId`).
  - `leave(conn)` calcule `const removed = room?.delete(conn) ?? false` (ligne 231) mais omet `removed &&` avant `opts.onBoardEmpty(conn.boardId)` (ligne 236) : appeler `leave(conn)` puis `socket.close()` déclencherait deux captures `session-end` dans la même seconde (`versions.ts:100` compare par inégalité stricte).
  - Côté client, `socket.onclose` stoppe toute boucle de reconnexion sur `event.code === 4401` (`UNAUTH_CODE`).
- **Interface `Paramètres` et tests — [SettingsDialog.tsx](../../../app/web/src/components/SettingsDialog.tsx), [BoardsTable.tsx](../../../app/web/src/components/BoardsTable.tsx), [styles.css](../../../app/web/src/styles.css), [api.ts](../../../app/web/src/api.ts), [governance.test.ts](../../../app/server/tests/governance.test.ts), [db-migration.test.ts](../../../app/server/tests/db-migration.test.ts), [nav-settings-entry.spec.ts](../../../app/web/tests-e2e/nav-settings-entry.spec.ts) :**
  - `SettingsDialog` attend une saisie non vide avant d'appeler `GET /api/admin/users`, plafonne l'affichage à `MAX_RESULTS = 8` et empile `Comptes` et `Redémarrage` sans onglets.
  - Trois pièges de couture live dans `SettingsDialog.tsx` : `refresh(q)` efface `error` à la ligne 119 (effacerait la bannière `404` au rafraîchissement `REQ-18`), `searchRef.current?.focus()` vit dans l'effet `keydown` à la ligne 78 (volerait le focus du `Popup de confirmation` dès que son état rejoint les dépendances), et l'écouteur `keydown` en phase captante ferme toute la popup sur `Escape`.
  - Les tests existants `governance.test.ts` (pseudos `alice`, `bob`, `carole`) restent compatibles avec le tri alphabétique `COLLATE NOCASE`.

## Story seam contracts

Toutes les coutures ci-dessous sont internes au monolithe SPA ↔ Express de cet epic (aucun client externe ni epic sœur consommateur : pas de fichier `contract.yaml` émis à côté de ce document).

### Exports partagés entre modules serveur et client

- `DELETED_ACCOUNT_LABEL = 'Compte supprimé'` : exporté depuis [db.ts](../../../app/server/db.ts) et consommé par `governance-routes.ts`, `elements-routes.ts` et `comments-routes.ts` ; constante miroir exportée depuis [api.ts](../../../app/web/src/api.ts) et consommée par [clipboard.ts](../../../app/web/src/clipboard.ts) et [CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx).
- `loadElementDto(db: DatabaseSync, id: string)` : helper exporté depuis [elements-routes.ts](../../../app/server/elements-routes.ts) pour que `governance-routes.ts` produise le DTO exact d'un élément tiers avant `broadcastResource('updated')`.
- `loadCommentThread(db: DatabaseSync, rootId: string)` : helper exporté depuis [comments-routes.ts](../../../app/server/comments-routes.ts) pour que `governance-routes.ts` produise le `ThreadDto` exact d'un fil anonymisé avant `broadcastComment('created')`.

### Endpoints d'administration ([governance-routes.ts](../../../app/server/governance-routes.ts))

| Méthode & route | Garde | Paramètres / Corps | Réponse succès | Refus nommés (`{ error }`) | Stories |
| --- | --- | --- | --- | --- | --- |
| `GET /api/admin/users` | `roleGate('admin')` (`INV-1`, `AD-1`) | Query `?q=<filtre>` optionnelle (trimée, LIKE échappé `% _ \`, insensible à la casse) | `200 { users: AdminAccountDto[] }` triés `ORDER BY pseudo COLLATE NOCASE ASC, id ASC`, sans troncature, `id != user.id` exclu côté serveur (`REQ-03`..`REQ-05`) | `401` « Non authentifié. » · `403` « Réservé aux administrateurs. » | S1, S2 |
| `PATCH /api/admin/users/:target` | `roleGate('admin')` | `:target` = `id` numérique ou `pseudo` (`COLLATE NOCASE`) ; body `{ isAdmin: boolean }` | `200 { user: AdminAccountDto }` — contrat E01 inchangé (`REQ-06`) | `400`, `401`, `403`, `404` « Utilisateur introuvable. » · `409` « Au moins un administrateur est requis. » | S1 |
| `DELETE /api/admin/users/:target` | `roleGate('admin')` (`INV-1`, `AD-1`) | `:target` = `id` numérique ou `pseudo` (`COLLATE NOCASE`) ; query `?purgeCollaborative=true\|false` (défaut `false` si absent ; toute autre valeur refusée) | `204 No Content` (corps vide, cohérent avec `DELETE /api/boards/:id` et `DELETE /api/elements/:id`) | `400` « Paramètre « purgeCollaborative » invalide : vrai ou faux attendu. » · `401` « Non authentifié. » · `403` « Réservé aux administrateurs. » · `404` « Utilisateur introuvable. » · `409` « Au moins un administrateur est requis. » · `409` « Impossible de supprimer votre propre compte. » (`INV-5`, `REQ-17`) | S2 |

Ordre normatif des gardes sur `DELETE /api/admin/users/:target` :
1. Le serveur exécute `requireAdmin` avant toute lecture métier (`401` puis `403`).
2. Le serveur valide `req.query.purgeCollaborative` : absent → `false`, `'true'` → `true`, `'false'` → `false`, autre → `400` nommé.
3. Le serveur ouvre `BEGIN IMMEDIATE` et résout `:target` (`^\d+$` → `id`, sinon `pseudo COLLATE NOCASE`) : absent → `ROLLBACK` + `404` « Utilisateur introuvable. ».
4. Si `target.is_admin === 1`, le serveur compte `SELECT COUNT(*) FROM users WHERE is_admin = 1` dans la transaction : `<= 1` → `ROLLBACK` + `409` « Au moins un administrateur est requis. ». (Evalué **avant** l'auto-suppression car un administrateur unique qui appelle la route est nécessairement `target.id === user.id` ; cet ordre rend les deux refus `409` atteignables et testables en HTTP.)
5. Le serveur compare `target.id === user.id` : égalité (avec ≥ 2 administrateurs) → `ROLLBACK` + `409` « Impossible de supprimer votre propre compte. ».

### Contrats DTO éléments, post-it et commentaires

- **Éléments ([elements-routes.ts](../../../app/server/elements-routes.ts)) :**
  - `elementDtoForRow` renvoie `createdBy = DELETED_ACCOUNT_LABEL` si `created_by_deleted === 1`, sinon `userPseudoById(ctx, row.created_by, cache)`.
  - `elementDtoForRow` renvoie `updatedBy = DELETED_ACCOUNT_LABEL` si `updated_by_deleted === 1`, sinon `userPseudoById(ctx, row.updated_by, cache)`.
  - Une ligne legacy (`created_by = NULL`, `created_by_deleted = 0`) conserve `createdBy: null` (le panneau Info affiche `—`).
  - Les deux chemins qui écrivent `updated_by = user.id` dans `elements-routes.ts` (`PATCH /api/elements/:id` et le détachement des membres dans `DELETE /api/elements/:id` sur un cadre) écrivent aussi `updated_by_deleted = 0`.
  - `refusesUnknownAuthorPseudos` :
    - Sur `PATCH /api/elements/:id`, le serveur valide `payload.author` uniquement si le corps entrant contient explicitement la clé `'author'` avec une chaîne non nulle. Un post-it conservé portant `payload.author = 'Compte supprimé'` reste donc éditable (contenu, couleur, position, étiquettes, `hideAuthor`, ou retrait via `author: null`).
    - Sur `POST` et `PATCH` avec `'author'` explicite, le serveur rejette `DELETED_ACCOUNT_LABEL` (comparaison insensible à la casse) en `400` nommé.
    - Côté client, `planCopy` ([clipboard.ts](../../../app/web/src/clipboard.ts)) et `elementToCreateSpec` ([CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx), utilisé par `Ctrl+Z`) retirent `payload.author` lorsqu'il vaut `DELETED_ACCOUNT_LABEL` pour éviter tout refus `400` au collage, à la duplication ou à l'annulation d'une suppression.
- **Commentaires ([comments-routes.ts](../../../app/server/comments-routes.ts)) :**
  - `SELECT_COMMENT` utilise `LEFT JOIN users u ON u.id = c.author_id` et expose `COALESCE(u.pseudo, 'Compte supprimé') AS author_pseudo`.
  - `ThreadDto` (`authorPseudo: string`) conserve sa forme exacte sans changement côté client.
- **Panneau Info ([CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx)) :**
  - Lorsque `infoElement.updatedBy` vaut `'Compte supprimé'`, `editorName` vaut `'Compte supprimé'` sans repli sur `creatorName`. Pour une ligne legacy sans `updatedBy` (`null`), le repli sur `creatorName` reste intact.

### Extension additive `RealtimeHub` ([realtime.ts](../../../app/server/realtime.ts))

- `AdminContext` ([governance-routes.ts](../../../app/server/governance-routes.ts)) accepte `realtime?: Pick<RealtimeHub, 'disconnectUser' | 'broadcastResource' | 'broadcastComment'>` (injecté par [app.ts](../../../app/server/app.ts), optionnel hors WS).
- Correctif de garde dans `leave(conn)` ([realtime.ts](../../../app/server/realtime.ts#L236)) : conditionner `opts.onBoardEmpty(conn.boardId)` par `if (removed && (rooms.get(conn.boardId)?.size ?? 0) === 0 && opts.onBoardEmpty)` pour empêcher toute double capture `session-end` lorsqu'un appel direct à `leave(conn)` précède l'événement `'close'`.
- Nouvelle méthode `disconnectUser(userId: number): number` sur `RealtimeHub` :
  - Parcourt une copie de chaque room (`Array.from(room)`) et traite chaque connexion où `conn.user.id === userId`.
  - Exécute `leave(conn)` (libère `reservations`, retire le curseur, diffuse `presence.roster`) puis ferme chaque socket en état `OPEN` ou `CONNECTING` par `conn.socket.close(UNAUTH_CODE, UNAUTH_REASON)` (`4401`, « Non authentifié. »).
  - Retourne le nombre de connexions coupées.
- Resynchronisation post-commit des tableaux tiers (motifs existants uniquement, `excludeUserId = null`) :
  - Exclure tous les `deletedElementIds` de l'ensemble `updatedElementIds` avant émission.
  - Pour chaque élément survivant dans `updatedElementIds`, charger `loadElementDto(db, id)` et émettre `broadcastResource(boardId, { action: 'updated', element }, null)`.
  - Pour chaque élément dans `deletedElementIds`, émettre `broadcastResource(boardId, { action: 'deleted', id }, null)`.
  - Pour chaque commentaire supprimé, émettre `broadcastComment(boardId, { action: 'deleted', id }, null)`.
  - Pour chaque fil anonymisé (racine ou réponse), charger `loadCommentThread(db, rootId)` et émettre `broadcastComment(boardId, { action: 'created', thread }, null)`.

### Contrat client `api.ts` et `SettingsDialog` (couture `S1` ↔ `S2`)

- [api.ts](../../../app/web/src/api.ts) :
  - `listAdminUsers(q?: string): Promise<AdminAccountDto[]>` : appelé dès l'ouverture de `Onglet Comptes` avec `q = ''` (`REQ-03`).
  - `deleteAdminUser(idOrPseudo: number | string, opts?: { purgeCollaborative?: boolean }): Promise<void>` : appelle `DELETE /api/admin/users/${encodeURIComponent(String(idOrPseudo))}?purgeCollaborative=${opts?.purgeCollaborative ? 'true' : 'false'}`.
- [SettingsDialog.tsx](../../../app/web/src/components/SettingsDialog.tsx) :
  - `S1` structure la popup en onglets ARIA (`role="tablist"`, `role="tab"`, `role="tabpanel"`) avec `Comptes` actif par défaut et `Redémarrage` intact (`INV-8`, `REQ-01`, `REQ-21`), retire `MAX_RESULTS = 8`, affiche tous les autres comptes dans une zone scrollable à hauteur bornée (`REQ-02`, `REQ-03`, `REQ-20`) et conserve `Promouvoir` / `Rétrograder` (`REQ-06`).
  - `S1` prépare deux coutures consommées par `S2` :
    1. `refresh(q, opts?: { preserveError?: boolean })` : ne remet `error` à `null` au succès que si `!opts?.preserveError` (afin que le rafraîchissement après une erreur `404` conserve la bannière visible selon `REQ-18`).
    2. Le focus initial sur `searchRef` vit dans un `useEffect` dédié au montage / changement d'onglet vers `Comptes`, séparé de l'effet `keydown` global (afin que l'ouverture du `Popup de confirmation` ne perde jamais son focus).
  - `S2` ajoute sur chaque ligne le bouton unitaire `Supprimer` (`REQ-07`) et le `Popup de confirmation` (`INV-7`, `REQ-08`, `REQ-09`, `REQ-16`, `REQ-18`, `REQ-19`, `REQ-22`) ; sur réponse `204`, `S2` incrémente `searchSeqRef` avant de retirer la ligne de `accounts` afin qu'aucune réponse `GET` en vol plus ancienne ne réinsère le compte supprimé.

## Data schema and migrations

### Graphe des relations vers `users` et politique de suppression

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "DELETE (toujours)"
    USERS ||--o{ BOARDS : "DELETE + elements (toujours)"
    USERS ||--o{ BOARD_FAVORITES : "DELETE (toujours)"
    USERS ||--o{ MENTIONS : "DELETE (toujours)"
    USERS ||--o{ NOTIFICATIONS : "DELETE user_id ou actor_id"
    USERS ||--o{ ELEMENTS : "verrou=none ; conserve ou purge"
    USERS ||--o{ COMMENTS : "conserve=NULL ; purge=DELETE ou anonymise racine"
    BOARDS ||--o{ ELEMENTS : "DELETE avant board"
    BOARDS ||--o{ COMMENTS : "ON DELETE CASCADE"
    BOARDS ||--o{ VERSIONS : "ON DELETE CASCADE ; restore tolere locked_by"
    BOARDS ||--o{ BOARD_FAVORITES : "ON DELETE CASCADE"
    COMMENTS ||--o{ COMMENTS : "parent_id ON DELETE CASCADE"
    COMMENTS ||--o{ MENTIONS : "ON DELETE CASCADE"
    COMMENTS ||--o{ NOTIFICATIONS : "comment_id ON DELETE SET NULL"

    ELEMENTS {
        text id PK
        text board_id FK
        int locked_by FK "nullable"
        int created_by FK "nullable"
        int updated_by FK "nullable"
        int created_by_deleted "NEW default 0"
        int updated_by_deleted "NEW default 0"
    }
    COMMENTS {
        text id PK
        text board_id FK
        text parent_id FK "nullable CASCADE"
        int author_id FK "MIGRE nullable"
    }
```

### Migrations idempotentes dans `migrate()` ([db.ts](../../../app/server/db.ts))

#### Migration 1 — `comments.author_id` nullable (reconstruction SQLite 12 étapes)

- **Garde idempotente :** interroger `PRAGMA table_info(comments)`. Si la colonne `author_id` porte `notnull === 0`, sortir sans rien toucher (bases neuves déjà créées avec `author_id INTEGER REFERENCES users(id)` dans `SCHEMA`, ou bases déjà migrées).
- **Séquence transactionnelle vérifiée sur `node:sqlite` Node 24 :**
  1. Hors transaction : `PRAGMA foreign_keys = OFF`.
  2. Dans `try { db.exec('BEGIN IMMEDIATE'); ... db.exec('COMMIT'); } catch (err) { rollback; throw err; } finally { db.exec('PRAGMA foreign_keys = ON'); }` :
     - `CREATE TABLE comments_new (...)` avec la définition exacte de `comments` sauf `author_id INTEGER REFERENCES users(id)` (sans `NOT NULL`).
     - `INSERT INTO comments_new (id, board_id, parent_id, author_id, x, y, body, created_at) SELECT id, board_id, parent_id, author_id, x, y, body, created_at FROM comments ORDER BY rowid ASC`.
     - `DROP TABLE comments`.
     - `ALTER TABLE comments_new RENAME TO comments`.
     - `CREATE INDEX IF NOT EXISTS idx_comments_board_parent ON comments(board_id, parent_id)`.
     - Exécuter `PRAGMA foreign_key_check` : toute ligne retournée déclenche une exception et `ROLLBACK`.
- **Sécurité de rollback :** toute erreur avant `COMMIT` annule intégralement la reconstruction ; la table `comments` d'origine reste intacte et `PRAGMA foreign_keys = ON` est rétabli dans `finally`.

#### Migration 2 — Drapeaux d'auteur supprimé sur `elements` (additif)

- **Garde idempotente :** réutiliser la lecture `PRAGMA table_info(elements)` dans `migrate()` ([db.ts](../../../app/server/db.ts#L255-L262)).
  - Ajouter `created_by_deleted INTEGER NOT NULL DEFAULT 0` et `updated_by_deleted INTEGER NOT NULL DEFAULT 0` dans `ELEMENTS_DDL` et par `ALTER TABLE elements ADD COLUMN ...` si absents.
- **Sécurité de rollback :** colonnes additives à valeur par défaut `0`, sans reconstruction de table ni effet sur les lignes legacy.

### Séquence ordonnée de suppression dans `BEGIN IMMEDIATE` (`DELETE /api/admin/users/:target`)

Toutes les opérations SQL suivantes s'exécutent dans UNE transaction `BEGIN IMMEDIATE` (`INV-6`). Les fichiers images sur disque (`assetDir`) ne sont jamais supprimés (non-goal).

1. **Gardes sous verrou d'écriture (`INV-5`) :** résoudre `target` (`id`, `pseudo`, `is_admin`) → `404` si absent ; si `target.is_admin === 1` et `COUNT(*) WHERE is_admin = 1 <= 1` → `409` « Au moins un administrateur est requis. » ; si `target.id === user.id` → `409` « Impossible de supprimer votre propre compte. ».
2. **Sessions, favoris, mentions et notifications (`REQ-10`) :**
   - `DELETE FROM sessions WHERE user_id = ?`
   - `DELETE FROM board_favorites WHERE user_id = ?`
   - `DELETE FROM mentions WHERE user_id = ?`
   - `DELETE FROM notifications WHERE user_id = ? OR actor_id = ?`
3. **Tableaux possédés (`REQ-10`) :**
   - `DELETE FROM elements WHERE board_id IN (SELECT id FROM boards WHERE user_id = ?)`
   - `DELETE FROM boards WHERE user_id = ?` (cascade SQL automatique sur `board_favorites`, `comments` → `mentions` / `notifications.comment_id SET NULL`, et `versions` de ces tableaux).
4. **Levée des verrous sur tous les tableaux tiers (`REQ-11`) :**
   - Collecter les `(id, board_id)` où `locked_by = ?` dans `updatedElements` et `touchedBoardIds`, puis `UPDATE elements SET lock_level = 'none', locked_by = NULL WHERE locked_by = ?` (appliqué dans les deux modes).
5. **Traitement du contenu collaboratif sur tableaux tiers :**
   - **Si `purgeCollaborative = false` (`REQ-12`, défaut) :**
     - Collecter dans `updatedElements` et `touchedBoardIds` les éléments tiers où `created_by = ?`, `updated_by = ?`, ou (`type = 'sticky'` avec `payload.author` égal à `target.pseudo` insensible à la casse).
     - `UPDATE elements SET created_by = NULL, created_by_deleted = 1 WHERE created_by = ?`
     - `UPDATE elements SET updated_by = NULL, updated_by_deleted = 1 WHERE updated_by = ?`
     - Réécrire `payload.author = DELETED_ACCOUNT_LABEL` sur les post-it tiers correspondants sans modifier `updated_by`.
     - Collecter les fils tiers impactés `(COALESCE(parent_id, id), board_id)` dans `updatedThreads`, puis `UPDATE comments SET author_id = NULL WHERE author_id = ?`.
   - **Si `purgeCollaborative = true` (`REQ-13`, `REQ-14`) :**
     - **Cadres et enfants d'autrui :** lister les `id` et `board_id` de `elements WHERE type = 'frame' AND created_by = ?`. Pour chaque élément d'autrui (`created_by IS NULL OR created_by != ?`) sur ces tableaux dont `payload.frameId` figure dans cet ensemble, supprimer la clé `frameId` du JSON `payload` (en gardant `updated_by` intact) et ajouter `(id, board_id)` à `updatedElements` et `touchedBoardIds`.
     - **Éléments créés par le compte supprimé (même verrouillés par autrui) :** collecter `(id, board_id)` dans `deletedElements` et `touchedBoardIds`, puis `DELETE FROM elements WHERE created_by = ?`.
     - **Dernière édition et `payload.author` sur éléments d'autrui :** collecter `(id, board_id)` des éléments où `updated_by = ?` ou (`type = 'sticky'` avec `payload.author` égal à `target.pseudo` insensible à la casse) dans `updatedElements` et `touchedBoardIds` ; exécuter `UPDATE elements SET updated_by = NULL, updated_by_deleted = 1 WHERE updated_by = ?` et retirer `payload.author` (`author = null`) sur les post-it d'autrui correspondants.
     - **Commentaires sur tableaux tiers :**
       - Réponses du compte supprimé : collecter `(id, board_id)` dans `deletedComments`, puis `DELETE FROM comments WHERE author_id = ? AND parent_id IS NOT NULL`.
       - Racines du compte supprimé **avec** au moins une réponse d'autrui (`EXISTS (SELECT 1 FROM comments r WHERE r.parent_id = c.id AND (r.author_id IS NULL OR r.author_id != ?))`) : collecter `(id, board_id)` dans `updatedThreads`, puis `UPDATE comments SET author_id = NULL WHERE id = ?` (auteur anonymisé en « Compte supprimé », corps conservé pour le contexte des réponses d'autrui).
       - Racines du compte supprimé **sans** réponse d'autrui : collecter `(id, board_id)` dans `deletedComments`, puis `DELETE FROM comments WHERE id = ?` (cascade sur mentions).
6. **Horodatage des tableaux tiers modifiés :** exécuter `UPDATE boards SET updated_at = datetime('now') WHERE id = ?` pour chaque `boardId` dans `touchedBoardIds` (union des étapes 4 et 5).
7. **Suppression du compte :** `DELETE FROM users WHERE id = ?`.
8. **`COMMIT`** — toute exception déclenche `ROLLBACK` intégral (`INV-6`) et renvoie `500` nommé.

### Tolérance de restauration des `Version` historiques ([versions.ts](../../../app/server/versions.ts))

- Dans `restoreVersion()`, à l'intérieur de `BEGIN IMMEDIATE` et avant la boucle d'insertion :
  - Préparer `SELECT 1 FROM users WHERE id = ?` pour vérifier l'existence de `const lockedBy = element.locked_by ?? null`.
  - Si `lockedBy !== null` et que cet utilisateur n'existe plus dans `users`, insérer `lock_level = 'none'` et `locked_by = null` (`REQ-15`) ; sinon conserver `element.lock_level` et `lockedBy` à l'identique (non-régression des verrous restaurés pour les comptes actifs).

## Component and state flows

### Flux de suppression transactionnelle et resynchronisation temps réel

```mermaid
sequenceDiagram
    participant Admin as "Administrateur (SettingsDialog)"
    participant API as "governance-routes (DELETE)"
    participant DB as "SQLite (BEGIN IMMEDIATE)"
    participant RT as "RealtimeHub (ws)"
    participant Target as "Onglets du compte supprimé"
    participant Peers as "Autres membres sur tableaux tiers"

    Admin->>API: "DELETE /api/admin/users/:target?purgeCollaborative=bool"
    API->>API: "roleGate('admin') + validation query"
    alt "Non-admin (401/403) ou query invalide (400)"
        API-->>Admin: "400 / 401 / 403 { error }"
    else "Autorisé"
        API->>DB: "BEGIN IMMEDIATE + gardes 404 / dernier admin 409 / self 409"
        alt "Garde violée ou erreur SQLite"
            DB-->>API: "ROLLBACK"
            API-->>Admin: "404 / 409 / 500 { error }"
        else "Suppression atomique réussie"
            DB-->>API: "COMMIT (sessions, boards, verrous, collab, user)"
            API->>RT: "disconnectUser(target.id)"
            RT->>Target: "leave() + close(4401, 'Non authentifié.')"
            RT-->>Peers: "edit.released + presence.cursors + presence.roster"
            API->>RT: "broadcastResource (updated \\ deleted) + broadcastComment"
            RT-->>Peers: "resource.changed + comment.created / comment.deleted"
            API-->>Admin: "204 No Content"
            Admin->>Admin: "Ferme Popup de confirmation, incrémente searchSeqRef, retire la ligne"
        end
    end
```

### Cycle d'état de `Paramètres` et `Popup de confirmation`

```mermaid
stateDiagram-v2
    [*] --> OngletComptes: "Ouverture Paramètres (chargement A->Z sans troncature)"
    OngletComptes --> OngletRedemarrage: "Clic onglet Redémarrage"
    OngletRedemarrage --> OngletComptes: "Clic onglet Comptes"
    OngletComptes --> OngletComptes: "Saisie / vidage recherche (anti-course searchSeqRef)"
    OngletComptes --> ConfirmationOuverte: "Clic Supprimer sur une ligne (case collab décochée)"
    ConfirmationOuverte --> OngletComptes: "Annuler / Échap / clic scrim (Paramètres reste ouvert)"
    ConfirmationOuverte --> SuppressionEnVol: "Clic « Supprimer définitivement » (actions désactivées)"
    SuppressionEnVol --> OngletComptes: "204 OK (searchSeqRef++ et ligne retirée immédiatement)"
    SuppressionEnVol --> OngletComptes: "Erreur serveur (popup fermé, bannière erreur ; refresh preserveError si 404)"
    OngletComptes --> [*]: "Échap / ✕ / clic scrim"
    OngletRedemarrage --> [*]: "Échap / ✕ / clic scrim"
```

### Frontières de composants et invariants d'interface

- **Arbitrage clavier et focus dans `SettingsDialog` :**
  - Le focus initial du champ de recherche vit dans un effet séparé de l'écouteur `keydown` global afin qu'un changement d'état du `Popup de confirmation` ne renvoie jamais le focus sur la recherche.
  - Un unique écouteur `window.addEventListener('keydown', onKey, true)` gère les deux couches : lorsque `Popup de confirmation` est ouvert, `Tab` boucle dans ses éléments focusables et `Escape` ferme seul `Popup de confirmation` hors requête en vol (`REQ-16`, `REQ-19`).
  - Pendant `SuppressionEnVol`, le bouton « Supprimer définitivement » et le bouton « Annuler » sont désactivés, et le clic extérieur sur le scrim du `Popup de confirmation` est ignoré.
- **Compacité bornée (`REQ-02`) :** le panneau `.settings-panel` garde sa hauteur maximale contrainte et la liste `.settings-list` dans `Onglet Comptes` dispose d'une hauteur bornée à défilement interne (`overflow-y: auto`) pour conserver une hauteur compacte de 0 à N comptes.
- **Isolation de `Onglet Redémarrage` (`INV-8`, `REQ-21`) :** `SettingsDialog` conserve les états `restartAt`, `restartBusy` et `restartFeedback` lors des bascules d'onglet et n'altère aucun contrat de `/api/admin/update/restart`.

## Invariants and decisions

Les décisions locales poursuivent la numérotation au-dessus de `AD-6` du socle parent [arch-spine-roles-administration.md](../../initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md).

### AD-7 — Suppression atomique gardée sous `BEGIN IMMEDIATE` [ADOPTED]
- **Binds:** `DELETE /api/admin/users/:target` dans [governance-routes.ts](../../../app/server/governance-routes.ts), `api.deleteAdminUser` dans [api.ts](../../../app/web/src/api.ts).
- **Prevents:** suppression partielle sur erreur SQLite, race condition supprimant le dernier `Administrateur`, branche `409` inatteignable, ou contournement de `roleGate`.
- **Rule:** `governance-routes` applique `createRoleGuard('admin')` (`401`/`403`) et valide `?purgeCollaborative=true|false` (défaut `false`, sinon `400`). Sous `BEGIN IMMEDIATE`, `governance-routes` vérifie l'existence (`404`), le dernier `Administrateur` (`409`), puis l'auto-suppression (`409`). La transaction exécute toutes les écritures SQL, déclenche `ROLLBACK` sur erreur (`500`) et renvoie `204 No Content` après `COMMIT`.
- **Why:** garantit `INV-1`, `INV-5`, `INV-6` et `OKR-1 -> Good` (zéro session, tableau possédé ou verrou résiduel).

### AD-8 — Reconstruction SQLite 12 étapes pour `comments` et drapeaux additifs sur `elements` [ADOPTED]
- **Binds:** `SCHEMA` et `migrate()` dans [db.ts](../../../app/server/db.ts), `SELECT_COMMENT` dans [comments-routes.ts](../../../app/server/comments-routes.ts), `elements-routes.ts`.
- **Prevents:** corruption des clés étrangères de `mentions`/`notifications`, confusion entre lignes legacy (`—`) et comptes supprimés, ou réattribution silencieuse de `updatedBy`.
- **Rule:** `migrate()` rend `comments.author_id` nullable via la reconstruction SQLite 12 étapes gardée par `PRAGMA table_info(comments)` et `PRAGMA foreign_key_check`. `migrate()` ajoute `created_by_deleted` et `updated_by_deleted` (`DEFAULT 0`) sur `elements` par `ALTER TABLE` idempotent. `comments-routes` lit les auteurs via `LEFT JOIN users` avec repli `DELETED_ACCOUNT_LABEL` (`'Compte supprimé'`). `elements-routes` remet `updated_by_deleted = 0` sur `PATCH /api/elements/:id` et lors du détachement d'un cadre dans `DELETE /api/elements/:id`.
- **Why:** vérifié sur `node:sqlite` Node 24 ; conserve 100 % des cascades existantes et la compatibilité des lignes legacy.

### AD-9 — Réécriture de `payload.author` et garde ciblée sur les post-it [ADOPTED]
- **Binds:** suppression dans [governance-routes.ts](../../../app/server/governance-routes.ts), `refusesUnknownAuthorPseudos` dans [elements-routes.ts](../../../app/server/elements-routes.ts), `planCopy` ([clipboard.ts](../../../app/web/src/clipboard.ts)), `elementToCreateSpec` ([CanvasBoard.tsx](../../../app/web/src/views/CanvasBoard.tsx)).
- **Prevents:** post-it conservés devenant ineditables ou impossibles à dupliquer/annuler, usurpation manuelle de `'Compte supprimé'`, ou persistance du pseudo supprimé.
- **Rule:** Lors d'une suppression de `Compte`, `governance-routes` réécrit `payload.author` correspondant en `'Compte supprimé'` (conservation) ou `null` (purge sur post-it tiers). `elements-routes` applique `refusesUnknownAuthorPseudos` sur `PATCH` uniquement quand la requête modifie `payload.author` vers une chaîne non nulle. `elements-routes` refuse toute assignation manuelle de `'Compte supprimé'` sur `POST` et `PATCH`. `planCopy` et `elementToCreateSpec` retirent `payload.author` lorsqu'il vaut `'Compte supprimé'`.
- **Why:** satisfait `REQ-12` sans casser l'édition, la duplication ni le `Ctrl+Z` ultérieurs.

### AD-10 — Coupure WebSocket `4401` et resync live post-commit [ADOPTED]
- **Binds:** `RealtimeHub.leave` et `disconnectUser` ([realtime.ts](../../../app/server/realtime.ts)), [app.ts](../../../app/server/app.ts), [governance-routes.ts](../../../app/server/governance-routes.ts).
- **Prevents:** double capture `session-end`, coupure avant `ROLLBACK`, boucle de reconnexion du compte supprimé, ou état périmé sur les tableaux tiers ouverts.
- **Rule:** `RealtimeHub.leave` garde `opts.onBoardEmpty` par `removed &&` pour éviter toute double capture `session-end`. Après `COMMIT`, `governance-routes` appelle `realtime.disconnectUser(target.id)` qui exécute `leave` puis ferme chaque socket active en `4401` (« Non authentifié. »). Ensuite, `governance-routes` diffuse les mutations nettes des tableaux tiers via `resource.changed`, `comment.created` et `comment.deleted`.
- **Why:** réutilise la garde anti-reconnexion `4401` de `CanvasBoard.tsx` sans nouveau motif WebSocket (`INV-6`, `REQ-11`, `OKR-1 -> Good`).

### AD-11 — Restauration tolérante des `Version` sur verrouilleur supprimé [ADOPTED]
- **Binds:** `restoreVersion` dans [versions.ts](../../../app/server/versions.ts).
- **Prevents:** erreur de contrainte FK `500` lors de la restauration d'une `Version` contenant un `Verrou` posé par un `Compte` supprimé.
- **Rule:** Dans `restoreVersion`, le serveur vérifie pour chaque élément que `element.locked_by ?? null` existe dans `users`. Si ce `Compte` n'existe plus, `restoreVersion` insère `lock_level = 'none'` et `locked_by = null`. Si ce `Compte` existe encore, `restoreVersion` conserve `lock_level` et `locked_by` à l'identique.
- **Why:** garantit `REQ-15` et `OKR-1 -> Good` sans modifier la restauration pour les comptes actifs.

### AD-12 — Coque à onglets, arbitrage clavier unique et confirmation confinée [ADOPTED]
- **Binds:** [SettingsDialog.tsx](../../../app/web/src/components/SettingsDialog.tsx).
- **Prevents:** régression sur `Onglet Redémarrage`, fermeture de `Paramètres` sur `Échap` depuis `Popup de confirmation`, vol de focus, ou double soumission.
- **Rule:** `SettingsDialog` sépare `Onglet Comptes` et `Onglet Redémarrage` sans modifier les appels ni les retours de `/api/admin/update/restart`. `SettingsDialog` garde un écouteur `keydown` unique en phase captante, dissocié du focus initial de recherche. Tant que `Popup de confirmation` est ouvert, `Tab` y reste confiné et `Échap` ferme seul `Popup de confirmation` hors requête en vol. Pendant une suppression en vol, `Popup de confirmation` désactive « Supprimer définitivement », désactive « Annuler » et ignore le clic extérieur. À chaque ouverture de `Popup de confirmation`, la case « Supprimer le contenu collaboratif » s'initialise décochée.
- **Why:** garantit `INV-7`, `INV-8`, `REQ-09`, `REQ-16`, `REQ-19` et `REQ-21`.

### Vérification contre les invariants et `OKR-1 -> Good`

| Cible / Invariant | Décisions porteuses | Vérification |
| --- | --- | --- |
| `OKR-1 -> Good` (`REQ-22`, `REQ-23`) | `AD-7`, `AD-8`, `AD-10`, `AD-11` | Zéro `Session`, zéro WS actif, zéro `Tableau` possédé, zéro `Verrou` résiduel, restauration `Version` intacte, retrait immédiat UI ; prouvé par `server/tests` et `web/tests-e2e`. |
| `INV-1` Enforcement serveur (hérité) | `AD-1` (parent), `AD-7` | `createRoleGuard('admin')` sur `GET`, `PATCH`, `DELETE /api/admin/users*` avant toute lecture ou écriture. |
| `INV-5` Compte courant & dernier admin | `AD-7` | Dernier `Administrateur` vérifié avant auto-suppression dans `BEGIN IMMEDIATE` ; deux refus nommés `409` testables en HTTP. |
| `INV-6` Atomicité & coupure session | `AD-7`, `AD-10` | Transaction unique `BEGIN IMMEDIATE` + `ROLLBACK` sur erreur ; `disconnectUser` `4401` post-commit avec garde `removed &&`. |
| `INV-7` Confirmation définitive | `AD-12` | Aucune émission `DELETE` sans validation dans `Popup de confirmation` (« Supprimer définitivement »). |
| `INV-8` Préservation redémarrage | `AD-6` (parent), `AD-12` | `Onglet Redémarrage` héberge les contrôles existants sans modifier `/api/admin/update/restart`. |

## Spine impact and deferred

### Impact sur le socle parent (`arch-spine-roles-administration.md`)

- **Impact sur les décisions parentes :** aucun (`None`). Toutes les décisions héritées (`AD-1`, `AD-2`, `AD-6`) restent intactes et ne nécessitent aucun amendement.
- **Contract index :** aucune ligne externe à enregistrer (`DELETE /api/admin/users/:target` et le tri alphabétique de `GET /api/admin/users` sont consommés exclusivement par la SPA interne du même monolithe).

### Différé au niveau inférieur (`bmad-build` par story)

- Découpage précis des tâches, fichiers de tests unitaires/E2E et assertions détaillées pour `S1` et `S2` (planifiés par `bmad-build` contre le code live).
- Habillage CSS exact de la barre d'onglets, hauteur fixe en pixels/rem de la liste scrollable et disposition visuelle du `Popup de confirmation` (selon les jetons `:root` existants de [styles.css](../../../app/web/src/styles.css), ou affinés par une passe `ux-epic` optionnelle).
- Mise à jour éventuelle du `Contract index` historique d'E01/E02/E03 dans [arch-spine-roles-administration.md](../../initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md) (hors périmètre de cet epic).

## Open questions

Aucune question ouverte bloquante pour le découpage en stories ni l'implémentation.

- **Vérification pré-mise en service sur base réelle (non bloquant, issu des Notes de [epic-gestion-comptes-admin.md](../epic-gestion-comptes-admin.md)) :** rejouer la migration `comments.author_id` + `elements.*_by_deleted`, les deux modes de suppression et une restauration de `Version` sur une copie locale de `app/data/app.db` avant mise en service (propriétaire : build/recette `S2`, déclencheur : fin d'implémentation `S2`).
- **Passe UX optionnelle (`ux-epic` avec Sally) :** laissée ouverte par la note d'epic du 2026-12-15 (propriétaire : demandeur, déclencheur : avant le découpage en stories s'il souhaite un gabarit visuel dédié).
