/**
 * E03/S1 — module pur temps réel côté client (AD-3) : réservation par lot, delta des frames de
 * drag et agrégation/expiration des prévisualisations receveur. Doctrine `selection.ts` /
 * `viewport.ts` : testable hors DOM (web/tests/presence.test.ts). La vue CanvasBoard ne fait que
 * brancher la socket WS sur ces calculs — l'état persisté (`elements`) n'est JAMAIS touché par
 * une prévisualisation (REQ-08a) ; seule la vérité serveur (`resource.changed`) y écrit.
 */

/** Expiration d'une prévisualisation orpheline : aucune fin de drag sous 3 s après la dernière
 *  frame du porteur → la preview expire, jamais de bloc fantôme figé (REQ-08b). */
export const DRAG_PREVIEW_TIMEOUT_MS = 3000;

/** Déplacement d'un élément réservé dans une frame — coordonnées monde absolues. */
export interface Move {
  id: string;
  x: number;
  y: number;
}

// ---------- Réservation par lot (REQ-03/REQ-04 → REQ-05) ----------

/** Réponses de réservation reçues pour un lot — agrégées jusqu'à complétude côté vue. */
export interface ReserveTally {
  granted: string[];
  denied: Array<{ elementId: string; holder?: string }>;
}

export function emptyTally(): ReserveTally {
  return { granted: [], denied: [] };
}

/** Intègre une réponse serveur `edit.granted` / `edit.denied` au comptage du lot en cours. */
export function tallyReserve(tally: ReserveTally, message: Record<string, unknown>): ReserveTally {
  const elementId = typeof message.elementId === 'string' ? message.elementId : null;
  if (!elementId) return tally; // réponse hors contrat : ignorée (jamais d'échec muet côté protocole).
  if (message.type === 'edit.granted') return { ...tally, granted: [...tally.granted, elementId] };
  if (message.type === 'edit.denied') {
    const holder = typeof message.holder === 'string' ? message.holder : undefined;
    return { ...tally, denied: [...tally.denied, { elementId, holder }] };
  }
  return tally;
}

/** Le lot est complet quand chaque id demandé a reçu exactement une réponse. */
export function isTallyComplete(tally: ReserveTally, requestedCount: number): boolean {
  const seen = new Set<string>([...tally.granted, ...tally.denied.map((d) => d.elementId)]);
  return seen.size >= requestedCount;
}

/** Toast nommé du refus (INV-1b) — message du story : « Élément en cours d'édition par {pseudo}. » */
export function denialToast(holder?: string): string {
  return `Élément en cours d'édition par ${holder ?? 'un membre de l\u2019équipe'}.`;
}

/** Décision du geste après réponses de réservation (REQ-05) : réduit au sous-ensemble accordé,
 *  ou annulé s'il n'en reste aucun — le toast nommé part dans les deux cas si un refus est là. */
export type GestureDecision =
  | { kind: 'proceed'; grantedIds: string[]; deniedNote: string | null }
  | { kind: 'cancel'; deniedNote: string | null };

export function decideGesture(tally: ReserveTally): GestureDecision {
  const note = tally.denied.length > 0 ? denialToast(tally.denied[0].holder) : null;
  if (tally.granted.length === 0) return { kind: 'cancel', deniedNote: note };
  return { kind: 'proceed', grantedIds: [...tally.granted], deniedNote: note };
}

// ---------- Frames de drag émetteur : delta depuis l'envoi précédent (REQ-07a) ----------

/** Delta depuis le dernier envoi effectif : uniquement les éléments réellement déplacés. Une frame
 *  sans mouvement n'émet rien (« chaque frame animée AVEC mouvement »). */
export function diffPositions(previous: ReadonlyMap<string, Move>, next: readonly Move[]): Move[] {
  const moves: Move[] = [];
  for (const move of next) {
    const last = previous.get(move.id);
    if (!last || last.x !== move.x || last.y !== move.y) moves.push(move);
  }
  return moves;
}

/** Prochain état « dernier envoyé » après emission d'une frame — copie complète des positions. */
export function snapshotPositions(positions: readonly Move[]): Map<string, Move> {
  const map = new Map<string, Move>();
  for (const move of positions) map.set(move.id, { id: move.id, x: move.x, y: move.y });
  return map;
}

// ---------- Prévisualisations receveur : agrégation et expiration (REQ-08a/REQ-08b) ----------

/** Preview d'un porteur chez un receveur — état ÉPHÉMÈRE, hors `elements` persisté. */
export interface DragPreview {
  positions: Map<string, Move>;
  lastFrameAt: number;
}

/** Fusionne les moves d'une frame reçue (`drag.frame`) dans la preview du porteur. Les positions
 *  arrivent en absolus ; seules les id présents sont mises à jour, le timestamp suit la frame. */
export function mergeDragFrame(current: DragPreview | null, moves: readonly Move[], now: number): DragPreview {
  const positions = new Map(current?.positions ?? []);
  for (const move of moves) {
    if (!move || typeof move.id !== 'string' || !move.id) continue; // frame malformée : id vide ou absent ignoré, le reste peint.
    positions.set(move.id, { id: move.id, x: Number(move.x) || 0, y: Number(move.y) || 0 });
  }
  return { positions, lastFrameAt: now };
}

/** Retire des ids la preview (un `resource.changed` les remplace par la vérité serveur). */
export function removePreviewIds(state: DragPreview, ids: ReadonlySet<string>): DragPreview {
  const positions = new Map(state.positions);
  let removed = false;
  for (const id of Array.from(positions.keys())) {
    if (ids.has(id)) {
      positions.delete(id);
      removed = true;
    }
  }
  return removed ? { positions, lastFrameAt: state.lastFrameAt } : state;
}

/** REQ-08b : expirée dès qu'aucune frame n'est arrivée depuis DRAG_PREVIEW_TIMEOUT_MS (>=). */
export function isPreviewExpired(state: DragPreview | null, now: number, timeoutMs = DRAG_PREVIEW_TIMEOUT_MS): boolean {
  if (!state || state.positions.size === 0) return false; // rien à expirer.
  return now - state.lastFrameAt >= timeoutMs;
}