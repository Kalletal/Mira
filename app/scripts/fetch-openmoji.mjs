#!/usr/bin/env node
/**
 * Story « panneau Émojis OpenMoji » (REQ-13..REQ-15) — matérialisation UNIQUE des visuels
 * OpenMoji CC BY-SA 4.0 vers le dossier servi en local, + génération de l'index FR/EN de recherche.
 *
 * Usage : `cd app && node scripts/fetch-openmoji.mjs` (ré-exécutable ; écrase openmoji/).
 * Le dépôt embarque ensuite le résultat dans app/openmoji/ — plus AUCUN réseau requis pour
 * afficher ou rechercher des émojis à l'usage (REQ-14 : zéro requête externe côté client).
 *
 * Sources ÉPINGLÉES (vérifiées le 2026-12-11 ; les sommes SHA-256 ci-dessous garantissent la
 * reproductibilité — un contenu altéré fait échouer le script plutôt que de polluer l'index) :
 *  1. openmoji-svg-color.zip du release GitHub pinned hfg-gmuend/openmoji 17.0.0 — les visuels SVG
 *     couleur officiels (~4 500 fichiers à plat, nommés <HEXCODE>.svg, ex. 1F600.svg) ;
 *  2. data/openmoji.json du tag openmoji 17.0.0 — métadonnées officielles (nom anglais + tags EN) ;
 *  3. emojibase-data@18.0.0 fr/compact.json via jsDelivr — libellés ET mots-clés français par hexcode
 *     (traductions CLDR), pour la recherche FR (« soleil » → ☀️).
 *  4. data/openmoji.csv du tag openmoji 17.0.0 — colonne `group` canonique CLDR par hexcode,
 *     qui alimente les onglets de catégories façon Messenger (demandeur 2026-12-11, extension B).
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const SOURCES = [
  {
    name: 'openmoji-svg-color.zip',
    url: 'https://github.com/hfg-gmuend/openmoji/releases/download/17.0.0/openmoji-svg-color.zip',
    sha256: '59b0cd9f6fe033818fc02585cea42bea9fba5d68a4d3a3639bfe5d5cc3805689',
  },
  {
    name: 'openmoji-metadata.json',
    url: 'https://raw.githubusercontent.com/hfg-gmuend/openmoji/17.0.0/data/openmoji.json',
    sha256: 'ab181dd523021dfbe2b98a13d96ab384b7b3014d17815261bc267fb39d9a211b',
  },
  {
    name: 'emojibase-fr-compact.json',
    url: 'https://cdn.jsdelivr.net/npm/emojibase-data@18.0.0/fr/compact.json',
    sha256: '4f49800e4398cba8d7e787049beb1ab39d1119c32faea58290e9125f1643d58b',
  },
  {
    name: 'openmoji.csv',
    url: 'https://raw.githubusercontent.com/hfg-gmuend/openmoji/17.0.0/data/openmoji.csv',
    sha256: '28375217b92fafacc59d7dfea631c720abedc883518dbf12a73d25d4032cbe7e',
  },
];

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // dossier app/
const OUT_DIR = path.join(APP_ROOT, 'openmoji');
const SVG_DIR = path.join(OUT_DIR, 'emoji');
const INDEX_PATH = path.join(OUT_DIR, 'index.json');

/** Téléchargement (curl si présent — binaire plus robuste sur les proxies d'entreprise ; sinon fetch Node). */
async function download(url, dest) {
  if (process.platform !== 'win32') {
    execFileSync('curl', ['-sSL', '--fail', '--retry', '3', url, '-o', dest], { stdio: 'inherit' });
    return;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Téléchargement échoué (${res.status}) : ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/** Extraction ZIP minimale (déflater uniquement — le format des releases GitHub), sans dépendance :
 *  parcourt l'end-of-central-directory puis chaque entrée deflate ; écrit les .svg à plat. */
function extractZipFlat(zipPath, destDir) {
  const buf = fs.readFileSync(zipPath);
  // Signature End Of Central Directory « PK\x05\x06 » cherchée depuis la fin (commentaire ≤ 65 535 octets).
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 22 - 65_557; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Archive ZIP invalide : end-of-central-directory introuvable.');
  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  let written = 0;
  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) throw new Error('Archive ZIP invalide : entrée corrompue.');
    const method = buf.readUInt16LE(offset + 10);
    const compSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');
    offset += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/') || !name.endsWith('.svg')) continue; // ZIP à plat ; on ne veut que les .svg.
    if (method !== 8) throw new Error(`Méthode de compression non gérée (${method}) pour ${name}.`);
    // En-tête local : recalculer la position des données (le champ compSize du central fait foi).
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    fs.writeFileSync(path.join(destDir, path.basename(name)), zlib.inflateRawSync(buf.subarray(dataStart, dataStart + compSize)));
    written += 1;
  }
  return written;
}

/** Parseur CSV minimal sans dépendance — champs entre guillemets (les tags OpenMoji contiennent des
 *  virgules), guillemets Doubled « "" » échappés ; seul hexcode/group nous intéressent mais on parse proprement. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else { inQuotes = false; }
      } else { field += ch; }
    } else if (ch === '"') { inQuotes = true; }
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else { field += ch; }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openmoji-fetch-'));
  try {
    // ---------- 1) Téléchargement des quatre sources épinglées + contrôle d'intégrité ----------
    const files = {};
    for (const source of SOURCES) {
      const dest = path.join(tmpDir, source.name);
      process.stdout.write(`Téléchargement ${source.name}…\n`);
      await download(source.url, dest);
      const digest = sha256(dest);
      if (digest !== source.sha256) {
        throw new Error(`SHA-256 inattendu pour ${source.name}\n  attendu : ${source.sha256}\n  obtenu  : ${digest}`);
      }
      files[source.name] = dest;
    }

    // ---------- 2) Extraction des SVG couleur vers app/openmoji/emoji ----------
    fs.rmSync(SVG_DIR, { recursive: true, force: true });
    fs.mkdirSync(SVG_DIR, { recursive: true });
    const written = extractZipFlat(files['openmoji-svg-color.zip'], SVG_DIR);
    process.stdout.write(`${written} visuels SVG extraits vers openmoji/emoji/\n`);

    // ---------- 3) Index FR/EN de recherche (contrat : { id, fichier, mots-clés EN, libellé FR }) ----------
    const meta = JSON.parse(fs.readFileSync(files['openmoji-metadata.json'], 'utf8')); // liste OpenMoji officielle.
    const byHex = new Map(meta.map((entry) => [String(entry.hexcode).toUpperCase(), entry]));
    const fr = JSON.parse(fs.readFileSync(files['emojibase-fr-compact.json'], 'utf8')); // emojibase-data fr (CLDR).
    const frByHex = new Map(fr.map((entry) => [(entry.hexcode || '').toUpperCase(), entry]));
    // Onglets de catégories (extension demandeur 2026-12-11 « comme Messenger ») — colonne `group`
    // canonique du CSV officiel : hexcode → slug CLDR (« smileys-emotion », « food-drink », …).
    const csvRows = parseCsv(fs.readFileSync(files['openmoji.csv'], 'utf8'));
    const [csvHeader, ...csvBody] = csvRows;
    const colHex = csvHeader.indexOf('hexcode');
    const colGroup = csvHeader.indexOf('group');
    if (colHex < 0 || colGroup < 0) throw new Error('openmoji.csv : colonnes hexcode/group introuvables.');
    const groupByHex = new Map(csvBody.map((r) => [String(r[colHex]).toUpperCase(), r[colGroup]]));

    const svgIds = fs.readdirSync(SVG_DIR).filter((name) => name.endsWith('.svg')).map((name) => name.slice(0, -4)).sort(); // déterministe.

    const entries = [];
    let withFr = 0;
    for (const id of svgIds) {
      const official = byHex.get(id);
      const french = frByHex.get(id);
      if (!official && !french) throw new Error(`Aucune métadonnée (EN ni FR) pour le visuel ${id}.svg — sources désynchronisées ?`);
      const keywords = typeof official?.tags === 'string'
        ? official.tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean)
        : [];
      if (official?.annotation) {
        const annotation = String(official.annotation).toLowerCase();
        if (!keywords.includes(annotation)) keywords.unshift(annotation); // le nom anglais d'abord.
      }
      const frTags = Array.isArray(french?.tags) ? french.tags.map((tag) => String(tag).toLowerCase()).filter(Boolean) : [];
      const label = typeof french?.label === 'string' ? french.label : null;
      if (label || frTags.length > 0) withFr += 1;
      const group = groupByHex.get(id) ?? null; // slug CLDR du groupe ; null → hors onglets, cherchable via « Tous ».
      entries.push({
        id, // hexcode Unicode canonique — sert aussi d'identifiant de payload côté serveur.
        file: `${id}.svg`, // fichier servi sous /openmoji/emoji/.
        group,
        name: official?.annotation ?? null, // libellé anglais officiel OpenMoji.
        keywords, // mots-clés ANGLAIS (tags officiels + nom).
        label, // LIBELLÉ FRANÇAIS — « soleil » pour ☀️ ; null si non traduit.
        fr: frTags.filter((tag) => tag !== String(label ?? '').toLowerCase()), // mots-clés FRANÇAIS complémentaires.
      });
    }

    const index = {
      source: 'OpenMoji 17.0.0 (CC BY-SA 4.0, https://openmoji.org)',
      groupSource: 'openmoji.csv du tag 17.0.0 — colonne group CLDR',
      frenchSource: 'emojibase-data@18.0.0 fr/compact.json (traductions françaises CLDR)',
      license: 'CC-BY-SA-4.0',
      attributionUrl: 'https://openmoji.org',
      entries,
    };
    fs.writeFileSync(INDEX_PATH, `${JSON.stringify(index)}\n`); // minifié : embarqué tel quel dans le bundle web.
    process.stdout.write(
      `Index écrit : openmoji/index.json — ${entries.length} émojis (${withFr} avec libellé FR), ` +
      `${Math.round(fs.statSync(INDEX_PATH).size / 1024)} Ko\n`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});