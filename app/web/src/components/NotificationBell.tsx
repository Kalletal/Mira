import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

/**
 * E03/S3 (REQ-17b) — cloche de notifications in-app du board : icône + badge compteur rouge dans
 * le chrome ; clic → popover listant les non-lus (« {pseudo} vous a mentionné… ») avec « Tout
 * marquer comme lu ». Comportement Miro retenu par le demandeur (décision 2026-12-10).
 *
 * Repli sur le REST existant : compteur rechargé au montage et à l'ouverture du popover — pas de
 * motif WS dédié (hors contrat arch ; le live des épingles passe par comment.created, la cloche
 * n'a pas besoin d'être temps réel pour une équipe interne).
 */

interface NotificationItem {
  id: string;
  kind: 'mention';
  createdAt: string;
  actorPseudo: string;
  bodyExcerpt: string | null;
}

function IconBell() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9 a6 6 0 0 1 12 0 c0 5 2 6 2 6 H4 s2 -1 2 -6" />
      <path d="M10 18.5 a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

export function NotificationBell() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  function refresh(): void {
    api
      .listNotifications()
      .then((notifications) => setItems(notifications as NotificationItem[]))
      .catch(() => { /* session expirée ou serveur mort : la cloche reste muette, jamais bloquante. */ });
  }

  useEffect(refresh, []);

  function toggle(event: React.MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    const next = !open;
    setOpen(next);
    if (next) refresh(); // liste fraîche à chaque ouverture — le badge seul ne suffit pas.
  }

  /** Échap ferme avec restitution du focus au déclencheur (pattern menu ⋮). Le clic-hors passe
   *  PAR LE SCRIM SEUL (revue quick S3 finding 1) : un listener window pointerdown capturait les
   *  clics INTERNES — « Tout marquer comme lu » se faisait démonter avant son click ; le scrim
   *  .board-menu-scrim fixed inset:0 du repo fait le même travail sans cette menace. */
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); triggerRef.current?.focus(); }
    }
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  async function markAllRead(): Promise<void> {
    try {
      await api.markAllNotificationsRead();
      setItems([]); // compteur retombe à lu — le serveur fait foi au prochain refresh.
    } catch {
      // Échec réseau : la liste reste ouverte telle quelle ; jamais de faux « tout lu ».
    }
  }

  return (
    <div className="bell-slot">
      <button
        type="button"
        ref={triggerRef}
        data-board-pill
        className="board-bell"
        aria-label={items.length > 0 ? `Notifications — ${items.length} non-lu${items.length > 1 ? 's' : ''}` : 'Notifications'}
        aria-expanded={open}
        onClick={toggle}
      >
        <IconBell />
        {items.length > 0 && <span className="bell-badge" aria-hidden>{items.length}</span>}
      </button>

      {open && (
        <>
          {/* Clic-hors : le scrim pleine page du repo — même sort que le menu ⋮ (revue quick finding 1). */}
          <div className="board-menu-scrim" aria-hidden onClick={() => setOpen(false)} />
          <div className="pill-floating bell-popover" role="group" aria-label="Notifications non lues">
            <p className="bell-title">Notifications</p>
            {items.length === 0 ? (
              <p className="bell-empty muted">Aucune notification non lue.</p>
            ) : (
              <>
                <ul className="bell-list">
                  {items.map((item) => (
                    <li key={item.id} className="bell-item">
                      {/* L'acteur est porté par la ligne serveur : le nom survit même si le fil a été supprimé. */}
                      <span>{item.actorPseudo} vous a mentionné</span>
                      {item.bodyExcerpt && <em className="bell-excerpt muted">« {item.bodyExcerpt} »</em>}
                    </li>
                  ))}
                </ul>
                <button type="button" data-board-pill onClick={() => void markAllRead()}>Tout marquer comme lu</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}