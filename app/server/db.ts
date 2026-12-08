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
}

/**
 * E01 — comptes, sessions, boards.
 *
 * Le schéma est gardé simple et prêt pour les éditions futures sans rien
 * implémenter ici :
 * - E03 (temps réel) s'y branchera via des WebSocket sur ce socle stateful
 *   propre (sessions déjà en base) + une future table `elements` ;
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
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id);
`;

export function openDb(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  // SQLite désactive les clés étrangères par défaut : on les active pour que
  // les REFERENCES déclarées (dont celles des futures tables E03/E04) soient appliquées.
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  return db;
}

export function findByPseudo(db: DatabaseSync, pseudo: string): UserRow | undefined {
  return db
    .prepare('SELECT * FROM users WHERE pseudo = ? COLLATE NOCASE')
    .get(pseudo) as UserRow | undefined;
}