import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** epic-gestion-comptes-admin story S2 (AD-8) — libellé figé affiché à la place d'un auteur supprimé
 *  (« Compte supprimé »). SOURCE DE VÉRITÉ SERVEUR : consommée par les migrations (réécriture de
 *  payload.author en conservation), comments-routes (COALESCE du LEFT JOIN auteurs), elements-routes
 *  (drapeaux *_by_deleted + garde anti-usurpation) et governance-routes (suppression transactionnelle).
 *  Miroir client exporté depuis web/src/api.ts — toute dérive entre les deux casse la garde author. */
export const DELETED_ACCOUNT_LABEL = 'Compte supprimé';

export interface UserRow {
  id: number;
  pseudo: string;
  password_hash: string;
  /** E01 — rang global stocké sur le compte (AD-2) : 1 = administrateur, 0 sinon.
   *  Vocabulaire figé admin / créateur / éditeur ; créateur et éditeur ne sont JAMAIS stockés. */
  is_admin: number;
  created_at: string;
}

export interface BoardRow {
  id: string;
  user_id: number;
  name: string;
  created_at: string;
  /** S8 — fraîcheur des récents : touchée à l'ouverture du board (GET /api/boards/:id). */
  last_opened_at: string | null;
  /** S8 — dernière modification (éléments posés/mués/supprimés, renommage). */
  updated_at: string | null;
  /** Vignette personnalisée façon Miro (story-vignettes-personnalisees-miro) : JSON brut
   *  {"kind":"zone","x":..,"y":..,"w":..,"h":..} ou {"kind":"image","url":"/assets/thumbnails/…"}.
   *  NULL = illustration par défaut. Le format JSON réserve le kind « emoji » à la story sœur
   *  story-vignette-emoji-recherche sans migration supplémentaire. */
  thumbnail: string | null;
}

/** E02 — un élément posé sur un board (texte enrichi, forme, image) ; « sticky » ajoute par la
 *  story Pense-bête façon Miro (charge additive : couleur + texte interne, mêmes colonnes w/h).
 *  Story Émojis OpenMoji (REQ-15) — « emoji » rejoint la matrice : payload minimal { emoji },
 *  visuel servi depuis le dossier embarqué openmoji/, mêmes colonnes w/h clampées que tout type.
 *  epic-cadre (story 1, REQ-04/REQ-08) — « frame » rejoint la matrice : regroupement visuel nommé
 *  posable par clic ou tracé, titre inline porté par payload.title ; PAS un calque dédié.
 *  epic-import-tableau-miro (S1, REQ-01..REQ-03) — « table » rejoint la matrice : grille éditée
 *  cellule par cellule (payload.rows matrice de chaînes), cible d'import CSV en S2. */
export type ElementType = 'text' | 'shape' | 'image' | 'sticky' | 'emoji' | 'frame' | 'table';
export type LockLevel = 'none' | 'simple' | 'protected';

export interface ElementRow {
  id: string;
  board_id: string;
  type: ElementType;
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  /** JSON sérialisé ; déjà validé à l'écriture (routes éléments). */
  payload: string;
  lock_level: LockLevel;
  locked_by: number | null;
  created_at: string;
  updated_at: string;
  /** Panneau Info (M-7) — créateur et dernier éditeur de la ligne ; NULL sur les lignes legacy. */
  created_by: number | null;
  updated_by: number | null;
  /** epic-gestion-comptes-admin story S2 (AD-8) — drapeaux « compte auteur supprimé » : 1 ⟺ la colonne
   *  *_by a été remise à NULL par une suppression unitaire en mode conservation. Le DTO renvoie alors
   *  DELETED_ACCOUNT_LABEL au lieu du pseudo ; les lignes legacy gardent created_by = NULL ET flag 0 (—). */
  created_by_deleted: number;
  updated_by_deleted: number;
}

/**
 * E02 — éléments posés sur les boards : modèle polymorphe unique (type + payload JSON),
 * pensé pour E03 (réservation à l'édition par-dessus ces lignes) et E04 (versions = snapshots
 * du même format) sans migration cassante. « sticky » (pense-bête façon Miro, story REQ-09..REQ-11)
 * puis « emoji » (panneau Émojis OpenMoji, story REQ-13..REQ-15) rejoignent la matrice des types ;
 * DDL en constante unique — les migrations de base existantes la rejouent.
 */
const ELEMENTS_DDL = `
CREATE TABLE IF NOT EXISTS elements (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id),
  type TEXT NOT NULL CHECK (type IN ('text', 'shape', 'image', 'sticky', 'emoji', 'frame', 'table')),
  x REAL NOT NULL,
  y REAL NOT NULL,
  w REAL,
  h REAL,
  payload TEXT NOT NULL DEFAULT '{}',
  lock_level TEXT NOT NULL DEFAULT 'none' CHECK (lock_level IN ('none', 'simple', 'protected')),
  locked_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_by INTEGER REFERENCES users(id),
  updated_by INTEGER REFERENCES users(id),
  -- epic-gestion-comptes-admin story S2 (AD-8) — drapeaux additifs « auteur supprimé » : mis à 1 par
  -- la suppression unitaire en mode conservation ; DEFAULT 0 sur les lignes legacy et les ALTER.
  created_by_deleted INTEGER NOT NULL DEFAULT 0,
  updated_by_deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_elements_board ON elements(board_id);
`;

/**
 * E01 — comptes, sessions, boards.
 *
 * Le schéma est gardé simple et prêt pour les éditions futures sans rien
 * implémenter ici :
 * - E02 : la table `elements` (édition riche + verrous) vit désormais ici ;
 * - E03 (temps réel) s'y branchera via des WebSocket sur ce socle stateful
 *   propre (sessions déjà en base, éléments posés par-dessus) ;
 * - E04 (historique/versions) a ajouté sa table `versions` (story story-versions-facon-miro-
 *   restaurables) — CREATE TABLE IF NOT EXISTS dans SCHEMA, toujours sans migration cassante.
 */
const SCHEMA = `
${ELEMENTS_DDL}
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pseudo TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  -- E01 (AD-2) — rang GLOBAL stocké sur le compte ; seul « admin » est persisté, jamais
  -- créateur/éditeur (dérivés de boards.user_id et de la présence). Les bases existantes
  -- reçoivent la colonne via l'ALTER idempotent de migrate() (+ bootstrap du plus ancien).
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pseudo unique sans tenir compte de la casse.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_pseudo_nocase ON users(pseudo COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL DEFAULT (datetime('now', '+30 days'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  -- S8 — colonnes d'activité des récents ; les bases existantes les reçoivent
  -- via les ALTER idempotents d'openDb() (CREATE TABLE IF NOT EXISTS ne les ajoute pas).
  last_opened_at TEXT,
  updated_at TEXT,
  -- Vignette personnalisée façon Miro (story-vignettes-personnalisees-miro) — JSON brut, NULL = défaut.
  thumbnail TEXT
);

-- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id);

-- Story « lignes des récents » (REQ-33) — étoile favori PAR UTILISATEUR : table de jointure plutôt
-- qu'une colonne booléenne sur boards, pour la sémantique littérale « le favori est POUR son
-- utilisateur » et une PK naturelle anti double-bascule. CREATE TABLE IF NOT EXISTS dans SCHEMA :
-- les bases existantes reçoivent la table au prochain openDb() (aucune migration cassante).
-- CASCADE : la suppression définitive d'un board (DELETE /api/boards/:id) purge ses favoris.
CREATE TABLE IF NOT EXISTS board_favorites (
  user_id INTEGER NOT NULL REFERENCES users(id),
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, board_id)
);

-- Lecture du favori courant dans GET /api/boards : lignes d'un utilisateur d'abord.
CREATE INDEX IF NOT EXISTS idx_board_favorites_user ON board_favorites(user_id);


-- E03/S3 — commentaires : épingles libres au board (AD-4), fils plats d'un niveau.
-- Les réponses héritent de la position monde de leur racine (colonnes remplies serveur).
-- CASCADE : la suppression d'une racine emporte ses réponses et leurs mentions/notifications
-- liées (sinon les FK refusent la cascade quand PRAGMA foreign_keys = ON).
-- epic-gestion-comptes-admin story S2 (AD-8) — author_id NULLABLE : la suppression unitaire d'un compte
-- anonymise ses commentaires en conservation (author_id = NULL → rendu « Compte supprimé »). Les bases
-- existantes portent encore NOT NULL : migrateCommentsAuthorNullable() les reconstruit en 12 étapes ;
-- garde idempotente sur PRAGMA table_info(comments) — une base neuve (ici) saute la reconstruction.
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id),
  x REAL NOT NULL,
  y REAL NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Index du fil : roots d'un board puis réponses d'une racine.
CREATE INDEX IF NOT EXISTS idx_comments_board_parent ON comments(board_id, parent_id);

-- E03/S3 — mentions : les destinataires sont une donnée détachée du texte (AD-4),
-- pas un parse à relire ; uniques par commentaire et par membre.
CREATE TABLE IF NOT EXISTS mentions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_mentions_comment_user ON mentions(comment_id, user_id);

-- E03/S3 — notifications in-app : canal permanent à chaque mention (AD-5).
-- Index du compteur de la cloche : non-lus d'un membre.
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Porteur de la mention déporté sur la ligne : la notification garde son nom même si le
  -- commentaire (et ses mentions) est supprimé ensuite — « {pseudo} vous a mentionné » survit.
  actor_id INTEGER REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('mention')),
  comment_id TEXT REFERENCES comments(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  read_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, read_at);

-- E04/S2 — « Le filet de sécurité : versions façon Miro restaurables » (REQ-01..REQ-05).
-- Snapshot JSON COMPLET du board pris automatiquement (tick horaire s'il y a des changements non
-- couverts + déconnexion du dernier membre). La table annonce le commentaire E04 ci-dessus :
-- CREATE TABLE IF NOT EXISTS, aucune migration cassante — les bases existantes la reçoivent au
-- prochain openDb(). Les lignes > 90 jours sont purgées (purge opportuniste du tick horaire,
-- module versions.ts) ; CASCADE : un board supprimé emporte son historique.
CREATE TABLE IF NOT EXISTS versions (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  captured_at TEXT NOT NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('horaire', 'session-end')),
  payload TEXT NOT NULL
);

-- Scan du tick horaire et liste ≤ 90 jours : dernier captured_at d'un board d'abord.
CREATE INDEX IF NOT EXISTS idx_versions_board_captured ON versions(board_id, captured_at DESC);
`;

/** S8 — migration additive idempotente : ALTER gardés par table_info (CREATE TABLE IF NOT EXISTS
 * ne ajoute pas de colonne à une table déjà existante). Pattern réutilisable par E04. */
function migrate(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(boards)').all() as { name: string }[];
  const present = new Set(columns.map((column) => column.name));
  if (!present.has('last_opened_at')) {
    db.exec('ALTER TABLE boards ADD COLUMN last_opened_at TEXT');
  }
  if (!present.has('updated_at')) {
    db.exec('ALTER TABLE boards ADD COLUMN updated_at TEXT');
  }
  // Vignette personnalisée (story-vignettes-personnalisees-miro) — même pattern additif idempotent.
  if (!present.has('thumbnail')) {
    db.exec('ALTER TABLE boards ADD COLUMN thumbnail TEXT');
  }

  // E01 story « Un administrateur gouverne les comptes » (AD-2, décision demandeur 2026-12-12) :
  // colonne du rang global sur users — ALTER gardé table_info comme les colonnes S8.
  const userColumns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
  if (!userColumns.some((column) => column.name === 'is_admin')) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0');
  }
  // Décision 1 (option a, demandeur 2026-12-12) — bootstrap : si des comptes existent et qu'
  // AUCUN n'a le rang admin, le plus ancien (MIN(id)) est promu administrateur. Idempotent :
  // jamais re-déclenché dès qu'un admin existe ; base vide = no-op (le premier compte inscrit
  // devient admin via /api/register — E01-REQ-01).
  const adminCount = db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_admin = 1').get() as { n: number };
  if (adminCount.n === 0) {
    db.exec('UPDATE users SET is_admin = 1 WHERE id = (SELECT MIN(id) FROM users)');
  }
  // « frame » (epic-cadre story 1) puis « table » (epic-import-tableau-miro S1) étendent la même
  // CHECK transactionnelle ; une base antérieure passe par la reconstruction en un seul passage
  // (types déjà présents = jamais touchée).
  ensureElementTypes(db, 'sticky', 'emoji', 'frame', 'table');

  // Panneau Info (M-7) — métadonnées créateur/éditeur sur `elements` : ALTER idempotent gardé par
  // PRAGMA table_info (les bases ayant déjà les 7 types sautent ensureElementTypes).
  const elementColumns = db.prepare('PRAGMA table_info(elements)').all() as { name: string }[];
  const elementPresent = new Set(elementColumns.map((column) => column.name));
  if (!elementPresent.has('created_by')) {
    db.exec('ALTER TABLE elements ADD COLUMN created_by INTEGER REFERENCES users(id)');
  }
  if (!elementPresent.has('updated_by')) {
    db.exec('ALTER TABLE elements ADD COLUMN updated_by INTEGER REFERENCES users(id)');
  }

  // epic-gestion-comptes-admin story S2 (AD-8, migration 2) — drapeaux additifs « auteur supprimé » :
  // colonnes DEFAULT 0 sans reconstruction ; ALTER gardés table_info comme tous les autres ici.
  if (!elementPresent.has('created_by_deleted')) {
    db.exec('ALTER TABLE elements ADD COLUMN created_by_deleted INTEGER NOT NULL DEFAULT 0');
  }
  if (!elementPresent.has('updated_by_deleted')) {
    db.exec('ALTER TABLE elements ADD COLUMN updated_by_deleted INTEGER NOT NULL DEFAULT 0');
  }

  // epic-gestion-comptes-admin story S2 (AD-8, migration 1) — comments.author_id nullable : la
  // suppression unitaire anonymise les commentaires du compte supprimé en mode conservation.
  migrateCommentsAuthorNullable(db);
}

/** AD-8 / migration idempotente « comments.author_id NOT NULL → NULL » — une contrainte NOT NULL ne
 *  s'ALTER pas : reconstruction par la PROCÉDURE SQLite 12 étapes (docs sqlite.org/lang_altertable).
 *  Pourquoi une reconstruction complète alors que elements n'en a pas besoin ici : `comments` est
 *  référencée par mentions.comment_id, notifications.comment_id et sa propre colonne parent_id — sous
 *  PRAGMA foreign_keys = ON un ALTER TABLE RENAME réécrirait ces FK vers le table renommée ; la passe
 *  se fait donc FK OFF HORS transaction, puis BEGIN IMMEDIATE → comments_new (définition identique sauf
 *  author_id sans NOT NULL) → copie ORDER BY rowid ASC (ordre d'insertion préservé) → DROP → RENAME →
 *  index → PRAGMA foreign_key_check CIBLÉ SUR LA TABLE comments (toute violation la concernant =
 *  exception + ROLLBACK intégral ; les orphelines PRÉEXISTANTES d'autres tables — bases salies par des
 *  outils FK OFF externes, jamais produites par cette reconstruction — ne sont pas le sujet de la
 *  migration et n'annulent PAS sa vérification). Vérifiée sur le runtime node:sqlite du poste.
 *  Idempotence : garde table_info — notnull === 0 ⇒ base neuve ou déjà
 *  migrée, on ne touche à rien ; `PRAGMA foreign_keys = ON` rétabli dans finally quoi qu'il arrive. */
function migrateCommentsAuthorNullable(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(comments)').all() as { name: string; notnull: number }[];
  const authorColumn = columns.find((column) => column.name === 'author_id');
  if (!authorColumn || authorColumn.notnull === 0) return; // base neuve (SCHEMA nullable) ou déjà migrée.

  db.exec('PRAGMA foreign_keys = OFF'); // étape 1 : hors transaction, la RENAME ne réécrit aucune FK voisine.
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(`CREATE TABLE comments_new (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id),
  x REAL NOT NULL,
  y REAL NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
)`);
      db.exec(
        `INSERT INTO comments_new (id, board_id, parent_id, author_id, x, y, body, created_at)
         SELECT id, board_id, parent_id, author_id, x, y, body, created_at FROM comments ORDER BY rowid ASC`,
      );
      db.exec('DROP TABLE comments');
      db.exec('ALTER TABLE comments_new RENAME TO comments');
      db.exec("CREATE INDEX IF NOT EXISTS idx_comments_board_parent ON comments(board_id, parent_id)");
      const violations = (db.prepare('PRAGMA foreign_key_check').all() as { table?: string }[]).filter(
        (violation) => violation.table === 'comments',
      );
      if (violations.length > 0) {
        // Toute violation CONCERNANT comments annule la reconstruction : la table d'origine survit intacte.
        throw new Error(`Reconstruction de comments : violation FK détectée (${JSON.stringify(violations[0])}).`);
      }
      db.exec('COMMIT');
    } catch (err) {
      try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
      throw err; // une migration ratée ne doit jamais laisser un schéma prétendument migré.
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

/** Extension de la matrice des types (« sticky » story Pense-bête REQ-09..REQ-11, puis « emoji »
 *  story Émojis OpenMoji REQ-13..REQ-15) — généralise l'ancien migrateElementsSticky.
 *  Une contrainte CHECK ne s'ALTER pas : les bases créées avant une extension sont reconstruites par
 *  copie dans ELEMENTS_DDL. Sûr ici : AUCUNE autre table ne référence elements(id) (verrous portés
 * par la ligne elle-même, réservations en mémoire E03). INSERT … SELECT conserve l'ordre d'insertion
 * (scan rowid ASC) — l'empilement des éléments survit au rechargement comme avant. Idempotent :
 *  une base dont la CHECK contient déjà TOUS les types demandés n'est jamais touchée ; une base
 *  antérieure à « emoji » mais déjà passée par « sticky » est étendue en un seul passage.
 *
 * ATOMICITÉ : RENAME → copie → DROP/INDEX vivent dans UNE transaction explicite — un crash entre
 * deux execs auto-commit laisserait la table legacy orpheline et, au prochain openDb(), SCHEMA
 * recréerait `elements` vide AVANT que la garde idempotente ne puisse rien voir : perte silencieuse
 * des lignes pré-story (REQ-09). Une interruption annule alors atomiquement toute la reconstruction. */
function ensureElementTypes(db: DatabaseSync, ...types: string[]): void {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'elements'")
    .get() as { sql?: string } | undefined;
  if (!row?.sql || types.every((type) => row.sql!.includes(`'${type}'`))) return; // base neuve ou déjà étendue.
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('ALTER TABLE elements RENAME TO elements_pre_types');
    db.exec(ELEMENTS_DDL); // recrée `elements` avec la CHECK étendue (l'index suit l'ancienne table).
    const oldCols = (db.prepare('PRAGMA table_info(elements_pre_types)').all() as { name: string }[]).map((c) => c.name);
    const newCols = new Set((db.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name));
    const sharedCols = oldCols.filter((name) => newCols.has(name)).map((name) => `"${name}"`).join(', ');
    db.exec(
      `INSERT INTO elements (${sharedCols}) SELECT ${sharedCols} FROM elements_pre_types;
       DROP TABLE elements_pre_types;
       CREATE INDEX IF NOT EXISTS idx_elements_board ON elements(board_id);`,
    );
    db.exec('COMMIT');
  } catch (err) {
    // Interruption en plein chantier : tout est annulé, la table legacy réapparaît intacte au
    // prochain openDb() — jamais de demi-migration. L'erreur remonte : une migration ratée ne doit
    // pas ouvrir un board avec un schéma prétendument migré.
    try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
    throw err;
  }
}

export function openDb(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  // SQLite désactive les clés étrangères par défaut : on les active pour que
  // les REFERENCES déclarées (dont celles des futures tables E03/E04) soient appliquées.
  db.exec('PRAGMA foreign_keys = ON');
  // Écritures en WAL + synchronous=NORMAL — durabilité intacte après crash applicatif ; seule une
  // coupure d'alimentation OS perd les dernières transactions. Sans ça, le journal SQLite par défaut
  // force plusieurs fsync disque PAR INSERT (~120-600 ms/requête mesurés sur ext4 sous charge) :
  // la chaîne séquentielle des templates (« Grille hebdomadaire » = création board + 10 POST)
  // s'étirait à plusieurs secondes. Lenteur signalée demandeur 2026-12-11.
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

export function findByPseudo(db: DatabaseSync, pseudo: string): UserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE pseudo = ? COLLATE NOCASE')
    .get(pseudo) as UserRow | undefined;
}