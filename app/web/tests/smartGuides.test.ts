import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SMART_GUIDE_SNAP_PX, planSmartDrag, type GuideTargetBox, type SmartGuideLine } from '../src/smartGuides';

/**
 * Story smart-guides (REQ-01..REQ-08, EDGE-GROUP/EDGE-ZOOM) — chaque ligne de la matrice du ticket
 * est couverte ici ; le rendu navigateur des guidelines et la conversion écran→monde du seuil vivent
 * dans CanvasBoard/styles.css (protocole manuel docs/manual-tests.md). Doctrine miroir de
 * selection.test.ts : module pur, DOM-free.
 */

const THRESHOLD = SMART_GUIDE_SNAP_PX; // 8 monde — cas le plus favorable (zoom écran 100 %).

function box(id: string, x: number, y: number, w = 40, h = 20): GuideTargetBox {
  return { id, x, y, w, h };
}

/** Guidelines d'un axe donné. */
function guidesOn(guides: SmartGuideLine[], axis: 'v' | 'h'): SmartGuideLine[] {
  return guides.filter((guide) => guide.axis === axis);
}

describe('planSmartDrag — REQ-01/REQ-02 : alignement bord et centre', () => {
  it("bord du déplacé près du bord d'un voisin → delta aimanté collé sur la ligne, guideline verticale tracée", () => {
    // Déplacé w=50 à x brut 99 (arêtes 99/124/149) ; voisin étroit à x=104 : seules arêtes sous
    // seuil = bord gauche × bord gauche (distance 5). Voisin lointain en Y → aucun candidat axe-y.
    const union = { x: 0, y: 500, w: 50, h: 20 };
    const neighbor = box('voisin', 104, 800, 10, 10);
    const plan = planSmartDrag(union, 99, -500, [neighbor], THRESHOLD);
    assert.equal(plan.dx, 104, 'le bord gauche se colle au bord voisin (99 + adjust 5)');
    assert.equal(plan.dy, -500, 'axe Y libre : delta brut inchangé');
    const verticals = guidesOn(plan.guides, 'v');
    assert.equal(verticals.length, 1);
    assert.equal(verticals[0].coord, 104, 'guideline sur la ligne exacte de la cible');
    // Span croisé : la ligne couvre le déplacé ET la cible impliquée.
    assert.ok(verticals[0].from <= Math.min(union.y + plan.dy, neighbor.y));
    assert.ok(verticals[0].to >= Math.max(union.y + plan.dy + union.h, neighbor.y + neighbor.h));
  });

  it("centre du déplacé près du centre d'un voisin → aimantation centre à centre (guideline horizontale)", () => {
    // Déplacé h=20 en brut top 148 (arêtes-y 148/158/168) ; grande cible dont SEUL le centre (y=160)
    // est sous seuil de ces arêtes → snap centre à centre. Cible éloignée en X → axe-x libre.
    const union = { x: 700, y: 100, w: 20, h: 20 };
    const neighbor = box('voisin', 900, 30, 40, 260); // arêtes-y 30/160/290.
    const plan = planSmartDrag(union, -700, 48, [neighbor], THRESHOLD);
    assert.equal(plan.dy, 50, 'centre déplacé (158) collé au centre cible (160) : adjust +2');
    assert.equal(plan.dx, -700, 'axe X libre : delta brut inchangé');
    const horizontals = guidesOn(plan.guides, 'h');
    assert.equal(horizontals.length, 1);
    assert.equal(horizontals[0].coord, 160, 'guideline sur le centre partagé');
  });

  it('par axe la ligne candidate la PLUS PROCHE du delta brut gagne (alignements)', () => {
    // Deux cibles : la proche n'offre qu'un alignement à distance 2 ; la lointaine que des
    // distances hors seuil sur cet axe — le bord gauche se cale sur la voisine proche.
    const union = { x: 0, y: 500, w: 50, h: 20 };
    const proche = box('proche', 12, 800, 6, 10); // bord gauche 12 : |12 − 10| = 2.
    const lointaine = box('lointaine', 300, 900, 40, 20);
    const plan = planSmartDrag(union, 10, -500, [proche, lointaine], THRESHOLD);
    assert.equal(plan.dx, 12, 'candidat le plus proche retenu (adjust +2), pas un autre');
    const verticals = guidesOn(plan.guides, 'v');
    assert.equal(verticals.length, 1);
    assert.equal(verticals[0].coord, 12);
  });
});

describe('planSmartDrag — REQ-03 : loin de tout voisin', () => {
  it('delta brut hors seuil de toute cible → position libre du pointeur, aucune guideline', () => {
    // Arêtes déplacées [90/115/140] ; voisine à x=200 — toute paire d'arêtes ≥ seuil+1.
    const union = { x: 0, y: 500, w: 50, h: 20 };
    const neighbor = box('voisin', 200, 800, 10, 10);
    const plan = planSmartDrag(union, 90, -500, [neighbor], THRESHOLD);
    assert.equal(plan.dx, 90, 'delta brut inchangé');
    assert.equal(plan.dy, -500);
    assert.deepEqual(plan.guides, [], 'aucune guideline tracée');
  });

  it('seuil dégénéré (≤ 0) → jamais de calage inventé', () => {
    const union = { x: 100, y: 100, w: 40, h: 20 };
    // La cible est PILE sous la position du déplacé — seuil 0 doit refuser tout snap.
    const plan = planSmartDrag(union, 3, 4, [box('pile-sous', 103, 96)], 0);
    assert.deepEqual(plan, { dx: 3, dy: 4, guides: [] });
  });
});

describe('planSmartDrag — REQ-05 / INV-2 : voisin verrouillé reste une cible valide', () => {
  it("un bloc verrouillé d'autrui aiguille le geste — sa non-mobileté est garantie en amont par planGroupDrag", () => {
    // Le module pur ne connaît AUCUN verrou (doctrine) : la boîte du voisin verrouillé entre dans
    // les cibles comme n'importe quelle autre et aimante le delta GLOBAL unique du geste ; les
    // éléments verrous restent immobiles parce que planGroupDrag les exclut déjà des `moving`
    // (inchangé, couvert par selection.test.ts) — INV-2 tient sans chemin supplémentaire ici.
    const union = { x: 0, y: 500, w: 50, h: 20 };
    const verrouille = box('verrou-autrui', 104, 800, 10, 10); // même géométrie que le cas REQ-01.
    const plan = planSmartDrag(union, 99, -500, [verrouille], THRESHOLD);
    assert.equal(plan.dx, 104, 'aimantation identique vers une cible verrouillée');
    assert.equal(guidesOn(plan.guides, 'v').length, 1, "la guideline s'appuie sur la cible verrouillée");
  });
});

describe('planSmartDrag — REQ-07/REQ-08 : équidistance entre deux voisins alignés', () => {
  it('bloc entre deux cibles → calé sur les gaps égaux exacts, guidelines d\'espacement aux milieux des gaps', () => {
    // Couloir x ∈ [150 ; 450] (largeur 300) pour un déplacé w=80 : médian eqLeft = (150+450−80)/2 = 260.
    const union = { x: 0, y: 500, w: 80, h: 20 };
    const gauche = box('gauche', 50, 795, 100, 30); // right = 150.
    const droite = box('droite', 450, 795, 100, 30); // x = 450.
    const plan = planSmartDrag(union, 254, -500, [gauche, droite], THRESHOLD); // à 6 du médian ≤ seuil 8.
    assert.equal(plan.dx, 260, 'gap gauche == gap droit : position médiane exacte');
    const moved = { left: plan.dx, right: plan.dx + union.w };
    assert.equal(moved.left - 150, 450 - moved.right, 'vérification directe de l\'équidistance (110/110)');
    const verticals = guidesOn(plan.guides, 'v');
    assert.deepEqual(
      verticals.map((guide) => guide.coord).sort((a, b) => a - b),
      [205, 395], // milieux des deux gaps égaux : (150+260)/2 et (340+450)/2.
      'deux guidelines d\'espacement aux milieux des gaps',
    );
  });

  it('hors seuil d\'équidistance → pas de calage, delta brut conservé', () => {
    const union = { x: 0, y: 500, w: 80, h: 20 };
    const gauche = box('gauche', 50, 795, 100, 30);
    const droite = box('droite', 450, 795, 100, 30);
    const plan = planSmartDrag(union, 269, -500, [gauche, droite], THRESHOLD); // à 9 du médian > seuil 8.
    assert.equal(plan.dx, 269);
    assert.deepEqual(plan.guides, []);
  });

  it('alignement prioritaire sur l\'équidistance en cas de distance égale (Design Notes)', () => {
    // Deux candidats à distance EXACTEMENT 6 : un alignement bord×bord (+6) et un spacing (−6).
    const union = { x: 0, y: 0, w: 100, h: 20 };
    // Pair spacing A/B : eqStart = (−90 + 186 − 100)/2 = −2 → adjust −6. Corridor large : valide.
    const cibleA = box('a', -140, 900, 50, 20); // right = −90.
    const cibleB = box('b', 186, 900, 50, 20); // left = 186.
    // Alignement : cible C étroite à x=10 → bord déplacé brut 4 vs 10 : adjust +6 ; arêtes C trop
    // fines pour un autre candidat ≤ seuil que de 7/8 (au-dessus du gagnant).
    const cibleC = box('c', 10, 900, 2, 20);
    const plan = planSmartDrag(union, 4, 0, [cibleA, cibleB, cibleC], THRESHOLD);
    assert.equal(plan.dx, 10, 'l\'alignement (+6) l\'emporte sur l\'équidistance (−6) ex aequo');
    const verticals = guidesOn(plan.guides, 'v');
    assert.equal(verticals.length, 1, 'seule la ligne d\'alignement est tracée — pas les midpoints spacing');
    assert.equal(verticals[0].coord, 10);
  });
});

describe('planSmartDrag — EDGE-GROUP : ids du geste exclus des cibles', () => {
  it('les éléments DU MÊME geste ne s\'aimantent jamais via excludeIds', () => {
    // La cible « pile sous la position aimantée » porte un id du geste → exclue ; rien d'autre
    // n'est sous seuil → delta brut, aucune guideline.
    const union = { x: 0, y: 500, w: 50, h: 20 };
    const memeGeste = box('membre-geste', 104, 800, 10, 10);
    const ailleurs = box('ailleurs', 9000, 9000, 10, 10);
    const plan = planSmartDrag(union, 99, -500, [memeGeste, ailleurs], THRESHOLD, new Set(['membre-geste']));
    assert.equal(plan.dx, 99, 'delta brut : la cible exclue n\'a pas aimanté');
    assert.deepEqual(plan.guides, []);
  });

  it('boîte UNION multi-éléments : un seul delta global pour tout le geste (sémantique stories 3–5)', () => {
    // Union de deux membres largeurs 120+50 collés (0..170) ; la cible s'aligne sur le bord DROIT.
    const union = { x: 0, y: 500, w: 170, h: 20 };
    const neighbor = box('voisin', 300, 900, 40, 20); // arêtes-x lointaines des bords gauche/centre.
    const plan = planSmartDrag(union, 130, -500, [neighbor], THRESHOLD); // bord droit brut 300 : pile !
    assert.equal(plan.dx, 130, 'déjà aligné sur la ligne → adjust 0, delta brut conservé');
    const verticals = guidesOn(plan.guides, 'v');
    assert.equal(verticals.length, 1);
    assert.equal(verticals[0].coord, 300, 'guideline sur le bord droit de l\'union ET la cible');
  });
});

describe('planSmartDrag — INV-2 : deltas entiers', () => {
  it("calage à mi-corridor fractionnaire → dx/dy restent ENTIERS (arrondi unique)", () => {
    // Couloir [10 ; 302] pour w=41 : eqStart = (10+302−41)/2 = 135.5 — adjust en .5 garanti.
    const union = { x: 0, y: 900, w: 41, h: 9 };
    const gauche = box('gauche', -40, 890, 50, 20); // right = 10 ; arêtes-x loin des arêtes déplacées.
    const droite = box('droite', 302, 890, 50, 20); // left = 302.
    const plan = planSmartDrag(union, 130, 6, [gauche, droite], THRESHOLD); // à 5.5 du médian ≤ 8.
    assert.ok(Number.isInteger(plan.dx), 'dx entier malgré un médian en .5');
    assert.equal(plan.dx, 136, 'Math.round(130 + 5.5) = 136 — arrondi une fois à la sortie');
    assert.ok(Number.isInteger(plan.dy));
    // Les coordonnées de lignes peuvent porter une fraction (rendu visuel seul), jamais les deltas.
    const verticals = guidesOn(plan.guides, 'v');
    assert.equal(verticals.length, 2);
  });

  it('delta brut flottant en entrée → re-rondi par le module (filet INV-2)', () => {
    const union = { x: 0, y: 0, w: 50, h: 20 };
    const plan = planSmartDrag(union, 10.49, -3.5, [box('loin', 9000, 9000)], THRESHOLD);
    assert.equal(plan.dx, 10, 'Math.round(10.49)');
    assert.equal(plan.dy, -3, 'Math.round(-3.5) = -3 en JS — demi-entiers vers +∞ (arrondi unique du brut)');
    assert.deepEqual(plan.guides, []);
  });
});

describe('planSmartDrag — EDGE-ZOOM : le seuil monde est fourni par la vue', () => {
  it('même voisin captable à seuil monde 8 et refusé à seuil monde 4 → la vue garantit le seuil écran constant', () => {
    // Arêtes déplacées [96 ; 246 ; 396] (w=300 pour écarter centre/droit des arêtes cibles) ;
    // cible à x=103 : seule paire ≤ seuil = bord gauche × bord gauche, distance EXACTEMENT 7.
    const union = { x: 0, y: 5000, w: 300, h: 20 };
    const neighbor = box('voisin', 103, 9000, 40, 20);
    // Zoom écran 100 % → seuil monde 8 : la distance 7 snappe (dx 96 → 103).
    const zoomPlein = planSmartDrag(union, 96, -5000, [neighbor], SMART_GUIDE_SNAP_PX);
    assert.equal(zoomPlein.dx, 103);
    assert.equal(guidesOn(zoomPlein.guides, 'v').length, 1);
    // Zoom écran 200 % → la vue passe thresholdWorld = 8/2 = 4 : même geste, pas de calage.
    const zoomDouble = planSmartDrag(union, 96, -5000, [neighbor], SMART_GUIDE_SNAP_PX / 2);
    assert.equal(zoomDouble.dx, 96, 'distance monde inchangée, seuil réduit → delta brut');
    assert.deepEqual(zoomDouble.guides, []);
  });
});