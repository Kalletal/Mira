import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { createApp, type CreatedApp } from '../app';
import { openDb } from '../db';
import { newClient, startTestServer, type TestServer } from './helpers';
// Module pur du filet de sécurité — toute logique temporelle reçoit nowMs injecté (plan Code Map :
// « la logique temporelle doit recevoir now en paramètre », jamais de Date.now piégée).
import {
  VERSION_RETENTION_MS,
  captureVersionIfChanged,
  listVersions,
  purgeExpiredVersions,
  restoreVersion,
  runHourlyVersionScan,
  snapshotBoard,
  startVersionScheduler,
  versionStamp,
} from '../versions';

/**
 * Cas de la matrice E04/S2 « versions façon Miro restaurables » : capture horaire et doublon
 * (REQ-01), fin-de-session via le hook realtime existant avec DEUX sockets du helper (REQ-02), liste
 * ≤ 90 jours + 404 nommé (REQ-03), restauration dans un board daté à ids remappés sans toucher
 * l'original (REQ-04 / OKR-1), verrous repris tels quels (INV-2), refus nommé des non-propriétaires
 * (ACCESS_REFUSED) et purge > 90 jours avec garde journalière (REQ-05). Le harnais HTTP expose sa base
 * SQLite pour semer l'âge des lignes ; la logique pure est testée sur :memory: avec horloge figée.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Horloge figée partagée par les cas « now injecté » (12 décembre 2026, 10h UTC). */
const NOW = Date.UTC(2026, 11, 12, 10, 0, 0);

// ---------- Socle unitaire : base en mémoire peuplée par SQL direct ----------

/** Insert d'élément de test — payload TOUJOURS lié par paramètre (jamais un littéral JSON incrusté
 *  dans le SQL : les liaisons `?` sont le contrat de toute la base, cf. elements-routes). */
function seedElement(
  db: ReturnType<typeof openDb>,
  row: { id: string; boardId: string; type: string; x: number; y: number; w?: number | null; h?: number | null; payload: Record<string, unknown>; lockLevel?: string; lockedBy?: number | null },
): void {
  db.prepare(
    `INSERT INTO elements (id, board_id, type, x, y, w, h, payload, lock_level, locked_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(row.id, row.boardId, row.type, row.x, row.y, row.w ?? null, row.h ?? null, JSON.stringify(row.payload), row.lockLevel ?? 'none', row.lockedBy ?? null);
}

/** Utilisateur + board modifié (updated_at posé comme touchBoard S8) + élément texte de base. */
function memorySocle(): { db: ReturnType<typeof openDb>; boardId: string } {
  const db = openDb(':memory:');
  db.prepare("INSERT INTO users (id, pseudo, password_hash) VALUES (1, 'alice', 'x')").run();
  db.prepare('INSERT INTO boards (id, user_id, name, updated_at) VALUES (?, 1, ?, ?)').run('board-1', 'Filet test', versionStamp(NOW - 60_000));
  seedElement(db, { id: 'el-1', boardId: 'board-1', type: 'text', x: 10, y: 20, payload: { content: 'bonjour' } });
  return { db, boardId: 'board-1' };
}

describe('E04/S2 — versions (module pur)', () => {
  it('REQ-01 — tick horaire : snapshot = état courant des éléments + métadonnées du trigger', () => {
    const { db, boardId } = memorySocle();
    assert.equal(captureVersionIfChanged(db, boardId, 'horaire', NOW), true);

    const versions = listVersions(db, boardId, NOW);
    assert.equal(versions.length, 1);
    assert.equal(versions[0].trigger, 'horaire'); // métadonnée du trigger horaire.
    assert.ok(versions[0].capturedAt.startsWith('2026-12-12T10:00:00'));

    const stored = db.prepare('SELECT payload FROM versions WHERE board_id = ?').get(boardId) as { payload: string };
    const snapshot = JSON.parse(stored.payload) as { elements: Array<Record<string, unknown>> };
    assert.equal(snapshot.elements.length, 1);
    // L'élément est capturé avec sa donnée brute (payload TEL QUEL) + ses verrous tels quels.
    assert.deepEqual(
      { type: snapshot.elements[0].type, x: snapshot.elements[0].x, y: snapshot.elements[0].y, payload: JSON.parse(String(snapshot.elements[0].payload)) },
      { type: 'text', x: 10, y: 20, payload: { content: 'bonjour' } },
    );
    assert.equal(snapshot.elements[0].lock_level, 'none');

    // Snapshot direct : même contenu (ordre d'empilement rowid, contrat GET elements).
    const direct = JSON.parse(snapshotBoard(db, boardId)) as { elements: unknown[] };
    assert.equal(direct.elements.length, 1);
  });

  it('pas de doublon — aucune nouvelle ligne sans changement depuis la dernière version', () => {
    const { db, boardId } = memorySocle();
    assert.equal(captureVersionIfChanged(db, boardId, 'horaire', NOW), true);
    // updated_at (1 min avant NOW) Antérieur à la capture : rien de nouveau à couvrir.
    assert.equal(captureVersionIfChanged(db, boardId, 'session-end', NOW + DAY_MS), false);
    assert.equal(listVersions(db, boardId, NOW + DAY_MS).length, 1);

    // Un changement post-capture (S8 : touchBoard bump updated_at) rouvre la capture.
    db.prepare('UPDATE boards SET updated_at = ? WHERE id = ?').run(versionStamp(NOW + 3_600_000), boardId);
    assert.equal(captureVersionIfChanged(db, boardId, 'horaire', NOW + 2 * DAY_MS), true);
    assert.equal(listVersions(db, boardId, NOW + 2 * DAY_MS).length, 2);

    // Board jamais modifié (updated_at NULL) : jamais capturé non plus.
    db.prepare("INSERT INTO boards (id, user_id, name) VALUES ('board-vierge', 1, 'Vierge')").run();
    assert.equal(captureVersionIfChanged(db, 'board-vierge', 'horaire', NOW), false);
  });

  it('INV-2 — la restauration reprend lock_level + locked_by tels que capturés ; original intact', () => {
    const { db, boardId } = memorySocle();
    db.prepare("INSERT INTO users (id, pseudo, password_hash) VALUES (2, 'bob', 'x')").run();
    seedElement(db, { id: 'el-lock', boardId: 'board-1', type: 'sticky', x: 0, y: 0, payload: {}, lockLevel: 'protected', lockedBy: 2 });

    assert.equal(captureVersionIfChanged(db, boardId, 'horaire', NOW), true);
    const version = listVersions(db, boardId, NOW)[0];
    const restored = restoreVersion(db, version.id);
    assert.ok(restored);
    // Nom daté façon Design Notes : « <nom source> — version restaurée du <jj/mm/aaaa> ».
    assert.equal(restored.name, 'Filet test — version restaurée du 12/12/2026');

    const copies = db.prepare('SELECT id, lock_level, locked_by FROM elements WHERE board_id = ? ORDER BY rowid').all(restored.id) as Array<{
      id: string; lock_level: string; locked_by: number | null;
    }>;
    assert.equal(copies.length, 2); // les DEUX éléments ont été recopiés…
    const protectedCopy = copies.find((copy) => copy.lock_level === 'protected');
    assert.ok(protectedCopy);
    assert.equal(protectedCopy.locked_by, 2); // le POSEUR du verrou est repris tel quel (INV-2).
    assert.notEqual(protectedCopy.id, 'el-lock'); // ids neufs — jamais réutilisation des anciens.

    // Original strictement inchangé : mêmes lignes, même poseur de verrou.
    const original = db.prepare('SELECT id, lock_level, locked_by FROM elements WHERE board_id = ? ORDER BY rowid').all(boardId) as Array<{
      id: string; lock_level: string; locked_by: number | null;
    }>;
    assert.deepEqual(original.map((row) => [row.id, row.lock_level, row.locked_by]), [
      ['el-1', 'none', null],
      ['el-lock', 'protected', 2],
    ]);

    // Verrou modifié sur l'ORIGINAL APRÈS la capture : la copie garde l'état CAPTURÉ et rien ne touche l'original.
    db.prepare("UPDATE elements SET lock_level = 'simple' WHERE id = 'el-lock'").run();
    const originalAfter = db.prepare('SELECT lock_level FROM elements WHERE id = ?').get('el-lock') as { lock_level: string };
    assert.equal(originalAfter.lock_level, 'simple'); // l'original vit sa vie ; la restauration ne réécrit jamais l'original.
  });

  it('REQ-04 — payload.frameId réécrit vers les nouveaux ids du board restauré', () => {
    const { db, boardId } = memorySocle();
    seedElement(db, { id: 'frame-1', boardId: 'board-1', type: 'frame', x: 0, y: 0, w: 960, h: 540, payload: { title: 'Cadre A' } });
    seedElement(db, { id: 'sticky-1', boardId: 'board-1', type: 'sticky', x: 30, y: 40, payload: { frameId: 'frame-1' } });

    assert.equal(captureVersionIfChanged(db, boardId, 'horaire', NOW), true);
    const version = listVersions(db, boardId, NOW)[0];
    const restored = restoreVersion(db, version.id)!;

    const copied = db.prepare('SELECT id, type, payload FROM elements WHERE board_id = ? ORDER BY rowid').all(restored.id) as Array<{
      id: string; type: string; payload: string;
    }>;
    assert.equal(copied.length, 3);
    const frameCopy = copied.find((element) => element.type === 'frame')!;
    const stickyCopy = copied.find((element) => element.type === 'sticky')!;
    assert.notEqual(frameCopy.id, 'frame-1'); // id neuf…
    assert.deepEqual(JSON.parse(stickyCopy.payload), { frameId: frameCopy.id }); // …et payload.frameId réécrit vers CET id.

    // Original inchangé : le pointeur original continue de viser l'ancien cadre.
    const originalSticky = db.prepare('SELECT payload FROM elements WHERE id = ?').get('sticky-1') as { payload: string };
    assert.deepEqual(JSON.parse(originalSticky.payload), { frameId: 'frame-1' });
  });

  it('REQ-05 — purge > 90 jours : seule la ligne expirée saute, les récentes restent', () => {
    const socle = memorySocle();
    const db = socle.db;
    // Deux lignes d'âge contrôlé semées en SQL direct (même format de stamp que datetime('now')).
    db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES ('v-old', 'board-1', ?, 'horaire', '{}')")
      .run(versionStamp(NOW - 91 * DAY_MS));
    db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES ('v-new', 'board-1', ?, 'session-end', '{}')")
      .run(versionStamp(NOW - 89 * DAY_MS));

    assert.equal(purgeExpiredVersions(db, NOW), 1); // seule la ligne à 91 jours saute.
    const left = db.prepare('SELECT id FROM versions ORDER BY id').all() as Array<{ id: string }>;
    assert.deepEqual(left.map((row) => row.id).sort(), ['v-new']);

    // La liste ≤ 90 jours suit la même frontière.
    assert.deepEqual(listVersions(db, 'board-1', NOW).map((version) => version.id), ['v-new']);
  });

  it('REQ-05 — tick horaire : capture « horaire » + purge à au plus UN scan destructif par jour', () => {
    const db = openDb(':memory:');
    db.prepare("INSERT INTO users (id, pseudo, password_hash) VALUES (1, 'alice', 'x')").run();
    db.prepare('INSERT INTO boards (id, user_id, name, updated_at) VALUES (?, 1, \'Tick\', ?)').run('tick-1', versionStamp(NOW - DAY_MS));

    const purgeState = { lastPurgeDay: null as string | null };
    const logs: string[] = [];
    runHourlyVersionScan(db, { nowMs: NOW, purgeState, log: (message) => logs.push(message) });

    // Capture horaire du board modifié… purge du jour jouée une fois.
    assert.deepEqual(listVersions(db, 'tick-1', NOW).map((version) => version.trigger), ['horaire']);
    assert.equal(purgeState.lastPurgeDay, versionStamp(NOW).slice(0, 10));
    assert.deepEqual(logs, []);

    // Garde journalière : même jour, une ligne expirée semée entre deux ticks SURVIT au second scan…
    db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES ('v-vieilli', 'tick-1', ?, 'horaire', '{}')")
      .run(versionStamp(NOW - 91 * DAY_MS));
    runHourlyVersionScan(db, { nowMs: NOW + 60_000, purgeState }); // second tick dans la même journée.
    assert.equal((db.prepare("SELECT id FROM versions WHERE id = 'v-vieilli'").all() as unknown[]).length, 1);

    // …et le tick du lendemain la purge sans action manuelle (acceptation : « la purge tourne toute seule »).
    runHourlyVersionScan(db, { nowMs: NOW + DAY_MS, purgeState });
    assert.equal((db.prepare("SELECT id FROM versions WHERE id = 'v-vieilli'").all() as unknown[]).length, 0);

    // Doublon du tick : la capture horaire déjà couverte ne ré-écrit rien.
    const beforeScan = listVersions(db, 'tick-1', NOW + DAY_MS).length;
    runHourlyVersionScan(db, { nowMs: NOW + DAY_MS + 60_000, purgeState });
    assert.equal(listVersions(db, 'tick-1', NOW + DAY_MS + 60_000).length, beforeScan);
  });

  it('startVersionScheduler — retourne stop(), démontage propre sans timer survivant', () => {
    const db = openDb(':memory:');
    // Intervalle express : jamais déclenché avant le stop() du cas (et unref de toute façon).
    const scheduler = startVersionScheduler({ db, intervalMs: 3_600_000 });
    assert.equal(typeof scheduler.stop, 'function');
    scheduler.stop(); // clearInterval idempotent — aucun handle ne retient le processus (unref de toute façon).
  });

  it('boards inconnus : capture muette (false), restauration nommée null', () => {
    const db = openDb(':memory:');
    assert.equal(captureVersionIfChanged(db, 'board-inexistant', 'horaire', NOW), false);
    assert.equal(restoreVersion(db, 'version-inexistante'), null);
  });

  it('VERSION_RETENTION_MS — la rétention gelée du plan vaut bien 90 jours', () => {
    assert.equal(VERSION_RETENTION_MS / DAY_MS, 90);
  });
});

// ---------- Socle HTTP : serveur éphémère exposant sa base pour semer l'âge des lignes ----------

interface VersionsServer extends TestServer {
  dbPath: string;
}

/** createApp + http.Server sur un fichier SQLite DÉDIÉ — la connexion probe du test sème et vérifie
 *  directement (même WAL). Scheduler désactivé : capture/tick déclenchés explicitement par les cas. */
async function startVersionsServer(): Promise<VersionsServer> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-versions-test-'));
  const dbPath = path.join(dir, 'versions.db');
  const app: CreatedApp = createApp({ dbPath, versionScheduler: false });
  const server = http.createServer(app);
  app.realtime.attach(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return {
    dbPath,
    baseURL: `http://127.0.0.1:${port}`,
    wsBaseURL: `ws://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve) => {
        app.realtime.closeAll();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** Client SQL probe du serveur HTTP (même fichier, WAL) — ouvert/fermé par appel. */
function withProbe<T>(server: VersionsServer, run: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(server.dbPath);
  try {
    return run(db);
  } finally {
    db.close();
  }
}

/** Tick horaire forcé via le module pur sur la base du serveur — capture « horaire » déterministe. */
function forcedHourlyTick(server: VersionsServer): void {
  withProbe(server, (db) => runHourlyVersionScan(db));
}

describe('E04/S2 — routes versions', () => {
  let server: VersionsServer;
  before(async () => { server = await startVersionsServer(); });
  after(async () => { await server.close(); });

  /** Propriétaire alice + membre bob ; board vierge « Filet HTTP ». */
  async function ownerBoard(pseudos: [string, string]) {
    const alice = newClient(server.baseURL);
    const bob = newClient(server.baseURL);
    await alice.register(pseudos[0], 'password-1');
    await bob.register(pseudos[1], 'password-2');
    const boardId = (await alice.createBoard('Filet HTTP')).body.board.id as string;
    return { alice, bob, boardId };
  }

  it('REQ-03 — GET versions : liste ≤ 90 jours datée ; 404 nommé sur board inconnu', async () => {
    const { alice, boardId } = await ownerBoard(['hist-alice', 'hist-bob']);
    // Deux versions d'âge semées en SQL direct (91 j expirée, 89 j vivante).
    withProbe(server, (db) => {
      db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES (?, ?, ?, 'horaire', '{}')")
        .run('v-91j', boardId, versionStamp(Date.now() - 91 * DAY_MS));
      db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES (?, ?, ?, 'session-end', '{}')")
        .run('v-89j', boardId, versionStamp(Date.now() - 89 * DAY_MS));
    });

    const res = await alice.request('GET', `/boards/${boardId}/versions`);
    assert.equal(res.status, 200);
    // Seule la version de 89 jours figure ; date et heure publiques (ISO).
    assert.deepEqual(res.body.versions.map((version: { id: string }) => version.id), ['v-89j']);
    assert.match(res.body.versions[0].capturedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

    const unknown = await alice.request('GET', '/boards/board-inexistant/versions');
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error, 'Board introuvable.'); // refus nommé existant.

    const anon = await fetch(`${server.baseURL}/api/boards/${boardId}/versions`);
    assert.equal(anon.status, 401); // requireAuth inchangé.
  });

  it('ACCESS_REFUSED — GET et POST réservés au PROPRIÉTAIRE : refus nommé 403, rien divulgué', async () => {
    const { alice, bob, boardId } = await ownerBoard(['refuse-alice', 'refuse-bob']);
    await alice.createElement(boardId, { type: 'text', x: 0, y: 0 }); // bump updated_at → capturable.
    forcedHourlyTick(server); // capture « horaire » du board modifié.
    const versionId = withProbe(server, (db) => (db.prepare('SELECT id FROM versions WHERE board_id = ?').get(boardId) as { id: string }).id);

    // GET par bob : 403 nommé — AUCUNE donnée d'historique divulguée.
    const getList = await bob.request('GET', `/boards/${boardId}/versions`);
    assert.equal(getList.status, 403);
    assert.deepEqual(Object.keys(getList.body).sort(), ['error']); // rien d'autre dans la réponse.

    // POST par bob via l'ID DE VERSION directement : même refus nommé, AUCUN board créé.
    const post = await bob.request('POST', `/boards/${versionId}/restore`);
    assert.equal(post.status, 403);
    assert.equal(post.body.error, 'Historique réservé au propriétaire du board.');

    // Bob ne voit pas l'entrée Historique (drapeau), alice oui.
    const bobFlags = await bob.request('GET', `/boards/${boardId}`);
    assert.equal(bobFlags.body.canViewHistory, false);
    const aliceFlags = await alice.request('GET', `/boards/${boardId}`);
    assert.equal(aliceFlags.body.canViewHistory, true);

    // Version inconnue → 404 nommé (l'existence précède toute copie).
    const missing = await alice.request('POST', '/boards/version-inexistante/restore');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error, 'Version introuvable.');

    // Le POST refusé de bob n'a créé aucun board « restauré » dans ses récents.
    const bobsBoards = (await bob.request('GET', '/boards')).body.boards as Array<{ name: string }>;
    assert.ok(bobsBoards.every((board) => !board.name.includes('version restaurée')));
  });

  it('REQ-04/OKR-1 — POST restauration : nouveau board daté, ids remappés, original inchangé', async () => {
    const { alice, boardId } = await ownerBoard(['restore-alice', 'restore-bob']);
    // Texte + cadre + membre attaché via l'API réelle (payload.frameId validé par refusesFrameTarget).
    assert.equal((await alice.createElement(boardId, { type: 'text', x: 60, y: 80 })).status, 201);
    const frame = await alice.createElement(boardId, { type: 'frame', x: 0, y: 0 });
    assert.equal(frame.status, 201);
    const sticky = await alice.createElement(boardId, { type: 'sticky', x: 30, y: 40, payload: { frameId: (frame.body.element as { id: string }).id } });
    assert.equal(sticky.status, 201);

    forcedHourlyTick(server); // capture horaire de l'état courant.
    const version = withProbe(server, (db) => db.prepare('SELECT v.id FROM versions v JOIN boards b ON b.id = v.board_id WHERE b.id = ?').get(boardId) as { id: string });

    // État de l'original AVANT restauration : texte + cadre + pense-bête.
    assert.equal(withProbe(server, (db) => (db.prepare('SELECT COUNT(*) AS n FROM elements WHERE board_id = ?').get(boardId) as { n: number }).n), 3);

    const res = await alice.request('POST', `/boards/${version.id}/restore`);
    assert.equal(res.status, 201);
    const newBoardId = res.body.board.id as string;
    // Nom porté par la version source + date (jj/mm/aaaa du jour de la capture).
    assert.match(res.body.board.name, /^Filet HTTP — version restaurée du \d{2}\/\d{2}\/\d{4}$/);

    // NOUVEAU board : les éléments sont recopiés avec des ids REMAPPÉS.
    const newElements = (await alice.request('GET', `/boards/${newBoardId}/elements`)).body.elements as Array<{ id: string; type: string; payload: { frameId?: string | null } }>;
    assert.equal(newElements.length, 3);
    const oldIds = new Set(
      (withProbe(server, (db) => db.prepare('SELECT id FROM elements WHERE board_id = ?').all(boardId) as Array<{ id: string }>)).map((row) => row.id),
    );
    for (const element of newElements) assert.equal(oldIds.has(element.id), false); // aucun id réutilisé.

    // payload.frameId réécrit vers le NOUVEAU cadre du board restauré (imbrication epic-cadre intacte).
    const attached = newElements.filter((element) => typeof element.payload.frameId === 'string');
    assert.equal(attached.length, 1); // seul le pense-bête était rattaché…
    const copiedFrameIds = withProbe(server, (db) => {
      const rows = db.prepare("SELECT id FROM elements WHERE board_id = ? AND type = 'frame'").all(newBoardId) as Array<{ id: string }>;
      return new Set(rows.map((row) => row.id)); // les IDENTIFIANTS des cadres recopiés du nouveau board.
    });
    assert.ok(copiedFrameIds.has(attached[0].payload.frameId as string)); // …vers un cadre DU MÊME nouveau board.

    // Original strictement inchangé : mêmes lignes après restauration.
    assert.equal(withProbe(server, (db) => (db.prepare('SELECT COUNT(*) AS n FROM elements WHERE board_id = ?').get(boardId) as { n: number }).n), 3);

    // Le nouveau board est visible dans les récents du propriétaire (retour navigable côté UI).
    const boards = (await alice.request('GET', '/boards')).body.boards as Array<{ id: string }>;
    assert.ok(boards.some((board) => board.id === newBoardId));
  });

  it('INV-2 — verrou protégé posé après la capture : copie fidèle (poseur), original jamais touché', async () => {
    const { alice, bob, boardId } = await ownerBoard(['inv2-alice', 'inv2-bob']);
    const sticky = await alice.createElement(boardId, { type: 'sticky', x: 0, y: 0 });
    assert.equal(sticky.status, 201);

    forcedHourlyTick(server); // première capture : état SANS verrou.

    // Les horodatages SQLite vivent à la SECONDE : laisser passer le bord AVANT de poser le verrou,
    // pour que l'updated_at du PATCH soit STRICTEMENT postérieur à la première capture (garde de
    // doublon = même règle qu'en prod — sinon verrou et capture v1 tombent dans la MÊME seconde).
    const stickyId = (sticky.body.element as { id: string }).id;
    await new Promise((resolve) => setTimeout(resolve, 1_050));

    // Verrou protégé posé sur l'ORIGINAL APRÈS cette version — par bob (il en devient le poseur).
    assert.equal((await bob.patchElement(stickyId, { lockLevel: 'protected' })).status, 200);

    forcedHourlyTick(server); // seconde capture couvrant désormais le verrou.
    const versions = withProbe(server, (db) => db.prepare('SELECT v.id FROM versions v WHERE v.board_id = ? ORDER BY captured_at DESC').all(boardId) as Array<{ id: string }>);
    assert.ok(versions.length >= 1);

    // Restauration de la DERNIÈRE version : copie fidèle verrou + poseur.
    const restored = await alice.request('POST', `/boards/${versions[0].id}/restore`);
    assert.equal(restored.status, 201);
    const copiedElements = (await alice.request('GET', `/boards/${restored.body.board.id as string}/elements`)).body.elements as Array<{ lockLevel: string; lockedBy: string | null }>;
    const protectedCopy = copiedElements.find((element) => element.lockLevel === 'protected');
    assert.ok(protectedCopy);
    assert.equal(protectedCopy.lockedBy, 'inv2-bob'); // poseur repris tel quel (INV-2 : donnée capturée).

    // Verrou protégé posé APRÈS la version reste respecté sur l'ORIGINAL : alice ≠ poseur → 403 nommé.
    const deleteDenied = await alice.deleteElement(stickyId);
    assert.equal(deleteDenied.status, 403);
    const originalElements = (await alice.request('GET', `/boards/${boardId}/elements`)).body.elements as Array<{ lockLevel: string }>;
    assert.ok(originalElements.some((element) => element.lockLevel === 'protected')); // l'original n'a jamais été touché.
  });

  it('REQ-02 — déconnexion du DERNIER WS : version « session-end » créée avant libération de la room', async () => {
    const helper = await startTestServer(60_000, { versionScheduler: false });
    try {
      const alice = newClient(helper.baseURL);
      const bob = newClient(helper.baseURL);
      await alice.register('fin-alice', 'password-1');
      await bob.register('fin-bob', 'password-2');
      const boardId = (await alice.createBoard('Fin de session')).body.board.id as string;
      assert.equal((await alice.createElement(boardId, { type: 'text', x: 5, y: 5 })).status, 201);

      // Garde STRICTEMENT postérieure (revue) : un changement committé dans la MÊME seconde qu'une
      // capture est re-capturé par prudence. Laisser passer le bord AVANT les sockets garantit que la
      // première session-end couvre strictement le POST — le sous-cas « déconnexion sans changement »
      // teste alors VRAIMENT le skip (et non un tie de même seconde).
      await new Promise((resolve) => setTimeout(resolve, 1_050));

      // DEUX sockets WS (wsBaseURL du helper + cookie de session) : la room ne se vide qu'à la seconde.
      const open = (cookie?: string | null): Promise<WebSocket> =>
        new Promise((resolve, reject) => {
          const socket = new WebSocket(`${helper.wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, cookie ? { headers: { Cookie: cookie } } : undefined);
          socket.once('open', () => resolve(socket));
          socket.once('error', reject);
        });
      const peerA = await open(alice.cookieHeader);
      const peerB = await open(bob.cookieHeader);

      // Premier départ : la room n'est pas vide → AUCUNE capture malgré des changements non couverts.
      peerA.close();
      await once(peerA, 'close');
      await new Promise((resolve) => setTimeout(resolve, 150));
      assert.equal((await alice.request('GET', `/boards/${boardId}/versions`)).body.versions.length, 0);

      // Dernier départ : la version « session-end » existe dès que la fermeture est accomplie — le hook
      // tourne dans leave() AVANT libération interne de la room ; son échec n'aurait pas bloqué la fermeture.
      peerB.close();
      await once(peerB, 'close');
      const deadline = Date.now() + 3000;
      let versions: Array<{ trigger: string }> = [];
      for (;;) {
        versions = (await alice.request('GET', `/boards/${boardId}/versions`)).body.versions;
        if (versions.length > 0 || Date.now() > deadline) break;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      assert.equal(versions.length, 1); // la garde de doublon empêche toute seconde ligne.
      assert.equal(versions[0].trigger, 'session-end');

      // Déconnexion SANS changement : v1 couvre STRICTEMENT le POST (sleep initial ci-dessus), donc la
      // garde strictement postérieure saute → aucune nouvelle ligne (« pas de doublon » du plan).
      const peerC = await open(alice.cookieHeader);
      peerC.close();
      await once(peerC, 'close');
      await new Promise((resolve) => setTimeout(resolve, 150));
      assert.equal((await alice.request('GET', `/boards/${boardId}/versions`)).body.versions.length, 1);
    } finally {
      await helper.close();
    }
  });

  it('REQ-02 — capture en échec : le socket ferme quand même, le serveur survit', async () => {
    const victim = await startVersionsServer();
    try {
      const alice = newClient(victim.baseURL);
      await alice.register('crash-alice', 'password-1');
      const boardId = (await alice.createBoard('Capture cassée')).body.board.id as string;
      assert.equal((await alice.createElement(boardId, { type: 'text', x: 0, y: 0 })).status, 201);

      // On casse le FILET sous les pieds du serveur : la table versions disparaît.
      withProbe(victim, (db) => db.exec('DROP TABLE versions'));

      const socket = await new Promise<WebSocket>((resolve, reject) => {
        const ws = new WebSocket(`${victim.wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, { headers: { Cookie: alice.cookieHeader ?? '' } });
        ws.once('open', () => resolve(ws));
        ws.once('error', reject);
      });
      socket.close(); // fermeture nommée attendue MALGRÉ l'échec de capture dans leave().
      const [code] = (await once(socket, 'close')) as [number];
      assert.ok(code === 1000 || code === 1005); // poignée de handshake respectée — jamais bloquée.

      // Le serveur survit : une route voisine répond normalement après la fermeture.
      const me = await alice.request('GET', '/me');
      assert.equal(me.status, 200);
    } finally {
      await victim.close();
    }
  });
});