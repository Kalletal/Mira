/** Tests unitaires du presse-papiers PUR (story copier/coller — REQ-01..REQ-04/REQ-07/REQ-09/REQ-10) :
 *  même pattern que selection.test.ts / history.test.ts, node:test + assert/strict sur import direct.
 *  Couvre la matrice I/O côté cœur testable sans React : copie vide → null (REQ-10), disposition
 *  relative préservée quelle que soit l'ancre (curseur vs centre visible — le repli est un choix de la
 *  vue, le pur ne connaît qu'une ancre monde), empilement des répétitions au pas fixe diagonal, liens
 *  cadre-copies rattachés ou détachés selon que le parent est copié ou non (REQ-07), et foncteur pur du
 *  collage — duplication sans jamais toucher le contenu (REQ-09) ni le consommer (REQ-03). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PASTE_STACK_STEP, planCopy, planPasteSpecs, type ClipboardContent, type ClipboardSource } from '../src/clipboard';

/** Forme d'élément factice — BoardElement structurellement satisfait ClipboardSource. */
function element(id: string, overrides: Partial<ClipboardSource> = {}): ClipboardSource {
  return { id, type: 'shape', x: 0, y: 0, w: 100, h: 50, payload: {}, ...overrides };
}

describe('clipboard — planCopy (REQ-01/REQ-10)', () => {
  it('sélection vide / ids inconnus → null : la vue n\'a rien à coller, zéro appel possible', () => {
    assert.equal(planCopy([], new Set()), null);
    const elements = [element('a'), element('b')];
    assert.equal(planCopy(elements, new Set()), null); // sélection vide.
    assert.equal(planCopy(elements, new Set(['zzz'])), null); // ids étrangers au board.
  });

  it('snapshots la sélection avec positions RELATIVES à l\'origine de sa bbox', () => {
    const elements = [
      element('far', { x: 800, y: 640 }),
      element('origin', { x: 120.4, y: 79.6, w: null, h: null, payload: { content: 'coucou' } }), // arrondi + dims nulles (texte).
    ];
    const content = planCopy(elements, new Set(['far', 'origin']));
    assert.notEqual(content, null);
    assert.equal(content!.items.length, 2); // l'ordre suit la liste source.
    // Origine = coin haut-gauche arrondi de la bbox → (120, 80).
    const byId = new Map(content!.items.map((item) => [item.sourceId, item]));
    assert.deepEqual({ x: byId.get('origin')!.relX, y: byId.get('origin')!.relY }, { x: 0, y: 0 });
    assert.deepEqual({ x: byId.get('far')!.relX, y: byId.get('far')!.relY }, { x: 800 - 120, y: 640 - 80 });
    // Payload porté tel quel ; dims nulles conservées telles quelles.
    assert.equal(byId.get('origin')!.payload.content, 'coucou');
    assert.equal(byId.get('origin')!.w, null);
    assert.equal(byId.get('far')!.w, 100);
  });

  it('capture le pointeur cadre d\'origine (parentSourceId) pour les liens REQ-07', () => {
    const elements = [
      element('frame', { type: 'frame' }),
      element('member', { payload: { frameId: 'frame', content: 'x' } }),
      element('loose'), // pas de pointeur : parentSourceId null.
    ];
    const byId = new Map(planCopy(elements, new Set(['frame', 'member', 'loose']))!.items.map((item) => [item.sourceId, item]));
    assert.equal(byId.get('member')!.parentSourceId, 'frame');
    assert.equal(byId.get('frame')!.parentSourceId, null);
    assert.equal(byId.get('loose')!.parentSourceId, null);
  });

  it('copie profondément le payload — muter la source après copie ne change pas le contenu', () => {
    const payload = { content: 'avant' };
    const source = element('a', { payload });
    const content = planCopy([source], new Set(['a']))!;
    payload.content = 'après'; // mutation de la ligne source — le snapshot ne doit pas suivre.
    assert.equal(content.items[0].payload.content, 'avant');
  });
});

describe('clipboard — planPasteSpecs (REQ-02/REQ-03)', () => {
  const selection = [element('a', { x: 100, y: 90 }), element('b', { x: 260, y: 45 })]; // origine bbox PER-AXE : (minX 100, minY 45).
  const content = planCopy(selection, new Set(['a', 'b'])) as ClipboardContent;
  // a → rel (0, 45) ; b → rel (160, 0).

  it('premier collage : l\'origine de la bbox tombe EXACTEMENT sous l\'ancre, disposition relative préservée', () => {
    // Ancre « curseur » comme ancre « centre visible » — le pur ne connaît qu'une position monde.
    const plans = planPasteSpecs(content, { x: 400.6, y: 250.2 }, 0);
    assert.equal(plans.length, 2);
    assert.deepEqual({ x: plans[0].spec.x, y: plans[0].spec.y }, { x: 401, y: 295 }); // a : ancre + rel (0, 45).
    assert.deepEqual({ x: plans[1].spec.x, y: plans[1].spec.y }, { x: 561, y: 250 }); // b : ancre + rel (160, 0).
    for (const plan of plans) assert.equal(plan.linkToSourceId, undefined); // pas de cadre dans ce contenu.
  });

  it('chaque répétition décale tout d\'un pas fixe PASTE_STACK_STEP en diagonale', () => {
    const anchor = { x: 0, y: 0 };
    const first = planPasteSpecs(content, anchor, 0);
    const second = planPasteSpecs(content, anchor, 1);
    assert.deepEqual({ x: second[0].spec.x, y: second[0].spec.y }, { x: PASTE_STACK_STEP, y: PASTE_STACK_STEP + 45 }); // ancre (0,0) + 1 pas + rel de a.
    for (let i = 0; i < first.length; i += 1) {
      assert.equal(second[i].spec.x - first[i].spec.x, PASTE_STACK_STEP);
      assert.equal(second[i].spec.y - first[i].spec.y, PASTE_STACK_STEP); // diagonal — les DEUX axes.
    }
    // Répétition lointaine sous une autre ancre — position absolue = ancre + n pas + rel.
    const third = planPasteSpecs(content, { x: 50, y: -20 }, 3);
    assert.deepEqual({ x: third[0].spec.x, y: third[0].spec.y }, { x: 50 + 72, y: -20 + 72 + 45 }); // ancre + 3 pas + rel de a.
    // Variante directe et sans ambiguïté : même ancre, deux repeatIndex → écart exact n pas par élément.
    const atZero = planPasteSpecs(content, { x: 123, y: -77 }, 0);
    const atThree = planPasteSpecs(content, { x: 123, y: -77 }, 3);
    for (let i = 0; i < first.length; i += 1) {
      assert.equal(atThree[i].spec.x - atZero[i].spec.x, 3 * PASTE_STACK_STEP);
      assert.equal(atThree[i].spec.y - atZero[i].spec.y, 3 * PASTE_STACK_STEP);
    }
  });

  it('index négatif ou fractionnaire borné : jamais de collage AVANT l\'ancre', () => {
    const negative = planPasteSpecs(content, { x: 10, y: 10 }, -3);
    assert.deepEqual({ x: negative[0].spec.x, y: negative[0].spec.y }, { x: 10 + 0, y: 10 + 45 }); // pas de décalage avant l'ancre ; rel de a (0, 45).
    const fractional = planPasteSpecs(content, { x: 10, y: 10 }, 1.9);
    assert.deepEqual({ x: fractional[0].spec.x, y: fractional[0].spec.y }, { x: 10 + PASTE_STACK_STEP, y: 10 + PASTE_STACK_STEP + 45 }); // trunc → 1 cran.
  });

  it('foncteur pur : rejouer les mêmes entrées produit les mêmes specs et ne mute JAMAIS le contenu', () => {
    const before = JSON.stringify(content);
    const first = planPasteSpecs(content, { x: 7, y: 8 }, 0);
    const again = planPasteSpecs(content, { x: 7, y: 8 }, 0);
    assert.deepEqual(first, again); // REQ-03 — collage répété non consommé : même contenu re-collable.
    assert.equal(JSON.stringify(content), before); // REQ-09 — duplication sans toucher le presse-papiers.
  });

  it('presse-papiers null ou vide → aucune spec (REQ-10)', () => {
    assert.deepEqual(planPasteSpecs(null, { x: 0, y: 0 }, 0), []);
    assert.deepEqual(planPasteSpecs({ items: [] }, { x: 0, y: 0 }, 4), []);
  });

  it('dims nulles (texte auto-largeur) mappées en omis — gabarits serveur au recollage', () => {
    const textContent = planCopy([element('t', { type: 'text', w: null, h: null })], new Set(['t']))!;
    const plans = planPasteSpecs(textContent, { x: 0, y: 0 }, 0);
    assert.equal(plans[0].spec.w, undefined);
    assert.equal(plans[0].spec.h, undefined);
  });
});

describe('clipboard — liens cadre-copies (REQ-07)', () => {
  it('membre dont le cadre est COPIÉ dans le même contenu → linkToSourceId, spec POST détachée', () => {
    const elements = [element('F', { type: 'frame' }), element('M1', { payload: { frameId: 'F' } })];
    const content = planCopy(elements, new Set(['F', 'M1']))!;
    const plans = planPasteSpecs(content, { x: 0, y: 0 }, 0);
    const bySource = new Map(plans.map((plan) => [plan.sourceId, plan]));
    assert.equal(bySource.get('M1')!.linkToSourceId, 'F'); // la vue re-rattachera par PATCH vers le NOUVEAU id.
    assert.equal(bySource.get('F')!.linkToSourceId, undefined);
    // La spec POST ne porte JAMAIS l'ancien frameId — les copies naissent détachées (jamais d'accroche
    // parasite au cadre original qui vit encore sur le board).
    assert.ok(!('frameId' in (bySource.get('M1')!.spec.payload ?? {})));
  });

  it('membre dont le cadre N\'EST PAS copié → copie détachée, aucun lien', () => {
    const elements = [element('F', { type: 'frame' }), element('M1', { payload: { frameId: 'F' } })];
    const content = planCopy(elements, new Set(['M1']))!; // cadre exclu de la sélection.
    const plans = planPasteSpecs(content, { x: 0, y: 0 }, 0);
    assert.equal(plans[0].linkToSourceId, undefined);
    assert.ok(!('frameId' in (plans[0].spec.payload ?? {})));
  });

  it('cadre membre d\'un AUTRE cadre copié → même rattachement (imbrication)', () => {
    const elements = [element('G', { type: 'frame' }), element('F', { type: 'frame', payload: { frameId: 'G' } }), element('M1', { payload: { frameId: 'F' } })];
    const content = planCopy(elements, new Set(['G', 'F', 'M1']))!;
    const plans = planPasteSpecs(content, { x: 0, y: 0 }, 0);
    const bySource = new Map(plans.map((plan) => [plan.sourceId, plan]));
    assert.equal(bySource.get('F')!.linkToSourceId, 'G');
    assert.equal(bySource.get('M1')!.linkToSourceId, 'F'); // chaque niveau garde SON parent.
  });

  it('le payload NON-cadre (content, couleur…) survit intact au stripping du frameId', () => {
    const elements = [element('F', { type: 'frame' }), element('M1', { payload: { frameId: 'F', content: 'note', color: '#fff' } })];
    const plans = planPasteSpecs(planCopy(elements, new Set(['F', 'M1']))!, { x: 0, y: 0 }, 0);
    assert.deepEqual(plans[1].spec.payload, { content: 'note', color: '#fff' });
  });
});

describe('clipboard — epic-gestion-comptes-admin S2 (AD-9) : auteur « Compte supprimé » jamais recopié', () => {
  it('planCopy retire payload.author quand il vaut le libellé système ; les autres auteurs passent tels quels', () => {
    // Critère mesurable du plan : un post-it CONSERVÉ d'un compte supprimé, copié puis recollé (ou
    // rejoué en Ctrl+Z via elementToCreateSpec côté vue), ne réémet JAMAIS 400 « auteur système réservé ».
    const elements = [
      element('gone', { type: 'sticky', payload: { author: 'Compte supprimé', content: 'note conservée' } }),
      element('weird', { type: 'sticky', payload: { author: 'COMPTE SUPPRIMÉ ', content: 'casse/espaces also system label' } }), // NOCASE + trim.
      element('alive', { type: 'sticky', payload: { author: 'alice', content: 'auteur réel' } }),
    ];
    const byId = new Map(planCopy(elements, new Set(['gone', 'weird', 'alive']))!.items.map((item) => [item.sourceId, item]));
    assert.ok(!('author' in byId.get('gone')!.payload), 'libellé exact retiré du payload recopié');
    assert.equal(byId.get('gone')!.payload.content, 'note conservée', 'le reste du payload survit');
    assert.ok(!('author' in byId.get('weird')!.payload), 'comparaison insensible à la casse et trimés');
    assert.equal((byId.get('alive')!.payload as { author?: unknown }).author, 'alice', 'un auteur réel est porté tel quel');
  });
});