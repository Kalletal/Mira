import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApp, type CreateAppOptions } from '../app';

export interface TestServer {
  baseURL: string;
  /** ws:// du même serveur éphémère (E03/S1) — room board sous /boards/:id/ws. */
  wsBaseURL: string;
  close: () => Promise<void>;
}

/** Démarre l'app sur un port éphémère avec une base SQLite temporaire dédiée. */
export async function startTestServer(
  lockoutBaseMs = 60_000,
  appOptions: Partial<CreateAppOptions> = {},
): Promise<TestServer> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-test-'));
  const app = createApp({ dbPath: path.join(dir, 'test.db'), lockoutBaseMs, ...appOptions });
  const server = http.createServer(app);
  // E03/S1 (AD-1) : le hub temps réel est branché sur la même couture que en prod — les tests WS
  // exercitent le chemin réel sans modifier les routes.
  app.realtime.attach(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return {
    baseURL: `http://127.0.0.1:${port}`,
    /** URL WS du même serveur (E03/S1) — à compléter par /boards/:id/ws côté test. */
    wsBaseURL: `ws://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve) => {
        // Les sockets WS upgrade survivraient à server.close() — hub d'abord (libère les
        // réservations, INV-1c), puis coupure transport pour un démontage déterministe.
        app.realtime.closeAll();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export interface Response {
  status: number;
  body: any;
  headers: Headers;
}

/** Petit client HTTP avec gestion du cookie de session (jar simplifié). */
export class Client {
  private cookie: string | null = null;

  /** Cookie de session courant (E03/S1) — à passer en en-tête Cookie d'une upgrade WS. */
  get cookieHeader(): string | null {
    return this.cookie;
  }

  constructor(private baseURL: string) {}

  async request(method: string, path: string, body?: unknown): Promise<Response> {
    const res = await fetch(`${this.baseURL}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    for (const header of setCookie) {
      const pair = header.split(';')[0];
      this.cookie = pair.startsWith('sid=') && !pair.endsWith('=') ? pair : null;
      if (!this.cookie && pair === 'sid=' && header.includes('Max-Age=0')) break;
    }
    const payload = res.status === 204 ? null : await res.json().catch(() => null);
    return { status: res.status, body: payload, headers: res.headers };
  }

  register(pseudo: string, password: string) {
    return this.request('POST', '/register', { pseudo, password });
  }

  login(pseudo: string, password: string) {
    return this.request('POST', '/login', { pseudo, password });
  }

  logout() {
    return this.request('POST', '/logout');
  }

  me() {
    return this.request('GET', '/me');
  }

  boards() {
    return this.request('GET', '/boards');
  }

  createBoard(name: string) {
    return this.request('POST', '/boards', { name });
  }

  getBoard(id: string) {
    return this.request('GET', `/boards/${id}`);
  }

  /** S3 — renommage inline (PATCH /api/boards/:id). */
  renameBoard(id: string, name: string) {
    return this.request('PATCH', `/boards/${id}`, { name });
  }

  /** Story « lignes des récents » (REQ-33) — bascule de l'étoile favori : POST ajoute, DELETE retire. */
  setFavorite(boardId: string, favorited: boolean) {
    return this.request(favorited ? 'POST' : 'DELETE', `/boards/${boardId}/favorite`);
  }

  /** Story « lignes des récents » (REQ-32) — suppression définitive du board avec ses éléments. */
  deleteBoard(id: string) {
    return this.request('DELETE', `/boards/${id}`);
  }

  // ---------- E02 : éléments et recherche d'images ----------

  listElements(boardId: string) {
    return this.request('GET', `/boards/${boardId}/elements`);
  }

  createElement(boardId: string, body: unknown) {
    return this.request('POST', `/boards/${boardId}/elements`, body);
  }

  patchElement(id: string, body: unknown) {
    return this.request('PATCH', `/elements/${id}`, body);
  }

  deleteElement(id: string) {
    return this.request('DELETE', `/elements/${id}`);
  }
}

export function newClient(baseURL: string): Client {
  return new Client(baseURL);
}