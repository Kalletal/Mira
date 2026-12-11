/**
 * « Récemment utilisés » du panneau Émojis (extension demandeur 2026-12-11, périmètre B façon
 * Messenger) — les derniers émojis POSÉS avec succès sur un board, mémorisés par navigateur.
 * Coeur PUR (`pushRecent`) testable hors DOM ; l'adaptateur localStorage est gardé (mode privé,
 * quota, SSR de test node : absents → liste vide silencieuse, jamais d'erreur).
 */

/** Clé de stockage — préfixe `mira:` comme les clés session existantes (ThumbnailPicker). */
export const RECENTS_STORAGE_KEY = 'mira:emoji-recents';

/** Garde-fou : au-delà, les plus anciens défilent (une rangée Messenger tient ~9 ; on garde la
 *  marge pour défiler sans que la liste se vide entre deux sessions de travail). */
export const RECENTS_LIMIT = 36;

/** Événement émis après un posage réussi — le panneau rafraîchit sa rangée sans remontée de props. */
export const RECENTS_UPDATED_EVENT = 'mira:emoji-recents-updated';

/** Ceur pur : dédoublonne (le plus récent gagne), remonte à tête, borne au garde-fou. */
export function pushRecent(list: readonly string[], file: string): string[] {
  return [file, ...list.filter((entry) => entry !== file)].slice(0, RECENTS_LIMIT);
}

/** Lecture défensive : toute forme inattendue (JSON cassé, types mélangés) retombe sur une liste vide. */
export function loadRecentEmojiFiles(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string').slice(0, RECENTS_LIMIT) : [];
  } catch {
    return []; // stockage indisponible ou corrompu : la rangée simplement absente, jamais de bruit.
  }
}

/** Enregistrement après un posage RÉUSSI (le chemin INV-2 ne l'appelle que sur réponse positive du
 *  serveur) + notification du panneau ouvert via événement — silencieux si localStorage manque. */
export function recordRecentEmoji(file: string): void {
  const next = pushRecent(loadRecentEmojiFiles(), file);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota / mode privé : le posage est déjà réussi — la rangée est un confort, pas une donnée. */
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(RECENTS_UPDATED_EVENT));
}