import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newClient, startTestServer, type TestServer } from './helpers';
import type { ImageStore } from '../images';

/**
 * Cas de la matrice E02 : TXT-1, SHP-1, CAP-2/F9a (posage d'image local), LCK-1, INV-2, ELN-1, BRD-3.
 * B6 (REQ-16) : les tests de la recherche d'images (fournisseurs bouchonnés)
 * ont été supprimés avec la fonctionnalité ; le posage local reste couvert ici.
 */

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

  before(async () => {
    assetStore = fakeStore();
    // Le service /assets pointe sur le répertoire écrit par le store bouchonné.
    server = await startTestServer(60_000, {
      imageStore: assetStore,
      assetDir: assetStore.dir,
    });
    heavyServer = await startTestServer(60_000, { imageStore: brokenStore });
  });

  after(async () => {
    await server.close();
    await heavyServer.close();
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

  it("Retours 2026-12-13 (« Icône Type = grille Miro ») : les VINGT-SEPT kinds des captures sont acceptés avec leurs défauts ; le hors-set reste un refus NAMMÉ", async () => {
    const f = await loginFixture(server, 'axel', 'lara');
    // Les VINGT NOUVEAUX kinds des miro-menu-formes-* — défauts par kind (SHAPE_DEFAULTS serveur). Les 7 kinds
    // historiques sont couverts par les suites ci-dessus ; le PICKER client (grille « Autres formes ») ne pose QUE ce set.
    const expected: Array<[string, number, number]> = [
      ['card', 170, 130],
      ['text-block', 130, 150],
      ['document', 150, 180],
      ['note', 170, 130],
      ['parallelogram', 190, 130],
      ['arrow-right', 200, 120],
      ['arrow-left', 200, 120],
      ['double-arrow', 220, 90],
      ['pentagon', 170, 160],
      ['hexagon', 180, 150],
      ['octagon', 170, 170],
      ['table', 200, 140],
      ['trapezoid', 180, 130],
      ['burst', 170, 160],
      ['cross', 160, 150],
      ['cylinder', 150, 170],
      ['brace-left', 80, 200],
      ['brace-right', 80, 200],
      ['step', 200, 130],
      ['pentagon-arrow', 210, 130],
    ];
    for (const [shape, w, h] of expected) {
      const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape } });
      assert.equal(created.status, 201, `${shape} acceptée`);
      assert.deepEqual([created.body.element.w, created.body.element.h], [w, h], `défauts de ${shape}`);
    }

    // PATCH sur une forme EXISTANTE : un nouveau kind du set est accepté (chemin du sélecteur ▢ et grille).
    const rect = await f.alice.createElement(f.boardId, { type: 'shape', x: 900, y: 0, payload: { shape: 'rectangle' } });
    const patchedShape = await f.alice.patchElement(rect.body.element.id, { payload: { shape: 'pentagon-arrow' } });
    assert.equal(patchedShape.status, 200);
    assert.equal(patchedShape.body.element.payload.shape, 'pentagon-arrow');

    // Hors-set → refus NAMMÉ conservé (nom français « hexagone », id inventé) — payload inchangé au refus.
    for (const bogus of ['hexagone', 'triangle-vers-le-haut', '']) {
      const bad = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: bogus } });
      assert.equal(bad.status, 400, `« ${bogus} » refusé`);
      assert.match(bad.body.error, /forme/i);
    }
    const patchBogus = await f.alice.patchElement(rect.body.element.id, { payload: { shape: 'hexagone' } });
    assert.equal(patchBogus.status, 400);
    assert.match(patchBogus.body.error, /forme/i);
    // Aucune écriture partielle : la forme garde le kind validé au PATCH précédent.
    const still = await f.alice.listElements(f.boardId);
    type ShapeRow = { id: string; payload: { shape?: unknown } };
    assert.equal(still.body.elements.find((el: ShapeRow) => el.id === rect.body.element.id)!.payload.shape, 'pentagon-arrow');

    // Garde-fou PICKER 2026-12-13 : conversion d'un TEXTE SANS gabarit (w/h null — auto-largeur) vers « shape » :
    // la silhouette naît avec les tailles par défaut DU KIND posé (comme un POST de forme), jamais sans dimension.
    const bareText = await f.alice.createElement(f.boardId, { type: 'text', x: 2600, y: 0, payload: { content: 'Nu' } });
    assert.equal(bareText.body.element.w, null);
    const convertedBare = await f.alice.patchElement(bareText.body.element.id, {
      type: 'shape',
      payload: { shape: 'cylinder', color: '#ffffff' }, // corps EXACT du chemin barPickShape sticky/texte.
    });
    assert.equal(convertedBare.status, 200);
    assert.deepEqual([convertedBare.body.element.w, convertedBare.body.element.h], [150, 170], 'gabarit par défaut DU KIND posé');
    assert.equal(convertedBare.body.element.type, 'shape');
    assert.equal(convertedBare.body.element.payload.content, 'Nu', 'contenu porté à l’identique');

    // Garde PAR DIMENSION MANQUANTE (revue 2026-12-13) : une SEULE des deux dimensions fournie au body ne doit
    // jamais laisser l'autre côté null en base — chaque dimension manquante reçoit son défaut DU KIND posé.
    const bareText2 = await f.alice.createElement(f.boardId, { type: 'text', x: 3000, y: 0, payload: { content: 'Mi' } });
    assert.equal(bareText2.body.element.w, null);
    const halfW = await f.alice.patchElement(bareText2.body.element.id, {
      type: 'shape', w: 321, payload: { shape: 'brace-right', color: '#ffffff' },
    });
    assert.equal(halfW.status, 200);
    assert.deepEqual([halfW.body.element.w, halfW.body.element.h], [321, 200], 'w fourni conservé ; h NULL comblé par le défaut du kind');

    const bareText3 = await f.alice.createElement(f.boardId, { type: 'text', x: 3400, y: 0, payload: { content: 'Hm' } });
    const halfH = await f.alice.patchElement(bareText3.body.element.id, {
      type: 'shape', h: 77, payload: { shape: 'brace-left', color: '#ffffff' },
    });
    assert.equal(halfH.status, 200);
    assert.deepEqual([halfH.body.element.w, halfH.body.element.h], [80, 77], 'h fourni conservé ; w NULL comblé par le défaut du kind');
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
    const isolated = await startTestServer(60_000, { imageStore: isolatedStore });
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

  // B6 (REQ-16) : les cas « recherche d'images » ont été supprimés avec la fonctionnalité.

  // ---------- CAP-2 : élément image persisté côté outil (retravail F9a — BUG-03) ----------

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

  // ---------- epic-cadre (story 1) : type additif « frame » — cadre simple et titré (REQ-04..REQ-08) ----------

  it('CADRE-1 (REQ-04/REQ-05) : POST sans w/h → gabarit standard 960×540 ; tracé avec w/h → dimensions conservées', async () => {
    const f = await loginFixture(server, 'quinn', 'roma');

    // Clic seul (REQ-04) : cadre standard au point cliqué — coin haut-gauche = (x, y).
    const clicked = await f.alice.createElement(f.boardId, { type: 'frame', x: 12.5, y: -8.25 });
    assert.equal(clicked.status, 201);
    assert.equal(clicked.body.element.type, 'frame');
    assert.deepEqual([clicked.body.element.w, clicked.body.element.h], [960, 540], 'FRAME_DEFAULTS posé d un clic');
    assert.deepEqual([clicked.body.element.x, clicked.body.element.y], [12.5, -8.25]);

    // Tracé drag (REQ-05) : le rect normalisé du geste est porté tel quel par le POST.
    const traced = await f.alice.createElement(f.boardId, { type: 'frame', x: 42.5, y: -77.25, w: 320, h: 180 });
    assert.equal(traced.status, 201);
    assert.deepEqual([traced.body.element.w, traced.body.element.h], [320, 180], 'dimensions tracées conservées');

    // Bornes clampDim gelées comme tout élément de board.
    const clamped = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0, w: 4, h: 99_999 });
    assert.equal(clamped.status, 201);
    assert.deepEqual([clamped.body.element.w, clamped.body.element.h], [16, 4096]);
  });

  it('REQ-08 (INV-C1) : titre PATCHé trimé et persisté — rechargement identique ; title > 80 refusé par motif nommé', async () => {
    const f = await loginFixture(server, 'sylvain', 'tania');

    // Cadre posé SANS titre : absent du payload tant que l utilisateur n a pas titré (REQ-07).
    const created = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0 });
    assert.equal(created.status, 201);
    assert.equal(created.body.element.payload.title, undefined, 'pas de titre inventé à la pose');

    // Saisie + Entrée : PATCH payload.title — trimé côté serveur (borne dure du plan).
    const renamed = await f.bob.patchElement(created.body.element.id, { payload: { title: '  Sprint Q1  ' } });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.element.payload.title, 'Sprint Q1', 'titre trimé et restitué');

    // INV-C1 : position, taille et titre survivent au « rechargement » — relus deux fois à l identique.
    for (const read of [1, 2]) {
      const list = await f.alice.listElements(f.boardId);
      assert.equal(list.status, 200, `relecture ${read}`);
      const frame = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
      assert.ok(frame, 'cadre restitué au rechargement');
      assert.deepEqual([frame.w, frame.h], [960, 540]);
      assert.equal(frame.payload.title, 'Sprint Q1');
    }

    // Borne dure : > 80 caractères (trimés) → refus nommé ; le titre inchangé survit au refus.
    const tooLong = await f.alice.patchElement(created.body.element.id, { payload: { title: 'x'.repeat(81) } });
    assert.equal(tooLong.status, 400);
    assert.match(tooLong.body.error, /titre/i);

    // Champ réservé au type frame : un texte qui tente un title est refusé nommément.
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 5, y: 5 });
    const foreignTitle = await f.bob.patchElement(text.body.element.id, { payload: { title: 'hors cadre' } });
    assert.equal(foreignTitle.status, 400);
    assert.match(foreignTitle.body.error, /title/);

    // Le titre inchangé par les refus reste celui du PATCH réussi.
    const listed = await f.alice.listElements(f.boardId);
    const frame = listed.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
    assert.equal(frame.payload.title, 'Sprint Q1');
  });

  // ---------- epic-cadre story 3 : membre-ship payload.frameId (REQ-06/REQ-09..REQ-11) ----------

  it('BLK-SRV (REQ-06/REQ-09, INV-C1) : PATCH payload.frameId attache puis null détache — rechargement ×2 identique', async () => {
    const f = await loginFixture(server, 'uma', 'victeur');

    // Cadre + deux éléments : la pose du membre et celle du cadre (les attachements suivent côté client).
    const frame = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0, w: 400, h: 300 });
    assert.equal(frame.status, 201);
    const a = await f.alice.createElement(f.boardId, { type: 'shape', x: 20, y: 20, payload: { shape: 'rectangle' } });
    const b = await f.bob.createElement(f.boardId, { type: 'sticky', x: 100, y: 50, payload: { color: '#ffe066' } });

    // Attachement des DEUX membres (tout membre édite — ELN-1) : pointeur persisté sur l'élément.
    const attachA = await f.alice.patchElement(a.body.element.id, { payload: { frameId: frame.body.element.id } });
    assert.equal(attachA.status, 200);
    assert.equal(attachA.body.element.payload.frameId, frame.body.element.id);
    const attachB = await f.bob.patchElement(b.body.element.id, { payload: { frameId: frame.body.element.id } });
    assert.equal(attachB.status, 200);

    // INV-C1 : « rechargement » ×2 — les pointeurs et le reste du payload (shape/color) survivent intacts.
    for (const read of [1, 2]) {
      const list = await f.alice.listElements(f.boardId);
      assert.equal(list.status, 200, `relecture ${read}`);
      type Row = { id: string; payload: Record<string, unknown> };
      const byId = new Map<string, Row>(list.body.elements.map((el: Row) => [el.id, el]));
      assert.equal(byId.get(a.body.element.id)!.payload.frameId, frame.body.element.id);
      assert.deepEqual(byId.get(a.body.element.id)!.payload.shape, 'rectangle', 'charge additive préservée par l’attachement');
      assert.equal(byId.get(b.body.element.id)!.payload.frameId, frame.body.element.id);
    }

    // Détachement nommé : null retire le pointeur sans toucher au reste du payload.
    const detached = await f.alice.patchElement(a.body.element.id, { payload: { frameId: null } });
    assert.equal(detached.status, 200);
    assert.equal(detached.body.element.payload.frameId, null);
    const list = await f.bob.listElements(f.boardId);
    const backA = list.body.elements.find((el: { id: string }) => el.id === a.body.element.id);
    assert.equal(backA.payload.frameId, null);
  });

  // ---------- epic-cadre story 5 (REQ-15/REQ-16) : imbrication des cadres — la garde frame est levée ----------

  it('BLK-SRV (story 5 / REQ-15, INV-C1) : imbriquer un cadre dans un autre — PATCH + POST acceptés, rechargement ×2 identique', async () => {
    const f = await loginFixture(server, 'wally', 'xav');
    const outer = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0, w: 800, h: 600 });
    const inner = await f.alice.createElement(f.boardId, { type: 'frame', x: 50, y: 50, w: 200, h: 150, payload: { title: 'A4' } });

    // Le garde de forme « type frame → refus » est LEVÉ : le PATCH attache l'imbriqué comme n'importe quel membre.
    const nested = await f.alice.patchElement(inner.body.element.id, { payload: { frameId: outer.body.element.id } });
    assert.equal(nested.status, 200);
    assert.equal(nested.body.element.payload.frameId, outer.body.element.id);
    // Et la création directe avec rattachement passe pareil (POST porteur frame).
    const bornNested = await f.bob.createElement(f.boardId, { type: 'frame', x: 60, y: 60, payload: { frameId: outer.body.element.id } });
    assert.equal(bornNested.status, 201);
    assert.equal(bornNested.body.element.payload.frameId, outer.body.element.id);

    // INV-C1 — « rechargement » ×2 : rattachements ET charges additives (titre) restaurés à l'identique.
    for (const read of [1, 2]) {
      const list = await f.alice.listElements(f.boardId);
      assert.equal(list.status, 200, `relecture ${read}`);
      type Row = { id: string; payload: Record<string, unknown> };
      const byId = new Map<string, Row>(list.body.elements.map((el: Row) => [el.id, el]));
      assert.equal(byId.get(inner.body.element.id)!.payload.frameId, outer.body.element.id);
      assert.equal(byId.get(inner.body.element.id)!.payload.title, 'A4', 'titre préservé par l’imbrication');
      assert.equal(byId.get(bornNested.body.element.id)!.payload.frameId, outer.body.element.id);
    }

    // Détachement nommé inchangé sur un porteur frame (décision B — le glisser-sortir repose sur ce PATCH).
    const detached = await f.alice.patchElement(inner.body.element.id, { payload: { frameId: null } });
    assert.equal(detached.status, 200);
    assert.equal(detached.body.element.payload.frameId, null);
  });

  it('BLK-SRV (story 5 / REQ-15 ERROR_CASE) : cycle refusé — soi-même ou l’un de ses descendants, par erreur nommée', async () => {
    const f = await loginFixture(server, 'yuki', 'zorro');
    // Chaîne valide : a ⊃ b ⊃ c (deux PATCH d'imbrication, aucun cycle à ce stade).
    const a = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0 });
    const b = await f.bob.patchElement((await f.alice.createElement(f.boardId, { type: 'frame', x: 10, y: 10 })).body.element.id, {});
    const c = await f.alice.createElement(f.boardId, { type: 'frame', x: 20, y: 20 });
    assert.equal((await f.alice.patchElement(b.body.element.id, { payload: { frameId: a.body.element.id } })).status, 200);
    assert.equal((await f.alice.patchElement(c.body.element.id, { payload: { frameId: b.body.element.id } })).status, 200);

    // Un ANCIETRE se rattachant à son descendant fermerait la boucle → refus nommé « descendants ».
    const cycle = await f.bob.patchElement(a.body.element.id, { payload: { frameId: c.body.element.id } });
    assert.equal(cycle.status, 400);
    assert.match(cycle.body.error, /soi-même/i);
    assert.match(cycle.body.error, /descendants/i);

    // Le rattachement à SOI-MÊME est aussi refusé par la même erreur nommée.
    const self = await f.alice.patchElement(b.body.element.id, { payload: { frameId: b.body.element.id } });
    assert.equal(self.status, 400);
    assert.match(self.body.error, /soi-même/i);

    // Aucune mutation partielle : la chaîne intacte survit (a ⊃ b ⊃ c), relue identique.
    const list = await f.alice.listElements(f.boardId);
    type Row = { id: string; payload: Record<string, unknown> };
    const byId = new Map<string, Row>(list.body.elements.map((el: Row) => [el.id, el]));
    assert.equal(byId.get(b.body.element.id)!.payload.frameId, a.body.element.id);
    assert.equal(byId.get(c.body.element.id)!.payload.frameId, b.body.element.id);
    assert.equal(byId.get(a.body.element.id)!.payload.frameId, undefined, 'l’ancêtre n’a JAMAIS reçu de parent — la chaîne est restée intacte');
  });

  it('BLK-SRV (REQ-11) : cible inexistante / non-cadre / autre board — chacune par erreur nommée', async () => {
    const f = await loginFixture(server, 'yora', 'zeta');
    const otherBoard = await f.alice.createBoard('Grid du voisin');
    const otherFrame = await f.alice.createElement(otherBoard.body.board.id, { type: 'frame', x: 0, y: 0 });
    const plainText = await f.alice.createElement(f.boardId, { type: 'text', x: 5, y: 5 });
    const member = await f.bob.createElement(f.boardId, { type: 'shape', x: 20, y: 20, payload: { shape: 'ellipse' } });

    // Cible inexistante → « introuvable » nommé.
    const missing = await f.alice.patchElement(member.body.element.id, { payload: { frameId: 'cadre-qui-n-existe-pas' } });
    assert.equal(missing.status, 400);
    assert.match(missing.body.error, /introuvable/i);

    // Cible d'un autre élément non-frame → refus nommé ; le pointeur du membre reste absent.
    const notFrame = await f.alice.patchElement(member.body.element.id, { payload: { frameId: plainText.body.element.id } });
    assert.equal(notFrame.status, 400);
    assert.match(notFrame.body.error, /cadre/i);

    // Cadre d'un AUTRE board → refus nommé (jamais de pointeur croisé entre tableaux).
    const crossBoard = await f.alice.patchElement(member.body.element.id, { payload: { frameId: otherFrame.body.element.id } });
    assert.equal(crossBoard.status, 400);
    assert.match(crossBoard.body.error, /autre tableau/i);

    // Et même garde au POST direct : création avec frameId fantôme refusée, aucun élément créé.
    const ghostPost = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle', frameId: 'fantome' } });
    assert.equal(ghostPost.status, 400);
    // Forme invalide (vide ou nombre) → refus nommé de forme avant toute db.
    const badShapeValue = await f.alice.patchElement(member.body.element.id, { payload: { frameId: '' } });
    assert.equal(badShapeValue.status, 400);
    assert.match(badShapeValue.body.error, /frame cible invalide/i);

    // Aucun pointeur n'a rejoint le membre malgré trois refus.
    const list = await f.alice.listElements(f.boardId);
    const row = list.body.elements.find((el: { id: string }) => el.id === member.body.element.id);
    assert.equal(row.payload.frameId, undefined);
  });

  it('BLK-SRV (REQ-11) : la suppression d\'un cadre nettoie le frameId de ses membres — passe unique', async () => {
    const f = await loginFixture(server, 'alan', 'tura');
    const doomed = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0 });
    const keeper = await f.alice.createElement(f.boardId, { type: 'frame', x: 2000, y: 2000 });
    const m1 = await f.alice.createElement(f.boardId, { type: 'shape', x: 30, y: 30, payload: { shape: 'rectangle' } });
    const m2 = await f.bob.patchElement((await f.alice.createElement(f.boardId, { type: 'sticky', x: 60, y: 30 })).body.element.id, { payload: {} });

    // Deux membres pointent le cadre doomed ; keeper (second cadre) sert à prouver qu'un autre rattachement survit.
    await f.alice.patchElement(m1.body.element.id, { payload: { frameId: doomed.body.element.id } });
    await f.bob.patchElement(m2.body.element.id, { payload: { frameId: doomed.body.element.id } });

    // Un élément SANS frameId et keeper ne doivent pas être mutés par la passe. En revanche,
    // Story 5 (REQ-15) : un CADRE ENFANT pointant sur doomed doit aussi voir son frameId nettoyé
    // par la passe élargie — le filtre « type != frame » est levé.
    const childFrame = await f.alice.createElement(f.boardId, { type: 'frame', x: 40, y: 60 });
    await f.bob.patchElement(childFrame.body.element.id, { payload: { frameId: doomed.body.element.id } });

    const stranger = await f.alice.createElement(f.boardId, { type: 'text', x: 90, y: 30 });

    const removed = await f.alice.deleteElement(doomed.body.element.id);
    assert.equal(removed.status, 204);

    // Relu : plus AUCUN pointeur vers le cadre supprimé — les payloads des membres gardent leur charge.
    const list = await f.alice.listElements(f.boardId);
    type Row = { id: string; payload: Record<string, unknown> };
    for (const id of [m1.body.element.id, m2.body.element.id]) {
      const row = list.body.elements.find((el: Row) => el.id === id)!;
      assert.equal(row.payload.frameId, undefined, `frameId nettoyé sur ${id}`);
    }
    // Charges additives intactes après nettoyage.
    assert.deepEqual(list.body.elements.find((el: Row) => el.id === m1.body.element.id)!.payload.shape, 'rectangle');
    const strangerRow = list.body.elements.find((el: Row) => el.id === stranger.body.element.id)!;
    assert.equal(strangerRow.payload.frameId, undefined);

    // Story 5 — le frame enfant est LIBÉRÉ sans perte : sa ligne SURVIT à sa position d'origine,
    // simplement détaché (cadres de premier niveau rechargés comme tout élément libéré).
    const childRow = list.body.elements.find((el: Row) => el.id === childFrame.body.element.id)!;
    assert.ok(childRow, 'le cadre enfant survit à la suppression du parent — libération, pas cascade destructive');
    assert.equal(childRow.payload.frameId, undefined, 'frameId de l’enfant nettoyé par la passe élargie');

    // Après nettoyage, un NOUVEAU rattachement à keeper persiste — la passe de suppression n'a rien cassé du chemin d'attachement.
    await f.alice.patchElement(m1.body.element.id, { payload: { frameId: keeper.body.element.id } });
    const afterReattach = await f.bob.listElements(f.boardId);
    assert.equal(afterReattach.body.elements.find((el: Row) => el.id === m1.body.element.id)?.payload.frameId, keeper.body.element.id);
  });

  // ---------- Story « Le lettrage » (REQ-11/REQ-12/REQ-13) : fontSize sur les trois types porte-uses + fontFamily allowlist ----------

  /** Relit le payload serveur d'un élément par id — vérification de la persistance réelle. */
  async function serverPayload(client: ReturnType<typeof newClient>, boardId: string, elementId: string): Promise<Record<string, unknown>> {
    const list = await client.listElements(boardId);
    assert.equal(list.status, 200);
    return (list.body.elements.find((el: { id: string }) => el.id === elementId)?.payload ?? {}) as Record<string, unknown>;
  }

  it('REQ-11 : fontSize accepté sur forme ET post-it comme sur le texte — valeur persistée et relue', async () => {
    const f = await loginFixture(server, 'livia', 'marc');
    const shape = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle' } });
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 260, y: 0, payload: { color: '#fff7ad' } });

    for (const created of [shape.body.element, sticky.body.element]) {
      const patched = await f.bob.patchElement(created.id, { payload: { fontSize: 32 } });
      assert.equal(patched.status, 200, `${created.type} : taille acceptée`);
      assert.deepEqual((await serverPayload(f.alice, f.boardId, created.id)).fontSize, 32, 'persistée puis relue');
    }

    // Le texte garde son chemin historique inchangé (clamp identique).
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 500, y: 0 });
    const patchedText = await f.bob.patchElement(text.body.element.id, { payload: { fontSize: 24 } });
    assert.equal(patchedText.status, 200);
    assert.deepEqual((await serverPayload(f.alice, f.boardId, text.body.element.id)).fontSize, 24);
  });

  it('REQ-11 EDGE_CLAMP : preset 4 accepté, hors bornes 2→4 et 99→96 sur sticky ET shape ; hors numérique = refus nommé conservé', async () => {
    const f = await loginFixture(server, 'noa', 'opal');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, payload: { color: '#fff7ad' } });
    const shape = await f.alice.createElement(f.boardId, { type: 'shape', x: 260, y: 0, payload: { shape: 'ellipse' } });

    for (const created of [sticky.body.element, shape.body.element]) {
      const exactMin = await f.bob.patchElement(created.id, { payload: { fontSize: 4 } });
      assert.equal(exactMin.status, 200, `${created.type} : preset 4 accepté sans clamp`);
      assert.deepEqual((await serverPayload(f.alice, f.boardId, created.id)).fontSize, 4, 'taille 4 persistée');
      const under = await f.bob.patchElement(created.id, { payload: { fontSize: 2 } });
      assert.equal(under.status, 200, `${created.type} : bornée au plancher`);
      assert.deepEqual((await serverPayload(f.alice, f.boardId, created.id)).fontSize, 4, 'plancher 4 aligné preset taille 4');
      const over = await f.bob.patchElement(created.id, { payload: { fontSize: 99 } });
      assert.equal(over.status, 200);
      assert.deepEqual((await serverPayload(f.alice, f.boardId, created.id)).fontSize, 96, 'plafond 96 comme les textes');

      // Hors numérique : le refus nommé HISTORIQUE est conservé sur les trois types (matrice inchangée par ailleurs).
      const junk = await f.bob.patchElement(created.id, { payload: { fontSize: 'gros' } });
      assert.equal(junk.status, 400);
      assert.match(String(junk.body.error), /Taille de texte invalide/);
    }
  });

  it('ERROR_TYPE : fontSize ET fontFamily sur image/emoji/frame refusés nommément (message distinct du hors-bornes) ; payload inchangé', async () => {
    const f = await loginFixture(server, 'kenny', 'zora');
    // Image posée via le store bouchonné du fixture (aucun réseau — contrat CAP-2 existant).
    const image = await f.alice.createElement(f.boardId, { type: 'image', x: 0, y: 0, payload: { url: 'https://cdn.example/x.jpg' } });
    assert.equal(image.status, 201);
    // Matrice gelée « image/emoji/frame » : les DEUX autres types hors porte-uses du lettrage complètent la passe.
    const emoji = await f.alice.createElement(f.boardId, { type: 'emoji', x: 300, y: 0, payload: { emoji: '2600.svg' } });
    assert.equal(emoji.status, 201);
    const frame = await f.alice.createElement(f.boardId, { type: 'frame', x: 480, y: 700 }); // payload minimal valide.
    assert.equal(frame.status, 201);

    for (const [type, created] of [['image', image.body.element], ['emoji', emoji.body.element], ['frame', frame.body.element]] as const) {
      const sizePatch = await f.bob.patchElement(created.id, { payload: { fontSize: 40 } });
      assert.equal(sizePatch.status, 400, `${type} : hors porte-uses → refus nommé`);
      assert.match(String(sizePatch.body.error), /«\s*fontSize\s*» ne concerne que les textes, les formes et les pense-bêtes/, `message fontSize nommé sur ${type}`);

      const familyPatch = await f.bob.patchElement(created.id, { payload: { fontFamily: 'roboto' } });
      assert.equal(familyPatch.status, 400, `${type} : hors porte-uses → refus nommé`);
      assert.match(String(familyPatch.body.error), /«\s*fontFamily\s*» ne concerne que/, `message fontFamily nommé sur ${type}`);
    }

    // Payloads INTACTS aux refus — aucune écriture partielle (url locale du store bouchonné pour l'image,
    // emoji toujours au allowlist, cadre sans titre inventé ; ni fontSize ni fontFamily ajoutés).
    const imagePayload = await serverPayload(f.alice, f.boardId, image.body.element.id);
    assert.equal(imagePayload.url, image.body.element.payload.url, 'l url stockée au posage survit aux refus');
    assert.equal('fontSize' in imagePayload, false);
    assert.equal('fontFamily' in imagePayload, false);
    const emojiPayload = await serverPayload(f.alice, f.boardId, emoji.body.element.id);
    assert.deepEqual(emojiPayload.emoji, '2600.svg', "le visuel allowlisté survit aux refus");
    assert.equal('fontSize' in emojiPayload, false);
    assert.equal('fontFamily' in emojiPayload, false);
    const framePayload = await serverPayload(f.alice, f.boardId, frame.body.element.id);
    assert.equal('title' in framePayload, false, 'le cadre reste sans titre — rien d écrit par les refus');
    assert.equal('fontSize' in framePayload, false);
    assert.equal('fontFamily' in framePayload, false);
  });

  it('REQ-12 : fontFamily du catalogue acceptée et persistée sur les trois types porte-uses', async () => {
    const f = await loginFixture(server, 'sara', 'tom');
    // « roboto » est au catalogue embarqué (HAPPY_PATH de la matrice : Roboto + taille 32).
    assert.ok(f.alice, 'fixture montée');
    for (const [i, body] of [
      { type: 'text', x: 0, y: 0 },
      { type: 'shape', x: 260, y: 0, payload: { shape: 'rectangle' } },
      { type: 'sticky', x: 500, y: 0, payload: { color: '#fff7ad' } },
    ].entries()) {
      const created = await f.alice.createElement(f.boardId, body as Record<string, unknown>);
      assert.equal(created.status, 201, `${body.type} posable`);
      const patched = await f.bob.patchElement(created.body.element.id, { payload: { fontFamily: 'roboto' } });
      assert.equal(patched.status, 200, `fontFamily acceptée sur ${body.type}`);
      assert.deepEqual((await serverPayload(f.alice, f.boardId, created.body.element.id)).fontFamily, 'roboto');
      void i;
    }

    // Aucun défaut fontFamily inventé en base : un texte créé sans famille n'en stocke AUCUNE (Design Notes).
    const bare = await f.alice.createElement(f.boardId, { type: 'text', x: 700, y: 0 });
    assert.equal('fontFamily' in ((await serverPayload(f.alice, f.boardId, bare.body.element.id))), false);
  });

  it('REQ-13 ERROR_CAT : famille hors catalogue refusée nommément (« Police inconnue »), payload inchangé', async () => {
    const f = await loginFixture(server, 'walt', 'elsa');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, payload: { color: '#fff7ad' } });

    // Famille hors catalogue : 400 nommé — la matrice REQ-13 exige un refus NOMMÉ distinct de l'invalide.
    const refused = await f.bob.patchElement(sticky.body.element.id, { payload: { fontFamily: 'Comic Sans X' } });
    assert.equal(refused.status, 400);
    assert.match(String(refused.body.error), /Police inconnue/);

    // Payload INCHANGÉ au refus — aucune écriture partielle, ni famille ni fantôme.
    const payload = await serverPayload(f.alice, f.boardId, sticky.body.element.id);
    assert.equal('fontFamily' in payload, false);
    assert.deepEqual(payload.color, '#fff7ad');

    // Non-chaîne et chaîne vide tombent dans le garde « champ invalide » nommé (jamais muet).
    const numeric = await f.bob.patchElement(sticky.body.element.id, { payload: { fontFamily: 42 } });
    assert.equal(numeric.status, 400);
    assert.match(String(numeric.body.error), /fontFamily/);
    const empty = await f.bob.patchElement(sticky.body.element.id, { payload: { fontFamily: '' } });
    assert.equal(empty.status, 400);

    // Le refus nommé E02 d'un verrou PROTÉGÉ autrui reste émis PAR-DESSUS la validation (matrice INV-2 inchangée).
    await f.alice.patchElement(sticky.body.element.id, { lockLevel: 'protected' });
    const locked = await f.bob.patchElement(sticky.body.element.id, { payload: { fontFamily: 'roboto', fontSize: 30 } });
    assert.equal(locked.status, 403);
  });

  // ---------- Retours demandeur 2026-12-13 (REQ-05' assoupli) : conversion « Type d'élément » au PATCH ----------
  // Matrice bornée {sticky ⇄ text ⇄ shape} ; contenu porté à l'identique, id/x/y conservés ; hors matrice
  // (image/émoji/frame/cible invalide/same-type) → 400 NAMMÉ payload INCHANGÉ ; verrous E02 hérités du PATCH.

  /** Corps de création par type de la matrice — même contenu pour prouver qu'il est PORTÉ à l'identique. */
  const CONVERSION_CONTENT = 'Bonjour';
  const CREATE_BY_TYPE: Record<'sticky' | 'text' | 'shape', { x: number; y: number; w?: number; h?: number; payload: Record<string, unknown> }> = {
    sticky: { x: 120, y: 84, payload: { content: CONVERSION_CONTENT, color: '#fff7ad' } },
    text: { x: 340, y: 96, payload: { content: CONVERSION_CONTENT } },
    shape: { x: 560, y: 108, payload: { shape: 'rectangle', content: CONVERSION_CONTENT } },
  };

  it('REQ-05\u2032 : chaque paire de la matrice convertit en portant content/id/x/y (UPDATE polymorphe, pas delete+create)', async () => {
    const f = await loginFixture(server, 'nino', 'olga'); // pseudos uniques du serveur de test partagé.
    for (const from of ['sticky', 'text', 'shape'] as const) {
      for (const to of ['sticky', 'text', 'shape'] as const) {
        if (from === to) continue; // cible = type courant hors matrice — couple testé séparément (refus nommé).
        const seed = CREATE_BY_TYPE[from];
        const created = await f.alice.createElement(f.boardId, { type: from, ...seed });
        assert.equal(created.status, 201);
        const before = created.body.element;

        const converted = await f.bob.patchElement(before.id, { type: to }); // tout membre édite (ELN-1) — la conversion suit.
        assert.equal(converted.status, 200, `${from} → ${to}`);
        const after = converted.body.element;
        assert.equal(after.type, to);
        assert.equal(after.id, before.id, 'MÊME id — UPDATE de la ligne polymorphe, jamais delete+create');
        assert.deepEqual([after.x, after.y], [before.x, before.y], 'position portée à l\u2019identique');
        assert.equal(after.payload.content, CONVERSION_CONTENT, `contenu porté à l'identique — ${from} → ${to}`);

        // Persistance réelle au rechargement serveur (la colonne type a bougé en base).
        const list = await f.alice.listElements(f.boardId);
        const row = list.body.elements.find((e: { id: string }) => e.id === before.id);
        assert.equal(row.type, to, `${from} → ${to} persisté`);
        assert.deepEqual([row.x, row.y], [before.x, before.y]);
      }
    }
  });

  it("REQ-05' : les défauts de la cible s'appliquent — couleur et typographie retombent sur le défaut (jamais héritées de la source)", async () => {
    const f = await loginFixture(server, 'pietro', 'rosa'); // pseudos uniques du serveur de test partagé.

    // sticky → texte : contenu porté ; l'encre du post-it blanc ne survivrait pas dans le rendu texte —
    // la couleur retombe sur le défaut ENCRE de la cible, taille par défaut 16.
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 0, y: 0, payload: { content: CONVERSION_CONTENT, color: '#fff7ad' } });
    const asText = await f.bob.patchElement(sticky.body.element.id, { type: 'text' });
    assert.equal(asText.status, 200);
    assert.deepEqual(asText.body.element.payload.color, '#1f2328', 'couleur = défaut de la cible (jamais le fill du post-it)');
    assert.equal(asText.body.element.payload.fontSize, 16);

    // texte → post-it : « couleur = défaut sticky » verbatim de la matrice gelée — blanc neutre lisible.
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 240, y: 0, payload: { content: CONVERSION_CONTENT } });
    const asSticky = await f.bob.patchElement(text.body.element.id, { type: 'sticky' });
    assert.equal(asSticky.status, 200);
    assert.deepEqual(asSticky.body.element.payload.color, '#ffffff', "couleur = défaut sticky (STICKY_PLACE_COLOR)");

    // → forme : la cible exige une shape ; une source sans payload.shape retombe sur rectangle.
    const asShape = await f.bob.patchElement(text.body.element.id, { type: 'shape' });
    assert.equal(asShape.status, 200);
    assert.deepEqual(asShape.body.element.payload.shape, 'rectangle');
    assert.equal(asShape.body.element.payload.content, CONVERSION_CONTENT);

    // → forme depuis une shape déjà convertie hors matrice : la forme RÉELLE de la source serait portée — ici
    // aucune shape source n'existe dans ce parcours ; on prouve le repli rectangle ci-dessus (EDGE gelé).
  });

  it('INV-T2 / Never : image, émoji et cadre ne convertissent JAMAIS — hors matrice → 400 nommé, payload INCHANGÉ', async () => {
    const f = await loginFixture(server, 'kai', 'ivy');
    const emoji = await f.alice.createElement(f.boardId, { type: 'emoji', x: 0, y: 300, payload: { emoji: '2600.svg' } });
    assert.equal(emoji.status, 201);
    const frame = await f.alice.createElement(f.boardId, { type: 'frame', x: 200, y: 300 });
    assert.equal(frame.status, 201);
    // Image posée via le store bouchonné monté sur CE serveur (même chemin que les tests CAP-2) — la branche
    // SOURCE image rejoint la boucle de refus : jamais convertissable dans AUCUN sens (revue demandeur).
    const image = await f.alice.createElement(f.boardId, { type: 'image', x: 400, y: 300, payload: { url: 'https://x.example/a.jpg' } });
    assert.equal(image.status, 201);

    for (const [id, type] of [[emoji.body.element.id, 'emoji'], [frame.body.element.id, 'frame'], [image.body.element.id, 'image']] as const) {
      // Cible hors matrice ET cible du bon nom : refus nommé, AUCUNE mutation.
      for (const target of ['sticky', 'text', 'shape', 'image']) {
        const refused = await f.bob.patchElement(id, { type: target });
        assert.equal(refused.status, 400, `${type} → ${target}`);
        assert.match(String(refused.body.error), /Conversion impossible/, `refus NOMMÉ sur ${type} → ${target}`);
      }
      const list = await f.alice.listElements(f.boardId);
      const row = list.body.elements.find((e: { id: string }) => e.id === id);
      assert.equal(row.type, type, `${type} inchangé après tentatives`);
    }

    // La cible 'image' reste refusée même depuis la matrice — jamais de porte de conversion vers/de l'image.
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 420, y: 300, payload: { content: CONVERSION_CONTENT } });
    const toImage = await f.bob.patchElement(sticky.body.element.id, { type: 'image' });
    assert.equal(toImage.status, 400);
    assert.match(String(toImage.body.error), /Conversion impossible/);
    const imageList = await f.alice.listElements(f.boardId);
    assert.equal(imageList.body.elements.find((e: { id: string }) => e.id === sticky.body.element.id)?.type, 'sticky');

    // Cible invalide (hors jeu) et cible = type courant : mêmes refus nommés — payload INCHANGÉ au refus (S6).
    const bogus = await f.bob.patchElement(sticky.body.element.id, { type: 'bogus' });
    assert.equal(bogus.status, 400);
    assert.match(String(bogus.body.error), /Conversion impossible/);
    const sameType = await f.bob.patchElement(sticky.body.element.id, { type: 'sticky' });
    assert.equal(sameType.status, 400, "cible = type courant : matrice − courant");
    assert.match(String(sameType.body.error), /Conversion impossible/);
    const unchanged = await serverPayload(f.alice, f.boardId, sticky.body.element.id);
    assert.deepEqual(unchanged.content, CONVERSION_CONTENT, 'payload INCHANGÉ au refus — aucune écriture partielle');
  });

  it('INV-T2 : conversion sous verrou PROTÉGÉ autrui → refus existant nommé, matrice inchangée, élément intact', async () => {
    const f = await loginFixture(server, 'prop-poster', 'conv-tryer');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 60, y: 420, payload: { content: CONVERSION_CONTENT } });
    const id = sticky.body.element.id;
    const protect = await f.alice.patchElement(id, { lockLevel: 'protected' });
    assert.equal(protect.status, 200);

    // Conversion tentée hors UI par un AUTRE membre : le garde refusesProtected du PATCH répond AVANT tout.
    const refused = await f.bob.patchElement(id, { type: 'text' });
    assert.equal(refused.status, 403, 'verrou protégé autrui coupe la conversion');
    assert.match(String(refused.body.error), /prop-poster/, 'le refus nomme le poseur (pipeline E02 existant)');

    const list = await f.alice.listElements(f.boardId);
    const row = list.body.elements.find((e: { id: string }) => e.id === id);
    assert.equal(row.type, 'sticky', 'élément INTACT après la tentative');
    assert.deepEqual((await serverPayload(f.alice, f.boardId, id)).content, CONVERSION_CONTENT);
  });

  // ---------- Parité Miro barres Post-it/Forme : textColor, transparent, préservation lettrage & STICKY_DEFAULTS ----------

  it('P-2 : shape accepte payload.textColor (#rrggbb) et payload.color="transparent" — refus 400 nommé sinon ou hors shape', async () => {
    const f = await loginFixture(server, 'miro-p2-a', 'miro-p2-b');

    const shape = await f.alice.createElement(f.boardId, {
      type: 'shape',
      x: 100,
      y: 100,
      payload: { shape: 'rectangle', color: 'transparent', textColor: '#bd0a0a', content: 'Titre' },
    });
    assert.equal(shape.status, 201);
    assert.equal(shape.body.element.payload.color, 'transparent');
    assert.equal(shape.body.element.payload.textColor, '#bd0a0a');

    // PATCH indépendant de textColor et color (remplissage).
    const p1 = await f.bob.patchElement(shape.body.element.id, { payload: { textColor: '#305bab' } });
    assert.equal(p1.status, 200);
    assert.equal(p1.body.element.payload.textColor, '#305bab');
    assert.equal(p1.body.element.payload.color, 'transparent', 'fill préservé au PATCH textColor');

    const p2 = await f.bob.patchElement(shape.body.element.id, { payload: { color: '#fff6b6' } });
    assert.equal(p2.status, 200);
    assert.equal(p2.body.element.payload.color, '#fff6b6');
    assert.equal(p2.body.element.payload.textColor, '#305bab', 'textColor préservé au PATCH fill');

    const p3 = await f.bob.patchElement(shape.body.element.id, { payload: { color: 'transparent' } });
    assert.equal(p3.status, 200);
    assert.equal(p3.body.element.payload.color, 'transparent');

    // Rechargement : textColor + transparent persistés.
    const reloaded = await serverPayload(f.alice, f.boardId, shape.body.element.id);
    assert.equal(reloaded.color, 'transparent');
    assert.equal(reloaded.textColor, '#305bab');

    // textColor invalide (y compris 'transparent' ou non-hex) → 400 nommé, payload inchangé.
    for (const bad of ['transparent', 'rouge', '#123', '#GGGGGG', 42]) {
      const res = await f.bob.patchElement(shape.body.element.id, { payload: { textColor: bad } });
      assert.equal(res.status, 400, `textColor=${String(bad)} refusé`);
      assert.match(String(res.body.error), /Couleur de texte invalide/i);
    }
    // null = RETRAIT (discipline « null = retrait du champ ») — la forme revient à l'encre automatique.
    const removedInk = await f.bob.patchElement(shape.body.element.id, { payload: { textColor: null } });
    assert.equal(removedInk.status, 200);
    assert.equal('textColor' in (removedInk.body.element.payload ?? {}), false, 'null fait quitter le champ au payload');

    // Hors shape : textColor et color:'transparent' refusés nommément.
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 300, y: 100, payload: { color: '#fff7ad' } });
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 500, y: 100, payload: { content: 'abc' } });
    for (const el of [sticky.body.element, text.body.element]) {
      const badTextColor = await f.bob.patchElement(el.id, { payload: { textColor: '#bd0a0a' } });
      assert.equal(badTextColor.status, 400, `textColor refusé sur ${el.type}`);
      assert.match(String(badTextColor.body.error), /textColor/);

      const badTransparent = await f.bob.patchElement(el.id, { payload: { color: 'transparent' } });
      assert.equal(badTransparent.status, 400, `transparent refusé sur ${el.type}`);
      assert.match(String(badTransparent.body.error), /Couleur invalide/i);
    }

    // Verrou protégé autrui coupe toujours textColor et transparent (P-6).
    await f.alice.patchElement(shape.body.element.id, { lockLevel: 'protected' });
    const locked = await f.bob.patchElement(shape.body.element.id, { payload: { textColor: '#1a1a1a', color: '#ffffff' } });
    assert.equal(locked.status, 403);
  });

  it('P-4 : conversion PATCH préserve fontFamily/fontSize/frameId et applique STICKY_DEFAULTS (200×200) sur text→sticky sans w/h', async () => {
    const f = await loginFixture(server, 'miro-p4-a', 'miro-p4-b');
    const frame = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0, w: 800, h: 600 });
    const text = await f.alice.createElement(f.boardId, {
      type: 'text',
      x: 100,
      y: 120,
      payload: { content: 'Lettrage porté', fontFamily: 'roboto', fontSize: 32, frameId: frame.body.element.id },
    });
    assert.equal(text.status, 201);
    assert.equal(text.body.element.w, null);
    assert.equal(text.body.element.h, null);

    // text → sticky sans w/h : hérite de STICKY_DEFAULTS 200×200 et préserve content/fontFamily/fontSize/frameId.
    const asSticky = await f.bob.patchElement(text.body.element.id, { type: 'sticky', payload: { color: '#fff7ad' } });
    assert.equal(asSticky.status, 200);
    assert.equal(asSticky.body.element.type, 'sticky');
    assert.deepEqual([asSticky.body.element.w, asSticky.body.element.h], [200, 200]);
    assert.equal(asSticky.body.element.payload.content, 'Lettrage porté');
    assert.equal(asSticky.body.element.payload.fontFamily, 'roboto');
    assert.equal(asSticky.body.element.payload.fontSize, 32);
    assert.equal(asSticky.body.element.payload.frameId, frame.body.element.id);

    // sticky → shape : préserve toujours content/fontFamily/fontSize/frameId.
    const asShape = await f.bob.patchElement(text.body.element.id, { type: 'shape', payload: { shape: 'ellipse', color: '#fff7ad' } });
    assert.equal(asShape.status, 200);
    assert.equal(asShape.body.element.payload.shape, 'ellipse');
    assert.equal(asShape.body.element.payload.fontFamily, 'roboto');
    assert.equal(asShape.body.element.payload.fontSize, 32);
    assert.equal(asShape.body.element.payload.frameId, frame.body.element.id);

    // shape → text avec w:null, h:null : redevient texte auto-largeur et préserve lettrage.
    const backText = await f.bob.patchElement(text.body.element.id, { type: 'text', w: null, h: null, payload: { color: '#1f2328' } });
    assert.equal(backText.status, 200);
    assert.equal(backText.body.element.type, 'text');
    assert.equal(backText.body.element.w, null);
    assert.equal(backText.body.element.h, null);
    assert.equal(backText.body.element.payload.fontFamily, 'roboto');
    assert.equal(backText.body.element.payload.fontSize, 32);
    assert.equal(backText.body.element.payload.frameId, frame.body.element.id);
  });

  // ---------- Renégociation demandeur 2026-12-13 (« tout implémenté ») — moteur format posé (matrice P-7/P-8) ----------

  it('P-7 : le format complet est accepté et persisté sur les TROIS types porte-contenu ; rechargement ×2 identique', async () => {
    const f = await loginFixture(server, 'quill1', 'quill2');
    for (const [type, body] of [
      ['text', { content: 'formaté' }],
      ['shape', { shape: 'rectangle' }],
      ['sticky', {}],
    ] as const) {
      const created = await f.alice.createElement(f.boardId, {
        type,
        x: 10 + Math.random(), y: 20,
        payload: { ...body },
      });
      assert.equal(created.status, 201, `${type} créé`);
      const patched = await f.alice.patchElement(created.body.element.id, {
        payload: {
          bold: true,
          italic: true,
          align: 'center',
          bullets: true,
          linkUrl: 'https://miro.com/example',
          textHighlight: '#ffe066',
          lineHeight: 1.5,
        },
      });
      assert.equal(patched.status, 200, `${type} : PATCH format accepté`);
      const p = patched.body.element.payload;
      assert.deepEqual(
        [p.bold, p.italic, p.align, p.bullets, p.linkUrl, p.textHighlight, p.lineHeight],
        [true, true, 'center', true, 'https://miro.com/example', '#ffe066', 1.5],
      );
      // Relu dans la liste : l'état survit à une nouvelle lecture.
      const list = await f.bob.listElements(f.boardId);
      const row = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
      assert.deepEqual(row.payload.linkUrl, 'https://miro.com/example', `${type} : lien relu`);

      // null = unlink (même discipline qu'un contenu retiré).
      const unlinked = await f.alice.patchElement(created.body.element.id, { payload: { linkUrl: null } });
      assert.equal(unlinked.status, 200);
      assert.equal(unlinked.body.element.payload.linkUrl, null);
    }
  });

  it('P-7 : align hors enum, lien non-http(s), surlignage invalide — chacun par erreur NAMMÉE, payload inchangé', async () => {
    const f = await loginFixture(server, 'quill3', 'quill4');
    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 5, y: 5 });

    const badAlign = await f.alice.patchElement(created.body.element.id, { payload: { align: 'justify' } });
    assert.equal(badAlign.status, 400);
    assert.match(badAlign.body.error, /Alignement invalide/);

    const badLink = await f.alice.patchElement(created.body.element.id, { payload: { linkUrl: 'ftp://exemple.com' } });
    assert.equal(badLink.status, 400);
    assert.match(badLink.body.error, /Lien invalide/);

    const badHighlight = await f.alice.patchElement(created.body.element.id, { payload: { textHighlight: 'noir' } });
    assert.equal(badHighlight.status, 400);
    assert.match(badHighlight.body.error, /[Ss]urlignage invalide/);

    // Aucune écriture partielle : le payload n'a pas bougé.
    const list = await f.alice.listElements(f.boardId);
    const row = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
    assert.equal('align' in (row.payload ?? {}), false);
    assert.equal('linkUrl' in (row.payload ?? {}), false);
  });

  it('P-7 : lineHeight bornée [0.75,4] puis « Normal » = null fait QUITTER le champ du payload', async () => {
    const f = await loginFixture(server, 'quill5', 'quill6');
    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 7, y: 7 });

    assert.equal((await f.alice.patchElement(created.body.element.id, { payload: { lineHeight: 8 } })).body.element.payload.lineHeight, 4, 'plafonné');
    assert.equal((await f.alice.patchElement(created.body.element.id, { payload: { lineHeight: 0.1 } })).body.element.payload.lineHeight, 0.75, 'plancher');

    const normal = await f.alice.patchElement(created.body.element.id, { payload: { lineHeight: null } });
    assert.equal(normal.status, 200);
    assert.equal('lineHeight' in (normal.body.element.payload ?? {}), false, 'null = le champ quitte le payload (jamais stocké à vide)');

    const bad = await f.alice.patchElement(created.body.element.id, { payload: { lineHeight: 'beaucoup' } });
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /Hauteur de ligne invalide/);
  });

  it('P-7 : strokeColor/strokeWidth réservés aux FORMES — refus nommé hors type ; bornes [1,24] sur la forme', async () => {
    const f = await loginFixture(server, 'quill7', 'quill8');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 3, y: 3 });

    const onSticky = await f.alice.patchElement(sticky.body.element.id, { payload: { strokeColor: '#ff6464' } });
    assert.equal(onSticky.status, 400);
    assert.match(onSticky.body.error, /formes/i, 'refus nommé : la bordure concerne les formes');

    const shape = await f.alice.createElement(f.boardId, { type: 'shape', x: 60, y: 60, payload: { shape: 'ellipse' } });
    assert.equal((await f.alice.patchElement(shape.body.element.id, { payload: { strokeColor: '#305bab', strokeWidth: 99 } })).body.element.payload.strokeWidth, 24, 'plafonné');
    assert.equal((await f.alice.patchElement(shape.body.element.id, { payload: { strokeWidth: 0.2 } })).body.element.payload.strokeWidth, 1, 'plancher');

    const noStroke = await f.alice.patchElement(shape.body.element.id, { payload: { strokeColor: null } });
    assert.equal(noStroke.status, 200);
    assert.equal(noStroke.body.element.payload.strokeColor, null);
  });

  it('P-8 : auteur post-it — membre ENREGISTRÉ accepté et trimé ; pseudo inconnu refusé par erreur nommée (POST + PATCH)', async () => {
    const f = await loginFixture(server, 'quill9', 'autheur');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 40, y: 40 });

    // POST avec auteur inconnu : refus AVANT toute écriture (aucun élément fantôme).
    const badPost = await f.alice.createElement(f.boardId, { type: 'sticky', x: 80, y: 80, payload: { author: 'fantome-inedit' } });
    assert.equal(badPost.status, 400);
    assert.match(badPost.body.error, /Auteur inconnu/);

    const badPatch = await f.alice.patchElement(sticky.body.element.id, { payload: { author: 'fantome-inedit' } });
    assert.equal(badPatch.status, 400);
    assert.match(badPatch.body.error, /Auteur inconnu/);

    // Pseudo réel (autre membre du board) : accepté, trimé ; puis null retire l'auteur.
    const attributed = await f.alice.patchElement(sticky.body.element.id, { payload: { author: '  autheur  ' } });
    assert.equal(attributed.status, 200);
    assert.equal(attributed.body.element.payload.author, 'autheur');

    const removed = await f.alice.patchElement(sticky.body.element.id, { payload: { author: null } });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.element.payload.author, null);

    // L'auteur ne concerne QUE les pense-bêtes.
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 90, y: 10 });
    const onText = await f.alice.patchElement(text.body.element.id, { payload: { author: 'autheur' } });
    assert.equal(onText.status, 400);
    assert.match(onText.body.error, /pense-bêtes/);
  });

  it('P-8 : étiquettes post-it — trimées et persistées ; hors bornes (>12 ou libellé vide/>40) refus NOMMÉS', async () => {
    const f = await loginFixture(server, 'quill10', 'quill11');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 50, y: 50 });

    const tagged = await f.alice.patchElement(sticky.body.element.id, { payload: { tags: [' urgent ', 'à-relire'] } });
    assert.equal(tagged.status, 200);
    assert.deepEqual(tagged.body.element.payload.tags, ['urgent', 'à-relire'], 'libellés trimés');

    const tooMany = await f.alice.patchElement(sticky.body.element.id, { payload: { tags: Array.from({ length: 13 }, (_, i) => `t${i}`) } });
    assert.equal(tooMany.status, 400);
    assert.match(tooMany.body.error, /\u00c9tiquettes invalides/);

    const emptyLabel = await f.alice.patchElement(sticky.body.element.id, { payload: { tags: ['   '] } });
    assert.equal(emptyLabel.status, 400);
    assert.match(emptyLabel.body.error, /[EÉ]tiquette invalide/);

    // Pas d'étiquettes sur un texte.
    const text = await f.alice.createElement(f.boardId, { type: 'text', x: 95, y: 12 });
    const onText = await f.alice.patchElement(text.body.element.id, { payload: { tags: ['x'] } });
    assert.equal(onText.status, 400);
    assert.match(onText.body.error, /pense-bêtes/);

    // Le format posé SURVIT au rechargement complet (liste).
    const list = await f.bob.listElements(f.boardId);
    const row = list.body.elements.find((el: { id: string }) => el.id === sticky.body.element.id);
    assert.deepEqual(row.payload.tags, ['urgent', 'à-relire']);
  });

  it('Revue quick : doublon d\u0027étiquette refusé NOMMÉ (deux chips identiques = ambiguës au retrait)', async () => {
    const f = await loginFixture(server, 'quill12', 'quill13');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 55, y: 55 });

    assert.equal((await f.alice.patchElement(sticky.body.element.id, { payload: { tags: ['urgent'] } })).status, 200);
    const dup = await f.alice.patchElement(sticky.body.element.id, { payload: { tags: ['urgent', 'urgent'] } });
    assert.equal(dup.status, 400);
    assert.match(String(dup.body.error), /d\u00e9j\u00e0 pr\u00e9sente/);
    // Écriture atomique : le set précédent est intact.
    assert.deepEqual((await serverPayload(f.alice, f.boardId, sticky.body.element.id)).tags, ['urgent']);
  });

  it('Revue quick : la conversion inter-types PORTE le format posé (P-7) — auteur/étiquettes restent des métadonnées post-it', async () => {
    const f = await loginFixture(server, 'quill14', 'quill15');
    const sticky = await f.alice.createElement(f.boardId,
      { type: 'sticky', x: 60, y: 60, payload: {} });
    // Format posé sur la source.
    assert.equal((await f.alice.patchElement(sticky.body.element.id, {
      payload: { bold: true, italic: true, align: 'right', lineHeight: 2, bullets: true, linkUrl: 'https://mira.test/x', textHighlight: '#ffe066' },
    })).status, 200);

    // sticky → shape : le format suit (même moteur), l\u2019encre explicite n\u2019existe qu\u2019à la cible shape.
    const asShape = await f.bob.patchElement(sticky.body.element.id, { type: 'shape', payload: { shape: 'diamond' } });
    assert.equal(asShape.status, 200);
    const p = asShape.body.element.payload;
    assert.deepEqual(
      [p.bold, p.italic, p.align, p.lineHeight, p.bullets, p.linkUrl, p.textHighlight],
      [true, true, 'right', 2, true, 'https://mira.test/x', '#ffe066'],
      'chaque champ de format porté par la conversion',
    );

    // shape → text : le format suit encore ; l\u2019encre A̲ des formes ne traverse PAS vers les autres types.
    const asText = await f.bob.patchElement(sticky.body.element.id, { type: 'text' });
    assert.equal(asText.status, 200);
    assert.equal(asText.body.element.payload.bold, true);
    assert.equal(asText.body.element.payload.textHighlight, '#ffe066');
    // Hors shape : textColor reste nommé refusé même porté dans le même PATCH de conversion.
    const withInk = await f.bob.patchElement(sticky.body.element.id, { type: 'sticky', payload: { textColor: '#1a1a1a' } });
    assert.equal(withInk.status, 400);
    assert.match(String(withInk.body.error), /textColor/);
  });

  it('Parité barre post-it : underline, strikethrough, vAlign (dont null), orderedList, hideAuthor et fontSize:null persistés, portés à la conversion et refusés sous verrou autrui', async () => {
    const f = await loginFixture(server, 'format1', 'format2');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 100, y: 100, payload: { content: 'Ligne 1\nLigne 2', color: '#fcf4a1' } });
    const id = sticky.body.element.id;

    // PATCH complet des champs de formatage barre post-it
    const patched = await f.alice.patchElement(id, {
      payload: {
        underline: true,
        strikethrough: true,
        vAlign: 'bottom',
        orderedList: true,
        bullets: false,
        hideAuthor: true,
        fontSize: 4,
      },
    });
    assert.equal(patched.status, 200);
    assert.deepEqual(
      [
        patched.body.element.payload.underline,
        patched.body.element.payload.strikethrough,
        patched.body.element.payload.vAlign,
        patched.body.element.payload.orderedList,
        patched.body.element.payload.hideAuthor,
        patched.body.element.payload.fontSize,
      ],
      [true, true, 'bottom', true, true, 4],
    );

    // Valeurs invalides refusées nommément sans écriture partielle
    assert.equal((await f.alice.patchElement(id, { payload: { vAlign: 'stretch' } })).status, 400);
    assert.equal((await f.alice.patchElement(id, { payload: { underline: 'oui' } })).status, 400);
    assert.equal((await f.alice.patchElement(id, { payload: { strikethrough: 1 } })).status, 400);
    assert.equal((await f.alice.patchElement(id, { payload: { orderedList: '1.' } })).status, 400);
    assert.equal((await f.alice.patchElement(id, { payload: { hideAuthor: 'yes' } })).status, 400);

    // Conversion sticky → shape : underline, strikethrough, vAlign, orderedList, fontSize suivent
    const asShape = await f.bob.patchElement(id, { type: 'shape', payload: { shape: 'rectangle' } });
    assert.equal(asShape.status, 200);
    const sp = asShape.body.element.payload;
    assert.deepEqual([sp.underline, sp.strikethrough, sp.vAlign, sp.orderedList, sp.fontSize], [true, true, 'bottom', true, 4]);

    // null retire vAlign et fontSize du payload (undo propre)
    const cleared = await f.alice.patchElement(id, { payload: { vAlign: null, fontSize: null } });
    assert.equal(cleared.status, 200);
    assert.equal('vAlign' in cleared.body.element.payload, false, 'vAlign: null retire le champ');
    assert.equal('fontSize' in cleared.body.element.payload, false, 'fontSize: null retire le champ');

    // Verrou protégé autrui : 403 nommé conservé sur tous ces champs
    assert.equal((await f.alice.patchElement(id, { lockLevel: 'protected' })).status, 200);
    const blocked = await f.bob.patchElement(id, { payload: { underline: false, vAlign: 'top', orderedList: false } });
    assert.equal(blocked.status, 403);
    assert.match(String(blocked.body.error), /format1/);
  });
});

// ---------- epic-import-tableau-miro S1 (REQ-01..REQ-03) : le type « table » de bout en bout ----------

describe('Éléments tableau — SOCLE polymorphe de l import CSV Miro (API)', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  it('REQ-01 : POST table sans payload — élément créé aux coordonnées cliquées, gabarit 600×250 et matrice vide 5×5', async () => {
    const f = await loginFixture(server, 'table1', 'table2');
    const created = await f.alice.createElement(f.boardId, { type: 'table', x: 320, y: 180 });
    assert.equal(created.status, 201);
    assert.equal(created.body.element.type, 'table');
    assert.equal(created.body.element.x, 320);
    assert.equal(created.body.element.y, 180);
    // TABLE_DEFAULTS serveur (Design Notes) : gabarit monde du template 5×5, persisté.
    assert.equal(created.body.element.w, 600);
    assert.equal(created.body.element.h, 250);
    // Gabarit par défaut stocké : matrice RECTANGULAIRE vide — le rendu n'a rien à deviner au rechargement.
    const rows = created.body.element.payload.rows as string[][];
    assert.equal(rows.length, 5);
    assert.ok(rows.every((row) => row.length === 5 && row.every((cell) => cell === '')), 'matrice vide 5×5');

    // Persisté : relu par un AUTRE membre (le « rechargement » du board).
    const list = await f.bob.listElements(f.boardId);
    assert.equal(list.status, 200);
    const persisted = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
    assert.ok(persisted, "l'élément survit au rechargement");
    assert.equal(persisted.type, 'table');
    assert.deepEqual(persisted.payload.rows, rows);
  });

  it('REQ-02 : édition cellule — PATCH payload.rows persisté et relu ; le champ « rows » reste réservé aux tableaux', async () => {
    const f = await loginFixture(server, 'table3', 'table4');
    const table = await f.alice.createElement(f.boardId, { type: 'table', x: 0, y: 0 });

    // Édition d'une cellule : UNE écriture remplace la matrice entière (Design Notes).
    const edited = await f.alice.patchElement(table.body.element.id, {
      payload: { rows: [['Lundi', 'Mardi'], ['sprint A', 'revue']] },
    });
    assert.equal(edited.status, 200);
    assert.deepEqual(edited.body.element.payload.rows, [['Lundi', 'Mardi'], ['sprint A', 'revue']]);

    // Survit au rechargement complet du board (GET des éléments par un autre membre).
    const list = await f.bob.listElements(f.boardId);
    const persisted = list.body.elements.find((el: { id: string }) => el.id === table.body.element.id);
    assert.deepEqual(persisted.payload.rows, [['Lundi', 'Mardi'], ['sprint A', 'revue']]);

    // Champ hors type : refus NOMMÉ sur un autre type — écriture jamais partielle.
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 50, y: 50 });
    const onSticky = await f.alice.patchElement(sticky.body.element.id, { payload: { rows: [['a']] } });
    assert.equal(onSticky.status, 400);
    assert.match(onSticky.body.error, /tableaux/);
    const stickyAfter = (await f.bob.listElements(f.boardId)).body.elements.find((el: { id: string }) => el.id === sticky.body.element.id);
    assert.equal(stickyAfter.payload.rows, undefined, 'le payload du pense-bête est inchangé');
  });

  it('REQ-03 : ajout de ligne à la demande — nouvelle ligne vide affichée et persistée avec les existantes', async () => {
    const f = await loginFixture(server, 'table5', 'table6');
    const table = await f.alice.createElement(f.boardId, { type: 'table', x: 10, y: 10 });

    // Remplissage puis ajout d'une ligne vide SOUS les existantes (le client remplace la matrice entière).
    await f.alice.patchElement(table.body.element.id, {
      payload: { rows: [['a', 'b'], ['c', 'd']] },
    });
    const grown = await f.alice.patchElement(table.body.element.id, {
      payload: { rows: [['a', 'b'], ['c', 'd'], ['', '']] },
    });
    assert.equal(grown.status, 200);
    assert.deepEqual(grown.body.element.payload.rows[2], ['', '']);

    // Survit au rechargement (payload.rows persisté).
    const list = await f.bob.listElements(f.boardId);
    const persisted = list.body.elements.find((el: { id: string }) => el.id === table.body.element.id);
    assert.deepEqual(persisted.payload.rows, [['a', 'b'], ['c', 'd'], ['', '']]);
  });

  it('matrice invalide ou hors plafond — 400 NOMMÉS ; écriture jamais partielle (payload inchangé au refus)', async () => {
    const f = await loginFixture(server, 'table7', 'table8');
    const table = await f.alice.createElement(f.boardId, { type: 'table', x: 5, y: 5 });
    await f.alice.patchElement(table.body.element.id, { payload: { rows: [[' avant ', 'ref']] } });
    const beforeJson = JSON.stringify(
      (await f.bob.listElements(f.boardId)).body.elements.find((el: { id: string }) => el.id === table.body.element.id).payload,
    );

    // Bornes MINIMALES (revue S1) — matrice vide et ligne sans cellule refusées par erreur namée.
    const emptyMatrix = await f.alice.patchElement(table.body.element.id, { payload: { rows: [] } });
    assert.equal(emptyMatrix.status, 400);
    assert.match(emptyMatrix.body.error, /[Mm]atrice invalide/);
    const zeroCols = await f.alice.patchElement(table.body.element.id, { payload: { rows: [[]] } });
    assert.equal(zeroCols.status, 400);
    assert.match(zeroCols.body.error, /[Mm]atrice invalide/);

    // Matrice non rectangulaire → refus nommé.
    const ragged = await f.alice.patchElement(table.body.element.id, {
      payload: { rows: [['ok', 'ok'], ['seule']] },
    });
    assert.equal(ragged.status, 400);
    assert.match(ragged.body.error, /[Mm]atrice invalide/);

    // Cellule non-chaîne → refus nommé.
    const notText = await f.alice.patchElement(table.body.element.id, { payload: { rows: [[null]] } });
    assert.equal(notText.status, 400);
    assert.match(notText.body.error, /[Cc]ellule invalide/);

    // Cellule au-delà de la borne par cellule (400) → refus nommé.
    const tooLong = await f.alice.patchElement(table.body.element.id, { payload: { rows: [['x'.repeat(401)]] } });
    assert.equal(tooLong.status, 400);
    assert.match(tooLong.body.error, /[Cc]ellule trop longue/);

    // Plafond de lignes (500 — aligné REQ-06 import CSV S2) → refus nommé.
    const tooManyRows = await f.alice.patchElement(table.body.element.id, {
      payload: { rows: Array.from({ length: 501 }, () => ['x']) },
    });
    assert.equal(tooManyRows.status, 400);
    assert.match(tooManyRows.body.error, /500 lignes/);

    // Plafond de colonnes (30) → refus nommé.
    const tooManyCols = await f.alice.patchElement(table.body.element.id, {
      payload: { rows: [new Array<string>(31).fill('')] },
    });
    assert.equal(tooManyCols.status, 400);
    assert.match(tooManyCols.body.error, /30 colonnes/);

    // Aucune écriture partielle : la matrice stockée est STRICTEMENT celle d'avant le geste refusé.
    const afterJson = JSON.stringify(
      (await f.bob.listElements(f.boardId)).body.elements.find((el: { id: string }) => el.id === table.body.element.id).payload,
    );
    assert.equal(afterJson, beforeJson, "l'écriture jamais partielle — payload identique après tous les refus");
  });

  it("epic-import-tableau-miro S2 (REQ-04) : import CSV — POST unique porteur de la matrice en-tête + lignes, persistée MOT POUR MOT après rechargement", async () => {
    const f = await loginFixture(server, 'csvimp1', 'csvimp2');
    // Matrice telle que le module csv-import.ts la rend d'un export Miro : l'en-tête est une ligne
    // comme les autres ; cellules avec accents, guillemets et point-virgules : tout piègeage de troncature dans le canal.
    const rows = [
      ['Équipe', 'Lundi', 'Mardi'],
      ['Plateforme', 'revue sprint A', 'démo "client" ; feedback'],
      ['Croissance', '', 'point hebdo — OKR-1'],
    ];
    // Le client d'import envoie w/h calculés (Design Notes S2) + la matrice complète — UN SEUL POST.
    const created = await f.alice.createElement(f.boardId, { type: 'table', x: 640, y: 310, w: 780, h: 350, payload: { rows } });
    assert.equal(created.status, 201);
    const el = created.body.element;
    assert.deepEqual(el.payload.rows, rows); // mot pour mot — aucune troncature ni conversion au POST.
    assert.equal(el.w, 780);
    assert.equal(el.h, 350); // dimensions de l'import portées par le POST (TABLE_DEFAULTS non appliqué).

    // Rechargement : GET des éléments par un AUTRE membre — payload STRICTEMENT identique mot pour mot.
    const list = await f.bob.listElements(f.boardId);
    assert.equal(list.status, 200);
    const persisted = list.body.elements.find((found: { id: string }) => found.id === el.id);
    assert.ok(persisted, "l'élément importé survit au rechargement");
    assert.deepEqual(persisted.payload.rows, rows);
  });

  it('INV-B1 : la table se supprime DELETE comme les autres types ; type hors matrice → refus nommé existant inchangé', async () => {
    const f = await loginFixture(server, 'table9', 'tabl10');
    const table = await f.alice.createElement(f.boardId, { type: 'table', x: 0, y: 0 });

    // Le DELETE générique suffit : élément ordinaire (INV-B1).
    const removed = await f.bob.deleteElement(table.body.element.id);
    assert.equal(removed.status, 204);
    const list = await f.alice.listElements(f.boardId);
    assert.deepEqual(list.body.elements, []);

    // Matrice des types étendue SANS régression : un type inventé reste refusé par le 400 nommé existant.
    const bogus = await f.alice.createElement(f.boardId, { type: 'tableau-magique', x: 1, y: 1 });
    assert.equal(bogus.status, 400);
    assert.match(bogus.body.error, /Type d’élément invalide/);

    // La table ne convertit JAMAIS (Never du plan) : hors CONVERTIBLE_TYPES dans les deux sens.
    const toTable = await f.alice.createElement(f.boardId, { type: 'sticky', x: 40, y: 40 });
    const convert = await f.alice.patchElement(toTable.body.element.id, { type: 'table' });
    assert.equal(convert.status, 400);
    assert.match(convert.body.error, /[Cc]onversion impossible/);
  });

  // ---------- Plan menu ⋮ (M-4 / M-7) : payload.zIndex + métadonnées createdAt/createdBy/updatedBy ----------

  it('M-4 : payload.zIndex validé (entier borné ou null) sur tous les types, préservé à la conversion et refusé 403 si protégé autrui', async () => {
    const f = await loginFixture(server, 'zord1', 'zord2');
    const sticky = await f.alice.createElement(f.boardId, { type: 'sticky', x: 10, y: 10, payload: { content: 'A', color: '#fff7ad' } });
    const frame = await f.alice.createElement(f.boardId, { type: 'frame', x: 0, y: 0 });
    const table = await f.alice.createElement(f.boardId, { type: 'table', x: 300, y: 0 });

    // Entiers positifs, négatifs et zéro acceptés sur tous les types.
    for (const [el, z] of [[sticky.body.element, 5], [frame.body.element, -2], [table.body.element, 0]] as const) {
      const res = await f.alice.patchElement(el.id, { payload: { zIndex: z } });
      assert.equal(res.status, 200, `${el.type} zIndex=${z}`);
      assert.equal(res.body.element.payload.zIndex, z);
    }

    // Valeurs invalides → 400 nommé, valeur précédente intacte.
    for (const bad of [1.5, '3', 1_000_001, -1_000_001, true]) {
      const res = await f.alice.patchElement(sticky.body.element.id, { payload: { zIndex: bad } });
      assert.equal(res.status, 400, `zIndex=${String(bad)} refusé`);
      assert.match(String(res.body.error), /zIndex/i);
    }
    const listAfterBad = await f.alice.listElements(f.boardId);
    const stickyRow = listAfterBad.body.elements.find((e: { id: string }) => e.id === sticky.body.element.id);
    assert.equal(stickyRow.payload.zIndex, 5);

    // Préservé lors d'une conversion de type (sticky → shape).
    const converted = await f.alice.patchElement(sticky.body.element.id, { type: 'shape' });
    assert.equal(converted.status, 200);
    assert.equal(converted.body.element.payload.zIndex, 5);

    // null retire le champ (repli / Ctrl+Z vers absence initiale).
    const cleared = await f.alice.patchElement(sticky.body.element.id, { payload: { zIndex: null } });
    assert.equal(cleared.status, 200);
    assert.equal('zIndex' in cleared.body.element.payload, false);

    // Verrou protégé autrui → 403 nommé sur mutation zIndex (INV-2).
    await f.alice.patchElement(sticky.body.element.id, { lockLevel: 'protected' });
    const refused = await f.bob.patchElement(sticky.body.element.id, { payload: { zIndex: 42 } });
    assert.equal(refused.status, 403);
    assert.equal(refused.body.lockedBy, 'zord1');
  });

  it('M-7 : createdAt, createdBy, updatedAt et updatedBy renseignés au POST, mis à jour au PATCH et relus au GET', async () => {
    const f = await loginFixture(server, 'meta1', 'meta2');
    const created = await f.alice.createElement(f.boardId, { type: 'sticky', x: 50, y: 60, payload: { content: 'Note' } });
    assert.equal(created.status, 201);
    const el = created.body.element;
    assert.equal(el.createdBy, 'meta1');
    assert.equal(el.updatedBy, 'meta1');
    assert.match(String(el.createdAt), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    assert.match(String(el.updatedAt), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);

    // Édition par un autre membre : createdBy reste le créateur, updatedBy passe à l'éditeur.
    const patched = await f.bob.patchElement(el.id, { payload: { content: 'Note éditée' } });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.element.createdBy, 'meta1');
    assert.equal(patched.body.element.updatedBy, 'meta2');
    assert.equal(patched.body.element.createdAt, el.createdAt);

    // Relu au GET : métadonnées identiques.
    const list = await f.alice.listElements(f.boardId);
    const fetched = list.body.elements.find((e: { id: string }) => e.id === el.id);
    assert.equal(fetched.createdBy, 'meta1');
    assert.equal(fetched.updatedBy, 'meta2');
    assert.equal(fetched.createdAt, el.createdAt);
    assert.equal(fetched.updatedAt, patched.body.element.updatedAt);
  });
});