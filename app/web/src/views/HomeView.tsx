import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ApiError, api, type Board } from '../api';
import { BoardsTable } from '../components/BoardsTable';
import { THUMBNAIL_CROP_SESSION_KEY, ThumbnailPicker } from '../components/ThumbnailPicker';
import { ZoneThumbArt } from '../components/ThumbnailArt';
import type { ThumbElement } from '../boardThumbArt';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS, WEEKLY_GRID_TEMPLATE_ID, templateElements } from '../templates';
import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../tileArt';

interface Props {
  pseudo: string;
  /** E01 gouvernance — rang du compte connecté ; l'entrée « Paramètres » ne s'affiche que pour
   *  un administrateur. Masquage décoratif : la garde dure reste côté serveur roleGate (INV-1). */
  isAdmin?: boolean;
  /** Ouverture de la fenêtre POPUP Paramètres — gérée par App, simplement relayée au drawer partagé. */
  onOpenSettings: () => void;
  onLogout: () => void | Promise<void>;
}

/** S8 — salutation dynamique calquée sur le dashboard Miro réel (REQ-18, décision 2026-12-10). */
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

const VIEW_MODE_KEY = 'mira.home.view-mode';

/** Même convention que le bouton « + » du drawer et la rail (décision demandeur 2026-12-09) — revue quick S8. */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

function readViewMode(): 'list' | 'grid' {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

/** Accueil Miro-like (S8, REQ-18…REQ-21) : salutation → recherche → « Commencer de zéro » → récents. */
export function HomeView({ pseudo, isAdmin = false, onOpenSettings, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
  // Garde anti double-clic de la création — même pattern que le « + » du drawer / rail (S8 revue).
  const [creating, setCreating] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // ---------- story-vignettes-personnalisees-miro + -emoji-recherche — vignette personnalisée (menu ⋮ des tuiles) ----------
  /** Échappée du bouton ⋮ ouverte sur CE board ; deux temps : le menu (« Modifier la vignette »,
   *  retour au défaut conditionnel), puis le sélecteur complet (#selecteur-vignette). */
  const [thumbMenuId, setThumbMenuId] = useState<string | null>(null);
  /** Board dont l'échappée affiche le SÉLECTEUR (et non le menu intermédiaire) — story emoji. */
  const [thumbPickerBoardId, setThumbPickerBoardId] = useState<string | null>(null);
  /** Board dont l'upload est en vol — une seule écriture à la fois, actions désactivées. */
  const [thumbBusyBoardId, setThumbBusyBoardId] = useState<string | null>(null);
  const [note, setNote] = useState<{ message: string; error?: boolean } | null>(null);
  /** Toast HAUT-de-fenêtre des gestes de ligne S10 (REQ-31 « Lien copié » en haut — le ticket prime
   *  sur l'entrée bas-centre de DESIGN.md ; refus INV-2 nommés) — canal séparé du toast bas vignette. */
  const [topNote, setTopNote] = useState<{ message: string; error?: boolean } | null>(null);
  /** Éléments chargés pour dessiner les vignettes de type zone (module pur boardThumbArt). */
  const [zoneElements, setZoneElements] = useState<Map<string, ThumbElement[]>>(new Map());
  const zoneFetchedRef = useRef<Set<string>>(new Set());

  /** Toast local — même pattern que CanvasBoard showToast (déliberément dupliqué : extraire un
   *  composant partagé toucherait le code E03 pour rien ; Design Notes du plan). */
  function showNote(message: string, error = false) {
    setNote({ message, error });
    window.setTimeout(() => setNote((current) => (current?.message === message ? null : current)), 5000);
  }

  /** Même sort que le toast bas — ancré haut-de-fenêtre pour les gestes des lignes S10. */
  function showTopNote(message: string, error = false) {
    setTopNote({ message, error });
    window.setTimeout(() => setTopNote((current) => (current?.message === message ? null : current)), 5000);
  }

  // Les vignettes zone ont besoin des éléments réels — un fetch par board à vignette zone, tenté une fois.
  useEffect(() => {
    if (!boards || viewMode !== 'grid') return;
    const pending = boards.filter((board) => board.thumbnail?.kind === 'zone' && !zoneFetchedRef.current.has(board.id));
    for (const board of pending) zoneFetchedRef.current.add(board.id); // tentative marquée même en échec : pas de boucle de retry.
    void Promise.all(
      pending.map(async (board) => {
        try {
          const els = await api.listElements(board.id);
          setZoneElements((prev) => new Map(prev).set(board.id, els));
        } catch { /* zone non representable : la tuile garde son illustration par défaut */ }
      }),
    );
  }, [boards, viewMode]);

  function patchBoardThumbnail(boardId: string, thumbnail: Board['thumbnail']) {
    setBoards((list) => (list ? list.map((board) => (board.id === boardId ? { ...board, thumbnail } : board)) : list));
  }

  /** REQ-06 — envoi de l'image validée côté client ; le refus serveur nommé s'affiche tel quel. */
  async function uploadThumbnailFor(board: Board, file: File) {
    if (thumbBusyBoardId) return; // un seul envoi à la fois.
    setThumbBusyBoardId(board.id);
    try {
      patchBoardThumbnail(board.id, await api.uploadThumbnailImage(board.id, file));
      showNote('Vignette mise à jour.');
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Upload impossible.', true);
    } finally {
      setThumbBusyBoardId(null);
    }
  }

  /** REQ-10 — retour immédiat sans dialogue ; l'illustration par défaut reprend la main. */
  async function resetThumbnailFor(boardId: string) {
    try {
      patchBoardThumbnail(boardId, await api.setThumbnailZone(boardId, null));
      showNote('Illustration par défaut rétablie.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Retour au défaut impossible.', true);
    }
  }

  /** story-vignette-emoji-recherche (REQ-05) — clic émoji du sélecteur : pose immédiate, toast
   *  « Vignette mise à jour. », échappée refermée ; refus serveur nommé → vignette inchangée. */
  async function setEmojiThumbnailFor(board: Board, file: string) {
    if (thumbBusyBoardId) return; // un seul envoi à la fois — même drapeau que l'upload frère : clics rapides ≠ PUT concurrents.
    setThumbBusyBoardId(board.id); // posé AVANT l'await ; grille désactivée via busy tant que le drapeau tient.
    try {
      patchBoardThumbnail(board.id, await api.setThumbnailEmoji(board.id, file));
      closeThumbMenu();
      showNote('Vignette mise à jour.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Vignette impossible.', true);
    } finally {
      setThumbBusyBoardId(null);
    }
  }

  /** Fermeture de l'échappée ⋮ dans ses deux temps — sélecteur ET menu intermédiaire. */
  function closeThumbMenu() {
    setThumbMenuId(null);
    setThumbPickerBoardId(null);
  }

  /** Point d'entrée carte (#flux-choix-zone) : drapeau session un-déclenchement puis navigation —
   *  hash-routes gelées, précédent FOCUS_SEARCH_SESSION_KEY. Le board s'ouvre en mode recadrage. */
  function chooseZoneFor(boardId: string) {
    try { window.sessionStorage.setItem(THUMBNAIL_CROP_SESSION_KEY, boardId); } catch { /* stockage indisponible : entrée manuelle possible depuis la barre du board */ }
    closeThumbMenu();
    window.location.hash = `#/board/${encodeURIComponent(boardId)}`;
  }

  // ---------- Story « lignes des récents » (S10, REQ-29/REQ-32/REQ-33) — gestes de ligne du tableau ----------

  /** REQ-29 — renommage depuis la ligne : PATCH serveur puis nouveau nom affiché sur la ligne ;
   *  rechargement inclus — le serveur persiste et GET /api/boards relit le même nom. Refus nommé →
   *  toast INV-2 et rien n'est persisté : l'ancien nom tient déjà (pas de mise à jour optimiste). */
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

  /** REQ-32 — suppression définitive (pas de corbeille) : la ligne quitte les récents au succès ;
   *  refus nommé → toast INV-2, ligne conservée. Le board supprimé rouvert par URL tombe sur la carte
   *  « Tableau introuvable. » existante (REQ-32 bis — aucun code à ajouter côté canvas). */
  async function deleteBoardRow(boardId: string): Promise<void> {
    try {
      await api.deleteBoard(boardId);
      setBoards((list) => list ? list.filter((board) => board.id !== boardId) : list);
    } catch (err) {
      showTopNote(err instanceof ApiError ? err.message : 'Suppression du tableau impossible.', true);
      throw err; // Refus → confirmation ouverte pour riposter ou Annuler.
    }
  }

  /** REQ-33 — bascule favori : optimisme visuel, puis refus nommé (INV-2) → l'étoile revient à son
   *  état précédent au millimètre et le toast nomme le rejet. Persistance par utilisateur côté serveur. */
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

  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
      searchRef.current?.focus();
    }
  }, []);

  // REQ-19 : « / » focuse la recherche hors zone de saisie, comme le Quick Search de Miro.
  useEffect(() => {
    function onKeydown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, []);

  // Filtrage client sur les tableaux chargés — tableaux seuls en v1 (décision 2026-12-09).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return boards ?? [];
    return (boards ?? []).filter((board) => board.name.toLowerCase().includes(needle));
  }, [boards, query]);

  function toggleViewMode() {
    setViewMode((mode) => {
      const next = mode === 'list' ? 'grid' : 'list';
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, next);
      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
      return next;
    });
  }

  /** REQ-20 — création d'un tableau vierge depuis le carrousel (ou l'écran vide), jamais muette. */
  async function createBlankBoard() {
    if (creating) return; // Pas de second POST pendant la création en cours — anti doublon.
    setCreating(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME);
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
    }
  }

  /** story-premier-lot-templates (REQ-02/REQ-04) — carte de template choisie depuis l'ACCUEIL :
   *  NOUVEAU board pré-rempli des éléments du template puis navigation (comportement dashboard Miro).
   *  Pose en séquence AVANT toute navigation — échec réseau : message nommé existant, pas de
   *  navigation fantôme. Le garde `creating` anti double-clic protège les deux chemins. */
  async function createBoardFromTemplate(templateId: string) {
    if (creating) return; // Pas de second POST pendant la création en cours — même garde que le vierge.
    setCreating(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME); // convention E01 inchangée.
      for (const element of templateElements(templateId) ?? []) {
        await api.createElement(board.id, {
          type: element.type,
          x: element.x,
          y: element.y,
          w: element.w ?? null,
          h: element.h ?? null,
          payload: element.payload,
        });
      }
      // Navigation seulement si le pré-remplissage du board a réussi de bout en bout.
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
    }
  }

  // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = filtered[0];
    if (first) window.location.hash = `#/board/${encodeURIComponent(first.id)}`;
  }

  return (
    <div className="screen screen-home">
      {/* Panneau de navigation FIXE (directive demandeur 2026-12-10) : plus de bouton ☰ —
          le menu est permanent, à sa place d'origine ; contenu et apparence inchangés. */}
      <NavDrawer
        open
        permanent
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
        isAdmin={isAdmin}
        onOpenSettings={onOpenSettings}
      />

      {/* Sections empilées DESIGN.md : salutation → recherche → carrousel → récents. */}
      <main className="home-main">
        {/* REQ-18 — moment éditorial unique : le serif ne parle qu'ici (et sur l'écran vide).
            Salutation REQ-18 SEULE en enfant direct de .home-main (décision demandeur 2026-12-12 :
            l'entrée « Paramètres » E01 vit dans le panneau latéral). PAS de wrapper flex ici — un
            conteneur space-between à enfant unique plaçait le titre à GAUCHE sur sa largeur de
            contenu et neutralisait text-align:center (régression « centrage sauté », 2ᵉ passe). */}
        <h1 className="home-greeting">{greetingFor(new Date())}, {pseudo}</h1>

        {/* BRD-1 : un échec API doit être visible, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* REQ-19 — recherche tableaux seuls ; « / » la focuse, Entrée ouvre le premier résultat. */}
        <div className="home-search">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Rechercher un tableau"
            aria-label="Rechercher un tableau"
          />
        </div>

        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01),
            puis le premier lot de templates internes (story-premier-lot-templates) — même module
            pur que le popover Modèles ②, donc même set dans le même ordre. */}
        <section className="home-section" aria-label="Commencer de zéro">
          <h2>Commencer de zéro</h2>
          <div className="template-carousel">
            {TEMPLATE_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                className="template-card"
                onClick={() => void (card.id === BLANK_TEMPLATE_ID ? createBlankBoard() : createBoardFromTemplate(card.id))}
              >
                {/* Vignettes template-card (DESIGN.md) — illustration SVG inline sobre pour la
                    grille, aperçu vierge partagé inchangé pour le canvas blanc. */}
                <span className="template-preview" aria-hidden="true">
                  {card.id === WEEKLY_GRID_TEMPLATE_ID && (
                    /* Dimensions intrinsèques EXPLICITES : un svg sans width/height vaut ~300×150 pour le
                       sizing intrinsèque — la carte eut débordé (bug vignette). Bornes CSS en filet. */
                    <svg className="template-thumb-grid" width={140} height={79} viewBox="0 0 140 79" fill="none" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((column) => (
                        <g key={column}>
                          <rect x={8 + column * 26} y={8} width={20} height={5} rx={1.5} fill="var(--color-ink-muted)" />
                          <rect x={8 + column * 26} y={17} width={20} height={54} rx={2} stroke="var(--color-line)" />
                        </g>
                      ))}
                    </svg>
                  )}
                </span>
                <span className="template-label">{card.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* REQ-21 — tableau des récents : Nom (+ pastille couleur), Dernière ouvert / modification,
            bascule liste/tuiles persistée (localStorage). */}
        <section className="home-section" aria-label="Revenir aux éléments récents">
          <div className="recent-header">
            <h2>Revenir aux éléments récents</h2>
            <button
              type="button"
              className="view-toggle"
              onClick={toggleViewMode}
              /* Nom stable + aria-pressed = état (le label d'action qui s'inverse contredisait
                 l'état déclaré — correctif S8) ; l'icône reste l'affordance du mode suivant. */
              aria-pressed={viewMode === 'grid'}
              aria-label="Basculer entre la vue liste et la vue tuiles des récents"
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

          {loadError && <p className="error">{loadError}</p>}
          {/* REQ-22 (S9) : skeletons sobres {colors.surface-sunken} calibrés sur les lignes du
              tableau récents — jamais de spinner seul ; salutation/recherche/carrousel restent
              déjà interactifs pendant le fetch. Décoratif : masqué aux lecteurs d'écran. */}
          {boards === null && !loadError && (
            /* Mode de vue persisté respecté (revue quick S9) : en tuiles, les silhouettes portent
               le gabarit .recent-tile complet — pas de saut au peuplement. */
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

          {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
          {boards !== null && boards.length === 0 && !query.trim() && (
            <div className="home-empty">
              <p className="home-empty-title">Rien pour l&apos;instant.</p>
              <button type="button" className="primary" onClick={() => void createBlankBoard()}>
                Créer un tableau vierge
              </button>
            </div>
          )}

          {/* 0 correspondance — la matrice REQ-19 s'applique quel que soit le total,
              y compris sur un compte vierge qui tape une requête. */}
          {boards !== null && !loadError && query.trim() && filtered.length === 0 && (
            <p className="muted recent-no-match">Aucun tableau ne correspond à « {query.trim()} ».</p>
          )}

          {/* Story « lignes des récents » (S10, REQ-26…REQ-36) : la vue LISTE est un tableau à
              en-têtes triables avec étoile favori et menu ⋮ par ligne — les gestes vivent dans
              BoardsTable ; bascule liste/tuiles, tuiles et clic ouvrant le board restent INTACTS.
              Le tri porte sur ce tableau déjà filtré (aucun endpoint de tri ajouté — Design Notes). */}
          {viewMode === 'list' && filtered.length > 0 && (
            <BoardsTable
              boards={filtered}
              onRename={(boardId, name) => renameFromRows(boardId, name)}
              onDelete={(boardId) => deleteBoardRow(boardId)}
              onToggleFavorite={(boardId, favorited) => toggleFavoriteRow(boardId, favorited)}
              notify={showTopNote}
            />
          )}

          {viewMode === 'grid' && filtered.length > 0 && (
            <ul className="recent-grid">
              {filtered.map((board) => {
                const updated = formatDay(board.updatedAt ?? board.createdAt);
                return (
                <li key={board.id}>
                  {/* Tuiles Miro-like (story-tuiles-recents-miro) : aperçu sobre + badge pastille
                      bas-gauche, pied nom puis « Mis à jour » — la liste vit dans BoardsTable. */}
                  <>
                    <a href={`#/board/${encodeURIComponent(board.id)}`} className="recent-tile">
                      {/* story-vignettes-personnalisees-miro (REQ-06/REQ-09) : la vignette personnalisée
                          REMPLACE l'illustration par défaut ; badge pastille conservé au-dessus. */}
                      <span className={`tile-thumb${board.thumbnail?.kind === 'emoji' ? ' tile-thumb--emoji' : ''}`} aria-hidden="true">
                        {board.thumbnail?.kind === 'image' ? (
                          <img className="tile-thumb-img" src={board.thumbnail.url} alt="" />
                        ) : board.thumbnail?.kind === 'zone' ? (
                          <ZoneThumbArt boardId={board.id} zone={board.thumbnail} elements={zoneElements.get(board.id) ?? []} />
                        ) : board.thumbnail?.kind === 'emoji' ? (
                          /* story-vignette-emoji-recherche (REQ-05) — visuel OpenMoji local centré
                             (~56 px) sur fond sunken, gabarit 16/9 de .tile-thumb intact. */
                          <img className="tile-thumb-emoji-img" src={`/openmoji/emoji/${board.thumbnail.file}`} alt="" />
                        ) : (
                          /* Aucune vignette : illustration par défaut colorée (story-illustrations-defaut-colorees). */
                          <TileThumbArt boardId={board.id} />
                        )}
                        <span className="tile-badge">
                          <span
                            className="board-dot"
                            style={{ background: board.color ?? 'var(--color-line)' }}
                          />
                        </span>
                      </span>
                      {/* title = nom lisible au survol quand l'ellipsis tronque (revue n°6) ;
                          ligne « Mis à jour » OMISE si la date manque — même comportement que
                          la liste, qui masque un champ vide plutôt que d'afficher « — » (n°5). */}
                      <span className="tile-name" title={board.name}>{board.name}</span>
                      {updated && <span className="tile-meta muted">Mis à jour&nbsp;: {updated}</span>}
                    </a>
                    {/* REQ-01 — menu ⋮ des tuiles : entrée « Choisir une zone » / « Uploader une image ».
                        Les récents sont par compte (GET /api/boards filtre user_id) : toutes les tuiles
                        affichées sont personnalisables ici ; le serveur revalidate l'écriture (REQ-12). */}
                    <button
                      type="button"
                      className="tile-thumb-btn"
                      aria-label={`Options de vignette pour ${board.name}`}
                      aria-expanded={thumbMenuId === board.id}
                      onClick={() => {
                        // Bascule ⋮ : l'échappée revient toujours à SON premier temps (le menu).
                        if (thumbMenuId === board.id) { closeThumbMenu(); return; }
                        setThumbPickerBoardId(null);
                        setThumbMenuId(board.id);
                      }}
                    >
                      ⋮
                    </button>
                    {thumbMenuId === board.id && (
                      <>
                        {/* Couche clic-hors — même sort que le scrim du menu tableau. */}
                        <div className="tile-thumb-scrim" aria-hidden="true" onClick={closeThumbMenu} />
                        <div className="tile-thumb-pop">
                          {thumbPickerBoardId === board.id ? (
                            /* Temps 2 — sélecteur unique du contrat #selecteur-vignette : emoji +
                               recherche FR ; les flux zone/upload vivent dans son pied. */
                            <ThumbnailPicker
                              thumbnail={board.thumbnail}
                              busy={thumbBusyBoardId === board.id}
                              onPickEmoji={(file) => void setEmojiThumbnailFor(board, file)}
                              onChooseZone={() => chooseZoneFor(board.id)}
                              onUploadFile={(file) => void uploadThumbnailFor(board, file)}
                              onReject={(message) => showNote(message, true)}
                              onReset={() => void resetThumbnailFor(board.id)}
                            />
                          ) : (
                            /* Temps 1 — menu ⋮ : « Modifier la vignette » ouvre le sélecteur ; le
                               retour au défaut reste conditionnel (contrat #etats-microcopy REQ-06).
                               Les récents sont par compte : tuiles toutes personnalisables ici. */
                            <div className="pill-floating thumb-menu" role="group" aria-label="Vignette du tableau">
                              <button type="button" onClick={() => setThumbPickerBoardId(board.id)}>
                                Modifier la vignette
                              </button>
                              {board.thumbnail && (
                                <>
                                  <div className="thumb-menu-sep" aria-hidden="true" />
                                  <button type="button" disabled={thumbBusyBoardId === board.id} onClick={() => void resetThumbnailFor(board.id)}>
                                    Revenir à l'illustration par défaut
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    </>
                </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* Toast local des actions vignette — copy du contrat #etats-microcopy ; refus en variante rouge. */}
      {note && (
        <div className={`toast home-note${note.error ? ' error' : ''}`} role="status">
          {note.message}
        </div>
      )}

      {/* S10 — toast HAUT-de-fenêtre des gestes de ligne (REQ-31 « Lien copié », refus INV-2 nommés)
          ; z-index au-dessus des fenêtres modales pour rester visible même fenêtre ouverte. */}
      {topNote && (
        <div className={`toast home-note toast--top${topNote.error ? ' error' : ''}`} role="status">
          {topNote.message}
        </div>
      )}
    </div>
  );
}

/** story-illustrations-defaut-colorees (REQ-01/REQ-02) — illustration PAR DÉFAUT de la tuile :
 *  composition colorée déterministe par `board.id` (module pur tile-art), jamais le quadrillage
 *  vide du board. Le fond pastel porte un jeton --tile-art-bg-* : thème sombre assombri sans JS.
 *  Dimensions pilotées par le CSS (.tile-thumb-art en absolute inset 0) — la boîte 16/9 vient de
 *  .tile-thumb, donc squelette et tuile peuplée gardent le même gabarit (REQ-03). */
export function TileThumbArt({ boardId }: { boardId: string }) {
  const art = tileArtFor(boardId);
  return (
    /* Dimensions intrinsèques explicites (doctrine vignette template — revue quick itération 0) :
       filet si la classe de dimensionnement venait à être retirée ; le CSS absolute/inset prime. */
    <svg className="tile-thumb-art" width={320} height={180} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x={0} y={0} width={320} height={180} fill={`var(--tile-art-${TILE_BG_TOKENS[art.paletteIndex]})`} />
      {COMPOSITIONS[art.composition].map((shape, index) => {
        const fill = `var(--tile-art-${shape.color})`;
        if (shape.kind === 'circle') {
          return <circle key={index} cx={shape.x + shape.width / 2} cy={shape.y + shape.height / 2}
            r={Math.min(shape.width, shape.height) / 2} fill={fill} />;
        }
        const rotate = shape.rotate === undefined ? undefined
          : `rotate(${shape.rotate} ${shape.x + shape.width / 2} ${shape.y + shape.height / 2})`;
        return <rect key={index} x={shape.x} y={shape.y} width={shape.width} height={shape.height}
          rx={shape.pill ? shape.height / 2 : 8} fill={fill} transform={rotate} />;
      })}
    </svg>
  );
}

/** Date courte FR (jour/mois/année) pour le pied des tuiles — « Mis à jour : … » façon Miro,
 *  sans l'heure ni d'auteur (décisions 2026-12-09/2026-12-10). Chaîne vide si donnée absente :
 *  la ligne est alors omise, comme les champs vides de la vue liste. */
function formatDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', { dateStyle: 'short' });
}
