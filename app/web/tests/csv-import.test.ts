import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CSV_CELL_MAX_LENGTH,
  CSV_ENCODING_REFUSAL,
  CSV_MAX_COLS,
  CSV_MAX_ROWS,
  CSV_STRUCTURE_REFUSAL,
  detectCsvDelimiter,
  importMiroCsvExport,
} from '../src/csv-import';

/**
 * epic-import-tableau-miro S2 — chaque ligne REQ-05/REQ-06 de la matrice I/O du plan + citation
 * guillemets / guillemets doublés + virgule ET point-virgule. Module PUR : les octets des tests sont
 * encodés UTF-8 (TextEncoder) ou construits à la main pour les cas binaires/encodage invalide.
 */

/** Encodage UTF-8 du texte — le chemin nominal d'un fichier lu via FileReader/arrayBuffer. */
function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe('csv-import — export CSV Miro (REQ-04..REQ-06)', () => {
  // ---------- REQ-04 : import lisible, cellules mot pour MOT, en-tête = une ligne comme les autres ----------

  it('virgule : en-tête + lignes repris MOT POUR MOT, l\'en-tête compte dans le total des lignes', () => {
    const result = importMiroCsvExport(utf8('Équipe,Lundi,Mardi\nPlateforme,sprint A,démo client\nCroissance,,point hebdo'));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    // L'en-tête est une ligne comme les autres : 3 lignes parsées pour 1 en-tête + 2 données.
    assert.deepEqual(result.rows, [
      ['Équipe', 'Lundi', 'Mardi'],
      ['Plateforme', 'sprint A', 'démo client'],
      ['Croissance', '', 'point hebdo'],
    ]);
  });

  it('point-virgule (locale Miro) : détection `;` et parsing identique, virgules libres dans les cellules', () => {
    const result = importMiroCsvExport(utf8('Équipe;Lundi;Mardi\nPlateforme;sprint A, revue;démo'));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    // La `,` non citée d'une ligne n'a pas fooled le détecteur : `;` domine sur la première ligne.
    assert.deepEqual(result.rows, [
      ['Équipe', 'Lundi', 'Mardi'],
      ['Plateforme', 'sprint A, revue', 'démo'],
    ]);
  });

  it('guillemets : séparateur à l\'intérieur d\'un champ cité ignoré par la détection ; guillemets DOUBLÉS échappés', () => {
    const result = importMiroCsvExport(utf8('"col1";"col2"\n"texte ; virgule, ici";"il dit ""bonjour"" !"\n"x";"y"'));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    // `« ; »` dans la première ligne cité ne doit PAS voter pour le point-virgule… et « "" » → « " ».
    assert.deepEqual(result.rows, [
      ['col1', 'col2'],
      ['texte ; virgule, ici', 'il dit "bonjour" !'],
      ['x', 'y'],
    ]);
  });

  it('cellule multi-lignes entre guillemets : le retour à la ligne cité survit dans la cellule', () => {
    const result = importMiroCsvExport(utf8('"a";"b"\n"ligne1\nligne2";"valeur"\n"c";"d"'));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.rows, [
      ['a', 'b'],
      ['ligne1\nligne2', 'valeur'],
      ['c', 'd'],
    ]);
  });

  // ---------- REQ-05 : encodage non UTF-8 ou binaire → refus NAMÉ, rien n'est parsé ----------

  it('octets invalides en UTF-8 (binaire) → refus nommant « illisible — encodage non UTF-8 »', () => {
    for (const bytes of [
      new Uint8Array([0x89, 0x50, 0x4e, 0x47]), // vrai magic bytes PNG : le premier octet est invalide en UTF-8.
      new Uint8Array([0x80]), // octet de continuation orphelin — invalide seul en UTF-8.
      new Uint8Array([0xc3, 0xa9, 0xff]), // séquence tronquée + octet invalide — mode fatal requis.
    ]) {
      const result = importMiroCsvExport(bytes);
      assert.equal(result.ok, false);
      if (result.ok) continue;
      assert.match(result.error, /illisible/);
      assert.match(result.error, /encodage non UTF-8/);
      assert.equal(result.error, CSV_ENCODING_REFUSAL, 'refus NAMÉ unique — jamais de repli muet');
    }
  });

  it('BOM UTF-8 en tête de fichier stripé : la première cellule ne porte pas le caractère BOM', () => {
    const bytes = new TextEncoder().encode('\uFEFFNom;Prénom\nAlice;Durand');
    assert.equal(bytes[0], 0xef); // EF BB BF — le BOM est bien présent dans les octets sources.
    const result = importMiroCsvExport(bytes);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.rows, [['Nom', 'Prénom'], ['Alice', 'Durand']]); // « Nom » SANS BOM devant.
  });

  it('lignes de largeurs différentes après parsing → refus NAMÉ « structuration incohérente », aucune table', () => {
    const result = importMiroCsvExport(utf8('a;b;c\n1;2\n3;4;5'));
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /structuration incohérente/);
  });

  it('aucun délimiteur `,` ni `;` détecté → même refus NAMÉ « structuration incohérente »', () => {
    const result = importMiroCsvExport(utf8('une colonne seule\nencore une ligne'));
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /structuration incohérente/);
  });

  it('guillemets d\'ouverture jamais refermés → même refus NAMÉ « structuration incohérente »', () => {
    const result = importMiroCsvExport(utf8('a,b\n"cette cellule n\'est jamais fermée, avec virgule\nd,e'));
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /structuration incohérente/);
  });

  it('fichier vide → refus NAMÉ « structuration incohérente »', () => {
    const result = importMiroCsvExport(new Uint8Array(0));
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /structuration incohérente/);
  });

  // ---------- REQ-06 : plafonds NAMÉS au-delà desquels le message est celui du validateur serveur ----------

  it('501 lignes (en-tête compris) → refus reprenant la limite « au plus 500 lignes », zéro table', () => {
    // Construction explicite : le plafond porte sur TOUTES les lignes parsées, en-tête compris.
    const rows500 = Array.from({ length: 499 }, (_, i) => `d${i},x`).join('\n'); // en-tête + 499 données.
    const atLimit = importMiroCsvExport(utf8(`col1,col2\n${rows500}`)); // total parsé = 500 → accepté.
    assert.equal(atLimit.ok, true);
    if (atLimit.ok) assert.equal(atLimit.rows.length, CSV_MAX_ROWS);

    const withHeaderPlus500Data = `col1,col2\n${rows500}\nd500,x`; // total parsé = 501 → refus NAMÉ.
    const overLimit = importMiroCsvExport(utf8(withHeaderPlus500Data));
    assert.equal(overLimit.ok, false);
    if (overLimit.ok) return;
    // Message IDENTIQUE au validateur serveur (elements-routes.ts : MAX_TABLE_ROWS).
    assert.equal(overLimit.error, `Tableau trop grand : au plus ${CSV_MAX_ROWS} lignes par tableau (plafond import CSV inclus).`);
  });

  it('31 colonnes → refus NAMÉ « au plus 30 colonnes » ; exactement 30 accepté', () => {
    const cols = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`).join(';');
    const atLimit = importMiroCsvExport(utf8(cols(30))); // exactement 30 colonnes, une ligne rectangulaire → accepté.
    assert.equal(atLimit.ok, true);

    const overLimit = importMiroCsvExport(utf8(cols(31))); // 31 colonnes dès la première ligne.
    assert.equal(overLimit.ok, false);
    if (overLimit.ok) return;
    // Message IDENTIQUE au validateur serveur (elements-routes.ts : MAX_TABLE_COLS).
    assert.equal(overLimit.error, `Tableau trop large : au plus ${CSV_MAX_COLS} colonnes par tableau (plafond import CSV inclus).`);
  });

  it('cellule > 400 caractères → refus NAMÉ repris du serveur ; exactement 400 accepté', () => {
    const cell = 'x'.repeat(CSV_CELL_MAX_LENGTH);
    assert.equal(importMiroCsvExport(utf8(`a,b\n${cell},y`)).ok, true);

    const overLimit = importMiroCsvExport(utf8(`a,b\n${'x'.repeat(CSV_CELL_MAX_LENGTH + 1)},y`));
    assert.equal(overLimit.ok, false);
    if (overLimit.ok) return;
    // Message IDENTIQUE au validateur serveur (elements-routes.ts : MAX_TABLE_CELL_LENGTH).
    assert.equal(overLimit.error, `Cellule trop longue : au plus ${CSV_CELL_MAX_LENGTH} caractères par cellule.`);
  });

  it('bornes exportées alignées sur le serveur : 500 × 30 × 400 (jamais un plafond inventé)', () => {
    assert.equal(CSV_MAX_ROWS, 500);
    assert.equal(CSV_MAX_COLS, 30);
    assert.equal(CSV_CELL_MAX_LENGTH, 400);
    assert.match(CSV_STRUCTURE_REFUSAL, /structuration incohérente/); // refus structurel NAMÉ aussi.
  });

  // ---------- Détecteur de délimiteur (Design Notes : `;` ou `,`, le plus fréquent sur la ligne) ----------

  it('détecteur : point-virgule dominant, virgule sinon, null si aucun des deux hors guillemets', () => {
    assert.equal(detectCsvDelimiter('a;b;c'), ';'); // Miro selon locale.
    assert.equal(detectCsvDelimiter('a,b,c;'), ','); // virgule plus fréquente → virgule même avec un `;`.
    assert.equal(detectCsvDelimiter('"texte ; avec virgule, tout seul"'), null); // délimiteurs cités : aucun vote → refus nommé ensuite.
    assert.equal(detectCsvDelimiter('"ligne1\nligne2";"x"'), ';'); // champ multi-lignes cité en 1re position : `;` extérieur détecté.
    assert.equal(detectCsvDelimiter('\n\npremière ligne non vide;a;b'), ';'); // lignes vides ignorées pour la première ligne.
  });
});