import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newClient, startTestServer, type TestServer } from './helpers';
import type { ImageSearchProvider, ImageSearchResult, ImageStore } from '../images';

/**
 * Cas de la matrice E02 : TXT-1, SHP-1, IMG-1, LCK-1, INV-2, ELN-1, BRD-3.
 * La recherche d'images est testée via des fournisseurs bouchonnés injectés —
 * aucune requête réseau réelle n'est émise.
 */

const STUB_HITS: ImageSearchResult[] = [
  { id: 'h1', url: 'https://cdn.example/big-1.jpg', previewUrl: 'https://cdn.example/prev-1.jpg', sourcePage: null, width: 800, height: 600 },
  { id: 'h2', url: 'https://cdn.example/big-2.jpg', previewUrl: null, sourcePage: null, width: null, height: null },
];

const okProvider: ImageSearchProvider = { search: async () => STUB_HITS };
const brokenProvider: ImageSearchProvider = {
  search: async () => {
    throw new Error('fournisseur HS');
  },
};

const emptyProvider: ImageSearchProvider = { search: async () => [] };

/** Store bouchonné (retravail F9a) : simule le téléchargement au posage sans réseau. */
function fakeStore(): ImageStore & { calls: string[]; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-assets-test-'));
  return {
    dir,
    calls: [],
    async storeExternal(url: string) {
      this.calls.push(url);
      // Miroir de createImageStore : écrit sous <assetDir>/images (montage /assets).
      const name = `asset-${this.calls.length}.jpg`;
      fs.mkdirSync(path.join(dir, 'images'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'images', name), Buffer.from('fake-image-bytes'));
      return `/assets/images/${name}`;
    },
  };
}

const brokenStore: ImageStore = {
  storeExternal: async () => {
    throw new Error('Image trop lourde.');
  },
};

/** Un serveur de test avec deux comptes (A pose, B tente) et un board partagé. */
interface Fixture {
  alice: ReturnType<typeof newClient>;
  bob: ReturnType<typeof newClient>;
  boardId: string;
}

async function loginFixture(server: TestServer, pseudoA: string, pseudoB: string): Promise<Fixture> {
  const alice = newClient(server.baseURL);
  await alice.register(pseudoA, 'motdepassevalide');
  const bob = newClient(server.baseURL);
  await bob.register(pseudoB, 'motdepassevalide');
  const board = await alice.createBoard(`Grid ${pseudoA}-${pseudoB}`);
  return { alice, bob, boardId: board.body.board.id };
}

describe('Éléments — matrice E02 (API)', () => {
  let server: TestServer;
  let assetStore: ReturnType<typeof fakeStore>;
  let heavyServer: TestServer;
  let brokenServer: TestServer;
  let emptyServer: TestServer;
  let unconfiguredServer: TestServer;

  before(async () => {
    assetStore = fakeStore();
    // Le service /assets pointe sur le répertoire écrit par le store bouchonné.
    server = await startTestServer(60_000, {
      imageSearch: okProvider,
      imageStore: assetStore,
      assetDir: assetStore.dir,
    });
    heavyServer = await startTestServer(60_000, { imageStore: brokenStore });
    brokenServer = await startTestServer(60_000, { imageSearch: brokenProvider });
    emptyServer = await startTestServer(60_000, { imageSearch: emptyProvider });
    // Fournisseur absent (aucune clé PIXABAY_API_KEY) : injection explicite de null.
    unconfiguredServer = await startTestServer(60_000, { imageSearch: null });
  });

  after(async () => {
    await server.close();
    await heavyServer.close();
    await brokenServer.close();
    await emptyServer.close();
    await unconfiguredServer.close();
  });

  // ---------- TXT-1 : texte enrichi avec couleurs ----------

  it('TXT-1 : création d\'un texte coloré, puis édition et persistance', async () => {
    const f = await loginFixture(server, 'gina', 'hugo');

    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 120, y: 80, payload: { color: '#e03131' } });
    assert.equal(created.status, 201);
    assert.equal(created.body.element.type, 'text');
    assert.deepEqual(created.body.element.payload.color, '#e03131', 'couleur demandée conservée');

    const edited = await f.alice.patchElement(created.body.element.id, { payload: { content: 'Lundi — Alice' } });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.element.payload.content, 'Lundi — Alice', 'saisie persistée');

    // Relu dans la liste : l'état survit à une nouvelle lecture (rechargement).
    const list = await f.bob.listElements(f.boardId);
    assert.equal(list.status, 200);
    const text = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
    assert.equal(text.payload.content, 'Lundi — Alice');
    assert.deepEqual(text.payload.color, '#e03131');
  });

  it('TXT-1 : couleur invalide refusée', async () => {
    const f = await loginFixture(server, 'ike', 'jane');
    const bad = await f.alice.createElement(f.boardId, { type: 'text', x: 0, y: 0, payload: { color: 'rouge' } });
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /couleur/i);

    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 10, y: 10 });
    const patch = await f.alice.patchElement(created.body.element.id, { payload: { color: '#GGGGGG' } });
    assert.equal(patch.status, 400);
  });

  it('TXT-1 : saisie vide — le serveur accepte la création puis autorise la suppression (aucun fantôme côté client)', async () => {
    const f = await loginFixture(server, 'kate', 'leo');
    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 5, y: 5 }); // content '' par défaut
    assert.equal(created.status, 201);
    const removed = await f.alice.deleteElement(created.body.element.id);
    assert.equal(removed.status, 204);
    const list = await f.alice.listElements(f.boardId);
    assert.deepEqual(list.body.elements, [], 'plus aucun élément : rien de fantôme créé');
  });

  // ---------- SHP-1 : formes posées ----------

  it('SHP-1 : rectangle et ellipse avec tailles par défaut', async () => {
    const f = await loginFixture(server, 'mia', 'noe');
    const rect = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle' } });
    assert.equal(rect.status, 201);
    assert.deepEqual([rect.body.element.w, rect.body.element.h], [180, 120]);

    const ell = await f.alice.createElement(f.boardId, { type: 'shape', x: 300.5, y: -40.25, payload: { shape: 'ellipse' } });
    assert.deepEqual([ell.body.element.w, ell.body.element.h], [150, 150]);
    assert.equal(ell.body.element.x, 300.5, 'position monde exacte');
  });

  it('REQ-05 : les 7 kinds du popover sont acceptés avec leurs tailles par défaut', async () => {
    const f = await loginFixture(server, 'vera', 'hugo');
    const expected: Array<[string, number, number]> = [
      ['rectangle', 180, 120], // gelés E02 — réaffirmés ici avec les nouveaux kinds
      ['rounded-square', 150, 150],
      ['ellipse', 150, 150],
      ['diamond', 170, 170],
      ['star', 160, 160],
      ['triangle', 170, 150],
      ['callout', 200, 140],
    ];
    for (const [shape, w, h] of expected) {
      const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape } });
      assert.equal(created.status, 201, `${shape} acceptée`);
      assert.deepEqual([created.body.element.w, created.body.element.h], [w, h], `défauts de ${shape}`);
    }
  });

  it('REQ-06/REQ-07 : le tracé persiste ses w/h au POST ; content de forme ADDITIF via POST puis PATCH', async () => {
    const f = await loginFixture(server, 'yvonn', 'zack');
    // Tracé drag-to-size : ~300×150 monde — coordonnées et dimensions persistées exactement.
    const traced = await f.alice.createElement(f.boardId, { type: 'shape', x: 42.5, y: -77.25, w: 300, h: 150, payload: { shape: 'rectangle', color: '#ffffff' } });
    assert.equal(traced.status, 201);
    assert.deepEqual([traced.body.element.w, traced.body.element.h], [300, 150]);
    assert.equal(traced.body.element.x, 42.5);

    // Édition centrale : content porté dès la pose, puis mis à jour par PATCH (charge additive).
    const withText = await f.alice.createElement(f.boardId, { type: 'shape', x: 10, y: 10, payload: { shape: 'callout', color: '#ffffff', content: 'Lundi' } });
    assert.equal(withText.status, 201);
    assert.equal(withText.body.element.payload.content, 'Lundi');
    const patched = await f.alice.patchElement(withText.body.element.id, { payload: { content: 'Mardi' } });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.element.payload.content, 'Mardi', 'texte de forme persisté par PATCH');

    // Rechargement : le contenu survit (liste).
    const list = await f.alice.listElements(f.boardId);
    const shape = list.body.elements.find((el: { id: string }) => el.id === withText.body.element.id);
    assert.equal(shape.payload.content, 'Mardi');
  });

  // ---------- Pense-bête (REQ-09..REQ-11) : type additif « sticky » ----------

  it('REQ-09/REQ-10 : pense-bête POST sans w/h → carré par défaut 200×200, type restitué à l\'identique', async () => {
    const f = await loginFixture(server, 'wren', 'nolann');
    const created = await f.alice.createElement(f.boardId, { type: 'sticky', x: 64.5, y: -12.25, payload: { color: '#ffe066' } });
    assert.equal(created.status, 201);
    assert.equal(created.body.element.type, 'sticky');
    assert.deepEqual([created.body.element.w, created.body.element.h], [200, 200], 'gabarit carré par défaut du pense-bête (bornes clampDim 16–4096)');
    assert.equal(created.body.element.x, 64.5);
    // Dimensions fournies au POST : conservées comme les formes tracées (clamp serveur).
    const sized = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, w: 240, h: 260 });
    assert.deepEqual([sized.body.element.w, sized.body.element.h], [240, 260]);
  });

  it('REQ-09 : couleurs et textes persistés à l\'identique (POST puis PATCH), relus deux fois', async () => {
    const f = await loginFixture(server, 'zara', 'ivo');
    // Deux stickies de DEUX couleurs avec textes — la charge additive couleur + content.
    const jaune = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, payload: { color: '#fff7ad', content: 'Mission lundi' } });
    assert.equal(jaune.status, 201);
    assert.deepEqual(jaune.body.element.payload.color, '#fff7ad');
    assert.equal(jaune.body.element.payload.content, 'Mission lundi');

    const rose = await f.alice.createElement(f.boardId, { type: 'sticky', x: 300, y: 0, payload: { color: '#ffc9de' } });
    const edite = await f.bob.patchElement(rose.body.element.id, { payload: { content: 'Retour client' } }); // tout membre édite (ELN-1)
    assert.equal(edite.status, 200);
    assert.equal(edite.body.element.payload.content, 'Retour client', 'saisie persistée par la charge additive');
    assert.deepEqual(edite.body.element.payload.color, '#ffc9de', 'la couleur stockée survit au PATCH de texte');

    // « Rechargement » ×2 puis relecture : types, couleurs et textes à l'identique (REQ-09).
    for (let reload = 0; reload < 2; reload += 1) {
      const list = await f.bob.listElements(f.boardId);
      assert.equal(list.status, 200);
      type ReloadedEl = { id: string; type: string; payload: { color?: string; content?: string } };
      const byId = new Map<string, ReloadedEl>(list.body.elements.map((el: ReloadedEl) => [el.id, el]));
      assert.equal(byId.get(jaune.body.element.id)!.type, 'sticky');
      assert.deepEqual(byId.get(jaune.body.element.id)!.payload.color, '#fff7ad');
      assert.equal(byId.get(jaune.body.element.id)!.payload.content, 'Mission lundi');
      assert.equal(byId.get(rose.body.element.id)!.type, 'sticky');
      assert.deepEqual(byId.get(rose.body.element.id)!.payload.color, '#ffc9de');
      assert.equal(byId.get(rose.body.element.id)!.payload.content, edite.body.element.payload.content);
    }
  });

  it('Pense-bête : couleur invalide refusée — nommément comme pour tout type', async () => {
    const f = await loginFixture(server, 'maelle', 'gaspard');
    const bad = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, payload: { color: 'jaune' } });
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /couleur/i);
  });

  it('« content » ne reste pas la propriété des textes/formes/pense-bêtes — l\'image est toujours refusée nommément', async () => {
    // Serveur ISOLÉ avec son propre store bouchonné : ce cas touche le téléchargement d'image et
    // ne doit pas polluer les assertions « téléchargement unique » du fixture partagé (CAP-2/F9a).
    const isolatedStore = fakeStore();
    const isolated = await startTestServer(60_000, { imageSearch: okProvider, imageStore: isolatedStore });
    try {
      const client = newClient(isolated.baseURL);
      await client.register('cloe', 'motdepassevalide');
      await client.register('djibril', 'motdepassevalide');
      const board = await client.createBoard('Grid content refusé');
      const boardId = board.body.board.id;

      const image = await client.createElement(boardId, { type: 'image', x: 0, y: 0, payload: { url: 'https://cdn.example/x.jpg' } });
      assert.equal(image.status, 201);
      const refused = await client.patchElement(image.body.element.id, { payload: { content: 'piraté' } });
      assert.equal(refused.status, 400, 'charge additive toujours refusée sur l\'image — garde nommée inchangée');
      assert.match(refused.body.error, /content/i);

      // Et côté POST : la création d'image ne porte pas content.
      const refusedPost = await client.createElement(boardId, { type: 'image', x: 0, y: 0, payload: { url: 'https://cdn.example/y.jpg', content: 'piraté' } });
      assert.equal(refusedPost.status, 400);
      assert.match(refusedPost.body.error, /content/i);
    } finally {
      await isolated.close();
    }
  });

  it('SHP-1 : forme inconnue ou position absente refusées — nommément, même pour les kinds étendus', async () => {
    const f = await loginFixture(server, 'omar', 'paul');
    // « triangle » était l'exemple d'invalide avant REQ-05 ; un kind réellement inconnu prend le relais.
    const badShape = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'hexagone' } });
    assert.equal(badShape.status, 400);
    assert.match(badShape.body.error, /forme/i);

    const noPos = await f.alice.createElement(f.boardId, { type: 'shape', payload: { shape: 'rectangle' } });
    assert.equal(noPos.status, 400);
    assert.match(noPos.body.error, /position/i);
  });

  // ---------- IMG-1 : recherche d'images (couture fournisseur) ----------

  it('IMG-1 : résultats normalisés renvoyés par la route de recherche', async () => {
    const f = await loginFixture(server, 'quinn', 'ruth');
    const res = await f.alice.searchImages('semaine');
    assert.equal(res.status, 200);
    assert.equal(res.body.results.length, 2);
    assert.ok(res.body.results[0].url.startsWith('http'));

    // Requête vide refusée — aucune recherche émise.
    const empty = await f.alice.searchImages('');
    assert.equal(empty.status, 400);
  });

  it('IMG-1 : fournisseur en échec → erreur claire 502, board inchangé', async () => {
    const brokenClient = newClient(brokenServer.baseURL);
    await brokenClient.register('sam', 'motdepassevalide');
    const res = await brokenClient.searchImages('n' + 'importe quoi'.repeat(3));
    assert.equal(res.status, 502);
    assert.match(res.body.error, /indisponible/i);

    // Rien n'a bougé côté board.
    const board = await brokenClient.createBoard('Grid intacte');
    const list = await brokenClient.listElements(board.body.board.id);
    assert.deepEqual(list.body.elements, []);
  });

  it('IMG-1 : fournisseur non configuré → message de configuration clair (désactivation propre)', async () => {
    const client = newClient(unconfiguredServer.baseURL);
    await client.register('tess', 'motdepassevalide');
    const res = await client.searchImages('logo');
    assert.equal(res.status, 503);
    assert.match(res.body.error, /PIXABAY_API_KEY/);
  });

  it('IMG-1 : résultat vide → liste vide propre (le panneau affiche « aucun résultat »)', async () => {
    const client = newClient(emptyServer.baseURL);
    await client.register('uma', 'motdepassevalide');
    const res = await client.searchImages('zrqufzkdqjflzkdf'); // requête sans aucun hit
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.results, []);
  });

  it('IMG-1 : recherche non authentifiée refusée', async () => {
    const anon = newClient(server.baseURL);
    const res = await anon.searchImages('test');
    assert.equal(res.status, 401);
  });

  // ---------- IMG-1 / CAP-2 : élément image persisté côté outil (retravail F9a) ----------

  it('CAP-2/F9a : l\'image posée est téléchargée au posage ; le board ne référence plus qu\'un chemin local, relu à la relecture', async () => {
    const f = await loginFixture(server, 'jules', 'kira');
    const created = await f.alice.createElement(f.boardId, {
      type: 'image',
      x: 20,
      y: 30,
      w: 240,
      h: 180,
      payload: { url: 'https://cdn.pixabay.example/photo_640.jpg', width: 640, height: 480 },
    });
    assert.equal(created.status, 201);
    assert.ok(
      created.body.element.payload.url.startsWith('/assets/images/'),
      `payload.url local attendu, reçu ${created.body.element.payload.url}`,
    );
    assert.deepEqual(assetStore.calls, ['https://cdn.pixabay.example/photo_640.jpg'], 'téléchargement unique au posage');

    // « Rechargement » : la relecture renvoie le chemin local — survit aux URLs éphémères du fournisseur.
    const list = await f.bob.listElements(f.boardId);
    assert.equal(list.body.elements[0].payload.url, created.body.element.payload.url);

    // Le fichier servi sous /assets existe réellement côté outil.
    const served = await fetch(`${server.baseURL}${created.body.element.payload.url}`);
    assert.equal(served.status, 200);
    assert.equal(await served.text(), 'fake-image-bytes');
  });

  it('CAP-2 : URL d\'image invalide refusée avant téléchargement ; store en échec → 502 propre sans élément créé', async () => {
    const f = await loginFixture(server, 'loris', 'sven');
    const bad = await f.alice.createElement(f.boardId, { type: 'image', x: 0, y: 0, payload: { url: 'javascript:alert(1)' } });
    assert.equal(bad.status, 400);

    const heavyClient = newClient(heavyServer.baseURL);
    await heavyClient.register('tara', 'motdepassevalide');
    const board = await heavyClient.createBoard('Grid lourde');
    const refused = await heavyClient.createElement(board.body.board.id, { type: 'image', x: 0, y: 0, payload: { url: 'https://x.example/a.jpg' } });
    assert.equal(refused.status, 502);
    assert.match(refused.body.error, /trop lourde/i);
    const list = await heavyClient.listElements(board.body.board.id);
    assert.deepEqual(list.body.elements, [], 'rien de fantôme créé sur échec');

    // Posage d'image alors que le stockage est désactivé : message clair, 503.
    const noStoreServer = await startTestServer(60_000, { imageStore: null });
    try {
      const client = newClient(noStoreServer.baseURL);
      await client.register('uni', 'motdepassevalide');
      const b = await client.createBoard('Grid sans store');
      const res = await client.createElement(b.body.board.id, { type: 'image', x: 0, y: 0, payload: { url: 'https://x.example/a.jpg' } });
      assert.equal(res.status, 503);
    } finally {
      await noStoreServer.close();
    }
  });

  // ---------- LCK-1 : verrou simple ----------

  it('LCK-1 : verrou simple posé avec poseur identifié ; levable par un autre membre', async () => {
    const f = await loginFixture(server, 'victor', 'wendy');
    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 0, y: 0 });
    const id = created.body.element.id;

    const locked = await f.alice.patchElement(id, { lockLevel: 'simple' });
    assert.equal(locked.status, 200);
    assert.equal(locked.body.element.lockLevel, 'simple');
    assert.equal(locked.body.element.lockedBy, 'victor', 'poseur identifié (LCK-1 / INV-2 « affiche qui »)');

    // Un autre membre peut lever le verrou simple.
    const unlocked = await f.bob.patchElement(id, { lockLevel: 'none' });
    assert.equal(unlocked.status, 200);
    assert.equal(unlocked.body.element.lockedBy, null);
  });

  it('LCK-1 : niveau de verrou invalide refusé', async () => {
    const f = await loginFixture(server, 'yuri', 'zoe');
    const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'diamond' } });
    const bad = await f.alice.patchElement(created.body.element.id, { lockLevel: 'secret' });
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /verrou/i);
  });

  // ---------- INV-2 : verrou protégé (refus serveur, poseur nommé) ----------

  it('INV-2 : déplacement, édition et suppression d\'un élément protégé refusés à un autre membre', async () => {
    const f = await loginFixture(server, 'alice-protege', 'bob-intrus');
    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 10, y: 20 });
    const id = created.body.element.id;
    const protect = await f.alice.patchElement(id, { lockLevel: 'protected' });
    assert.equal(protect.status, 200);

    // Membre B tente tout — refus serveur (y compris hors UI), poseur nommé.
    // F13 : la tentative de LEVER le verrou protégé est le cœur d'INV-2 — testée explicitement.
    for (const patch of [{ x: 999, y: 999 }, { payload: { content: 'piraté' } }, { lockLevel: 'none' }, { lockLevel: 'simple' }]) {
      const refused = await f.bob.patchElement(id, patch);
      assert.equal(refused.status, 403);
      assert.match(refused.body.error, /alice-protege/, 'le refus nomme le poseur');
      assert.equal(refused.body.lockedBy, 'alice-protege');
    }
    const deleteRefused = await f.bob.deleteElement(id);
    assert.equal(deleteRefused.status, 403);
    assert.match(deleteRefused.body.error, /alice-protege/);

    // L'élément est inchangé côté serveur — verrou toujours protégé.
    const list = await f.alice.listElements(f.boardId);
    const el = list.body.elements.find((e: { id: string }) => e.id === id);
    assert.deepEqual([el.x, el.y], [10, 20]);
    assert.equal(el.payload.content, '');
    assert.equal(el.lockLevel, 'protected', 'le verrou protégé survit aux tentatives de B');

    // Le poseur, lui, reste maître de son bloc (lecture retenue du bloc gelé — UJ-A/UJ-C).
    const mine = await f.alice.patchElement(id, { lockLevel: 'none' });
    assert.equal(mine.status, 200);
  });

  // ---------- ELN-1 : déplacement et persistance exacts ----------

  it('ELN-1 : position monde mise à jour exactement, quel que soit le viewport', async () => {
    const f = await loginFixture(server, 'carl', 'dora');
    const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle' } });
    const id = created.body.element.id;

    const moved = await f.bob.patchElement(id, { x: 57.5, y: -3.25 }); // tout membre édite (pas de restriction par board)
    assert.equal(moved.status, 200);
    assert.deepEqual([moved.body.element.x, moved.body.element.y], [57.5, -3.25]);

    const list = await f.alice.listElements(f.boardId); // « rechargement » : position identique relue
    const el = list.body.elements.find((e: { id: string }) => e.id === id);
    assert.deepEqual([el.x, el.y], [57.5, -3.25]);

    const badMove = await f.alice.patchElement(id, { x: 'ici', y: 0 });
    assert.equal(badMove.status, 400);
  });

  // ---------- BRD-3 : board inexistant ----------

  it('BRD-3 : créer ou lire des éléments d\'un board inexistant → 404 propre, aucun orphelin', async () => {
    const f = await loginFixture(server, 'eli', 'freud');
    const created = await f.alice.createElement('board-inexistant', { type: 'text', x: 0, y: 0 });
    assert.equal(created.status, 404);
    assert.match(created.body.error, /introuvable/i);

    const listed = await f.alice.listElements('board-inexistant');
    assert.equal(listed.status, 404);
  });

  // ---------- EMO : panneau Émojis OpenMoji (story REQ-13..REQ-15) — type 'emoji' + allowlist ----------

  /** Un id réel du jeu embarqué — lu dans l'index produit par scripts/fetch-openmoji.mjs ; le ☀️
   *  « 2600 » sert de cas nominal, la présence de l'index est couverte en statique plus bas. */
  const EMOJI_FIXTURE = '2600.svg';

  it('EMO-1 : émoji posé d\'un clic — gabarit ~120×120 par défaut, payload restitué à l\'identique au rechargement ×2', async () => {
    const f = await loginFixture(server, 'lea', 'mortimer');

    const created = await f.alice.createElement(f.boardId, { type: 'emoji', x: 300, y: 140, payload: { emoji: EMOJI_FIXTURE } });
    assert.equal(created.status, 201);
    assert.equal(created.body.element.type, 'emoji');
    assert.deepEqual(created.body.element.payload.emoji, EMOJI_FIXTURE, 'visuel OpenMoji conservé tel quel');
    assert.equal(created.body.element.w, 120, 'gabarit par défaut ~120×120 comme les formes');
    assert.equal(created.body.element.h, 120);

    // Charge additive REQ-15 : rechargement ×2 et « session suivante » — relus à l'identique.
    for (const read of [1, 2]) {
      const listed = await f.alice.listElements(f.boardId);
      assert.equal(listed.status, 200, `relecture ${read}`);
      const emoji = listed.body.elements.find((el: { type: string }) => el.type === 'emoji');
      assert.ok(emoji, `émoji restitué à la relecture ${read}`);
      assert.deepEqual(emoji.payload.emoji, EMOJI_FIXTURE);
      assert.equal(emoji.w, 120);
      assert.equal(emoji.h, 120);
    }

    // w/h explicites clampés comme tout élément de board (bornes gelées 16–4096).
    const clamped = await f.alice.createElement(f.boardId, { type: 'emoji', x: 0, y: 0, w: 4, h: 99_999, payload: { emoji: EMOJI_FIXTURE } });
    assert.equal(clamped.status, 201);
    assert.deepEqual([clamped.body.element.w, clamped.body.element.h], [16, 4096]);
  });

  it('EMO-2 : payload invalide ou hors allowlist — refus nommé (INV-2), aucun élément créé', async () => {
    const f = await loginFixture(server, 'yaro', 'bela');

    // Payload absent → obligation { emoji } nommée.
    const missing = await f.alice.createElement(f.boardId, { type: 'emoji', x: 10, y: 10 });
    assert.equal(missing.status, 400);
    assert.match(missing.body.error, /émoji/i);

    // Visuel hors jeu (format hexadécimal valide mais absent de l'allowlist) → refus nommé « inconnu ».
    const unknown = await f.alice.createElement(f.boardId, { type: 'emoji', x: 10, y: 10, payload: { emoji: 'ABCDEF.svg' } });
    assert.equal(unknown.status, 400);
    assert.match(unknown.body.error, /inconnu/i);

    // Format de chemin (segments « .. ») refusé AVANT l'allowlist — jamais un chemin libre ;
    // les caractères hors hexadécimal tombent aussi dans ce premier garde-fou nommé.
    const traversal = await f.alice.createElement(f.boardId, { type: 'emoji', x: 10, y: 10, payload: { emoji: '../../secret.svg' } });
    assert.equal(traversal.status, 400);
    assert.match(traversal.body.error, /invalide/i);
    const junk = await f.alice.createElement(f.boardId, { type: 'emoji', x: 10, y: 10, payload: { emoji: 'AUCUN.svg' } });
    assert.equal(junk.status, 400);
    assert.match(junk.body.error, /invalide/i);

    // « content » et « url » restent étrangers à l'émoji — refus nommé comme pour tout autre type.
    const patched = await f.alice.createElement(f.boardId, { type: 'emoji', x: 10, y: 10, payload: { emoji: EMOJI_FIXTURE } });
    assert.equal(patched.status, 201);
    const contentPatch = await f.bob.patchElement(patched.body.element.id, { payload: { content: 'salut' } });
    assert.equal(contentPatch.status, 400);
    assert.match(contentPatch.body.error, /content/);

    // Aucun fantôme : le board ne contient que l'émoji légitime posé ci-dessus.
    const listed = await f.alice.listElements(f.boardId);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.elements.length, 1);
  });

  it('EMO-3 (REQ-14) : le visuel est servi same-origin sous /openmoji/ — zéro réseau externe pour la grille', async () => {
    const res = await fetch(`${server.baseURL}/openmoji/emoji/${EMOJI_FIXTURE}`);
    assert.equal(res.status, 200);
    assert.match(String(res.headers.get('content-type')), /svg/i);
    const body = await res.text();
    assert.ok(body.startsWith('<svg'), 'octets SVG du jeu embarqué, pas une page d’erreur SPA');

    // Un fichier hors dossier ne tombe jamais sur un octet arbitraire (allowlist côté route ;
    // ici le montage statique renvoie l'absence propre plutôt qu'un index HTML).
    const missing = await fetch(`${server.baseURL}/openmoji/emoji/AUCUN.svg`);
    assert.notEqual(missing.status, 200);
  });
});