import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type VersionDto } from '../api';

/**
 * E04/S2 — panneau « Historique » du filet de sécurité façon Miro (REQ-03/REQ-04), composant séparé
 * comme ThumbnailPicker : liste des versions ≤ 90 jours (« <date> à <heure> », tri décroissant) et
 * action « Restaurer dans un nouveau board » avec confirmation AVANT création. La restauration ne
 * touche JAMAIS l'original — elle crée un board daté, vers lequel l'appelant navigue (onRestored).
 * Réservé au PROPRIÉTAIRE côté serveur ; le drapeau canViewHistory ne fait qu'omettre ce point
 * d'entrée côté client.
 */

interface Props {
  boardId: string;
  onClose(): void;
  /** Restauration réussie — l'appelant navigue vers le NOUVEAU board créé (retour navigable). */
  onRestored(newBoardId: string): void;
  /** Échec nommé (refus serveur ApiError inclus) — l'appelant affiche son toast. */
  onError(message: string): void;
}

/** Libellé du trigger en vocabulaire utilisateur (aucun code d'épopée, convention du plan). */
const TRIGGER_LABELS: Record<string, string> = {
  'horaire': 'capture horaire',
  'session-end': 'fin de session',
};

/** « <date> à <heure> » façon FR (la liste REQ-03 porte date ET heure). ISO public serveur → Date. */
function formatVersionWhen(capturedAt: string): string {
  const parsed = new Date(capturedAt);
  if (Number.isNaN(parsed.getTime())) return capturedAt;
  try {
    const date = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(parsed);
    const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(parsed);
    return `${date} à ${time}`;
  } catch {
    return parsed.toISOString(); // Intl indisponible (environnement minimal) : repli lisible.
  }
}

export function VersionsModal({ boardId, onClose, onRestored, onError }: Props) {
  const [versions, setVersions] = useState<VersionDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Version en attente de confirmation — la création d'un board passe TOUJOURS par ce second clic. */
  const [pendingRestore, setPendingRestore] = useState<VersionDto | null>(null);
  const [restoring, setRestoring] = useState(false);

  /** Identité STABILISÉE du callback d'erreur : l'appelant passe souvent un littéral inline (re-créé à
   *  chaque re-render parent) — via ref, l'effet ne se rejoue plus que sur [boardId]. Sans ça, un échec
   *  de listVersions avec toast côté parent relançait le GET en boucle auto-entretenue. Le DERNIER
   *  callback rendu reste appelé (pas de stale closure). Surface publique inchangée. */
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    let alive = true;
    api
      .listVersions(boardId)
      .then((loaded) => { if (alive) setVersions(loaded); })
      .catch((err: unknown) => {
        const message = err instanceof ApiError ? err.message : 'Historique indisponible.';
        if (!alive) return;
        setLoadError(message);
        onErrorRef.current(message); // refus nommé serveur remonté tel quel (403 propriétaire inclus).
      });
    return () => { alive = false; };
  }, [boardId]);

  /** Confirmation → POST de restauration ; succès = navigation déléguée à l'appelant. */
  async function confirmRestore() {
    if (!pendingRestore || restoring) return; // garde anti double-clic — un seul board par confirmation.
    setRestoring(true);
    try {
      const board = await api.restoreVersion(pendingRestore.id);
      onRestored(board.id);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Restauration impossible.');
      setPendingRestore(null);
    } finally {
      setRestoring(false);
    }
  }

  return (
    <>
      {/* Couche clic-hors — même sort que le scrim du menu ⋮ / du picker vignette. */}
      <div className="versions-scrim" aria-hidden="true" onClick={onClose} />
      <section
        className="pill-floating versions-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Historique du tableau"
        data-versions-modal=""
      >
        <header className="versions-header">
          <strong>Historique</strong>
          <button type="button" data-board-pill="" data-versions-close="" aria-label="Fermer l’historique" onClick={onClose}>
            ✕
          </button>
        </header>

        {loadError && <p className="muted">{loadError}</p>}
        {!loadError && versions === null && <p className="muted">Chargement…</p>}
        {!loadError && versions !== null && versions.length === 0 && (
          <p className="muted">Aucune version disponible — le tableau est capturé automatiquement chaque heure et à la sortie du dernier membre.</p>
        )}

        {versions && versions.length > 0 && (
          <ul className="versions-list">
            {versions.map((version) => (
              <li key={version.id} data-version-id={version.id}>
                <div className="versions-row-text">
                  {/* REQ-03 : date et heure ; le trigger reste une métadonnée discrète. */}
                  <span>{formatVersionWhen(version.capturedAt)}</span>
                  <span className="muted">{TRIGGER_LABELS[version.trigger] ?? version.trigger}</span>
                </div>
                {pendingRestore?.id === version.id ? (
                  <button type="button" data-board-pill="" onClick={() => setPendingRestore(null)}>
                    Annuler la sélection
                  </button>
                ) : (
                  <button
                    type="button"
                    data-board-pill=""
                    data-restore-version={version.id}
                    disabled={restoring || pendingRestore !== null}
                    onClick={() => setPendingRestore(version)}
                  >
                    Restaurer
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Confirmation AVANT création du board — second clic explicite, jamais muette. */}
        {pendingRestore && (
          <footer className="versions-confirm" data-versions-confirm-bar="">
            <p>Créer un nouveau tableau reprenant l’état capturé le {formatVersionWhen(pendingRestore.capturedAt)} ? Le tableau actuel reste inchangé.</p>
            <div className="versions-confirm-actions">
              <button type="button" data-board-pill="" onClick={() => setPendingRestore(null)}>Annuler</button>
              <button type="button" data-board-pill="" data-versions-confirm="" disabled={restoring} onClick={() => void confirmRestore()}>
                {restoring ? 'Restauration…' : 'Restaurer dans un nouveau tableau'}
              </button>
            </div>
          </footer>
        )}
      </section>
    </>
  );
}