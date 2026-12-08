import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api, type Board } from '../api';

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
    </div>
  );
}