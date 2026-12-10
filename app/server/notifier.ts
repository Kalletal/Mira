/**
 * E03/S3 (AD-5 / REQ-19) — seam de notification externe : le canal in-app reste la vérité
 * permanente ; l'envoi Office 365 Graph est un adaptateur OPTIONNEL branchable plus tard.
 *
 * Règles gelées du bloc story :
 * - REQ-19a : configuration absente (défaut) → envoi externe désactivé SANS échec — aucun appel,
 *   aucune ligne d'échec journalisée ; le canal in-app suffit.
 * - REQ-19b : envoi configuré qui échoue → refus nommé journalisé, sans relance automatique et
 *   sans blocage de la requête déclenchante (fire-and-forget).
 *
 * Aucune dépendance : un sender Graph réel n'utiliserait que `fetch` natif + OAuth
 * client-credentials — son activation est un prérequis d'infra différé (open question arch n°1),
 * jamais du design de ce seam.
 */

/** Ce qu'un sender externe doit savoir pour avertir le mentionné. */
export interface MentionDispatch {
  boardId: string;
  commentId: string;
  /** Pseudo du membre à prévenir (le mentionné). */
  toPseudo: string;
  /** Pseudo de l'auteur du commentaire. */
  authorPseudo: string;
  /** Extrait borné du corps — le mail n'embarque pas 2000 caractères. */
  bodyExcerpt: string;
}

export interface ExternalSender {
  sendMention(dispatch: MentionDispatch): Promise<void>;
}

export interface NotifierOptions {
  /** Sender externe injecté (Graph, ou stub de test) ; absent/null = seam désactivée (REQ-19a). */
  sender?: ExternalSender | null;
  /** Journal des échecs — injectable en test pour pinner le refus nommé sans toucher la console. */
  log?(message: string, error: unknown): void;
}

export interface Notifier {
  /** Fire-and-forget best-effort : ne jette jamais, ne bloque jamais l'appelant (REQ-19b). */
  dispatchMention(dispatch: MentionDispatch): void;
}

const REJECT_LOG = 'Notification externe refusée.';

function defaultLog(message: string, error: unknown): void {
  console.error(`${message}`, error instanceof Error ? error.message : error);
}

export function createNotifier(opts: NotifierOptions = {}): Notifier {
  const log = opts.log ?? defaultLog;
  return {
    dispatchMention(dispatch) {
      // REQ-19a : pas de configuration → aucune tentative, aucun journal d'échec. No-op pur.
      if (!opts.sender) return;
      const sender = opts.sender;
      void Promise.resolve()
        .then(() => sender.sendMention(dispatch))
        // REQ-19b : refus nommé — jamais muet (ELN héritée), jamais relancé, jamais bloquant.
        .catch((error: unknown) => log(REJECT_LOG, error));
    },
  };
}

/** Message de refus journalisé par le seam — exporté pour les tests et toute télémétrie future. */
export const MENTION_SEND_REJECTED = REJECT_LOG;