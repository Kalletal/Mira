import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { THUMB_VIEWBOX, thumbnailShapes, type ThumbElement, type ThumbZone } from '../src/boardThumbArt';

/**
 * story-vignettes-personnalisees-miro — module pur de rendu schématique de la zone vignette.
 * On teste la MATHÉMATIQUE du mapping monde → carré 0..100, le clipping et les replis ;
 * pas de fidélité visuelle (décision demandeur 2026-12-11, option a : schématique assumé).
 */

const ZONE: ThumbZone = { x: 0, y: 0, w: 100, h: 100 }; // échelle 1:1 pour les assertions.

function shape(overrides: Partial<ThumbElement> & Pick<ThumbElement, 'type' | 'x' | 'y'>): ThumbElement {
  return { w: null, h: null, payload: {}, ...overrides } as ThumbElement;
}

describe('boardThumbArt — thumbnailShapes', () => {
  it('forme entière dans la zone : mapping monde → repère vignette à l\'échelle 1:1', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: 50, y: 20, w: 30, h: 10, payload: { shape: 'rectangle', color: '#ff0000' } })],
      ZONE,
    );
    assert.deepEqual(shapes, [{ kind: 'rect', x: 50, y: 20, w: 30, h: 10, fill: '#ff0000' }]);
  });

  it('ellipse conservée comme ellipse — le losange tombe en rect (schématique)', () => {
    const shapes = thumbnailShapes(
      [
        shape({ type: 'shape', x: 0, y: 0, w: 20, h: 10, payload: { shape: 'ellipse' } }),
        shape({ type: 'shape', x: 30, y: 0, w: 20, h: 10, payload: { shape: 'diamond' } }),
      ],
      ZONE,
    );
    assert.equal(shapes[0].kind, 'ellipse');
    if (shapes[0].kind === 'ellipse') {
      assert.equal(shapes[0].cx, 10);
      assert.equal(shapes[0].cy, 5);
      assert.equal(shapes[0].rx, 10);
      assert.equal(shapes[0].ry, 5);
    }
    assert.equal(shapes[1].kind, 'rect');
  });

  it('zone décalée : translation du repère avant échelle', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: 120, y: -40, w: 50, h: 50, payload: { shape: 'rectangle' } })],
      { x: 100, y: -60, w: 100, h: 100 },
    );
    // monde (120,-40) → vignette (20, 20).
    assert.deepEqual(shapes[0], { kind: 'rect', x: 20, y: 20, w: 50, h: 50, fill: '#1f2328' });
  });

  it('élément à moitié hors zone : portion intersectée clippée aux bords du carré', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: -20, y: -20, w: 40, h: 40, payload: { shape: 'rectangle' } })],
      ZONE,
    );
    // Intersection (0..20, 0..20) dans le repère 1:1.
    assert.deepEqual(shapes[0], { kind: 'rect', x: 0, y: 0, w: 20, h: 20, fill: '#1f2328' });
  });

  it('élément entièrement hors zone : ignoré (pas de forme parasite)', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: 500, y: 500, w: 10, h: 10, payload: {} })],
      ZONE,
    );
    assert.deepEqual(shapes, []);
  });

  it('texte : balisage riche stripped, encre par défaut, ancrage haut-gauche de la portion', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'text', x: 10, y: 5, w: 80, h: 24, payload: { content: '<b>Bonjour</b>   <br/>monde', fontSize: 16 } })],
      ZONE,
    );
    assert.equal(shapes.length, 1);
    const text = shapes[0];
    assert.equal(text.kind, 'text');
    if (text.kind === 'text') {
      assert.equal(text.text, 'Bonjour monde');
      assert.equal(text.color, '#1f2328'); // encre par défaut — couleurs d'encre inchangées.
      assert.equal(text.x, 10);
      assert.equal(text.y, 5 + 16); // ancrée sur la ligne de base du contenu monde.
    }
  });

  it('image : href local prioritaire, boîte de repli sans dimensions, ignorée sans URL', () => {
    const shapes = thumbnailShapes(
      [
        shape({ type: 'image', x: 0, y: 0, w: null, h: null, payload: { url: '/assets/images/a.png' } }),
        shape({ type: 'image', x: 40, y: 0, w: 20, h: 20, payload: { previewUrl: '/assets/images/b.png' } }),
        shape({ type: 'image', x: 70, y: 0, w: 10, h: 10, payload: {} }),
      ],
      ZONE,
    );
    // Image 240×180 sans dimensions → repli 240×180 clippé au carré complet (échelle 1:1).
    assert.deepEqual(shapes[0], { kind: 'image', x: 0, y: 0, w: THUMB_VIEWBOX, h: THUMB_VIEWBOX, href: '/assets/images/a.png' });
    if (shapes[1].kind === 'image') {
      // Sans payload.url : repli sur previewUrl.
      assert.equal(shapes[1].href, '/assets/images/b.png');
    } else {
      assert.fail('la seconde image aurait dû produire une forme');
    }
  });

  it('zone dégénérée (côté nul) : aucune forme plutôt qu\'une division par zéro', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: 0, y: 0, w: 10, h: 10, payload: {} })],
      { x: 0, y: 0, w: 0, h: 0 },
    );
    assert.deepEqual(shapes, []);
  });

  it('échelle : une zone de 200 unités monde réduit les formes de moitié dans le carré', () => {
    const shapes = thumbnailShapes(
      [shape({ type: 'shape', x: 100, y: 100, w: 40, h: 40, payload: { shape: 'rectangle' } })],
      { x: 0, y: 0, w: 200, h: 200 },
    );
    assert.deepEqual(shapes[0], { kind: 'rect', x: 50, y: 50, w: 20, h: 20, fill: '#1f2328' });
  });
});