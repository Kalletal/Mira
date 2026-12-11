import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
// Type-only : aucun cycle runtime avec app.ts (même sort que elements-routes / comments-routes).
import type { SessionUser } from './app';
// story-vignette-emoji-recherche : même double garde que les éléments émoji posés — module partagé,
// jamais un chemin libre accepté comme vignette (precedent elements-routes).
import { EMOJI_FILE_RE, isKnownEmojiFile, knownEmojiFiles } from './openmoji-files';

/**
 * story-vignettes-personnalisees-miro — vignette personnalisée d'un board façon Miro.
 *
 * Deux sources du socle : une zone du tableau (rectangle monde, carré imposé côté client)
 * et une image uploadée (octets bruts sous <assetDir>/thumbnails, servis par le montage
 * /assets existant). La story sœur story-vignette-emoji-recherche AJOUTE ici le kind « emoji »
 * que la colonne réservait — aucune migration ne la concernant.
 *
 * Responsabilité créateur (REQ-12/REQ-13/REQ-14) : `boards.user_id` porte déjà le créateur
 * depuis E01 (NOT NULL) ; la branche « sans créateur enregistré » est défensive et non
 * atteignable aujourd'hui — décision demandeur 2026-12-11.
 */

export type BoardThumbnail =
  | { kind: 'zone'; x: number; y: number; w: number; h: number }
  | { kind: 'image'; url: string }
  /** story-vignette-emoji-recherche (REQ-05) — le FICHIER du visuel (« 2600.svg »), pas le
   *  caractère Unicode : même payload et même garde allowlist que les éléments émoji posés. */
  | { kind: 'emoji'; file: string };

/** Plafond upload confirmé par le demandeur (story Decision 2026-12-11 : « Oui plafond à 5mo »). */
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
/** Marge parser au-dessus du plafond métier : les dépassements passent par nos refus nommés,
 *  pas par l'erreur générique du parseur. Un client honnête s'arrête à 5 Mo côté garde client. */
const RAW_BODY_LIMIT = '6mb';
/** Dimensions de zone acceptées (monde) — garde anti-abus, le serveur ne recadre jamais. */
const MAX_ZONE_DIMENSION = 10_000_000;

export const THUMBNAIL_FORMAT_MESSAGE = 'Format d\'image refusé — PNG ou JPEG uniquement.';
export const THUMBNAIL_SIZE_MESSAGE = 'Image trop volumineuse — 5 Mo maximum.';
const CREATOR_ONLY_MESSAGE = 'Seul le créateur du tableau peut personnaliser sa vignette.';

type BoardRowLike = { id: string; user_id?: number | null };

/** REQ-12 : refus nommé pour un non-créateur ; REQ-14 : tout membre si aucun créateur enregistré
 *  (branche défensive — la colonne est NOT NULL depuis E01, cas legacy non constructible aujourd'hui). */
export function canCustomizeThumbnail(board: BoardRowLike, userId: number): boolean {
  const creator = board.user_id ?? null;
  return creator === null || creator === userId;
}

/** JSON stocké → DTO vignette, ou null (colonne absente / illisible : on retombe sur le défaut). */
export function parseStoredThumbnail(raw: unknown): BoardThumbnail | null {
  if (typeof raw !== 'string') return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (
      value.kind === 'zone' &&
      typeof value.x === 'number' &&
      typeof value.y === 'number' &&
      typeof value.w === 'number' &&
      typeof value.h === 'number'
    ) {
      return { kind: 'zone', x: value.x, y: value.y, w: value.w, h: value.h };
    }
    if (value.kind === 'image' && typeof value.url === 'string') {
      return { kind: 'image', url: value.url };
    }
    // story-vignette-emoji-recherche : relecture sous la MÊME double garde que le posage — format sûr
    // ET membership du jeu embarqué ; un fichier hors jeu ne se relit jamais (repli sur le défaut).
    if (value.kind === 'emoji' && isKnownEmojiFile(value.file)) {
      return { kind: 'emoji', file: value.file };
    }
    return null;
  } catch {
    return null;
  }
}

function detectImageFormat(bytes: Buffer): 'png' | 'jpg' | null {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(pngSignature)) return 'png';
  // Magic bytes avant toute confiance au Content-Type (Design Notes du plan) : PNG et JPEG seulement.
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  return null;
}

type ZoneValue = Extract<BoardThumbnail, { kind: 'zone' }>;

/** Corps JSON « zone » → { zone } normalisée, ou message d'erreur explicite (REQ-07 générique). */
function validateZone(value: unknown): { zone?: ZoneValue; error?: string } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { error: 'Zone invalide : coordonnées et dimensions numériques attendues.' };
  }
  const candidate = value as Record<string, unknown>;
  const nums = [candidate.x, candidate.y, candidate.w, candidate.h];
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    return { error: 'Zone invalide : coordonnées et dimensions numériques attendues.' };
  }
  const [x, y, w, h] = nums as [number, number, number, number];
  if (w <= 0 || h <= 0 || w > MAX_ZONE_DIMENSION || h > MAX_ZONE_DIMENSION) {
    return { error: 'Zone invalide : dimensions strictement positives attendues.' };
  }
  // Entiers : la zone est un rectangle monde de pixels, pas une géométrie flottante.
  const zone = { kind: 'zone' as const, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  // REQ-03 / décision demandeur « la zone est un carré pas du 16/9 » : le serveur refuse w≠h au lieu
  // de stocker une vignette déformée (revue A7/E6 — l'UI n'émet jamais que des carrés).
  if (zone.w !== zone.h) {
    return { error: 'Zone invalide : la vignette doit rester un carré (largeur = hauteur).' };
  }
  return { zone };
}

export interface ThumbnailContext {
  db: DatabaseSync;
  requireAuth(req: Request, res: Response): SessionUser | null;
  /** Répertoire servi sous /assets (même montage que les images posées E02). */
  assetDir: string;
}

export function registerThumbnailRoutes(app: Express, { db, requireAuth, assetDir }: ThumbnailContext): void {
  const findBoard = (id: string) => db.prepare('SELECT * FROM boards WHERE id = ?').get(id);

  /** Garde commune : auth → board existant (404) → créateur (403 nommé). null = réponse déjà envoyée. */
  function guard(req: Request, res: Response): { user: SessionUser; row: Record<string, unknown> } | null {
    const user = requireAuth(req, res);
    if (!user) return null;
    // Types Express 5 : params faiblement typés hors générique de route — normalisation ici.
    const row = findBoard(String(req.params.id));
    if (!row) {
      res.status(404).json({ error: 'Board introuvable.' });
      return null;
    }
    // REQ-12 : refus explicite nommant la raison ; aucune écriture en base dans ce cas.
    if (!canCustomizeThumbnail(row as BoardRowLike, user.id)) {
      res.status(403).json({ error: CREATOR_ONLY_MESSAGE });
      return null;
    }
    return { user, row };
  }

  const setThumbnail = (id: string, thumbnail: BoardThumbnail | null): void => {
    // La vignette n'est PAS une modification de contenu du board : updated_at reste figé
    // (la fraîcheur des récents S8 liste éléments/renommage — pas les métadonnées d'affichage).
    db.prepare('UPDATE boards SET thumbnail = ? WHERE id = ?').run(thumbnail === null ? null : JSON.stringify(thumbnail), id);
  };

  /** REQ-03 + REQ-10 : pose d'une zone monde, ou retour à l'illustration par défaut (zone: null).
   *  story-vignette-emoji-recherche (REQ-05) : le même PUT accepte aussi { emoji } — nom du fichier
   *  validé regex + allowlist du jeu embarqué (refus nommé 4xx, vignette inchangée), ou null pour
   *  ramasser les trois sources ; même garde créateur, aucune migration. */
  app.put('/api/boards/:id/thumbnail', (req, res) => {
    if (!guard(req, res)) return;
    const body = req.body as Record<string, unknown> | undefined ?? {};
    // Tie-break du garde ci-dessous (une seule source appliquée par requête) : un corps porteur
    // DES DEUX clés {zone, emoji} applique la ZONE et ignore l'émoji — cas non émis par l'UI,
    // lequel n'envoie jamais que l'une des deux clés.
    if ('emoji' in body && !('zone' in body)) {
      let next: BoardThumbnail | null = null;
      if (body.emoji !== null) {
        // Ceinturon regex d'abord (aucun segment de chemin n'entre en comparaison), puis allowlist.
        if (!EMOJI_FILE_RE.test(String(body.emoji))) {
          res.status(400).json({ error: 'Émoji invalide : attendu un visuel OpenMoji du jeu embarqué (ex. « 2600.svg »).' });
          return;
        }
        if (!knownEmojiFiles().has(String(body.emoji))) {
          res.status(400).json({ error: `Émoji inconnu : « ${String(body.emoji)} » ne fait pas partie du jeu OpenMoji embarqué.` });
          return;
        }
        next = { kind: 'emoji', file: String(body.emoji) };
      }
      setThumbnail(req.params.id, next);
      res.json({ thumbnail: next });
      return;
    }
    if (!('zone' in body)) {
      res.status(400).json({ error: 'Le champ zone ou emoji est requis (objet ou null pour revenir au défaut).' });
      return;
    }
    let next: BoardThumbnail | null = null;
    if (body.zone !== null) {
      const validated = validateZone(body.zone);
      if (validated.error || !validated.zone) {
        res.status(400).json({ error: validated.error ?? 'Zone invalide.' });
        return;
      }
      next = validated.zone;
    }
    setThumbnail(req.params.id, next);
    // Réponse minimale fusionnable côté client (le DTO complet arrive au prochain GET /api/boards).
    res.json({ thumbnail: next });
  });

  /** REQ-06/REQ-07 : upload d'image en octets bruts — PAS de multipart ni multer (premier écriture
   *  serveur, le plus simple gagne). Le parser global express.json() (enregistré avant) saute les
   *  types non-JSON sans consommer le flux : le raw ci-dessous lit l'intégrité. Le garde
   *  content-length donne un refus nommé AVANT lecture du corps pour les fichiers hors plafond. */
  // Corps bruts : parser attaché à SA route ; le dépassement de limite SANS Content-Length honnête
  // (envoi chunked) est mappé vers le refus nommé REQ-07 au lieu de l'erreur générique du parseur.
  const rawImageBody = express.raw({ type: () => true, limit: RAW_BODY_LIMIT });

  app.post(
    '/api/boards/:id/thumbnail-image',
    // Auth D'ABORD (revue A8) : aucune requête anonyme ne fait bufferiser jusqu'à la limite du
    // parseur ; le guard() plus bas revalidate session + board + créateur avant toute écriture.
    (req, res, next) => {
      if (!requireAuth(req, res)) return;
      const header = req.headers['content-length'];
      const declared = Number(Array.isArray(header) ? header[0] : (header ?? '0'));
      if (declared > MAX_THUMBNAIL_BYTES) {
        res.status(400).json({ error: THUMBNAIL_SIZE_MESSAGE });
        return;
      }
      next();
    },
    (req, res, next) => {
      rawImageBody(req, res, (err?: unknown) => {
        if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
          res.status(400).json({ error: THUMBNAIL_SIZE_MESSAGE });
          return;
        }
        next(err instanceof Error ? err : undefined);
      });
    },
    (req, res) => {
      if (!guard(req, res)) return;
      // Corps réellement brut exigé : un client qui enverrait du JSON ici tombe dans le refus format.
      const bytes = Buffer.isBuffer(req.body) ? req.body : null;
      if (!bytes || bytes.length === 0) {
        res.status(400).json({ error: THUMBNAIL_FORMAT_MESSAGE });
        return;
      }
      // REQ-07 : refus explicite nommant la raison — format d'abord, puis taille ; en cas de refus
      // aucune écriture disque ni base (REQ-08 : vignette existante intacte).
      const format = detectImageFormat(bytes);
      if (!format) {
        res.status(400).json({ error: THUMBNAIL_FORMAT_MESSAGE });
        return;
      }
      if (bytes.byteLength > MAX_THUMBNAIL_BYTES) {
        res.status(400).json({ error: THUMBNAIL_SIZE_MESSAGE });
        return;
      }
      // Écrit sous <assetDir>/thumbnails pour correspondre au montage statique /assets existant ;
      // les fichiers orphelins d'une vignette remplacée sont laissés sur place — même sort que les
      // images posées E02 (volume négligeable, un sweep serait de la structure spéculative).
      fs.mkdirSync(path.join(assetDir, 'thumbnails'), { recursive: true });
      const name = `${crypto.randomUUID()}.${format}`;
      fs.writeFileSync(path.join(assetDir, 'thumbnails', name), bytes);
      setThumbnail(req.params.id, { kind: 'image', url: `/assets/thumbnails/${name}` });
      res.status(201).json({ thumbnail: { kind: 'image', url: `/assets/thumbnails/${name}` } });
    },
  );
}