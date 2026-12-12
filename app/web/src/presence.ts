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

// ---------- Curseurs E03/S2 (AD-6) : présence éphémère agrégée, jamais persistée ----------

/** Palette de présence « comme Miro » — 20 teintes vives et hautement distinguables entre voisines,
 *  lisibles sur fond blanc, disjointes des 6 encres du board (demandeur 2026-12-10). SOURCE DE VÉRITÉ
 *  UNIQUE : le serveur importe cette liste pour son `userId mod n` — dérive client↔serveur impossible,
 *  la taille est pinée par les tests des deux côtés. Token `presence-palette` consigné dans DESIGN.md.
 *  Au-delà de 20 simultanés les teintes se réutilisent ; la pastille pseudo nommée lève toute ambiguïté. */
export const CURSOR_COLORS = [
  '#7D11D4', '#F2CE0D', '#36CBE2', '#EF068C', '#48D411',
  '#0F0DF2', '#E26A36', '#06EF90', '#BE11D4', '#CAF20D',
  '#3692E2', '#EF063E', '#11D41B', '#5C0DF2', '#E2A436',
  '#06EFDE', '#D411AA', '#7DF20D', '#3658E2', '#EF1C06',
] as const;

/** REQ-11 : une position non rafraîchie depuis >= CURSOR_TIMEOUT_MS est retirée du rendu — pas de ghost figé. */
export const CURSOR_TIMEOUT_MS = 5000;

/** Ligne d'un membre dans l'agrégat `presence.cursors` (contrat AD-6 serveur) : la position arrive en monde. */
export interface CursorRow {
  userId: number;
  pseudo: string;
  colorIndex: number;
  x: number;
  y: number;
}

/** Curseur rendu chez un receveur — état ÉPHÉMÈRE (AD-6), JAMAIS recopié dans `elements` persisté. */
export interface RemoteCursor {
  row: CursorRow;
  /** Réception la plus récente de cet utilisateur — base de l'expiration REQ-11. */
  seenAt: number;
}

/** Point monde émis pour le pointeur local (REQ-10a) : coordonnées monde absolues du conteneur. */
export interface CursorPoint {
  x: number;
  y: number;
}

/** REQ-10a — garde d'émission delta : la position ne part que SI elle a bougé depuis le dernier envoi
 *  effectif (« ≤1 par frame animée AVEC mouvement ») ; premier point toujours émis. Renvoie le point à
 *  transmettre ou null (rien à dire). Pure — testable hors DOM comme diffPositions() des frames de drag. */
export function nextCursorEmission(last: CursorPoint | null, next: CursorPoint): CursorPoint | null {
  if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) return null; // position invalide : jamais émise.
  if (last && last.x === next.x && last.y === next.y) return null;
  return { x: next.x, y: next.y };
}

// ---------- Lissage client des curseurs distants (revue fluide E03/S2) ----------
// Le contrat AD-6 figé diffuse UN agrégat par fenêtre ~100 ms — 10 positions/seconde, conformes mais
// saccadées à l'écran. Le rendu glisse entre deux agrégats : interpolation exponentielle en rAF, PEINTE
// par mutation directe (doctrine applyViewport) — le contrat serveur n'est pas renégocié.

/** Constante de lissage : ~63 % du gap comblé chaque tau ms — ordre de grandeur Miro-feel (réglable ici seul). */
export const CURSOR_LERP_TAU_MS = 90;

/** Distance sous laquelle le curseur est POSÉ sur sa cible (px monde) — pas d'oscillation infinie autour du point. */
export const CURSOR_SNAP_PX = 0.5;

/** Fait converger `current` vers `target` : proportion du gap comblée = 1 − e^(−dt/tau), puis pose exacte
 *  dès que le gap passe sous CURSOR_SNAP_PX sur les deux axes. dt <= 0 : no-op ; grand dt (onglet rendu
 *  invisible) : k → 1, la cible est atteinte en un pas — jamais de retard accumulé rejoué en accéléré. */
export function stepToward(current: CursorPoint, target: CursorPoint, dtMs: number): CursorPoint {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  if (Math.abs(dx) <= CURSOR_SNAP_PX && Math.abs(dy) <= CURSOR_SNAP_PX) return { x: target.x, y: target.y };
  if (dtMs <= 0) return current; // même frame : rien à avancer.
  const k = 1 - Math.exp(-dtMs / CURSOR_LERP_TAU_MS); // ∈ (0, 1] — croissance monotone, plafonnée à 1.
  return { x: current.x + dx * k, y: current.y + dy * k };
}

/** REQ-10c — couleur d'avatar de la ligne : repli index 0 déterministe si colorIndex hors palette
 *  (entier absent, négatif ou >= taille) ; un entier valide reste dans la teinte affectée. */
export function cursorColorFor(colorIndex: unknown): string {
  const idx = typeof colorIndex === 'number' && Number.isInteger(colorIndex) ? colorIndex : -1;
  return CURSOR_COLORS[idx >= 0 && idx < CURSOR_COLORS.length ? idx : 0];
}

/** Premier plan de la pastille pseudo au-dessus d'une teinte de la palette — plancher WCAG AA (revue S2 n°4) :
 *  le ratio de contraste est calculé sur la luminance relative et trois candidats départagés au meilleur
 *  ratio — blanc surface (#FFFFFF), charbon {colors.ink} (#1A1B1E) et noir pur (#000000). Les trois sont
 *  nécessaires : les teintes de LUMINANCE MOYENNE de la palette (#EF068C, #EF063E, #EF1C06 — mi-teintes
 *  saturées) ne passent 4,5:1 avec NI le blanc NI le charbon ; seul le noir pur les porte au-dessus du
 *  plancher. Le charbon plutôt que le noir n'est qu'une doctrine de SURFACES (DESIGN.md), pas un texte sur
 *  pastille colorée ; la pastille nommée porte l'identité quand les teintes se réutilisent. */
export function cursorLabelForeground(background: string): '#FFFFFF' | '#1A1B1E' | '#000000' {
  const CANDIDATES = ['#FFFFFF', '#1A1B1E', '#000000'] as const;
  const luminance = (hex: string): number => {
    const channel = (offset: number): number => {
      const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; // linéarisation sRGB (WCAG).
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  };
  const ratio = (a: number, b: number): number => {
    const [high, low] = a >= b ? [a, b] : [b, a];
    return (high + 0.05) / (low + 0.05);
  };
  const backgroundLuminance = luminance(background);
  // Meilleur ratio gagne ; à ratio égal l'ordre des candidats départage (blanc > charbon > noir).
  let best: (typeof CANDIDATES)[number] = CANDIDATES[0];
  let bestRatio = -1;
  for (const candidate of CANDIDATES) {
    const value = ratio(backgroundLuminance, luminance(candidate));
    if (value > bestRatio) {
      bestRatio = value;
      best = candidate;
    }
  }
  return best;
}

// ---------- Registre receveur des emplacements réservés (REQ-12a/REQ-12b) — pur, doctrine removePreviewIds ----------

/** Registre elementId → pseudo du détenteur tel que peint chez un receveur. */
export type ReservedRegistry = Record<string, string>;

/** Intègre les motifs `edit.reserved` / `edit.released` au registre : apparition idempotente (même détenteur
 *  déjà annoncé → l'état inchangé, pas de re-render), levée supprimant la puce nommée — suppression IDEMPOTENTE
 *  si l'id est déjà parti ; motif hors contrat ou elementId absent → état intact. Extraire ce réducteur du
 *  composant le rend vérifiable hors DOM (revue S2 n°8). */
export function applyPresenceReservation(registry: ReservedRegistry, message: Record<string, unknown>): ReservedRegistry {
  const elementId = typeof message.elementId === 'string' ? message.elementId : null;
  if (!elementId) return registry;
  if (message.type === 'edit.reserved') {
    const pseudo = String(message.pseudo ?? '');
    return registry[elementId] === pseudo ? registry : { ...registry, [elementId]: pseudo };
  }
  if (message.type === 'edit.released' && elementId in registry) {
    const next = { ...registry };
    delete next[elementId]; // doublon d'événement (libération déjà reçue ou élément supprimé) : no-op.
    return next;
  }
  return registry;
}

/** Nettoyage du registre sur les ids qui n'ont plus d'emplacement (`resource.changed` deleted, revue S2) —
 *  idempotent ; l'état inchangé est retourné tel quel quand aucun id ne correspond. */
export function purgeReservedIds(registry: ReservedRegistry, ids: ReadonlySet<string>): ReservedRegistry {
  const matched = Array.from(ids).filter((id) => id in registry);
  if (matched.length === 0) return registry;
  const next = { ...registry };
  for (const id of matched) delete next[id];
  return next;
}

/** REQ-10b — l'agrégat RECEVEUR remplace intégralement l'état courant (doctrine Design Notes : un seul
 *  format `presence.cursors`, pas de merge incrémental ; ligne de soi déjà exclue côté serveur). Chaque
 *  ligne est horodatée à la réception pour l'expiration REQ-11 ; les lignes malformées sont ignorées —
 *  jamais d'échec muet côté protocole, mais un payload douteux ne peint rien et survit. */
export function replaceCursors(
  current: ReadonlyMap<number, RemoteCursor>,
  users: unknown,
  now: number,
): Map<number, RemoteCursor> {
  const next = new Map<number, RemoteCursor>();
  if (!Array.isArray(users)) return next; // agrégat malformé : état vidé de ce qu'il portait.
  for (const entry of users) {
    if (typeof entry !== 'object' || entry === null) continue;
    const row = entry as Record<string, unknown>;
    const { userId } = row;
    if (typeof userId !== 'number' || !Number.isFinite(userId)) continue;
    if (typeof row.x !== 'number' || !Number.isFinite(row.x)) continue;
    if (typeof row.y !== 'number' || !Number.isFinite(row.y)) continue;
    next.set(userId, {
      row: { userId, pseudo: String(row.pseudo ?? ''), colorIndex: typeof row.colorIndex === 'number' ? row.colorIndex : -1, x: row.x, y: row.y },
      seenAt: now,
    });
  }
  // Pas de garantie d'identité de référence : un agrégat (même vide) reconstruit toujours l'état —
  // la stabilité sous re-purge est une question de TAILLE (0 reste 0), pas d'identité de map.
  return next;
}

// ---------- Roster « voir qui est connecté » (story story-voir-qui-est-connecte-dans-la-barre) ----------

/** Ligne d'un membre du snapshot `presence.roster` — UN PAR MEMBRE UNIQUES de la room, soi INCLUS
 *  (INV-4 : pas de filtrage par rôle). La couleur arrive calculée côté serveur (`colorIndexFor`) :
 *  le client ne fait que CONSOMMER l'index via cursorColorFor() — il n'attribue jamais de teinte. */
export interface RosterMemberRow {
  userId: number;
  pseudo: string;
  colorIndex: number;
}

/** Initiales d'une pastille membre (1–2 lettres) : premières lettres des DEUX premiers mots en caps
 *  (« Marie Curie » → MC), sinon la lettre du mot unique (« marie » → M), « ? » si vide — repli nommé
 *  déterministe, jamais de pastille muette. `Array.from` découpe par point de code : safe unicode
 *  (accents capitales conservées via toUpperCase, paires surrogates intactes). Pure et testable hors DOM
 *  comme le reste du module ; pas de gestion des collisions — la pastille nommée porte l'identité. */
export function memberInitials(pseudo: string): string {
  const words = String(pseudo ?? '').trim().split(/\s+/u).filter((word) => word.length > 0);
  if (words.length === 0) return '?';
  const initials = words.slice(0, 2).map((word) => Array.from(word)[0] ?? '');
  return initials.join('').toUpperCase() || '?';
}

/** REQ-11 — purge des curseurs dont la réception date de >= timeoutMs : aucun ghost figé après un arrêt
 *  du pointeur. Pure et idempotente (mêmes entrées → même sortie, état vide retourné tel quel). */
export function purgeExpiredCursors(
  current: ReadonlyMap<number, RemoteCursor>,
  now: number,
  timeoutMs = CURSOR_TIMEOUT_MS,
): Map<number, RemoteCursor> {
  if (current.size === 0) return new Map(current);
  const next = new Map<number, RemoteCursor>();
  for (const [userId, cursor] of current) {
    if (now - cursor.seenAt < timeoutMs) next.set(userId, cursor);
  }
  return next;
}