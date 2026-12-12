import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Board } from '../api';

/** Story « lignes des récents » (REQ-26…REQ-36) — tableau des récents de l'accueil Miro :
 *  en-têtes triables au clic (inversion au reclique), ligne = pastille + nom · Dernière ouverture ·
 *  Propriétaire, contrôles fin-de-ligne étoile favori (REQ-33) + menu ⋮ cinq entrées (REQ-28),
 *  révélés par survol / focus clavier de la ligne (REQ-36). Trois modals — renommer (REQ-29),
 *  détails avec crayon (REQ-30), suppression confirmée (REQ-32) — répliquent le piège Tab/Échap
 *  de SettingsDialog. Exporté dès maintenant : la story 11 (page Favoris) réutilise ligne + ⋮ +
 *  modals + étoile tel quel (Design Notes du plan). */

/** Focusables d'une fenêtre — même discipline que SettingsDialog / NavDrawer (revues quick S2). */
const FOCUSABLE_SELECTOR = 'button:not([disabled]), a[href], input, select, textarea';

type SortKey = 'name' | 'lastOpenedAt' | 'ownerPseudo';
type SortDir = 'asc' | 'desc';

interface DialogState {
  kind: 'rename' | 'details' | 'delete';
  boardId: string;
}

export interface BoardsTableProps {
  /** Lignes DÉJÀ filtrées par la recherche de la vue ; l'ordre reçu est l'ordre serveur
   *  (activité décroissante) — le tri d'en-tête n'est qu'un réordonnancement client (REQ-27). */
  boards: Board[];
  /** Renommage via la vue : PATCH serveur puis état local mis à jour ; rejet APRÈS toast nommé.
   *  Rejeter garde la fenêtre ouverte — aucun geste n'est persisté, l'ancien nom tient (INV-2). */
  onRename(boardId: string, name: string): Promise<void>;
  /** Suppression définitive via la vue : la ligne quitte l'état local au succès ; le refus nommé
   *  est déjà toasté par la vue et rejette ici pour garder la confirmation ouverte (INV-2). */
  onDelete(boardId: string): Promise<void>;
  /** Bascule favori (REQ-33) : optimisme visuel, toast nommé du refus ET rollback d'état vivent
   *  dans la vue — l'étoile ici n'est qu'un miroir de board.favorited ; le promis rejecte ou non,
   *  l'affichage suit toujours l'état local (INV-2). */
  onToggleFavorite(boardId: string, favorited: boolean): Promise<void>;
  /** Toast haut-de-fenêtre émis par la vue (« Lien copié », refus INV-2 nommés). */
  notify(message: string, error?: boolean): void;
}

/** Chaîne d'activité du board — même repli que le tri serveur de GET /api/boards :
 *  dernière ouverture, sinon modification, sinon création. Les tableaux jamais touchés avant la
 *  migration S8 n'ont aucune date ; null = jamais ouvert ni modifié. */
function activityIso(board: Board): string | null {
  return board.lastOpenedAt ?? board.updatedAt ?? board.createdAt;
}

/** Libellé de la colonne « Dernière ouverture » — calqué sur le tableau Miro des captures
 *  2026-12-12 : jour courant/hier en mots, sinon date courte FR. Vide si aucune activité. */
function formatOpened(board: Board): string {
  const iso = activityIso(board);
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, now)) return "Aujourd'hui";
  if (sameDay(date, yesterday)) return 'Hier';
  return date.toLocaleDateString('fr-FR', { dateStyle: 'short' });
}

/** Date longue FR (« 3 novembre 2026 ») du modal Détails — tiret si la donnée manque. */
function formatLong(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { dateStyle: 'long' });
}

export function BoardsTable({ boards, onRename, onDelete, onToggleFavorite, notify }: BoardsTableProps) {
  /** Tri client (Design Notes du plan — les ~20 tableaux sont déjà chargés côté client) : null =
   *  ordre serveur initial ; premier clic sur une colonne = croissant, reclique = inversé. */
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  /** Menu ⋮ de la ligne ouverte — positionné FIXED sous son déclencheur (coordonnées mesurées au clic). */
  const [menuBoardId, setMenuBoardId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  /** Rectangle du déclencheur ⋮ ouvert et nœud du popover — la bascule vers le haut se mesure
   *  sur eux après rendu (effet de placement plus bas). */
  const menuAnchorRef = useRef<DOMRect | null>(null);
  const menuPopRef = useRef<HTMLDivElement | null>(null);

  /** Fenêtre ouverte — un seul dialogue à la fois. returnFocusRef porte l'id de la ligne d'origine :
   *  toute fermeture (menu OU fenêtre) restitue le focus au bouton ⋮ de cette ligne (REQ-28). */
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const returnFocusRef = useRef<string | null>(null);

  /** Déclencheurs ⋮ par board — cibles de la restitution de focus. */
  const menuButtons = useRef(new Map<string, HTMLButtonElement>());

  function openMenu(board: Board, button: HTMLButtonElement) {
    // Bascule ⋮ : refermer l'échappée ouverte la referme sur SON déclencheur.
    if (menuBoardId === board.id) { closeMenu(true); return; }
    const rect = button.getBoundingClientRect();
    menuAnchorRef.current = rect; // ancre de la bascule vers le haut (effet de placement).
    const width = 260; // largeur plancher du menu — clamp viewport inclus.
    setMenuPos({
      top: rect.bottom + 8, // ouverture vers le BAS par défaut ; l'effet de placement corrige si la place manque.
      left: Math.max(8, Math.min(rect.right - width + 24, window.innerWidth - width - 8)),
    });
    returnFocusRef.current = board.id; // toute fermeture ultérieure (menu OU fenêtre) rend le focus ici.
    setMenuBoardId(board.id);
  }

  function closeMenu(restoreFocus: boolean) {
    const target = restoreFocus ? menuButtons.current.get(returnFocusRef.current ?? '') : undefined;
    setMenuBoardId(null);
    if (target?.isConnected) target.focus(); // ligne déjà partie → déclencheur absent, pas de focus volé.
  }

  /** Échap ferme l'échappée ⋮ et rend le focus à son bouton — les fenêtres modales piègent déjà
   *  leurs propres touches (voir BoardDialog), donc aucun piège concurrent ici. */
  useEffect(() => {
    if (!menuBoardId) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      closeMenu(true);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [menuBoardId]);

  /** Placement final du menu ⋮ : ouvert vers le BAS par défaut, il bascule VERS LE HAUT quand la
   *  place sous le déclencheur est trop courte pour afficher le menu entier (demandeur 2026-12-12 —
   *  les lignes du bas de page étaient rognées). La hauteur réelle est mesurée après rendu et avant
   *  peinture (useLayoutEffect), donc jamais d'image saccadée ; si aucune des deux directions ne
   *  suffit, le menu reste clampé dans le viewport et fermentable par Échap / clic-hors. */
  useLayoutEffect(() => {
    if (!menuBoardId) return;
    const anchor = menuAnchorRef.current;
    const node = menuPopRef.current;
    if (!anchor || !node) return;
    const height = node.offsetHeight;
    const below = window.innerHeight - anchor.bottom - 8;
    const enoughAbove = anchor.top >= height + 8;
    const top = below >= height
      ? Math.min(anchor.bottom + 8, Math.max(8, window.innerHeight - height - 8)) // vers le bas (clampé si débord)
      : enoughAbove
        ? Math.max(8, anchor.top - 8 - height) // vers le haut — toute la hauteur tient au-dessus du déclencheur
        : Math.min(anchor.bottom + 8, Math.max(8, window.innerHeight - height - 8)); // ni l'un ni l'autre : bas clampé
    setMenuPos((pos) => (pos.top === top ? pos : { ...pos, top }));
  }, [menuBoardId]);

  function openDialog(kind: DialogState['kind'], boardId: string) {
    setMenuBoardId(null); // l'action partie du menu referme le menu — la fenêtre prend le relais.
    returnFocusRef.current = boardId;
    setDialog({ kind, boardId });
  }

  function closeDialog() {
    const target = menuButtons.current.get(returnFocusRef.current ?? '');
    setDialog(null);
    if (target?.isConnected) target.focus(); // ligne supprimée → déclencheur absent : pas de focus volé.
  }

  /** REQ-31 — presse-papier sur l'URL hash du board ; succès nommé « Lien copié », refus nommé
   *  en toast haut (INV-2). Le message d'échec est local (l'API clipboard ne nomme rien). */
  async function copyLink(board: Board) {
    const url = `${window.location.origin}${window.location.pathname}#/board/${encodeURIComponent(board.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Lien copié');
    } catch {
      notify('Impossible de copier le lien dans le presse-papier.', true);
    }
  }

  /** REQ-27 — clic en-tête : la colonne passe au tri croissant ; reclique = ordre inversé. */
  function toggleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
      return;
    }
    setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
  }

  const rows = useMemo(() => {
    if (!sortKey) return boards; // ordre initial = activité décroissante serveur.
    const sign = sortDir === 'asc' ? 1 : -1;
    return [...boards].sort((a, b) => {
      let result: number;
      if (sortKey === 'lastOpenedAt') {
        // Chaîne d'activité complète (repli serveur) ; une date absente trie avant les dates.
        const ta = activityIso(a);
        const tb = activityIso(b);
        result = !ta && !tb ? 0 : !ta ? -1 : !tb ? 1 : Date.parse(ta) - Date.parse(tb);
      } else {
        const va = sortKey === 'name' ? a.name : (a.ownerPseudo ?? '');
        const vb = sortKey === 'name' ? b.name : (b.ownerPseudo ?? '');
        result = va.localeCompare(vb, 'fr');
      }
      // Égalité parfaite : ordre serveur en repli stable (même tie-break que le ORDER BY serveur).
      return result !== 0 ? sign * result : boards.indexOf(a) - boards.indexOf(b);
    });
  }, [boards, sortKey, sortDir]);

  const board = dialog ? boards.find((candidate) => candidate.id === dialog.boardId) ?? null : null;

  return (
    <>
      <table className="boards-table">
        <thead>
          <tr>
            {([
              ['name', 'Nom'],
              ['lastOpenedAt', 'Dernière ouverture'],
              ['ownerPseudo', 'Propriétaire'],
            ] as [SortKey, string][]).map(([key, label]) => (
              <th
                key={key}
                aria-sort={sortKey === key ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                className={sortKey === key ? 'is-sorted' : undefined}
              >
                {/* Le tri est un bouton texte-discret — data-board-ctl l'exclut du habillage
                    « bouton standard » global (styles.css), même discipline que [data-nav-drawer]. */}
                <button type="button" className="boards-sort-btn" data-board-ctl onClick={() => toggleSort(key)}>
                  {label}
                  {/* Flèche de sens uniquement sur la colonne triée — affordance REQ-27. */}
                  {sortKey === key && (
                    <span aria-hidden="true">{sortDir === 'asc' ? ' ▲' : ' ▼'}</span>
                  )}
                </button>
              </th>
            ))}
            {/* Colonne des contrôles fin-de-ligne (étoile + ⋮) — en-tête muet pour lecteurs d'écran. */}
            <th className="boards-col-actions"><span className="sr-only">Actions sur le tableau</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((rowBoard) => (
            <tr
              key={rowBoard.id}
              className="boards-row"
              /* Le clic PORTANTE ouvre le board comme la ligne-lien story 8 — les contrôles internes
                 coupent la propagation, et l'ancre du nom porte déjà le geste clavier/souris. */
              onClick={() => { window.location.hash = `#/board/${encodeURIComponent(rowBoard.id)}`; }}
            >
              <td className="boards-col-name">
                {/* Même gabarit que la ligne story 8 : pastille couleur + nom ellipsé (title au survol). */}
                <a href={`#/board/${encodeURIComponent(rowBoard.id)}`} className="board-name" title={rowBoard.name}>
                  <span
                    className="board-dot"
                    style={{ background: rowBoard.color ?? 'var(--color-line)' }}
                    aria-hidden="true"
                  />
                  {/* Libellé propre pour l'ellipsis quand la colonne tronque (revue n°6). */}
                  <span className="boards-row-name-label">{rowBoard.name}</span>
                </a>
              </td>
              <td className="boards-col-date muted">{formatOpened(rowBoard)}</td>
              <td className="boards-col-owner muted">
                {/* REQ-26 — pseudo du créateur tel que le serveur l'expose ; les récents n'étant
                    visibles que par leur créateur, la colonne affiche ce pseudo ('—' si absent). */}
                {rowBoard.ownerPseudo || '—'}
              </td>
              <td className="boards-col-actions">
                {/* REQ-36 — contrôles masqués (opacité) hors survol/focus de la ligne : restant
                    tabulables, le Tab les révèle via :focus-within et garde le menu utilisable. */}
                <span className="row-controls" onClick={(event) => event.stopPropagation()}>
                  <button
                    type="button"
                    data-board-ctl
                    className={`board-fav-btn${rowBoard.favorited ? ' is-on' : ''}`}
                    aria-pressed={Boolean(rowBoard.favorited)}
                    aria-label={rowBoard.favorited
                      ? `Retirer ${rowBoard.name} des favoris`
                      : `Ajouter ${rowBoard.name} aux favoris`}
                    title={rowBoard.favorited ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                    onClick={() => void onToggleFavorite(rowBoard.id, !rowBoard.favorited)}
                  >
                    {/* Étoile pleine/vide — remplissage piloté par la classe .is-on + currentColor. */}
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 2.5l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17.3l-6 3.3 1.3-6.6L2.4 9.4l6.7-.8z"
                        fill={rowBoard.favorited ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    data-board-ctl
                    className={`board-row-menu-btn${menuBoardId === rowBoard.id ? ' is-open' : ''}`}
                    ref={(element) => {
                      if (element) menuButtons.current.set(rowBoard.id, element);
                      else menuButtons.current.delete(rowBoard.id);
                    }}
                    aria-label={`Options du tableau ${rowBoard.name}`}
                    aria-expanded={menuBoardId === rowBoard.id}
                    onClick={(event) => openMenu(rowBoard, event.currentTarget)}
                  >
                    ⋮
                  </button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Menu ⋮ de ligne (REQ-28) — cinq entrées dans l'ordre FIGÉ du ticket ; la couche clic-hors
          transparente referme et rend le focus au bouton ⋮ (calque du scrim CanvasBoard). */}
      {menuBoardId && (() => {
        const rowBoard = boards.find((candidate) => candidate.id === menuBoardId);
        if (!rowBoard) return null; // ligne déjà partie : la fermeture aura lieu sans déclencheur.
        return (
          <>
            <div className="boards-scrim boards-menu-scrim" aria-hidden="true" onClick={() => closeMenu(true)} />
            {/* position FIXED aux coordonnées mesurées au clic — le menu domine table ET modals. */}
            <div
              ref={menuPopRef}
              className="pill-floating boards-row-pop"
              role="group"
              aria-label={`Options du tableau ${rowBoard.name}`}
              style={{ top: menuPos.top, left: menuPos.left }}
              onClick={(event) => event.stopPropagation()}
            >
              <button type="button" data-board-ctl onClick={() => { closeMenu(false); window.open(`${window.location.origin}${window.location.pathname}#/board/${encodeURIComponent(rowBoard.id)}`, '_blank', 'noopener'); }}>
                Ouvrir dans un nouvel onglet
              </button>
              <button type="button" data-board-ctl onClick={() => openDialog('rename', rowBoard.id)}>Renommer</button>
              <button type="button" data-board-ctl onClick={() => openDialog('details', rowBoard.id)}>Détails du tableau</button>
              <button type="button" data-board-ctl onClick={() => { closeMenu(false); void copyLink(rowBoard); }}>Copier le lien du tableau</button>
              <div className="boards-pop-sep" aria-hidden="true" />
              {/* Supprimer en rouge danger — geste destructeur nommé (même sort que la barre d'actions E02). */}
              <button type="button" data-board-ctl className="is-danger" onClick={() => openDialog('delete', rowBoard.id)}>Supprimer</button>
            </div>
          </>
        );
      })()}

      {/* REQ-32 — confirmation irréversible : nom en gras, phrase FIGÉE du ticket, bouton rouge plein.
          Annuler (la croix et le clic-hors font le même sort) ne supprime RIEN (REQ-32 « Annuler »). */}
      {dialog?.kind === 'delete' && board && (
        <BoardDialog label="Supprimer le tableau ?" onClose={closeDialog}>
          <p className="boards-dialog-text">
            Le tableau <strong>{board.name}</strong> et tous ses éléments seront supprimés.
          </p>
          <p className="boards-dialog-text muted boards-dialog-irreversible">Cette action est irréversible.</p>
          <div className="boards-dialog-actions">
            {/* Annuler reçoit le focus initial : un Entrée hasardeux ne détruit jamais un board. */}
            <button type="button" data-board-ctl autoFocus onClick={closeDialog}>Annuler</button>
            <button
              type="button"
              data-board-ctl
              className="boards-danger-btn"
              onClick={() => {
                void onDelete(board.id)
                  .then(closeDialog) // succès : la ligne a quitté l'état local ; focus restitué si possible.
                  .catch(() => undefined); // refus nommé déjà toasté — fenêtre ouverte pour riposter ou Annuler (INV-2).
              }}
            >
              Supprimer
            </button>
          </div>
        </BoardDialog>
      )}

      {/* REQ-30 — détails + crayon : Nom éditable au crayon, Propriétaire, dates. Le renommage abouti
          reflète le nouveau nom ICI même (l'état vit dans la vue qui re-render cette table). */}
      {dialog?.kind === 'details' && board && (
        <BoardDialog label="Détails du tableau" onClose={closeDialog}>
          <DetailsContent
            board={board}
            onSubmitRename={(name) => onRename(board.id, name)}
          />
        </BoardDialog>
      )}

      {/* REQ-29 — renommer : champ focussable, nom PRÉ-SÉLECTIONNÉ ; Enregistrer persiste via la vue. */}
      {dialog?.kind === 'rename' && board && (
        <BoardDialog label="Renommer le tableau" onClose={closeDialog}>
          <RenameForm
            initialName={board.name}
            inputId="boards-rename-input"
            /* Succès → la fenêtre se ferme ; Annuler est l'annulation REQ-29 sans rien persister. */
            onSubmit={(name) => onRename(board.id, name).then(closeDialog)}
            onCancelEdit={closeDialog}
          />
        </BoardDialog>
      )}
    </>
  );
}

/** Corps « Détails du tableau » (REQ-30) — Nom (crayon), Propriétaire, Date de création,
 *  Dernière modification. Le crayon ouvre l'édition inline du nom : Enregistrer passe par le même
 *  handler de renommage que REQ-29 ; en cas de succès la ligne ET ce modal affichent le nouveau nom,
 *  en cas de refus nommé (déjà toasté par la vue) l'ancien nom tient. */
function DetailsContent({ board, onSubmitRename }: { board: Board; onSubmitRename(name: string): Promise<void> }) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="boards-details">
      <div className="boards-detail-row">
        <span className="boards-detail-label">Nom</span>
        {editing ? (
          <RenameForm
            initialName={board.name}
            inputId={`boards-detail-rename-${board.id}`}
            inline // édition resserrée dans la fenêtre Détails — pas de gabarit modal complet.
            onSubmit={(name) => onSubmitRename(name).then(() => setEditing(false))}
            onCancelEdit={() => setEditing(false)}
          />
        ) : (
          <span className="boards-detail-value">
            {board.name}
            {/* Crayon → édition inline du nom (captures miro-modal-details-tableau 2026-12-12). */}
            <button
              type="button"
              data-board-ctl
              className="board-pencil-btn"
              aria-label={`Renommer ${board.name}`}
              title="Renommer"
              onClick={() => setEditing(true)}
            >
              ✎
            </button>
          </span>
        )}
      </div>
      <div className="boards-detail-row">
        <span className="boards-detail-label">Propriétaire</span>
        <span className="boards-detail-value">{board.ownerPseudo || '—'}</span>
      </div>
      <div className="boards-detail-row">
        <span className="boards-detail-label">Date de création</span>
        <span className="boards-detail-value">{formatLong(board.createdAt)}</span>
      </div>
      <div className="boards-detail-row">
        <span className="boards-detail-label">Dernière modification</span>
        <span className="boards-detail-value">{formatLong(board.updatedAt ?? board.createdAt)}</span>
      </div>
    </div>
  );
}

/** Fenêtre modale — piège clavier IDENTIQUE à SettingsDialog : keydown en phase captante avec
 *  stopPropagation (rien ne descend jamais derrière la fenêtre), Échap ferme, Tab confiné dans
 *  le panneau. Réplication assumée du motif plutôt qu'abstraction extraite (Design Notes). */
function BoardDialog({ label, onClose, children }: { label: string; onClose(): void; children: ReactNode }) {
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      event.stopPropagation(); // rien ne descend jamais pendant que la fenêtre est ouverte.
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panelRef.current.contains(active)) {
        event.preventDefault(); // jamais laisser sortir : ramène au début du panneau.
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <>
      {/* Couche clic-hors — même sort que le scrim du menu ⋮ / de SettingsDialog. */}
      <div className="boards-scrim" aria-hidden="true" onClick={onClose} />
      <section
        ref={panelRef as React.RefObject<HTMLElement>}
        tabIndex={-1}
        className="pill-floating boards-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <header className="boards-dialog-header">
          <strong>{label}</strong>
          <button type="button" data-board-ctl aria-label={`Fermer « ${label} »`} onClick={onClose}>✕</button>
        </header>
        {children}
      </section>
    </>
  );
}

/** Formulaire de renommage partagé : fenêtre REQ-29 et édition inline du modal Détails (REQ-30).
 *  Champ focussable + nom PRÉ-SÉLECTIONNÉ à l'ouverture ; Enregistrer charbon, Annuler discret.
 *  Refus serveur nommé déjà toasté par la vue : on LAISSE le champ ouvert pour riposter ou annuler
 *  — INV-2, aucun geste n'est persisté et l'ancien nom tient partout. */
function RenameForm({ initialName, inputId, inline = false, onSubmit, onCancelEdit }: {
  initialName: string;
  inputId: string;
  /** Gabarit resserré (édition inline du modal Détails) plutôt que pied de fenêtre complet. */
  inline?: boolean;
  onSubmit(name: string): Promise<void>;
  /** Annulation sans rien persister : fermeture de la fenêtre (REQ-29) ou repli de l'édition inline. */
  onCancelEdit?(): void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  // Le champ reçoit le focus à l'ouverture avec le nom PRÉ-SÉLECTIONNÉ (REQ-29).
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <form
      className={`boards-rename-form${inline ? ' is-inline' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return; // anti double-envoi pendant la course PATCH.
        setBusy(true);
        void onSubmit((inputRef.current?.value ?? '').trim())
          .catch(() => undefined) // refus nommé déjà toasté — champ conservé pour riposter.
          .finally(() => setBusy(false));
      }}
    >
      <label className="boards-dialog-label" htmlFor={inputId}>Nom du tableau</label>
      <input ref={inputRef} id={inputId} type="text" defaultValue={initialName} maxLength={200} disabled={busy} />
      <div className="boards-dialog-actions">
        {/* Un nom vide après trim part au serveur : le refus nommé « Le nom du board est requis. »
            remonte tel quel (toast de la vue) — validation unique côté contrat, pas de double garde. */}
        <button type="submit" data-board-ctl className="primary boards-rename-save" disabled={busy}>Enregistrer</button>
        {/* Annuler ne persiste RIEN (REQ-29 « annulation : modal fermé sans rien persister ») :
            en fenêtre, le parent ferme ; en inline, il replie l'édition sur place. */}
        <button type="button" data-board-ctl onClick={() => onCancelEdit?.()}>
          Annuler
        </button>
      </div>
    </form>
  );
}