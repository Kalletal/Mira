import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type Board } from '../api';

/** Nom par défaut fixe des tableaux créés via « + » (décision demandeur 2026-12-09). */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

interface Props {
  /** État ouvert piloté par le parent — un NavDrawer est monté par surface (accueil, page Favoris
   *  et board). */
  open: boolean;
  onClose?: () => void;
  pseudo: string | null;
  onLogout: () => void | Promise<void>;
  /** E01 gouvernance (décision demandeur 2026-12-12) : entrée « Paramètres » entre Accueil et
   *  Mes tableaux — affichée SI administrateur uniquement. Masquage décoratif : la garde dure reste
   *  côté serveur roleGate (INV-1), comme l'entrée d'en-tête qu'elle remplace sur l'accueil.
   *  Depuis le 2026-12-12, l'ouverture est une FENÊTRE POPUP gérée par App (décision demandeur :
   *  « pas dans une pleine page ») — plus de route hash #/settings. */
  isAdmin?: boolean;
  onOpenSettings?: () => void;
  /** Directive demandeur 2026-12-10 : sur l'accueil, le panneau est FIXE — rendu permanent sans
   *  bouton plier/déplier ni voile. Le contenu et l'apparence du menu ne sont pas touchés ; seule
   *  la plomberie hôte change (pas de piège clavier/Échap lié au mode repliable). */
  permanent?: boolean;
}

/** Icônes outline 20 px dessinées à la main (aucune librairie d'icônes ajoutée — Design Notes du plan). */
function IconHome() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V21h13V9.5" />
    </svg>
  );
}

function IconBoards() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </svg>
  );
}

/** Story S11 — étoile outline du drawer (REQ-34) : 5 branches, tracé à la main 20 px comme ses
 *  consœurs ; le trait suit IconSettings en 1.75 pour rester lisible à cette densité (aucune
 *  librairie d'icônes ajoutée — discipline du panneau). */
function IconStar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 L14.12 9.09 20.56 9.22 15.42 13.11 17.29 19.28 12 15.6 6.71 19.28 8.58 13.11 3.44 9.22 9.88 9.09 Z" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

function IconUser() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c1.2-3.2 3.9-4.5 7 4.5s5.8 1.3 7 4.5" />
    </svg>
  );
}

/** « + » vectoriel — aucune taille typo hors jetons (contrainte Always REQ-01 épopée). */
function IconPlus() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Navigation accueil par défaut : hash vide en v1 (« Mes tableaux » et « Accueil » pointent au même endroit). */
function goHome() {
  if (window.location.hash) window.location.hash = '';
}

/** Story S11 — navigation vers la page Favoris (`#/favorites`) : même motif de hash que tout le
 *  routeur App.tsx, donc persistance au rechargement et bouton retour gratuits. */
function goFavorites() {
  window.location.hash = '#/favorites';
}

/** Réglages — mêmes proportions que le système d'icônes de la pilule ⋮ (Préférences) : un curseur
 *  de réglage parle « paramètres » aussi bien au tableau qu'à l'app entière. */
function IconSettings() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6.5 H8.7 M14.3 6.5 H20" />
      <circle cx="11.5" cy="6.5" r="2.8" />
      <path d="M4 12 H9.7 M15.3 12 H20" />
      <circle cx="12.5" cy="12" r="2.8" />
      <path d="M4 17.5 H8.7 M14.3 17.5 H20" />
      <circle cx="11.5" cy="17.5" r="2.8" />
    </svg>
  );
}

/** Focusables du panneau — bornes du confinement Tab (revue quick S2). */
const FOCUSABLE_SELECTOR = 'button:not([disabled)], a[href], input, select, textarea';

/** Animation de pliage façon Miro (demandeur 2026-12-11) : glissement latéral + voile en fondu,
 *  MÊME durée dans les deux sens — miroir JS des transitions CSS .nav-drawer-* (styles.css), à
 *  synchroniser. Le panneau FIXE de l'accueil ne glisse jamais. */
const DRAWER_MOTION_MS = 180;

/**
 * REQ-03/REQ-04 — drawer de navigation latéral partagé de 280 px, monté sur les deux surfaces.
 * Il chevauche le contenu sans réduire le canvas (DESIGN.md Layout & Spacing) ; Échap et clic-hors
 * ferment avec restitution du focus au déclencheur ; compte utilisateur ancré en bas.
 * Dialog modal : tout clavier reste confiné — ni raccourcis canvas derrière le voile, ni Tab
 * sortant du panneau (revues quick S2, finding 2/5).
 */
export function NavDrawer({ open, onClose, pseudo, onLogout, isAdmin = false, onOpenSettings, permanent = false }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  // ---------- Recherche intégrée au panneau (renégociation demandeur 2026-12-12, capture Miro) :
  // « Rechercher » déplie un champ + liste de tableaux DANS le drawer — plus de saut vers l'accueil.
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  /** Tableaux chargés à la première ouverture du champ (cache du montage) ; erreur nommée si échec. */
  const [searchBoards, setSearchBoards] = useState<Board[] | null>(null);
  const [boardsError, setBoardsError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  /** Élément à l'origine de l'ouverture (☰/burger) — focus rendu ici aux fermetures. */
  const triggerRef = useRef<HTMLElement | null>(null);
  /** Garde de transition : capture/focus initiaux uniquement au false→true, jamais sur un
   *  simple ré-execute d'effet ; sert aussi de « drawer encore ouvert » après un await. */
  const wasOpenRef = useRef(false);

  useEffect(() => {
    // Mode fixe (accueil) : pas de piège clavier ni d'Échap — le panneau ne se referme jamais.
    if (permanent || !open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      // Filet de sécurité : les vues focusent déjà leur déclencheur au clic (Safari/Firefox mac
      // ne focalisent pas les boutons au clic souris — revue quick S2, finding 6).
      if (!(document.activeElement instanceof HTMLElement) || document.activeElement === document.body) {
        triggerRef.current = null;
      } else {
        triggerRef.current = document.activeElement;
      }
      setError(null);
      setMenuOpen(false);
      setSearchOpen(false); // réouverture repliée le champ de recherche, comme au premier affichage.
      setQuery('');
      panelRef.current?.focus(); // anneau : .nav-drawer-panel:focus-visible (styles.css)
    }

    const onKey = (event: KeyboardEvent) => {
      // Confinement clavier du dialog modal : RIEN ne descend au board derrière le voile
      // (Suppr/Ctrl+A/Espace — finding 2). Les activation natives des boutons du panneau survivent.
      event.stopPropagation();

      if (event.key === 'Escape') {
        event.preventDefault();
        wasOpenRef.current = false;
        closeDrawer(true);
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      // Confinement Tab : le cycle reboucle dans les focusables du panneau (finding 5).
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
        event.preventDefault(); // jamais laisser sortir : ramène au début du panneau
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    /** Fermeture : purge des états transitoires AVANT le démontage (finding 7 — pas de flash
     *  d'une erreur/menu obsolète à la réouverture, pas de rôle="alert" ré-annoncé). */
    function closeDrawer(restoreFocus: boolean) {
      setError(null);
      setMenuOpen(false);
      onClose?.();
      if (restoreFocus) triggerRef.current?.focus(); // inerte si le déclencheur a démonté (navigation)
    }

    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  });

  /** Mode repliable : fermeture sur clic-hors (la couche intercepte le geste) avec restitution.
   *  Panneau fixe : pas de fermeture — seul le menu compte se replie. */
  function dismiss(restoreFocus: boolean) {
    if (permanent) {
      setMenuOpen(false);
      return;
    }
    setError(null);
    setMenuOpen(false);
    wasOpenRef.current = false;
    onClose?.();
    if (restoreFocus) triggerRef.current?.focus();
  }

  async function onCreateBoard() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME);
      // Course (finding 9) : drawer fermé ou session perdue entre-temps → on n'importe aucune
      // navigation globale ni erreur dans la surface suivante. Le panneau fixe ne se ferme jamais.
      if (!permanent && !wasOpenRef.current) return;
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      if (!permanent && !wasOpenRef.current) return;
      // Échec serveur : refus nommé visible, pas de navigation (REQ-04 / E01).
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setBusy(false);
    }
  }

  /** Pliage façon Miro : « rendered » survit à la fermeture pendant l'animation de sortie ;
   *  « entered » pilote les classes glissées (.is-entered) — bascule après deux frames pour que
   *  l'état masqué soit commité d'abord et la transition d'ENTRÉE se joue (styles.css). */
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(permanent); // panneau fixe : visible d'emblée, sans glissement.

  useEffect(() => {
    if (permanent) return;
    if (open) {
      setRendered(true);
      let inner = 0;
      const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setEntered(true)); });
      return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
    }
    // Fermeture : la classe glissée tombe (le CSS rejoue la sortie), démontage à l'issue.
    setEntered(false);
    const timer = window.setTimeout(() => setRendered(false), DRAWER_MOTION_MS);
    return () => window.clearTimeout(timer);
  }, [open, permanent]);

  /** Focus du champ de recherche à chaque dépliage — parité Miro (la capture montre l'entrée déjà focussée).
   *  ⚠ AVANT le garde-fou « !rendered » ci-dessous : un hook après un retour conditionnel viole les
   *  règles des hooks (React crashe toute la page au premier ouverture du drawer d'un board — bug
   *  demandeur 2026-12-12) ; tout useEffect doit vivre dans la première moitié du composant. */
  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  if (!rendered) return null;

  function entry(label: string, icon: React.ReactNode, action: () => void) {
    return (
      <button key={label} type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => { dismiss(false); action(); }}>
        {icon}
        <span>{label}</span>
      </button>
    );
  }

  /** Chargement paresseux des tableaux pour la recherche — une tentative par montage du panneau. */
  async function ensureSearchBoards() {
    if (searchBoards !== null || boardsError) return;
    try {
      setSearchBoards(await api.listBoards());
    } catch (err) {
      // BRD-1 : refus nommé dans le panneau, jamais muet.
      setBoardsError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  async function onLogoutClicked() {
    await onLogout(); // vue remplacée par AuthView — pas de restitution de focus possible ni utile
    dismiss(false);
  }

  return (
    <>
      {/* .is-entered pilote le glissement (styles.css) — pendant la sortie voile+panneau redeviennent
          inerte/transparent sans attendre le démontage. */}
      {!permanent && <div className={`nav-drawer-overlay${entered ? ' is-entered' : ''}`} onClick={() => dismiss(true)} />}
      {/* Même panneau, même habillage — en mode fixe il reste simplement à sa place (gauche)
          sans voile ni sémantique de dialog. */}
      <aside
        ref={permanent ? undefined : panelRef}
        {...(permanent ? {} : { tabIndex: -1, role: 'dialog', 'aria-modal': true })}
        aria-label="Navigation"
        aria-hidden={entered || permanent || undefined}
        className={`nav-drawer-panel${permanent ? ' nav-drawer--fixed' : ''}${entered || permanent ? ' is-entered' : ''}`}
      >
        <header className="nav-drawer-header">
          <span className="nav-drawer-brand">Mira</span>
          <button
            type="button"
            data-nav-drawer=""
            className="nav-drawer-add"
            onClick={() => void onCreateBoard()}
            disabled={busy}
            title="Nouveau tableau"
            aria-label="Créer un nouveau tableau"
          >
            <IconPlus />
          </button>
        </header>

        {error && <p className="error nav-drawer-error" role="alert">{error}</p>}

        <nav className="nav-drawer-nav" aria-label="Navigation principale">
          {entry('Accueil', <IconHome />, goHome)}
          {/* Story S11 — « Favoris » JUSTE APRÈS Accueil dans les DEUX surfaces (REQ-34) ; `entry()`
              appelle déjà dismiss(false) : en mode repliable le drawer se referme avant la navigation. */}
          {entry('Favoris', <IconStar />, goFavorites)}
          {/* Paramètres (admin seulement) — décision demandeur 2026-12-12 : sortie du menu
              d'en-tête de l'accueil pour une entrée native du panneau latéral ; ouverture en
              FENÊTRE POPUP gérée par App (le drawer se replie d'abord, puis la fenêtre s'ouvre). */}
          {isAdmin && onOpenSettings && entry('Paramètres', <IconSettings />, onOpenSettings)}
          {entry('Mes tableaux', <IconBoards />, goHome)}
          {/* Rechercher = DISCLOSURE, pas une navigation (renégociation demandeur 2026-12-12) :
              contrairement aux autres entrées elle ne referme PAS le panneau — la recherche vit dedans. */}
          <button
            type="button"
            data-nav-drawer=""
            className="nav-drawer-item"
            aria-expanded={searchOpen}
            onClick={() => {
              if (!searchOpen) void ensureSearchBoards();
              setSearchOpen((v) => !v);
            }}
          >
            <IconSearch />
            <span>Rechercher</span>
          </button>
        </nav>

        {/* Recherche intégrée (renégociation demandeur 2026-12-12, capture Miro) : champ + liste des
            tableaux filtrés sur le nom — périmètre v1 « tableaux seuls » (décision 2026-12-09).
            Sans saisie, la liste affiche les Récents comme dans la capture ; clic = ouvre le board. */}
        {searchOpen && (
          <div className="nav-drawer-search">
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Saisir un titre ou thème"
              aria-label="Rechercher un tableau par son titre"
              data-nav-drawer=""
            />
            {boardsError ? (
              <p className="error nav-drawer-search-empty">{boardsError}</p>
            ) : searchBoards !== null && (() => {
              const needle = query.trim().toLowerCase();
              const results = needle
                ? searchBoards.filter((board) => board.name.toLowerCase().includes(needle))
                : searchBoards;
              return (
                <>
                  {!needle && <span className="nav-drawer-search-label">Récents</span>}
                  {results.map((board) => (
                    <button
                      key={board.id}
                      type="button"
                      data-nav-drawer=""
                      className="nav-drawer-item nav-drawer-result"
                      onClick={() => {
                        dismiss(false); // mode repliable : le panneau se referme avant la navigation.
                        window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
                      }}
                    >
                      {/* Pastille couleur du board — même langage visuel que les listes de tableaux. */}
                      <span className="board-dot" style={{ background: board.color ?? 'var(--color-line)' }} aria-hidden="true" />
                      <span className="nav-drawer-result-name" title={board.name}>{board.name}</span>
                    </button>
                  ))}
                  {results.length === 0 && (
                    <p className="muted nav-drawer-search-empty">
                      Aucun tableau ne correspond{needle ? ` à « ${query.trim()} »` : '.'}
                    </p>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Compte utilisateur ancré en bas — menu Profil · Se déconnecter (EXPERIENCE.md).
            Le déclencheur précède le menu dans le DOM (Tab : déclencheur → items, finding 4) ;
            l'ordre visuel inversé vient de .nav-drawer-menu { order: -1 } en styles.css.
            Div simple sans role="menu" — un menu ARIA exigerait gestion des flèches et
            role="menuitem" possédés (ARIA 1.2) ; une liste disclosure suffit à EXPERIENCE.md. */}
        <div className="nav-drawer-account">
          <button
            type="button"
            data-nav-drawer=""
            className="nav-drawer-item nav-drawer-account-trigger"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <IconUser />
            <span className="nav-drawer-pseudo">{pseudo ?? '—'}</span>
          </button>
          {menuOpen && (
            <div className="nav-drawer-menu" aria-label="Menu du compte">
              {/* Entrée réservée : doctrine « bientôt », inerte (plan story 2). */}
              <button type="button" data-nav-drawer="" className="nav-drawer-item is-disabled" disabled>
                Profil <span className="muted">(bientôt)</span>
              </button>
              {/* Story Émojis OpenMoji (REQ-14) — crédit licence visible dans le menu compte : les
                  visuels du panneau émoji sont la propriété d'OpenMoji sous CC BY-SA 4.0, l'attribution
                  est une CONDITION de la licence (lien officiel, sans console). */}
              <a href="https://openmoji.org" target="_blank" rel="noreferrer noopener" data-nav-drawer="" className="nav-drawer-item nav-drawer-credit">
                Émojis : OpenMoji — CC BY-SA 4.0
              </a>
              <button type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => void onLogoutClicked()}>
                Se déconnecter
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}