/**
 * Story « panneau Émojis OpenMoji » (REQ-13..REQ-15) — module PUR de filtrage de l'index FR/EN.
 * Aucune dépendance DOM ni réseau : la recherche est 100 % locale sur l'index embarqué au bundle
 * (produit par scripts/fetch-openmoji.mjs depuis le jeu OpenMoji épinglé + traductions françaises).
 * Le contrat testé dans web/tests/emoji-search.test.ts couvre « soleil » / « SOLEIL » / « zertyu ».
 */

/** Une entrée de l'index — miroir du format produit par le script de matérialisation :
 *  { id, fichier, mots-clés EN, libellé FR } (les champs `name`/`fr` ajoutent nom anglais et tags FR). */
export interface EmojiIndexEntry {
  /** Hexcode Unicode canonique (« 2600 ») — sert aussi de cible à la recherche par code. */
  id: string;
  /** Fichier du visuel servi sous /openmoji/emoji/ (« 2600.svg »). */
  file: string;
  /** Libellé anglais officiel OpenMoji, ou null si non renseigné. */
  name?: string | null;
  /** Mots-clés ANGLAIS (tags officiels + nom). */
  keywords?: readonly string[];
  /** LIBELLÉ FRANÇAIS (« soleil » pour ☀️), null si non traduit. */
  label?: string | null;
  /** Mots-clés FRANÇAIS complémentaires au libellé. */
  fr?: readonly string[];
}

/** Forme de l'index complet embarqué (app/openmoji/index.json). */
export interface EmojiSearchIndex {
  source?: string;
  license?: string;
  attributionUrl?: string;
  entries: readonly EmojiIndexEntry[];
}

/** Normalisation commune requête/entrées : minuscules + diacritiques retirés — « SOLEIL »,
 *  « Soleil » et « soleil » convergent, et une saisie FR sans accents (« emoticone ») trouve ses émojis. */
function normalize(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

/** Haystack pré-normalisé d'une entrée — les champs absents sont simplement ignorés. */
function haystack(entry: EmojiIndexEntry): string {
  const parts = [entry.id, entry.name ?? '', ...(entry.keywords ?? []), entry.label ?? '', ...(entry.fr ?? [])];
  return normalize(parts.join(' '));
}

/**
 * Filtrage local de l'index : sous-chaîne insensible à la casse et aux accents sur le nom anglais,
 * les mots-clés EN + FR et le libellé FR (plus l'hexcode — « 1f600 » trouve 😀). Requête vide ou
 * blanche → l'index ENTIER dans son ordre d'origine (la grille s'affiche complète dès l'ouverture,
 * REQ-13) ; sinon les entrées correspondantes, ordre de l'index préservé. Jamais d'erreur possible :
 * aucune donnée réseau n'intervient (REQ-14).
 */
export function searchEmojiIndex(entries: readonly EmojiIndexEntry[], query: string): EmojiIndexEntry[] {
  const normalizedQuery = normalize(query.trim());
  if (!normalizedQuery) return [...entries]; // grille initiale complète, ordre stable.
  return entries.filter((entry) => haystack(entry).includes(normalizedQuery));
}

/** Copy de l'état vide sobre du panneau (REQ-14 : « Aucun émoji trouvé pour … ») — la requête y est
 *  reprise TELLE que saisie (la casse de l'utilisateur survit à la normalisation interne). */
export function emojiSearchEmptyMessage(query: string): string {
  return `Aucun émoji trouvé pour ${query.trim()}`;
}