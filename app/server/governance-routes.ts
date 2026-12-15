import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
// Type-only : aucun cycle runtime avec app.ts (même sort que versions-routes).
import type { SessionUser } from './app';
import type { RealtimeHub } from './realtime';
import { DELETED_ACCOUNT_LABEL } from './db';
import { createRoleGuard } from './role-gate';
// epic-gestion-comptes-admin story S2 (« Story seam contracts ») — les deux helpers module exportés pour
// produire le DTO exact d'un élément / fil tiers lors de la resync live post-commit.
import { loadElementDto } from './elements-routes';
import { loadCommentThread } from './comments-routes';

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
  /** epic-gestion-comptes-admin story S2 (AD-10) — coupe ciblée post-commit du compte supprimé et
   *  resync live des tableaux tiers. OPTIONNEL : absent hors WS, la suppression reste transactionnelle. */
  realtime?: Pick<RealtimeHub, 'disconnectUser' | 'broadcastResource' | 'broadcastComment'>;
}

/** Messages nommés gelés par la matrice I/O du plan. */
const USER_NOT_FOUND_MESSAGE = 'Utilisateur introuvable.';
const INVALID_RANK_FIELD_MESSAGE = 'Le nouveau rang du compte est requis (booléen).';
// Décision 2 (demandeur, 2026-12-12) — la promotion n'est JAMAIS bloquée ; seule une rétrogradation
// qui laisserait l'installation sans administrateur est refusée par ce message nommé.
const LAST_ADMIN_MESSAGE = 'Au moins un administrateur est requis.';

/** epic-gestion-comptes-admin story S2 (REQ-17) — matrice des refus nommés gelés du DELETE :
 *  query invalide et auto-suppression (les 401/403/404/dernier-admin réutilisent les constantes
 *  existantes et la porte unique role-gate). */
const PURGE_PARAM_INVALID_MESSAGE = 'Paramètre « purgeCollaborative » invalide : vrai ou faux attendu.';
const SELF_DELETE_MESSAGE = 'Impossible de supprimer votre propre compte.';

/** Filtre SQL d'un post-it tiers dont payload.author pointe sur le pseudo ciblé — insensible à la casse,
 *  gardé json_valid (payload corrompu : jamais pointeur net, comme partout dans elements-routes). */
const STICKY_AUTHOR_EXPR = `type = 'sticky' AND json_valid(payload) AND json_extract(payload, '$.author') IS NOT NULL`;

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

  /** epic-gestion-comptes-admin story S2 (REQ-07..REQ-15, REQ-17) — SUPPRESSION UNITAIRE DÉFINITIVE d'un
   *  compte. Séquence normative (arch « Story seam contracts » / AD-7) :
   *   1. roleGate('admin') AVANT toute lecture métier (INV-1) ;
   *   2. validation de ?purgeCollaborative AVANT la transaction — absent → false, autre valeur → 400 nommé ;
   *   3. UNE transaction BEGIN IMMEDIATE contient TOUTES les écritures (INV-6) : gardes nommées ordonnées
   *      404 / dernier-admin 409 (AVANT l'auto-suppression — INV-5, deux refus testables), puis purge des
   *      sessions/favoris/mentions/notifications, tableaux possédés (éléments d'abord), levée des verrous,
   *      traitement collaboratif en DEUX modes (conservation / purge), horodatage des boards touchés et
   *      DELETE du compte ;
   *   4. toute exception → ROLLBACK intégral + remontée au gestionnaire global (500 nommé « Erreur serveur. ») ;
   *   5. POST-commit best-effort : disconnectUser(target) ferme les sockets en 4401, puis resync live des
   *      tableaux tiers — un échec de diffusion ne refacture JAMAIS une suppression déjà commitée.
   *  Les fichiers images sur disque (assetDir) ne sont JAMAIS supprimés (conservation voulue, non-goal epic).
   *  Réponse : 204 No Content, corps vide — même sort que DELETE /api/boards/:id et /api/elements/:id. */
  app.delete('/api/admin/users/:target', (req: Request, res: Response) => {
    const user = requireAdmin(req, res);
    if (!user) return;

    // Étape 2 — la query est validée HORS transaction : aucune ouverture inutile sur requête invalide.
    const rawPurge = req.query.purgeCollaborative;
    let purgeCollaborative: boolean;
    if (rawPurge === undefined || rawPurge === 'false') purgeCollaborative = false;
    else if (rawPurge === 'true') purgeCollaborative = true;
    else {
      res.status(400).json({ error: PURGE_PARAM_INVALID_MESSAGE });
      return;
    }

    // Collections de la resync live post-commit — remplies DANS la transaction, consommées APRÈS COMMIT.
    const updatedByBoard = new Map<string, Set<string>>();  // tableaux tiers → ids d'éléments « updated »
    const deletedByBoard = new Map<string, Set<string>>();  // tableaux tiers → ids purgés (« deleted »)
    const commentDeletedList: Array<{ boardId: string; id: string }> = [];
    const threadsToRefresh = new Map<string, Set<string>>(); // tableaux tiers → racines à rediffuser
    const touchedBoardIds = new Set<string>();
    let deletedTarget: AccountRow | null = null;

    /** Refus nommé sous verrou d'écriture : ROLLBACK intégral AVANT la réponse (INV-6 — zéro état partiel). */
    function denyInTransaction(status: number, message: string): void {
      try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
      res.status(status).json({ error: message });
    }

    const trackUpdatedElement = (boardId: string, id: string): void => {
      let bucket = updatedByBoard.get(boardId);
      if (!bucket) { bucket = new Set(); updatedByBoard.set(boardId, bucket); }
      bucket.add(id);
      touchedBoardIds.add(boardId);
    };

    db.exec('BEGIN IMMEDIATE');
    try {
      // ----- Étape 1 — gardes SOUS verrou d'écriture (INV-5) : ordre normatif figé. -----
      const targetRaw = String(req.params.target).trim();
      const row = (/^\d+$/.test(targetRaw)
        ? db.prepare('SELECT id, pseudo, is_admin FROM users WHERE id = ?').get(Number(targetRaw))
        : db.prepare('SELECT id, pseudo, is_admin FROM users WHERE pseudo = ? COLLATE NOCASE').get(targetRaw)) as
        unknown as AccountRow | undefined;
      if (!row) {
        denyInTransaction(404, USER_NOT_FOUND_MESSAGE);
        return; // ROLLBACK déjà émis par deny — aucune écriture n'a eu lieu.
      }

      // Dernier admin vérifié AVANT l'auto-suppression : un administrateur unique appelant la route est
      // nécessairement target.id === user.id ; cet ordre rend les DEUX refus 409 atteignables et testables (INV-5).
      if (Number(row.is_admin) === 1) {
        const adminCount = db.prepare('SELECT COUNT(*) AS n FROM users WHERE is_admin = 1').get() as { n: number };
        if (adminCount.n <= 1) {
          denyInTransaction(409, LAST_ADMIN_MESSAGE);
          return;
        }
      }
      if (Number(row.id) === user.id) {
        denyInTransaction(409, SELF_DELETE_MESSAGE);
        return; // avec ≥ 2 administrateurs : branche atteignable et nommée distincte.
      }

      const targetId = Number(row.id);
      const targetPseudo = String(row.pseudo);
      deletedTarget = row;

      // ----- Étape 2 — sessions, favoris, mentions et notifications émises/reçues (REQ-10). -----
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
      db.prepare('DELETE FROM board_favorites WHERE user_id = ?').run(targetId);
      db.prepare('DELETE FROM mentions WHERE user_id = ?').run(targetId);
      // Émises (actor_id) ET reçues (user_id) : zéro violation FK et zéro entrée fantôme chez autrui.
      db.prepare('DELETE FROM notifications WHERE user_id = ? OR actor_id = ?').run(targetId, targetId);

      // ----- Étape 3 — tableaux possédés (REQ-10), même recette que DELETE /api/boards/:id : -----
      // elements.board_id n'a PAS de CASCADE → purge explicite ; boards emporte par cascades SQL les
      // favoris, commentaires (→ mentions / notifications.comment_id SET NULL) et versions de ces tableaux.
      db.prepare('DELETE FROM elements WHERE board_id IN (SELECT id FROM boards WHERE user_id = ?)').run(targetId);
      db.prepare('DELETE FROM boards WHERE user_id = ?').run(targetId);

      // ----- Étape 4 — levée des verrous posés sur TOUS les tableaux tiers (REQ-11, DEUX modes) : -----
      const lockedRows = db
        .prepare('SELECT id, board_id FROM elements WHERE locked_by = ?')
        .all(targetId) as { id: string; board_id: string }[];
      for (const locked of lockedRows) trackUpdatedElement(locked.board_id, locked.id);
      if (lockedRows.length > 0) {
        db.prepare("UPDATE elements SET lock_level = 'none', locked_by = NULL WHERE locked_by = ?").run(targetId);
      }

      // ----- Étape 5 — contenu collaboratif sur tableaux tiers, DEUX modes. -----
      if (!purgeCollaborative) {
        /** CONSERVATION (REQ-12) : les contributions du compte survivent sous « Compte supprimé ». */
        const impacted = db
          .prepare(
            `SELECT id, board_id FROM elements
              WHERE created_by = ? OR updated_by = ?
                 OR (${STICKY_AUTHOR_EXPR} AND json_extract(payload, '$.author') = ? COLLATE NOCASE)`,
          )
          .all(targetId, targetId, targetPseudo) as { id: string; board_id: string }[];
        for (const element of impacted) trackUpdatedElement(element.board_id, element.id);

        // Drapeaux « auteur supprimé » : la colonne FK retombe à NULL et LE DRAPEAU porte le rendu.
        db.prepare('UPDATE elements SET created_by = NULL, created_by_deleted = 1 WHERE created_by = ?').run(targetId);
        db.prepare('UPDATE elements SET updated_by = NULL, updated_by_deleted = 1 WHERE updated_by = ?').run(targetId);

        // Réécriture payload.author → DELETED_ACCOUNT_LABEL sur les post-it tiers correspondants,
        // SANS modifier updated_by (AD-9). Garde author côté routes : ce libellé redevient éditable.
        db.prepare(
          `UPDATE elements SET payload = json_set(payload, '$.author', ?)
            WHERE ${STICKY_AUTHOR_EXPR} AND json_extract(payload, '$.author') = ? COLLATE NOCASE`,
        ).run(DELETED_ACCOUNT_LABEL, targetPseudo);

        // Fils tiers impactés (racine OR réponse) : COALESCE remonte la racine à rediffuser, puis
        // anonymisation — le fil complet (avec réponses d'autrui) reste rendu sous « Compte supprimé ».
        const ownComments = db
          .prepare('SELECT id, board_id, parent_id FROM comments WHERE author_id = ?')
          .all(targetId) as { id: string; board_id: string; parent_id: string | null }[];
        for (const comment of ownComments) {
          const rootId = comment.parent_id ?? comment.id;
          let bucket = threadsToRefresh.get(comment.board_id);
          if (!bucket) { bucket = new Set(); threadsToRefresh.set(comment.board_id, bucket); }
          bucket.add(rootId);
        }
        db.prepare('UPDATE comments SET author_id = NULL WHERE author_id = ?').run(targetId);
      } else {
        /** PURGE (REQ-13/REQ-14) : les contributions du compte sont supprimées ; AUCUNE perte ni
         *  duplication du contenu d'autrui — vérifié en intégration (user-deletion.test.ts). */
        // a) Cadres du compte → détacher les éléments d'autrui qui y pointent (clé frameId retirée,
        // updated_by INTACT — un simple rattachement perdu ne réattribue pas la dernière édition).
        const targetFrames = db
          .prepare("SELECT id FROM elements WHERE type = 'frame' AND created_by = ?")
          .all(targetId) as { id: string }[];
        if (targetFrames.length > 0) {
          const placeholders = targetFrames.map(() => '?').join(', ');
          const members = db
            .prepare(
              `SELECT id, board_id FROM elements
                WHERE (created_by IS NULL OR created_by != ?)
                  AND json_valid(payload)
                  AND json_extract(payload, '$.frameId') IN (${placeholders})`,
            )
            .all(targetId, ...targetFrames.map((frame) => frame.id)) as { id: string; board_id: string }[];
          for (const member of members) trackUpdatedElement(member.board_id, member.id);
          const stripFrame = db.prepare("UPDATE elements SET payload = json_remove(payload, '$.frameId') WHERE id = ?");
          for (const member of members) stripFrame.run(member.id);
        }

        // b) Éléments créés par le compte (même verrouillés par autrui — déjà déverrouillés à l'étape 4).
        const doomedElements = db.prepare('SELECT id, board_id FROM elements WHERE created_by = ?').all(targetId) as { id: string; board_id: string }[];
        for (const element of doomedElements) {
          let bucket = deletedByBoard.get(element.board_id);
          if (!bucket) { bucket = new Set(); deletedByBoard.set(element.board_id, bucket); }
          bucket.add(element.id);
          touchedBoardIds.add(element.board_id);
        }
        db.prepare('DELETE FROM elements WHERE created_by = ?').run(targetId);

        // c) Dernière édition et payload.author sur éléments d'autrui : réattribution sous « Compte supprimé »
        // pour les ÉDITIONS (drapeau), retrait de l'auteur brut pour le post-it lui-même.
        const editedRows = db
          .prepare(
            `SELECT id, board_id FROM elements
              WHERE updated_by = ? OR (${STICKY_AUTHOR_EXPR} AND json_extract(payload, '$.author') = ? COLLATE NOCASE)`,
          )
          .all(targetId, targetPseudo) as { id: string; board_id: string }[];
        for (const element of editedRows) trackUpdatedElement(element.board_id, element.id);
        db.prepare('UPDATE elements SET updated_by = NULL, updated_by_deleted = 1 WHERE updated_by = ?').run(targetId);
        db.prepare(
          `UPDATE elements SET payload = json_patch(payload, '{"author": null}')
            WHERE ${STICKY_AUTHOR_EXPR} AND json_extract(payload, '$.author') = ? COLLATE NOCASE`,
        ).run(targetPseudo);

        // d) Commentaires sur tableaux tiers.
        // Réponses du compte : supprimées en premier (cascade mentions).
        const ownReplies = db
          .prepare('SELECT id, board_id FROM comments WHERE author_id = ? AND parent_id IS NOT NULL')
          .all(targetId) as { id: string; board_id: string }[];
        for (const reply of ownReplies) commentDeletedList.push({ boardId: reply.board_id, id: reply.id });
        db.prepare('DELETE FROM comments WHERE author_id = ? AND parent_id IS NOT NULL').run(targetId);

        // Racines AVEC au moins une réponse d'autrui : anonymisées « Compte supprimé » sans perdre les
        // réponses (le corps reste le contexte du fil) ; racines SOLO (plus aucune réponse) : supprimées.
        const FOREIGN_REPLY_EXISTS = `EXISTS (SELECT 1 FROM comments r WHERE r.parent_id = c.id AND (r.author_id IS NULL OR r.author_id != ?))`;
        const sharedRoots = db
          .prepare(`SELECT c.id, c.board_id FROM comments c WHERE c.author_id = ? AND c.parent_id IS NULL AND ${FOREIGN_REPLY_EXISTS}`)
          .all(targetId, targetId) as { id: string; board_id: string }[];
        for (const root of sharedRoots) {
          let bucket = threadsToRefresh.get(root.board_id);
          if (!bucket) { bucket = new Set(); threadsToRefresh.set(root.board_id, bucket); }
          bucket.add(root.id);
        }
        const anonymizeRoot = db.prepare('UPDATE comments SET author_id = NULL WHERE id = ?');
        for (const root of sharedRoots) anonymizeRoot.run(root.id);

        const soloRoots = db
          .prepare(`SELECT c.id, c.board_id FROM comments c WHERE c.author_id = ? AND c.parent_id IS NULL AND NOT ${FOREIGN_REPLY_EXISTS}`)
          .all(targetId, targetId) as { id: string; board_id: string }[];
        for (const root of soloRoots) commentDeletedList.push({ boardId: root.board_id, id: root.id });
        const deleteRoot = db.prepare('DELETE FROM comments WHERE id = ?'); // cascade SQL sur mentions.
        for (const root of soloRoots) deleteRoot.run(root.id);
      }

      // ----- Étape 6 — horodatage des tableaux tiers modifiés (union des étapes 4 et 5). -----
      if (touchedBoardIds.size > 0) {
        const touch = db.prepare("UPDATE boards SET updated_at = datetime('now') WHERE id = ?");
        for (const boardId of touchedBoardIds) touch.run(boardId);
      }

      // ----- Étape 7 — suppression du compte : plus aucune FK résiduelle ne peut le référencer. -----
      db.prepare('DELETE FROM users WHERE id = ?').run(targetId);

      db.exec('COMMIT');
    } catch (err) {
      // Interruption en plein chantier (REQ-10 ERROR_CASE) : ROLLBACK intégral, aucune écriture résiduelle ;
      // l'erreur remonte au gestionnaire global → 500 nommé « Erreur serveur. ».
      try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
      throw err;
    }

    // ----- POST-COMMIT best-effort (AD-10) : la suppression est définitive — un échec de coupure ou de
    // diffusion ne refacture JAMAIS un 204 ; il est loggé, les clients re-synchroniseront au prochain geste.
    if (deletedTarget && ctx.realtime) {
      try {
        const realtime = ctx.realtime;
        // 1. Coupure des sessions ET connexions temps réel du compte : leave() libère réservations,
        // curseurs et roster EN DIRECT chez les tiers, puis chaque socket ferme en 4401 nommé.
        realtime.disconnectUser(Number(deletedTarget.id));

        // 2. Resync live des tableaux tiers — motifs existants uniquement (aucun nouveau contrat WS).
        for (const [boardId, ids] of updatedByBoard) {
          const deletedIds = deletedByBoard.get(boardId);
          for (const id of ids) {
            if (deletedIds?.has(id)) continue; // exclus de l'ensemble des « updated » avant émission.
            const dto = loadElementDto(db, id); // LE DTO exact des routes éléments — pas de seconde vérité.
            if (dto) realtime.broadcastResource(boardId, { action: 'updated', element: dto }, null);
          }
        }
        for (const [boardId, ids] of deletedByBoard) {
          for (const id of ids) realtime.broadcastResource(boardId, { action: 'deleted', id }, null);
        }
        for (const comment of commentDeletedList) {
          realtime.broadcastComment(comment.boardId, { action: 'deleted', id: comment.id }, null);
        }
        for (const [boardId, rootIds] of threadsToRefresh) {
          for (const rootId of rootIds) {
            const thread = loadCommentThread(db, rootId); // fil anonymisé / survivant sous « Compte supprimé ».
            if (thread) realtime.broadcastComment(boardId, { action: 'created', thread }, null);
          }
        }
      } catch (err) {
        console.error('Resync post-commit de la suppression de compte impossible :', err);
      }
    }

    // 204 No Content, corps vide — cohérent avec DELETE /api/boards/:id et DELETE /api/elements/:id.
    res.status(204).end();
  });
}