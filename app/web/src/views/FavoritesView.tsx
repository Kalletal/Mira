import { useEffect, useMemo, useState } from 'react';
import { ApiError, api, type Board } from '../api';
import { BoardsTable } from '../components/BoardsTable';
import { BoardTiles } from '../components/BoardTiles';
import { NavDrawer } from '../components/NavDrawer';

/** Story S11 (REQ-34/REQ-35) — page « Favoris » : destination de l'étoile des récents et de la
 *  nouvelle entrée du drawer. Renégociation demandeur 2026-12-12 : parité avec le tableau Miro
 *  (capture miro-page-favoris) — EN-TÊTES DE COLONNES TOUJOURS VISIBLES, état vide en dessous, et
 *  SÉLECTEUR liste/tuiles sur cette page aussi (les tuiles vivent dans BoardTiles partagé). */

interface Props {
  pseudo: string;
  /** E01 gouvernance — habille l'entrée « Paramètres » du drawer ; masquage décoratif, la garde
   *  dure reste côté serveur roleGate (INV-1), exactement comme sur HomeView. */
  isAdmin?: boolean;
  onOpenSettings: () => void;
  onLogout: () => void | Promise<void>;
}

/** Clé du mode d'affichage de CETTE page — préférence indépendante de celle des récents
 *  (`mira.home.view-mode`) : pas de surprise croisée entre les deux surfaces. */
const VIEW_MODE_KEY = 'mira.favorites.view-mode';

function readViewMode(): 'list' | 'grid' {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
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
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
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

  function toggleViewMode() {
    setViewMode((mode) => {
      const next = mode === 'list' ? 'grid' : 'list';
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, next);
      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
      return next;
    });
  }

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
        {/* Titre + sélecteur liste/tuiles — même rangée que le header des récents Miro ; les icônes
            et aria-pressed reprennent EXACTEMENT le bouton .view-toggle de HomeView (même habillage). */}
        <div className="favorites-header">
          {/* Titre de page — police UI 600 comme les titres auth ; le serif reste réservé à l'accueil et
              à l'écran vide (DESIGN.md Typography), et la capture Miro ne porte pas de titre éditorial. */}
          <h1 className="favorites-title">Favoris</h1>
          <button
            type="button"
            className="view-toggle"
            onClick={toggleViewMode}
            aria-pressed={viewMode === 'grid'}
            aria-label="Basculer entre la vue liste et la vue tuiles des favoris"
            title="Affichage : liste / tuiles"
          >
            {viewMode === 'list' ? (
              /* icône grille */
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" rx="1" />
                <rect x="9" y="2" width="5" height="5" rx="1" />
                <rect x="2" y="9" width="5" height="5" rx="1" />
                <rect x="9" y="9" width="5" height="5" rx="1" />
              </svg>
            ) : (
              /* icône liste */
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M5 4h9M5 8h9M5 12h9" />
                <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
                <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
                <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
              </svg>
            )}
          </button>
        </div>

        {/* BRD-1 — échec nommé sur la page (motif récents S8 : message dans le flux, jamais muet). */}
        {loadError && <p className="error">{loadError}</p>}

        {/* Chargement — squelettes sobres calibrés sur le mode affiché (même gabarit que l'accueil S9) ;
            décoratif, masqué aux lecteurs d'écran. */}
        {boards === null && !loadError && (
          <ul className={viewMode === 'grid' ? 'recent-grid home-skeleton' : 'board-list board-rows home-skeleton'} aria-hidden="true">
            {[0, 1, 2, 3].map((row) => (
              viewMode === 'grid' ? (
                <li key={row}>
                  <div className="recent-tile">
                    <span className="skeleton skeleton-thumb" />
                    <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                    <span className="skeleton skeleton-bar meta" />
                  </div>
                </li>
              ) : (
                <li key={row} className="board-row">
                  <span className="skeleton skeleton-dot" />
                  <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                  <span className="skeleton skeleton-meta" />
                </li>
              )
            ))}
          </ul>
        )}

        {/* REQ-35 — vue LISTE : les en-têtes Nom · Dernière ouverture · Propriétaire restent TOUJOURS
            affichés, y compris sans favori (parité capture Miro) ; BoardsTable rend sa structure même
            à vide. Les gestes vivent dans BoardsTable réutilisé TEL QUEL. */}
        {viewMode === 'list' && boards !== null && !loadError && (
          <BoardsTable
            boards={favorites}
            onRename={(boardId, name) => renameFromRows(boardId, name)}
            onDelete={(boardId) => deleteBoardRow(boardId)}
            onToggleFavorite={(boardId, favorited) => toggleFavoriteRow(boardId, favorited)}
            notify={showTopNote}
          />
        )}

        {/* REQ-35 — vue TUILES : mêmes tuiles que les récents (BoardTiles partagé, menu ⋮ de vignette
            inclus) ; rien à rendre si la liste est vide — l'état vide prend le relais en dessous. */}
        {viewMode === 'grid' && boards !== null && !loadError && favorites.length > 0 && (
          <BoardTiles
            boards={favorites}
            onThumbnailPatched={(boardId, thumbnail) => setBoards((list) => (list ? list.map((b) => (b.id === boardId ? { ...b, thumbnail } : b)) : list))}
          />
        )}

        {/* REQ-35 vide — message MOT POUR MOT conforme à la capture Miro, centré sous les en-têtes. */}
        {boards !== null && !loadError && favorites.length === 0 && (
          <p className="favorites-empty">Vous n&apos;avez pas encore de tableaux favoris.</p>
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