import http from 'node:http';
import type { RawData, WebSocket } from 'ws';
import { WebSocketServer } from 'ws';

/**
 * E03/S1 — transport temps réel (AD-1) : un WebSocket par room board sur le mono-processus Express.
 * Le serveur `ws` s'attache au MÊME http.Server que l'app (upgrade dérivé), y compris dans le
 * harnais de test. Authentification réutilisée à l'upgrade via la session cookie existante ; une
 * upgrade sans session ferme avec le code nommé 4401 « Non authentifié. » (REQ-02).
 *
 * AD-2 : les réservations d'édition vivent EXCLUSIVEMENT dans ce registre mémoire — jamais en base.
 * Un redémarrage (ou une fermeture de socket) vide le registre : c'est exactement le comportement
 * INV-1c voulu, zéro TTL à régler. Les verrous persistants E02 restent une donnée board distincte,
 * appliquée côté routes (INV-2 intacte).
 */

export interface SessionUser {
  id: number;
  pseudo: string;
}

/** Mutation REST réussie à diffuser aux autres participants (AD-3 / REQ-09a). */
export type ResourceChange =
  | { action: 'created'; element: unknown }
  | { action: 'updated'; element: unknown }
  | { action: 'deleted'; id: string };

export interface RealtimeHub {
  /** Branche l'upgrade WS sur le serveur HTTP donné (même port que l'app). */
  attach(server: http.Server): void;
  /** Diffuse `resource.changed` aux autres participants du board — expéditeur exclu. Sans effet
   *  si non branché ou room vide : la diffusion est additive, jamais bloquante sur une mutation. */
  broadcastResource(boardId: string, change: ResourceChange, excludeUserId?: number | null): void;
  /** Termine toutes les connexions (libère leurs réservations) — couture de démontage du
   *  harnais de test ; le processus unique n'en a pas besoin en prod. */
  closeAll(): void;
}

/** REQ-02 : fermeture nommée — code ET raison portent le message ( INV « refus nommé »). */
export const UNAUTH_CODE = 4401;
export const UNAUTH_REASON = 'Non authentifié.';

const BOARD_WS_RE = /^\/boards\/([^/]+)\/ws$/;

interface Conn {
  socket: WebSocket;
  user: SessionUser;
}

function send(socket: WebSocket, message: Record<string, unknown>): void {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

export function createRealtime(opts: {
  /** Résout la session depuis l'en-tête Cookie d'une requête d'upgrade — null si absente/invalide. */
  resolveSession(cookieHeader: string | undefined): SessionUser | null;
}): RealtimeHub {
  const rooms = new Map<string, Set<Conn>>();
  /** AD-2 : registre mémoire uniquement — elementId → détenteur (avec sa connexion pour libérer). */
  const reservations = new Map<string, { userId: number; pseudo: string; conn: Conn }>();

  function sendToBoard(boardId: string, message: Record<string, unknown>, except?: Conn): void {
    const room = rooms.get(boardId);
    if (!room) return;
    for (const conn of room) {
      if (conn === except) continue; // relais brut : l'expéditeur ne se voit jamais.
      send(conn.socket, message);
    }
  }

  /** Libère une réservation et annonce sa levée aux autres clients (INV-1c). */
  function releaseReservation(boardId: string | null, elementId: string): void {
    const entry = reservations.get(elementId);
    if (!entry) return;
    reservations.delete(elementId);
    sendToBoard(
      boardId ?? '',
      { type: 'edit.released', elementId, byPseudo: entry.pseudo },
      // Le détenteur sait déjà que son geste est fini ; le message vise les autres clients.
      entry.conn,
    );
  }

  /** Quitte la room et libère IMMÉDIATEMENT toutes ses réservations (INV-1c, fermeture de socket). */
  function leave(conn: Conn & { boardId?: string }): void {
    for (const [elementId, entry] of Array.from(reservations.entries())) {
      if (entry.conn === conn) releaseReservation(conn.boardId ?? null, elementId);
    }
    const room = conn.boardId ? rooms.get(conn.boardId) : undefined;
    room?.delete(conn);
  }

  function handleReserve(boardId: string, conn: Conn, message: Record<string, unknown>): void {
    const ids = Array.isArray(message.elementIds) ? (message.elementIds as unknown[]).filter((id): id is string => typeof id === 'string') : [];
    for (const elementId of new Set(ids)) {
      // Validation de forme suffisante ici : la vérité des mutations (INV-2) reste côté routes REST.
      const held = reservations.get(elementId);
      if (held && held.userId !== conn.user.id) {
        // INV-1b : refus nommé du détenteur par pseudo.
        send(conn.socket, { type: 'edit.denied', elementId, holder: held.pseudo });
      } else {
        reservations.set(elementId, { userId: conn.user.id, pseudo: conn.user.pseudo, conn });
        send(conn.socket, { type: 'edit.granted', elementId });
      }
    }
  }

  function handleRelease(boardId: string, conn: Conn, message: Record<string, unknown>): void {
    const ids = Array.isArray(message.elementIds) ? (message.elementIds as unknown[]).filter((id): id is string => typeof id === 'string') : [];
    for (const elementId of new Set(ids)) {
      const held = reservations.get(elementId);
      if (held && held.conn === conn) releaseReservation(boardId, elementId);
    }
  }

  function handleMessage(conn: Conn & { boardId?: string }, raw: RawData): void {
    // Payload binaire fragmenté par `ws` : seule la chaîne UTF-8 compte, le reste est ignoré.
    const data = Array.isArray(raw) ? Buffer.concat(raw) : typeof raw === 'string' ? raw : raw.toString();
    let message: unknown;
    try {
      message = JSON.parse(String(data));
    } catch {
      return; // payload non-JSON : ignoré, la connexion survit.
    }
    if (typeof message !== 'object' || message === null) return;
    const msg = message as Record<string, unknown>;
    switch (msg.type) {
      case 'edit.reserve':
        handleReserve(conn.boardId ?? '', conn, msg);
        break;
      case 'edit.release':
        handleRelease(conn.boardId ?? '', conn, msg);
        break;
      case 'drag.start':
      case 'drag.move': {
        // Relais brut aux autres participants avec le pseudo du porteur (REQ-07b) — l'ordre de
        // construction suit les frames ; la persistance passe exclusivement par les PATCH REST.
        const moves = Array.isArray(msg.moves) ? msg.moves : [];
        sendToBoard(conn.boardId ?? '', { type: 'drag.frame', moves, pseudo: conn.user.pseudo }, conn);
        break;
      }
      case 'drag.end': {
        const moves = Array.isArray(msg.moves) ? msg.moves : [];
        sendToBoard(conn.boardId ?? '', { type: 'drag.end.remote', moves, pseudo: conn.user.pseudo }, conn);
        break;
      }
      default:
        // Motif inconnu ignoré des deux côtés (extensibilité sans versionnage en v1).
        break;
    }
  }

  return {
    attach(server: http.Server): void {
      const wss = new WebSocketServer({ noServer: true });
      server.on('upgrade', (req, socket, head) => {
        const match = BOARD_WS_RE.exec((req.url ?? '').split('?')[0]);
        if (!match) {
          // Chemin hors contrat : refus transport simple, pas de room.
          socket.destroy();
          return;
        }
        let boardId: string;
        try {
          boardId = decodeURIComponent(match[1]);
        } catch {
          // Échappement % invalide : refus transport simple — un URIError ici tuerait le processus
          // mono (aucune frontière d'erreur Express sur un listener 'upgrade' nu).
          socket.destroy();
          return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
          const user = opts.resolveSession(req.headers.cookie);
          if (!user) {
            // REQ-02 : upgrade acceptée au niveau transport puis fermeture nommée 4401.
            ws.close(UNAUTH_CODE, UNAUTH_REASON);
            return;
          }
          const conn: Conn & { boardId?: string } = { socket: ws, user, boardId };
          let room = rooms.get(boardId);
          if (!room) {
            room = new Set();
            rooms.set(boardId, room);
          }
          room.add(conn);
          ws.on('message', (data) => handleMessage(conn, data));
          // Fermeture ET erreur : libération immédiate des réservations du porteur (INV-1c).
          const cleanup = () => leave(conn);
          ws.on('close', cleanup);
          ws.on('error', cleanup);
        });
      });
    },

    closeAll(): void {
      for (const room of Array.from(rooms.values())) {
        for (const conn of Array.from(room)) {
          leave(conn);
          conn.socket.terminate();
        }
      }
      rooms.clear();
    },

    broadcastResource(boardId: string, change: ResourceChange, excludeUserId?: number | null): void {
      if (excludeUserId === undefined || excludeUserId === null) {
        sendToBoard(boardId, { type: 'resource.changed', ...change });
        return;
      }
      // Expéditeur exclu par IDENTITÉ membre : le porteur ne se voit jamais appliquer son propre DTO.
      const room = rooms.get(boardId);
      if (!room) return;
      for (const conn of room) {
        if (conn.user.id === excludeUserId) continue;
        send(conn.socket, { type: 'resource.changed', ...change });
      }
    },
  };
}
