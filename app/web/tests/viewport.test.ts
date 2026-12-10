import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FIT_MARGIN_RATIO, MAX_SCALE, MIN_SCALE, clampScale, fitToBoxes, pan, toScreen, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../src/viewport';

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

/** Widget zoom bottom-right S5 (REQ-13/REQ-14) — cadrage pur et pas ± ; le rendu DOM est vérifié
 *  par les checks manuels ZOOM-1..ZOOM-6 de docs/manual-tests.md. */
describe('Widget zoom (S5) — cadrages purs REQ-13/REQ-14', () => {
  const VIEW = { width: 1280, height: 720 };

  it('ZOOM-fit : cadre l\'union des boîtes, centrée avec marge de sécurité', () => {
    // Deux boîtes disjoints — la boîte englobante porte le cadrage (cas « zoom sur sélection » N>1).
    const boxes = [
      { x: 0, y: 0, w: 200, h: 100 },
      { x: 800, y: 500, w: 400, h: 300 }, // englobante : (0,0) → (1200,800)
    ];
    const vp = fitToBoxes(VIEW, boxes);
    assert.ok(vp, 'un cadrage est rendu');
    const fitted = vp!;
    // Union centrée : le centre monde de la boîte englobante tombe au centre du viewport.
    const centerOnScreen = toScreen(fitted, 600, 400);
    assert.ok(Math.abs(centerOnScreen.x - VIEW.width / 2) < 1e-9 && Math.abs(centerOnScreen.y - VIEW.height / 2) < 1e-9);
    // Marge de sécurité : l'union peinte tient dans la zone utilisable (viewport − marge 8 %/côté).
    const paintedW = 1200 * fitted.scale;
    const paintedH = 800 * fitted.scale;
    assert.ok(paintedW <= VIEW.width * (1 - 2 * FIT_MARGIN_RATIO) + 1e-9);
    assert.ok(paintedH <= VIEW.height * (1 - 2 * FIT_MARGIN_RATIO) + 1e-9);
  });

  it('ZOOM-fit : contenu unique centré, cadrage appliqué même s\'il tient déjà dans le viewport', () => {
    // Petit contenu très zoomable : on cadre au-delà de 100 %, jamais muet ni simple recentrage.
    const vp = fitToBoxes(VIEW, [{ x: -50, y: 30, w: 40, h: 20 }]);
    assert.ok(vp);
    const fitted = vp!;
    assert.ok(fitted.scale > 1, 'un contenu minuscule est agrandi pour cadrer');
    const centerOnScreen = toScreen(fitted, -50 + 20, 30 + 10); // centre du contenu unique
    assert.ok(Math.abs(centerOnScreen.x - VIEW.width / 2) < 1e-9 && Math.abs(centerOnScreen.y - VIEW.height / 2) < 1e-9);
  });

  it('ZOOM-fit : scale borné aux deux clamps (bornes 25–400 %, REQ-13)', () => {
    // Union démesurée → clamp bas ; union microscopique → clamp haut. Jamais d\'état hors bornes.
    const huge = fitToBoxes(VIEW, [{ x: -1e6, y: 0, w: 2e6, h: 900 }])!;
    assert.equal(huge.scale, MIN_SCALE);
    const tiny = fitToBoxes(VIEW, [{ x: 42, y: -7, w: 0.5, h: 0.25 }])!;
    assert.equal(tiny.scale, MAX_SCALE);
    // Centrage conservé même après clamp.
    const hugeCenter = toScreen(huge, 0, 450);
    assert.ok(Math.abs(hugeCenter.x - VIEW.width / 2) < 1e-9 && Math.abs(hugeCenter.y - VIEW.height / 2) < 1e-9);
  });

  it('ZOOM-fit : liste vide ou boîtes dégénérées → null (OQ-2 — jamais de cadrage muet)', () => {
    assert.equal(fitToBoxes(VIEW, []), null);
    // Mesures DOM pas encore montées (w/h retombent à 0) : rien d'exploitable.
    assert.equal(fitToBoxes(VIEW, [{ x: 10, y: 10, w: 0, h: 64 }]), null);
    // Viewport dégénéré (chargement) : pas de cadrage non plus.
    assert.equal(fitToBoxes({ width: 0, height: 720 }, [{ x: 0, y: 0, w: 10, h: 10 }]), null);
  });

  it('ZOOM-±/% : pas et presets centrés sur le viewport visible via zoomAt (REQ-13)', () => {
    // Les contrôles − / + et le menu % passent par zoomAt(vp, centre du viewport, cible) —
    // composition testée ici sans toucher au moteur (INV-1).
    const center = { x: VIEW.width / 2, y: VIEW.height / 2 };
    const vp: Viewport = { scale: 1.7, x: -300, y: 140 };
    for (const preset of [0.25, 0.5, 1, 2, 4]) {
      const afterPreset = zoomAt(vp, center, preset);
      assert.equal(afterPreset.scale, clampScale(preset));
      // Le point monde sous le centre reste au centre (cadrage centré viewport).
      const beforeCenterWorld = toWorld(vp, center.x, center.y);
      const onScreen = toScreen(afterPreset, beforeCenterWorld.x, beforeCenterWorld.y);
      assert.ok(Math.abs(onScreen.x - center.x) < 1e-9 && Math.abs(onScreen.y - center.y) < 1e-9);
    }
    // Pas multiplicatif ×/÷ 1,25 — et une borne absorbe le clic sans état corrompu (matrice).
    const zoomedIn = zoomAt(vp, center, vp.scale * 1.25);
    assert.ok(Math.abs(zoomedIn.scale - clampScale(1.7 * 1.25)) < 1e-12);
    const atMax = zoomAt({ scale: MAX_SCALE, x: 0, y: 0 }, center, MAX_SCALE * 1.25);
    assert.equal(atMax.scale, MAX_SCALE); // clamp absorbe le clic à 400 %
    assert.ok(Number.isFinite(atMax.x) && Number.isFinite(atMax.y));
    const atMin = zoomAt({ scale: MIN_SCALE, x: 12, y: -34 }, center, MIN_SCALE / 1.25);
    assert.equal(atMin.scale, MIN_SCALE); // clamp absorbe le clic à 25 %
    assert.ok(Number.isFinite(atMin.x) && Number.isFinite(atMin.y));
  });
});
