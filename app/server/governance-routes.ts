import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
// Type-only : aucun cycle runtime avec app.ts (même sort que versions-routes).
import type { SessionUser } from './app';
import { createRoleGuard } from './role-gate';

/**
 * E01 story « Un administrateur gouverne les comptes » — routes de gouvernance admin-seules sous
 * /api/admin/users…, montées comme versions-routes via registerAdminRoutes(app, { db, requireAuth }).
 * Toutes passent par LA garde unique du module role-gate (AD-1) : aucune route ne fabrique son
 * propre refus de rôle. Rang global seul touché ici — jamais créateur/éditeur (AD-2), et les
 * autorisations des routes boards existantes restent hors de cette story (story 2).
 */

export interface AdminContext {
  db: DatabaseSync;
  requireAuth(req: Request, res: Response): SessionUser | null;
}

/** Messages nommés gelés par la matrice I/O du plan. */
const USER_NOT_FOUND_MESSAGE = 'Utilisateur introuvable.';
const INVALID_RANK_FIELD_MESSAGE = 'Le nouveau rang du compte est requis (booléen).';
// Décision 2 (demandeur, 2026-12-12) — la promotion n'est JAMAIS bloquée ; seule une rétrogradation
// qui laisserait l'installation sans administrateur est refusée par ce message nommé.
const LAST_ADMIN_MESSAGE = 'Au moins un administrateur est requis.';

interface AccountRow {
  id: number;
  pseudo: string;
  is_admin: number;
}

/** DTO d'un compte gouverné : identifiant, pseudo et rang affiché (E01-REQ-04 « rang affiché par
 *  compte » — le libellé « Administrateur » / « — » est l'affaire du client). */
function accountDto(row: AccountRow) {
  return { id: Number(row.id), pseudo: row.pseudo, isAdmin: Boolean(row.is_admin) };
}

/** Échappe les joker LIKE d'une recherche utilisateur (% _ \) — le filtre reste littéral.
 *  La casse : LIKE SQLite est insensible à la casse ASCII par défaut, comme l'index NOCASE des pseudos. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function registerAdminRoutes(app: Express, ctx: AdminContext): void {
  const { db } = ctx;
  // LA porte unique AD-1 : session (401 « Non authentifié. », convention existante) puis rang admin
  // (403 nommé « Réservé aux administrateurs. »). Avant toute lecture/écriture en base.
  const requireAdmin = createRoleGuard({ requireAuth: ctx.requireAuth })('admin');

  /** E01-REQ-04 — liste des comptes avec leur rang ; filtre optionnel par pseudo (`q`), insensible
   *  à la casse, joker-échappé. Sans `q` : liste complète.
   *
   *  Contrat epic « Story seam contracts » (story Onglets/Annuaire A→Z) : le tri est
   *  `pseudo COLLATE NOCASE ASC, id ASC` — annuaire alphabétique insensible à la casse pour repérer
   *  les comptes fantômes, sans troncature. Le même rang ordonne avec ET sans filtre (`q`).
   *
   *  SOI-MÊME EXCLU de la réponse (décision demandeur 2026-12-12) : se rétrograder soi-même n'a pas
   *  de sens dans cette fenêtre — autant ne jamais afficher son propre compte. L'exclusion est
   *  SERVEUR (jamais un filtrage client décoratif) : le pseudo de l'admin connecté ne voyage donc
   *  plus du tout vers le navigateur, y compris via la recherche par pseudo — une telle recherche
   *  renvoie alors simplement une liste vide. La mutation PATCH reste inchangée (garde « au moins un
   *  administrateur » comprise) : seule l'affichage se restreint, pas les droits de l'API. */
  app.get('/api/admin/users', (req: Request, res: Response) => {
    const user = requireAdmin(req, res);
    if (!user) return;
    // L'id du compte appelant est résolu par le roleGate (session) — jamais accepté d'un param client.
    const selfId = db.prepare('SELECT id FROM users WHERE pseudo = ? COLLATE NOCASE').get(user.pseudo) as
      | { id: number }
      | undefined;
    if (!selfId) {
      res.json({ users: [] }); // session valide mais compte introuvable : rien à gouverner, jamais d'erreur muette côté liste.
      return;
    }
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    // node:sqlite renvoie des lignes faiblement typées — conversion centralisée comme dans app.ts.
    const rows = (query
      ? db
          .prepare(`SELECT id, pseudo, is_admin FROM users WHERE pseudo LIKE ? ESCAPE '\\' AND id != ? ORDER BY pseudo COLLATE NOCASE ASC, id ASC`)
          .all(`%${escapeLike(query)}%`, selfId.id)
      : db.prepare('SELECT id, pseudo, is_admin FROM users WHERE id != ? ORDER BY pseudo COLLATE NOCASE ASC, id ASC').all(selfId.id)) as unknown as AccountRow[];
    res.json({ users: rows.map(accountDto) });
  });

  /** E01-REQ-05 — changement de rang admin-seul. Cible par identifiant numérique OU par pseudo
   *  (insensible à la casse, comme partout dans l'app). Promouvoir n'est jamais bloqué ; rétrograder
   *  le dernier administrateur restant est refusé nommé (décision 2) — y compris soi-même. */
  app.patch('/api/admin/users/:target', (req: Request, res: Response) => {
    const user = requireAdmin(req, res); // E01-REQ-06 : garde d'abord — non-admin = aucun effet en base.
    if (!user) return;

    // Corps invalide → refus nommé 400, état inchangé (matrice « cible »).
    if (typeof req.body?.isAdmin !== 'boolean') {
      res.status(400).json({ error: INVALID_RANK_FIELD_MESSAGE });
      return;
    }
    const nextIsAdmin = req.body.isAdmin as boolean;

    // Résolution de la cible : numérique → id ; sinon pseudo NOCASE. Inconnue → 404 nommé, rien touché.
    const target = String(req.params.target).trim();
    const row = (/^\d+$/.test(target)
      ? db.prepare('SELECT id, pseudo, is_admin FROM users WHERE id = ?').get(Number(target))
      : db.prepare('SELECT id, pseudo, is_admin FROM users WHERE pseudo = ? COLLATE NOCASE').get(target)) as
      unknown as
      | AccountRow
      | undefined;
    if (!row) {
      res.status(404).json({ error: USER_NOT_FOUND_MESSAGE });
      return;
    }

    // Décision 2 — « au moins un administrateur » : toute rétrogradation qui viderait le rang est
    // refusée par message nommé ; la promotion ne passe jamais par cette garde.
    if (!nextIsAdmin && row.is_admin === 1) {
      const adminCount = db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_admin = 1').get() as { n: number };
      if (adminCount.n <= 1) {
        res.status(409).json({ error: LAST_ADMIN_MESSAGE });
        return; // rang inchangé en base.
      }
    }

    db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(nextIsAdmin ? 1 : 0, row.id);
    res.json({ user: { ...accountDto(row), isAdmin: nextIsAdmin } });
  });
}