import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import WebSocket from 'ws';
import { newClient, startTestServer, type TestServer } from './helpers';

/**
 * Cas de la matrice E03/S1 : connexion room board (REQ-01), fermeture 4401 nommée (REQ-02),
 * réservation par lot et refus nommé du détenteur (REQ-03/REQ-04, INV-1a/INV-1b), libération à la
 * coupure (REQ-06, INV-1c), relais drag avec pseudo porteur (REQ-07b) et broadcast `resource.changed`
 * après mutation REST réussie — expéditeur exclu (REQ-09a). Le client WS est celui de la dépendance
 * `ws`, exactement celui branché en production ; l'authentification passe par le cookie de session.
 */

const POLL_MS = 10;
const TIMEOUT_MS = 3000;

/** Attente active d'un prédicat — les messages WS arrivent hors contrôle du test. */
async function waitFor<T>(fn: () => T | undefined | false, what: string): Promise<T> {
  const deadline = Date.now() + TIMEOUT_MS;
  for (;;) {
    const value = fn();
    if (value) return value as T;
    if (Date.now() > deadline) throw new Error(`Timeout en attendant : ${what}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

/** Client WS de test : inbox JSON + attente d'un motif donné. */
class WsPeer {
  readonly socket: WebSocket;
  readonly inbox: Array<Record<string, unknown>> = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data) => {
      try { this.inbox.push(JSON.parse(String(data)) as Record<string, unknown>); } catch { /* ignoré */ }
    });
  }

  static async open(wsBaseURL: string, boardId: string, cookie?: string | null): Promise<{ peer: WsPeer; opened: Promise<void>; closed: Promise<[number, Buffer]> }> {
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
    return { peer, opened, closed };
  }

  /** Prochain motif du type demandé — le consomme : plusieurs attentes successives du même
   *  motif (ex. trois resource.changed d'affilée) voient chacune leur message, dans l'ordre. */
  async next(type: string): Promise<Record<string, unknown>> {
    return waitFor(() => {
      const index = this.inbox.findIndex((message) => message.type === type);
      return index >= 0 ? this.inbox.splice(index, 1)[0] : undefined;
    }, `motif ${type}`);
  }

  send(payload: Record<string, unknown>): void {
    this.socket.send(JSON.stringify(payload));
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.socket.once('close', () => resolve());
      this.socket.close(); // poignée de main Close initiée ici — sans elle, plus personne ne ferme.
    });
  }

  terminate(): void {
    this.socket.terminate(); // coupure brutale — INV-1c mesurée sur fermeture socket, pas sur goodbye.
  }
}

describe('temps réel E03/S1 — room board', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });
  after(async () => {
    await server.close();
  });

  /** Deux membres connectés sur le même board avec un élément partagé — socle des cas ci-dessous. */
  async function roomWithElement(pseudos: [string, string]) {
    const clientA = newClient(server.baseURL);
    const clientB = newClient(server.baseURL);
    await clientA.register(pseudos[0], 'password-1');
    await clientB.register(pseudos[1], 'password-2');
    const board = (await clientA.createBoard('Grid test')).body.board;
    const element = (await clientA.createElement(board.id, { type: 'text', x: 0, y: 0 })).body.element;
    return { clientA, clientB, boardId: board.id as string, elementId: element.id as string };
  }

  it('REQ-01 — la socket d\'un membre authentifié se connecte à sa room', async () => {
    const { clientA, boardId, elementId } = await roomWithElement(['room-a', 'room-b']);
    const { peer, closed } = await WsPeer.open(server.wsBaseURL, boardId, clientA.cookieHeader);
    // La connexion est établie ; preuve functional que la room porte : aller-retour de réservation.
    peer.send({ type: 'edit.reserve', elementIds: [elementId] });
    const granted = await peer.next('edit.granted');
    assert.equal(granted.elementId, elementId);
    await peer.close();
    await closed;
  });

  it('REQ-02 — upgrade sans session ni cookie : fermeture nommée 4401 « Non authentifié. »', async () => {
    const { boardId } = await roomWithElement(['unauth-a', 'unauth-b']);
    for (const cookie of [undefined, 'sid=token-inexistant']) {
      const socket = new WebSocket(`${server.wsBaseURL}/boards/${boardId}/ws`, cookie ? { headers: { Cookie: cookie } } : undefined);
      const code = await new Promise<[number, Buffer]>((resolve) => {
        socket.once('open', () => { /* l'upgrade passe au niveau transport */ });
        socket.once('close', (c: number, reason: Buffer) => resolve([c, reason]));
        socket.once('error', () => resolve([-1, Buffer.from('')])); // ne doit pas arriver : la fermeture est nommée.
      });
      assert.equal(code[0], 4401, `code de fermeture attendu 4401 (cookie=${String(cookie)})`);
      assert.equal(Buffer.from(code[1]).toString(), 'Non authentifié.');
    }
  });

  it('REQ-03/REQ-04 — accord pour le premier éditeur ; refus nommant le détenteur pour le second', async () => {
    const { clientA, clientB, boardId, elementId } = await roomWithElement(['holder-alice', 'other-bob']);
    const peerA = (await WsPeer.open(server.wsBaseURL, boardId, clientA.cookieHeader)).peer;
    const peerB = (await WsPeer.open(server.wsBaseURL, boardId, clientB.cookieHeader)).peer;

    peerA.send({ type: 'edit.reserve', elementIds: [elementId] });
    assert.equal((await peerA.next('edit.granted')).elementId, elementId); // INV-1a : réservé à A.

    peerB.send({ type: 'edit.reserve', elementIds: [elementId] });
    const denied = await peerB.next('edit.denied');
    assert.equal(denied.elementId, elementId);
    assert.equal(denied.holder, 'holder-alice'); // INV-1b : refus nommé du détenteur par pseudo.

    peerA.close();
    peerB.close();
  });

  it('REQ-06/INV-1c — la coupure d\'A libère ses réservations ; B peut réserver ensuite', async () => {
    const { clientA, clientB, boardId, elementId } = await roomWithElement(['drop-alice', 'drop-bob']);
    const peerA = (await WsPeer.open(server.wsBaseURL, boardId, clientA.cookieHeader)).peer;
    const peerB = (await WsPeer.open(server.wsBaseURL, boardId, clientB.cookieHeader)).peer;

    peerA.send({ type: 'edit.reserve', elementIds: [elementId] });
    await peerA.next('edit.granted');

    peerA.terminate(); // coupure réseau brutale — pas de goodbye.
    const released = await peerB.next('edit.released'); // levée annoncée aux autres clients.
    assert.equal(released.elementId, elementId);
    assert.equal(released.byPseudo, 'drop-alice');

    peerB.send({ type: 'edit.reserve', elementIds: [elementId] });
    assert.equal((await peerB.next('edit.granted')).elementId, elementId); // l'élément est de nouveau libre.
    await peerB.close();
  });

  it('REQ-07b — les frames de drag sont relayées avec le pseudo du porteur, expéditeur exclu', async () => {
    const { clientA, clientB, boardId } = await roomWithElement(['drag-alice', 'drag-bob']);
    const peerA = (await WsPeer.open(server.wsBaseURL, boardId, clientA.cookieHeader)).peer;
    const peerB = (await WsPeer.open(server.wsBaseURL, boardId, clientB.cookieHeader)).peer;

    const moves = [{ id: 'e1', x: 10, y: 20 }];
    peerA.send({ type: 'drag.move', moves });
    const frame = await peerB.next('drag.frame');
    assert.deepEqual(frame.moves, moves);
    assert.equal(frame.pseudo, 'drag-alice');

    peerA.send({ type: 'drag.end', moves });
    const end = await waitFor(() => peerB.inbox.find((message) => message.type === 'drag.end.remote'), 'drag.end.remote');
    assert.equal(end.pseudo, 'drag-alice');

    // Exclusion de l'expéditeur : ni frame ni fin ne lui reviennent.
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(!peerA.inbox.some((message) => message.type === 'drag.frame' || message.type === 'drag.end.remote'));

    peerA.close();
    peerB.close();
  });

  it('REQ-09a — chaque mutation REST réussie diffuse son DTO aux autres participants, expéditeur exclu', async () => {
    const { clientA, clientB, boardId, elementId } = await roomWithElement(['rest-alice', 'rest-bob']);
    const peerA = (await WsPeer.open(server.wsBaseURL, boardId, clientA.cookieHeader)).peer;
    const peerB = (await WsPeer.open(server.wsBaseURL, boardId, clientB.cookieHeader)).peer;

    // PATCH réussi → action updated avec le DTO final (nouvelles coordonnées monde).
    await clientA.patchElement(elementId, { x: 64, y: 32 });
    const updated = await peerB.next('resource.changed');
    assert.equal(updated.action, 'updated');
    assert.deepEqual({ x: (updated.element as Record<string, unknown>).x, y: (updated.element as Record<string, unknown>).y }, { x: 64, y: 32 });

    // POST réussi → action created.
    const created = (await clientA.createElement(boardId, { type: 'shape', x: 5, y: 5, payload: { shape: 'ellipse' } })).body.element;
    const createdChange = await peerB.next('resource.changed');
    assert.equal(createdChange.action, 'created');
    assert.equal((createdChange.element as Record<string, unknown>).id, created.id);

    // DELETE réussi → action deleted avec l'id.
    await clientA.deleteElement(elementId);
    const deleted = await peerB.next('resource.changed');
    assert.equal(deleted.action, 'deleted');
    assert.equal(deleted.id, elementId);

    // Expéditeur exclu : aucune mutation ne revient au membre mutateur lui-même.
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(!peerA.inbox.some((message) => message.type === 'resource.changed'));

    peerA.close();
    peerB.close();
  });
});