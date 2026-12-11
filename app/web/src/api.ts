import type { CommentThreadDto } from './comments';

export interface Board {
  id: string;
  name: string;
  createdAt: string | null;
  /** S8 — fraîcheur des récents (REQ-21) : touchés à l'ouverture et à toute modification. */
  updatedAt?: string | null;
  lastOpenedAt?: string | null;
  /** Pastille couleur = contenu du board (dernier élément coloré modifié) ; null si aucun. */
  color?: string | null;
}

/** E02 — élément posé sur un board (miroir du DTO serveur). */
export type ElementType = 'text' | 'shape' | 'image';
export type LockLevel = 'none' | 'simple' | 'protected';

export interface ElementPayload {
  content?: string;
  color?: string;
  fontSize?: number;
  shape?: 'rectangle' | 'ellipse' | 'diamond';
  url?: string;
  previewUrl?: string | null;
  sourcePage?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface BoardElement {
  id: string;
  boardId: string;
  type: ElementType;
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  payload: ElementPayload;
  lockLevel: LockLevel;
  /** Pseudo du poseur du verrou (INV-2 / LCK-1 « poseur affiché »). */
  lockedBy: string | null;
}

/** Résultat normalisé de la recherche d'images (banque libre de droits — OQ-1). */
export interface ImageHit {
  id: string;
  url: string;
  previewUrl: string | null;
  sourcePage: string | null;
  width: number | null;
  height: number | null;
}

/** Ligne de notification in-app de la cloche (E03/S3). */
export interface NotificationDto {
  id: string;
  kind: 'mention';
  createdAt: string;
  /** Pseudo du porteur — « {pseudo} vous a mentionné », survit à la suppression du fil. */
  actorPseudo: string;
  bodyExcerpt: string | null;
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'Erreur inattendue.';
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const api = {
  register(pseudo: string, password: string) {
    return request<{ user: { pseudo: string } }>('/register', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  login(pseudo: string, password: string) {
    return request<{ user: { pseudo: string } }>('/login', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  logout() {
    return request<void>('/logout', { method: 'POST' });
  },
  /** Session au rechargement : null si pas connecté. */
  async me(): Promise<{ pseudo: string } | null> {
    try {
      const res = await request<{ user: { pseudo: string } }>('/me');
      return res.user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      throw err;
    }
  },
  async listBoards(): Promise<Board[]> {
    const res = await request<{ boards: Board[] }>('/boards');
    return res.boards;
  },
  async createBoard(name: string): Promise<Board> {
    const res = await request<{ board: Board }>('/boards', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return res.board;
  },
  getBoard(id: string) {
    return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
  },
  /** S3 — renommage inline depuis la pilule titre : premier PATCH de mutation d'un board. */
  async renameBoard(id: string, name: string): Promise<Board> {
    const res = await request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    return res.board;
  },

  // ---------- E02 : éléments et verrous ----------

  async listElements(boardId: string): Promise<BoardElement[]> {
    const res = await request<{ elements: BoardElement[] }>(
      `/boards/${encodeURIComponent(boardId)}/elements`,
    );
    return res.elements;
  },
  createElement(
    boardId: string,
    body: { type: ElementType; x: number; y: number; w?: number | null; h?: number | null; payload?: ElementPayload },
  ) {
    return request<{ element: BoardElement }>(`/boards/${encodeURIComponent(boardId)}/elements`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  /** story-redimensionnement-elements (REQ-04) : `w`/`h` rejoint le contrat PATCH — le serveur les
   *  accepte déjà avec clampDim 16–4096 ; le client s'aligne sur ce contrat existant. */
  patchElement(
    id: string,
    patch: { x?: number; y?: number; w?: number | null; h?: number | null; payload?: ElementPayload; lockLevel?: LockLevel },
  ) {
    return request<{ element: BoardElement }>(`/elements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  deleteElement(id: string) {
    return request<void>(`/elements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // ---------- E02 : recherche d'images (couture fournisseur — OQ-1) ----------

  async searchImages(query: string): Promise<ImageHit[]> {
    const res = await request<{ results: ImageHit[] }>(
      `/images/search?q=${encodeURIComponent(query)}`,
    );
    return res.results;
  },

  // ---------- E03/S3 : épingles Commentaire et notifications in-app (AD-4/AD-5) ----------

  async listComments(boardId: string): Promise<CommentThreadDto[]> {
    const res = await request<{ threads: CommentThreadDto[] }>(`/boards/${encodeURIComponent(boardId)}/comments`);
    return res.threads;
  },
  /** Racine (x, y monde) ou réponse (parentId) — la réponse de création porte `ignoredMentions`. */
  createComment(
    boardId: string,
    body: { body: string; x?: number; y?: number; parentId?: string },
  ) {
    return request<{ thread: CommentThreadDto; ignoredMentions: string[] }>(
      `/boards/${encodeURIComponent(boardId)}/comments`,
      { method: 'POST', body: JSON.stringify(body) },
    );
  },
  /** Auteur ou propriétaire du board — le refus nommé d'un tiers remonte via ApiError. */
  deleteComment(id: string) {
    return request<{ ok: boolean }>(`/comments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async listNotifications(unread = true): Promise<NotificationDto[]> {
    const res = await request<{ notifications: NotificationDto[] }>(
      `/notifications${unread ? '?unread=1' : ''}`,
    );
    return res.notifications;
  },
  /** « Tout marquer comme lu » de la cloche (REQ-17b). */
  markAllNotificationsRead() {
    return request<{ updated: number }>('/notifications/read', { method: 'POST' });
  },
};