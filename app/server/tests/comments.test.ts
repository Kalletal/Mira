import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import WebSocket from 'ws';
import { newClient, startTestServer, type TestServer } from './helpers';
// Seam AD-5 : le stub d'échec de REQ-19b passe par la même option que l'app injecte en test.
import { createNotifier, MENTION_SEND_REJECTED } from '../notifier';

/**
 * Cas de la matrice E03/S3 : épingle libre bornée 2000 (REQ-13a/b), fil plat d'un niveau avec
 * position héritée et refus d'imbrication (REQ-14a/b, AD-4), mentions ignore-casse et inconnues
 * listées dans ignoredMentions (REQ-15/16), notification in-app + cloche lisible/marquable
 * (REQ-17a/b, AD-5), resync live comment.created/deleted expéditeur exclu (REQ-18a/b, AD-3),
 * droits de suppression « comme Miro » (auteur ou propriétaire du board) et seam notifier
 * désactivé/échec nommé non bloquant (REQ-19a/b).
 */

const POLL_MS = 10;
const TIMEOUT_MS = 3000;

async function waitFor<T>(fn: () => T | undefined | false, what: string): Promise<T> {
  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const value = fn();
    if (value) return value as T;
    if (Date.now() > deadline) throw new Error(`Timeout en attendant : ${what}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/** Client WS minimal du même modèle que realtime.test.ts — inbox JSON + attente de motif. */
class WsPeer {
  readonly socket: WebSocket;
  readonly inbox: Array<Record<string, unknown>> = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data) => {
      try { this.inbox.push(JSON.parse(String(data)) as Record<string, unknown>); } catch { /* ignoré */ }
    });
  }

  static async open(wsBaseURL: string, boardId: string, cookie?: string | null): Promise<WsPeer> {
    const socket = new WebSocket(`${wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, cookie ? { headers: { Cookie: cookie } } : undefined);
    const peer = new WsPeer(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve());
      socket.once('error', (err) => reject(err));
    });
    return peer;
  }

  async next(type: string): Promise<Record<string, unknown>> {
    return waitFor(() => {
      const index = this.inbox.findIndex((message) => message.type === type);
      return index >= 0 ? this.inbox.splice(index, 1)[0] : undefined;
    }, `motif ${type}`);
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.socket.once('close', () => resolve());
      this.socket.close();
    });
  }
}

/** Comptes partagés du describe — un seul enregistrement par pseudo sur la même base ; chaque
 *  cas repart d'un board NEUF pour rester indépendant des écritures des autres. */
let members: { alice: ReturnType<typeof newClient>; marc: ReturnType<typeof newClient> } | null = null;

async function ensureMembers(server: TestServer): Promise<{ alice: ReturnType<typeof newClient>; marc: ReturnType<typeof newClient> }> {
  if (!members) {
    const alice = newClient(server.baseURL);
    const marc = newClient(server.baseURL);
    await alice.register('alice', 'password123');
    await marc.register('marc', 'password123');
    members = { alice, marc };
  }
  return members;
}

/** alice auteure + marc mentionné + un board neuf pour le cas courant. */
async function setup(server: TestServer): Promise<{ alice: ReturnType<typeof newClient>; marc: ReturnType<typeof newClient>; boardId: string }> {
  const { alice, marc } = await ensureMembers(server);
  const created = await alice.createBoard('Grid S3');
  return { alice, marc, boardId: created.body.board.id };
}

describe('E03/S3 — épingles commentaires et notifications in-app', () => {
  let server: TestServer;

  before(async () => { server = await startTestServer(); });
  after(() => server.close());

  it('REQ-13a — racine stockée à la position monde, relue par GET (visible au rechargement)', async () => {
    const { alice, boardId } = await setup(server);
    const created = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'du texte bravo', x: 120.5, y: -40 });
    assert.equal(created.status, 201);
    assert.equal(created.body.thread.x, 120.5);
    assert.equal(created.body.thread.y, -40);

    const list = await alice.request('GET', `/boards/${boardId}/comments`);
    assert.equal(list.status, 200);
    assert.equal(list.body.threads.length, 1);
    assert.equal(list.body.threads[0].authorPseudo, 'alice');
  });

  it('REQ-13b — corps > 2000, vide ou manquant : refus nommé, aucune ligne stockée', async () => {
    const { alice, boardId } = await setup(server);
    const tropLong = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'x'.repeat(2001), x: 0, y: 0 });
    assert.equal(tropLong.status, 400);
    assert.match(tropLong.body.error, /au plus 2000 caractères/);

    const vide = await alice.request('POST', `/boards/${boardId}/comments`, { body: '   ', x: 0, y: 0 });
    assert.equal(vide.status, 400);

    const sansPosition = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'ok' });
    assert.equal(sansPosition.status, 400);

    // Board mort d'abord (revue quick finding 3) : « Board introuvable. » prime sur le refus de format.
    const boardMort = await alice.request('POST', '/boards/board-inexistant/comments', { body: 'ok' });
    assert.equal(boardMort.status, 404);
    assert.match(String(boardMort.body.error), /Board introuvable/);

    const list = await alice.request('GET', `/boards/${boardId}/comments`);
    assert.deepEqual(list.body.threads, []); // aucune ligne stockée — refus avant écriture.
  });

  it('REQ-14a/b — réponse à la position héritée de sa racine ; imbrication profonde refusée (AD-4)', async () => {
    const { alice, boardId } = await setup(server);
    const root = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'racine', x: 50, y: 60 });
    assert.equal(root.status, 201);
    const rootId: string = root.body.thread.id;

    const reply = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'ma réponse', parentId: rootId });
    assert.equal(reply.status, 201);
    // Le fil complet revient « racine et fils » ; la réponse porte la position HÉRITÉE de sa racine.
    assert.equal(reply.body.thread.id, rootId);
    assert.equal(reply.body.thread.replies.length, 1);
    assert.equal(reply.body.thread.replies[0].x, 50); // REQ-14a — héritage de la position monde.
    assert.equal(reply.body.thread.replies[0].y, 60);

    const deep = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'imbrication', parentId: reply.body.thread.replies[0].id });
    assert.equal(deep.status, 400); // fil plat d'un niveau uniquement.
    assert.match(deep.body.error, /racine/);

    const list = await alice.request('GET', `/boards/${boardId}/comments`);
    assert.equal(list.body.threads.length, 1);
    assert.equal(list.body.threads[0].replies.length, 1); // l'imbrication refusée n'a rien stocké.
  });

  it('REQ-15/16 — @MARc résolu ignore-casse ; ponctuation finale hors du pseudo ; inconnus dédoublonnés sans casse', async () => {
    const { alice, marc, boardId } = await setup(server);
    // Ponctuations finales (revue quick finding 2) + variantes de casse d'un même inconnu.
    const created = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'salut @MARc!, bravo @marc. et @inconnu — @Inconnu ?', x: 0, y: 0 });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body.ignoredMentions, ['@inconnu']); // une seule entrée, insensible à la casse.

    // La mention connue se matérialise par la ligne notification de Marc (REQ-17a).
    const inbox = await marc.request('GET', '/notifications?unread=1');
    assert.equal(inbox.status, 200);
    assert.equal(inbox.body.notifications.length, 1);
    assert.equal(inbox.body.notifications[0].actorPseudo, 'alice');
  });

  it("REQ-17b — cloche : compteur non-lu puis marquage lu effectif", async () => {
    const { alice, marc, boardId } = await setup(server);
    // Remise à lu d'abord : les comptes EXACTS sont pinés par cas — la boîte partagée du describe
    // porte sinon les mentions légitimes des tests précédents.
    await marc.request('POST', '/notifications/read');
    await alice.request('POST', `/boards/${boardId}/comments`, { body: 'ping @marc', x: 1, y: 2 });

    let inbox = await marc.request('GET', '/notifications?unread=1');
    assert.equal(inbox.body.notifications.length, 1); // badge de la cloche à 1 non-lu.

    const read = await marc.request('POST', '/notifications/read');
    assert.equal(read.status, 200);
    assert.equal(read.body.updated, 1);

    inbox = await marc.request('GET', '/notifications?unread=1');
    assert.deepEqual(inbox.body.notifications, []); // retombe à lu.
  });

  it("REQ-17a (Miro) — l'auteur mentionné lui-même n'est pas notifié de son propre geste", async () => {
    const { alice, boardId } = await setup(server);
    await alice.request('POST', `/boards/${boardId}/comments`, { body: 'note pour moi @alice', x: 0, y: 0 });
    const inbox = await alice.request('GET', '/notifications?unread=1');
    assert.deepEqual(inbox.body.notifications, []);
  });

  it('REQ-18a/b — création et suppression diffusées en live, expéditeur exclu (AD-3)', async () => {
    const { alice, marc, boardId } = await setup(server);
    // DEUX peers en room : B receveur (marc) et A lui-même (alice) pour pinner l'exclusion serveur.
    const peerB = await WsPeer.open(server.wsBaseURL, boardId, marc.cookieHeader);
    const peerA = await WsPeer.open(server.wsBaseURL, boardId, alice.cookieHeader);

    try {
      const created = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'live sans mention pour ce cas', x: 7, y: 8 });
      const motif = (await peerB.next('comment.created')) as unknown as { thread: { id: string } };
      assert.equal(motif.thread.id, created.body.thread.id); // le fil complet arrive chez B.

      const removed = await alice.request('DELETE', `/comments/${created.body.thread.id}`);
      assert.equal(removed.status, 200);
      const gone = (await peerB.next('comment.deleted')) as unknown as { id: string };
      assert.equal(gone.id, created.body.thread.id); // l'id retiré arrive chez B.

      // Expéditeur exclu par IDENTITÉ membre : ni création ni suppression ne reviennent à A en room.
      await new Promise((resolve) => setTimeout(resolve, 150));
      const echoes = peerA.inbox.filter((message) => message.type === 'comment.created' || message.type === 'comment.deleted');
      assert.deepEqual(echoes, []);
    } finally {
      await peerB.close();
      await peerA.close();
    }

    const list = await alice.request('GET', `/boards/${boardId}/comments`);
    assert.deepEqual(list.body.threads, []); // la vérité serveur suit le broadcast.
  });

  it("REQ-18b droits — tiers refusé avec un nom ; auteur et propriétaire du board peuvent supprimer (« comme Miro »)", async () => {
    const owner = newClient(server.baseURL);
    await owner.register('owner', 'password123');
    const ownedBoard = (await owner.createBoard('Board propriété')).body.board.id;

    const { alice, marc, boardId } = await setup(server);
    const root = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'à protéger', x: 0, y: 0 });
    const commentId: string = root.body.thread.id;

    // Tiers ordinaire : refus nommé, rien ne bouge.
    const byThirdParty = await marc.request('DELETE', `/comments/${commentId}`);
    assert.equal(byThirdParty.status, 403);
    assert.match(String(byThirdParty.body.error), /Seul l.auteur peut supprimer ce commentaire/);

    // Propriétaire du board : il supprime le commentaire d'un AUTRE sur SON board.
    const foreignRoot = (await alice.request('POST', `/boards/${ownedBoard}/comments`, { body: 'cross', x: 0, y: 0 })).body.thread;
    assert.equal((await owner.request('DELETE', `/comments/${foreignRoot.id}`)).status, 200);

    // Auteur : suppression OK — et la cascade emporte sa réponse (fil plat d'un niveau).
    const reply = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'fils', parentId: commentId });
    assert.equal(reply.status, 201);
    assert.equal((await alice.request('DELETE', `/comments/${commentId}`)).status, 200);

    const list = await alice.request('GET', `/boards/${boardId}/comments`);
    assert.deepEqual(list.body.threads, []); // racine ET réponse parties ensemble (cascade SQL).
  });

  it('REQ-19a — seam par défaut désactivé : dispatch sans échec ni journal', () => {
    const logs: string[] = [];
    const notifier = createNotifier({ log: (message) => logs.push(message) });
    // Aucun sender configuré : no-op pur — rien à tenter, rien à journaliser.
    assert.doesNotThrow(() => notifier.dispatchMention({ boardId: 'b', commentId: 'c', toPseudo: 'marc', authorPseudo: 'alice', bodyExcerpt: '' }));
    assert.deepEqual(logs, []);
  });

  it('REQ-19b — sender externe en échec : refus nommé journalisé, POST toujours 201 (non bloquant)', async () => {
    const logs: string[] = [];
    const rejectingServer = await startTestServer(60_000, {
      externalMentionSender: { sendMention: () => Promise.reject(new Error('Graph hors service')) },
      notifierLog: (message) => logs.push(message),
    });
    try {
      const alice = newClient(rejectingServer.baseURL);
      const marc = newClient(rejectingServer.baseURL);
      await alice.register('alice', 'alice19b');
      // Le mentionné doit EXISTER sur ce serveur isolé pour qu'un dispatch parte vraiment.
      await marc.register('marc19b', 'password123');
      const boardId = (await alice.createBoard('Grid 19b')).body.board.id;

      const created = await alice.request('POST', `/boards/${boardId}/comments`, { body: 'ping @marc19b', x: 0, y: 0 });
      assert.equal(created.status, 201); // la requête déclenchante n'est jamais bloquée par l'envoi externe.

      await waitFor(() => logs.includes(MENTION_SEND_REJECTED), `journal ${MENTION_SEND_REJECTED}`);
    } finally {
      await rejectingServer.close();
    }
  });

  it('INV-2 inchangé — la suppression protégée des ÉLÉMENTS reste refusée (rejeu direct)', async () => {
    const { alice, marc } = await ensureMembers(server);
    const boardId = (await alice.createBoard('Verrous')).body.board.id;

    // Verrou posé comme en E02 : PATCH après création (le lockLevel vit à la racine du body).
    const created = await alice.request('POST', `/boards/${boardId}/elements`, {
      type: 'text', x: 0, y: 0, payload: { content: 'protégé' },
    });
    assert.equal(created.status, 201);
    const element = await alice.patchElement(created.body.element.id, { lockLevel: 'protected' });
    assert.equal(element.status, 200);

    const byOther = await marc.request('DELETE', `/elements/${element.body.element.id}`);
    assert.equal(byOther.status, 403); // refus nommé avec pseudo du poseur — gelé depuis E02.
    assert.match(String(byOther.body.error), /alice/);
  });
});
