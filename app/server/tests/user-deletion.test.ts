import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { newClient, startTestServer, type Client, type TestServer } from './helpers';

/**
 * epic-gestion-comptes-admin story S2 — SUPPRESSION UNITAIRE D'UN COMPTE (REQ-07..REQ-19, REQ-23) :
 *  - matrice des refus NOMMÉS exacts sans aucune écriture en base (REQ-17 / INV-1 / INV-5) ;
 *  - les DEUX modes de suppression sur données réelles (conservation REQ-12 / purge REQ-13/REQ-14 :
 *    cadre avec membres d'autrui, verrous posés par autrui, fils mixtes et solo, dernières éditions) ;
 *  - coupure WS 4401 + resync live des tableaux tiers post-commit (AD-10 / REQ-11) ;
 *  - restauration de Version tolérante aux deux verrous (REQ-15 / AD-11) ;
 *  - suite d'intégrité OKR-1 (REQ-23) : zéro Session, zéro Tableau possédé orphelin, zéro Verrou
 *    résiduel, PRAGMA foreign_key_check vide après chaque mode.
 * Harnais : startTestServer sur un fichier SQLite CONNU (appOptions.dbPath) — les assertions bas
 * niveau ouvrent une SECONDE connexion DatabaseSync en lecture/écriture séquentielle (WAL).
 */

const NOT_AUTH = 'Non authentifié.';
const ADMIN_DENIAL = 'Réservé aux administrateurs.';
const PURGE_INVALID = 'Paramètre « purgeCollaborative » invalide : vrai ou faux attendu.';
const USER_NOT_FOUND = 'Utilisateur introuvable.';
const LAST_ADMIN = 'Au moins un administrateur est requis.';
const SELF_DELETE = 'Impossible de supprimer votre propre compte.';

interface Fixture {
  server: TestServer;
  dir: string;
  dbPath: string;
}

async function makeFixture(): Promise<Fixture> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-deletion-'));
  const dbPath = path.join(dir, 'deletion.db');
  const server = await startTestServer(60_000, { dbPath });
  return { server, dir, dbPath };
}

/** alice (premier compte → admin) + bob et carole (non-admins), comme governance.test.ts. */
async function seedAccounts(server: TestServer): Promise<{ alice: Client; bob: Client; carole: Client }> {
  const alice = newClient(server.baseURL);
  await alice.register('alice', 'motdepassevalide');
  const bob = newClient(server.baseURL);
  await bob.register('bob', 'motdepassevalide');
  const carole = newClient(server.baseURL);
  await carole.register('carole', 'motdepassevalide');
  return { alice, bob, carole };
}

function reader(dbPath: string): DatabaseSync {
  return new DatabaseSync(dbPath);
}

/** DELETE admin — chemin avec query optionnelle (le client générique ne porte pas de query). */
function deleteAdmin(client: Client, target: string, purge?: boolean | 'invalid'): Promise<{ status: number; body: any }> {
  const suffix = purge === undefined ? '' : `?purgeCollaborative=${purge === 'invalid' ? 'oui' : String(purge)}`;
  return client.request('DELETE', `/admin/users/${encodeURIComponent(target)}${suffix}`);
}

function userIdOf(db: DatabaseSync, pseudo: string): number {
  return Number((db.prepare('SELECT id FROM users WHERE pseudo = ?').get(pseudo) as { id: number }).id);
}

/** Attente active d'un prédicat — les messages WS arrivent hors contrôle du test. */
async function waitFor<T>(fn: () => T | undefined | false, what: string): Promise<T> {
  const deadline = Date.now() + 3000;
  for (;;) {
    const value = fn();
    if (value) return value as T;
    if (Date.now() > deadline) throw new Error(`Timeout en attendant : ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

/** Client WS de test — même recette que realtime.test.ts (inbox JSON + attente de motif). */
class WsPeer {
  readonly socket: WebSocket;
  readonly inbox: Array<Record<string, unknown>> = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data) => {
      try { this.inbox.push(JSON.parse(String(data)) as Record<string, unknown>); } catch { /* ignoré */ }
    });
  }

  static async open(wsBaseURL: string, boardId: string, cookie?: string | null): Promise<{ peer: WsPeer; closed: Promise<[number, Buffer]> }> {
    const socket = new WebSocket(`${wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, cookie ? { headers: { Cookie: cookie } } : undefined);
    const peer = new WsPeer(socket);
    const opened = new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve());
      socket.once('unexpected-response', (_req, res) => reject(new Error(`upgrade refusée : ${res.statusCode}`)));
      socket.once('error', (err) => reject(err));
    });
    const closed = new Promise<[number, Buffer]>((resolve) => {
      socket.once('close', (code: number, reason: Buffer) => resolve([code, reason]));
    });
    await opened;
    return { peer, closed };
  }

  async next(type: string): Promise<Record<string, unknown>> {
    return waitFor(() => {
      const index = this.inbox.findIndex((message) => message.type === type);
      return index >= 0 ? this.inbox.splice(index, 1)[0] : undefined;
    }, `motif ${type}`);
  }

  send(payload: Record<string, unknown>): void {
    this.socket.send(JSON.stringify(payload));
  }

  terminate(): void {
    this.socket.terminate(); // coupure brutale — pas de handshake nécessaire hors assertion.
  }
}

describe('Suppression unitaire d\'un compte — gardes nommées (REQ-17 / INV-1 / INV-5)', () => {
  it('refus exacts SANS écriture en base : 401, 403, query invalide 400, cible inconnue 404', async () => {
    const fixture = await makeFixture();
    try {
      const { server } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // Sans session → 401 conventionnel (INV-1 : la porte unique passe avant toute lecture métier).
      const anonymous = newClient(server.baseURL);
      const noSession = await deleteAdmin(anonymous, 'bob');
      assert.equal(noSession.status, 401);
      assert.deepEqual(noSession.body, { error: NOT_AUTH });

      // Non-admin → 403 nommé.
      const notAdmin = await deleteAdmin(bob, 'carole');
      assert.equal(notAdmin.status, 403);
      assert.deepEqual(notAdmin.body, { error: ADMIN_DENIAL });

      // Query invalide → 400 nommé AVANT la transaction (défaut false si absente — testé ailleurs).
      const badQuery = await deleteAdmin(alice, 'bob', 'invalid');
      assert.equal(badQuery.status, 400);
      assert.deepEqual(badQuery.body, { error: PURGE_INVALID });

      // Cible inconnue → 404 nommé.
      const unknown = await deleteAdmin(alice, ' compte-qu-i-nexiste ');
      assert.equal(unknown.status, 404);
      assert.deepEqual(unknown.body, { error: USER_NOT_FOUND });

      // AUCUNE écriture : carole vit toujours, listable par l'admin.
      const listed = await alice.request('GET', '/admin/users');
      assert.ok(listed.body.users.some((user: any) => user.pseudo === 'carole'));
      const meCarole = await carole.me();
      assert.equal(meCarole.status, 200);

      // Chaque refus est sorti AVANT la transaction : aucune session/écritur résiduelle.
      const db = reader(fixture.dbPath);
      try {
        const count = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
        assert.equal(count, 3); // alice + bob + carole intacts.
      } finally {
        db.close();
      }
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });

  it('INV-5 : dernier admin vérifié AVANT l\'auto-suppression — deux refus 409 distincts atteignables', async () => {
    // Serveur À SOI avec un seul administrateur (alice) : la garde « au moins un administrateur »
    // prime sur la garde so-i-même (ordre normatif de l'arch).
    const solo = await makeFixture();
    try {
      const aliceSolo = newClient(solo.server.baseURL);
      await aliceSolo.register('alice', 'motdepassevalide');
      const second = newClient(solo.server.baseURL);
      await second.register('second', 'motdepassevalide'); // non-admin : alice reste le SEUL admin.

      const lastAdminRefusal = await deleteAdmin(aliceSolo, 'alice');
      assert.equal(lastAdminRefusal.status, 409);
      assert.deepEqual(lastAdminRefusal.body, { error: LAST_ADMIN });

      // Le compte surviv toujours et l'admin reste fonctionnel (aucun état partiel).
      const list = await aliceSolo.request('GET', '/admin/users');
      assert.ok(list.body.users.some((user: any) => user.pseudo === 'second'));
    } finally {
      await solo.server.close();
      fs.rmSync(solo.dir, { recursive: true, force: true });
    }

    // Deux admins : la branche SELF est alors atteignable — chaque admin se supprime Soi-MÊME refusé.
    const duo = await makeFixture();
    try {
      const { server } = duo;
      const { alice, bob } = await seedAccounts(server);
      assert.equal((await alice.request('PATCH', '/admin/users/bob', { isAdmin: true })).status, 200);

      const selfRefusal = await deleteAdmin(bob, 'bob'); // cible par pseudo NOCASE — soi-même.
      assert.equal(selfRefusal.status, 409);
      assert.deepEqual(selfRefusal.body, { error: SELF_DELETE });

      // Et l'AUTRE admin (alice) peut toujours gouverner : état intact.
      const list = await alice.request('GET', '/admin/users');
      assert.ok(list.body.users.some((user: any) => user.pseudo === 'bob'));
    } finally {
      await duo.server.close();
      fs.rmSync(duo.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — mode CONSERVATION (REQ-10 / REQ-12, défaut)', () => {
  it('purge sessions/tableaux/verrous, conserve le contenu tiers sous « Compte supprimé »', async () => {
    const fixture = await makeFixture();
    try {
      const { server, dbPath } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // --- Fixture riche sur le board TIERS de carole + un board possédé par bob. ---
      const bCarole = (await carole.createBoard('Tiers')).body.board.id as string;
      const bBob = (await bob.createBoard('Perso de Bob')).body.board.id as string;

      // Texte posé par BOB, verrou SIMPLE posé par bob lui-même sur son élément.
      const t1 = (await bob.createElement(bCarole, { type: 'text', x: 0, y: 0 })).body.element as any;
      assert.equal((await bob.patchElement(t1.id, { lockLevel: 'simple' })).status, 200);
      // Post-it avec auteur brut « bob » (matrice P-8).
      const sA = (await bob.createElement(bCarole, { type: 'sticky', x: 300, y: 0, payload: { author: 'bob', content: 'note de bob' } })).body.element as any;
      // Ligne LEGACY (created_by NULL, drapeaux 0) — insérée directement, comme avant la story M-7.
      const db = reader(dbPath);
      try {
        db.prepare(
          "INSERT INTO elements (id, board_id, type, x, y, payload) VALUES ('legacy-elem', ?, 'text', 600, 0, '{}')",
        ).run(bCarole);
      } finally {
        db.close();
      }

      // Board possédé par bob : un élément à détruire avec lui.
      await bob.createElement(bBob, { type: 'text', x: 10, y: 10 });

      // Commentaires tiers sur bCarole : racine + reply mixte (bob mentionne carole → mention et
      // notification émises par bob), réponse de CAROLE ; plus une racine SOLO de bob.
      const rootAsBob = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine de bob @carole', x: 5, y: 40 })).body.thread as any;
      assert.ok(rootAsBob, 'la racine de bob est bien posée (x/y requis pour une racine)');
      assert.equal(rootAsBob.authorPseudo, 'bob');
      await carole.request('POST', `/boards/${bCarole}/comments`, { body: 'réponse de carole', parentId: rootAsBob.id });
      const soloRoot = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine solo de bob', x: 40, y: 5 })).body.thread as any;

      // La session WS/broker de bob est active : sa session HTTP existe déjà par register/login.
      const bobId = userIdOf(reader(dbPath), 'bob');

      // --- Suppression CONFIRMÉE (défaut = conservation). ---
      const deleted = await deleteAdmin(alice, 'bob');
      assert.equal(deleted.status, 204);

      // --- REQ-10 : sessions et tableaux possédés purgés. ---
      const verify = reader(dbPath);
      try {
        assert.equal((verify.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(bobId) as { n: number }).n, 0, 'zéro Session résiduelle');
        assert.equal((verify.prepare('SELECT COUNT(*) AS n FROM boards WHERE user_id = ?').get(bobId) as { n: number }).n, 0, 'zéro Tableau possédé orphelin');
        assert.deepEqual(
          (verify.prepare('SELECT e.id FROM elements e LEFT JOIN boards b ON b.id = e.board_id WHERE b.id IS NULL').all() as unknown[]),
          [],
          'zéro élément orphelin de board',
        );
        assert.equal((verify.prepare('SELECT COUNT(*) AS n FROM mentions WHERE user_id = ?').get(bobId) as { n: number }).n, 0, 'mentions de bob purgées');
        assert.equal(
          (verify.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? OR actor_id = ?').get(bobId, bobId) as { n: number }).n,
          0,
          "notifications émises/reçues de bob purgées",
        );
        assert.deepEqual(verify.prepare('PRAGMA foreign_key_check').all(), [], 'aucune violation FK');
      } finally {
        verify.close();
      }

      // La session HTTP de bob est morte : 401 au prochain appel.
      const deadBob = await bob.me();
      assert.equal(deadBob.status, 401);

      // --- REQ-12 : contenu tiers CONSERVÉ sous « Compte supprimé ». ---
      const elements = (await carole.request('GET', `/boards/${bCarole}/elements`)).body.elements as any[];
      const byId = new Map(elements.map((element) => [element.id, element]));

      // Post-it de bob : créé ET éditorisé par lui → les DEUX champs portent le libellé ; payload.author réécrit.
      assert.equal(byId.get(sA.id).createdBy, 'Compte supprimé');
      assert.equal(byId.get(sA.id).updatedBy, 'Compte supprimé');
      assert.equal(byId.get(sA.id).payload.author, 'Compte supprimé');
      assert.equal(byId.get(sA.id).payload.content, 'note de bob', 'contenu conservé intact');

      // Texte verrouillé par bob : levé et déverrouillé (REQ-11) ; création réattribuée.
      assert.equal(byId.get(t1.id).lockLevel, 'none');
      assert.equal(byId.get(t1.id).lockedBy, null);
      assert.equal(byId.get(t1.id).createdBy, 'Compte supprimé');

      // Ligne LEGACY : « — » conservé (jamais confondu avec un compte supprimé).
      assert.equal(byId.get('legacy-elem').createdBy, null);
      assert.equal(byId.get('legacy-elem').updatedBy, null);

      // Fils tiers : racine de bob anonymisée SANS perdre la réponse de carole ; racine solo conservée.
      const threads = (await carole.request('GET', `/boards/${bCarole}/comments`)).body.threads as any[];
      const mixed = threads.find((thread) => thread.id === rootAsBob.id);
      assert.ok(mixed, 'le fil mixte survit');
      assert.equal(mixed.authorPseudo, 'Compte supprimé');
      assert.equal(mixed.replies.length, 1);
      assert.equal(mixed.replies[0].authorPseudo, 'carole', "la réponse d'autrui est préservée");
      const solo = threads.find((thread) => thread.id === soloRoot.id);
      assert.ok(solo, 'la racine solo survit en conservation');
      assert.equal(solo.authorPseudo, 'Compte supprimé');

      // Le post-it conservé reste ÉDITABLE (saisie « Compte supprimé » refusée par contre — plus bas).
      const edited = await carole.patchElement(sA.id, { x: 320, y: 10 });
      assert.equal(edited.status, 200, 'post-it conservé éditable sans rejouer l\'auteur');

      // REQ-12 ERROR_CASE : « Compte supprimé » saisi à la main en author → 400 nommé (POST et PATCH).
      const manualPost = await carole.createElement(bCarole, { type: 'sticky', x: 900, y: 0, payload: { author: 'Compte supprimé' } });
      assert.equal(manualPost.status, 400);
      const manualPatch = await carole.patchElement(t1.id, { payload: { author: 'COMPTE SUPPRIMÉ' } }); // NOCASE aussi.
      assert.equal(manualPatch.status, 400);

      // Le board tiers a été horodaté (étape 6).
      const touched = reader(dbPath);
      try {
        assert.ok((touched.prepare('SELECT updated_at FROM boards WHERE id = ?').get(bCarole) as { updated_at: string | null }).updated_at);
      } finally {
        touched.close();
      }
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — mode PURGE collaborative (REQ-13 / REQ-14)', () => {
  it('supprime les contributions du compte, préserve ET réattribue celles d\'autrui', async () => {
    const fixture = await makeFixture();
    try {
      const { server, dbPath } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // --- Fixture : cadre de BOB avec membres d'autrui, verrous croisés, fils mixte + solo. ---
      const bCarole = (await carole.createBoard('Tiers purge')).body.board.id as string;
      const frameB = (await bob.createElement(bCarole, { type: 'frame', x: 0, y: 0, w: 960, h: 540 })).body.element as any;
      // Élément D'AUTRUI attaché au cadre de bob — doit survivre DÉTACHÉ (clé frameId retirée).
      const memberC = (await carole.createElement(bCarole, { type: 'sticky', x: 50, y: 50, payload: { content: 'membre de carole', author: 'carole' } })).body.element as any;
      assert.equal((await carole.patchElement(memberC.id, { payload: { frameId: frameB.id } })).status, 200);
      // Élément créé par BOB mais verrou PROTECTÉ par CAROLE — la suppression doit le purger quand même.
      const lockedByCarole = (await bob.createElement(bCarole, { type: 'text', x: 100, y: 300 })).body.element as any;
      assert.equal((await carole.patchElement(lockedByCarole.id, { lockLevel: 'protected' })).status, 200);
      // Élément créé par CAROLE mais DERNIÈRE ÉDITION de BOB — éditeur réattribué « Compte supprimé ».
      const editedByBob = (await carole.createElement(bCarole, { type: 'text', x: 100, y: 400 })).body.element as any;
      assert.equal((await bob.patchElement(editedByBob.id, { y: 420 })).status, 200);

      // Fil MIXTE : racine de bob + réponse de carole ; fil SOLO : racine de bob seule.
      const mixedRoot = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine mixte de bob', x: 5, y: 5 })).body.thread as any;
      await carole.request('POST', `/boards/${bCarole}/comments`, { body: 'réponse préservée de carole', parentId: mixedRoot.id });
      const soloRoot = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine solo supprimée', x: 40, y: 5 })).body.thread as any;

      // --- Suppression en mode PURGE. ---
      const deleted = await deleteAdmin(alice, 'bob', true);
      assert.equal(deleted.status, 204);

      const elements = (await carole.request('GET', `/boards/${bCarole}/elements`)).body.elements as any[];
      const byId = new Map(elements.map((element) => [element.id, element]));

      // Cadre et éléments créés par bob : purgés — même verrouillés protégés par autrui.
      assert.equal(byId.has(frameB.id), false, 'cadre de bob purgé');
      assert.equal(byId.has(lockedByCarole.id), false, 'élément de bob (verrou autrui) purgé');

      // Membre d'autrui dans le cadre : conservé, DÉTACHÉ (frameId retiré), updated_by intact.
      const detached = byId.get(memberC.id);
      assert.ok(detached, "l'élément d'autrui survit");
      assert.equal(detached.payload.frameId, undefined, 'clé frameId retirée');
      assert.equal(detached.payload.content, 'membre de carole', 'contenu intact — aucune perte ni duplication');

      // Dernière édition réattribuée : éditeur « Compte supprimé », créateur d'autrui préservé.
      const reowned = byId.get(editedByBob.id);
      assert.equal(reowned.createdBy, 'carole');
      assert.equal(reowned.updatedBy, 'Compte supprimé');

      // Commentaires : racine mixte anonymisée SANS perdre la réponse ; racine solo supprimée.
      const threads = (await carole.request('GET', `/boards/${bCarole}/comments`)).body.threads as any[];
      assert.equal(threads.some((thread) => thread.id === soloRoot.id), false, 'racine solo purgée');
      const mixed = threads.find((thread) => thread.id === mixedRoot.id);
      assert.ok(mixed, 'la racine mixte est anonymisée, pas perdue');
      assert.equal(mixed.authorPseudo, 'Compte supprimé');
      assert.equal(mixed.body, 'racine mixte de bob', 'corps conservé pour le contexte des réponses');
      assert.equal(mixed.replies.length, 1);
      assert.equal(mixed.replies[0].body, 'réponse préservée de carole');

      // Intégrité : zéro verrou résiduel et aucune violation FK.
      const verify = reader(dbPath);
      try {
        assert.equal((verify.prepare('SELECT COUNT(*) AS n FROM elements WHERE locked_by NOT IN (SELECT id FROM users)').get() as { n: number }).n, 0);
        assert.deepEqual(verify.prepare('PRAGMA foreign_key_check').all(), []);
      } finally {
        verify.close();
      }
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — coupure WS et resync live (REQ-10 / REQ-11, AD-10)', () => {
  it('ferme les sockets du compte en 4401 et diffuse les mutations nettes aux tiers', async () => {
    const fixture = await makeFixture();
    try {
      const { server } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // Bob ouvre une room WS sur le board de carole ; carole l'observe depuis sa propre socket.
      const bCarole = (await carole.createBoard('Tiers temps réel')).body.board.id as string;
      const stickyB = (await bob.createElement(bCarole, { type: 'sticky', x: 0, y: 0 })).body.element as any;

      const carolePeer = await WsPeer.open(server.wsBaseURL, bCarole, carole.cookieHeader);
      const bobPeer = await WsPeer.open(server.wsBaseURL, bCarole, bob.cookieHeader);
      // Bob tient une réservation sur SON élément — sa coupure doit libérer la réservation.
      bobPeer.peer.send({ type: 'edit.reserve', elementIds: [stickyB.id] });

      const deleted = await deleteAdmin(alice, 'bob');
      assert.equal(deleted.status, 204);

      // Le socket de BOB ferme sur le code nommé 4401 « Non authentifié. » (pas de double capture).
      const [code, reason] = await bobPeer.closed;
      assert.equal(code, 4401);
      assert.equal(Buffer.from(reason).toString(), 'Non authentifié.');

      // La réservation de bob est libérée EN TEMPS RÉEL chez carole (INV-1c via leave()).
      const released = await carolePeer.peer.next('edit.released');
      assert.equal(released.elementId, stickyB.id);
      assert.equal(released.byPseudo, 'bob');

      // Resync live : l'élément de bob a été diffusé « updated » (conservation) à la room.
      const changed = await carolePeer.peer.next('resource.changed');
      assert.equal(changed.action, 'updated');
      assert.equal((changed.element as any).id, stickyB.id);

      // Et la suppression est réellement visible côté tiers (le DTO porte le libellé).
      const elements = (await carole.request('GET', `/boards/${bCarole}/elements`)).body.elements as any[];
      assert.equal(elements.find((element) => element.id === stickyB.id)?.createdBy, 'Compte supprimé');

      carolePeer.peer.terminate();
      bobPeer.peer.terminate();
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — restauration Version tolérante (REQ-15 / AD-11)', () => {
  it('restaure les deux verrous : poseur supprimé déverrouillé, compte actif intact', async () => {
    const fixture = await makeFixture();
    try {
      const { server, dbPath } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      const bCarole = (await carole.createBoard('Historique')).body.board.id as string;

      // Snapshot capturé tel quel : un verrou posé par BOB et un par CAROLE — recopiés VERBATIM par
      // snapshotBoard ; c'est restoreVersion qui doit devenir tolérant au poseur supprimé.
      const bobId = userIdOf(reader(dbPath), 'bob');
      const caroleId = userIdOf(reader(dbPath), 'carole');
      const payload = JSON.stringify({
        elements: [
          { id: 'snap-bob-lock', type: 'text', x: 0, y: 0, w: null, h: null, payload: {}, lock_level: 'protected', locked_by: bobId },
          { id: 'snap-carole-lock', type: 'sticky', x: 100, y: 0, w: null, h: null, payload: {}, lock_level: 'simple', locked_by: caroleId },
        ],
      });
      const versionDb = reader(dbPath);
      try {
        versionDb
          .prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES ('v-test-1', ?, datetime('now'), 'session-end', ?)")
          .run(bCarole, payload);
      } finally {
        versionDb.close();
      }

      // Suppression de bob PUIS restauration du snapshot par la propriétaire.
      assert.equal((await deleteAdmin(alice, 'bob')).status, 204);
      const restored = await carole.request('POST', '/boards/v-test-1/restore');
      assert.ok(restored.status === 200 || restored.status === 201, `la restauration ne casse plus sur la FK locked_by (reçu ${restored.status} : ${JSON.stringify(restored.body)})`);

      // L'élément du poseur supprimé naît DÉVERROUILLÉ ; celui du compte actif garde SON verrou.
      const elements = (await carole.request('GET', `/boards/${restored.body.board.id}/elements`)).body.elements as any[];
      assert.equal(elements.length, 2);
      // Les ids sont re-mappés (UUID neufs) — on trie par position monde pour retrouver chaque verrou.
      const sorted = elements.slice().sort((a: any, b: any) => a.y - b.y || a.x - b.x);
      assert.equal(sorted[0].lockLevel, 'none');
      assert.equal(sorted[0].lockedBy, null, 'verrou du poseur supprimé levé à la restauration');
      assert.equal(sorted[1].lockLevel, 'simple');
      assert.equal(sorted[1].lockedBy, 'carole', 'verrou d\'un compte ACTIF conservé verbatim');

      // Intégrité finale : aucune violation FK sur toute la base.
      const verify = reader(dbPath);
      try {
        assert.deepEqual(verify.prepare('PRAGMA foreign_key_check').all(), []);
      } finally {
        verify.close();
      }
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — ERROR_CASE ROLLBACK intégral sur erreur injectée (REQ-10 / INV-6)', () => {
  it('erreur en cours de transaction : ROLLBACK total, 500 nommé « Erreur serveur. », état INTACT', async () => {
    const fixture = await makeFixture();
    try {
      const { server, dbPath } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // --- Données de BOB à protéger : sessions (register), board possédé avec élément,
      // mention reçue PAR bob + notifications sur le board tiers de carole. ---
      const bCarole = (await carole.createBoard('Rollback')).body.board.id as string;
      const rootAsBob = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine de bob @carole', x: 5, y: 40 })).body.thread as any;
      assert.ok(rootAsBob, 'la racine de bob est posée');
      // Réponse de carole citant @bob → ligne mentions(user_id = bob) + notification pour lui.
      await carole.request('POST', `/boards/${bCarole}/comments`, { body: 'réponse citant @bob', parentId: rootAsBob.id });
      const bBob = (await bob.createBoard('Perso de Bob')).body.board.id as string;
      const elementInBBob = (await bob.createElement(bBob, { type: 'text', x: 0, y: 0 })).body.element as any;

      // Photographie de l'état AVANT la tentative.
      const before = reader(dbPath);
      let bobId: number;
      let sessionsBefore: number;
      let mentionsToBob: number;
      try {
        const row = before.prepare('SELECT id FROM users WHERE pseudo = ?').get('bob') as { id: number } | undefined;
        assert.ok(row, 'bob existe avant la tentative');
        bobId = Number(row.id);
        sessionsBefore = (before.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(bobId) as { n: number }).n;
        mentionsToBob = (before.prepare('SELECT COUNT(*) AS n FROM mentions WHERE user_id = ?').get(bobId) as { n: number }).n;
      } finally {
        before.close();
      }
      assert.ok(sessionsBefore > 0, 'bob tient au moins une session');
      assert.ok(mentionsToBob >= 1, "la mention reçue par bob est bien en base — la rollback sera prouvé sur écriture non triviale");

      // --- CORRUPTION du schéma entre les requêtes (connexion séparée) : disparition de
      // notifications → la 4e écriture de la séquence DELETE échoue APRÈS que sessions, favoris et
      // mentions ont déjà été supprimés dans la transaction ouverte.
      const corruptor = reader(dbPath);
      try {
        corruptor.exec('DROP TABLE notifications');
      } finally {
        corruptor.close();
      }

      // Réponse EXACTE du gestionnaire global d'app.ts : 500 nommé, aucun détail technique.
      const failed = await deleteAdmin(alice, 'bob');
      assert.equal(failed.status, 500);
      assert.deepEqual(failed.body, { error: 'Erreur serveur.' });

      // ROLLBACK intégral : TOUTES les écritures précédentes annulées — compte et données INTACTS.
      const after = reader(dbPath);
      try {
        assert.ok(after.prepare('SELECT id FROM users WHERE pseudo = ?').get('bob'), 'bob existe TOUJOURS en users');
        assert.equal((after.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(bobId) as { n: number }).n, sessionsBefore, 'sessions INTACTES (suppression annulée)');
        assert.ok(after.prepare('SELECT id FROM boards WHERE id = ?').get(bBob), 'board possédé de bob intact');
        assert.ok(after.prepare('SELECT id FROM elements WHERE id = ?').get(elementInBBob.id), 'élément du board de bob intact');
        assert.equal((after.prepare('SELECT COUNT(*) AS n FROM mentions WHERE user_id = ?').get(bobId) as { n: number }).n, mentionsToBob, 'mentions INTACTES (annulées)');
      } finally {
        after.close();
      }

      // Et le compte concerné reste PLEINEMENT fonctionnel côté HTTP.
      assert.equal((await bob.me()).status, 200);
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suppression unitaire — mode PURGE : diffusions temps réel aux pairs tiers (REQ-13 renforcé)', () => {
  it('resource.changed deleted + comment.deleted émis en direct pendant la purge', async () => {
    const fixture = await makeFixture();
    try {
      const { server } = fixture;
      const { alice, bob, carole } = await seedAccounts(server);

      // Contributions de BOB posées AVANT l'ouverture du pair : en PURGE elles seront supprimées.
      const bCarole = (await carole.createBoard('Purge temps réel')).body.board.id as string;
      const stickyB = (await bob.createElement(bCarole, { type: 'sticky', x: 0, y: 0 })).body.element as any;
      const soloRoot = (await bob.request('POST', `/boards/${bCarole}/comments`, { body: 'racine solo de bob', x: 40, y: 5 })).body.thread as any;

      // PAIR tiers observant la room : il doit voir les DEUX formes de « supprimé en direct ».
      const carolePeer = await WsPeer.open(server.wsBaseURL, bCarole, carole.cookieHeader);

      assert.equal((await deleteAdmin(alice, 'bob', true)).status, 204);

      // REQ-13 — élément purgé diffusé : resource.changed { action: 'deleted', id }.
      const changed = await carolePeer.peer.next('resource.changed');
      assert.equal(changed.action, 'deleted');
      assert.equal(Number(changed.id), Number(stickyB.id));

      // Et la racine solo commentée purge est aussi diffusée : comment.deleted { id }.
      const removed = await carolePeer.peer.next('comment.deleted');
      assert.equal(removed.action, 'deleted');
      assert.equal(Number(removed.id), Number(soloRoot.id));

      carolePeer.peer.terminate();
    } finally {
      await fixture.server.close();
      fs.rmSync(fixture.dir, { recursive: true, force: true });
    }
  });
});

describe('Suite d\'intégrité OKR-1 (REQ-23) — les DEUX modes sur données réelles', () => {
  for (const purge of [false, true] as const) {
    it(`mode ${purge ? 'PURGE' : 'CONSERVATION'} : zéro Session / WS / tableau possédé / verrou résiduel et foreign_key_check vide`, async () => {
      const fixture = await makeFixture();
      try {
        const { server, dbPath } = fixture;
        const { alice, bob, carole } = await seedAccounts(server);

        // Données croisées : board possédé par bob + contributions et verrous sur le board de carole.
        const bCarole = (await carole.createBoard('Intégrité')).body.board.id as string;
        const bBob = (await bob.createBoard('Perso')).body.board.id as string;
        await bob.createElement(bBob, { type: 'text', x: 0, y: 0 });
        const t = (await bob.createElement(bCarole, { type: 'sticky', x: 0, y: 0 })).body.element as any;
        await bob.patchElement(t.id, { lockLevel: 'simple' });

        // Une session WS active pour bob au moment de la suppression.
        const bobId = userIdOf(reader(dbPath), 'bob');
        const peer = await WsPeer.open(server.wsBaseURL, bCarole, bob.cookieHeader);

        assert.equal((await deleteAdmin(alice, 'bob', purge)).status, 204);
        peer.peer.terminate();

        // Les assertions OKR-1 — échec d'un seul = blocage livraison.
        const versionId = `v-okr-${purge ? 'purge' : 'conserve'}`;
        const db = reader(dbPath);
        try {
          assert.equal((db.prepare('SELECT id FROM users WHERE pseudo = ?').get('bob') as unknown) ?? null, null, 'le compte a disparu de users');
          assert.equal((db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(bobId) as { n: number }).n, 0, 'zéro Session pour le compte supprimé');
          const orphans = (db.prepare(
            `SELECT e.id FROM elements e LEFT JOIN boards b ON b.id = e.board_id WHERE b.id IS NULL`,
          ).all() as unknown[]);
          assert.deepEqual(orphans, [], 'zéro élément orphelin de board');
          assert.equal((db.prepare('SELECT COUNT(*) AS n FROM elements WHERE locked_by NOT IN (SELECT id FROM users)').get() as { n: number }).n, 0, 'zéro Verrou résiduel');
          assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [], 'aucune violation FK');

          // Et une restauration Version réussit APRÈS chaque mode (REQ-23) : snapshot posé sur le board
          // survivant de carole, restauré par la propriétaire via la route existante.
          db.prepare("INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES (?, ?, datetime('now'), 'session-end', '{\"elements\":[]}')")
            .run(versionId, bCarole);
        } finally {
          db.close();
        }
        const restore = await carole.request('POST', `/boards/${versionId}/restore`);
        assert.ok(
          restore.status === 200 || restore.status === 201,
          `restauration Version réussie après le mode ${purge ? 'PURGE' : 'CONSERVATION'} (reçu ${restore.status} : ${JSON.stringify(restore.body)})`,
        );
      } finally {
        await fixture.server.close();
        fs.rmSync(fixture.dir, { recursive: true, force: true });
      }
    });
  }
});