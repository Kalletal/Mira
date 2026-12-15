import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';
import { findByPseudo, openDb, type BoardRow } from './db';
import { createRealtime, type RealtimeHub } from './realtime';
import { registerElementRoutes } from './elements-routes';
import { registerCommentRoutes } from './comments-routes';
import { registerThumbnailRoutes, canCustomizeThumbnail, parseStoredThumbnail } from './thumbnails-routes';
// E04/S2 — « versions façon Miro restaurables » : module pur (capture/liste/purge/restauration,
// horloge injectée) + routes consultation/restauration réservées au PROPRIÉTAIRE du board.
import { registerVersionsRoutes } from './versions-routes';
// E01 « Un administrateur gouverne les comptes » — routes de gouvernance admin-seules (liste + rang),
// gardées par LA porte unique role-gate (AD-1) ; module autonome consommable hors app.ts.
import { registerAdminRoutes } from './governance-routes';
// E02 « Détecter, télécharger et installer une mise à jour » — état des versions git + lancement de
// scripts/update.sh en sous-processus ; même sort que governance-routes (module autonome, AD-1).
import { registerUpdateRoutes, type UpdateContext } from './update-routes';
// E02 story « Planifier le redémarrage averti » (AD-6) — planification mémoire unique derrière LA
// porte admin ; annonce par le canal WS EXISTANT du hub (méthode additive announce), pas de second bus.
import { registerRestartRoutes, type RestartOverrides } from './restart-routes';
// E01 story 2 « Créateur et éditeur : droits par board » — dérivation PURE des rôles depuis la
// seule boards.user_id (AD-2) + refus nommé émis par LA porte unique role-gate (AD-1).
import { deriveBoardRole, boardCreatorGate } from './role-gate';
import { captureVersionIfChanged, startVersionScheduler } from './versions';
import { createNotifier, type ExternalSender } from './notifier';
import { createImageStore, type ImageStore } from './images';
import { LoginLockout } from './lockout';

/** node:sqlite renvoie des lignes faiblement typées ; centralisé ici. */
type Row<T> = Record<string, unknown> & T;

/** App Express étendue du hub temps réel (E03/S1, AD-1) — index.ts et le harnais de test
 *  l'attachent au même http.Server que l'app ; les tests REST existants l'ignorent. */
export type CreatedApp = express.Express & { realtime: RealtimeHub };

export interface CreateAppOptions {
  /** Chemin SQLite ; « :memory: » par défaut (tests). */
  dbPath?: string;
  /** Délai de base du verrou anti-force brute (ACC-3), en ms. */
  lockoutBaseMs?: number;
  /** Dossier servi en statique (SPA construite) s'il est fourni. */
  staticDir?: string;
  /** Répertoire des images posées servies en local (retravail F9a).
   *  Défaut : sous-jacent à DB_PATH, ou temporaire en mémoire pure (tests). */
  assetDir?: string;
  /** Store d'images injectable en test ; null = posage d'image désactivé proprement. */
  imageStore?: ImageStore | null;
  /** E03/S3 (AD-5) — sender externe Office 365 du seam notifier ; absent = envoi externe
   *  désactivé sans échec (REQ-19a, cas par défaut). Injecte un stub en test pour REQ-19b. */
  externalMentionSender?: ExternalSender | null;
  /** Journal des refus d'envoi externe (REQ-19b) — injectable en test ; défaut : console nommée. */
  notifierLog?(message: string, error: unknown): void;
  /** E04/S2 — démarrage du timer horaire des versions dans createApp (~1 h, unref). false = désactivé
   *  pour le harnais de test déterministe (les tests déclenchent capture/tick explicitement via le
   *  module versions) ; défaut : actif — la purge > 90 jours tourne toute seule sans job dédié. */
  versionScheduler?: boolean;
  /** E02 story « Détecter, télécharger et installer une mise à jour » — points d'injection des routes
   *  update (Design Notes du plan) : git factice (`execGit`), dépôts/app temporaires. Absent =
   *  commandes réelles et chemins production — le harnais de test n'utilise que ce seam. */
  updateOverrides?: Partial<UpdateContext>;
  /** E02 story « Planifier le redémarrage averti » — points d'injection du scheduler de redémarrage
   *  (horloge factice, timer capturé, systemctl détourné) pour `server/tests/restart.test.ts`. Absent =
   *  production : horloge réelle, timers setTimeout unrefés, détection + restart via systemctl --user. */
  restartOverrides?: RestartOverrides;
}

export interface SessionUser {
  id: number;
  pseudo: string;
  /** E01 (AD-2) — rang global du compte ; porté par la session pour que roleGate et le DTO
   *  d'identité le lisent sans second lookup. Masquage client décoratif uniquement (INV-1). */
  isAdmin: boolean;
}

const COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const MIN_PASSWORD_LENGTH = 8; // ACC-1
const MAX_PSEUDO_LENGTH = 64;
const MAX_BOARD_NAME_LENGTH = 200;

/**
 * Hash factice comparé quand le pseudo est inconnu : parité de temps avec un
 * vrai utilisateur, pour qu'un canal temporel ne permette pas d'énumérer les
 * pseudos (ACC-3 « Pas de fuite d'information »).
 */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-timing-parity', 10);

/** Parse un en-tête Cookie brut — partagé avec la résolution de session à l'upgrade WS. */
function parseCookieHeader(header?: string): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function parseCookies(req: Request): Record<string, string> {
  return parseCookieHeader(req.headers.cookie);
}

/** DTO d'identité publique — porte désormais le rang (E01 story 1) pour habiller l'UI
 *  (« Paramètres » réservé à l'admin). Décoratif : la preuve du contrôle reste serveur. */
function publicUser(user: SessionUser) {
  return { pseudo: user.pseudo, isAdmin: user.isAdmin };
}

function isoOrNull(value: string | null | undefined): string | null {
  return value ? value.replace(' ', 'T') + 'Z' : null;
}

/** S8 — le DTO des récents porte la fraîcheur (updatedAt / lastOpenedAt) et, pour la liste,
 * la pastille couleur du dernier élément coloré modifié (sous-requête de GET /api/boards).
 * Vignette personnalisée façon Miro : JSON stocké → DTO `thumbnail` (null = illustration par défaut). */
function boardDto(row: BoardRow, color?: string | null) {
  return {
    id: row.id,
    name: row.name,
    createdAt: isoOrNull(row.created_at),
    updatedAt: isoOrNull((row as { updated_at?: string | null }).updated_at),
    lastOpenedAt: isoOrNull((row as { last_opened_at?: string | null }).last_opened_at),
    color: color ?? null,
    thumbnail: parseStoredThumbnail((row as { thumbnail?: string | null }).thumbnail),
  };
}

export function createApp(options: CreateAppOptions = {}): CreatedApp {
  const app = express();
  const db: DatabaseSync = openDb(options.dbPath ?? ':memory:');
  const lockout = new LoginLockout({ baseMs: options.lockoutBaseMs });

  app.use(express.json());

  // ---------- Sessions (cookies httpOnly — pas de JWT en localStorage) ----------

  function createSessionCookie(res: Response, userId: number): void {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`,
    );
  }

  /** Lookup de session par token — source unique pour REST et upgrade WS (aucun second mécanisme). */
  function sessionForToken(token: string): SessionUser | null {
    const row = db
      .prepare(
        `SELECT u.id, u.pseudo, COALESCE(u.is_admin, 0) AS is_admin FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > datetime('now')`,
      )
      .get(token) as { id: number; pseudo: string; is_admin: number } | undefined;
    return row ? { id: Number(row.id), pseudo: String(row.pseudo), isAdmin: Boolean(row.is_admin) } : null;
  }

  function getSessionUser(req: Request): SessionUser | null {
    const token = parseCookies(req)[COOKIE_NAME];
    if (!token) return null;
    return sessionForToken(token);
  }

  function requireAuth(req: Request, res: Response): SessionUser | null {
    const user = getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Non authentifié.' });
      return null;
    }
    return user;
  }

  // ---------- Comptes (ACC-1 à ACC-4) ----------

  app.post('/api/register', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!pseudo) {
      res.status(400).json({ error: 'Le pseudo est requis.' });
      return;
    }
    if (pseudo.length > MAX_PSEUDO_LENGTH) {
      res.status(400).json({ error: `Le pseudo ne doit pas dépasser ${MAX_PSEUDO_LENGTH} caractères.` });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      // ACC-1 : refus explicite, aucun compte créé.
      res.status(400).json({ error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.` });
      return;
    }

    // E01-REQ-01 — premier compte inscrit sur base vide : rang « administrateur » stocké. Sur une
    // base peuplée le bootstrap de la migration garantit déjà un admin, ce test reste donc faux.
    const becomesAdmin = !db.prepare('SELECT 1 FROM users WHERE is_admin = 1 LIMIT 1').get();
    const passwordHash = bcrypt.hashSync(password, 10);
    let userId: number;
    try {
      const result = db
        .prepare('INSERT INTO users (pseudo, password_hash, is_admin) VALUES (?, ?, ?)')
        .run(pseudo, passwordHash, becomesAdmin ? 1 : 0);
      userId = Number(result.lastInsertRowid);
    } catch (err) {
      if (String(err).includes('UNIQUE')) {
        // ACC-1 : pseudo déjà pris → refus, aucun compte créé.
        res.status(409).json({ error: 'Ce pseudo est déjà pris.' });
        return;
      }
      throw err;
    }

    createSessionCookie(res, userId);
    // Le DTO d'inscription porte le rang du compte créé (E01-REQ-01 : visible au profil /me).
    res.status(201).json({ user: { pseudo, isAdmin: becomesAdmin } });
  });

  app.post('/api/login', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!pseudo || !password) {
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    // Clé pseudo+IP pour le délai anti-force brute croissant (ACC-3).
    const key = `${pseudo.toLowerCase()}|${req.ip ?? 'unknown'}`;
    if (lockout.isLocked(key)) {
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds(key)));
      res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
      return;
    }

    const user = findByPseudo(db, pseudo);
    // Comparaison toujours exécutée (hash factice si pseudo inconnu) — pas de court-circuit temporel.
    const valid = bcrypt.compareSync(password, user?.password_hash ?? DUMMY_PASSWORD_HASH) && user !== undefined;
    if (!valid) {
      // ACC-3 : message générique — n'indique pas lequel des deux identifiants est faux.
      lockout.recordFailure(key);
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    lockout.reset(key);
    createSessionCookie(res, user.id);
    // DTO de connexion habillé du rang (décoratif — INV-1 : la garde dure vit côté serveur).
    res.json({ user: { pseudo: user.pseudo, isAdmin: Boolean(user.is_admin) } });
  });

  app.post('/api/logout', (req, res) => {
    const token = parseCookies(req)[COOKIE_NAME];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.status(204).end();
  });

  app.get('/api/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json({ user: publicUser(user) });
  });

  // ---------- Boards (BRD-1, BRD-2) ----------

  app.get('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    // S8 — tri par activité décroissante des récents (REQ-21) : dernière ouverture puis
    // dernière modification sinon création. La pastille couleur reflète le contenu du board
    // (décision demandeur 2026-12-10 « même comportement que Miro ») : couleur explicite du
    // dernier élément modifié qui en porte une ; null si le board n'en a aucun.
    // Story « lignes des récents » (REQ-26/REQ-33) : la ligne porte désormais le pseudo du
    // PROPRIÉTAIRE (JOIN users — la colonne boards n'a pas de pseudo) et l'état favori COURANT du
    // membre (EXISTS sur board_favorites, table de jointure par utilisateur).
    const rows = db
      .prepare(
        `SELECT b.*,
                u.pseudo AS owner_pseudo,
                EXISTS (
                  SELECT 1 FROM board_favorites f
                   WHERE f.board_id = b.id AND f.user_id = u.id
                ) AS favorited,
                (SELECT json_extract(e.payload, '$.color')
                   FROM elements e
                  WHERE e.board_id = b.id
                    AND json_valid(e.payload)
                    AND json_extract(e.payload, '$.color') IS NOT NULL
                  ORDER BY datetime(e.updated_at) DESC, e.rowid DESC
                  LIMIT 1) AS last_color
           FROM boards b
           JOIN users u ON u.id = b.user_id
          WHERE b.user_id = ?
          ORDER BY datetime(COALESCE(b.last_opened_at, b.updated_at, b.created_at)) DESC, b.id ASC`,
      )
      .all(user.id) as unknown as (BoardRow & { last_color: string | null; owner_pseudo: string; favorited: number })[];
    res.json({
      boards: rows.map((row) => ({
        ...boardDto(row, row.last_color),
        ownerPseudo: String(row.owner_pseudo ?? ''),
        favorited: Boolean(row.favorited),
      })),
    });
  });

  app.post('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    // BRD-1 : nom vide refusé ; noms non uniques autorisés (id interne distinct).
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO boards (id, user_id, name) VALUES (?, ?, ?)').run(id, user.id, name);
    const row = db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as unknown as Row<BoardRow>;
    res.status(201).json({ board: boardDto(row) });
  });

  // S3 — premier endpoint de mutation d'un board : renommage inline depuis la pilule titre.
  // Validations identiques au POST de création (BRD-1).
  // E01 story 2 (décision option b, demandeur 2026-12-12) — le renommage est désormais CRÉATEUR-SEUL :
  // tout autre membre authentifié (rang éditeur dérivé de la session) se voit refuser par le message
  // nommé ROLE_DENIALS.createur via LA garde role-gate (AD-1). La lecture reste ouverte à tous
  // (« pas de restriction d'accès par board » tient pour GET /api/boards/:id et l'édition d'éléments).
  app.patch('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const existing = db.prepare('SELECT id, user_id FROM boards WHERE id = ?').get(req.params.id) as
      | { id: string; user_id: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    // E01-REQ-07b / INV-1 — garde créateur-seul via la porte unique : refus nommé 403 pour tout
    // autre membre, état inchangé. Le rang est dérivé de boards.user_id seul (AD-2), jamais stocké.
    const denial = boardCreatorGate(user, existing);
    if (denial !== null) {
      res.status(403).json({ error: denial });
      return;
    }
    // S8 — un renommage est une modification : la colonne d'activité suit (REQ-21).
    db.prepare("UPDATE boards SET name = ?, updated_at = datetime('now') WHERE id = ?").run(name, req.params.id);
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow>;
    res.json({ board: boardDto(row) });
  });

  app.get('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    // PRD : « pas de restriction d'accès par board » — tout membre authentifié ouvre
    // n'importe quel board ; seul un board inexistant/supprimé donne « introuvable » (BRD-2).
    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    // S8 — ouvrir un board horodate « dernière ouverture » (seul chemin d'ouverture de l'app).
    db.prepare("UPDATE boards SET last_opened_at = datetime('now') WHERE id = ?").run(req.params.id);
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow>;
    // story-vignettes-personnalisees-miro (REQ-13) : la puce barre et le menu vignette s'omettent
    // côté client quand ce drapeau est faux — un board ouvert par URL hors de ses récents.
    // E04/S2 (ACCESS_REFUSED) : même sort pour l'entrée Historique — CanvasBoard omet la ligne du menu
    // ⋮ quand canViewHistory est faux ; la garde DURE des routes versions vit côté serveur, ici le
    // drapeau n'est qu'un confort UI par-dessus (« propriétaire » = boards.user_id).
    // E01 story 2 (E01-REQ-03) — le rang du board pour CETTE session est dérivé de boards.user_id seul
    // (deriveBoardRole, AD-2) et exposé pour habiller l'UI (« Créateur » / « Éditeur », décoratif :
    // la preuve dure des droits reste les gardes serveur — renommage 403 nommé inclus).
    res.json({
      board: boardDto(row),
      role: deriveBoardRole(row, user),
      canCustomizeThumbnail: canCustomizeThumbnail(row, user.id),
      canViewHistory: row.user_id === user.id,
    });
  });

  // ---------- Story « lignes des récents » (REQ-31/REQ-32/REQ-33) — favori personnel et suppression définitive ----------

  /** Board existant ET appartenant au membre courant, ou réponse déjà envoyée. Les listes ne montrent
   * que les boards du membre : pour ces actions PERSONNELLES, un board absent OU d'autrui donne le
   * MÊME « introuvable » 404 — révéler « Réservé au créateur » (403) confirmerait l'existence d'un
   * board que GET /api/boards ne montre jamais. L'appartenance reste appréciée par LA porte unique
   * role-gate (boardCreatorGate, AD-1) — aucun second mécanisme de garde n'est inventé ici. */
  function findOwnedBoardOr404(user: SessionUser, id: string, res: Response): { id: string; user_id: number } | null {
    const existing = db.prepare('SELECT id, user_id FROM boards WHERE id = ?').get(id) as
      | { id: string; user_id: number }
      | undefined;
    if (!existing || boardCreatorGate(user, existing) !== null) {
      res.status(404).json({ error: 'Board introuvable.' });
      return null;
    }
    return existing;
  }

  /** REQ-33 — ajouter le board aux favoris du membre courant (idempotent : PK naturelle). */
  app.post('/api/boards/:id/favorite', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    if (!findOwnedBoardOr404(user, req.params.id, res)) return;
    db.prepare('INSERT OR IGNORE INTO board_favorites (user_id, board_id) VALUES (?, ?)').run(user.id, req.params.id);
    res.status(204).end();
  });

  /** REQ-33 — retirer le favori (idem idempotent : aucune ligne à supprimer n'est une erreur). */
  app.delete('/api/boards/:id/favorite', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    if (!findOwnedBoardOr404(user, req.params.id, res)) return;
    db.prepare('DELETE FROM board_favorites WHERE user_id = ? AND board_id = ?').run(user.id, req.params.id);
    res.status(204).end();
  });

  /** REQ-32 — suppression DÉFINITIVE d'un board (pas de corbeille : décision demandeur).
   * `elements.board_id` n'a PAS de CASCADE FK (décision S1 antérieure) → les éléments sont purgés
   * explicitement dans UNE transaction avec la ligne boards ; comments/versions/board_favorites
   * cascendent déjà par leurs propres FOREIGN KEY … ON DELETE CASCADE. Toute ouverture ultérieure
   * de l'URL du board tombe sur le 404 « Board introuvable. » existant (REQ-32 bis). */
  app.delete('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    if (!findOwnedBoardOr404(user, req.params.id, res)) return;
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM elements WHERE board_id = ?').run(req.params.id);
      db.prepare('DELETE FROM boards WHERE id = ?').run(req.params.id);
      db.exec('COMMIT');
    } catch (err) {
      // Interruption en plein chantier : tout est annulé, le board survit intact — jamais de
      // demi-suppression. L'erreur remonte au gestionnaire global → 500 nommé « Erreur serveur. ».
      try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
      throw err;
    }
    res.status(204).end();
  });

  // ---------- Éléments et verrous (E02 : matrice TXT/SHP/IMG/LCK/INV-2/ELN/BRD-3) ----------

  // Stockage local des images posées (F9a / décision Q2-A) : téléchargement au posage,
  // service en même origin sous /assets — le board survit aux URLs éphémères du fournisseur.
  const assetDir: string =
    options.assetDir ??
    (options.dbPath && options.dbPath !== ':memory:'
      ? path.join(path.dirname(options.dbPath), 'images')
      : fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-assets-')));
  const imageStore: ImageStore | null =
    options.imageStore !== undefined
      ? options.imageStore
      : createImageStore(assetDir);
  app.use('/assets', express.static(assetDir));

  // Story Émojis OpenMoji (REQ-14) — visuels SVG couleur du jeu embarqué, servis same-origin sous
  // /openmoji/ : la grille et la recherche n'émettent AUCUNE requête externe. Le dossier est produit
  // une fois par scripts/fetch-openmoji.mjs (release épinglée + contrôle SHA-256) ; index.json y vit
  // pour consultation/débogage — le bundle web embarque sa propre copie de l'index.
  app.use('/openmoji', express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'openmoji'), { dotfiles: 'ignore' }));

  // Story « Le lettrage » (REQ-12/REQ-13) — catalogue de polices embarqué : woff2 subset latin + la feuille
  // générée font-faces.css, servis same-origin sous /fonts — MÊME recette qu'/openmoji, zéro appel réseau à
  // l'usage. Le dossier est produit une fois par scripts/fetch-fonts.mjs (binaires COMMITÉES) ; index.json y vit
  // pour consultation/débogage ; c'est CE fichier que lit l'allowlist serveur (server/font-catalog.ts) — même recette que les émojis.
  app.use('/fonts', express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts'), { dotfiles: 'ignore' }));

  // story-vignettes-personnalisees-miro — vignettes personnalisées (zone + upload brut).
  // Ordre sans risque malgré le parser JSON global plus haut : express.json() saute les types non-JSON
  // sans consommer le flux, et la zone voyage en JSON < 100 ko ; l'upload passe par un express.raw
  // attaché à SA route (voir thumbnails-routes.ts).
  registerThumbnailRoutes(app, { db, requireAuth, assetDir });

  // ---------- Temps réel (E03/S1 — AD-1/AD-2) : hub attaché au même http.Server au démarrage ----------

  const realtime = createRealtime({
    resolveSession: (cookieHeader) => {
      const token = parseCookieHeader(cookieHeader)[COOKIE_NAME];
      return token ? sessionForToken(token) : null;
    },
    // E04/S2 (REQ-02) — déconnexion du DERNIER membre d'un board modifié sans capture couvrante :
    // version « session-end » créée via le hook de leave() du hub existant (jamais un nouveau canal).
    // La garde de doublon vit dans captureVersionIfChanged ; un échec est loggé, jamais bloquant.
    onBoardEmpty: (boardId) => {
      try {
        captureVersionIfChanged(db, boardId, 'session-end');
      } catch (err) {
        console.error(`Capture version impossible pour le board ${boardId} :`, err);
      }
    },
  });

  registerElementRoutes(app, { db, requireAuth, imageStore, realtime });

  // ---------- Commentaires épinglés + notifications in-app (E03/S3 — AD-4/AD-5) ----------

  const notifier = createNotifier({ sender: options.externalMentionSender ?? null, log: options.notifierLog });
  registerCommentRoutes(app, { db, requireAuth, realtime, notifier });

  // ---------- Historique restaurable façon Miro (E04/S2 — REQ-03/REQ-04) ----------

  // Consultation et restauration réservées au PROPRIÉTAIRE du board (garde dure dans les routes).
  registerVersionsRoutes(app, { db, requireAuth });

  // ---------- Gouvernance des comptes (E01 story 1 — E01-REQ-04/-05/-06) ----------

  // Liste + changement de rang admin-seuls ; refus émis par la porte unique role-gate (AD-1).
  // epic-gestion-comptes-admin story S2 (AD-10) : le hub est passé pour la suppression unitaire —
  // disconnectUser(target) coupe les sockets du compte supprimé en 4401 et resynchronise les tableaux
  // tiers après COMMIT (POST-commit best-effort, jamais bloquant sur la mutation).
  registerAdminRoutes(app, { db, requireAuth, realtime });

  // ---------- Mises à jour admin (E02 story 1 — E02-REQ-01..06) ----------

  // État des versions git + lancement de scripts/update.sh ; refus par la porte unique role-gate.
  registerUpdateRoutes(app, { requireAuth, ...options.updateOverrides });

  // ---------- Redémarrage planifié averti (E02 story 2 — E02-REQ-07/-08/-09) ----------

  // POST /api/admin/update/restart derrière la porte unique role-gate ; l'avertissement part sur le
  // canal WS existant via la méthode additive `announce` du hub (AD-6/INV-4 — pas de nouveau bus).
  registerRestartRoutes(app, { requireAuth, announce: (message) => realtime.announce(message), ...options.restartOverrides });

  // Timer horaire des versions (tick capture + purge opportuniste > 90 jours) : UN setInterval unref,
  // désactivable par le harnais de test. Le processus unique n'a pas à le stopper ; le scheduler vit
  // dans le module versions, PAS index.ts.
  if (options.versionScheduler !== false) {
    startVersionScheduler({ db });
  }

  // B6 (REQ-16) : la recherche d'images « libres de droits » a été supprimée
  // définitivement (décision demandeur 2026-12-11) — plus de route /api/images/search.

  // ---------- SPA construite (servie par le même processus) ----------

  if (options.staticDir) {
    // E03/S1 : bundle unique sans hash (`app.js`) — sans revalidation explicite un onglet ouvert
    // avant un rebuild garde l'ANCIEN JS en mémoire et perd silencieusement les fonctions temps réel.
    // `no-cache` = revalider à chaque chargement (ETag → 304 quand le fichier n'a pas changé).
    app.use(express.static(options.staticDir, {
      setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache'),
    }));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && req.path !== '/api') {
        const indexPath = `${options.staticDir}/index.html`;
        // Fallback de routage côté client ; renvoie 404 JSON si la SPA n'est pas construite.
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexPath, (err) => {
          if (err) next();
        });
      }
      next();
    });
  }

  app.use((req, res) => {
    if (req.path.startsWith('/api')) {
      res.status(404).json({ error: 'Route API inconnue.' });
      return;
    }
    res.status(404).send('Introuvable.');
  });

  // Erreurs (parsing JSON, etc.) → réponse JSON propre.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const isParseError = Boolean(
      err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed',
    );
    // Corps JSON invalide = erreur du client → 400 ; le reste est une erreur serveur.
    res.status(isParseError ? 400 : 500).json({ error: isParseError ? 'Corps JSON invalide.' : 'Erreur serveur.' });
  });

  return Object.assign(app, { realtime }) as CreatedApp;
}