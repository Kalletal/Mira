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
    // S8 : ouvrir un board horodate « dernière ouverture » — le DTO relu porte ce dernier état
    // (le deepEqual d'origine pré-date les colonnes d'activité REQ-21).
    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.board.id, created.body.board.id);
    assert.equal(fetched.body.board.name, 'Semaine 42');
    assert.equal(fetched.body.board.createdAt, created.body.board.createdAt);
    assert.ok(fetched.body.board.lastOpenedAt, "l'ouverture horodate lastOpenedAt (S8)");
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
    assert.equal(renamed.body.board.id, created.body.board.id);
    assert.equal(renamed.body.board.name, 'Grid v2');
    assert.equal(renamed.body.board.createdAt, created.body.board.createdAt);
    // S8 : un renommage est une modification — la colonne d'activité suit (REQ-21).
    assert.ok(renamed.body.board.updatedAt, 'renommage → updatedAt posé');

    // Persistance réelle : une relecture GET (ce que fait un F5) relit le même board ; S8 :
    // la relecture l'ouvre aussi (lastOpenedAt), les champs de contenu restent identiques.
    const fetched = await client.getBoard(created.body.board.id);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.board.name, renamed.body.board.name);
    assert.equal(fetched.body.board.createdAt, renamed.body.board.createdAt);
    assert.equal(fetched.body.board.updatedAt, renamed.body.board.updatedAt);
    assert.ok(fetched.body.board.lastOpenedAt, "la relecture ouvre le board → lastOpenedAt posé");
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

  it("E01 story 2 (décision option b) : un autre membre ne peut PAS renommer le board d'un propriétaire — refus nommé, nom inchangé", async () => {
    const owner = newClient(server.baseURL);
    await owner.register('sara', 'motdepassevalide');
    const target = await owner.createBoard('Grid manager');
    const sibling = await owner.createBoard('Autre grid');

    // Cas gelé réécrit (boards.test.ts:204-213, « renommage croisé 200 ») sur la décision humaine
    // explicite du demandeur (2026-12-12, option b) : renommage CRÉATEUR-SEUL ; l'ouverture en
    // lecture et l'édition d'éléments restent ouvertes à tout membre authentifié (= rang éditeur).
    const other = newClient(server.baseURL);
    await other.register('tom', 'motdepassevalide');
    const renamed = await other.renameBoard(target.body.board.id, 'Grid renommée');
    assert.equal(renamed.status, 403);
    // Refus nommé émis par LA garde unique role-gate (AD-1 / INV-1) — message gelé du plan.
    assert.deepEqual(renamed.body, { error: 'Réservé au créateur du board.' });

    // État inchangé en base : le nom d'origine se relit ; les boards voisins n'ont pas bougé.
    const ownerList = await owner.boards();
    assert.equal(ownerList.body.boards.find((b: { id: string }) => b.id === target.body.board.id).name, 'Grid manager');
    assert.equal(ownerList.body.boards.find((b: { id: string }) => b.id === sibling.body.board.id).name, 'Autre grid');

    // La lecture reste ouverte (BRD-2) — et le DTO d'ouverture porte le rang dérivé « éditeur ».
    const openedByOther = await other.getBoard(target.body.board.id);
    assert.equal(openedByOther.status, 200);
    assert.equal(openedByOther.body.role, 'editeur');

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

/**
 * Cas de la matrice S8 (accueil Miro-like) : colonnes d'activité des récents — REQ-21.
 */
describe('Boards — fraîcheur et tri des récents (S8, REQ-21)', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  /** Les horodatages SQLite sont précis à la seconde — on laisse passer une bordure entre deux
   * activités qui doivent se distinguer dans le tri. */
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('DTO : un board freshement créé expose updatedAt/lastOpenedAt/color à null', async () => {
    const client = newClient(server.baseURL);
    await client.register('s8fresh', 'motdepassevalide');
    const created = await client.createBoard('Grid fraîcheur');

    assert.equal(created.body.board.updatedAt, null);
    assert.equal(created.body.board.lastOpenedAt, null);

    const list = await client.boards();
    assert.deepEqual(list.body.boards[0], {
      id: created.body.board.id,
      name: 'Grid fraîcheur',
      createdAt: created.body.board.createdAt,
      updatedAt: null,
      lastOpenedAt: null,
      color: null,
      // story-vignettes-personnalisees-miro : le DTO porte désormais la vignette (null = défaut).
      thumbnail: null,
      // Story « lignes des récents » (S10) : propriétaire + état favori courant du membre.
      ownerPseudo: 's8fresh',
      favorited: false,
    });
  });

  it('ouverture d\'un board → lastOpenedAt posée et reflétée dans la liste', async () => {
    const client = newClient(server.baseURL);
    await client.register('s8open', 'motdepassevalide');
    const created = await client.createBoard('Grid ouverte');

    const opened = await client.getBoard(created.body.board.id);
    assert.equal(opened.status, 200);
    assert.ok(opened.body.board.lastOpenedAt, "GET /api/boards/:id horodate l'ouverture");

    const list = await client.boards();
    assert.equal(list.body.boards[0].lastOpenedAt, opened.body.board.lastOpenedAt);
  });

  it('création, mutation puis suppression d\'élément → updatedAt posée ; color = contenu du board', async () => {
    const client = newClient(server.baseURL);
    await client.register('s8elem', 'motdepassevalide');
    const created = await client.createBoard('Grid élémentée');
    const id = created.body.board.id;

    // Poser un texte (couleur encre par défaut) marque le board modifié et colore sa pastille.
    const element = await client.createElement(id, { type: 'text', x: 0, y: 0, payload: { content: 'Grid' } });
    assert.equal(element.status, 201);

    let list = await client.boards();
    let row = list.body.boards.find((b: { id: string }) => b.id === id);
    assert.ok(row.updatedAt, 'pose d\'élément → updatedAt posée');
    assert.equal(row.color, '#1f2328', 'pastille = couleur du dernier élément coloré modifié');

    // Muter (déplacer) puis supprimer l'élément : la fraîcheur reste posée.
    const moved = await client.patchElement(element.body.element.id, { x: 40, y: 60 });
    assert.equal(moved.status, 200);
    const removed = await client.deleteElement(element.body.element.id);
    assert.equal(removed.status, 204);

    list = await client.boards();
    row = list.body.boards.find((b: { id: string }) => b.id === id);
    assert.ok(row.updatedAt, 'mutations/suppression d\'éléments → updatedAt demeure posée');
  });

  it('renommage → updatedAt posée même sans aucun élément', async () => {
    const client = newClient(server.baseURL);
    await client.register('s8rename', 'motdepassevalide');
    const created = await client.createBoard('Grid à renommer');

    const renamed = await client.renameBoard(created.body.board.id, 'Grid renommée S8');
    assert.equal(renamed.status, 200);
    assert.ok(renamed.body.board.updatedAt, 'renommage → updatedAt posée');

    const list = await client.boards();
    const row = list.body.boards.find((b: { id: string }) => b.id === created.body.board.id);
    assert.equal(row.updatedAt, renamed.body.board.updatedAt);
  });

  it('tri des récents par activité décroissante : la dernière ouverture fait remonter en tête', async () => {
    const client = newClient(server.baseURL);
    await client.register('s8sort', 'motdepassevalide');
    const a = await client.createBoard('Ancienne grid');
    await sleep(1_050); // précision seconde de datetime('now') : bordure garantie
    const b = await client.createBoard('Récente grid');

    let list = await client.boards();
    assert.deepEqual(
      list.body.boards.map((board: { name: string }) => board.name),
      ['Récente grid', 'Ancienne grid'],
      'à activité égale, la création la plus récente d\'abord (comportement existant préservé)',
    );

    // Ouvrir « Ancienne grid » après une bordure horaire : elle domine le tri par activité.
    await sleep(1_050);
    const opened = await client.getBoard(a.body.board.id);
    assert.ok(opened.body.board.lastOpenedAt);

    list = await client.boards();
    assert.deepEqual(
      list.body.boards.map((board: { name: string }) => board.name),
      ['Ancienne grid', 'Récente grid'],
      'la dernière ouverture fait remonter le board en tête (REQ-21)',
    );
  });
});

/**
 * Cas de la matrice S10 (story « lignes des récents ») : propriétaire exposé par GET /api/boards,
 * favori PAR UTILISATEUR persisté (table board_favorites), suppression définitive du board avec ses
 * éléments — REQ-26, REQ-32/REQ-32 bis et REQ-33 côté serveur.
 */
describe('Boards — récents S10 : propriétaire, favori par utilisateur, suppression définitive', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it('S10 (REQ-26/33) : le DTO de liste expose ownerPseudo et favorited (faux par défaut)', async () => {
    const client = newClient(server.baseURL);
    await client.register('s10ana', 'motdepassevalide');
    const created = await client.createBoard('Grid propriétaire');

    const list = await client.boards();
    assert.equal(list.status, 200);
    const row = list.body.boards.find((b: { id: string }) => b.id === created.body.board.id);
    assert.ok(row, 'le board fraîchement créé est dans la liste');
    // REQ-26 — pseudo du créateur (JOIN users) ; REQ-33 — pas de favori au départ.
    assert.equal(row.ownerPseudo, 's10ana');
    assert.equal(row.favorited, false);
  });

  it('S10 (REQ-33) : la bascule d\'étoile persiste et se relit — indépendante d\'un second compte', async () => {
    const ana = newClient(server.baseURL);
    await ana.register('s10bina', 'motdepassevalide');
    const cibleEtoile = (await ana.createBoard('Grid cibleEtoile')).body.board;
    const neutre = (await ana.createBoard('Grid neutre')).body.board;

    // Bascule ON puis relecture « comme un rechargement de page » : l'état est restauré côté serveur.
    assert.equal((await ana.setFavorite(cibleEtoile.id, true)).status, 204);
    let list = await ana.boards();
    assert.equal(list.body.boards.find((b: { id: string }) => b.id === cibleEtoile.id).favorited, true);
    assert.equal(list.body.boards.find((b: { id: string }) => b.id === neutre.id).favorited, false);

    list = await ana.boards(); // seconde lecture : la bascule survit (table board_favorites).
    assert.equal(list.body.boards.find((b: { id: string }) => b.id === cibleEtoile.id).favorited, true);

    // Bascule OFF : l'étoile revient à son état précédent côté serveur.
    assert.equal((await ana.setFavorite(cibleEtoile.id, false)).status, 204);
    list = await ana.boards();
    assert.equal(list.body.boards.find((b: { id: string }) => b.id === cibleEtoile.id).favorited, false);

    // Indépendance entre comptes : un second membre possède ses propres favoris ; les deux états
    // restent strictement séparés (table à PK (user_id, board_id)).
    const liam = newClient(server.baseURL);
    await liam.register('s10liam', 'motdepassevalide');
    const sienne = (await liam.createBoard('Grid de Liam')).body.board;
    assert.equal((await liam.setFavorite(sienne.id, true)).status, 204);

    const liamList = await liam.boards();
    assert.deepEqual(liamList.body.boards.map((b: { id: string }) => b.id), [sienne.id]); // listes cloisonnées (existant S8).
    assert.equal(liamList.body.boards[0].favorited, true);

    const anaList = await ana.boards();
    assert.ok(!anaList.body.boards.some((b: { id: string }) => b.id === sienne.id)); // pas de contamination.
  });

  it('S10 (gate) : favori sur un board d\'autrui ou inexistant → « Board introuvable. » ; anonyme → 401', async () => {
    const owner = newClient(server.baseURL);
    await owner.register('s10cara', 'motdepassevalide');
    const cible = (await owner.createBoard('Grid de Cara')).body.board;

    const intrus = newClient(server.baseURL);
    await intrus.register('s10dan', 'motdepassevalide');
    // Un board que GET /api/boards ne montre jamais : ni favori ni suppression ne doivent révéler son existence.
    assert.equal((await intrus.setFavorite(cible.id, true)).status, 404);
    const listeIntrus = await intrus.boards();
    assert.deepEqual(listeIntrus.body.boards, []); // la bascule a échoué : rien d'étoilé nulle part.

    const anonyme = newClient(server.baseURL); // aucune session — cookie jar vide.
    assert.equal((await anonyme.setFavorite(cible.id, true)).status, 401);

    assert.equal((await owner.setFavorite('id-qui-n-existe-pas', true)).status, 404);

    // Le créateur, lui, réussit — la garde n'est pas un mur systématique.
    assert.equal((await owner.setFavorite(cible.id, true)).status, 204);
  });

  it('S10 (REQ-32) : DELETE créateur retire le board ET ses éléments ; les autres boards sont intacts', async () => {
    const client = newClient(server.baseURL);
    await client.register('s10elisa', 'motdepassevalide');
    const voué = (await client.createBoard('Grid à supprimer')).body.board;
    const voisin = (await client.createBoard('Grid voisine')).body.board;
    // Le board « à supprimer » porte des éléments — la purge explicite doit les emporter.
    assert.equal((await client.createElement(voué.id, { type: 'text', x: 0, y: 0, payload: { content: 'bye' } })).status, 201);

    const deleted = await client.deleteBoard(voué.id);
    assert.equal(deleted.status, 204);

    // REQ-32 bis : l'ouverture de l'URL du board supprimé tombe sur le « introuvable » existant.
    assert.equal((await client.getBoard(voué.id)).status, 404);
    // Les éléments sont partis avec leur board (la route éléments vérifie l'existence du board).
    assert.equal((await client.listElements(voué.id)).status, 404);

    // La ligne a quitté les récents ; le voisin — jamais touché — est toujours là.
    const list = await client.boards();
    assert.deepEqual(list.body.boards.map((b: { id: string }) => b.id), [voisin.id]);
  });

  it('S10 (gate) : un intrus ne peut PAS supprimer le board d\'un autre — « Board introuvable. », état intact', async () => {
    const owner = newClient(server.baseURL);
    await owner.register('s10fabien', 'motdepassevalide');
    const cible = (await owner.createBoard('Grid protégée de Fabien')).body.board;

    const intrus = newClient(server.baseURL);
    await intrus.register('s10gwen', 'motdepassevalide');
    assert.equal((await intrus.deleteBoard(cible.id)).status, 404);

    // Le board survit intact côté créateur ; la liste ne bouge pas.
    const relu = await owner.getBoard(cible.id);
    assert.equal(relu.status, 200);
    const list = await owner.boards();
    assert.ok(list.body.boards.some((b: { id: string }) => b.id === cible.id));

    // Anonyme : 401 nommé — la session est vérifiée avant tout geste destructeur.
    const anonyme = newClient(server.baseURL);
    assert.equal((await anonyme.deleteBoard(cible.id)).status, 401);
  });
});
