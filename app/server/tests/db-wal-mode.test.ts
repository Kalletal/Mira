/** Garde perf 2026-12-11 — openDb doit ouvrir toute base fichier en WAL + synchronous=NORMAL :
 *  sans ça, chaque INSERT paie plusieurs fsync disque (mesures ext4 sous charge : 120-600 ms),
 *  la chaîne séquentielle des templates (« Grille hebdomadaire » = board + 10 POST) devenait
 *  multi-seconde. La base en mémoire garde un comportement sain (le mode WAL y est inerte). */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { openDb } from '../db';

test('base fichier : journal_mode WAL et synchronous NORMAL', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mira-wal-'));
  try {
    const db = openDb(path.join(dir, 'app.db'));
    assert.equal((db.prepare('PRAGMA journal_mode').get() as { journal_mode: string }).journal_mode, 'wal');
    // NORMAL = 1 (FULL = 2 serait le défaut qui coûte un fsync par commit).
    assert.equal((db.prepare('PRAGMA synchronous').get() as { synchronous: number }).synchronous, 1);
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('base en mémoire : ouverture saine (les pragmas WAL y sont inertes)', () => {
  const db = openDb(':memory:');
  assert.equal((db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number }).foreign_keys, 1);
  db.close();
});