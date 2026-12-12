import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import WebSocket from 'ws';
import { newClient, startTestServer, type TestServer } from './helpers';
// E03/S2 : l'affectation déterministe et la palette PARTAGÉE avec le client (même module pur importé)
// — pinser leur cohérence ici verrouille la dérive client↔serveur des DEUX côtés.
import { PRESENCE_FLUSH_MS, colorIndexFor, isCursorRowFresh } from '../realtime';
import { CURSOR_COLORS, CURSOR_TIMEOUT_MS } from '../../web/src/presence';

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

/**
 * Cas de la matrice E03/S2 côté serveur : agrégation ~100 ms UN `presence.cursors` par fenêtre avec ligne
 * expéditeur exclue et colorIndex déterministe (REQ-10a/b/c, AD-6), payload malformé ignoré sans tuer la
 * connexion, fermeture du porteur → curseur retiré sans délai (re-flush immédiat, REQ-11), annonce
 * `edit.reserved` au grant puis levée par `edit.released` à la libération/coupure (REQ-12a/b).
 */
describe('temps réel E03/S2 — curseurs de présence', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });
  after(async () => {
    await server.close();
  });

  /** Trois membres connectés sur le même board — socle de l'agrégat multi-destinataires. */
  async function roomOf(pseudos: string[]) {
    const clients = [];
    for (const [index, pseudo] of pseudos.entries()) {
      const client = newClient(server.baseURL);
      await client.register(pseudo, `password-${index + 1}`);
      clients.push(client);
    }
    const board = (await clients[0].createBoard('Grid présence')).body.board;
    const peers: WsPeer[] = [];
    for (const client of clients) {
      peers.push((await WsPeer.open(server.wsBaseURL, board.id as string, client.cookieHeader)).peer);
    }
    return { peers };
  }

  type CursorUser = Record<string, unknown>;

  /** Chaque entrée = un agrégat `presence.cursors` reçu — ses lignes users déjà extraites. */
  function cursorsOf(peer: WsPeer): CursorUser[][] {
    return peer.inbox.filter((message) => message.type === 'presence.cursors').map((message) => message.users as CursorUser[]);
  }

  it('REQ-10b — comptage STRICT d\'un agrégat par fenêtre sur un émetteur seul : le timer n\'est jamais réarmé sans nouvelle émission', async () => {
    assert.equal(PRESENCE_FLUSH_MS, 100); // borne ~100 ms du contrat AD-6, gelée ici.
    const { peers } = await roomOf(['win-alice', 'win-bob']);

    // UNE émission : exactement UN agrégat arrive chez l'autre dans la fenêtre...
    peers[0].send({ type: 'presence.cursor', x: 1, y: 2 });
    await waitFor(() => (cursorsOf(peers[1]).length >= 1 ? true : undefined), 'agrégat de fenêtre');
    // ...puis plus RIEN tant que personne n'émet — pas de timer fantôme qui rediffuse la ligne figée.
    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS * 4));
    assert.equal(cursorsOf(peers[1]).length, 1);

    for (const peer of peers) await peer.close();
  });

  it('REQ-10b/REQ-10c — chaque destinataire reçoit la ligne des deux autres avec pseudo + colorIndex déterministes', async () => {
    const { peers } = await roomOf(['cur-alice', 'cur-bob', 'cur-carole']);

    // Rafale simultanée des trois pointeurs.
    peers[0].send({ type: 'presence.cursor', x: 1, y: 2 });
    peers[1].send({ type: 'presence.cursor', x: 3, y: 4 });
    peers[2].send({ type: 'presence.cursor', x: 5, y: 6 });

    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS * 4));

    // Une entrée par PEER dans l'ordre de roomOf : ce que chaque socket doit voir des DEUX autres.
    const attendus = [
      ['cur-bob', 'cur-carole'], // alice ne se voit jamais elle-même,
      ['cur-alice', 'cur-carole'], //   idem pour bob...
      ['cur-alice', 'cur-bob'], //   ...et carole.
    ];
    for (const [index, peer] of peers.entries()) {
      const flushes = cursorsOf(peer);
      assert.ok(flushes.length >= 1, `au moins un agrégat pour le membre ${index}`);
      // Le DERNIER agrégat porte l'état complet attendu : les deux autres lignes, jamais la sienne.
      const users = flushes[flushes.length - 1];
      assert.deepEqual(users.map((row) => row.pseudo).sort(), [...attendus[index]].sort());
      for (const row of users) {
        assert.equal(typeof row.userId, 'number');
        assert.equal(row.colorIndex, colorIndexFor(Number(row.userId))); // affectation userId mod n.
        assert.ok([row.x, row.y].every((value) => typeof value === 'number' && Number.isFinite(value)));
      }
    }
    // La palette partagée est pinée à 20 teintes côté client ET serveur (drift impossible).
    assert.equal(CURSOR_COLORS.length, 20);

    for (const peer of peers) await peer.close();
  });

  it('revue n°1/n°9 — une ligne émise il y a >= CURSOR_TIMEOUT_MS quitte le flux des agrégats suivants', () => {
    assert.equal(CURSOR_TIMEOUT_MS, 5000);
    const t = 1_000_000;
    const row = { at: t };
    assert.equal(isCursorRowFresh(row, t + 4999), true); // 4999 ms : encore fraîche.
    assert.equal(isCursorRowFresh(row, t + 5000), false); // exactement la borne >= : périmée.
  });

  it('revue n°2/n°9 — le départ d\'un membre SANS curseur ne supprime pas la fenêtre armée par un autre émetteur', async () => {
    const { peers } = await roomOf(['surv-alice', 'surv-bob', 'surv-carole']);

    // Alice émet, puis Bob — qui n'a jamais bougé (pas de ligne dans le buffer) — ferme sa socket avant
    // le flush : la fenêtre d'agrégation armée par alice doit survivre et livrer SA position à carole.
    peers[0].send({ type: 'presence.cursor', x: 7, y: 8 });
    await peers[1].close();
    const users = await waitFor(
      () => {
        for (const flush of cursorsOf(peers[2])) if (flush.length === 1 && flush[0].pseudo === 'surv-alice') return flush;
        return undefined;
      },
      'agrégat livré malgré le départ sans curseur',
    );
    assert.deepEqual({ x: users[0].x, y: users[0].y }, { x: 7, y: 8 });

    await peers[0].close();
    await peers[2].close();
  });

  it('revue n°3/n°9 — deux onglets du même membre : la fermeture d\'un onglet conserve la ligne de présence', async () => {
    // Les DEUX sockets d'alice ouvrent avec le MÊME cookie — même userId côté serveur.
    const clients = [];
    for (const [index, pseudo] of ['tabs-alice', 'tabs-bob'].entries()) {
      const client = newClient(server.baseURL);
      await client.register(pseudo, `password-${index + 1}`);
      clients.push(client);
    }
    const board = (await clients[0].createBoard('Grid onglets')).body.board;
    const aliceTab1 = (await WsPeer.open(server.wsBaseURL, board.id as string, clients[0].cookieHeader)).peer;
    const aliceTab2 = (await WsPeer.open(server.wsBaseURL, board.id as string, clients[0].cookieHeader)).peer;
    const bob = (await WsPeer.open(server.wsBaseURL, board.id as string, clients[1].cookieHeader)).peer;

    aliceTab1.send({ type: 'presence.cursor', x: 4, y: 5 });
    await waitFor(() => {
      for (const flush of cursorsOf(bob)) if (flush.some((row) => row.pseudo === 'tabs-alice')) return flush;
      return undefined;
    }, 'premier agrégat avec la ligne d\'alice');

    // Le second onglet ferme ; bob émet ensuite — le flush NOUVEAU (compté avant/après, pas l'ancien
    // agrégat rejoué) voit toujours la ligne d'alice figée à (4, 5) : elle a survécu au départ d'un
    // onglet du membre encore connecté sur l'autre.
    await aliceTab2.close();
    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS)); // traitement du close côté serveur.
    const avant = cursorsOf(bob).length;
    bob.send({ type: 'presence.cursor', x: 90, y: 91 });
    const apres = await waitFor(() => {
      const flushes = cursorsOf(bob);
      if (flushes.length <= avant) return undefined; // on n'accepte que le flush déclenché par bob.
      const dernier = flushes[flushes.length - 1];
      return dernier.some((row) => row.pseudo === 'tabs-alice') ? dernier : undefined;
    }, 'agrégat déclenché par bob avec la ligne d\'alice intacte');
    const ligneAlice = apres.find((row) => row.pseudo === 'tabs-alice')!;
    assert.deepEqual({ x: ligneAlice.x, y: ligneAlice.y }, { x: 4, y: 5 });

    await aliceTab1.close();
    await bob.close();
  });

  it('payload malformé : ligne ignorée sans tuer la connexion — la valide suivante passe', async () => {
    const { peers } = await roomOf(['curd-alice', 'curd-bob']);

    // Trois formats cassés d'affilée, puis une position valide.
    peers[0].send({ type: 'presence.cursor' }); // x/y absents.
    peers[0].send({ type: 'presence.cursor', x: 'abc', y: 5 }); // non numérique.
    peers[0].send({ type: 'presence.cursor', x: null, y: null });
    await new Promise((resolve) => setTimeout(resolve, PRESENCE_FLUSH_MS * 3));
    assert.equal(cursorsOf(peers[1]).length, 0); // rien de malformé ne part dans la room.

    peers[0].send({ type: 'presence.cursor', x: 11, y: 22 }); // la connexion a survécu : la valide passe.
    await waitFor(() => (cursorsOf(peers[1]).length >= 1 ? true : undefined), 'agrégat après lignes malformées');
    const users = cursorsOf(peers[1]).at(-1) as CursorUser[];
    assert.equal(users.length, 1); // aucune ligne fantôme des payloads cassés.
    const row = users[0];
    assert.equal(row.pseudo, 'curd-alice');
    assert.deepEqual({ x: row.x, y: row.y }, { x: 11, y: 22 }); // seule la position valide est retenue.
    assert.equal(typeof row.userId, 'number');
    assert.equal(row.colorIndex, colorIndexFor(Number(row.userId)));

    for (const peer of peers) await peer.close();
  });

  it('REQ-11 — la fermeture du porteur retire son curseur immédiatement chez les autres (re-flush)', async () => {
    const { peers } = await roomOf(['dropcur-alice', 'dropcur-bob']);

    peers[0].send({ type: 'presence.cursor', x: 8, y: 9 });
    const premier = await waitFor(() => cursorsOf(peers[1])[0], 'premier agrégat');
    assert.equal(premier.length, 1);

    peers[0].terminate(); // coupure réseau brutale — pas de goodbye.
    // Le re-flush du départ porte une ligne vide : retrait immédiat, sans attendre l'expiration client 5 s.
    const deuxiemes = await waitFor(() => (cursorsOf(peers[1]).length >= 2 ? cursorsOf(peers[1]) : undefined), 're-flush de départ');
    assert.deepEqual(deuxiemes.at(-1), []);

    await peers[1].close();
  });

  it('REQ-12a/REQ-12b — l\'anneau nommé : edit.reserved vu par les autres au grant, levé par edit.released à la libération et à la coupure', async () => {
    const { peers } = await roomOf(['ring-alice', 'ring-bob', 'ring-carole']);

    // A réserve un élément : les AUTRES clients voient l'annonce de l'anneau, pas le détenteur.
    peers[0].send({ type: 'edit.reserve', elementIds: ['e-ring'] });
    assert.equal((await peers[0].next('edit.granted')).elementId, 'e-ring');
    for (const other of [peers[1], peers[2]]) {
      const announced = await other.next('edit.reserved');
      assert.equal(announced.elementId, 'e-ring');
      assert.equal(announced.pseudo, 'ring-alice'); // l'anneau porte le nom du détenteur (REQ-12a).
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.ok(!peers[0].inbox.some((message) => message.type === 'edit.reserved')); // expéditeur exclu.

    // Libération explicite : l\'anneau se lève chez les autres — pas chez le détenteur.
    peers[0].send({ type: 'edit.release', elementIds: ['e-ring'] });
    for (const other of [peers[1], peers[2]]) {
      const released = await other.next('edit.released');
      assert.equal(released.elementId, 'e-ring');
      assert.equal(released.byPseudo, 'ring-alice'); // motif existant S1 — levée idempotente côté client.
    }

    // Coupure INV-1c pendant une réservation : même levée nommée pour les autres clients.
    peers[0].send({ type: 'edit.reserve', elementIds: ['e-ring'] });
    await peers[0].next('edit.granted');
    peers[0].terminate();
    const dropped = await peers[1].next('edit.released');
    assert.equal(dropped.byPseudo, 'ring-alice');

    await peers[2].close();
  });
});

/**
 * Story « voir qui est connecté dans la barre » — matrice E03-REQ-01/02/03 + INV-4 côté serveur :
 * snapshot `presence.roster` à l'arrivée (membres présents, soi inclus, SANS filtrage par rôle), mis à
 * jour au départ de la dernière socket d'un membre, UN PAR MEMBRE UNIQUEMENT même avec deux onglets.
 * Le motif est ADDITIF au contrat typé existant — aucun autre format n'est redéfini (les assertions
 * sur les curseurs et réservations des describe ci-dessus prouvent le non-régression).
 */
describe('temps réel story « roster » — presence.roster', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });
  after(async () => {
    await server.close();
  });

  /** Board + membres enregistrés ; les sockets s'ouvrent dans le test pour contrôler les onglets. */
  async function boardWith(pseudos: string[]): Promise<{ clients: Array<Awaited<ReturnType<typeof newClient>>>; boardId: string }> {
    const clients = [];
    for (const [index, pseudo] of pseudos.entries()) {
      const client = newClient(server.baseURL);
      await client.register(pseudo, `password-${String(index + 1)}`);
      clients.push(client);
    }
    const board = (await clients[0].createBoard('Grid roster')).body.board;
    return { clients, boardId: board.id as string };
  }

  /** Tous les snapshots `presence.roster` reçus par un pair — lignes users déjà extraites. */
  function rostersOf(peer: WsPeer): Array<Array<Record<string, unknown>>> {
    return peer.inbox.filter((message) => message.type === 'presence.roster').map((message) => (message.users ?? []) as Array<Record<string, unknown>>);
  }

  const settle = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

  it('E03-REQ-01/INV-4 — à l\'arrivée chaque client reçoit un snapshot COMPLET : présents, soi inclus, sans filtrage de rôle', async () => {
    // Trois membres DISTINCTS (le créateur du board et deux autres ici) : le roster ne connaît aucun
    // rôle — INV-4 exige qu'ils se voient tous, ce test pince l'absence de discrimination côté serveur.
    const { clients, boardId } = await boardWith(['rost-alice', 'rost-bob', 'rost-carole']);
    const peers: WsPeer[] = [];
    for (const client of clients) {
      peers.push((await WsPeer.open(server.wsBaseURL, boardId, client.cookieHeader)).peer);
    }
    await settle(200); // les diffusions d'arrivée sont parties — la room est stable.

    const attends = ['rost-alice', 'rost-bob', 'rost-carole'];
    for (const peer of peers) {
      const snapshots = rostersOf(peer);
      assert.ok(snapshots.length >= 1, `au moins un snapshot reçu — pas de roster muet à l'arrivée`);
      const roster = snapshots.at(-1)!;
      // Présents TOUS listés chez CHACUN (soi inclus) : aucun filtre par rôle ni exclusion d'expéditeur.
      assert.deepEqual(roster.map((row) => row.pseudo).sort(), [...attends].sort());
      const userIds = roster.map((row) => Number(row.userId));
      assert.equal(new Set(userIds).size, userIds.length); // une ligne par membre — pas de doublon.
      for (const row of roster) {
        assert.equal(typeof row.pseudo, 'string');
        assert.equal(Number(row.colorIndex), colorIndexFor(Number(row.userId))); // teinte = source unique colorIndexFor.
      }
    }

    // « Identique chez les deux clients pour un même membre » (E03-REQ-01) : la ligne d'un membre donné
    // est strictement égale dans le snapshot de n'importe lequel des autres clients.
    const aliceChezBob = rostersOf(peers[1]).at(-1)!.find((row) => row.pseudo === 'rost-alice');
    const aliceChezCarole = rostersOf(peers[2]).at(-1)!.find((row) => row.pseudo === 'rost-alice');
    assert.ok(aliceChezBob && aliceChezCarole);
    assert.deepEqual(aliceChezBob, aliceChezCarole);

    for (const peer of peers) await peer.close();
  });

  it('E03-REQ-02 — une arrivée en direct rediffuse un snapshot mis à jour ; deux onglets = UNE seule ligne', async () => {
    const { clients, boardId } = await boardWith(['arr-alice', 'arr-bob']);
    // Les DEUX sockets d'alice ouvrent avec le MÊME cookie — même userId côté serveur.
    const aliceTab1 = (await WsPeer.open(server.wsBaseURL, boardId, clients[0].cookieHeader)).peer;
    await settle(50); // son snapshot initial [arr-alice] est arrivé.
    assert.equal(rostersOf(aliceTab1).length, 1);

    const aliceTab2 = (await WsPeer.open(server.wsBaseURL, boardId, clients[0].cookieHeader)).peer;
    await settle(50);
    // Pas de spam à chaque onglet : la room n'a pas gagné de membre DISTINCT — personne d'autre qu'
    // l'arrivant ne reçoit quoi que ce soit (le snapshot initial de SA propre socket, lui, est dû).
    assert.equal(rostersOf(aliceTab1).length, 1);

    const bob = (await WsPeer.open(server.wsBaseURL, boardId, clients[1].cookieHeader)).peer;
    await settle(100); // arrivée en direct : broadcast d'un snapshot complet à tous.
    for (const peer of [aliceTab1, aliceTab2]) {
      const roster = rostersOf(peer).at(-1)!;
      assert.deepEqual(roster.map((row) => row.pseudo).sort(), ['arr-alice', 'arr-bob']);
      // Dédoublonnage par membre : deux onglets d'alice → une SEULE ligne alice dans le snapshot.
      assert.equal(roster.filter((row) => row.pseudo === 'arr-alice').length, 1);
    }

    await aliceTab1.close();
    await aliceTab2.close();
    await bob.close();
  });

  it('E03-REQ-03 — le départ de la DERNIÈRE socket met à jour les snapshots ; un onglet intermédiaire ne change rien', async () => {
    const { clients, boardId } = await boardWith(['part-alice', 'part-bob']);
    // Les DEUX sockets d'alice ouvrent avec le MÊME cookie — même userId côté serveur.
    const aliceTab1 = (await WsPeer.open(server.wsBaseURL, boardId, clients[0].cookieHeader)).peer;
    const aliceTab2 = (await WsPeer.open(server.wsBaseURL, boardId, clients[0].cookieHeader)).peer;
    const bob = (await WsPeer.open(server.wsBaseURL, boardId, clients[1].cookieHeader)).peer;
    await settle(150);

    // Fermeture d'un onglet INTERMÉDIAIRE : le membre reste présent via l'autre — aucun changement de roster.
    const avantPartiel = { alice: rostersOf(aliceTab1).length, bob: rostersOf(bob).length };
    await aliceTab2.close();
    await settle(150);
    assert.equal(rostersOf(aliceTab1).length, avantPartiel.alice);
    assert.equal(rostersOf(bob).length, avantPartiel.bob);

    // Départ net brutale de la dernière socket du membre : snapshot mis à jour chez les suivants, sans rechargement.
    aliceTab1.terminate();
    const miseAJour = await waitFor(() => {
      const snapshots = rostersOf(bob);
      return snapshots.length > avantPartiel.bob ? snapshots.at(-1) : undefined;
    }, 'snapshot après le départ du dernier onglet');
    assert.deepEqual(miseAJour!.map((row) => row.pseudo), ['part-bob']); // la pastille d'alice a disparu.

    await bob.close();
  });
});