import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { newClient, startTestServer, type TestServer } from './helpers';

/**
 * Cas de la matrice : ACC-1 à ACC-4 (comptes et sessions).
 */
describe('Comptes — ACC-1 à ACC-4', () => {
  let server: TestServer;

  before(async () => {
    // Verrou anti-force brute rapide pour tester le délai croissant sans attendre.
    server = await startTestServer(100);
  });

  after(async () => {
    await server.close();
  });

  it('ACC-1 : création de compte ouvre une session et accès à la liste vide de boards', async () => {
    const client = newClient(server.baseURL);
    const res = await client.register('alice', 'motdepassevalide');
    assert.equal(res.status, 201);
    // E01 story « Un administrateur gouverne les comptes » — le DTO d'identité porte désormais
    // le rang : premier compte inscrit sur base vide = administrateur (E01-REQ-01).
    assert.deepEqual(res.body.user, { pseudo: 'alice', isAdmin: true });

    // Session ouverte immédiatement (pas d'étape login) — cookie httpOnly.
    const me = await client.me();
    assert.equal(me.status, 200);
    assert.deepEqual(me.body.user, { pseudo: 'alice', isAdmin: true });

    // Accès à l'accueil : liste des boards vide juste après l'inscription (CAP-1).
    const boards = await client.boards();
    assert.equal(boards.status, 200);
    assert.deepEqual(boards.body.boards, []);
  });

  it('ACC-1 : pseudo déjà pris → refus explicite, aucun compte créé', async () => {
    const client = newClient(server.baseURL);
    const res = await client.register('ALICE', 'un-autre-mot-de-passe');
    assert.equal(res.status, 409); // unicité sans casse (index NOCASE)
    assert.match(res.body.error, /déjà pris/);

    // Aucun compte créé : l'original se reconnecte toujours avec son mot de passe.
    const original = newClient(server.baseURL);
    const login = await original.login('alice', 'motdepassevalide');
    assert.equal(login.status, 200);
  });

  it('ACC-1 : mot de passe trop court (< 8 caractères) → refus explicite', async () => {
    const client = newClient(server.baseURL);
    const res = await client.register('bob', 'court');
    assert.equal(res.status, 400);
    assert.match(res.body.error, /au moins 8 caractères/);

    // Aucun compte créé : login impossible.
    const login = await newClient(server.baseURL).login('bob', 'court');
    assert.equal(login.status, 401);
  });

  it('ACC-2 : connexion réussie ouvre une session et affiche la liste des boards', async () => {
    const creator = newClient(server.baseURL);
    await creator.register('carole', 'motdepassevalide');
    await creator.createBoard('Board de carole');

    const client = newClient(server.baseURL);
    const res = await client.login('carole', 'motdepassevalide');
    assert.equal(res.status, 200);
    // E01 — le DTO de connexion porte aussi le rang ; carole est inscrite après alice (déjà admin).
    assert.deepEqual(res.body.user, { pseudo: 'carole', isAdmin: false });

    const boards = await client.boards();
    assert.equal(boards.status, 200);
    assert.equal(boards.body.boards.length, 1);
    assert.equal(boards.body.boards[0].name, 'Board de carole');
  });

  it('ACC-3 : identifiants invalides → message générique, sans indiquer lequel est faux', async () => {
    const existing = newClient(server.baseURL);
    await existing.register('dave', 'motdepassevalide');

    // Mauvais mot de passe sur un pseudo existant vs pseudo inconnu : mêmes statut/message.
    const wrongPassword = await newClient(server.baseURL).login('dave', 'mauvais-mot-de-passe');
    const unknownUser = await newClient(server.baseURL).login('pseudo-inexistant-xyz', 'motdepassevalide');
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownUser.status, wrongPassword.status);
    assert.equal(unknownUser.body.error, wrongPassword.body.error); // message générique unique
  });

  it('ACC-3 : après 5 échecs consécutifs, délai anti-force brute croissant', async () => {
    const client = newClient(server.baseURL);
    await client.register('eve', 'motdepassevalide');

    for (let i = 0; i < 5; i += 1) {
      const res = await client.login('eve', 'tenter-beaucoup');
      assert.equal(res.status, 401);
    }

    // La 6e tentative pendant le verrou est refusée avec délai annoncé (Retry-After).
    const blocked = await newClient(server.baseURL).login('eve', 'motdepassevalide');
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) >= 1);

    // Après expiration du verrou (base ms réduite dans le test), la connexion fonctionne.
    await new Promise((resolve) => setTimeout(resolve, 250));
    const success = await newClient(server.baseURL).login('eve', 'motdepassevalide');
    assert.equal(success.status, 200);
  });

  it('ACC-3 (revue) : le délai anti-force brute croît entre deux verrous successifs', async () => {
    // Serveur dédié avec une base ms assez grande pour distinguer deux durées dans Retry-After.
    const s2 = await startTestServer(1500);
    try {
      const c = newClient(s2.baseURL);
      await c.register('zoe', 'motdepassevalide');

      // 5 échecs → premier verrou de base (≈1,5 s).
      for (let i = 0; i < 5; i += 1) {
        assert.equal((await c.login('zoe', 'tenter-beaucoup')).status, 401);
      }
      const firstLock = await newClient(s2.baseURL).login('zoe', 'motdepassevalide');
      assert.equal(firstLock.status, 429);
      const retryFirst = Number(firstLock.headers.get('retry-after'));

      // Attente de l'expiration du premier verrou, puis un nouvel échec réel :
      // le compteur passe au-delà du seuil → deuxième verrou plus long.
      await new Promise((resolve) => setTimeout(resolve, 1600));
      assert.equal((await c.login('zoe', 'encore-faux')).status, 401);

      const secondLock = await newClient(s2.baseURL).login('zoe', 'motdepassevalide');
      assert.equal(secondLock.status, 429);
      const retrySecond = Number(secondLock.headers.get('retry-after'));
      assert.ok(retrySecond > retryFirst, `Retry-After doit croître : ${retryFirst}s → ${retrySecond}s`);
    } finally {
      await s2.close();
    }
  });

  it('ACC-4 : déconnexion puis reconnexion rouvre la session avec les mêmes boards', async () => {
    const client = newClient(server.baseURL);
    await client.register('frank', 'motdepassevalide');
    const created = await client.createBoard('Planning semaine 1');
    assert.equal(created.status, 201);

    // Déconnexion.
    const logout = await client.logout();
    assert.equal(logout.status, 204);

    // Session fermée : accès refusé proprement.
    const meAfterLogout = await client.me();
    assert.equal(meAfterLogout.status, 401);

    // Reconnexion : mêmes boards visibles (persistés).
    const again = newClient(server.baseURL);
    const login = await again.login('frank', 'motdepassevalide');
    assert.equal(login.status, 200);
    const boards = await again.boards();
    assert.equal(boards.body.boards.length, 1);
    assert.equal(boards.body.boards[0].name, 'Planning semaine 1');
  });

  it('routes boards protégées : visiteur non authentifié → 401', async () => {
    const anonymous = newClient(server.baseURL);
    for (const res of [await anonymous.boards(), await anonymous.createBoard('x'), await anonymous.me()]) {
      assert.equal(res.status, 401);
    }
  });
});