import { useEffect, useState } from 'react';
import { api } from './api';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { SettingsView } from './views/SettingsView';
import { CanvasBoard } from './views/CanvasBoard';
import { OfflineBanner } from './components/OfflineBanner';

const BOARD_ROUTE = /^#\/board\/(.+)$/;
/** E01 story « Un administrateur gouverne les comptes » — même mécanisme hash-routes que les boards. */
const SETTINGS_ROUTE = /^#\/settings$/;

export function App() {
  const [pseudo, setPseudo] = useState<string | null>(null);
  /** Rang du compte connecté (DTO /me) — habille l'entrée « Paramètres » ; décoratif, la garde dure
   *  vit côté serveur roleGate (INV-1). */
  const [isAdmin, setIsAdmin] = useState(false);
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    // Persistance de session au rechargement (cookie httpOnly).
    api
      .me()
      .then((user) => {
        setPseudo(user?.pseudo ?? null);
        setIsAdmin(Boolean(user?.isAdmin));
      })
      .catch(() => {
        setPseudo(null);
        setIsAdmin(false);
      })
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
    setIsAdmin(false);
  };

  const boardMatch = BOARD_ROUTE.exec(hash);

  // S9 (REQ-23) : une seule instance du bandeau hors-ligne au-dessus de TOUTES les surfaces, AuthView
  // compris — la détection online/offline est globale (State Patterns, EXPERIENCE.md).
  let view;
  if (!pseudo) {
    view = (
      <AuthView
        onAuthenticated={(p, admin) => {
          // ACC-1/ACC-2 : après authentification on atterrit sur l'accueil boards ;
          // un éventuel hash #/board/… hérité de l'URL ne doit pas en détourner la navigation.
          if (window.location.hash) window.location.hash = '';
          setPseudo(p);
          setIsAdmin(admin); // E01-REQ-01 — le premier compte inscrit arrive déjà administrateur.
        }}
      />
    );
  } else if (SETTINGS_ROUTE.test(hash)) {
    // Écran Paramètres (E01-REQ-04) : accessible par URL comme n'importe quelle route hash ; pour un
    // non-admin la liste serveur refuse nommé — l'écran affiche le message tel quel, sans contournement.
    view = <SettingsView onBack={() => { window.location.hash = ''; }} />;
  } else if (boardMatch) {
    const boardId = decodeURIComponent(boardMatch[1]);
    view = (
      <CanvasBoard
        key={boardId}
        boardId={boardId}
        pseudo={pseudo}
        isAdmin={isAdmin}
        onBack={() => { window.location.hash = ''; }}
        onLogout={handleLogout}
      />
    );
  } else {
    view = <HomeView pseudo={pseudo} isAdmin={isAdmin} onLogout={handleLogout} />;
  }

  return (
    <>
      <OfflineBanner />
      {view}
    </>
  );
}
