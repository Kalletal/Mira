import { useEffect, useState } from 'react';
import { api } from './api';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { CanvasBoard } from './views/CanvasBoard';
import { OfflineBanner } from './components/OfflineBanner';

const BOARD_ROUTE = /^#\/board\/(.+)$/;

export function App() {
  const [pseudo, setPseudo] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    // Persistance de session au rechargement (cookie httpOnly).
    api
      .me()
      .then((user) => setPseudo(user?.pseudo ?? null))
      .catch(() => setPseudo(null))
      .finally(() => setReady(true));
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!ready) {
    return <div className="screen centered">Chargement…</div>;
  }

  // Handler de logout partagé (story S2) : même flux pour HomeView ET CanvasBoard —
  // api.logout() best-effort puis retour à AuthView, jamais redessiné.
  // Depuis un board, le hash #/board/… doit aussi être effacé : sinon il traîne sur l'AuthView
  // et provoque un montage transitoire de CanvasBoard (getBoard du board précédent) à la
  // reconnexion — revue quick S2, finding 3.
  const handleLogout = async () => {
    await api.logout().catch(() => undefined);
    if (window.location.hash) window.location.hash = '';
    setHash('');
    setPseudo(null);
  };

  const boardMatch = BOARD_ROUTE.exec(hash);

  // S9 (REQ-23) : une seule instance du bandeau hors-ligne au-dessus de TOUTES les surfaces, AuthView
  // compris — la détection online/offline est globale (State Patterns, EXPERIENCE.md).
  let view;
  if (!pseudo) {
    view = (
      <AuthView
        onAuthenticated={(p) => {
          // ACC-1/ACC-2 : après authentification on atterrit sur l'accueil boards ;
          // un éventuel hash #/board/… hérité de l'URL ne doit pas en détourner la navigation.
          if (window.location.hash) window.location.hash = '';
          setPseudo(p);
        }}
      />
    );
  } else if (boardMatch) {
    const boardId = decodeURIComponent(boardMatch[1]);
    view = (
      <CanvasBoard
        key={boardId}
        boardId={boardId}
        pseudo={pseudo}
        onBack={() => { window.location.hash = ''; }}
        onLogout={handleLogout}
      />
    );
  } else {
    view = <HomeView pseudo={pseudo} onLogout={handleLogout} />;
  }

  return (
    <>
      <OfflineBanner />
      {view}
    </>
  );
}
