import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface UserRow {
  id: number;
  pseudo: string;
  password_hash: string;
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

/** E02 — un élément posé sur un board (texte enrichi, forme, image). */
export type ElementType = 'text' | 'shape' | 'image';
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
}

/**
 * E01 — comptes, sessions, boards.
 *
 * Le schéma est gardé simple et prêt pour les éditions futures sans rien
 * implémenter ici :
 * - E02 : la table `elements` (édition riche + verrous) vit désormais ici ;
 * - E03 (temps réel) s'y branchera via des WebSocket sur ce socle stateful
 *   propre (sessions déjà en base, éléments posés par-dessus) ;
 * - E04 (historique/versions) ajoutera une table
 *   `versions(id, board_id, snapshot, created_at)` sans migration cassante.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pseudo TEXT NOT NULL,
  password_hash TEXT NOT NULL,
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

-- E02 — éléments posés sur les boards : modèle polymorphe unique (type + payload JSON),
-- pensé pour E03 (réservation à l'édition par-dessus ces lignes) et E04 (versions = snapshots
-- du même format) sans migration cassante.
CREATE TABLE IF NOT EXISTS elements (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id),
  type TEXT NOT NULL CHECK (type IN ('text', 'shape', 'image')),
  x REAL NOT NULL,
  y REAL NOT NULL,
  w REAL,
  h REAL,
  payload TEXT NOT NULL DEFAULT '{}',
  lock_level TEXT NOT NULL DEFAULT 'none' CHECK (lock_level IN ('none', 'simple', 'protected')),
  locked_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_elements_board ON elements(board_id);

-- E03/S3 — commentaires : épingles libres au board (AD-4), fils plats d'un niveau.
-- Les réponses héritent de la position monde de leur racine (colonnes remplies serveur).
-- CASCADE : la suppression d'une racine emporte ses réponses et leurs mentions/notifications
-- liées (sinon les FK refusent la cascade quand PRAGMA foreign_keys = ON).
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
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
}

export function openDb(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  // SQLite désactive les clés étrangères par défaut : on les active pour que
  // les REFERENCES déclarées (dont celles des futures tables E03/E04) soient appliquées.
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

export function findByPseudo(db: DatabaseSync, pseudo: string): UserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE pseudo = ? COLLATE NOCASE')
    .get(pseudo) as UserRow | undefined;
}