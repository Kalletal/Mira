import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Story « Le lettrage : police en sous-menu et taille actifs sur les trois barres » (REQ-12/REQ-13) —
 * module partagé du catalogue de polices embarqué, MÊME recette que openmoji-files.ts : l'allowlist est
 * chargée UNE fois par processus depuis l'index épinglé (app/fonts/index.json, produit par
 * scripts/fetch-fonts.mjs et COMMITÉ). Jamais un chemin libre accepté : l'identifiant de famille est une
 * chaîne courte comparée à MEMBRES du jeu embarqué — aucun fichier hors catalogue ne se pose ni ne se sert.
 */

/** Borne raisonnable d'un identifiant de famille (les ids du catalogue sont courts, kebab-case ASCII) :
 *  ceinturon anti-abus AVANT la comparaison — une charge absurde n'atte jamais l'allowlist. */
export const MAX_FONT_FAMILY_LENGTH = 100;

/** Index du catalogue embarqué (app/fonts/index.json) : allowlist chargée UNE fois par processus
 *  (les woff2 sont figés jusqu'au prochain passage du script). Absent ou corrompu → ensemble vide : tout
 *  payload.fontFamily est alors refusé nommément (INV-2 — jamais d'échec muet), le reste des types inchangé. */
let fontAllowlist: ReadonlySet<string> | null = null;

/** Ids stables anglais des familles embarquées (`payload.fontFamily` ne stocke QUE ces ids). */
export function knownFontFamilies(): ReadonlySet<string> {
  if (fontAllowlist !== null) return fontAllowlist;
  const indexFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts', 'index.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(indexFile, 'utf8')) as { entries?: unknown };
    const ids = Array.isArray(parsed.entries)
      ? (parsed.entries as { id?: unknown }[]).map((entry) => entry?.id).filter((id): id is string => typeof id === 'string')
      : [];
    fontAllowlist = new Set(ids);
  } catch {
    fontAllowlist = new Set(); // référentiel absent/corrompu : refus nommé à l'écriture plutôt que panne opaque.
  }
  return fontAllowlist;
}

/** Garde complète d'un `payload.fontFamily` : chaîne bornée ET membership du jeu embarqué. Consommée par la
 *  validation serveur (validatePayload) — une famille hors catalogue ne s'écrit jamais en base, payload inchangé au refus. */
export function isKnownFontFamily(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_FONT_FAMILY_LENGTH && knownFontFamilies().has(value);
}