import { useEffect, useState } from 'react';
import { api } from './api';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { FavoritesView } from './views/FavoritesView';
import { SettingsDialog } from './components/SettingsDialog';
import { CanvasBoard } from './views/CanvasBoard';
import { OfflineBanner } from './components/OfflineBanner';
// E02 « Détecter, télécharger et installer une mise à jour » — surimpression admin-seule ancrée
// haut-droite de TOUTES LES SURFACES CONNECTÉES (accueil, page Favoris et board — décision
// demandeur 2026-12-12) ; pas d'entrée drawer ni SettingsDialog.
import { UpdatePanel } from './components/UpdatePanel';

const BOARD_ROUTE = /^#\/board\/([^?#]+)(?:\?.*)?$/;
/** Story S11 — page Favoris (REQ-34/REQ-35) : même motif de hash que le board, donc persistance
 *  au rechargement et bouton retour gratuits ; aucune abstraction de navigation ajoutée. */
const FAVORITES_ROUTE = /^#\/favorites$/;

export function App() {
  const [pseudo, setPseudo] = useState<string | null>(null);
  /** Rang du compte connecté (DTO /me) — habille l'entrée « Paramètres » ; décoratif, la garde dure
   *  vit côté serveur roleGate (INV-1). */
  const [isAdmin, setIsAdmin] = useState(false);
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState(window.location.hash);
  /** E01 — Paramètres en FENÊTRE POPUP (décision demandeur 2026-12-12 : « pas dans une pleine page ») :
   *  état GLOBAL de l'app ouvert depuis le drawer partagé des DEUX surfaces, sans route hash — la
   *  surface sous-jacente (accueil ou board) reste montée derrière la fenêtre. L'ancienne URL #/settings
   *  ne matche plus aucune route : elle retombe sur l'accueil sans casse. */
  const [settingsOpen, setSettingsOpen] = useState(false);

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
    setSettingsOpen(false); // la fenêtre admin n'a plus de raison d'être hors session.
  };

  const boardMatch = BOARD_ROUTE.exec(hash);
  const favoritesMatch = FAVORITES_ROUTE.test(hash);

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
        onOpenSettings={() => setSettingsOpen(true)}
      />
    );
  } else if (favoritesMatch) {
    // Story S11 — « Favoris » : page de navigation comme l'accueil, mêmes plomberies hôte.
    view = <FavoritesView pseudo={pseudo} isAdmin={isAdmin} onLogout={handleLogout} onOpenSettings={() => setSettingsOpen(true)} />;
  } else {
    view = <HomeView pseudo={pseudo} isAdmin={isAdmin} onLogout={handleLogout} onOpenSettings={() => setSettingsOpen(true)} />;
  }

  return (
    <>
      <OfflineBanner />
      {view}
      {/* Fenêtre POPUP Paramètres (E01) — au-dessus de TOUTES les surfaces ; pour un non-admin la
          liste serveur refuse nommé, affiché tel quel DANS la fenêtre (INV-1, aucun contournement). */}
      {pseudo && settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {/* E02 — icône « mises à jour » admin-seule ancrée haut-droite, au-dessus des DEUX vues (accueil
          et board) : UN seul composant, pas de duplication par vue. Masquage décoratif uniquement —
          l'épreuve du contrôle reste le 403 nommé de la porte unique role-gate côté serveur (INV-2). */}
      {pseudo && isAdmin && <UpdatePanel />}
    </>
  );
}
