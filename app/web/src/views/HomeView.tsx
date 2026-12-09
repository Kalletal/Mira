import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, type Board } from '../api';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';

interface Props {
  pseudo: string;
  onLogout: () => void | Promise<void>;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Accueil « mes boards » — liste persistée, création d'un board à partir du vide (BRD-1, BRD-2). */
export function HomeView({ pseudo, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  // S2 : burger ☰ ouvrant le drawer partagé ; champ de recherche minimal (filtrage/`/` → S8).
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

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

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      // BRD-1 : refus côté client, confirmé par le serveur.
      setError('Le nom du board est requis.');
      return;
    }
    try {
      const board = await api.createBoard(name.trim());
      setName('');
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  return (
    <div className="screen">
      <header className="topbar">
        {/* focus() explicite du déclencheur : Safari/Firefox mac ne focalisent pas les boutons
            au clic souris — indispensable à la restitution Échap/clic-hors (revue quick S2). */}
        <button
          type="button"
          aria-label="Ouvrir la navigation"
          aria-expanded={drawerOpen}
          onClick={(e) => { e.currentTarget.focus(); setDrawerOpen(true); }}
        >
          ☰
        </button>
        <strong>Mes boards</strong>
        <span className="muted">{pseudo}</span>
        <button type="button" onClick={() => void onLogout()}>Se déconnecter</button>
      </header>

      <main className="home-main">
        <form className="new-board" onSubmit={onCreate}>
          <input placeholder="Nom du nouveau board" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="primary" type="submit">Nouveau board</button>
        </form>

        {/* BRD-1 : un nom vide ou un échec API doivent être visibles, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* S2 : pose du champ minimal au-dessus de la liste — aucun filtrage (S8). */}
        <input
          ref={searchRef}
          type="search"
          placeholder="Rechercher un tableau"
          aria-label="Rechercher un tableau"
        />

        {loadError && <p className="error">{loadError}</p>}
        {boards === null && !loadError && <p className="muted">Chargement…</p>}
        {boards !== null && boards.length === 0 && (
          <p className="empty muted">Aucun board pour l&apos;instant. Créez le premier ci-dessus — il démarrera strictement vide.</p>
        )}

        <ul className="board-list">
          {(boards ?? []).map((board) => (
            <li key={board.id}>
              <a href={`#/board/${encodeURIComponent(board.id)}`}>{board.name}</a>
              <span className="muted">{formatDate(board.createdAt)}</span>
            </li>
          ))}
        </ul>
      </main>

      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ minimal ci-dessus. */}
      <NavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
      />
    </div>
  );
}