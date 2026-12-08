export interface Board {
  id: string;
  name: string;
  createdAt: string;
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
};