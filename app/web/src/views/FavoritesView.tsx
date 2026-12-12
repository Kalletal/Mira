import { useEffect, useMemo, useState } from 'react';
import { ApiError, api, type Board } from '../api';
import { BoardsTable } from '../components/BoardsTable';
import { NavDrawer } from '../components/NavDrawer';

/** Story S11 (REQ-34/REQ-35) — page « Favoris » : destination de l'étoile des récents et de la
 *  nouvelle entrée du drawer. Périmètre VOLONTAIREMENT borné : titre + tableau / état vide — ni
 *  salutation, ni recherche, ni tuiles (plan : hors périmètre). La page monte le NavDrawer FIXE
 *  comme l'accueil (page de navigation, pas surface board) ; les gestes de ligne vivent dans
 *  BoardsTable réutilisé tel quel (l'étoile dé-favorise, le menu ⋮ et les modals sont partagés). */

interface Props {
  pseudo: string;
  /** E01 gouvernance — habille l'entrée « Paramètres » du drawer ; masquage décoratif, la garde
   *  dure reste côté serveur roleGate (INV-1), exactement comme sur HomeView. */
  isAdmin?: boolean;
  onOpenSettings: () => void;
  onLogout: () => void | Promise<void>;
}

/** Toast HAUT-de-fenêtre — même sort que celui des récents S10 (« Lien copié » en haut, refus INV-2
 *  nommés). Version compacte dupliquée depuis HomeView (Design Notes du plan : BoardsTable reste
 *  l'unique source du comportement de ligne ; un hook partagé refactoriserait du code S10 testé
 *  pour un gain nul à cette échelle — répétition assumée et bornée). */
function useTopNote() {
  const [topNote, setTopNote] = useState<{ message: string; error?: boolean } | null>(null);
  function show(message: string, error = false) {
    setTopNote({ message, error });
    window.setTimeout(() => setTopNote((current) => (current?.message === message ? null : current)), 5000);
  }
  return { topNote, show };
}

export function FavoritesView({ pseudo, isAdmin = false, onOpenSettings, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { topNote, show: showTopNote } = useTopNote();

  // ---------- Gestes de ligne — copie compacte du motif HomeView (INV-2 : refus nommé + retour exact) ----------

  /** Renommage depuis la ligne : PATCH serveur puis nouveau nom affiché ; refus nommé → toast INV-2
   *  et l'ancien nom tient déjà (pas de mise à jour optimiste). La promise rejette pour que
   *  BoardsTable garde sa fenêtre ouverte (riposter ou annuler) — contrat partagé S10. */
  async function renameFromRows(boardId: string, name: string): Promise<void> {
    try {
      const renamed = await api.renameBoard(boardId, name);
      setBoards((list) => list ? list.map((board) => board.id === boardId
        ? { ...board, name: renamed.name, updatedAt: renamed.updatedAt }
        : board) : list);
    } catch (err) {
      showTopNote(err instanceof ApiError ? err.message : 'Renommage impossible.', true);
      throw err; // BoardsTable garde sa fenêtre ouverte pour riposter ou annuler.
    }
  }

  /** Suppression définitive via la ligne Favoris : au succès le board quitte l'état local (et donc
   *  la page) ; refus nommé → toast INV-2, confirmation ouverte pour riposter ou Annuler. */
  async function deleteBoardRow(boardId: string): Promise<void> {
    try {
      await api.deleteBoard(boardId);
      setBoards((list) => list ? list.filter((board) => board.id !== boardId) : list);
    } catch (err) {
      showTopNote(err instanceof ApiError ? err.message : 'Suppression du tableau impossible.', true);
      throw err; // Refus → confirmation ouverte pour riposter ou Annuler.
    }
  }

  /** REQ-33 Favoris — dé-favoriser depuis la page : l'optimisme porte sur `favorited`, donc le
   *  filtre ci-dessous retire aussitôt la ligne ; un refus serveur nommé (INV-2) restaure l'état
   *  EXACT précédent (la ligne revient) et le toast nomme le rejet. Persistance story S10 intacte :
   *  AUCUN changement de route favori côté serveur. */
  async function toggleFavoriteRow(boardId: string, favorited: boolean): Promise<void> {
    setBoards((list) => list ? list.map((board) => board.id === boardId ? { ...board, favorited } : board) : list);
    try {
      await api.setFavorite(boardId, favorited);
    } catch (err) {
      // Rollback EXACT de l'état précédent (INV-2) — le refus nommé du serveur s'affiche tel quel.
      setBoards((list) => list ? list.map((board) => board.id === boardId ? { ...board, favorited: !favorited } : board) : list);
      showTopNote(err instanceof ApiError ? err.message : 'Bascule du favori impossible.', true);
    }
  }

  /** Chargement initial — même motif que les récents S8 : GET /api/boards (déjà peuplé de `favorited`
   *  et `ownerPseudo`) puis filtrage CLIENT (~20 tableaux par utilisateur ; aucun endpoint ajouté —
   *  même arbitrage que la recherche S8, Design Notes du plan). */
  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      // BRD-1 : un échec API est visible, jamais silencieux — message nommé sur la page (motif récents).
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  // SEULS boards dont le favori est actif côté serveur — REQ-35 littéral ; un dé-favorisage retire la
  // ligne sans rechargement, et si plus aucun favori l'état vide prend le relais (REQ-33 Favoris).
  const favorites = useMemo(() => (boards ?? []).filter((board) => board.favorited), [boards]);

  return (
    <div className="screen screen-home">
      {/* Panneau de navigation FIXE — miroir HomeView : page de navigation, pas surface board. */}
      <NavDrawer
        open
        permanent
        pseudo={pseudo}
        onLogout={onLogout}
        isAdmin={isAdmin}
        onOpenSettings={onOpenSettings}
      />

      {/* Coquilles réutilisables du plan (HomeView en référence) : gouttière page, largeur ~1200 px. */}
      <main className="home-main">
        {/* Titre de page — police UI 600 comme les titres auth ; le serif reste réservé à l'accueil et
            à l'écran vide (DESIGN.md Typography), et la capture Miro ne porte pas de titre éditorial. */}
        <h1 className="favorites-title">Favoris</h1>

        {/* BRD-1 — échec nommé sur la page (motif récents S8 : message dans le flux, jamais muet). */}
        {loadError && <p className="error">{loadError}</p>}

        {/* Chargement — squelettes sobres calibrés sur les lignes du tableau (même gabarit que l'accueil
            S9) ; décoratif, masqué aux lecteurs d'écran. */}
        {boards === null && !loadError && (
          <ul className="board-list board-rows home-skeleton" aria-hidden="true">
            {[0, 1, 2, 3].map((row) => (
              <li key={row} className="board-row">
                <span className="skeleton skeleton-dot" />
                <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                <span className="skeleton skeleton-meta" />
              </li>
            ))}
          </ul>
        )}

        {/* REQ-35 vide — message MOT POUR MOT conforme à la capture Miro, centré, aucun tableau. */}
        {boards !== null && !loadError && favorites.length === 0 && (
          <p className="favorites-empty">Vous n&apos;avez pas encore de tableaux favoris.</p>
        )}

        {/* REQ-35 — SEULS boards favorisés ; lignes, tri d'en-têtes, étoile, menu ⋮ et modals vivent
            dans BoardsTable réutilisé TEL QUEL (aucune retouche S10 — décision demandeur 2026-12-12). */}
        {boards !== null && !loadError && favorites.length > 0 && (
          <BoardsTable
            boards={favorites}
            onRename={(boardId, name) => renameFromRows(boardId, name)}
            onDelete={(boardId) => deleteBoardRow(boardId)}
            onToggleFavorite={(boardId, favorited) => toggleFavoriteRow(boardId, favorited)}
            notify={showTopNote}
          />
        )}
      </main>

      {/* S10 — toast HAUT-de-fenêtre des gestes de ligne (refus INV-2 nommés), même gabarit récents. */}
      {topNote && (
        <div className={`toast home-note toast--top${topNote.error ? ' error' : ''}`} role="status">
          {topNote.message}
        </div>
      )}
    </div>
  );
}
