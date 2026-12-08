import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { newClient, startTestServer, type TestServer } from './helpers';

/**
 * Cas de la matrice : BRD-1 à BRD-2 (boards).
 */
describe('Boards — BRD-1 et BRD-2', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it('BRD-1 : création d\'un board à partir du vide, puis ouverture', async () => {
    const client = newClient(server.baseURL);
    await client.register('gina', 'motdepassevalide');

    const created = await client.createBoard('Semaine 42');
    assert.equal(created.status, 201);
    assert.ok(created.body.board.id, 'identifiant interne présent');
    assert.equal(created.body.board.name, 'Semaine 42');
    assert.ok(created.body.board.createdAt, 'date de création présente');

    // Le board persisté s'ouvre et se relit (canvas strictement vide : aucun élément).
    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.status, 200);
    assert.deepEqual(fetched.body.board, created.body.board);
  });

  it('BRD-1 : nom vide refusé', async () => {
    const client = newClient(server.baseURL);
    await client.register('hugo', 'motdepassevalide');
    for (const name of ['', '   ']) {
      const res = await client.createBoard(name);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /nom du board est requis/i);
    }
  });

  it('BRD-1 : nom non unique autorisé — identifiant interne distinct', async () => {
    const client = newClient(server.baseURL);
    await client.register('ike', 'motdepassevalide');
    const first = await client.createBoard('Doublon');
    const second = await client.createBoard('Doublon');
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.notEqual(first.body.board.id, second.body.board.id);
  });

  it('BRD-2 : liste des boards avec nom et date', async () => {
    const client = newClient(server.baseURL);
    await client.register('jane', 'motdepassevalide');
    await client.createBoard('Grid équipe A');
    await client.createBoard('Atelier du point');

    const list = await client.boards();
    assert.equal(list.status, 200);
    assert.equal(list.body.boards.length, 2);
    for (const board of list.body.boards) {
      assert.ok(typeof board.id === 'string' && board.id.length > 0);
      assert.ok(typeof board.name === 'string' && board.name.length > 0);
      assert.ok(!Number.isNaN(Date.parse(board.createdAt)), 'date parseable');
    }
  });

  it('BRD-2 : board inexistant → « introuvable » proprement', async () => {
    const client = newClient(server.baseURL);
    await client.register('kate', 'motdepassevalide');
    const res = await client.getBoard('id-qui-n-existe-pas');
    assert.equal(res.status, 404);
    assert.match(res.body.error, /introuvable/i);
  });

  it('BRD-2 (PRD) : tout membre authentifié ouvre le board d\'un autre — « pas de restriction d\'accès par board »', async () => {
    const owner = newClient(server.baseURL);
    await owner.register('leo', 'motdepassevalide');
    const created = await owner.createBoard('Grid du manager');

    const other = newClient(server.baseURL);
    await other.register('mia', 'motdepassevalide');
    const res = await other.getBoard(created.body.board.id);
    assert.equal(res.status, 200); // le board d'autrui s'ouvre (UJ-A : membres sur les grids du manager)

    // En revanche, la liste reste « mes boards » : pas de contamination croisée.
    const list = await other.boards();
    assert.deepEqual(list.body.boards, []);
  });
});