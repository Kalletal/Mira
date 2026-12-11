import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { newClient, startTestServer, type TestServer } from './helpers';
import { canCustomizeThumbnail } from '../thumbnails-routes';
import { openDb } from '../db';

/**
 * story-vignettes-personnalisees-miro — matrice I/O côté serveur :
 * REQ-03 (zone), REQ-06/07/08 (upload valide + refus nommés avec vignette intacte),
 * REQ-09 (persistance DTO /assets), REQ-10 (retour défaut), REQ-12 (403 non-créateur nommé),
 * REQ-13 (drapeau canCustomizeThumbnail). REQ-14 « board sans créateur » : non constructible —
 * boards.user_id est NOT NULL depuis E01 (décision demandeur 2026-12-11, branche défensive seule).
 */

/** Signature PNG réelle + remplissage arbitraire : le serveur ne fait que des magic bytes. */
function pngLikeBytes(totalBytes: number): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return totalBytes <= signature.length
    ? signature.subarray(0, Math.max(totalBytes, 8))
    : Buffer.concat([signature, Buffer.alloc(totalBytes - signature.length, 0x42)]);
}

const GIF_BYTES = Buffer.from('GIF89a!!!!', 'latin1');
const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

describe('Vignettes personnalisées — zone et upload', () => {
  let server: TestServer;

  before(async () => {
    server = await startTestServer();
  });

  after(async () => {
    await server.close();
  });

  /** Inscription + board créé ; retourne le client créateur et l'id du board. */
  async function boardOf(pseudo: string): Promise<{ client: ReturnType<typeof newClient>; boardId: string }> {
    const client = newClient(server.baseURL);
    await client.register(pseudo, 'motdepassevalide');
    const created = await client.createBoard(`Board de ${pseudo}`);
    assert.equal(created.status, 201);
    return { client, boardId: created.body.board.id };
  }

  /** Upload brut avec le cookie du client — hors helper JSON (Content-Type image requis). */
  async function uploadImage(
    client: ReturnType<typeof newClient>,
    boardId: string,
    bytes: Buffer | null,
    contentType = 'image/png',
  ) {
    const res = await fetch(`${server.baseURL}/api/boards/${boardId}/thumbnail-image`, {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        ...(client.cookieHeader ? { Cookie: client.cookieHeader } : {}),
      },
      // Copie Uint8Array : les types fetch du runtime n'acceptent pas Node.Buffer directement.
      body: bytes ? new Uint8Array(bytes) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => null) };
  }

  it('REQ-03/REQ-09 : pose d\'une zone par le créateur, lue dans la liste et au GET board', async () => {
    const { client, boardId } = await boardOf('vicki');
    const put = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 120, y: -40, w: 300, h: 300 } });
    assert.equal(put.status, 200);
    assert.deepEqual(put.body.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });

    // Persistance (REQ-09) : rechargement complet — liste des récents et ouverture relisent la zone.
    const list = await client.boards();
    assert.equal(list.status, 200);
    const row = list.body.boards.find((board: { id: string }) => board.id === boardId);
    assert.deepEqual(row?.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });
    const fetched = await client.getBoard(boardId);
    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });
  });

  it('REQ-10 : zone null → retour à l\'illustration par défaut', async () => {
    const { client, boardId } = await boardOf('wade');
    const put = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: null });
    assert.equal(put.status, 200);
    assert.equal(put.body.thumbnail, null);
    const fetched = await client.getBoard(boardId);
    assert.equal(fetched.body.board.thumbnail, null);

    // Champ requis : une PUT sans « zone » est un refus nommé, pas un effacement muet.
    const missing = await client.request('PUT', `/boards/${boardId}/thumbnail`, {});
    assert.equal(missing.status, 400);
    assert.match(String(missing.body.error), /zone/i);

    // Zone invalide : refus nommé et vignette (ici null) inchangée.
    const invalid = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 0, h: 10 } });
    assert.equal(invalid.status, 400);
    assert.match(String(invalid.body.error), /zone invalide/i);
  });

  it('REQ-12 : non-créateur refusé 403 nommé — les deux écritures, vignette intacte', async () => {
    const owner = await boardOf('yolo');
    const intruder = newClient(server.baseURL);
    await intruder.register('zack', 'motdepassevalide');

    // Pose d'abord une zone par le créateur, pour vérifier qu'elle survit au refus.
    await owner.client.request('PUT', `/boards/${owner.boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 100, h: 100 } });

    const forbidden = await intruder.request('PUT', `/boards/${owner.boardId}/thumbnail`, { zone: { x: 5, y: 5, w: 9, h: 9 } });
    assert.equal(forbidden.status, 403);
    assert.match(String(forbidden.body.error), /créateur/i);

    const forbiddenUpload = await uploadImage(intruder, owner.boardId, pngLikeBytes(64));
    assert.equal(forbiddenUpload.status, 403);
    assert.match(String(forbiddenUpload.body.error), /créateur/i);

    // REQ-08 : vignette existante inchangée après refus.
    const fetched = await owner.client.getBoard(owner.boardId);
    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 0, y: 0, w: 100, h: 100 });

    // Non authentifié : 401 avant toute considération de créateur.
    const anon = await fetch(`${server.baseURL}/api/boards/${owner.boardId}/thumbnail`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zone: null }),
    });
    assert.equal(anon.status, 401);

    // Board inexistant : 404 propre.
    const missing = await owner.client.request('PUT', '/boards/board-qui-n-existe-pas/thumbnail', { zone: null });
    assert.equal(missing.status, 404);
  });

  it('REQ-13 : drapeau canCustomizeThumbnail — vrai pour le créateur, faux pour un autre membre', async () => {
    const owner = await boardOf('ella');
    const other = newClient(server.baseURL);
    await other.register('fabrice', 'motdepassevalide');

    // PRD : « pas de restriction d'accès par board » — B ouvre le board A par son id, sans le voir en récents.
    const asOwner = await owner.client.getBoard(owner.boardId);
    assert.equal(asOwner.status, 200);
    assert.equal(asOwner.body.canCustomizeThumbnail, true);

    const asOther = await other.getBoard(owner.boardId);
    assert.equal(asOther.status, 200);
    assert.equal(asOther.body.canCustomizeThumbnail, false);

    // Les récents de B ne contiennent pas le board A (la vignette n'y est jamais posée).
    const listB = await other.boards();
    assert.ok(!listB.body.boards.some((board: { id: string }) => board.id === owner.boardId));
  });

  it('REQ-06/REQ-09 : upload PNG valide → vignette affichée et octets servis sous /assets', async () => {
    const { client, boardId } = await boardOf('gia');
    const bytes = pngLikeBytes(2048);
    const res = await uploadImage(client, boardId, bytes, 'image/png');
    assert.equal(res.status, 201);
    assert.ok(res.body.thumbnail?.kind === 'image', 'DTO image renvoyé');
    const url: string = res.body.thumbnail.url;
    assert.match(url, /^\/assets\/thumbnails\/[0-9a-f-]+\.png$/);

    // Les octets servis au montage /assets sont identiques à l'envoi (persistance REQ-09).
    const served = await fetch(`${server.baseURL}${url}`);
    assert.equal(served.status, 200);
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), bytes);

    // Le DTO des récents porte la vignette comme celle du GET board.
    const list = await client.boards();
    const row = list.body.boards.find((board: { id: string }) => board.id === boardId);
    assert.deepEqual(row?.thumbnail, { kind: 'image', url });

    // JPEG accepté lui aussi (les deux formats PNG/JPEG sont la surface de l'INV « format »).
    const jpeg = await uploadImage(client, boardId, JPEG_BYTES, 'image/jpeg');
    assert.equal(jpeg.status, 201);
    assert.match(String(jpeg.body.thumbnail?.url), /\.jpg$/);
  });

  it('REQ-07/REQ-08 : refus format (GIF) et taille (> 5 Mo) nommés — vignette précédente intacte', async () => {
    const { client, boardId } = await boardOf('hana');
    // Vignette active de référence avant les refus.
    await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 10, y: 20, w: 300, h: 300 } });

    const wrongFormat = await uploadImage(client, boardId, GIF_BYTES, 'image/gif');
    assert.equal(wrongFormat.status, 400);
    assert.match(String(wrongFormat.body.error), /PNG ou JPEG/i);

    // Magic bytes mentieux : Content-Type image/png mais corps GIF → refus format aussi.
    const lyingType = await uploadImage(client, boardId, GIF_BYTES, 'image/png');
    assert.equal(lyingType.status, 400);
    assert.match(String(lyingType.body.error), /PNG ou JPEG/i);

    // Plafond 5 Mo : signature PNG valide + dépassement du plafond confirmée demandeur.
    const oversized = pngLikeBytes(5 * 1024 * 1024 + 1024);
    const tooBig = await uploadImage(client, boardId, oversized, 'image/png');
    assert.equal(tooBig.status, 400);
    assert.match(String(tooBig.body.error), /5 Mo maximum/i);

    // Corps vide : refus nommé, pas d'asset écrit.
    const empty = await uploadImage(client, boardId, Buffer.alloc(0));
    assert.equal(empty.status, 400);
    assert.match(String(empty.body.error), /PNG ou JPEG/i);

    // REQ-08 : la vignette zone initiale est restée inchangée après tous les refus.
    const fetched = await client.getBoard(boardId);
    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 10, y: 20, w: 300, h: 300 });
  });

  it('REQ-03 (frontière serveur) : zone w≠h refusée nommément — la vignette reste un carré', async () => {
    const { client, boardId } = await boardOf('wilma');
    await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 300, h: 100 } });

    const refused = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 5, y: 5, w: 90, h: 91 } });
    assert.equal(refused.status, 400);
    assert.match(String(refused.body.error), /carré/i);

    // Rien n'a été stocké : le board garde l'illustration par défaut.
    const fetched = await client.getBoard(boardId);
    assert.equal(fetched.body.board.thumbnail, null);
  });

  // ---------- story-vignette-emoji-recherche — kind emoji au même PUT (REQ-05..REQ-08 socle) ----------

  it('REQ-05 : pose d\'un émoji du jeu, DTO persistant relus deux fois (rechargement ×2 simulé)', async () => {
    const { client, boardId } = await boardOf('jonas');
    // D'abord une zone : le kind emoji REMPLACE toute source précédente (contrat #selecteur-vignette).
    await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 120, h: 120 } });

    const put = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: '2600.svg' }); // ☀️ soleil — cas de la story.
    assert.equal(put.status, 200);
    assert.deepEqual(put.body.thumbnail, { kind: 'emoji', file: '2600.svg' });

    // Persistance sans migration : GET board ×2 (rechargements successifs) relisent le même DTO.
    const first = await client.getBoard(boardId);
    assert.deepEqual(first.body.board.thumbnail, { kind: 'emoji', file: '2600.svg' });
    const second = await client.getBoard(boardId);
    assert.deepEqual(second.body.board.thumbnail, { kind: 'emoji', file: '2600.svg' });
    // Le DTO des récents le porte aussi — la tuile et la puce barre consomment la même lecture.
    const list = await client.boards();
    const row = list.body.boards.find((board: { id: string }) => board.id === boardId);
    assert.deepEqual(row?.thumbnail, { kind: 'emoji', file: '2600.svg' });
  });

  it('REQ-08 hérité : fichier hors allowlist ET chemin douteux refusés nommément — vignette intacte', async () => {
    const { client, boardId } = await boardOf('kim');
    // Vignette emoji active de référence avant les refus.
    const before = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: '2600.svg' });
    assert.equal(before.status, 200);

    // Fichier hors jeu embarqué : format sûr MAIS absent du référentiel → refus nommé.
    const unknown = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: 'FFFF-FFFF.svg' });
    assert.equal(unknown.status, 400);
    assert.match(String(unknown.body.error), /jeu OpenMoji/i);

    // Chemin douteux : la regex ceinture refuse AVANT toute comparaison (jamais de segment chemin).
    const traversal = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: '../secrets.svg' });
    assert.equal(traversal.status, 400);
    assert.match(String(traversal.body.error), /visuel OpenMoji/i);

    // Types non fichier : refus nommé également.
    const numeric = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: 2600 });
    assert.equal(numeric.status, 400);

    // Le visuel hors allowlist ne se relit jamais : parseStoredThumbnail retombe sur le défaut —
    // assertion directe du garde (même double garde que les éléments émoji posés).
    const { parseStoredThumbnail } = await import('../thumbnails-routes');
    assert.equal(parseStoredThumbnail(JSON.stringify({ kind: 'emoji', file: '../secrets.svg' })), null);

    // La vignette emoji existante est restée inchangée après tous les refus.
    const fetched = await client.getBoard(boardId);
    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'emoji', file: '2600.svg' });
  });

  it('REQ-05 : emoji null ramasse le kind émoji comme les deux autres sources (retour au défaut)', async () => {
    const { client, boardId } = await boardOf('lia');
    await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: '1f600.svg' });

    // « Revenir à l'illustration par défaut » ramasse TROIS sources : zone null ET emoji null.
    const reset = await client.request('PUT', `/boards/${boardId}/thumbnail`, { emoji: null });
    assert.equal(reset.status, 200);
    assert.equal(reset.body.thumbnail, null);
    const fetched = await client.getBoard(boardId);
    assert.equal(fetched.body.board.thumbnail, null);

    // Corps vide : refus nommé toujours en place (message élargi zone/emoji).
    const missing = await client.request('PUT', `/boards/${boardId}/thumbnail`, {});
    assert.equal(missing.status, 400);
    assert.match(String(missing.body.error), /zone/i);
  });

  it('REQ-06 : non-créateur refusé 403 nommé sur la pose émoji — vignette du créateur intacte', async () => {
    const owner = await boardOf('milo');
    const intruder = newClient(server.baseURL);
    await intruder.register('nina', 'motdepassevalide');

    await owner.client.request('PUT', `/boards/${owner.boardId}/thumbnail`, { emoji: '2600.svg' });

    const forbidden = await intruder.request('PUT', `/boards/${owner.boardId}/thumbnail`, { emoji: '1f4e6.svg' });
    assert.equal(forbidden.status, 403);
    assert.match(String(forbidden.body.error), /créateur/i);

    // REQ-08 : aucune mutation émise par le refus — la vignette émoji du créateur survit.
    const fetched = await owner.client.getBoard(owner.boardId);
    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'emoji', file: '2600.svg' });
  });

  it('REQ-14 : prémisse du schéma assertionnée (user_id NOT NULL) + branche défensive « sans créateur → autorisé »', () => {
    // La justification entière de l'exception v1 repose sur la contrainte — elle est testée, pas supposée :
    // un board SANS créateur ne peut pas être inséré (NOT NULL depuis E01).
    const db = openDb(':memory:');
    try {
      assert.throws(() => db.prepare("INSERT INTO boards (id, name) VALUES ('b-sans-createur', 'Legacy')").run());
    } finally {
      db.close();
    }
    // Et si un jour la contrainte sautait : branche défensive de canCustomizeThumbnail — tout membre autorisé.
    assert.equal(canCustomizeThumbnail({ id: 'b2', user_id: null }, 7), true);
    assert.equal(canCustomizeThumbnail({ id: 'b3', user_id: 1 }, 7), false);
  });
});