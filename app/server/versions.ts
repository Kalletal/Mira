import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

/**
 * E04/S2 — « Le filet de sécurité : versions façon Miro restaurables » (REQ-01..REQ-05).
 * MODULE PUR, SANS HTTP NI HORLOGE PIÉGÉE : toute logique temporelle reçoit `nowMs` en paramètre
 * (epoch ms injecté) — les tests pilotent tick horaire, doublon et purge sans Date.now ni faux
 * timers. Le module ne connaît QUE la base ; le montage routes/HTTP vit dans versions-routes.ts /
 * app.ts.
 *
 * Marqueur « changements non couverts » : `boards.updated_at`, bumpé par touchBoard() sur CHAQUE
 * mutation (S8). Doublon = pas de mutation depuis la dernière capture (`updated_at IS NULL` ou
 * dernier captured_at >= updated_at) → AUCUNE nouvelle ligne d'historique.
 */

export type VersionTrigger = 'horaire' | 'session-end';

/** Rétention gelée par le PRD (UJ-C) : 90 jours ; au-delà, purge opportuniste sans job dédié. */
export const VERSION_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

/** Parité Miro et lettre du plan : UN seul timer ~1 h dans createApp (startVersionScheduler). */
export const HOURLY_INTERVAL_MS = 60 * 60 * 1000;

type Row<T> = Record<string, unknown> & T;

/** Epoch ms injecté → stamp SQLite UTC « YYYY-MM-DD HH:MM:SS » — MÊME FORMAT que datetime('now'),
 * donc comparable lexicographiquement avec updated_at/captured_at sans fonction SQL. Exportée :
 * les tests sèment des lignes d'âge contrôlé (REQ-03/REQ-05) avec exactement la même sérialisation. */
export function versionStamp(nowMs: number): string {
  return new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19);
}

/** Stamp SQLite → ISO public « …T…Z » — même sort qu'elementDto/boardDto côté serveur. */
function isoFromSqlite(stamp: string): string {
  return String(stamp).replace(' ', 'T') + 'Z';
}

export interface VersionSummary {
  id: string;
  /** ISO public — la liste UI affiche « <date> à <heure> » (REQ-03). */
  capturedAt: string;
  trigger: VersionTrigger;
}

/** Ligne d'élément capturée. `id` est porté (contre l'énumération terse du plan) car le
 *  remapping payload.frameId de la restauration est IMPOSSIBLE sans l'id ancien du cadre :
 *  c'est la donnée minimum pour « ids REMAPPÉS, payload.frameId réécrit » (REQ-04). Le `payload`
 *  reste la colonne sérialisée TELLE QUELLE — jamais revalidée ni normalisée ici. */
interface SnapshotElementRow {
  id: string;
  type: string;
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  payload: string;
  lock_level: string;
  locked_by: number | null;
}

interface VersionSnapshot {
  elements: SnapshotElementRow[];
}

/** Snapshot JSON complet du board (REQ-01) : état courant des éléments dans l'ordre d'empilement
 *  (rowid = ordre de pose), chaque ligne réduite à sa donnée capturée + verrous tels quels. */
export function snapshotBoard(db: DatabaseSync, boardId: string): string {
  const rows = db
    .prepare(
      `SELECT id, type, x, y, w, h, payload, lock_level, locked_by
         FROM elements WHERE board_id = ? ORDER BY rowid ASC`,
    )
    .all(boardId) as unknown as SnapshotElementRow[];
  return JSON.stringify({ elements: rows });
}

/** Capture conditionnée (REQ-01/REQ-02 + cas « pas de doublon ») : true quand une ligne versions a
 *  été écrite. Garde UNIQUEMENT temporelle — aucune logique d'accès ici : la capture automatique
 *  reste inchangée pour tous les boards (décision demandeur), seuls GET/POST sont réservés au
 *  propriétaire côté routes. `nowMs` injecté par appelant (scheduler, hook fin-de-session, tests). */
export function captureVersionIfChanged(
  db: DatabaseSync,
  boardId: string,
  trigger: VersionTrigger,
  nowMs: number = Date.now(),
): boolean {
  const board = db.prepare('SELECT updated_at FROM boards WHERE id = ?').get(boardId) as
    | Row<{ updated_at: string | null }>
    | undefined;
  // Board inconnu ou jamais modifié (S8 : updated_at NULL = aucun changement possible à couvrir).
  if (!board || board.updated_at === null || board.updated_at === undefined) return false;

  const last = db
    .prepare('SELECT MAX(captured_at) AS latest FROM versions WHERE board_id = ?')
    .get(boardId) as Row<{ latest: string | null }>;
  // Doublon : on ne considère un changement « couvert » que si la dernière capture est STRICTEMENT
  // postérieure à updated_at (stamps SQLite à la seconde). À l'égalité, le changement de la même
  // seconde n'est PAS prouvement couvrant → re-capture au prochain déclencheur plutôt qu'un trou
  // silencieux jamais recouvert tant qu'aucun autre changement n'advient.
  if (last.latest !== null && last.latest !== undefined && String(last.latest) > String(board.updated_at)) {
    return false;
  }

  db.prepare('INSERT INTO versions (id, board_id, captured_at, trigger, payload) VALUES (?, ?, ?, ?, ?)').run(
    crypto.randomUUID(),
    boardId,
    versionStamp(nowMs),
    trigger,
    snapshotBoard(db, boardId),
  );
  return true;
}

/** Liste des versions d'un board ≤ 90 jours (REQ-03), tri décroissant — la plus récente d'abord. */
export function listVersions(db: DatabaseSync, boardId: string, nowMs: number = Date.now()): VersionSummary[] {
  const cutoff = versionStamp(nowMs - VERSION_RETENTION_MS);
  const rows = db
    .prepare(
      `SELECT id, captured_at, trigger FROM versions
        WHERE board_id = ? AND captured_at >= ?
        ORDER BY captured_at DESC, rowid DESC`,
    )
    .all(boardId, cutoff) as unknown as Row<{ id: string; captured_at: string; trigger: VersionTrigger }>[];
  return rows.map((row) => ({
    id: String(row.id),
    capturedAt: isoFromSqlite(String(row.captured_at)),
    trigger: row.trigger,
  }));
}

/** Purge des versions > 90 jours (REQ-05) — SEULE suppression automatique du filet : jamais un
 *  élément live. Retourne le nombre de lignes supprimées ; l'appelant loggue et survit en cas d'échec. */
export function purgeExpiredVersions(db: DatabaseSync, nowMs: number = Date.now()): number {
  const cutoff = versionStamp(nowMs - VERSION_RETENTION_MS);
  const result = db.prepare('DELETE FROM versions WHERE captured_at < ?').run(cutoff);
  return Number(result.changes ?? 0);
}

/** Clé jour-calendrier du stamp (UTC) — la garde « au plus un scan destructif par jour » du plan. */
function dayKeyOf(nowMs: number): string {
  return versionStamp(nowMs).slice(0, 10);
}

/** État de la garde journalière de purge — porté par le scheduler (muté entre deux ticks). */
export interface PurgeState {
  /** Dernier jour-calendrier purgé AVEC SUCCÈS ; null = jamais. Échec du DELETE → garde non posée,
   *  le prochain tick réessaie (« échec du DELETE de purge : log, service continue » — REQ-05). */
  lastPurgeDay: string | null;
}

/** UN tick horaire complet (REQ-01 + purge REQ-05) : capture « horaire » des boards modifiés sans
 *  couverture, puis purge opportuniste bornée à un scan destructif par jour. Pure et testable avec
 *  nowMs injecté ; chaque échec de board est loggé sans tuer le tick (« le serveur survit »). */
export function runHourlyVersionScan(
  db: DatabaseSync,
  opts: { nowMs?: number; purgeState?: PurgeState; log?(message: string): void } = {},
): void {
  const nowMs = opts.nowMs ?? Date.now();

  // Boards ayant déjà changé (marqueur S8) ; la garde de doublon vit dans captureVersionIfChanged.
  const candidates = db.prepare('SELECT id FROM boards WHERE updated_at IS NOT NULL').all() as unknown as Row<{ id: string }>[];
  for (const candidate of candidates) {
    try {
      captureVersionIfChanged(db, String(candidate.id), 'horaire', nowMs);
    } catch (err) {
      opts.log?.(`Capture horaire impossible pour le board ${String(candidate.id)} : ${String(err)}`);
    }
  }

  const state = opts.purgeState ?? { lastPurgeDay: null };
  const day = dayKeyOf(nowMs);
  if (state.lastPurgeDay === day) return; // déjà purgé aujourd'hui — pas de second scan destructif.
  try {
    purgeExpiredVersions(db, nowMs);
    state.lastPurgeDay = day;
  } catch (err) {
    opts.log?.(`Purge des versions expirées impossible : ${String(err)}`); // service continue, réessai au prochain tick.
  }
}

/** Timer horaire de createApp — UN SEUL setInterval (~1 h, unref : ne retient jamais le processus),
 *  retournant stop() pour le démontage. En prod l'index.ts n'a rien à ajouter : le module app porte
 *  son propre timer (lettre du plan). */
export function startVersionScheduler(opts: {
  db: DatabaseSync;
  intervalMs?: number;
  log?(message: string): void;
}): { stop(): void } {
  const purgeState: PurgeState = { lastPurgeDay: null };
  const timer = setInterval(
    () => runHourlyVersionScan(opts.db, { purgeState, log: opts.log }),
    opts.intervalMs ?? HOURLY_INTERVAL_MS,
  );
  timer.unref?.(); // un tick ne doit jamais retenir le processus au shutdown.
  return { stop: () => clearInterval(timer) };
}

/** « jj/mm/aaaa » du stamp capturé — la date portée par le nom du board restauré (Design Notes). */
function frenchDateOf(stamp: string): string {
  const [year, month, day] = String(stamp).slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

export interface RestoredBoardRow {
  id: string;
  name: string;
  user_id: number;
  created_at: string;
}

/** payload brut de l'élément → payload dont le frameId est réécrit via la table de remapping.
 *  Payload non-JSON : recopié BRUT (rien à remapper). frameId absent/null/externu : inchangé —
 *  seuls les pointeurs vers un élément du snapshot sont réécrits vers leur id neuf. */
function rewriteFrameIds(payloadText: string, idRemap: Map<string, string>): string {
  try {
    const parsed = JSON.parse(payloadText) as Record<string, unknown>;
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const frameId = parsed.frameId;
      if (typeof frameId === 'string') {
        const remapped = idRemap.get(frameId);
        if (remapped) return JSON.stringify({ ...parsed, frameId: remapped });
      }
    }
  } catch { /* non-JSON : brut */ }
  return payloadText;
}

/**
 * Restauration façon Miro (REQ-04 / OKR-1 / INV-2) : NOUVEAU board daté
 * « <nom source> — version restaurée du <jj/mm/aaaa> » reprenant l'état capturé, JAMAIS de mutation
 * de l'original. Les éléments gardent leur position monde mais reçoivent des ids neufs (UUID) —
 * table de remapping ancien→nouveau réécrite dans payload.frameId, sans quoi l'imbrication
 * epic-cadre casserait dans le board copié. lock_level + locked_by recopiés VERBATIM : c'est la
 * donnée capturée, pas un nouveau verrou posé par le restorateur (INV-2 — les verrous de l'ORIGINAL
 * ne sont jamais touchés). Transaction unique : aucune copie partielle en cas d'échec. Null quand
 * la version est introuvable ; l'échec de copie remonte à la route (« aucune copie partielle »).
 */
export function restoreVersion(db: DatabaseSync, versionId: string): RestoredBoardRow | null {
  const row = db
    .prepare(
      `SELECT v.payload, v.captured_at, b.name AS source_name, b.user_id AS owner_id
         FROM versions v JOIN boards b ON b.id = v.board_id
        WHERE v.id = ?`,
    )
    .get(versionId) as unknown as
    | Row<{ payload: string; captured_at: string; source_name: string; owner_id: number }>
    | undefined;
  if (!row) return null;

  let elements: SnapshotElementRow[];
  try {
    const parsed = JSON.parse(String(row.payload)) as Partial<VersionSnapshot>;
    elements = Array.isArray(parsed.elements) ? (parsed.elements as SnapshotElementRow[]) : [];
  } catch {
    elements = []; // payload corrompu : le board restauré reprend le nom daté, sans éléments.
  }

  const newBoardId = crypto.randomUUID();
  const name = `${String(row.source_name)} — version restaurée du ${frenchDateOf(String(row.captured_at))}`;

  // Passe 1 : UN id neuf par élément capturé (table ancien→nouveau des deux passes).
  const newIds = elements.map(() => crypto.randomUUID());
  const idRemap = new Map<string, string>();
  elements.forEach((element, index) => {
    if (typeof element.id === 'string' && element.id.length > 0) idRemap.set(element.id, newIds[index]);
  });

  db.exec('BEGIN IMMEDIATE');
  try {
    // Le board restauré appartient au POSEUR du board source — égal au demandeur : la route refuse
    // tout autre membre AVANT l'appel (décision demandeur 2026-12-12), donc pas de paramètre user.
    db.prepare('INSERT INTO boards (id, user_id, name) VALUES (?, ?, ?)').run(newBoardId, Number(row.owner_id), name);
    // epic-gestion-comptes-admin story S2 (AD-11 / REQ-15) — restauration TOLÉRANTE des verrous :
    // un snapshot peut porter locked_by d'un compte depuis SUPPRIMÉ — recopier cet entier à l'identique
    // casserait la FK elements.locked_by → users(id). Le poseur n'existe plus ⇒ l'élément restauré naît
    // DÉVERROUILLÉ ; un poseur ENCORE ACTIF conserve son verrou VERBATIM (non-régression INV-2).
    const userExists = db.prepare('SELECT 1 FROM users WHERE id = ?');
    elements.forEach((element, index) => {
      const lockedBy = element.locked_by ?? null;
      const lockHeldByActiveUser = lockedBy === null || Boolean(userExists.get(lockedBy));
      const restoredLockLevel = lockHeldByActiveUser ? (element.lock_level ?? 'none') : 'none';
      db.prepare(
        `INSERT INTO elements (id, board_id, type, x, y, w, h, payload, lock_level, locked_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        newIds[index],
        newBoardId,
        element.type,
        element.x,
        element.y,
        element.w ?? null,
        element.h ?? null,
        rewriteFrameIds(String(element.payload), idRemap), // INV-2 : verrous recopiés tels quels.
        restoredLockLevel,
        lockHeldByActiveUser ? lockedBy : null,
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* BEGIN même déjà échoué : rien d'actif à annuler */ }
    throw err;
  }

  const created = db
    .prepare('SELECT id, name, user_id, created_at FROM boards WHERE id = ?')
    .get(newBoardId) as unknown as Row<RestoredBoardRow>;
  return {
    id: String(created.id),
    name: String(created.name),
    user_id: Number(created.user_id),
    created_at: String(created.created_at),
  };
}