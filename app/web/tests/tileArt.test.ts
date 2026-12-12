import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../src/tileArt';
import { TileThumbArt } from '../src/components/BoardTiles';

/** Story-illustrations-defaut-colorees — l'illustration par défaut des tuiles.
 *  Le rendu navigateur (deux thèmes, screenshots) reste le test manuel documenté dans la story ;
 *  ici on prouve les cas purs : déterminisme REQ-02, bornes de sélection, ids limites sans crash,
 *  structure du SVG REQ-01, et la liaison CSS anti-régression (gabarit + tokens des deux thèmes). */

const SRC_CSS = fileURLToPath(new URL('../src/styles.css', import.meta.url));

function sampleIds(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `board-${i}`);
}

describe('Illustration par défaut des tuiles (story-illustrations-defaut-colorees)', () => {
  it('REQ-02 : même board → même sélection, appel après appel et id après rechargement', () => {
    for (const id of sampleIds(50)) {
      const first = tileArtFor(id);
      const again = tileArtFor(id);
      assert.deepEqual(first, again, `${id} doit retomber sur la même illustration`);
    }
  });

  it('Sélection bornée : composition et fond toujours dans les indices declared', () => {
    for (const id of [...sampleIds(50), '', 'x'.repeat(10_000)]) {
      const art = tileArtFor(id);
      assert.ok(Number.isInteger(art.composition) && art.composition >= 0 && art.composition < COMPOSITIONS.length);
      assert.ok(Number.isInteger(art.paletteIndex) && art.paletteIndex >= 0 && art.paletteIndex < TILE_BG_TOKENS.length);
    }
  });

  it('Diversité : un échantillon d’ids couvre TOUTES les compositions et TOUS les fonds', () => {
    const seenCompositions = new Set<number>();
    const seenPalettes = new Set<number>();
    // Revue quick itération 0 (ADV-8) : la promesse gelée « N×M visages » porte sur le couple —
    // couverture CONJOINTE complète assertée, pas seulement les marges. Échantillon fixe et hash
    // déterministe ⇒ l'égalité exacte est stable ; vérifié 15/15 aussi sur des ids type UUID.
    const seenPairs = new Set<string>();
    for (const id of sampleIds(400)) {
      const art = tileArtFor(id);
      seenCompositions.add(art.composition);
      seenPalettes.add(art.paletteIndex);
      seenPairs.add(`${art.composition}:${art.paletteIndex}`);
    }
    assert.equal(seenCompositions.size, COMPOSITIONS.length, 'chaque composition doit être atteignable');
    assert.equal(seenPalettes.size, TILE_BG_TOKENS.length, 'chaque fond pastel doit être atteignable');
    assert.equal(
      seenPairs.size,
      COMPOSITIONS.length * TILE_BG_TOKENS.length,
      `les ${COMPOSITIONS.length * TILE_BG_TOKENS.length} couples composition×fond doivent tous apparaître`,
    );
  });

  it('Edge : ids vides, unicode et géants → aucune exception, sélection valide', () => {
    for (const id of ['', 'éàü—🙂🎨', 'x'.repeat(10_000), '<script>"\'']) {
      assert.doesNotThrow(() => tileArtFor(id));
    }
  });

  it('REQ-01 : la tuile sans vignette porte un SVG coloré plein cadre — pas de quadrillage seul', () => {
    const markup = renderToStaticMarkup(React.createElement(TileThumbArt, { boardId: 'board-x' }));
    // Revue quick itération 0 (ADV-3/VG-V3) : la classe de dimensionnement est pinnée — sans elle
    // le gabarit REQ-03 régresse en silence ; les dimensions intrinsèques explicites aussi.
    assert.match(markup, /<svg class="tile-thumb-art" width="320" height="180"[^>]*viewBox="0 0 320 180"/);
    // Fond pastel porteur du jeton de palette (premier élément) + formes colorées dedans.
    assert.ok(markup.includes('fill="var(--tile-art-bg-'), 'le fond doit venir des jetons --tile-art-*');
    const shapes = markup.match(/<rect|<circle/g)?.length ?? 0;
    assert.ok(shapes >= 5, `une composition doit être fournie (trouvé ${shapes} formes)`);
    for (const color of ['blue', 'yellow', 'paper'] as const) {
      // Chaque teinte de la famille de marque est atteignable dans au moins une composition.
      assert.ok(
        COMPOSITIONS.some((composition) => composition.some((shape) => shape.color === color)),
        `la teinte ${color} doit exister dans le lot`,
      );
    }
  });

  it('Adoption (VG-V1) : la vue grille affiche bien TileThumbArt dans .tile-thumb', () => {
    // Retirer <TileThumbArt/> de la grille ferait revenir l'aperçu vide avec la suite au vert ;
    // ce test de liaison (pattern thème.test.ts ← index.html / styles.css) prouve l'insertion.
    // Renégociation demandeur 2026-12-12 : la grille tuiles vit désormais dans BoardTiles partagé
    // (récents + page Favoris) — le gardage porte sur CE fichier, source unique des deux surfaces.
    const viewSource = readFileSync(fileURLToPath(new URL('../src/components/BoardTiles.tsx', import.meta.url)), 'utf8');
    // story-vignette-emoji-recherche : la span porte désormais une classe conditionnelle
    // (tile-thumb--emoji) et trois branches de vignette avant le défaut — le gardage reste le MÊME :
    // TileThumbArt doit toujours vivre dans .tile-thumb comme repli sans vignette.
    assert.match(
      viewSource,
      /<span className=\{`tile-thumb[\s\S]{0,1400}?<TileThumbArt boardId=\{board\.id\} \/>/,
      'la tuile des récents doit rendre TileThumbArt dans son .tile-thumb',
    );
  });

  it('REQ-02 (rendu) : deux rendus du même board produisent un markup identique', () => {
    const render = (id: string) => renderToStaticMarkup(React.createElement(TileThumbArt, { boardId: id }));
    assert.equal(render('stable-id'), render('stable-id'));
    // Des boards différents peuvent légitimement retomber sur la même composition ; l’assertion
    // clé est la stabilité par id, prouvée ci-dessus et ici à l’échelle du markup complet.
  });

  it('Liaison CSS anti-régression : tuile sortie de la recette grille partagée + tokens des deux thèmes', () => {
    const css = readFileSync(SRC_CSS, 'utf8');
    // REQ-01 : .tile-thumb ne doit plus hériter de la recette GRILLE via une règle
    // .template-preview — format-tolérant (revue quick itération 0, VG-V2) : parcours de chaque
    // règle ; celle qui APPLYQUE la grille pour les templates doit la conserver et citer aucune tuile.
    let gridRuleSeen = false;
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (!selector.includes('.template-preview')) continue;
      if (!body.includes('grid-canvas')) continue; // ex. hover partagé : pas la recette grille
      gridRuleSeen = true;
      assert.ok(!selector.includes('tile-thumb'), 'la tuile ne doit jamais revenir dans une règle à recette grille');
    }
    assert.ok(gridRuleSeen, '.template-preview doit CONSERVER sa recette de grille (cartes templates)');
    // REQ-03 : le gabarit 16/9 de l’aperçu est intact (pas de re-layout au peuplement).
    // Ancré en début de ligne : ne doit pas attraper « .recent-tile:hover .tile-thumb ».
    const thumbBlock = css.match(/^\.tile-thumb\s*\{[^}]*\}/m);
    assert.ok(thumbBlock && thumbBlock[0].includes('aspect-ratio: 16 / 9'), '.tile-thumb garde son ratio 16/9');
    // Chaque jeton consommé par le rendu est défini. Les teintes de marque traversent les
    // thèmes (une seule définition — « jamais de -dark »), les fonds et le papier ont un
    // ajustement sombre dédiés (:root + bloc [data-theme='dark']).
    for (const token of ['--tile-art-blue', '--tile-art-yellow']) {
      assert.equal(css.match(new RegExp(`${token}:`, 'g'))?.length, 1, `${token} traverse les thèmes — définition unique`);
    }
    // Les jetons de fond portent déjà le préfixe « bg- » dans TILE_BG_TOKENS (cf. renderer).
    const themedTokens = ['--tile-art-paper', ...TILE_BG_TOKENS.map((t) => `--tile-art-${t}`)];
    for (const token of themedTokens) {
      assert.equal(css.match(new RegExp(`${token}:`, 'g'))?.length, 2, `${token} doit exister en clair ET en sombre`);
    }
    // Revue quick itération 0 (VG-V3) : le dimensionnement du SVG vient de cette règle — absolute/inset
    // obligatoires ; les retirer changerait le gabarit au peuplement sans qu'aucun test ne tombe.
    const artBlock = css.match(/^\.tile-thumb-art\s*\{[^}]*\}/m);
    assert.ok(artBlock && artBlock[0].includes('position: absolute') && artBlock[0].includes('inset: 0'),
      '.tile-thumb-art doit rester en absolute inset 0 (gabarit REQ-03)');
  });

  it('Données gelées : primitives aux coordonnées finies, teintes de la famille uniquement', () => {
    for (const composition of COMPOSITIONS) {
      assert.ok(composition.length >= 4, 'chaque composition reste fournie');
      for (const shape of composition) {
        for (const value of [shape.x, shape.y, shape.width, shape.height, shape.rotate ?? 0]) {
          assert.ok(Number.isFinite(value), 'coordonnées toujours finies — aucun NaN au rendu');
        }
        assert.ok(['blue', 'yellow', 'paper'].includes(shape.color), `teinte hors famille : ${shape.color}`);
      }
    }
  });
});
