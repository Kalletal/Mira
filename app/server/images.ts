/**
 * E02 — couture unique vers le fournisseur de recherche d'images.
 *
 * Décision OQ-1 (demandeur, 2026-12-08) : banque d'images libres de droits,
 * API **Pixabay** par défaut ; l'API officielle Google (Custom Search JSON) est
 * fermée aux nouveaux clients et supprimée au 01/01/2027 — le scraping est de
 * toute façon interdit par ses conditions. Changer de fournisseur doit se faire
 * ici uniquement : le reste du code ne voit que `ImageSearchProvider`.
 *
 * Règles Pixabay appliquées : requêtes mises en cache 24 h avant tout nouvel
 * appel, affichage des URLs de recherche strictement temporaire (« Returned image
 * URLs may be used for temporarily displaying search results ») — toute image posée
 * sur un board est TÉLÉCHARGÉE côté serveur (`createImageStore`) et servie en local,
 * comme l'exigent les conditions Pixabay et l'IMG-1 gelé (« persistée et rechargée
 * plus tard »).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ImageSearchResult {
  id: string;
  /** URL de l'image à poser sur le board. */
  url: string;
  /** Vignette légère pour la grille de résultats du panneau. */
  previewUrl: string | null;
  /** Page source sur le fournisseur (attribution facultative). */
  sourcePage: string | null;
  width: number | null;
  height: number | null;
}

export interface ImageSearchProvider {
  search(query: string): Promise<ImageSearchResult[]>;
}

const PIXABAY_API_URL = 'https://pixabay.com/api/';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // cache 24 h exigé par les conditions Pixabay
const CACHE_MAX_ENTRIES = 500;
/** Plafond de taille d'une image posée (octets) — évite un board qui avale le disque. */
export const MAX_ASSET_BYTES = 8 * 1024 * 1024;

interface CacheEntry {
  results: ImageSearchResult[];
  storedAt: number;
}

/**
 * Fournisseur Pixabay. `apiKey` absente → le fournisseur ne doit pas être créé :
 * la route renvoie alors un message de configuration clair (désactivation propre).
 */
export function createPixabayProvider(apiKey: string | undefined): ImageSearchProvider {
  if (!apiKey) throw new Error('createPixabayProvider : clé API manquante.');

  // Cache mémoire requête → résultats (24 h), borné avec purge simple.
  const cache = new Map<string, CacheEntry>();

  function cached(query: string): ImageSearchResult[] | null {
    const entry = cache.get(query);
    if (!entry) return null;
    if (Date.now() - entry.storedAt > CACHE_TTL_MS) {
      cache.delete(query);
      return null;
    }
    return entry.results;
  }

  function store(query: string, results: ImageSearchResult[]): void {
    cache.set(query, { results, storedAt: Date.now() });
    if (cache.size > CACHE_MAX_ENTRIES) {
      // Purge FIFO : la Map itère dans l'ordre d'insertion.
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  }

  return {
    async search(query: string): Promise<ImageSearchResult[]> {
      const hit = cached(query);
      if (hit) return hit;

      const params = new URLSearchParams({
        key: apiKey,
        q: query,
        image_type: 'photo',
        safesearch: 'true',
        per_page: '20',
        lang: 'fr',
      });

      const res = await fetch(`${PIXABAY_API_URL}?${params}`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Pixabay a répondu ${res.status}.`);

      const data = (await res.json()) as { hits?: Array<Record<string, unknown>> };
      const results: ImageSearchResult[] = (data.hits ?? [])
        // webformat (640 px) d'abord : l'affichage board est borné à 360 px et
        // largeImageURL/fullHD sont réservés aux comptes full-API Pixabay.
        .filter((hit) => /^https?:\/\//.test(String(hit.webformatURL ?? hit.largeImageURL ?? '')))
        .map((hit) => ({
          id: String(hit.id),
          url: String(hit.webformatURL ?? hit.largeImageURL ?? ''),
          previewUrl: typeof hit.previewURL === 'string' ? hit.previewURL : null,
          sourcePage: typeof hit.pageURL === 'string' ? hit.pageURL : null,
          width:
            typeof hit.imageWidth === 'number'
              ? hit.imageWidth
              : typeof hit.webformatWidth === 'number'
                ? hit.webformatWidth
                : null,
          height:
            typeof hit.imageHeight === 'number'
              ? hit.imageHeight
              : typeof hit.webformatHeight === 'number'
                ? hit.webformatHeight
                : null,
        }));

      store(query, results);
      return results;
    },
  };
}

/**
 * Stockage local des images posées sur les boards (retravail F9a / décision Q2-A).
 * Télécharge une URL externe UNE fois au posage et écrit l'octet sous `assetDir` ;
 * le board ne référence plus que des chemins locaux — conformes aux conditions
 * Pixabay (pas de hotlink permanent) à l'IMG-1 gelé (persistance). Les fichiers
 * orphelins d'un élément supprimé sont laissés sur place : volume négligeable
 * pour ~20 utilisateurs internes, un sweep serait de la structure spéculative.
 */
export interface ImageStore {
  /** URL externe → chemin public local (`/assets/images/<fichier>`). */
  storeExternal(externalUrl: string): Promise<string>;
}

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

export function createImageStore(assetDir: string): ImageStore {
  return {
    async storeExternal(externalUrl: string): Promise<string> {
      if (!/^https?:\/\//i.test(externalUrl)) throw new Error('URL externe invalide.');
      const res = await fetch(externalUrl, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`Téléchargement en échec (${res.status}).`);

      const contentType = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
      const extension = EXTENSION_BY_CONTENT_TYPE[contentType];
      if (!extension) throw new Error('Content-Type non-image refusé.');
      const declaredLength = Number(res.headers.get('content-length') ?? '0');
      if (declaredLength > MAX_ASSET_BYTES) throw new Error('Image trop lourde.');

      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.byteLength > MAX_ASSET_BYTES || bytes.byteLength === 0) {
        throw new Error(bytes.byteLength === 0 ? 'Image vide.' : 'Image trop lourde.');
      }

      // Écrit sous <assetDir>/images pour correspondre au montage statique /assets.
      fs.mkdirSync(path.join(assetDir, 'images'), { recursive: true });
      const name = `${crypto.randomUUID()}.${extension}`;
      fs.writeFileSync(path.join(assetDir, 'images', name), bytes);
      return `/assets/images/${name}`;
    },
  };
}

/** Message renvoyé (503) quand aucune clé n'est configurée — IMG-1 « désactivation propre ». */
export const IMAGE_SEARCH_NOT_CONFIGURED =
  "La recherche d'images n'est pas configurée : fournissez une clé PIXABAY_API_KEY.";