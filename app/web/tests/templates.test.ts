import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLANK_TEMPLATE_ID,
  GRID_COLUMN_GAP,
  GRID_COLUMN_WIDTH,
  GRID_FRAME_HEIGHT,
  TEMPLATE_CARDS,
  WEEK_DAY_HEADERS,
  WEEKLY_GRID_TEMPLATE_ID,
  assembleWeeklyGrid,
  elementsBounds,
  placeAtCenter,
  templateElements,
} from '../src/templates';

/**
 * story-premier-lot-templates — pin du lot GELÉ et de la géométrie « Grille hebdomadaire »
 * (module pur, hors DOM). Le gel des CARTES est une décision demandeur : toute dérive ici doit
 * être une renégociation, pas un ajustement.
 */
describe('Templates — premier lot gelé et grille hebdomadaire', () => {
  it('le lot fait exactement deux cartes, vierge en PREMIÈRE puis Grille hebdomadaire (REQ-01)', () => {
    assert.equal(TEMPLATE_CARDS.length, 2); // lot gelé — aucun ajout sans renégociation demandeur.
    assert.equal(TEMPLATE_CARDS[0].id, BLANK_TEMPLATE_ID);
    assert.equal(TEMPLATE_CARDS[0].label, 'Créer un tableau vierge');
    assert.equal(TEMPLATE_CARDS[1].id, WEEKLY_GRID_TEMPLATE_ID);
    assert.equal(TEMPLATE_CARDS[1].label, 'Grille hebdomadaire');
  });

  it('vierge = aucun élément pré-assemblé (la création E01 existante reste inchangée)', () => {
    assert.deepEqual(templateElements(BLANK_TEMPLATE_ID), []); // REQ-03.
  });

  it('id hors lot → null (refus visible, jamais muet)', () => {
    assert.equal(templateElements('template-inexistant'), null);
  });

  it('grille assemblée : textes + formes seulement, tous des éléments canvas simples', () => {
    const elements = assembleWeeklyGrid();
    // 5 colonnes × (1 en-tête texte + 1 cadre rectangle) — aucun objet structuré.
    assert.equal(elements.length, WEEK_DAY_HEADERS.length * 2);
    for (const el of elements) {
      assert.ok(el.type === 'text' || el.type === 'shape', `élément non simple : ${el.type}`);
      assert.notEqual((el as { type: string }).type, 'image'); // jamais d'image dans le lot.
    }
  });

  it('géométrie : en-têtes Lundi→Vendredi alignés en colonnes de gauche à droite (REQ-04)', () => {
    const elements = assembleWeeklyGrid();
    const texts = elements.filter((el) => el.type === 'text');
    assert.deepEqual(texts.map((el) => el.payload.content), [...WEEK_DAY_HEADERS]); // ordre L→V.
    // Une colonne par jour : chaque texte et son cadre partagent le même x, colonnes espacées d'un pitch constant.
    const pitch = GRID_COLUMN_WIDTH + GRID_COLUMN_GAP;
    const frames = elements.filter((el) => el.type === 'shape');
    texts.forEach((text, index) => {
      assert.equal(text.x, index * pitch);
      const frame = frames[index]; // un cadre par colonne, même ordre L→V.
      assert.equal(frame.payload.shape, 'rectangle'); // cadre de colonne sous l'en-tête.
      assert.equal(frame.x, text.x);                   // aligné en colonne.
      assert.ok(frame.y > text.y);                     // sous l'en-tête.
    });
  });

  it('géométrie : chaque cadre porte la largeur/hauteur de colonne pinées', () => {
    const frames = assembleWeeklyGrid().filter((el) => el.type === 'shape');
    assert.equal(frames.length, WEEK_DAY_HEADERS.length);
    for (const frame of frames) {
      assert.equal(frame.w, GRID_COLUMN_WIDTH);
      assert.equal(frame.h, GRID_FRAME_HEIGHT);
    }
  });

  it('couleur : chaque colonne est BLANCHE déclarée — jamais l\'encre par défaut du serveur (retour demandeur 2026-12-11)', () => {
    for (const frame of assembleWeeklyGrid().filter((el) => el.type === 'shape')) {
      assert.equal(frame.payload.color, '#ffffff');
    }
  });

  it('placeAtCenter : la boîte englobante du lot centré tombe sur le centre demandé', () => {
    const elements = assembleWeeklyGrid();
    const bounds = elementsBounds(elements)!;
    const center = { x: -340.5, y: 912 }; // monde arbitraire — pur, aucune dépendance viewport.
    const placed = placeAtCenter(elements, center.x, center.y);
    const placedBounds = elementsBounds(placed)!;
    assert.ok(Math.abs((placedBounds.x + placedBounds.w / 2) - center.x) < 1e-9);
    assert.ok(Math.abs((placedBounds.y + placedBounds.h / 2) - center.y) < 1e-9);
    // Translation pure : la forme relative du lot est conservée.
    assert.equal(placed.length, elements.length);
    assert.equal(bounds.w, placedBounds.w);
    assert.equal(bounds.h, placedBounds.h);
  });

  it('placeAtCenter sur un lot vide → aucune pose (pas de pose partielle muette)', () => {
    assert.deepEqual(placeAtCenter([], 100, 100), []);
  });
});
