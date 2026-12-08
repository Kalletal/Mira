import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MAX_SCALE, MIN_SCALE, clampScale, pan, toScreen, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../src/viewport';

/**
 * ZOM-1 / PAN-1 — calculs du viewport (le rendu navigateur est vérifié par le
 * test manuel documenté dans docs/manual-tests.md ; ici on prouve les maths).
 */
describe('Viewport — zoom molette au pointeur et pan', () => {
  it('ZOM-1 : bornes 25 %–400 %, hors bornes clamp sans erreur', () => {
    assert.equal(clampScale(0.01), MIN_SCALE); // 0.25 = 25 %
    assert.equal(clampScale(MAX_SCALE + 99), MAX_SCALE); // 4 = 400 %
    assert.equal(MIN_SCALE, 0.25);
    assert.equal(MAX_SCALE, 4);

    const vp: Viewport = { scale: 1, x: 0, y: 0 };
    const clampedUp = zoomAt(vp, { x: 300, y: 200 }, 999); // clamp sans erreur
    assert.equal(clampedUp.scale, MAX_SCALE);
    const clampedDown = zoomAt(vp, { x: 300, y: 200 }, 0.001);
    assert.equal(clampedDown.scale, MIN_SCALE);
  });

  it('ZOM-1 : le point du monde sous le curseur reste sous le curseur après zoom', () => {
    const viewports: Viewport[] = [
      { scale: 1, x: 0, y: 0 },
      { scale: 2.5, x: -120, y: 80 },
      { scale: MIN_SCALE, x: 44, y: -37 },
      { scale: MAX_SCALE, x: 0, y: 0 },
    ];
    const pointers = [
      { x: 0, y: 0 },
      { x: 1280 / 2, y: 720 / 2 },
      { x: 9999, y: -345 },
    ];
    for (const vp of viewports) {
      for (const pointer of pointers) {
        const beforeWorld = toWorld(vp, pointer.x, pointer.y);
        const zoomedIn = zoomAt(vp, pointer, vp.scale * 1.2);
        const afterIn = toScreen(zoomedIn, beforeWorld.x, beforeWorld.y);
        assert.ok(Math.abs(afterIn.x - pointer.x) < 1e-9 && Math.abs(afterIn.y - pointer.y) < 1e-9);

        const zoomedOut = zoomAt(vp, pointer, vp.scale / 3.7);
        const afterOut = toScreen(zoomedOut, beforeWorld.x, beforeWorld.y);
        assert.ok(Math.abs(afterOut.x - pointer.x) < 1e-9 && Math.abs(afterOut.y - pointer.y) < 1e-9);
      }
    }
  });

  it('ZOM-1 : molette vers le haut = zoom avant, vers le bas = zoom arrière', () => {
    assert.ok(wheelFactor(-100) > 1, 'deltaY négatif (vers le haut) zoome avant');
    assert.ok(wheelFactor(100) < 1 && wheelFactor(100) > 0);
  });

  it('ZOM-1 : deltaY normalisé selon deltaMode (pixels / lignes / pages)', () => {
    // Mode pixels (DOM_DELTA_PIXEL = 0) : inchangé.
    assert.equal(wheelPixelDelta(100, 0), 100);
    // Mode lignes (Firefox par défaut) : ~3 lignes → un cran comparable en px (~48).
    assert.ok(wheelPixelDelta(3, 1) >= 45 && wheelPixelDelta(3, 1) <= 55);
    // Mode pages : une page ≈ la hauteur du viewport.
    assert.equal(wheelPixelDelta(-1, 2, 900), -900);
    // Effet bout-en-bout : un cran « lignes » vers le haut zoome d'au moins ~7 %,
    // et le même cran vers le bas dézoome du même montant (symétrie).
    const zoomIn = wheelFactor(wheelPixelDelta(-3, 1));
    assert.ok(zoomIn > 1.05 && zoomIn < 2, `facteur inattendu ${zoomIn}`);
    const zoomOut = wheelFactor(wheelPixelDelta(3, 1));
    assert.ok(Math.abs(zoomIn * zoomOut - 1) < 1e-9);
  });

  it('PAN-1 : translation latérale/verticale libre dans le plan infini', () => {
    const vp: Viewport = { scale: 2, x: 10, y: -5 };
    const right = pan(vp, 300, 0);
    assert.deepEqual(right, { scale: 2, x: 310, y: -5 }); // latéral libre (pas de borne)
    const down = pan(right, 0, -780);
    assert.deepEqual(down, { scale: 2, x: 310, y: -785 }); // vertical libre

    // La conversion monde↔écran reste cohérente après pan.
    for (const world of [{ x: 0, y: 0 }, { x: -4200, y: 9001 }]) {
      const screen = toScreen(down, world.x, world.y);
      assert.deepEqual(toWorld(down, screen.x, screen.y), world);
    }
  });
});