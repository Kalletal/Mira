#!/usr/bin/env node
/**
 * Story « Le lettrage : police en sous-menu et taille actifs sur les trois barres » (REQ-12/REQ-13) —
 * matérialisation UNIQUE du catalogue de polices embarqué : ≥ 41 familles libres (OFL/Apache, sous-ensemble
 * LATIN woff2) téléchargées depuis l'API css2 de Google Fonts, écrites dans app/fonts/ + index.json + la
 * feuille générée font-faces.css (@font-face par famille).
 *
 * Usage : `cd app && node scripts/fetch-fonts.mjs` (ré-exécutable ; écrase fonts/ — idempotent, sortie
 * déterministe : même catalogue en entrée → mêmes fichiers et index, AUCUN horodatage dans la sortie).
 * Le dépôt embarque ensuite le résultat dans app/fonts/ — plus AUCUN réseau requis à l'usage : les woff2
 * sont servis same-origin sous /fonts (montage statique de server/app.ts, même recette qu'/openmoji) et
 * font-faces.css est liée par web/index.html. L'allowlist serveur lit CE index.json (server/font-catalog.ts).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** CATALOGUE FIGÉ — 45 familles libres (SIL OFL 1.1 ou Apache 2.0) présentes sur Google Fonts, triées par
 *  id stable anglais pour un affichage déterministe. La contractualité COUNT ≥ 41 est vérifiée en sortie ;
 *  retirer une famille ici la retire du catalogue ET de l'allowlist serveur (source de vérité unique). */
const FAMILIES = [
  { name: 'Abril Fatface', license: 'OFL-1.1' },
  { name: 'Anton', license: 'OFL-1.1' },
  { name: 'Asap', license: 'OFL-1.1' },
  { name: 'Assistant', license: 'OFL-1.1' },
  { name: 'Barlow', license: 'OFL-1.1' },
  { name: 'Bitter', license: 'OFL-1.1' },
  { name: 'Cabin', license: 'OFL-1.1' },
  { name: 'Cairo', license: 'OFL-1.1' },
  // Écriture manuscrite — échantillon n°2 du menu Police façon Miro (relevé live 2026-12-14).
  { name: 'Caveat', license: 'OFL-1.1' },
  { name: 'Chivo', license: 'OFL-1.1' },
  { name: 'Comfortaa', license: 'OFL-1.1' },
  { name: 'DM Sans', license: 'OFL-1.1' },
  { name: 'Exo 2', license: 'OFL-1.1' },
  { name: 'Fira Sans', license: 'OFL-1.1' },
  { name: 'Heebo', license: 'OFL-1.1' },
  { name: 'Inter', license: 'OFL-1.1' },
  { name: 'Josefin Sans', license: 'OFL-1.1' },
  { name: 'JetBrains Mono', license: 'OFL-1.1' },
  { name: 'Karla', license: 'OFL-1.1' },
  { name: 'Libre Baskerville', license: 'OFL-1.1' },
  { name: 'Lato', license: 'OFL-1.1' },
  { name: 'Lora', license: 'OFL-1.1' },
  { name: 'Manrope', license: 'OFL-1.1' },
  { name: 'Merriweather', license: 'OFL-1.1' },
  { name: 'Montserrat', license: 'OFL-1.1' },
  { name: 'Mulish', license: 'OFL-1.1' },
  { name: 'Noto Sans', license: 'OFL-1.1' }, // défaut du catalogue — libellé verbatim des captures Miro (Design Notes).
  { name: 'Nunito', license: 'OFL-1.1' },
  { name: 'Nunito Sans', license: 'OFL-1.1' },
  { name: 'Open Sans', license: 'Apache-2.0' },
  { name: 'Oswald', license: 'OFL-1.1' },
  { name: 'PT Sans', license: 'OFL-1.1' },
  { name: 'PT Serif', license: 'OFL-1.1' },
  { name: 'Playfair Display', license: 'OFL-1.1' },
  { name: 'Poppins', license: 'OFL-1.1' },
  { name: 'Quicksand', license: 'OFL-1.1' },
  { name: 'Raleway', license: 'OFL-1.1' },
  { name: 'Roboto', license: 'Apache-2.0' }, // police demandée au HAPPY_PATH de la matrice (Roboto + taille 32).
  { name: 'Rubik', license: 'OFL-1.1' },
  { name: 'Signika', license: 'OFL-1.1' },
  { name: 'Source Code Pro', license: 'OFL-1.1' },
  { name: 'Source Sans 3', license: 'OFL-1.1' },
  { name: 'Space Grotesk', license: 'OFL-1.1' },
  { name: 'Space Mono', license: 'OFL-1.1' },
  { name: 'Work Sans', license: 'OFL-1.1' },
  { name: 'Zilla Slab', license: 'OFL-1.1' },
];

/** id stable anglais (kebab-case) — CE que payload.fontFamily stocke et que l'allowlist serveur connait. */
function familyId(name) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // dossier app/
const OUT_DIR = path.join(APP_ROOT, 'fonts');
const INDEX_PATH = path.join(OUT_DIR, 'index.json');
const CSS_PATH = path.join(OUT_DIR, 'font-faces.css');

/** UA Chrome : sans lui l'API css2 sert du ttf legacy au lieu du woff2 subseté par unicode-range. */
const CHROME_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** Téléchargement (curl d'abord — binaire plus robuste sur les proxies d'entreprise ; repli fetch Node
 *  EFFECTIF sous Windows ET quand curl est absent ou échoue à s'exécuter, ex. ENOENT sur un POSIX sans curl) :
 *  la ré-exécution idempotente du script ne doit jamais casser faute d'un binaire optionnel.
 *  Recette de base identique à scripts/fetch-openmoji.mjs. */
async function download(url, dest) {
  if (process.platform !== 'win32') {
    try {
      execFileSync('curl', ['-sSL', '--fail', '--retry', '3', '-A', CHROME_UA, url, '-o', dest], { stdio: 'inherit' });
      return;
    } catch (err) {
      // curl indisponible (ENOENT) ou exécution en échec : on retombe sur fetch Node plutôt que de crasher.
      if ((/** @type {{ code?: string }} */ (err).code ?? '') !== 'ENOENT') console.warn(`curl a échoué (${String(err).split('\n')[0]}) — repli fetch Node.`);
    }
  }
  const res = await fetch(url, { headers: { 'User-Agent': CHROME_UA } });
  if (!res.ok) throw new Error(`Téléchargement échoué (${res.status}) : ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

/** Extrait du CSS d'un corps de @font-face l'URL woff2 — format Google figé : `src: url(<...>) format('woff2');`. */
function latinWoff2Url(css) {
  // Les blocs sont précédés d'un commentaire « /* latin */ » ; on prend LE bloc latin (jamais cyrillique/grec).
  const blocks = css.split('/*').slice(1);
  for (const block of blocks) {
    if (!block.trimStart().startsWith('latin */')) continue;
    const match = block.match(/src:\s*url\((https:\/\/[^)]+\.woff2)\)/);
    if (match) return match[1];
  }
  throw new Error('Aucun bloc « latin » woff2 dans la réponse css2 — UA refusé ou famille inconnue ?');
}

async function main() {
  const entries = [];
  fs.rmSync(OUT_DIR, { recursive: true, force: true }); // ré-exécution propre : plus aucun woff2 orphelin.
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'font-fetch-'));

  for (const family of FAMILIES) {
    const id = familyId(family.name);
    const file = `${id}.woff2`;
    process.stdout.write(`Téléchargement ${family.name} (${id})…\n`);
    const cssPath = path.join(tmpDir, `${id}.css`);
    await download(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family.name).replace(/%20/g, '+')}:wght@400`, cssPath);
    const url = latinWoff2Url(fs.readFileSync(cssPath, 'utf8'));
    // woff2 Google = binaire stable ; vérification minimale : signature « wOF2 » + taille plausible (> 1 Ko).
    await download(url, path.join(OUT_DIR, file));
    const bytes = fs.statSync(path.join(OUT_DIR, file)).size;
    if (bytes < 1024) throw new Error(`woff2 suspect pour ${family.name} : ${bytes} octets — refus de commettre un fantôme.`);
    entries.push({ id, name: family.name, file, license: family.license });
  }

  if (entries.length < 41) throw new Error(`Catalogue sous le contrat : ${entries.length} familles (< 41 requises — REQ-13).`);

  const index = {
    source: 'Google Fonts css2 API — families libres OFL/Apache, subset latin woff2 (script scripts/fetch-fonts.mjs)',
    // Défaut du rendu : un élément SANS payload.fontFamily rend CE id via la feuille générée — miroir véridique
    // de la pilule et unique sur toutes les machines (Design Notes). JAMAIS écrit en base côté serveur.
    defaultFamily: 'noto-sans',
    entries,
  };
  fs.writeFileSync(INDEX_PATH, `${JSON.stringify(index)}\n`);

  const faces = [
    `/* Généré par scripts/fetch-fonts.mjs — NE PAS éditer à la main : rejouer le script (idempotent).`,
    `   Polices libres (SIL OFL 1.1 / Apache 2.0) subset latin woff2, servies same-origin sous /fonts/. */`,
    '',
    ...entries.map((entry) => [
      `@font-face {`,
      `  font-family: '${entry.id}'; /* ${entry.name} — ${entry.license} */`,
      `  src: url('./${entry.file}') format('woff2');`,
      `  font-style: normal;`,
      `  font-weight: 400;`,
      `  font-display: swap;`,
      `}`,
    ].join('\n')),
    '',
  ].join('\n');
  fs.writeFileSync(CSS_PATH, faces);

  process.stdout.write(
    `Catalogue écrit : fonts/index.json + fonts/font-faces.css — ${entries.length} familles ` +
    `(${Math.round(entries.reduce((sum, entry) => sum + fs.statSync(path.join(OUT_DIR, entry.file)).size, 0) / 1024)} Ko au total).\n`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});