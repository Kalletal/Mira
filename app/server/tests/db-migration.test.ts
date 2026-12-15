import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { openDb } from '../db';

/**
 * Story Pense-bête (REQ-09..REQ-11) — migration additive de la matrice des types.
 * La CHECK `type IN (...)` ne s'ALTER pas : une base créée AVANT la story est reconstruite par
 * copie dans le DDL étendu au premier openDb(). Ce test simule cette base « avant » (table elements
 * avec l'ancienne CHECK, lignes posées) puis rouvre via openDb() et vérifie :
 *  - les lignes existantes sont conservées à l'identique, DANS L'ORDRE D'EMPILEMENT ;
 *  - la contrainte accepte désormais « sticky » ;
 *  - la migration est idempotente (un second openDb ne rejoue aucune reconstruction).
 */

/** DDL de la table elements TEL QU'AVANT la story — fixture de la base « legacy » uniquement. */
const LEGACY_ELEMENTS_DDL = `CREATE TABLE elements (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id),
  type TEXT NOT NULL CHECK (type IN ('text', 'shape', 'image')), -- CHECK d'avant la story Pense-bête.
  x REAL NOT NULL,
  y REAL NOT NULL,
  w REAL,
  h REAL,
  payload TEXT NOT NULL DEFAULT '{}',
  lock_level TEXT NOT NULL DEFAULT 'none' CHECK (lock_level IN ('none', 'simple', 'protected')),
  locked_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);`;

function elementsDdlOf(db: ReturnType<typeof openDb>): string {
  return (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'elements'").get() as { sql: string }).sql;
}

describe('Migration base existante — type « sticky » ajouté à la matrice des éléments', () => {
  it('reconstruit elements sans perte : lignes, ordre d empilement, puis « sticky » accepté et idempotence', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-legacy-db-'));
    const file = path.join(dir, 'legacy.db');

    // Base « telle qu'avant la story » : openDb (schéma complet) puis régression MANUELLE de la
    // table elements vers l'ancienne CHECK — lignes copiées pour un fixture fidèle.
    {
      const seeded = openDb(file);
      seeded.exec("INSERT INTO users (id, pseudo, password_hash) VALUES (1, 'alice', 'x')");
      seeded.exec("INSERT INTO boards (id, user_id, name) VALUES ('b1', 1, 'Legacy')");
      seeded.exec("INSERT INTO elements (id, board_id, type, x, y) VALUES ('e1', 'b1', 'text', 0, 0), ('e2', 'b1', 'shape', 10, 10), ('e3', 'b1', 'image', 20, 20)");
      // Régression vers le DDL legacy : copie dans une table à l'ancienne CHECK (12 colonnes d'origine), puis swap des noms.
      seeded.exec(LEGACY_ELEMENTS_DDL.replace('CREATE TABLE elements (', 'CREATE TABLE "elements_pre" ('));
      seeded.exec(
        `INSERT INTO "elements_pre" (id, board_id, type, x, y, w, h, payload, lock_level, locked_by, created_at, updated_at)
         SELECT id, board_id, type, x, y, w, h, payload, lock_level, locked_by, created_at, updated_at FROM elements;
         DROP TABLE elements;
         ALTER TABLE "elements_pre" RENAME TO elements;`,
      );
      assert.ok(!elementsDdlOf(seeded).includes("'sticky'"), 'fixture : la CHECK est bien celle d avant la story');
      seeded.close();
    }

    // Réouverture via openDb → la migration additive doit reconstruire la table.
    const migrated = openDb(file);
    assert.ok(elementsDdlOf(migrated).includes("'sticky'"), 'la CHECK reconstruite accepte le pense-bête');

    // Lignes conservées, ordre d empilement intact (rowid ASC = ordre de pose du board).
    const rows = migrated.prepare('SELECT id, type FROM elements ORDER BY rowid ASC').all() as { id: string; type: string }[];
    assert.deepEqual(rows.map((row) => [row.id, row.type]), [['e1', 'text'], ['e2', 'shape'], ['e3', 'image']],
      "aucune ligne perdue ni réordonnée par la reconstruction");

    // Et « sticky » passe désormais la contrainte — l'empilement continue après les anciennes lignes.
    migrated.exec("INSERT INTO elements (id, board_id, type, x, y) VALUES ('e4', 'b1', 'sticky', 30, 30)");
    const after = migrated.prepare('SELECT id FROM elements ORDER BY rowid ASC').all() as { id: string }[];
    assert.deepEqual(after.map((row) => row.id), ['e1', 'e2', 'e3', 'e4']);

    // epic-cadre (story 1) : la même reconstruction étend aussi « frame » — une base LEGACY (d'avant
    // sticky/emoji/frame) l'accepte en UN seul passage, sans perte ni réordonnancement.
    assert.ok(elementsDdlOf(migrated).includes("'frame'"), 'la CHECK reconstruite accepte le cadre');
    migrated.exec("INSERT INTO elements (id, board_id, type, x, y) VALUES ('e5', 'b1', 'frame', 40, 40)");

    // epic-import-tableau-miro (S1) : la MÊME reconstruction étend « table » — une base LEGACY reste
    // migrée en UN seul passage ; le type d'élément tableau passe désormais la contrainte.
    assert.ok(elementsDdlOf(migrated).includes("'table'"), 'la CHECK reconstruite accepte le tableau');
    migrated.exec("INSERT INTO elements (id, board_id, type, x, y) VALUES ('e6', 'b1', 'table', 50, 50)");

    // Index board recréé après reconstruction (le swap legacy l'avait emporté avec la table).
    const indexes = migrated.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'elements'").all() as { name: string }[];
    assert.ok(indexes.some((entry) => entry.name === 'idx_elements_board'), "l'index board survit à la migration");

    // M-7 — les colonnes created_by / updated_by sont présentes après migration, NULL sur les lignes legacy.
    const cols = (migrated.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name);
    assert.ok(cols.includes('created_by'), 'colonne created_by ajoutée à elements');
    assert.ok(cols.includes('updated_by'), 'colonne updated_by ajoutée à elements');
    const legacyMeta = migrated.prepare("SELECT created_by, updated_by FROM elements WHERE id = 'e1'").get() as {
      created_by: number | null;
      updated_by: number | null;
    };
    assert.equal(legacyMeta.created_by, null);
    assert.equal(legacyMeta.updated_by, null);

    // Idempotence : un second openDb ne touche plus la table (CHECK déjà étendue — sticky, emoji, frame, table).
    migrated.close();
    const reopened = openDb(file);
    assert.ok(elementsDdlOf(reopened).includes("'sticky'"));
    assert.ok(elementsDdlOf(reopened).includes("'frame'"));
    assert.ok(elementsDdlOf(reopened).includes("'table'"));
    const count = reopened.prepare('SELECT COUNT(*) AS n FROM elements').get() as { n: number };
    assert.equal(count.n, 6);
    reopened.close();

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('ajoute created_by et updated_by via ALTER idempotent sur une base ayant déjà tous les types', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-meta-db-'));
    const file = path.join(dir, 'meta.db');
    {
      const seeded = openDb(file);
      seeded.exec("INSERT INTO users (id, pseudo, password_hash) VALUES (1, 'alice', 'x')");
      seeded.exec("INSERT INTO boards (id, user_id, name) VALUES ('b1', 1, 'Meta')");
      seeded.exec("INSERT INTO elements (id, board_id, type, x, y) VALUES ('e1', 'b1', 'sticky', 0, 0)");
      // Simule une base pré-M-7 ayant déjà les 7 types mais sans created_by/updated_by.
      seeded.exec(`CREATE TABLE "elements_pre_meta" (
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
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );`);
      seeded.exec(
        `INSERT INTO "elements_pre_meta" SELECT id, board_id, type, x, y, w, h, payload, lock_level, locked_by, created_at, updated_at FROM elements;
         DROP TABLE elements;
         ALTER TABLE "elements_pre_meta" RENAME TO elements;`,
      );
      seeded.close();
    }

    const migrated = openDb(file);
    const cols = (migrated.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name);
    assert.ok(cols.includes('created_by'));
    assert.ok(cols.includes('updated_by'));
    const row = migrated.prepare("SELECT id, created_by, updated_by FROM elements WHERE id = 'e1'").get() as {
      id: string;
      created_by: number | null;
      updated_by: number | null;
    };
    assert.equal(row.id, 'e1');
    assert.equal(row.created_by, null);
    assert.equal(row.updated_by, null);
    migrated.close();

    // Idempotent au second openDb.
    const again = openDb(file);
    const colsAgain = (again.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name);
    assert.ok(colsAgain.includes('created_by'));
    assert.ok(colsAgain.includes('updated_by'));
    again.close();

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

/** epic-gestion-comptes-admin story S2 (REQ-15 prérequis / AD-8) — la base « telle qu'avant la story » :
 *  comments.author_id NOT NULL (schéma d'origine) + elements SANS les drapeaux *_by_deleted. La fixture
 *  régresse une base ouverte par openDb() vers cet état LEGACY via une connexion FK OFF (même recette de
 *  fixture que la story Pense-bête), puis rouvre et vérifie :
 *   - la reconstruction 12 étapes rend author_id NULLABLE sans perte ni réordonnancement ;
 *   - les drapeaux created_by_deleted / updated_by_deleted reviennent par ALTER idempotent DEFAULT 0 ;
 *   - un commentaire anonymisé (author_id NULL) passe désormais la contrainte ;
 *   - PRAGMA foreign_key_check vide et IDEMPOTENCE au rejeu (second openDb ne reconstruit rien). */
describe('Migration base pré-story S2 — comments.author_id nullable + drapeaux elements', () => {
  it('reconstruit comments sans perte, ajoute les drapeaux ALTER idempotents et ne rejoue plus rien', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-s2-legacy-db-'));
    const file = path.join(dir, 's2-legacy.db');

    // --- Fixture : base ouverte puis régressée vers l'état LEGACY (FK OFF sur CETTE connexion). ---
    {
      const seeded = openDb(file);
      seeded.exec("INSERT INTO users (id, pseudo, password_hash) VALUES (1, 'alice', 'x'), (2, 'bob', 'x')");
      seeded.exec("INSERT INTO boards (id, user_id, name) VALUES ('b1', 1, 'Legacy S2')");
      seeded
        .prepare('INSERT INTO comments (id, board_id, parent_id, author_id, x, y, body) VALUES (?, ?, NULL, ?, 0, 0, ?)')
        .run('c1', 'b1', 1, 'premier');
      seeded
        .prepare('INSERT INTO comments (id, board_id, parent_id, author_id, x, y, body) VALUES (?, ?, NULL, ?, 5, 0, ?)')
        .run('c2', 'b1', 2, 'deuxième');
      seeded.exec("INSERT INTO elements (id, board_id, type, x, y, created_by, updated_by) VALUES ('e1', 'b1', 'text', 0, 0, 1, 1)");

      // Régression LEGACY sur la connexion de fixture : comments avec author_id NOT NULL, elements sans drapeaux.
      seeded.exec('PRAGMA foreign_keys = OFF');
      seeded.exec(`CREATE TABLE "comments_old" (
        id TEXT PRIMARY KEY,
        board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
        author_id INTEGER NOT NULL REFERENCES users(id), -- contrainte LEGACY d'avant la story S2.
        x REAL NOT NULL,
        y REAL NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );`);
      seeded.exec(
        `INSERT INTO "comments_old" (id, board_id, parent_id, author_id, x, y, body, created_at) SELECT id, board_id, parent_id, author_id, x, y, body, created_at FROM comments ORDER BY rowid ASC;
         DROP TABLE comments;
         ALTER TABLE "comments_old" RENAME TO comments;`,
      );
      seeded.exec('ALTER TABLE elements DROP COLUMN created_by_deleted');
      seeded.exec('ALTER TABLE elements DROP COLUMN updated_by_deleted');

      const legacyAuthor = (seeded.prepare('PRAGMA table_info(comments)').all() as { name: string; notnull: number }[]).find((c) => c.name === 'author_id');
      assert.equal(legacyAuthor?.notnull, 1, 'fixture : author_id est bien NOT NULL avant migration');
      const legacyCols = (seeded.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name);
      assert.ok(!legacyCols.includes('created_by_deleted'), 'fixture : drapeaux absents avant migration');
      seeded.close(); // PRAGMA foreign_keys n'est que connexion-scoped — la réouverture repart FK ON comme en prod.
    }

    // --- Réouverture openDb() : les DEUX migrations S2 doivent se rejouer. ---
    const migrated = openDb(file);
    try {
      const authorCol = (migrated.prepare('PRAGMA table_info(comments)').all() as { name: string; notnull: number }[]).find((c) => c.name === 'author_id');
      assert.equal(authorCol?.notnull, 0, 'author_id est NULLABLE après migration');

      // Lignes conservées à l'identique, ordre d'insertion préservé (rowid ASC).
      const rows = migrated.prepare('SELECT id, author_id, body FROM comments ORDER BY rowid ASC').all() as { id: string; author_id: number | null; body: string }[];
      assert.deepEqual(rows.map((row) => [row.id, row.author_id, row.body]), [['c1', 1, 'premier'], ['c2', 2, 'deuxième']], 'aucune ligne perdue ni réordonnée');

      // Un commentaire ANONYMISÉ passe désormais la contrainte (mode conservation de la suppression).
      migrated.prepare('INSERT INTO comments (id, board_id, parent_id, author_id, x, y, body) VALUES (?, ?, NULL, NULL, 9, 0, ?)').run('c3', 'b1', 'anonymisé');

      // Drapeaux ajoutés DEFAULT 0 — lignes pré-existantes non affectées.
      const cols = (migrated.prepare('PRAGMA table_info(elements)').all() as { name: string }[]).map((c) => c.name);
      assert.ok(cols.includes('created_by_deleted') && cols.includes('updated_by_deleted'));
      const legacyFlags = migrated.prepare("SELECT created_by, updated_by, created_by_deleted, updated_by_deleted FROM elements WHERE id = 'e1'").get() as {
        created_by: number | null; updated_by: number | null; created_by_deleted: number; updated_by_deleted: number;
      };
      assert.equal(legacyFlags.created_by_deleted, 0);
      assert.equal(legacyFlags.updated_by_deleted, 0);

      // Intégrité référentielle vérifiée par la migration elle-même — recontrôle indépendant ici.
      assert.deepEqual(migrated.prepare('PRAGMA foreign_key_check').all(), [], 'aucune violation FK après reconstruction');
    } finally {
      migrated.close();
    }

    // --- Idempotence au REJEU : second openDb ne reconstruit rien (notnull déjà 0, colonnes présentes). ---
    const again = openDb(file);
    try {
      const authorCol = (again.prepare('PRAGMA table_info(comments)').all() as { name: string; notnull: number }[]).find((c) => c.name === 'author_id');
      assert.equal(authorCol?.notnull, 0);
      const count = (again.prepare('SELECT COUNT(*) AS n FROM comments').get() as { n: number }).n;
      assert.equal(count, 3, 'le rejeu ne touche plus aux lignes migrées');
      // Les FK voisines (mentions/notifications pointant comments) ont survécu à la reconstruction.
      const mentionsSql = (again.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'mentions'").get() as { sql: string }).sql;
      assert.ok(mentionsSql.includes('REFERENCES comments(id)'), 'les FK de mentions vers comments sont intactes');
    } finally {
      again.close();
    }

    fs.rmSync(dir, { recursive: true, force: true });
  });
});