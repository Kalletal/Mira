import http from 'node:http';
import type { RawData, WebSocket } from 'ws';
import { WebSocketServer } from 'ws';
// AD-6 : la palette de présence vit côté client (module pur) et est importée ici — SOURCE DE VÉRITÉ
// UNIQUE du `userId mod n` ; dérive client↔serveur structurellement impossible (presence.ts est sans DOM).
import { CURSOR_COLORS, CURSOR_TIMEOUT_MS } from '../web/src/presence';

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

/** E03/S3 (REQ-18) — resync live des commentaires après commit REST réussi : `comment.created`
 *  porte le DTO complet du fil (racine + réponses), `comment.deleted` l'id retiré. Même doctrine
 *  que resource.changed : expéditeur exclu, receveurs appliquent le DTO serveur tel quel. */
export type CommentChange =
  | { action: 'created'; thread: unknown }
  | { action: 'deleted'; id: string };

export interface RealtimeHub {
  /** Branche l'upgrade WS sur le serveur HTTP donné (même port que l'app). */
  attach(server: http.Server): void;
  /** Diffuse `resource.changed` aux autres participants du board — expéditeur exclu. Sans effet
   *  si non branché ou room vide : la diffusion est additive, jamais bloquante sur une mutation. */
  broadcastResource(boardId: string, change: ResourceChange, excludeUserId?: number | null): void;
  /** E03/S3 (REQ-18a/b) — même doctrine pour les motifs `comment.created` / `comment.deleted`. */
  broadcastComment(boardId: string, change: CommentChange, excludeUserId?: number | null): void;
  /** E02 story «Planifier le redémarrage averti» (AD-6 / INV-4) — annonce serveur→client ADDITIVE
   *  diffusée à TOUTES les rooms SANS exclusion d'expéditeur : l'avertissement de redémarrage vise tout
   *  le monde, admin compris. Même hub et même canal WS que la présence — « pas de nouveau bus » ;
   *  handleMessage/présence/réservations ne sont PAS touchés (INV-4 préservée). */
  announce(message: Record<string, unknown>): void;
  /** epic-gestion-comptes-admin story S2 (AD-10 / INV-6) — coupure CIBLÉE post-commit du compte supprimé :
   *  pour chaque room et chaque connexion du memberId (copie de la room parcourue), `leave(conn)` libère
   *  réservations, curseur et roster EN TEMPS RÉEL chez les tiers, puis chaque socket OPEN/CONNECTING ferme
   *  par le code nommé 4401 « Non authentifié. » existant — le client stoppe sa boucle de reconnexion sur ce
   *  code (aucun nouveau motif WS). Retourne le nombre de connexions coupées. */
  disconnectUser(userId: number): number;
  /** Termine toutes les connexions (libère leurs réservations) — couture de démontage du
   *  harnais de test ; le processus unique n'en a pas besoin en prod. */
  closeAll(): void;
}

/** REQ-02 : fermeture nommée — code ET raison portent le message ( INV « refus nommé »). */
export const UNAUTH_CODE = 4401;
export const UNAUTH_REASON = 'Non authentifié.';

/** AD-6 : fenêtre d'agrégation des curseurs — UN `presence.cursors` par room et par fenêtre ~100 ms,
 *  jamais de timer par curseur (REQ-10b). */
export const PRESENCE_FLUSH_MS = 100;

/** Affectation déterministe de la teinte d'avatar : `userId mod n`, n = taille de la palette partagée
 *  avec le client. Exposée pour les tests (drift client↔serveur piné des deux côtés). */
export function colorIndexFor(userId: number): number {
  return ((Math.trunc(userId) % CURSOR_COLORS.length) + CURSOR_COLORS.length) % CURSOR_COLORS.length;
}

/** Fraîcheur d'une ligne du buffer serveur (revue S2 n°1) : une position non émise depuis >=
 *  CURSOR_TIMEOUT_MS quitte les agrégats suivants — sinon le re-flush périodique ré-inclurait la ligne
 *  figée d'un membre immobile et son ghost ne s'éteindrait jamais côté receveur (REQ-11). Borde >=, la
 *  même que l'expiration client. Pur : testable aux bornes sans socket. */
export function isCursorRowFresh(row: { at: number }, now: number, timeoutMs = CURSOR_TIMEOUT_MS): boolean {
  return now - row.at < timeoutMs;
}

const BOARD_WS_RE = /^\/boards\/([^/]+)\/ws$/;

interface Conn {
  socket: WebSocket;
  user: SessionUser;
}

/** AD-6 : dernière position connue d'un membre dans une room — registre ÉPHÉMÈRE mémoire, jamais en base.
 *  `at` = instant de RÉCEPTION serveur du point (revue S2 n°1) : c'est lui qui age la ligne, pas sa
 *  re-diffusion ; le client ne peut plus re-horodater une position figée au fil des agrégats. */
interface PresenceRow {
  pseudo: string;
  colorIndex: number;
  x: number;
  y: number;
  at: number;
}

function send(socket: WebSocket, message: Record<string, unknown>): void {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

export function createRealtime(opts: {
  /** Résout la session depuis l'en-tête Cookie d'une requête d'upgrade — null si absente/invalide. */
  resolveSession(cookieHeader: string | undefined): SessionUser | null;
  /** E04/S2 (REQ-02) — crochet FIN-DE-SESSION : appelé dans leave() quand la room du board devient
   *  vide après nettoyage, AVANT libération interne de la room. Réutilise les événements de connexion
   *  existants — jamais un nouveau canal temps réel. Aucun appel si l'option est omise ; un crochet qui
   *  échoue n'bloque JAMAIS la fermeture de socket (try/catch ici). */
  onBoardEmpty?(boardId: string): void;
}): RealtimeHub {
  const rooms = new Map<string, Set<Conn>>();
  /** AD-2 : registre mémoire uniquement — elementId → détenteur (avec sa connexion pour libérer). */
  const reservations = new Map<string, { userId: number; pseudo: string; conn: Conn }>();
  /** AD-6 / REQ-10b : buffer de présence par room — dernière position du pointeur PAR membre.
   *  Rien n'est persisté (AD-6) ; un redémarrage vide le registre comme les réservations. */
  const presenceBuffers = new Map<string, Map<number, PresenceRow>>();
  /** Une seule fenêtre d'agrégation en vol par room — jamais de timer par curseur (REQ-10b). */
  const presenceTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function sendToBoard(boardId: string, message: Record<string, unknown>, except?: Conn): void {
    const room = rooms.get(boardId);
    if (!room) return;
    for (const conn of room) {
      if (conn === except) continue; // relais brut : l'expéditeur ne se voit jamais.
      send(conn.socket, message);
    }
  }

  /** AD-6 : vide la fenêtre d'agrégation d'une room (timer annulé — le prochain curseur rouvrira une fenêtre). */
  function clearPresenceTimer(boardId: string): void {
    const timer = presenceTimers.get(boardId);
    if (timer !== undefined) {
      clearTimeout(timer);
      presenceTimers.delete(boardId);
    }
  }

  /** REQ-10b : UN agrégat `presence.cursors` par fenêtre — chaque destinataire reçoit LA VARIANTE sans SA
   *  propre ligne (exclusion par identité membre, même doctrine que resource.changed) : pas de tempête N×N,
   *  un seul format côté client. Un agrégat vide EST la levée explicite : le re-flush forcé d'un départ
   *  (`forceEmpty`, leave) retire le curseur du parti immédiatement chez les suivants (REQ-11 « sortie
   *  immédiate »), même quand le buffer se vide — receveurs effacent leur état sur `users: []`. */
  function flushPresence(boardId: string, opts?: { forceEmpty?: boolean }): void {
    clearPresenceTimer(boardId);
    const buffer = presenceBuffers.get(boardId);
    if (!buffer) return;
    // REQ-11 côté serveur (revue S2 n°1) : les lignes périmées — >= CURSOR_TIMEOUT_MS depuis leur ÉMISSION
    // — sont écartées du flux et purgees paresseusement ; la ligne figée d'un membre immobile ne voyage
    // plus aux tiers, qui l'auraient re-horodatée à chaque agrégat en gardant un ghost pour toujours.
    const now = Date.now();
    for (const [userId, row] of Array.from(buffer.entries())) {
      if (!isCursorRowFresh(row, now)) buffer.delete(userId);
    }
    // Sans force : plus rien de frais ni de neuf depuis le dernier envoi — pas de message inutile.
    // Avec force (départ d'un porteur) : la levée DOIT partir en `users: []`, fussent plus aucune ligne —
    // c'est elle qui retire immédiatement le fantôme chez les suivants (REQ-11 « sortie immédiate »).
    if (buffer.size === 0 && !opts?.forceEmpty) return;
    const rows = Array.from(buffer.entries(), ([userId, row]) => ({ userId, ...row }));
    const room = rooms.get(boardId);
    if (!room) return;
    for (const conn of room) {
      send(conn.socket, { type: 'presence.cursors', users: rows.filter((candidate) => candidate.userId !== conn.user.id) });
    }
  }

  /** REQ-10a : la position du pointeur entre dans le buffer room — dernière position par userId (les
   *  rafales d'une fenêtre se condensent en une ligne). Payload malformé : ligne ignorée, la connexion survit. */
  function handleCursor(boardId: string, conn: Conn, message: Record<string, unknown>): void {
    const { x, y } = message;
    if (typeof x !== 'number' || !Number.isFinite(x)) return; // x/y non numériques : ligne ignorée.
    if (typeof y !== 'number' || !Number.isFinite(y)) return;
    let buffer = presenceBuffers.get(boardId);
    if (!buffer) {
      buffer = new Map();
      presenceBuffers.set(boardId, buffer);
    }
    buffer.set(conn.user.id, { pseudo: conn.user.pseudo, colorIndex: colorIndexFor(conn.user.id), x, y, at: Date.now() });
    if (!presenceTimers.has(boardId)) {
      presenceTimers.set(boardId, setTimeout(() => flushPresence(boardId), PRESENCE_FLUSH_MS));
    }
  }

  /** Story « voir qui est connecté dans la barre » — snapshot COMPLET des membres présents : UN PAR
   *  MEMBRE UNIQUES de la room (`Set`/Map sur user.id, un onglet supplémentaire n'ajoute pas de ligne),
   *  soi inclus et SANS filtrage par rôle (INV-4) ; la teinte vient du `colorIndexFor` existant — le
   *  serveur calcule, les avatars consomment. Pas de second bus : même room, même socket, motif AJOUTÉ
   *  au contrat typé (`presence.roster`) — aucun format existant n'est redéfini. */
  function rosterRows(boardId: string): Array<{ userId: number; pseudo: string; colorIndex: number }> {
    const room = rooms.get(boardId);
    if (!room) return [];
    const seen = new Map<number, SessionUser>();
    for (const conn of Array.from(room)) {
      if (!seen.has(conn.user.id)) seen.set(conn.user.id, conn.user); // dédoublonnage par membre — pas par socket.
    }
    return Array.from(seen.values(), (user) => ({ userId: user.id, pseudo: user.pseudo, colorIndex: colorIndexFor(user.id) }));
  }

  function broadcastRoster(boardId: string): void {
    const room = rooms.get(boardId);
    if (!room || room.size === 0) return;
    const users = rosterRows(boardId);
    for (const conn of room) {
      send(conn.socket, { type: 'presence.roster', users }); // à TOUS y compris l'arrivant/le reste — INV-4.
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

  /** Quitte la room et libère IMMÉDIATEMENT toutes ses réservations (INV-1c, fermeture de socket).
   *  E03/S2 : son curseur quitte le buffer et la room est re-flushée sans délai — REQ-11 « sortie
   *  immédiate si la socket du porteur ferme » : les autres clients retirent le curseur tout de suite.
   *  Revue S2 n°3 : la ligne vit sous userId — elle ne part qu'au DERNIER onglet du membre ; un départ
   *  sans ligne (ou avec un autre onglet restant) ne touche NI la ligne d'autrui NI la fenêtre en vol
   *  armée par un autre émetteur (n°2 : flushPresence se décrémentie déjà via clearPresenceTimer). */
  function leave(conn: Conn & { boardId?: string }): void {
    for (const [elementId, entry] of Array.from(reservations.entries())) {
      if (entry.conn === conn) releaseReservation(conn.boardId ?? null, elementId);
    }
    const room = conn.boardId ? rooms.get(conn.boardId) : undefined;
    // Booléen de la RETRAIT effectif : cette passe a-t-elle réellement ôté conn de la room ?
    // (error ET close peuvent déclencher leave() deux fois — sans ce garde, le snapshot serait dupliqué.)
    const removed = room?.delete(conn) ?? false;
    if (conn.boardId === undefined) return;
    // E04/S2 (REQ-02) — dernier WS parti : capture « session-end » AVANT la libération de la room.
    // Placé avant les retours anticipés ci-dessous (buffer de présence absent, autre onglet du même
    // membre…) pour couvrir TOUTES les fins de session ; ne se déclenche que sur room réellement vide.
    // epic-gestion-comptes-admin story S2 (AD-10) — garde `removed &&` OBLIGATOIRE : disconnectUser appelle
    // leave(conn) PUIS socket.close(4401), dont le handler 'close' rejoue leave() — sans ce garde, la room
    // déjà vidée déclencherait une SECONDE capture « session-end » dans la même seconde.
    if (removed && (rooms.get(conn.boardId)?.size ?? 0) === 0 && opts.onBoardEmpty) {
      try {
        opts.onBoardEmpty(conn.boardId);
      } catch (err) {
        // Capture vide/échouée ne bloque jamais la fermeture de socket — le filet se tait, pas l'app.
        console.error(`Capture version impossible à la libération du board ${conn.boardId} :`, err);
      }
    }
    // Story « roster » : snapshot rediffusé UNIQUEMENT quand CETTE passe a retiré la socket de la room
    // ET que le membre perd SA DERNIÈRE — un onglet intermédiaire ne change pas la liste des membres
    // présents (même doctrine que la ligne de présence ci-dessous), et une seconde passe de leave()
    // sur la même socket (error APRÈS close, reset transport) ne rediffuse JAMAIS le même snapshot.
    // L'erreur de diffusion ne casse JAMAIS la fermeture de socket (E03-REQ-03).
    const stillConnected = Array.from(room ?? []).some((candidate) => candidate.user.id === conn.user.id);
    if (removed && !stillConnected) {
      try {
        broadcastRoster(conn.boardId);
      } catch (err) {
        console.error(`Diffusion du roster impossible à la libération du board ${conn.boardId} :`, err);
      }
    }
    const buffer = presenceBuffers.get(conn.boardId);
    if (!buffer || !buffer.has(conn.user.id)) return; // pas de ligne au départ : rien à retirer, rien à re-flush.
    // Un autre onglet du même membre tient encore la socket : sa position doit rester visible des tiers.
    const anotherSocket = Array.from(room ?? []).some((candidate) => candidate.user.id === conn.user.id);
    if (anotherSocket) return;
    buffer.delete(conn.user.id);
    flushPresence(conn.boardId, { forceEmpty: true }); // REQ-11 : retrait immédiat même à buffer vidé.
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
        // E03/S2 (REQ-12a) : motif additif symétrique d'edit.released — l'apparition de l'anneau nommé
        // chez les AUTRES clients ; le détenteur sait déjà qu'il tient l'élément (expéditeur exclu).
        sendToBoard(boardId, { type: 'edit.reserved', elementId, pseudo: conn.user.pseudo }, conn);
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
      case 'presence.cursor':
        // E03/S2 (AD-6 / REQ-10a-b) : position monde éphémère — buffer room + fenêtre d'agrégation.
        handleCursor(conn.boardId ?? '', conn, msg);
        break;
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
          // Story « roster » : snapshot diffusé UNIQUEMENT quand la room gagne un membre distinct — un
          // onglet supplémentaire d'un membre déjà présent ne rediffuse rien (roster inchangé).
          const joinsAsNewMember = !Array.from(room).some((candidate) => candidate.user.id === user.id);
          room.add(conn);
          ws.on('message', (data) => handleMessage(conn, data));
          // Fermeture ET erreur : libération immédiate des réservations du porteur (INV-1c).
          const cleanup = () => leave(conn);
          ws.on('close', cleanup);
          ws.on('error', cleanup);
          // Snapshot INITIAL de la socket qui rejoint — TOJOURS un par ouverture, même pour un onglet
          // supplémentaire (sinon sa barre resterait vide jusqu'au prochain départ) ; mais la room au
          // COMPLET n'est rediffusée qu'en cas de membre distinct gagné : pas de spam à chaque onglet.
          if (joinsAsNewMember) broadcastRoster(boardId);
          else send(ws, { type: 'presence.roster', users: rosterRows(boardId) });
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
      presenceBuffers.clear();
      // Filet : plus aucun timer de flush ne survivra au démontage du harnais de test.
      for (const boardId of Array.from(presenceTimers.keys())) clearPresenceTimer(boardId);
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

    broadcastComment(boardId: string, change: CommentChange, excludeUserId?: number | null): void {
      const motif = change.action === 'created' ? 'comment.created' : 'comment.deleted';
      if (excludeUserId === undefined || excludeUserId === null) {
        sendToBoard(boardId, { type: motif, ...change });
        return;
      }
      // Expéditeur exclu par IDENTITÉ membre — même doctrine que resource.changed.
      const room = rooms.get(boardId);
      if (!room) return;
      for (const conn of room) {
        if (conn.user.id === excludeUserId) continue;
        send(conn.socket, { type: motif, ...change });
      }
    },

    // E02 story 2 (AD-6 / INV-4) : seule diffusion SANS exclusion d'expéditeur — le motif typé passe
    // tel quel (le plan de redémarrage fournit `type: 'system.restart_warning'`) ; copie de la room au
    // cas échéant évite toute mutation pendant l'émission, comme partout ici.
    announce(message: Record<string, unknown>): void {
      for (const room of Array.from(rooms.values())) {
        for (const conn of Array.from(room)) {
          send(conn.socket, message);
        }
      }
    },

    // epic-gestion-comptes-admin story S2 (AD-10 / INV-6) — coupure ciblée du compte supprimé POST-commit.
    // Copie de chaque room avant parcours : leave() mute la room courante. La fermeture nommée 4401 réutilise
    // le contrat existant d'upgrade refusée — côté client, socket.onclose stoppe toute reconnexion sur ce code.
    disconnectUser(userId: number): number {
      let cut = 0;
      for (const room of Array.from(rooms.values())) {
        for (const conn of Array.from(room)) {
          if (conn.user.id !== userId) continue;
          leave(conn); // libère réservations + curseur, diffuse edit.released / presence.roster aux tiers.
          cut += 1;
          const socket = conn.socket;
          if (socket.readyState === socket.OPEN || socket.readyState === socket.CONNECTING) {
            socket.close(UNAUTH_CODE, UNAUTH_REASON);
          }
        }
      }
      return cut;
    },
  };
}
