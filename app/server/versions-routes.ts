import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { SessionUser } from './app';
import { listVersions, restoreVersion } from './versions';

/**
 * E04/S2 — routes du filet de sécurité (REQ-03/REQ-04) : consultation et restauration des versions.
 * Montées comme elements-routes / comments-routes ; la logique vit dans le module pur ./versions.
 *
 * GARDE PROPRIÉTAIRE (« propriétaire » = boards.user_id, décision demandeur 2026-12-12) sur les DEUX
 * routes : refus nommé 403 pour tout autre membre — y compris en frappant directement l'id d'une
 * version dont le board appartient à quelqu'un d'autre. Aucune donnée d'historique divulguée avant
 * le test de propriété ; la capture automatique (tick + fin-de-session) reste inchangée pour tous.
 */

export interface VersionsContext {
  db: DatabaseSync;
  requireAuth(req: Request, res: Response): SessionUser | null;
}

/** Refus nommé de la matrice d'accès ACCESS_REFUSED — texte gelé par le plan. */
const OWNER_ONLY_MESSAGE = 'Historique réservé au propriétaire du board.';

function isoOrNull(value: string | null | undefined): string | null {
  return value ? String(value).replace(' ', 'T') + 'Z' : null;
}

export function registerVersionsRoutes(app: Express, ctx: VersionsContext): void {
  const { db } = ctx;

  /** REQ-03 — liste des versions ≤ 90 jours d'un board (date et heure), tri décroissant. */
  app.get('/api/boards/:boardId/versions', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const board = db.prepare('SELECT id, user_id FROM boards WHERE id = ?').get(req.params.boardId) as
      | { id: string; user_id: number }
      | undefined;
    if (!board) {
      // Même sort nommé que les autres routes board (BRD-2).
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    if (board.user_id !== user.id) {
      res.status(403).json({ error: OWNER_ONLY_MESSAGE });
      return;
    }
    res.json({ versions: listVersions(db, board.id) });
  });

  /** REQ-04 / OKR-1 — restauration dans un NOUVEAU board daté ; réponse = boardDTO du board créé.
   *  Chemin littéral du plan : POST clé par l'ID DE VERSION sous /api/boards (et non /api/versions)
   *  — aucune collision avec les routes existantes (méthodes/chemins disjoints). */
  app.post('/api/boards/:versionId/restore', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    // Le board de la version est JOINT dès le lookup : la garde PROPRIÉTAIRE s'applique « via l'id de
    // version directement », avant toute copie.
    const version = db
      .prepare(
        `SELECT v.id, b.user_id AS owner_id FROM versions v JOIN boards b ON b.id = v.board_id WHERE v.id = ?`,
      )
      .get(req.params.versionId) as { id: string; owner_id: number } | undefined;
    if (!version) {
      res.status(404).json({ error: 'Version introuvable.' });
      return;
    }
    if (version.owner_id !== user.id) {
      res.status(403).json({ error: OWNER_ONLY_MESSAGE });
      return;
    }

    // Transaction unique côté module : soit le board complet, rien du tout (« aucune copie partielle »).
    const restored = restoreVersion(db, version.id);
    if (!restored) {
      // Gardes déjà vérifiées ensemble ; inatteignable hors course — repli nommé si elle advient.
      res.status(404).json({ error: 'Version introuvable.' });
      return;
    }
    res.status(201).json({
      board: {
        id: restored.id,
        name: restored.name,
        createdAt: isoOrNull(restored.created_at),
        updatedAt: null,
        lastOpenedAt: null,
        color: null,
        thumbnail: null,
      },
    });
  });
}