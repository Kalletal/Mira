import type { CommentThreadDto } from './comments';

/** story-vignettes-personnalisees-miro — vignette personnalisée façon Miro. Zone monde carrée
 *  conservée au ratio (décision demandeur 2026-12-11), image uploadée servie sous /assets, ou émoji
 *  OpenMoji du jeu embarqué (story-vignette-emoji-recherche : le FICHIER « 2600.svg », pas le
 *  caractère Unicode — miroir serveur). */
export type BoardThumbnail =
  | { kind: 'zone'; x: number; y: number; w: number; h: number }
  | { kind: 'image'; url: string }
  | { kind: 'emoji'; file: string };

export interface Board {
  id: string;
  name: string;
  createdAt: string | null;
  /** S8 — fraîcheur des récents (REQ-21) : touchés à l'ouverture et à toute modification. */
  updatedAt?: string | null;
  lastOpenedAt?: string | null;
  /** Pastille couleur = contenu du board (dernier élément coloré modifié) ; null si aucun. */
  color?: string | null;
  /** Vignette personnalisée active ; undefined/null = illustration par défaut. */
  thumbnail?: BoardThumbnail | null;
  /** Story « lignes des récents » (REQ-26/33) — colonnes Propriétaire et étoile favori : portés
   *  UNIQUEMENT par GET /api/boards (les DTO d'ouverture/mutation n'ont pas ces champs, d'où
   *  l'optionnalité qui miroir le contrat serveur au lieu de mentir sur sa forme). */
  ownerPseudo?: string;
  /** Favori COURANT du membre pour ce board — basculé par api.setFavorite, persisté côté serveur. */
  favorited?: boolean | null;
}

/** E02 — élément posé sur un board (miroir du DTO serveur) ; « sticky » : pense-bête façon Miro
 *  (charge additive couleur + texte interne, mirroring de server/db.ts). « emoji » : panneau Émojis
 *  OpenMoji (REQ-15), payload minimal { emoji } validé contre le jeu embarqué côté serveur.
 *  epic-cadre (story 1) — « frame » : regroupement visuel posable par clic ou tracé, titre inline.
 *  epic-import-tableau-miro (S1) — « table » : grille cellulaire éditée cellule par cellule
 *  (payload.rows), cible d'import CSV en S2. Ne PAS confondre avec le ShapeKind 'table'
 *  (forme de contour du popover Formes) — types distincts malgré l'id partagé. */
export type ElementType = 'text' | 'shape' | 'image' | 'sticky' | 'emoji' | 'frame' | 'table';
export type LockLevel = 'none' | 'simple' | 'protected';

/** Kinds de forme façon Miro — miroir EXACT du tableau SHAPES serveur (elements-routes.ts) ; ids stables
 *  anglais. Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») : matrice
 *  élargie aux captures miro-menu-formes-{initiale,etendue}-2026-12-13.png ; les 7 kinds historiques E02
 *  gardent leurs ids (aucune migration). L'ORDRE d'affichage (grille/rail) vit dans selection.ts (SHAPE_OPTIONS). */
export type ShapeKind =
  | 'card' | 'text-block' | 'document' | 'note'
  | 'rectangle' | 'rounded-square' | 'ellipse' | 'triangle' | 'diamond'
  | 'callout' | 'parallelogram' | 'star'
  | 'arrow-right' | 'arrow-left' | 'double-arrow'
  | 'pentagon' | 'hexagon' | 'octagon'
  | 'table' | 'trapezoid' | 'burst'
  | 'cross' | 'cylinder' | 'brace-left' | 'brace-right'
  | 'step' | 'pentagon-arrow';

export interface ElementPayload {
  /** Texte libre — E02 ; charge ADDITIVE portée aussi par les formes (texte interne centré,
   *  story « tracé au drag ») et les pense-bêtes (REQ-09) : persistée par PATCH {payload:{content}}
   *  comme celle des textes. */
  content?: string;
  /** Titre d'un cadre (epic-cadre REQ-08) — trimé, ≤ 80 caractères côté serveur ; type 'frame'
   *  uniquement. Absent tant que l'utilisateur n'a pas titré (REQ-07). */
  title?: string;
  /** epic-cadre story 3 (REQ-06/REQ-09..REQ-11) — miroir DTO du membre-ship : id du cadre dont cet
   *  élément est membre ; null = détachement. Validé serveur sur la cible (cadre existant, même board,
   *  jamais un frame comme porteur — story 5). Les pointeurs fantômes (cadre supprimé) sont nettoyés
   *  côté serveur à la suppression du cadre et ignorés par les planners purs en attendant. */
  frameId?: string | null;
  /** M-4 — ordre d'empilement (menu « Organiser › ») : entier fini borné ; null retire le champ (Ctrl+Z). */
  zIndex?: number | null;
  color?: string;
  /** Couleur indépendante du texte interne d'une forme (`#rrggbb`, type 'shape' uniquement).
   *  `null` = RETRAIT au PATCH — le serveur fait quitter le champ au payload et la forme revient à l'encre
   *  automatique par luminance (même discipline que lineHeight/linkUrl/strokeColor/author). */
  textColor?: string | null;
  fontSize?: number;
  /** Story « Le lettrage » (REQ-12/REQ-13) — identifiant de famille du catalogue embarqué
   *  (`app/fonts/index.json`, allowlist serveur). Absent tant que l'utilisateur n'a pas choisi : le rendu
   *  retombe sur le défaut du catalogue — JAMAIS de police inventée en base (Design Notes). */
  fontFamily?: string;
  shape?: ShapeKind;
  // ---------- Renégociation 2026-12-13 (« tout implémenté ») — moteur format posé par les barres (matrice P-7/P-8) ----------
  /** Gras appliqué à TOUT le contenu de l'élément — trois types porte-contenu. */
  bold?: boolean;
  /** Italique — idem gras. */
  italic?: boolean;
  /** Alignement du contenu — left|center|right (refus nommé serveur sinon). */
  align?: 'left' | 'center' | 'right';
  /** Hauteur de ligne bornée [0.75, 4] côté serveur — null = retour au rythme normal (champ retiré). */
  lineHeight?: number | null;
  /** Liste à puces : chaque ligne du contenu porte un marqueur au rendu. */
  bullets?: boolean;
  // ---------- Parité Miro barre post-it (2026-12-14) — champs de format additionnels, même pipeline ----------
  /** Souligné — menu « Style de la police » [B][I][U][S̶]. */
  underline?: boolean;
  /** Barré — idem menu Styles. */
  strikethrough?: boolean;
  /** Liste numérotée (deuxième icône du menu Liste à puces Miro). */
  orderedList?: boolean;
  /** Position verticale du contenu dans l'élément (rangée 2 du popover Alignement Miro) ; null = retiré. */
  vAlign?: 'top' | 'middle' | 'bottom' | null;
  /** Bascule barre « Masquer le nom de l'auteur » (métadonnée post-it). */
  hideAuthor?: boolean;
  /** Lien porté par l'élément — http(s) ou null (unlink). Linkification contrôlée au rendu. */
  linkUrl?: string | null;
  /** Surligneur des formes — « transparent » (retrait) ou #rrggbb ; type 'shape'. */
  textHighlight?: string;
  /** Bordure ◌ des formes — #rrggbb, null = aucune bordure. */
  strokeColor?: string | null;
  /** Épaisseur de bordure bornée [1, 24]. */
  strokeWidth?: number;
  /** Attribution d'un post-it — pseudo d'un membre ENREGISTRÉ (refus nommé sinon), null = retrait. */
  author?: string | null;
  /** Étiquettes d'un post-it — ≤ 12 libellés trimés ≤ 40 caractères. */
  tags?: string[];
  /** epic-import-tableau-miro (REQ-01..REQ-03) — matrice RECTANGULAIRE de cellules d'un tableau
   *  (lignes × colonnes ; cellule vide = ""), type 'table' uniquement. Bornes serveur ≤ 500×30,
   *  cellules ≤ 400 (refus nommé sinon). Une écriture remplace la matrice entière — canal réutilisé
   *  tel quel par l'import CSV S2. Absent au rendu ⇒ gabarit vide 5×5 (Design Notes). */
  rows?: string[][];
  /** Fichier du visuel émoji (« 2600.svg ») — type 'emoji' uniquement, mirroring serveur. */
  emoji?: string;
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
  /** Panneau Info (M-7) — métadonnées serveur (absentes/null sur les lignes legacy). */
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
  updatedBy?: string | null;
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

/** E04/S2 — déclencheur d'une capture façon Miro : « horaire » (tick serveur) ou « session-end »
 *  (déconnexion du dernier membre). Métadonnée affichée en libellé discret dans le panneau Historique. */
export type VersionTrigger = 'horaire' | 'session-end';

/** Ligne d'historique du filet de sécurité (miroir du DTO serveur) : date publique + trigger. */
export interface VersionDto {
  id: string;
  /** ISO public — la liste affiche « <date> à <heure> » (REQ-03). */
  capturedAt: string;
  trigger: VersionTrigger;
}

/** E01 gouvernance (story « Un administrateur gouverne les comptes ») — compte avec son rang global ;
 *  miroir du DTO serveur. Le libellé affiché (« Administrateur » / « — ») est l'affaire de la vue. */
export interface AdminAccountDto {
  id: number;
  pseudo: string;
  isAdmin: boolean;
}

/** DTO d'identité renvoyé par register/login/me — le rang habille l'UI (décoratif, INV-1). */
export interface SessionUserDto {
  pseudo: string;
  isAdmin: boolean;
}

/** E02 — état du job de mise à jour unique en mémoire côté serveur (miroir du DTO update-routes).
 *  `output` : queue bornée de stdout/stderr de scripts/update.sh, remontée par poll du state. */
export type UpdateJobStatus = 'idle' | 'running' | 'done' | 'error';
export interface UpdateJobDto {
  status: UpdateJobStatus;
  tag: string | null;
  message: string | null;
  output: string;
}
/** E02 — versions comparées depuis git (AD-3) : installed = describe --tags ou repli package.json. */
export interface UpdateStateDto {
  installed: string | null;
  latest: string | null;
  available: boolean;
  job: UpdateJobDto;
}

/** E02 story « Planifier le redémarrage averti » — sortie typée du POST restart (miroir de
 *  RestartScheduleOutcome côté serveur). `scheduled` = plan armé (202) ; `manual` = hors unité systemd,
 *  redémarrage manuel nommé (E02-REQ-09) ; `superseded` = geste remplacé par un POST plus récent.
 *  Le message est TOUJOURS affiché tel quel (doctrine F4 story 2.1 — jamais de texte inventé). */
export type RestartPlanDto =
  | { status: 'scheduled'; message: string; restartsAtIso: string }
  | { status: 'manual'; message: string }
  | { status: 'superseded'; message: string };

/** epic-gestion-comptes-admin story S2 (AD-8) — miroir CLIENT de la constante serveur db.ts :
 *  consommé par clipboard.ts (retrait à la copie) et CanvasBoard.tsx (panneau Info / Ctrl+Z).
 *  Toute dérive avec le serveur casse la garde « auteur système réservé » des post-it. */
export const DELETED_ACCOUNT_LABEL = 'Compte supprimé';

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
    return request<{ user: SessionUserDto }>('/register', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  login(pseudo: string, password: string) {
    return request<{ user: SessionUserDto }>('/login', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  logout() {
    return request<void>('/logout', { method: 'POST' });
  },
  /** Session au rechargement : null si pas connecté — porte désormais le rang isAdmin. */
  async me(): Promise<SessionUserDto | null> {
    try {
      const res = await request<{ user: SessionUserDto }>('/me');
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
  /** story-vignettes-personnalisees-miro (REQ-13) : le drapeau dit si la puce barre et le menu
   *  vignette doivent apparaître — faux pour un board ouvert par URL hors de ses récents.
   *  E04/S2 : canViewHistory même sort — CanvasBoard omet l'entrée Historique du
   *  menu ⋮ pour les non-propriétaires (la garde dure des routes versions vit côté serveur).
   *  E01 story 2 : `role` est le rang DÉIVÉ du board pour cette session (« createur » = boards.user_id,
   *  « editeur » = tout membre authentifié — AD-2). Décoratif comme les drapeaux ci-dessus : la garde
   *  dure (renommage créateur-seul) vit côté serveur. */
  getBoard(id: string) {
    return request<{ board: Board; canCustomizeThumbnail?: boolean; canViewHistory?: boolean; role?: 'createur' | 'editeur' }>(`/boards/${encodeURIComponent(id)}`);
  },

  // ---------- E01 gouvernance des comptes (E01-REQ-04/-05) — admin-seul côté serveur ----------

  /** Liste des comptes avec leur rang ; `q` filtre par pseudo côté SERVEUR (insensible à la casse).
   *  Refus nommé 403 « Réservé aux administrateurs. » remonté tel quel via ApiError pour un non-admin. */
  async listAdminUsers(q?: string): Promise<AdminAccountDto[]> {
    const trimmed = q?.trim() ?? '';
    const res = await request<{ users: AdminAccountDto[] }>(`/admin/users${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ''}`);
    return res.users;
  },

  /** Promouvoir (true) ou rétrograder (false) un compte — cible par id OU pseudo. Tous les refus
   *  nommés (dernier admin, cible introuvable…) remontent tels quels via ApiError ; état inchangé. */
  async setAdminUserRank(idOrPseudo: number | string, isAdmin: boolean): Promise<AdminAccountDto> {
    const res = await request<{ user: AdminAccountDto }>(`/admin/users/${encodeURIComponent(String(idOrPseudo))}`, {
      method: 'PATCH',
      body: JSON.stringify({ isAdmin }),
    });
    return res.user;
  },

  /** epic-gestion-comptes-admin story S2 (REQ-07..REQ-19) — suppression DÉFINITIVE d'un compte, cible par
   *  id OU pseudo ; `purgeCollaborative` OPTIONNELLE (défaut serveur : false = conservation sous
   *  « Compte supprimé »). Succès 204 → résolu sans corps. TOUS les refus nommés (query invalide,
   *  cible introuvable, dernier admin, auto-suppression) remontent tels quels via ApiError — jamais de
   *  texte inventé côté client (INV-1 : le serveur reste la preuve). INV-7 : cet appel n'est JAMAIS
   *  émis sans validation dans le Popup de confirmation. */
  async deleteAdminUser(idOrPseudo: number | string, opts?: { purgeCollaborative?: boolean }): Promise<void> {
    await request<void>(`/admin/users/${encodeURIComponent(String(idOrPseudo))}?purgeCollaborative=${opts?.purgeCollaborative ? 'true' : 'false'}`, {
      method: 'DELETE',
    });
  },

  // ---------- E04/S2 : historique restaurable façon Miro (REQ-03/REQ-04) ----------

  /** Versions ≤ 90 jours du board, tri décroissant — refus nommé 403 pour un non-propriétaire. */
  async listVersions(boardId: string): Promise<VersionDto[]> {
    const res = await request<{ versions: VersionDto[] }>(`/boards/${encodeURIComponent(boardId)}/versions`);
    return res.versions;
  },

  /** Restauration façon Miro : crée un NOUVEAU board daté reprenant l'état capturé (l'original n'est
   *  jamais touché) ; réponse = boardDTO du board créé, navigable immédiatement. Chemin littéral du
   *  plan : POST clé par l'id DE VERSION sous /boards (pas /versions). */
  async restoreVersion(versionId: string): Promise<Board> {
    const res = await request<{ board: Board }>(`/boards/${encodeURIComponent(versionId)}/restore`, { method: 'POST' });
    return res.board;
  },

  // ---------- story-vignettes-personnalisees-miro : vignettes personnalisées ----------

  /** REQ-03 pose une zone monde ; REQ-10 le retour à l'illustration par défaut = zone null. */
  async setThumbnailZone(id: string, zone: Extract<BoardThumbnail, { kind: 'zone' }> | null): Promise<BoardThumbnail | null> {
    const res = await request<{ thumbnail: BoardThumbnail | null }>(`/boards/${encodeURIComponent(id)}/thumbnail`, {
      method: 'PUT',
      body: JSON.stringify({ zone }),
    });
    return res.thumbnail;
  },

  /** story-vignette-emoji-recherche (REQ-05) — pose (ou retour au défaut via null) d'un émoji du jeu
   *  embarqué : le PUT thumbnail existant avec { emoji } ; refus serveur nommé (hors allowlist) →
   *  ApiError affiché tel quel, vignette inchangée. */
  async setThumbnailEmoji(id: string, file: string | null): Promise<BoardThumbnail | null> {
    const res = await request<{ thumbnail: BoardThumbnail | null }>(`/boards/${encodeURIComponent(id)}/thumbnail`, {
      method: 'PUT',
      body: JSON.stringify({ emoji: file }),
    });
    return res.thumbnail;
  },

  /** REQ-06 upload d'image en octets bruts — le helper générique ci-dessus laisse passer les
   *  en-têtes fournis (Content-Type image), donc l'ApiError nommé du refus serveur survit. */
  async uploadThumbnailImage(id: string, file: Blob): Promise<BoardThumbnail> {
    const res = await request<{ thumbnail: BoardThumbnail }>(`/boards/${encodeURIComponent(id)}/thumbnail-image`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    return res.thumbnail;
  },
  /** S3 — renommage inline depuis la pilule titre : premier PATCH de mutation d'un board. */
  async renameBoard(id: string, name: string): Promise<Board> {
    const res = await request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    return res.board;
  },

  /** Story « lignes des récents » (REQ-32) — suppression DÉFINITIVE du board avec ses éléments,
   *  créateur-seul ; refus nommé 404/401 remonté tel quel via ApiError pour la vue (INV-2). */
  async deleteBoard(id: string): Promise<void> {
    await request<void>(`/boards/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  /** Story « lignes des récents » (REQ-33) — bascule de l'étoile favori du membre courant :
   *  POST ajoute, DELETE retire ; idempotent côté serveur. */
  async setFavorite(id: string, favorited: boolean): Promise<void> {
    await request<void>(`/boards/${encodeURIComponent(id)}/favorite`, { method: favorited ? 'POST' : 'DELETE' });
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
   *  accepte déjà avec clampDim 16–4096 ; le client s'aligne sur ce contrat existant.
   *  Retours demandeur 2026-12-13 (REQ-05') : `type` optionnel — conversion bornée à la matrice
   *  {sticky, text, shape} − type courant côté serveur (image/émoji/frame jamais convertibles ; hors
   *  matrice → 400 nommé, payload inchangé). Le contenu est porté à l'identique par le serveur. */
  patchElement(
    id: string,
    patch: { x?: number; y?: number; w?: number | null; h?: number | null; type?: ElementType; payload?: ElementPayload; lockLevel?: LockLevel },
  ) {
    return request<{ element: BoardElement }>(`/elements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  deleteElement(id: string) {
    return request<void>(`/elements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // B6 (REQ-16) : la recherche d'images « libres de droits » a été supprimée — plus de searchImages.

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

  // ---------- E02 : mises à jour admin-seules (AD-3/AD-4 — story « Détecter, télécharger et installer ») ----------

  /** État des versions + job courant ; ls-remote en échec → ApiError nommée « Vérification impossible… » */
  updateState() {
    return request<UpdateStateDto>('/admin/update/state');
  },
  /** Lance scripts/update.sh sur le poste serveur — cible résolue côté serveur (dernier tag distant)
   *  sauf { tag } explicite ; job déjà en cours → ApiError nommée 409. Répond 202 avec l'état du job. */
  updateRun(tag?: string) {
    return request<{ job: UpdateJobDto }>('/admin/update/run', {
      method: 'POST',
      body: JSON.stringify(tag ? { tag } : {}),
    });
  },

  // ---------- E02 story « Planifier le redémarrage averti » (AD-6) ----------

  /** Redémarrage immédiat avec compte à rebours de 30 s (E02-REQ-07) : annonce WS diffusée aux membres
   *  connectés puis restart systemctl --user mira.service. Autorisé À TOUT MOMENT (OQ2→a — sans exiger
   *  d'update installé). 403/400 nommés → ApiError affichée telle quelle. */
  restartNow() {
    return request<RestartPlanDto>('/admin/update/restart', {
      method: 'POST',
      body: JSON.stringify({ immediate: true }),
    });
  },
  /** Redémarrage à une heure exacte (E02-REQ-07b) — `at` en ISO avec offset du fuseau du client ; le
   *  serveur juge la validité à SON horloge et refuse nommé si l'instant est passé/invalide. */
  scheduleRestartAt(atIso: string) {
    return request<RestartPlanDto>('/admin/update/restart', {
      method: 'POST',
      body: JSON.stringify({ at: atIso }),
    });
  },
};