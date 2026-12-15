import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { newClient, startTestServer, type Client, type TestServer } from './helpers';

/**
 * E01 story « Un administrateur gouverne les comptes » — matrice I/O complète :
 *  - E01-REQ-01 premier admin sur base vide ;
 *  - E01-REQ-02 appel sans session → 401 convention existante, même porte unique (AD-1) ;
 *  - E01-REQ-04 recherche par pseudo + rang affiché (liste complète sans q) ;
 *  - E01-REQ-05 promotion → accès effectif aux SUIVANTES actions gouvernance puis rétrograde → refus ;
 *  - E01-REQ-06 refus nommé non-admin via roleGate seul, aucune modification en base ;
 *  - décision 2 : « Au moins un administrateur est requis. » (y compris sur soi-même) ;
 *  - cible inconnue / corps invalide → 404/400 nommés, état inchangé ;
 *  - décision 1 : bootstrap MIN(id) sur base pré-existante sans aucun admin (+ idempotence).
 */

const ADMIN_DENIAL = 'Réservé aux administrateurs.';
const NOT_FOUND = 'Utilisateur introuvable.';
const LAST_ADMIN = 'Au moins un administrateur est requis.';

/** alice (premier compte → admin) + bob et carole (non-admins). Retourne les trois clients. */
async function seedAccounts(server: TestServer): Promise<{ alice: Client; bob: Client; carole: Client }> {
  const alice = newClient(server.baseURL);
  await alice.register('alice', 'motdepassevalide');
  const bob = newClient(server.baseURL);
  await bob.register('bob', 'motdepassevalide');
  const carole = newClient(server.baseURL);
  await carole.register('carole', 'motdepassevalide');
  return { alice, bob, carole };
}

describe('Gouvernance des comptes — E01-REQ-01 à -06 + décisions 1 et 2', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it('E01-REQ-01 : le premier compte inscrit sur base vide est administrateur (visible au profil)', async () => {
    const fresh = await startTestServer();
    try {
      const first = newClient(fresh.baseURL);
      const registered = await first.register('root', 'motdepassevalide');
      assert.equal(registered.status, 201);
      assert.deepEqual(registered.body.user, { pseudo: 'root', isAdmin: true });

      // Rang stocké et visible au profil /me — pas seulement dans la réponse d'inscription.
      const me = await first.me();
      assert.deepEqual(me.body.user, { pseudo: 'root', isAdmin: true });

      // Le second compte n'est PAS administrateur (l'admin existe déjà).
      const second = newClient(fresh.baseURL);
      const secondRes = await second.register('suite', 'motdepassevalide');
      assert.equal(secondRes.status, 201);
      assert.deepEqual(secondRes.body.user, { pseudo: 'suite', isAdmin: false });
    } finally {
      await fresh.close();
    }
  });

  it('E01-REQ-02 : route mutationnelle de gouvernance sans cookie → 401 « Non authentifié. » (même porte)', async () => {
    const anonymous = newClient(server.baseURL);
    const patch = await anonymous.request('PATCH', '/admin/users/1', { isAdmin: false });
    assert.equal(patch.status, 401);
    assert.deepEqual(patch.body, { error: 'Non authentifié.' });

    // Le refus de rôle viendra de la même porte (roleGate) — pas de second mécanisme dans les routes.
    const list = await anonymous.request('GET', '/admin/users');
    assert.equal(list.status, 401);
  });

  it('E01-REQ-04 : liste des comptes avec rang — SOI-MÊME EXCLU ; filtre q insensible à la casse ; sans q → tous les autres', async () => {
    const { alice } = await seedAccounts(server); // alice est déjà admin (premier compte).

    // Quatrième compte inscrit EN DERNIER mais trié en PREMIER : seul le contrat courant « pseudo
    // COLLATE NOCASE ASC, id ASC » place Adam devant bob/carole — un ordre par ancienneté (l'ancien
    // ORDER BY id) produirait [bob, carole, adam]. Assertion de tri discriminante sans alourdir.
    const late = newClient(server.baseURL);
    assert.equal((await late.register('adam', 'motdepassevalide')).status, 201);

    // Liste complète (q absent) — rang affiché par compte, tri A→Z insensible à la casse puis id.
    // Décision demandeur 2026-12-12 : le compte appelant NE FIGURE JAMAIS dans la réponse
    // (se rétrograder soi-même n'a pas de sens dans la fenêtre Paramètres) — alice est absente.
    const all = await alice.request('GET', '/admin/users');
    assert.equal(all.status, 200);
    assert.deepEqual(all.body.users.map((u: { pseudo: string; isAdmin: boolean }) => [u.pseudo, u.isAdmin]), [
      ['adam', false],
      ['bob', false],
      ['carole', false],
    ]);

    // La recherche de SON PROPRE pseudo renvoie une liste vide — le filtre LIKE ne la contourne pas.
    const selfSearch = await alice.request('GET', '/admin/users?q=ALI');
    assert.equal(selfSearch.status, 200);
    assert.deepEqual(
      selfSearch.body.users.map((u: { pseudo: string }) => u.pseudo),
      [],
    );

    // Filtre par pseudo — insensible à la casse (q=CAROL sur « carole » stocké).
    const filtered = await alice.request('GET', '/admin/users?q=CAROL');
    assert.equal(filtered.status, 200);
    assert.deepEqual(
      filtered.body.users.map((u: { pseudo: string }) => u.pseudo),
      ['carole'],
    );

    // Filtre partiel — même insensibilité.
    const partial = await alice.request('GET', '/admin/users?q=Bo');
    assert.deepEqual(
      partial.body.users.map((u: { pseudo: string }) => u.pseudo),
      ['bob'],
    );
  });

  it('Annuaire A→Z : tri « pseudo COLLATE NOCASE ASC » sans q ni avec q — insensible à la casse (story Onglets REQ-03/REQ-04)', async () => {
    const fresh = await startTestServer();
    try {
      // Premier compte → admin ; sa liste s'exclut SOI-MÊME, y compris sous le tri alphabétique.
      const adminClient = newClient(fresh.baseURL);
      assert.equal((await adminClient.register('Ada-Admin', 'motdepassevalide')).status, 201);

      // Insertion en ordre mélangé avec casse variée (Willy-Up arrive le PREMIER → id le plus bas
      // du lot) : ni l'ordre d'insertion, ni un tri binaire ne peuvent produire la liste attendue.
      for (const pseudo of ['Willy-Up', 'alice-Lower', 'bruce-Mid']) {
        const peer = newClient(fresh.baseURL);
        assert.equal((await peer.register(pseudo, 'motdepassevalide')).status, 201);
      }

      // Sans q : liste complète A→Z insensible à la casse — attendu DIFFÉRENT du tri binaire
      // (les majuscules ASCII y précéderaient toutes les minuscules) et de l'ancienneté.
      const all = await adminClient.request('GET', '/admin/users');
      assert.equal(all.status, 200);
      assert.deepEqual(
        all.body.users.map((u: { pseudo: string }) => u.pseudo),
        ['alice-Lower', 'bruce-Mid', 'Willy-Up'],
      );

      // Le compte appelant ne figure jamais dans la réponse, quel que soit le tri.
      assert.ok(!all.body.users.some((u: { pseudo: string }) => u.pseudo === 'Ada-Admin'), 'soi-même exclu');

      // Filtre q : les correspondances (fragment « R », LIKE insensible à la casse) reviennent
      // TRÉES A→Z de la même façon — le contrat s'applique avec ET sans filtre.
      const filtered = await adminClient.request('GET', '/admin/users?q=R');
      assert.equal(filtered.status, 200);
      assert.deepEqual(
        filtered.body.users.map((u: { pseudo: string }) => u.pseudo),
        ['alice-Lower', 'bruce-Mid'], // Willy-Up n'a pas de « r » — sous-chaîne traitée littéralement.
      );
    } finally {
      await fresh.close();
    }
  });

  it('E01-REQ-05 : admin promeut bob, puis le rétrograde — accès effectif aux actions SUIVANTES', async () => {
    const fresh = await startTestServer();
    try {
      const { alice, bob } = await seedAccounts(fresh);

      // Promotion par pseudo (cible texte) puis par id (cible numérique).
      const promote = await alice.request('PATCH', '/admin/users/bob', { isAdmin: true });
      assert.equal(promote.status, 200);
      assert.deepEqual(promote.body.user, { id: 2, pseudo: 'bob', isAdmin: true });

      // Le rang s'applique aux actions SUIVANTES : bob accède aussitôt aux routes de gouvernance.
      const access = await bob.request('GET', '/admin/users');
      assert.equal(access.status, 200);
      // Exclusion soi-même (décision demandeur 2026-12-12) : la liste de BOB ne contient pas BOB,
      // mais bien les autres comptes avec leur rang.
      const pseudoOf = access.body.users.map((u: { pseudo: string }) => u.pseudo);
      assert.ok(!pseudoOf.includes('bob'), "bob ne figure pas dans SA propre liste");
      assert.deepEqual(pseudoOf, ['alice', 'carole']);

      // bob (désormais admin) peut à son tour gouverner.
      const promoteByBob = await bob.request('PATCH', '/admin/users/3', { isAdmin: true });
      assert.equal(promoteByBob.status, 200);
      assert.deepEqual(promoteByBob.body.user.pseudo, 'carole');

      // Rétrogradation par alice — refusée à nouveau pour bob.
      const demote = await alice.request('PATCH', '/admin/users/bob', { isAdmin: false });
      assert.equal(demote.status, 200);
      assert.deepEqual(demote.body.user, { id: 2, pseudo: 'bob', isAdmin: false });

      const refusedAgain = await bob.request('GET', '/admin/users');
      assert.equal(refusedAgain.status, 403);
      assert.deepEqual(refusedAgain.body, { error: ADMIN_DENIAL });
    } finally {
      await fresh.close();
    }
  });

  it('E01-REQ-06 : gouvernance non-admin → 403 nommé via roleGate seul, aucune modification en base', async () => {
    const fresh = await startTestServer();
    try {
      const { alice, bob } = await seedAccounts(fresh);

      // GET refusé nommé.
      const list = await bob.request('GET', '/admin/users');
      assert.equal(list.status, 403);
      assert.deepEqual(list.body, { error: ADMIN_DENIAL });

      // PATCH refusé nommé — y compris pour viser l'admin lui-même (id 1) ou son propre rang (id 2).
      for (const target of ['1', '2']) {
        const patch = await bob.request('PATCH', `/admin/users/${target}`, { isAdmin: true });
        assert.equal(patch.status, 403);
        assert.deepEqual(patch.body, { error: ADMIN_DENIAL });
      }

      // Aucune modification en base : les autres comptes restent non-admins (la liste d'alice exclut
      // SOI-MÊME — décision demandeur 2026-12-12 — son propre rang se vérifie via /me).
      const after = await alice.request('GET', '/admin/users');
      assert.deepEqual(after.body.users.map((u: { isAdmin: boolean }) => u.isAdmin), [false, false]);
      assert.deepEqual((await alice.me()).body.user, { pseudo: 'alice', isAdmin: true });
    } finally {
      await fresh.close();
    }
  });

  it('E01-REQ-05 cible : id/pseudo inconnu → 404 nommé ; rang non booléen → 400 nommé, état inchangé', async () => {
    const fresh = await startTestServer();
    try {
      const { alice } = await seedAccounts(fresh);

      // Cible par id numérique inexistant.
      const unknownId = await alice.request('PATCH', '/admin/users/9999', { isAdmin: true });
      assert.equal(unknownId.status, 404);
      assert.deepEqual(unknownId.body, { error: NOT_FOUND });

      // Cible par pseudo inexistant (insensible à la casse comme partout).
      const unknownPseudo = await alice.request('PATCH', '/admin/users/Pseudo-inexistant-Xyz', { isAdmin: true });
      assert.equal(unknownPseudo.status, 404);
      assert.deepEqual(unknownPseudo.body, { error: NOT_FOUND });

      // Champ de rang non booléen (chaîne, absent) → refus nommé, rien ne bouge.
      for (const body of [{ isAdmin: 'true' }, {}, { isAdmin: 1 }]) {
        const invalid = await alice.request('PATCH', '/admin/users/bob', body);
        assert.equal(invalid.status, 400);
        assert.ok(typeof invalid.body.error === 'string' && invalid.body.error.length > 0, 'refus nommé français');
      }

      // État inchangé : bob reste non-admin.
      const list = await alice.request('GET', '/admin/users?q=bob');
      assert.deepEqual(list.body.users.map((u: { isAdmin: boolean }) => u.isAdmin), [false]);
    } finally {
      await fresh.close();
    }
  });

  it("décision 2 : rétrograder le dernier administrateur (même soi-même) → refus nommé, rang inchangé", async () => {
    const fresh = await startTestServer();
    try {
      const { alice, bob } = await seedAccounts(fresh);

      // Alice est la seule admin : se rétrograder SOI-MÊME est refusé par message nommé.
      const selfDemote = await alice.request('PATCH', '/admin/users/1', { isAdmin: false });
      assert.equal(selfDemote.status, 409);
      assert.deepEqual(selfDemote.body, { error: LAST_ADMIN });

      // Rang inchangé en base : alice est toujours admin au profil.
      const me = await alice.me();
      assert.deepEqual(me.body.user, { pseudo: 'alice', isAdmin: true });

      // La promotion n'est JAMAIS bloquée : bob est promu, alice rétrogradée (2 admins → OK).
      assert.equal((await alice.request('PATCH', '/admin/users/bob', { isAdmin: true })).status, 200);
      const demoteAlice = await alice.request('PATCH', '/admin/users/1', { isAdmin: false });
      assert.equal(demoteAlice.status, 200);

      // Bob est seul admin : sa propre rétrogradation passe la même garde nommée.
      const bobSelfDemote = await bob.request('PATCH', '/admin/users/2', { isAdmin: false });
      assert.equal(bobSelfDemote.status, 409);
      assert.deepEqual(bobSelfDemote.body, { error: LAST_ADMIN });

      // État inchangé : bob reste le seul administrateur. Sa liste exclut SOI-MÊME (décision
      // demandeur 2026-12-12) — le rang se vérifie donc via /me, pas via la liste.
      const meBob = await bob.me();
      assert.deepEqual(meBob.body.user, { pseudo: 'bob', isAdmin: true });
    } finally {
      await fresh.close();
    }
  });

  it("décision 1 : base pré-existante sans admin — le plus ancien (MIN(id)) est promu, jamais re-déclenché", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-legacy-admin-'));
    const file = path.join(dir, 'legacy.db');

    // Fixture « telle qu'avant la story » : table users SANS colonne is_admin + comptes posés.
    const PASSWORD = 'motdepassevalide';
    {
      const legacy = new DatabaseSync(file);
      legacy.exec(`CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pseudo TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );`);
      // Coûts bcrypt réduits : fixture rapide, aucune portée sécurité dans un test éphémère.
      legacy.prepare("INSERT INTO users (id, pseudo, password_hash) VALUES (?, ?, ?)").run(1, 'vieux', bcrypt.hashSync(PASSWORD, 4));
      legacy.prepare("INSERT INTO users (id, pseudo, password_hash) VALUES (?, ?, ?)").run(2, 'second', bcrypt.hashSync(PASSWORD, 4));
      legacy.close();
    }

    // openDb via le serveur de test : ALTER idempotent + bootstrap MIN(id).
    const migrated = await startTestServer(60_000, { dbPath: file });
    try {
      const direct = new DatabaseSync(file);
      const rows = direct.prepare('SELECT pseudo, is_admin FROM users ORDER BY id').all() as { pseudo: string; is_admin: number }[];
      assert.deepEqual(rows.map((r) => [r.pseudo, r.is_admin]), [['vieux', 1], ['second', 0]], 'le plus ancien est promu');
      direct.close();

      // Le rang bootstrapé traverse la session : login + /me portent isAdmin pour le MIN(id).
      const vieux = newClient(migrated.baseURL);
      assert.equal((await vieux.login('vieux', PASSWORD)).status, 200);
      assert.deepEqual((await vieux.me()).body.user, { pseudo: 'vieux', isAdmin: true });

      // Un nouveau compte inscrit sur cette base bootstrapée n'est PAS administrateur (décision 1).
      const neuf = newClient(migrated.baseURL);
      assert.deepEqual((await neuf.register('neuf', PASSWORD)).body.user, { pseudo: 'neuf', isAdmin: false });
    } finally {
      await migrated.close();
    }

    // Unit : bootstrap + idempotence sur la même base migrée (pattern db-migration.test.ts).
    // La base contient vieux(1), second(2) et neuf(3 — inscrit via le serveur de test ci-dessus).
    const reopened = new DatabaseSync(file);
    reopened.exec('UPDATE users SET is_admin = 0'); // plus aucun admin en base.
    reopened.close();
    const { openDb } = await import('../db');
    const afterBootstrap = openDb(file);
    const promoted = afterBootstrap.prepare('SELECT pseudo, is_admin FROM users ORDER BY id').all() as { pseudo: string; is_admin: number }[];
    assert.deepEqual(promoted.map((r) => [r.pseudo, r.is_admin]), [['vieux', 1], ['second', 0], ['neuf', 0]], 're-bootstrap sur MIN(id) quand aucun admin');

    // « Jamais re-déclenché dès qu'un admin existe » : second (rang manuel) détient l'admin ; vieux, plus ancien, n'est pas promu.
    afterBootstrap.exec("UPDATE users SET is_admin = 1 WHERE pseudo = 'second'");
    afterBootstrap.exec("UPDATE users SET is_admin = 0 WHERE pseudo = 'vieux'");
    afterBootstrap.close();
    const again = openDb(file);
    assert.deepEqual(
      (again.prepare('SELECT pseudo, is_admin FROM users ORDER BY id').all() as { pseudo: string; is_admin: number }[]).map((r) => [r.pseudo, r.is_admin]),
      [['vieux', 0], ['second', 1], ['neuf', 0]],
      "un admin existant empêche tout re-bootstrap",
    );
    again.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('vocabulaire figé : le refus de rôle est exactement « Réservé aux administrateurs. » (aucune synonymie)', async () => {
    const fresh = await startTestServer();
    try {
      const { bob } = await seedAccounts(fresh);
      for (const [method, pathArg] of [
        ['GET', '/admin/users'],
        ['PATCH', '/admin/users/2'],
      ] as const) {
        const res = await bob.request(method, pathArg, method === 'PATCH' ? { isAdmin: true } : undefined);
        assert.equal(res.status, 403);
        assert.equal(res.body.error, ADMIN_DENIAL); // string EXACTE — message nommé unique de roleGate.
      }
    } finally {
      await fresh.close();
    }
  });

  it('le rang admin ne touche pas aux routes existantes : boards et éléments restent ouverts à tout membre', async () => {
    const fresh = await startTestServer();
    try {
      const { bob, carole } = await seedAccounts(fresh); // deux non-admins.
      assert.equal((await bob.createBoard('Le board de bob')).status, 201);
      const boardsBob = await bob.boards();
      assert.equal(boardsBob.status, 200);

      // Un autre membre NON admin lit toujours le board (PRD « pas de restriction par board ») —
      // les droits dérivés créateur/éditeur appartiennent à la story 2, hors de cette story.
      const boardsCarol = await carole.getBoard('x');
      assert.equal(boardsCarol.status, 404); // id inconnu, pas un refus de rôle — aucune régression INV-1 ici.

      // Le rang admin n'a rien cassé côté identité : /me reste ouvert à tout compte connecté.
      const meBob = await bob.me();
      assert.equal(meBob.status, 200);
    } finally {
      await fresh.close();
    }
  });
});