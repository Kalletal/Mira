import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { BoardElement } from '../src/api';
import {
  CSV_UTF8_BOM,
  CUSTOM_TEMPLATES_STORAGE_KEY,
  buildCsvExport,
  buildStyleUndoBefore,
  computePngCanvasSize,
  copyElementAsPng,
  deleteCustomTemplate,
  escapeCsvCell,
  extractStyleSnapshot,
  formatFrenchDateTime,
  loadCustomTemplates,
  parsePolygonPoints,
  planCustomTemplateInsert,
  pngFilenameForElement,
  saveCustomTemplate,
  stylePatchForTarget,
  wrapTextLines,
  type StorageLike,
} from '../src/element-export';

function makeElement(overrides: Partial<BoardElement> = {}): BoardElement {
  return {
    id: 'el-1',
    boardId: 'board-1',
    type: 'sticky',
    x: 100,
    y: 200,
    w: 200,
    h: 200,
    payload: { content: 'Bonjour', color: '#fcf4a1' },
    lockLevel: 'none',
    lockedBy: null,
    createdAt: '2026-12-14T10:30:00Z',
    updatedAt: '2026-12-14T11:45:00Z',
    createdBy: 'alice',
    updatedBy: 'bob',
    ...overrides,
  };
}

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

describe('element-export — Copier / Coller le style (M-2)', () => {
  it('copie le style complet d un post-it et l applique sur un autre sans écraser contenu/auteur/étiquettes/lien', () => {
    const source = makeElement({
      payload: {
        content: 'Source texte',
        color: '#ffb97b',
        fontFamily: 'caveat',
        fontSize: 24,
        bold: true,
        italic: true,
        underline: true,
        strikethrough: true,
        align: 'left',
        vAlign: 'top',
        lineHeight: 1.5,
        bullets: true,
        orderedList: false,
        textHighlight: '#fff6b6',
        author: 'alice',
        tags: ['urgent'],
        linkUrl: 'https://example.com',
      },
    });

    const snap = extractStyleSnapshot(source);
    assert.ok(snap);
    assert.equal(snap.color, '#ffb97b');
    assert.equal(snap.fontFamily, 'caveat');
    assert.equal(snap.fontSize, 24);
    assert.equal(snap.bold, true);
    assert.equal(snap.underline, true);
    assert.equal(snap.strikethrough, true);
    assert.equal(snap.vAlign, 'top');
    assert.equal(snap.bullets, true);

    const patch = stylePatchForTarget(snap, 'sticky');
    assert.ok(patch);
    assert.equal(patch.color, '#ffb97b');
    assert.equal(patch.fontFamily, 'caveat');
    assert.equal(patch.fontSize, 24);
    assert.equal(patch.bold, true);
    assert.equal(patch.italic, true);
    assert.equal(patch.underline, true);
    assert.equal(patch.strikethrough, true);
    assert.equal(patch.align, 'left');
    assert.equal(patch.vAlign, 'top');
    assert.equal(patch.lineHeight, 1.5);
    assert.equal(patch.bullets, true);
    assert.equal(patch.orderedList, false);
    assert.equal(patch.textHighlight, '#fff6b6');
    // Jamais de contenu ni métadonnées dans le patch style.
    assert.equal('content' in patch, false);
    assert.equal('tags' in patch, false);
    assert.equal('author' in patch, false);
    assert.equal('linkUrl' in patch, false);
    assert.equal('frameId' in patch, false);
    assert.equal('zIndex' in patch, false);
  });

  it('gère les transferts inter-types de façon serveur-valide (shape transparente -> sticky, text -> shape)', () => {
    const transparentShape = makeElement({
      type: 'shape',
      payload: {
        shape: 'rectangle',
        color: 'transparent',
        textColor: '#305bab',
        strokeColor: '#bd0a0a',
        strokeWidth: 4,
        bold: true,
      },
    });
    const shapeSnap = extractStyleSnapshot(transparentShape);
    assert.ok(shapeSnap);

    // Vers sticky : jamais de 'transparent', strokeColor ou textColor (refusés serveur sur sticky).
    const stickyPatch = stylePatchForTarget(shapeSnap, 'sticky');
    assert.ok(stickyPatch);
    assert.equal('color' in stickyPatch, false);
    assert.equal('strokeColor' in stickyPatch, false);
    assert.equal('textColor' in stickyPatch, false);
    assert.equal(stickyPatch.bold, true);

    // Vers text : reprend l'encre textColor de la forme.
    const textPatch = stylePatchForTarget(shapeSnap, 'text');
    assert.ok(textPatch);
    assert.equal(textPatch.color, '#305bab');

    // Vers shape : reprend fill, textColor et bordure.
    const shapePatch = stylePatchForTarget(shapeSnap, 'shape');
    assert.ok(shapePatch);
    assert.equal(shapePatch.color, 'transparent');
    assert.equal(shapePatch.textColor, '#305bab');
    assert.equal(shapePatch.strokeColor, '#bd0a0a');
    assert.equal(shapePatch.strokeWidth, 4);

    // Types non stylables : null.
    assert.equal(extractStyleSnapshot(makeElement({ type: 'frame' })), null);
    assert.equal(stylePatchForTarget(shapeSnap, 'table'), null);
  });

  it('buildStyleUndoBefore produit des valeurs valides côté serveur pour restaurer via Ctrl+Z', () => {
    const bareTarget = makeElement({
      type: 'sticky',
      payload: { content: 'Cible', color: '#f3f5f7' },
    });
    const source = makeElement({
      type: 'sticky',
      payload: { color: '#65e08a', fontFamily: 'caveat', fontSize: 32, bold: true, align: 'right', vAlign: 'bottom', lineHeight: 2 },
    });
    const patch = stylePatchForTarget(extractStyleSnapshot(source), 'sticky')!;
    const before = buildStyleUndoBefore(bareTarget, patch);
    assert.equal(before.color, '#f3f5f7');
    assert.equal(before.fontFamily, 'noto-sans'); // jamais null (refusé serveur)
    assert.equal(before.fontSize, null); // retire fontSize explicite
    assert.equal(before.bold, false);
    assert.equal(before.align, 'center'); // jamais null (refusé serveur)
    assert.equal(before.vAlign, null);
    assert.equal(before.lineHeight, null);
    assert.equal(before.textHighlight, 'transparent');
  });
});

describe('element-export — Export CSV Excel UTF-8 BOM (M-6)', () => {
  it('échappe correctement RFC 4180 (point-virgule, guillemets, sauts de ligne, accents)', () => {
    assert.equal(escapeCsvCell('simple'), 'simple');
    assert.equal(escapeCsvCell('avec;point-virgule'), '"avec;point-virgule"');
    assert.equal(escapeCsvCell('citation "A"'), '"citation ""A"""');
    assert.equal(escapeCsvCell('ligne 1\nligne 2'), '"ligne 1\nligne 2"');
  });

  it('exporte un post-it avec BOM UTF-8, délimiteur ; et toutes les colonnes attendues', () => {
    const sticky = makeElement({
      payload: {
        content: 'Idée été ;\n"priorité" haute',
        color: '#fcf4a1',
        tags: ['atelier', 'Q1'],
        author: 'alice',
        linkUrl: 'https://mira.local/doc',
      },
    });
    const { content, filename } = buildCsvExport([sticky]);
    assert.ok(content.startsWith(CSV_UTF8_BOM), 'commence par le BOM UTF-8 \\uFEFF');
    assert.ok(filename.endsWith('.csv'));
    const raw = content.slice(1);
    const [header, ...rest] = raw.split('\r\n');
    assert.equal(header, 'Type;Contenu;Étiquettes;Auteur;Couleur;Lien');
    const rowText = rest.join('\r\n');
    assert.equal(
      rowText,
      'Pense-bête;"Idée été ;\n""priorité"" haute";atelier, Q1;alice;#fcf4a1;https://mira.local/doc',
    );
  });

  it('exporte directement la matrice rows pour un tableau unique', () => {
    const table = makeElement({
      type: 'table',
      payload: {
        rows: [
          ['Équipe', 'Statut'],
          ['Produit', 'En cours ; "ok"'],
        ],
      },
    });
    const { content, filename } = buildCsvExport([table]);
    assert.ok(content.startsWith(CSV_UTF8_BOM));
    assert.equal(content.slice(1), 'Équipe;Statut\r\nProduit;"En cours ; ""ok"""');
    assert.equal(filename, 'equipe.csv');
  });
});

describe('element-export — Helpers PNG et repli téléchargement (M-3)', () => {
  it('calcule les dimensions (y compris texte auto-enveloppé > 640px), enveloppe le texte avec puces/numéros et parse les polygones', () => {
    const textEl = makeElement({ type: 'text', w: null, h: null, payload: { content: 'Bonjour\nle monde', fontSize: 20 } });
    const size = computePngCanvasSize(textEl);
    assert.ok(size.width >= 160 && size.height >= 48);

    // Un paragraphe unique très long plafonné à 640px doit croître en hauteur selon le nombre de lignes enveloppées.
    const longSingleLine = makeElement({
      type: 'text',
      w: null,
      h: null,
      payload: { content: 'mot '.repeat(80).trim(), fontSize: 20 },
    });
    const longSize = computePngCanvasSize(longSingleLine);
    assert.equal(longSize.width, 640);
    assert.ok(longSize.height > size.height * 2, `hauteur enveloppée attendue (${longSize.height} > ${size.height * 2})`);

    const wrapped = wrapTextLines('alpha beta gamma\ndelta', 60, (s) => s.length * 8, { orderedList: true });
    assert.ok(wrapped[0].startsWith('1. '));
    assert.ok(wrapped.some((line) => line.startsWith('2. ')));

    const pts = parsePolygonPoints('50,0 100,50 50,100 0,50', 200, 100);
    assert.deepEqual(pts, [
      { x: 100, y: 0 },
      { x: 200, y: 50 },
      { x: 100, y: 100 },
      { x: 0, y: 50 },
    ]);
    assert.equal(pngFilenameForElement(makeElement({ payload: { content: 'Équipe Café!' } })), 'equipe-cafe.png');
  });

  it('écrit dans le presse-papiers quand disponible, et télécharge en repli sinon', async () => {
    const el = makeElement({ payload: { content: 'Mon post-it' } });
    const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });

    let copiedBlob: Blob | null = null;
    let downloaded: { blob: Blob; filename: string } | null = null;

    const ok = await copyElementAsPng(el, {
      render: async () => fakeBlob,
      writeClipboard: async (b) => { copiedBlob = b; },
      download: (b, filename) => { downloaded = { blob: b, filename }; },
    });
    assert.equal(ok.mode, 'clipboard');
    assert.equal(copiedBlob, fakeBlob);
    assert.equal(downloaded, null);

    // Repli automatique quand le presse-papiers échoue (NotAllowedError).
    const fallback = await copyElementAsPng(el, {
      render: async () => fakeBlob,
      writeClipboard: async () => { throw new Error('NotAllowedError'); },
      download: (b, filename) => { downloaded = { blob: b, filename }; },
    });
    assert.equal(fallback.mode, 'download');
    assert.equal(fallback.filename, 'mon-post-it.png');
    assert.deepEqual(downloaded, { blob: fakeBlob, filename: 'mon-post-it.png' });
  });
});

describe('element-export — Modèles personnels localStorage (M-5)', () => {
  it('enregistre, recharge, projette au centre du viewport et supprime des modèles personnels', () => {
    const store = memoryStorage();

    // Nom vide refusé.
    const emptyRes = saveCustomTemplate('   ', [makeElement()], store);
    assert.ok(emptyRes.error);
    assert.equal(loadCustomTemplates(store).length, 0);

    // Image avec URL locale /assets/images/... refusée explicitement (POST serveur exige http(s)://).
    const localImgRes = saveCustomTemplate(
      'Photo locale',
      [makeElement({ type: 'image', payload: { url: '/assets/images/abc.png' } })],
      store,
    );
    assert.ok(localImgRes.error);
    assert.equal(loadCustomTemplates(store).length, 0);

    // Sauvegarde d'un post-it avec frameId/zIndex : nettoyés dans le modèle.
    const sticky = makeElement({
      x: 320,
      y: 440,
      w: 200,
      h: 200,
      payload: { content: 'Modèle rétro', color: '#87e5dd', frameId: 'frame-9', zIndex: 12 },
    });
    const saved = saveCustomTemplate('Carte rétro', [sticky], store, '2026-12-14T18:00:00Z');
    assert.equal(saved.error, undefined);
    assert.ok(saved.template);
    assert.equal(saved.template.name, 'Carte rétro');
    assert.equal(saved.template.items[0].dx, 0);
    assert.equal(saved.template.items[0].dy, 0);
    assert.equal('frameId' in saved.template.items[0].payload, false);
    assert.equal('zIndex' in saved.template.items[0].payload, false);

    // Persistance sous la clé `mira-custom-templates`.
    assert.ok(store.data.has(CUSTOM_TEMPLATES_STORAGE_KEY));
    const reloaded = loadCustomTemplates(store);
    assert.equal(reloaded.length, 1);
    assert.equal(reloaded[0].name, 'Carte rétro');

    // Projection centrée au viewport (500, 400) -> 200×200 centré à (400, 300).
    const bodies = planCustomTemplateInsert(reloaded[0], { x: 500, y: 400 });
    assert.equal(bodies.length, 1);
    assert.equal(bodies[0].x, 400);
    assert.equal(bodies[0].y, 300);
    assert.equal(bodies[0].payload.color, '#87e5dd');

    // Suppression.
    const remaining = deleteCustomTemplate(reloaded[0].id, store);
    assert.equal(remaining.length, 0);
    assert.equal(loadCustomTemplates(store).length, 0);
  });

  it('résiste aux données localStorage corrompues sans exception', () => {
    const store = memoryStorage();
    store.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, '{not-json');
    assert.deepEqual(loadCustomTemplates(store), []);
    store.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify([{ bad: true }, { id: 'x', name: 'ok', createdAt: 'now', items: [{ type: 'invalid', dx: 0, dy: 0, w: 10, h: 10, payload: {} }] }]));
    assert.deepEqual(loadCustomTemplates(store), []);
  });

  it('formatFrenchDateTime gère ISO valides et replis propres', () => {
    assert.equal(formatFrenchDateTime(null), '—');
    assert.equal(formatFrenchDateTime('invalide'), '—');
    const formatted = formatFrenchDateTime('2026-12-14T15:30:00Z');
    assert.match(formatted, /2026/);
    assert.match(formatted, /à/);
  });
});
