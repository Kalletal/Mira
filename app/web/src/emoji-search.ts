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
  /** Slug CLDR canonique du groupe (colonne `group` d'openmoji.csv, épinglé au script de
   *  matérialisation) — alimente les onglets de catégories façon Messenger ; null → hors onglets,
   *  atteignable via « Tous » et la recherche. */
  group?: string | null;
}

/** Onglets de catégories du panneau (extension demandeur 2026-12-11 « classer les émojis, un peu
 *  comme sur Messenger ») — ordre CLDR canonical, libellés FR ; l'onglet « Tous » ouvre le panneau. */
export const EMOJI_CATEGORY_TABS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'smileys-emotion', label: 'Émoticônes et émotion' },
  { id: 'people-body', label: 'Personnes et corps' },
  { id: 'animals-nature', label: 'Animaux et nature' },
  { id: 'food-drink', label: 'Nourriture et boissons' },
  { id: 'travel-places', label: 'Voyages et lieux' },
  { id: 'activities', label: 'Activités' },
  { id: 'objects', label: 'Objets' },
  { id: 'symbols', label: 'Symboles' },
  { id: 'flags', label: 'Drapeaux' },
];

/** Lot d'affichage par vue — hypothèse du contrat UX restaurée (~48–64 affichés ; la catégorie
 *  « Personnes et corps » en compte 2 418 !) : sans plafond, chaque frappe remontait des milliers de
 *  nœuds (lenteur signalée demandeur 2026-12-11). La RECHERCHE couvre toujours l'index ENTIER —
 *  seul le lot rendu est borné ; la ligne d'indice oriente vers l'affinage. */
export const GRID_DISPLAY_LIMIT = 64;

/** Index chargé À LA DEMANDE (fetch same-origin /openmoji/index.json servi par le montage statique,
 *  PROMESSE MISE EN CACHE) : embarqué en dur dans app.js il alourdissait le bundle initial de ~900 Ko —
 *  un parse/éval payé à chaque affichage de page (lenteur générale signalée 2026-12-11). Chargé à la
 *  première ouverture d'un sélecteur, il reste en mémoire pour toute la session. */
let indexPromise: Promise<EmojiSearchIndex> | null = null;
export function loadEmbeddedEmojiIndex(): Promise<EmojiSearchIndex> {
  if (indexPromise === null) {
    indexPromise = fetch('/openmoji/index.json').then((response) => response.json()) as Promise<EmojiSearchIndex>;
  }
  return indexPromise;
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

/** Onglets réellement affichés : « Tous » toujours, puis les catégories canoniques non vides dans
 *  leur ordre — un groupe absent du jeu ne pollue pas la barre. */
export function visibleCategoryTabs(entries: readonly EmojiIndexEntry[]): ReadonlyArray<{ id: string; label: string }> {
  const present = new Set(entries.map((entry) => entry.group).filter(Boolean));
  return EMOJI_CATEGORY_TABS.filter((tab) => tab.id === 'all' || present.has(tab.id));
}

/** Filtre du panneau — présentation « comme la messagerie » (renégociation demandeur 2026-12-11) :
 *  une requête non vide cherche DANS TOUT L'INDEX (les onglets ne bornent pas la recherche ; les
 *  extras OpenMoji restent ainsi atteignables), sinon la catégorie choisie gouverne la navigation. */
export function filterEmojiEntries(
  entries: readonly EmojiIndexEntry[],
  query: string,
  category: string | null,
): EmojiIndexEntry[] {
  const searched = searchEmojiIndex(entries, query);
  if (!normalize(query.trim()) && category && category !== 'all') {
    return searched.filter((entry) => entry.group === category);
  }
  return searched;
}

/** Copy de l'état vide sobre du panneau (REQ-14 : « Aucun émoji trouvé pour … ») — la requête y est
 *  reprise TELLE que saisie (la casse de l'utilisateur survit à la normalisation interne). */
export function emojiSearchEmptyMessage(query: string): string {
  return `Aucun émoji trouvé pour ${query.trim()}`;
}