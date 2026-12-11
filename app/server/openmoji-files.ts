import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * story-vignette-emoji-recherche — module partagé du jeu d'émojis OpenMoji embarqué.
 * Extrait de elements-routes.ts (story Émojis OpenMoji) SANS duplication : les éléments posés et
 * la vignette emoji « modifier la vignette » consomment la MÊME allowlist, pour éviter deux
 * référentiels divergents du jeu émoji (Design Notes du plan). Jamais un chemin libre accepté :
 * regex de format sûr + allowlist de l'index embarqué.
 */

/** Format sûr d'un identifiant de visuel : hexcode Unicode (+ séparateurs '-') suivi de .svg.
 *  Ceinturon avant l'allowlist : aucun segment de chemin ni caractère suspect n'entre en comparaison. */
export const EMOJI_FILE_RE = /^[A-F0-9]+(-[A-F0-9]+)*\.svg$/;

/** Index OpenMoji embarqué (app/openmoji/index.json, produit par scripts/fetch-openmoji.mjs) :
 *  allowlist chargée UNE fois par processus (les visuels sont figés jusqu'au prochain import).
 *  Absent du disque → ensemble vide : tout posage d'émoji est alors refusé nommément (INV-2 —
 *  jamais de fantôme ni d'échec muet), le reste des types est inchangé. */
let emojiAllowlist: ReadonlySet<string> | null = null;

export function knownEmojiFiles(): ReadonlySet<string> {
  if (emojiAllowlist !== null) return emojiAllowlist;
  const indexFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'openmoji', 'index.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(indexFile, 'utf8')) as { entries?: unknown };
    const files = Array.isArray(parsed.entries)
      ? (parsed.entries as { file?: unknown }[]).map((entry) => entry?.file).filter((f): f is string => typeof f === 'string')
      : [];
    emojiAllowlist = new Set(files);
  } catch {
    emojiAllowlist = new Set(); // référentiel absent/corrompu : refus nommé au posage plutôt que panne opaque.
  }
  return emojiAllowlist;
}

/** Double garde complète — format sûr (regex) ET membership du jeu embarqué. Consommée à la lecture
 *  d'un JSON stocké (parseStoredThumbnail) comme à la validation du PUT vignette : un fichier hors
 *  jeu ne se pose ni ne se relit jamais, aucun visuel hors allowlist n'atteint le client. */
export function isKnownEmojiFile(file: unknown): file is string {
  return typeof file === 'string' && EMOJI_FILE_RE.test(file) && knownEmojiFiles().has(file);
}
