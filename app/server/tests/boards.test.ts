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

/**
 * Cas de la matrice S3 (story pilule titre) : PATCH /api/boards/:id — REQ-06/REQ-07 côté serveur.
 */
describe('Boards — renommage inline (S3, PATCH)', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it('renommage persisté : le nouveau nom se relit par GET (trim appliqué)', async () => {
    const client = newClient(server.baseURL);
    await client.register('noe', 'motdepassevalide');
    const created = await client.createBoard('Grid v1');

    const renamed = await client.renameBoard(created.body.board.id, '  Grid v2  ');
    assert.equal(renamed.status, 200);
    // Le DTO renvoyé doit être COMPLET : CanvasBoard fait setBoard(renamed) — un id ou createdAt
    // manquant casserait le renommage suivant (PATCH /api/boards/undefined).
    assert.deepEqual(renamed.body.board, {
      id: created.body.board.id,
      name: 'Grid v2',
      createdAt: created.body.board.createdAt,
    });

    // Persistance réelle : une relecture GET (ce que fait un F5) renvoie exactement le même board.
    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.status, 200);
    assert.deepEqual(fetched.body.board, renamed.body.board);
  });

  it('nom vide après trim refusé — message nommé identique à la création (BRD-1)', async () => {
    const client = newClient(server.baseURL);
    await client.register('omar', 'motdepassevalide');
    const created = await client.createBoard('Grid protégée');

    for (const name of ['', '   ', '\t']) {
      const res = await client.renameBoard(created.body.board.id, name);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /nom du board est requis/i);
    }

    // Le refus n'a rien muté : l'original se relit.
    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.body.board.name, 'Grid protégée');
  });

  it('nom trop long refusé sans mutation ; borne exacte de 200 caractères (après trim) acceptée', async () => {
    const client = newClient(server.baseURL);
    await client.register('petra', 'motdepassevalide');
    const created = await client.createBoard('Courte');

    const tooLong = await client.renameBoard(created.body.board.id, 'a'.repeat(201));
    assert.equal(tooLong.status, 400);
    assert.match(tooLong.body.error, /ne doit pas dépasser 200 caractères/i);

    // Le refus n'a rien muté.
    const unchanged = await client.getBoard(created.body.board.id);
    assert.equal(unchanged.body.board.name, 'Courte');

    // Borne exacte : 200 caractères entourés d'espaces (trim) passent — pas d'off-by-one, et la
    // longueur est bien mesurée APRÈS trim.
    const atLimit = await client.renameBoard(created.body.board.id, `  ${'a'.repeat(200)}  `);
    assert.equal(atLimit.status, 200);
    assert.equal(atLimit.body.board.name, 'a'.repeat(200));
  });

  it('champ name absent ou non-chaîne → 400 nommé sans mutation', async () => {
    const client = newClient(server.baseURL);
    await client.register('uma', 'motdepassevalide');
    const created = await client.createBoard('Intact');

    for (const body of [{}, { name: null }, { name: 123 }, { name: ['x'] }]) {
      const res = await client.request('PATCH', `/boards/${created.body.board.id}`, body);
      assert.equal(res.status, 400);
      assert.match(res.body.error, /nom du board est requis/i);
    }

    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.body.board.name, 'Intact');
  });

  it('visiteur non authentifié → 401 nommé, board intact', async () => {
    const owner = newClient(server.baseURL);
    await owner.register('rachel', 'motdepassevalide');
    const created = await owner.createBoard('Protégé par auth');

    const anonymous = newClient(server.baseURL); // aucune session — cookie jar vide.
    const res = await anonymous.renameBoard(created.body.board.id, 'Piraté');
    assert.equal(res.status, 401);
    assert.match(res.body.error, /non authentifié/i);

    const fetched = await owner.getBoard(created.body.board.id);
    assert.equal(fetched.body.board.name, 'Protégé par auth', "aucune mutation anonyme");
  });

  it("PRD : un autre membre renomme le board d'un propriétaire ; la liste reflète, les autres boards sont intacts", async () => {
    const owner = newClient(server.baseURL);
    await owner.register('sara', 'motdepassevalide');
    const target = await owner.createBoard('Grid manager');
    const sibling = await owner.createBoard('Autre grid');

    const other = newClient(server.baseURL);
    await other.register('tom', 'motdepassevalide');
    const renamed = await other.renameBoard(target.body.board.id, 'Grid renommée');
    assert.equal(renamed.status, 200); // « pas de restriction d'accès par board » — parité avec le GET.

    // La liste du propriétaire reflète le nouveau nom ; le board voisin n'a pas bougé.
    const ownerList = await owner.boards();
    assert.equal(ownerList.body.boards.find((b: { id: string }) => b.id === target.body.board.id).name, 'Grid renommée');
    assert.equal(ownerList.body.boards.find((b: { id: string }) => b.id === sibling.body.board.id).name, 'Autre grid');

    // Et la liste d'autrui reste « mes boards » — pas de contamination croisée.
    const otherList = await other.boards();
    assert.deepEqual(otherList.body.boards, []);
  });

  it("board inexistant → « Board introuvable. » (BRD-2)", async () => {
    const client = newClient(server.baseURL);
    await client.register('quinn', 'motdepassevalide');
    const res = await client.renameBoard('id-qui-n-existe-pas', 'Nouveau nom');
    assert.equal(res.status, 404);
    assert.match(res.body.error, /introuvable/i);
  });
});
