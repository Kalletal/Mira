/**
 * Stockage local des images posées sur les boards (retravail F9a / décision Q2-A).
 * Télécharge une URL externe UNE fois au posage et écrit l'octet sous `assetDir` ;
 * le board ne référence plus que des chemins locaux — pas de hotlink permanent,
 * image persistée et rechargée plus tard (INV/IMG-1 gelé : persistance). Les fichiers
 * orphelins d'un élément supprimé sont laissés sur place : volume négligeable
 * pour ~20 utilisateurs internes, un sweep serait de la structure spéculative.
 *
 * B6 (REQ-16) — décision demandeur 2026-12-11 : la recherche d'images « libres de
 * droits » (Pixabay) est supprimée définitivement ; seules les images déjà posées,
 * éléments du board téléchargés au posage via ce store, sont conservées.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Plafond de taille d'une image posée (octets) — évite un board qui avale le disque. */
export const MAX_ASSET_BYTES = 8 * 1024 * 1024;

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