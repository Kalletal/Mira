import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { SessionUser } from './app';
import type { RealtimeHub } from './realtime';
import { DELETED_ACCOUNT_LABEL, findByPseudo } from './db';
import type { Notifier } from './notifier';

/**
 * E03/S3 — épingles Commentaire libres au board (AD-4) et notifications in-app à la mention (AD-5).
 *
 * Le fil est PLAT d'un niveau : une réponse vise une racine du même board et hérite de sa position
 * monde (REQ-14a/b). Les mentions sont résolues serveur contre les pseudos existants sans tenir
 * compte de la casse ; un pseudo inconnu n'est pas stocké et revient dans `ignoredMentions` (REQ-16).
 * Chaque mention crée une ligne notification pour son membre — jamais pour l'auteur lui-même
 * (comportement Miro retenu par le demandeur 2026-12-10 : on ne se notifie pas ses propres gestes),
 * plus un dispatch externe best-effort par le seam notifier (REQ-17a, REQ-19).
 *
 * Resync live (REQ-18) : après succès seulement, `comment.created` diffuse le fil COMPLET
 * (racine + réponses — « racine et fils »), `comment.deleted` l'id retiré ; expéditeur exclu.
 */

export interface CommentsContext {
  db: DatabaseSync;
  requireAuth(req: Request, res: Response): SessionUser | null;
  /** Resync live après commit réussi (AD-3) — absent en test pur : mutations inchangées. */
  realtime?: Pick<RealtimeHub, 'broadcastComment'>;
  /** Seam externe AD-5 — best-effort ; son absence désactive l'envoi sans échec (REQ-19a). */
  notifier?: Notifier;
}

/** REQ-13 : corps borné comme la famille MAX_TEXT_LENGTH E02. */
const MAX_COMMENT_LENGTH = 2000;

/** Extrait des notifications — le corps complet n'a pas lieu de voyager vers la cloche. */
const EXCERPT_LENGTH = 140;

/** Tokens « @pseudo » d'un corps — tout jusqu'à l'espace ou la ponctuation suivante (revue quick
 *  S3 finding 2 : « bien joué @marc, » doit résoudre marc ; la virgule finale n'est pas un nom). */
/** La dernière classe porte les LETTRES/CHIFFRES unicode (accents des pseudos FR) — la ponctuation
 *  finale reste hors du nom ; flags giu obligatoires pour \p{...}. */
const MENTION_RE = /@[^\s@][^\s]*[\p{L}\p{N}_-]/giu;

type Row<T> = Record<string, unknown> & T;

interface CommentRow {
  id: string;
  board_id: string;
  parent_id: string | null;
  author_pseudo: string;
  x: number;
  y: number;
  body: string;
  created_at: string;
}

/** DTO fil client : la racine porte l'épingle ; les réponses exposent la position HÉRITÉE de leur
 *  racine (REQ-14a piné par test) sans jamais porter une position propre côté rendu. */
interface ReplyDto { id: string; body: string; authorPseudo: string; createdAt: string; x: number; y: number }
export interface ThreadDto {
  id: string;
  x: number;
  y: number;
  body: string;
  authorPseudo: string;
  createdAt: string;
  replies: ReplyDto[];
}

/** epic-gestion-comptes-admin story S2 (AD-8) — LEFT JOIN : un commentaire anonymisé (author_id NULL,
 *  mode conservation d'une suppression unitaire) ne doit JAMAIS disparaître du fil ; le rendu porte
 *  DELETED_ACCOUNT_LABEL. Le DTO ThreadDto (authorPseudo: string) conserve sa forme exacte. */
const SELECT_COMMENT = `
  SELECT c.id, c.board_id, c.parent_id,
         COALESCE(u.pseudo, '${DELETED_ACCOUNT_LABEL}') AS author_pseudo,
         c.x, c.y, c.body, c.created_at
  FROM comments c LEFT JOIN users u ON u.id = c.author_id`;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function threadOf(root: Row<CommentRow>, replies: readonly Row<CommentRow>[]): ThreadDto {
  return {
    id: root.id,
    x: root.x,
    y: root.y,
    body: root.body,
    authorPseudo: root.author_pseudo,
    createdAt: root.created_at,
    replies: replies.map((reply) => ({
      id: reply.id,
      body: reply.body,
      authorPseudo: reply.author_pseudo,
      createdAt: reply.created_at,
      x: reply.x, // position héritée de la racine — REQ-14a vérifiable depuis l'API.
      y: reply.y,
    })),
  };
}

/** epic-gestion-comptes-admin story S2 (AD-8 / « Story seam contracts ») — HELPERS MODULE EXTRAITS :
 *  governance-routes (suppression unitaire d'un compte) doit produire LE DTO exact d'un fil anonymisé
 *  ou supprimé pour sa resync live post-commit (`broadcastComment`), hors de toute route. Même SQL que
 *  le loadThread privé — aucune seconde vérité sur le format du fil. */
export function loadCommentThread(db: DatabaseSync, rootId: string): ThreadDto | undefined {
  const root = db.prepare(`${SELECT_COMMENT} WHERE c.id = ?`).get(rootId) as Row<CommentRow> | undefined;
  if (!root || root.parent_id !== null) return undefined; // une réponse n'est pas un fil.
  const replies = db
    .prepare(`${SELECT_COMMENT} WHERE c.parent_id = ? ORDER BY c.created_at, c.rowid`)
    .all(rootId) as Row<CommentRow>[];
  return threadOf(root, replies);
}

export function registerCommentRoutes(app: Express, ctx: CommentsContext): void {
  /** Racine + réponses d'un fil complet, prêtes pour le DTO — null si la racine a disparu. */
  function loadThread(rootId: string): ThreadDto | undefined {
    return loadCommentThread(ctx.db, rootId);
  }

  // ---------- Épingles du board ----------

  /** REQ-13a/REQ-18 : lecture des fils — la resync live les complète en direct après l'ouverture. */
  app.get('/api/boards/:boardId/comments', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const board = ctx.db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
    if (!board) {
      // BRD-3 (même sort que les éléments) : pas de liste orpheline — 404 propre.
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    const roots = ctx.db
      .prepare(`${SELECT_COMMENT} WHERE c.board_id = ? AND c.parent_id IS NULL ORDER BY c.created_at, c.rowid`)
      .all(req.params.boardId) as Row<CommentRow>[];
    const threads = roots.map((root) => {
      const replies = ctx.db
        .prepare(`${SELECT_COMMENT} WHERE c.parent_id = ? ORDER BY c.created_at, c.rowid`)
        .all(root.id) as Row<CommentRow>[];
      return threadOf(root, replies);
    });
    res.json({ threads });
  });

  /** REQ-13a/REQ-14a/REQ-15 : pose d'une racine (position monde) ou d'une réponse (parentId). */
  app.post('/api/boards/:boardId/comments', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;

    // Le board AVANT la charge utile (revue quick S3 finding 3 — même ordre que le GET et les
    // éléments) : un board mort doit répondre « Board introuvable. » pas un refus de format trompeur.
    const board = ctx.db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
    if (!board) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }

    const body = typeof req.body?.body === 'string' ? req.body.body : null;
    if (body === null || !body.trim()) {
      // REQ-13b famille « payloads textes » : refus nommé, aucune ligne stockée.
      res.status(400).json({ error: 'Le commentaire est requis.' });
      return;
    }
    if (body.length > MAX_COMMENT_LENGTH) {
      res.status(400).json({ error: `Le commentaire doit contenir au plus ${MAX_COMMENT_LENGTH} caractères.` });
      return;
    }

    const parentId = typeof req.body?.parentId === 'string' ? req.body.parentId : null;
    let x: number;
    let y: number;
    if (parentId !== null) {
      // REQ-14b : fil plat d'un niveau — le parent doit être une RACINE du même board ; la position
      // monde héritée de la racine est celle qu'on stocke sur la réponse.
      const parent = ctx.db
        .prepare('SELECT id, x, y FROM comments WHERE id = ? AND board_id = ? AND parent_id IS NULL')
        .get(parentId, req.params.boardId) as { id: string; x: number; y: number } | undefined;
      if (!parent) {
        res.status(400).json({ error: 'Une réponse ne peut viser qu\u2019une racine du même board.' });
        return;
      }
      ({ x, y } = parent);
    } else {
      const rawX = req.body?.x;
      const rawY = req.body?.y;
      if (!isFiniteNumber(rawX) || !isFiniteNumber(rawY)) {
        res.status(400).json({ error: 'La position de l\u2019épingle est requise (x, y en coordonnées monde).' });
        return;
      }
      x = rawX;
      y = rawY;
    }

    // La racine cible d'une réponse a déjà été vérifiée board-scoped plus haut ; il reste à poser.
    const id = crypto.randomUUID();
    ctx.db
      .prepare('INSERT INTO comments (id, board_id, parent_id, author_id, x, y, body) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.params.boardId, parentId, user.id, x, y, body);

    // REQ-15/REQ-16 : résolution ignore-casse contre les pseudos existants ; dédoublonnée par
    // utilisateur (unicité mentions en base gardée par INSERT OR IGNORE), inconnus listés tels quels.
    const ignoredMentions: string[] = [];
    const seenIgnored = new Set<string>();
    const mentionedIds = new Set<number>();
    for (const token of body.match(MENTION_RE) ?? []) {
      const pseudo = token.slice(1); // le '@' n'est pas une partie du nom.
      if (!pseudo) continue;
      const member = findByPseudo(ctx.db, pseudo); // NOCASE — « @MARc » vaut pour « marc ».
      if (!member) {
        // Dédoublonnage INSENSIBLE À LA CASSE (revue quick S3 finding 2 : « @Inconnu » et
        // « @inconnu » sont le même pseudo inconnu — une seule entrée, la première telle qu'écrite).
        if (!seenIgnored.has(pseudo.toLowerCase())) {
          seenIgnored.add(pseudo.toLowerCase());
          ignoredMentions.push(token);
        }
        continue;
      }
      mentionedIds.add(member.id);
      ctx.db.prepare('INSERT OR IGNORE INTO mentions (comment_id, user_id) VALUES (?, ?)').run(id, member.id);
    }

    // REQ-17a : une ligne notification par mentionné — jamais l'auteur lui-même (Miro).
    const insertNotification = ctx.db.prepare(
      'INSERT INTO notifications (id, user_id, actor_id, kind, comment_id) VALUES (?, ?, ?, ?, ?)',
    );
    for (const mentionedId of mentionedIds) {
      if (mentionedId === user.id) continue;
      insertNotification.run(crypto.randomUUID(), mentionedId, user.id, 'mention', id);
      // REQ-19 : dispatch externe best-effort — le seam journalise un échec nommé sans jamais bloquer.
      ctx.notifier?.dispatchMention({
        boardId: req.params.boardId,
        commentId: id,
        toPseudo: (ctx.db.prepare('SELECT pseudo FROM users WHERE id = ?').get(mentionedId) as { pseudo: string } | undefined)?.pseudo ?? '',
        authorPseudo: user.pseudo,
        bodyExcerpt: body.slice(0, EXCERPT_LENGTH),
      });
    }

    // Le fil complet est diffusé aux autres participants (REQ-18a « racine et fils ») — le DTO de la
    // réponse de création porte aussi les mentions ignorées pour l'auteur (REQ-16).
    const thread = loadThread(parentId ?? id)!;
    res.status(201).json({ thread, ignoredMentions });

    ctx.realtime?.broadcastComment(req.params.boardId, { action: 'created', thread }, user.id);
  });

  /** REQ-18b : suppression — auteur ou PROPRIÉTAIRE du board (comportement Miro retenu par le
   *  demandeur) ; un tiers ordinaire est refusé avec un nom. La cascade SQL emporte réponses,
   *  mentions et notifications liées. */
  app.delete('/api/comments/:commentId', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;

    const comment = ctx.db
      .prepare('SELECT c.id, c.board_id, c.author_id, b.user_id AS owner_id FROM comments c JOIN boards b ON b.id = c.board_id WHERE c.id = ?')
      .get(req.params.commentId) as { id: string; board_id: string; author_id: number; owner_id: number } | undefined;
    if (!comment) {
      res.status(404).json({ error: 'Commentaire introuvable.' });
      return;
    }
    if (comment.author_id !== user.id && comment.owner_id !== user.id) {
      // Refus nommé « comme Miro » : un membre ordinaire ne supprime pas le commentaire d'un autre.
      res.status(403).json({ error: 'Seul l\u2019auteur peut supprimer ce commentaire.' });
      return;
    }

    ctx.db.prepare('DELETE FROM comments WHERE id = ?').run(comment.id);
    res.json({ ok: true });

    // La racine supprimée emporte son fil : un seul id suffit — le receveur retire la racine et,
    // avec elle, ses réponses (le client sait si l'id est une racine ou une réponse).
    ctx.realtime?.broadcastComment(comment.board_id, { action: 'deleted', id: comment.id }, user.id);
  });

  // ---------- Notifications in-app (cloche) ----------

  /** REQ-17b : compteur et liste des non-lus de la session courante. */
  app.get('/api/notifications', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const unreadOnly = req.query.unread === '1';
    const rows = ctx.db
      .prepare(
        `SELECT n.id, n.kind, n.created_at, a.pseudo AS actor_pseudo,
                substr(c.body, 1, ${EXCERPT_LENGTH}) AS body_excerpt
         FROM notifications n
         JOIN users a ON a.id = n.actor_id
         LEFT JOIN comments c ON c.id = n.comment_id
         WHERE n.user_id = ? ${unreadOnly ? 'AND n.read_at IS NULL' : ''}
         ORDER BY n.created_at DESC, n.rowid DESC`,
      )
      .all(user.id) as Row<{ id: string; kind: string; created_at: string; actor_pseudo: string | null; body_excerpt: string | null }>[];
    res.json({
      notifications: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        createdAt: row.created_at,
        // Un commentaire supprimé garde sa notification : l'acteur est porté par la ligne elle-même.
        actorPseudo: row.actor_pseudo ?? '—',
        bodyExcerpt: row.body_excerpt,
      })),
    });
  });

  /** REQ-17b : marquage — « Tout marquer comme lu » de la cloche. */
  app.post('/api/notifications/read', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const result = ctx.db
      .prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL")
      .run(user.id);
    res.json({ updated: Number(result.changes ?? 0) });
  });
}