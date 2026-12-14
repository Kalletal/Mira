/**
 * epic-import-tableau-miro S2 (REQ-04..REQ-06) — import d'un export CSV Miro : MODULE PUR, aucun
 * import React/DOM ici. Pipeline : décodage UTF-8 FATAL → strip du BOM en tête de fichier →
 * détection du délimiteur (`;` ou `,`) → parseur à champs entre guillemets CALQUÉ sur `parseCsv`
 * de app/scripts/fetch-openmoji.mjs (étendu aux deux délimiteurs — ce parser ne gère que la virgule)
 * → plafonds NOMMÉS miroirs du validateur serveur (elements-routes.ts : 500 lignes × 30 colonnes,
 * cellule ≤ 400 ; messages identiques pour qu'un refus client soit mot pour mot celui d'un futur 400).
 *
 * Aucune table partielle ni troncature silencieuse : un refus ici empêche le POST appelant (REQ-05/REQ-06) ;
 * à l'inverse toute matrice acceptée est reprise MOT POUR MOT du fichier (l'en-tête = une ligne comme les autres).
 */

/** Plafond de lignes — miroir de MAX_TABLE_ROWS d'elements-routes.ts (REQ-06, en-tête compris). */
export const CSV_MAX_ROWS = 500;
/** Plafond de colonnes — miroir de MAX_TABLE_COLS d'elements-routes.ts (REQ-06). */
export const CSV_MAX_COLS = 30;
/** Borne par cellule — miroir de MAX_TABLE_CELL_LENGTH d'elements-routes.ts. */
export const CSV_CELL_MAX_LENGTH = 400;

/** Refus REQ-05 — fichier illisible : le message NOMME la raison (encodage non UTF-8), jamais un repli muet. */
export const CSV_ENCODING_REFUSAL = 'Import refusé — fichier illisible : encodage non UTF-8.';
/** Refus REQ-05 — structuration incohérente : UNE seule raison namée pour les trois cas (lignes de
 *  largeurs différentes, aucun délimiteur `,`/`;` détecté, guillemets d'ouverture jamais refermés). */
export const CSV_STRUCTURE_REFUSAL =
  'Import refusé — structuration incohérente du fichier CSV : lignes de largeurs différentes, délimiteur « , » ou « ; » absent, ou guillemets jamais refermés.';

/** Délimiteur retenu pour un export Miro (virgule selon locale, point-virgule sinon). */
export type CsvDelimiter = ',' | ';';

export interface CsvImportOk {
  ok: true;
  /** Matrice RECTANGULAIRE prête pour le POST `table` — chaque cellule reprise mot pour mot du fichier. */
  rows: string[][];
}
export interface CsvImportRefused {
  ok: false;
  /** Message de refus NAMÉ, à afficher tel quel (toast nommé) ; l'appelant n'émet AUCUNE requête. */
  error: string;
}
export type CsvImportResult = CsvImportOk | CsvImportRefused;

/** Décodage UTF-8 STRICT : mode fatal (les octets invalides lancent — jamais de caractère de
 *  remplacement silencieux, REQ-05) ; un BOM UTF-8 (EF BB BF) éventuel en tête de fichier est stripé
 *  AVANT décodage. `null` = illisible → refus nommé par l'appelant. */
export function decodeUtf8Strict(bytes: Uint8Array): string | null {
  const body =
    bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(body);
  } catch {
    return null; // Séquence invalide en UTF-8 — la raison est namée par l'appelant (CSV_ENCODING_REFUSAL).
  }
}

/** Détection du délimiteur sur la PREMIÈRE ligne non vide : celui des deux qui y apparaît le plus
 *  souvent (Miro exporte en point-virgule selon locale, virgule sinon) ; comptage HORS guillemets —
 *  un `;` ou une `,` à l'intérieur d'un champ cité ne doit pas voter. Égalité = virgule (cas dégénéré). */
export function detectCsvDelimiter(text: string): CsvDelimiter | null {
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    // Fin de la première ligne HORS guillemets (un champ cité peut traverser les retours à la ligne).
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      const line = text.slice(0, i);
      if (line.trim() !== '') return pickDelimiter(line);
      // Ligne vide : on poursuit vers la première ligne non vide (le scan reprend plus bas).
    }
  }
  const head = inQuotes ? '' : text; // fichier sans aucun saut de ligne — une seule (multi)courante.
  if (head.trim() !== '') return pickDelimiter(head);
  return null; // Aucun délimiteur `,`/`;` détecté → refus « structuration incohérente » par l'appelant.
}

/** Comptage brut des deux délimiteurs hors guillemets sur une ligne ; null si aucun des deux. */
function pickDelimiter(line: string): CsvDelimiter | null {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (inQuotes) continue;
    if (ch === ',') commas += 1;
    else if (ch === ';') semicolons += 1;
  }
  if (semicolons > commas && semicolons > 0) return ';';
  return commas > 0 ? ',' : null; // Virgule aussi en cas d'égalité — déterminisme avant tout.
}

/** Parseur CSV à champs entre guillemets, calqué sur `parseCsv` de app/scripts/fetch-openmoji.mjs
 *  (guillemets doublés « "" » échappés, `\r\n` comme `\n`, ligne entièrement vide ignorée) MAIS :
 *  délimiteur paramétré (`;` ou `,`) et guillemets d'ouverture jamais refermés signalés en erreur —
 *  le parser de référence, lui, ne rejetait jamais rien. */
export function parseCsvMatrix(
  text: string,
  delimiter: CsvDelimiter,
): { rows?: string[][]; error?: 'unterminated-quote' } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else { inQuotes = false; }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row); // ligne entièrement vide ignorée — parser de référence.
      row = [];
    } else {
      field += ch;
    }
  }
  if (inQuotes) return { error: 'unterminated-quote' }; // Guillemets jamais refermés → refus nommé par l'appelant.
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row); // Dernière ligne sans retour à la ligne final.
  }
  return { rows };
}

/** Point d'entrée du pipeline complet — bytes bruts du fichier → matrice MOT POUR MOT ou refus NAMÉ.
 *  L'en-tête est une ligne comme les autres (le type `table` n'a pas de concept en-tête, Design Notes S2) ;
 *  les plafonds sont comptés sur TOUTES les lignes parsées, en-tête compris, dans le même ordre que le
 *  validateur serveur (lignes → largeur/cellule par ligne → colonnes). */
export function importMiroCsvExport(bytes: Uint8Array): CsvImportResult {
  const text = decodeUtf8Strict(bytes);
  if (text === null) return { ok: false, error: CSV_ENCODING_REFUSAL }; // REQ-05 — encodage.

  const delimiter = detectCsvDelimiter(text);
  if (delimiter === null) return { ok: false, error: CSV_STRUCTURE_REFUSAL }; // REQ-05 — aucun délimiteur.

  const parsed = parseCsvMatrix(text, delimiter);
  if (parsed.error !== undefined || !parsed.rows || parsed.rows.length === 0) {
    return { ok: false, error: CSV_STRUCTURE_REFUSAL }; // Guillemets ouverts jamais refermés / rien parsé.
  }
  const rows = parsed.rows;

  // ---------- REQ-06 — plafonds NAMÉS, messages IDENTIQUES au validateur serveur (elements-routes.ts) ----------
  if (rows.length > CSV_MAX_ROWS) {
    return { ok: false, error: `Tableau trop grand : au plus ${CSV_MAX_ROWS} lignes par tableau (plafond import CSV inclus).` };
  }
  const columnCount = rows[0].length; // La largeur se règle sur la PREMIÈRE ligne — comme le serveur.
  for (const row of rows) {
    if (row.length !== columnCount || columnCount <= 0) {
      return { ok: false, error: CSV_STRUCTURE_REFUSAL }; // Largeurs incohérentes après parsing → même refus nommé.
    }
    for (const cell of row) {
      if (cell.length > CSV_CELL_MAX_LENGTH) {
        return { ok: false, error: `Cellule trop longue : au plus ${CSV_CELL_MAX_LENGTH} caractères par cellule.` };
      }
    }
  }
  if (columnCount > CSV_MAX_COLS) {
    return { ok: false, error: `Tableau trop large : au plus ${CSV_MAX_COLS} colonnes par tableau (plafond import CSV inclus).` };
  }

  return { ok: true, rows }; // Matrice rectangulaire prête — l'appelant POSTE une seule fois.
}