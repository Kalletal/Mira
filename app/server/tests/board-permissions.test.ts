import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import WebSocket from 'ws';
import { newClient, startTestServer, type Client, type TestServer } from './helpers';
// E01 story 2 — la dérivation de rôle est un module PUR testable hors HTTP ; on pinse sa cohérence
// directement ici (AD-2 : aucune table de membership, seule boards.user_id fait foi).
import { ROLE_DENIALS, boardCreatorGate, deriveBoardRole, roleGate } from '../role-gate';

/**
 * E01 story 2 « Créateur et éditeur : droits par board » — matrice I/O complète du plan :
 *  - E01-REQ-07 HAPPY : le créateur renomme SON board (2xx, effet persisté) ; préférences déjà
 *    créateur-seul (versions/thumbnails) revérifiées via les drapeaux du DTO d'ouverture ;
 *  - décision option b (demandeur 2026-12-12) : renommage par un non-propriétaire → refus nommé
 *    « Réservé au créateur du board. », état inchangé ; le GET reste ouvert et porte le rang dérivé ;
 *  - E01-REQ-08 HAPPY : éditeur connecté (membre authentifié) pose/modifie un élément d'un board
 *    accessible (2xx) avec broadcast temps réel intact ;
 *  - E01-REQ-08b : mutation SANS session → 401 « Non authentifié. » (convention existante), rien muté ;
 *  - INV-3 / E01-REQ-07b : créatrice non-admin → routes de gouvernance toujours refusées nommément ;
 *  - dérivation PURE deriveBoardRole/boardCreatorGate vérifiée hors HTTP.
 */

const ADMIN_DENIAL = 'Réservé aux administrateurs.'; // ROLE_DENIALS.admin — inchangé depuis S1.
const CREATOR_DENIAL = 'Réservé au créateur du board.'; // ROLE_DENIALS.createur — gelé par ce plan.
const NOT_AUTHENTICATED = { error: 'Non authentifié.' }; // convention 401 existante (E01-REQ-02).

/** alice (premier compte → admin) + bob et carole (non-admins), sur un serveur fraîchement démarré. */
async function seededFresh(): Promise<{ server: TestServer; alice: Client; bob: Client; carole: Client }> {
  const server = await startTestServer();
  const alice = newClient(server.baseURL);
  await alice.register('alice', 'motdepassevalide'); // premier compte → admin (E01-REQ-01).
  const bob = newClient(server.baseURL);
  await bob.register('bob', 'motdepassevalide');
  const carole = newClient(server.baseURL);
  await carole.register('carole', 'motdepassevalide');
  return { server, alice, bob, carole };
}

describe('Dérivation des rôles par board — module pur (AD-2)', () => {
  it('deriveBoardRole : créateur si boards.user_id = session ; éditeur sinon', () => {
    const creatorUser = { id: 7, pseudo: 'carole', isAdmin: false };
    const otherUser = { id: 8, pseudo: 'bob', isAdmin: true }; // le rang global ne change rien ici.
    assert.equal(deriveBoardRole({ user_id: 7 }, creatorUser), 'createur');
    assert.equal(deriveBoardRole({ user_id: 7 }, otherUser), 'editeur');
    assert.equal(deriveBoardRole({ user_id: 8 }, creatorUser), 'editeur');
    // Session absente : jamais créateur (le rang éditeur « dérivé de la session » suppose une session).
    assert.equal(deriveBoardRole({ user_id: 7 }, null), 'editeur');
  });

  it('boardCreatorGate / roleGate : messages nommés gelés, aucune synonymie', () => {
    const creatorUser = { id: 7, pseudo: 'carole', isAdmin: false };
    assert.equal(boardCreatorGate(creatorUser, { user_id: 7 }), null); // créateur-seul satisfait.
    assert.deepEqual(boardCreatorGate({ id: 8, pseudo: 'bob', isAdmin: true }, { user_id: 7 }), CREATOR_DENIAL);
    assert.equal(boardCreatorGate(null, { user_id: 7 }), CREATOR_DENIAL);

    // La porte admin S1 reste strictement inchangée ; « createur » hors board est refusé par défaut.
    assert.equal(roleGate(creatorUser, 'admin'), ADMIN_DENIAL);
    assert.equal(roleGate({ id: 9, pseudo: 'root', isAdmin: true }, 'admin'), null);
    assert.equal(roleGate(creatorUser, 'createur'), CREATOR_DENIAL); // fail-closed sans board en contexte.
    assert.deepEqual([ROLE_DENIALS.admin, ROLE_DENIALS.createur], [ADMIN_DENIAL, CREATOR_DENIAL]);
  });
});

describe('E01 story 2 — droits par board sur l\'API (HTTP)', () => {
  it('E01-REQ-07 HAPPY : le créateur renomme SON board ; le DTO d\'ouverture expose son rang et ses préférences', async () => {
    const { server, carole } = await seededFresh();
    try {
      const created = await carole.createBoard('Grid de carole');
      assert.equal(created.status, 201);

      // Renommage créateur-seul : satisfait pour le propriétaire (boards.user_id).
      const renamed = await carole.renameBoard(created.body.board.id, 'Grid de carole v2');
      assert.equal(renamed.status, 200);
      assert.equal(renamed.body.board.name, 'Grid de carole v2');

      // Effet immédiat persisté : une relecture relit le nouveau nom.
      const fetched = await carole.getBoard(created.body.board.id);
      assert.equal(fetched.status, 200);
      assert.equal(fetched.body.board.name, 'Grid de carole v2');

      // Rang dérivé exposé au DTO d'ouverture (E01-REQ-03) + préférences déjà créateur-seul.
      assert.equal(fetched.body.role, 'createur');
      assert.equal(fetched.body.canCustomizeThumbnail, true);
      assert.equal(fetched.body.canViewHistory, true);

      // La garde versions (créateur-seul depuis E04/S2) est bien passée pour le créateur.
      const versions = await carole.request('GET', `/boards/${created.body.board.id}/versions`);
      assert.equal(versions.status, 200);
    } finally {
      await server.close();
    }
  });

  it('décision option b : renommage par non-propriétaire → refus nommé 403 ; GET ouvert avec rang « éditeur »', async () => {
    const { server, carole, bob } = await seededFresh();
    try {
      const created = await carole.createBoard('Grid protégée');

      // E01-REQ-07 ERROR_CASE : le board d'un autre se renommait 200 avant cette story — désormais refus.
      const denied = await bob.renameBoard(created.body.board.id, 'Piratée');
      assert.equal(denied.status, 403);
      // Refus nommé émis par LA garde unique role-gate (AD-1 / INV-1) — pas de message maison dans la route.
      assert.deepEqual(denied.body, { error: CREATOR_DENIAL });

      // État inchangé en base : nom d'origine intacts côté créateur…
      const unchanged = await carole.getBoard(created.body.board.id);
      assert.equal(unchanged.body.board.name, 'Grid protégée');

      // …et l'éditeur voit bien le rang dérivé « éditeur » à l'ouverture (lecture toujours ouverte).
      const opened = await bob.getBoard(created.body.board.id);
      assert.equal(opened.status, 200);
      assert.equal(opened.body.role, 'editeur');

      // Les préférences restent créateur-seul pour l'éditeur : drapeaux faux côté client.
      assert.equal(opened.body.canCustomizeThumbnail, false);
      assert.equal(opened.body.canViewHistory, false);
    } finally {
      await server.close();
    }
  });

  it('E01-REQ-08 HAPPY : éditeur connecté pose et modifie un élément d\'un board accessible — broadcast intact', async () => {
    const { server, alice, bob, carole } = await seededFresh();
    try {
      // carole est la créatrice ; alice (simple observatrice) écoute la room WS du board.
      const created = await carole.createBoard('Grid ouvert');
      const boardId = created.body.board.id as string;

      const observer = newClient(server.baseURL); // membre authentifié tiers — spectateur de la diffusion.
      await observer.register('observer', 'motdepassevalide');
      const peerSocket = new WebSocket(`${server.wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, {
        headers: { Cookie: observer.cookieHeader as string },
      });
      const inbox: Array<Record<string, unknown>> = [];
      peerSocket.on('message', (data) => {
        try { inbox.push(JSON.parse(String(data)) as Record<string, unknown>); } catch { /* ignoré */ }
      });
      await new Promise<void>((resolve, reject) => {
        peerSocket.once('open', () => resolve());
        peerSocket.once('error', (err) => reject(err));
      });

      // bob — non-propriétaire authentifié = rang éditeur dérivé de sa session : POSAGE autorisé.
      const placed = await bob.createElement(boardId, { type: 'text', x: 0, y: 0 });
      assert.equal(placed.status, 201);
      const elementId = placed.body.element.id as string;

      // Broadcast temps réel INCHANGÉ (INV-4 / REQ-09a) : l'observatrice reçoit la mutation.
      const createdChange = await waitFor(() => {
        const index = inbox.findIndex((message) => message.type === 'resource.changed');
        return index >= 0 ? inbox.splice(index, 1)[0] : undefined;
      }, "motif resource.changed (created)");
      assert.equal(createdChange.action, 'created');

      // MODIFICATION d'un élément existant du board accessible — également autorisée pour l'éditeur.
      const patched = await bob.patchElement(elementId, { x: 32, y: 16 });
      assert.equal(patched.status, 200);
      const updatedChange = await waitFor(() => {
        const index = inbox.findIndex((message) => message.type === 'resource.changed');
        return index >= 0 ? inbox.splice(index, 1)[0] : undefined;
      }, "motif resource.changed (updated)");
      assert.equal(updatedChange.action, 'updated');

      // L'effet est persisté et relisible par la créatrice.
      const listed = await carole.listElements(boardId);
      assert.ok(listed.body.elements.some((e: { id: string }) => e.id === elementId));

      peerSocket.close();
    } finally {
      await server.close();
    }
  });

  it('E01-REQ-08b : mutation SANS session → 401 « Non authentifié. », état inchangé', async () => {
    const { server, carole } = await seededFresh();
    try {
      const created = await carole.createBoard('Grid sans visiteur');

      // Cookie absent — renommage ET posage d'éléments refusés par la convention 401 existante.
      const anonymous = newClient(server.baseURL); // aucune inscription : cookie jar vide.
      const renameAnon = await anonymous.renameBoard(created.body.board.id, 'Piraté');
      assert.equal(renameAnon.status, 401);
      assert.deepEqual(renameAnon.body, NOT_AUTHENTICATED);

      const elementAnon = await anonymous.createElement(created.body.board.id, { type: 'text', x: 1, y: 2 });
      assert.equal(elementAnon.status, 401);
      assert.deepEqual(elementAnon.body, NOT_AUTHENTICATED);

      // État inchangé : nom d'origine et board strictement vide.
      const fetched = await carole.getBoard(created.body.board.id);
      assert.equal(fetched.body.board.name, 'Grid sans visiteur');
      const listed = await carole.listElements(created.body.board.id);
      assert.deepEqual(listed.body.elements, []);

      // Cookie expiré/invalide : même convention 401 (la résolution de session rejette le jeton inconnu
      // — pas de second mécanisme d'authentification).
      const stale = await fetch(`${server.baseURL}/api/boards/${created.body.board.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: 'sid=jeton-invalide-expire' },
        body: JSON.stringify({ name: 'Piraté' }),
      });
      assert.equal(stale.status, 401);
    } finally {
      await server.close();
    }
  });

  it('INV-3 / E01-REQ-07b : la créatrice non-admin reste refusée nommément sur les routes de gouvernance', async () => {
    const { server, alice, carole } = await seededFresh();
    try {
      // La créatrice d'un board ne tient AUCUN pouvoir administratif (INV-3 — gardes S1 inchangées).
      const created = await carole.createBoard('Grid de la créatrice');

      const list = await carole.request('GET', '/admin/users');
      assert.equal(list.status, 403);
      assert.deepEqual(list.body, { error: ADMIN_DENIAL });

      // Cible par pseudo comme partout — y compris pour viser son propre rang.
      const promoteSelf = await carole.request('PATCH', '/admin/users/carole', { isAdmin: true });
      assert.equal(promoteSelf.status, 403);
      assert.deepEqual(promoteSelf.body, { error: ADMIN_DENIAL });

      // État inchangé : les autres comptes restent non-admins (la liste d'alice exclut SOI-MÊME —
      // décision demandeur 2026-12-12 — son rang se vérifie via /me).
      const users = await alice.request('GET', '/admin/users');
      assert.deepEqual(users.body.users.map((u: { isAdmin: boolean }) => u.isAdmin), [false, false]);
      assert.equal((await alice.me()).body.user.isAdmin, true);
    } finally {
      await server.close();
    }
  });
});

/** Attente active d'un motif — les messages WS arrivent hors contrôle du test (même sort que realtime.test.ts). */
async function waitFor<T>(fn: () => T | undefined | false, what: string): Promise<T> {
  const deadline = Date.now() + 3000;
  for (;;) {
    const value = fn();
    if (value) return value as T;
    if (Date.now() > deadline) throw new Error(`Timeout en attendant : ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

