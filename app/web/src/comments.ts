/**
 * E03/S3 (REQ-18) — réducteurs PURS des fils de commentaires côté client, doctrine `presence.ts` :
 * testables hors DOM, aucune dépendance React. Le serveur est la vérité (AD-3) : ces fonctions
 * n'appliquent que les DTO reçus (`comment.created`) ou les ids retirés (`comment.deleted`).
 */

/** Une réponse de fil — sans position propre : elle vit à la position monde de sa racine. */
export interface CommentReplyDto {
  id: string;
  body: string;
  authorPseudo: string;
  createdAt: string;
  /** Position HÉRITÉE de la racine (REQ-14a) — jamais une position propre au rendu. */
  x?: number;
  y?: number;
}

/** Un fil complet : la racine porte l'épingle (position monde), les réponses lui sont accrochées. */
export interface CommentThreadDto {
  id: string;
  x: number;
  y: number;
  body: string;
  authorPseudo: string;
  createdAt: string;
  replies: CommentReplyDto[];
}

/** `comment.created` remplace le fil du même id ou l'ajoute — la racine et ses fils voyagent ensemble. */
export function upsertThread(threads: readonly CommentThreadDto[], thread: unknown): CommentThreadDto[] {
  if (typeof thread !== 'object' || thread === null) return threads as CommentThreadDto[];
  const dto = thread as Partial<CommentThreadDto>;
  if (typeof dto.id !== 'string') return threads as CommentThreadDto[];
  const list = threads as CommentThreadDto[];
  const index = list.findIndex((candidate) => candidate.id === dto.id);
  const normalized: CommentThreadDto = {
    id: dto.id,
    x: Number(dto.x ?? 0),
    y: Number(dto.y ?? 0),
    body: String(dto.body ?? ''),
    authorPseudo: String(dto.authorPseudo ?? ''),
    createdAt: String(dto.createdAt ?? ''),
    replies: Array.isArray(dto.replies) ? (dto.replies as CommentReplyDto[]) : [],
  };
  if (index === -1) return [...list, normalized];
  const next = list.slice();
  next[index] = normalized; // un fil déjà connu est REMPLACÉ par le DTO serveur complet.
  return next;
}

/** `comment.deleted {id}` : la racine emporte son fil ; une réponse ne retire qu'elle-même.
 *  Id inconnu = no-op idempotent (doublons et ids déjà partis). */
export function removeComment(threads: readonly CommentThreadDto[], id: string): CommentThreadDto[] {
  const list = threads as CommentThreadDto[];
  if (!id) return list;
  const rootIndex = list.findIndex((candidate) => candidate.id === id);
  if (rootIndex !== -1) {
    const next = list.slice();
    next.splice(rootIndex, 1); // la racine partie : réponses orphelines retirées avec elle.
    return next;
  }
  const owner = list.find((candidate) => candidate.replies.some((reply) => reply.id === id));
  if (!owner) return list;
  return list.map((candidate) =>
    candidate !== owner ? candidate : { ...candidate, replies: candidate.replies.filter((reply) => reply.id !== id) },
  );
}