import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type AdminAccountDto } from '../api';

/** Focusables du panneau — bornes du confinement Tab (même discipline que NavDrawer / revues quick S2). */
const FOCUSABLE_SELECTOR = 'button:not([disabled]), a[href], input, select, textarea';

/** Largeurs relatives des 4 barres skeleton de l'état de chargement initial (maquette
 *  `key-settings-accounts.html`, classes `.settings-skeleton-*`) — pur gabarit visuel. */
const SKELETON_WIDTHS = ['46%', '34%', '58%', '40%'] as const;

/**
 * E01 story « Un administrateur gouverne les comptes » (E01-REQ-04/-05) — Paramètres en FENÊTRE
 * POPUP, restructurée par la story « Onglets dans Paramètres et liste alphabétique compacte » :
 * coque à onglets ARIA (`Comptes` actif par défaut, `Redémarrage` hébergé intact), annuaire complet
 * A→Z chargé DÈS L'OUVERTURE (plus d'indice ni de plafond : l'architecture exige « sans troncature »)
 * dans une zone scrollable à hauteur bornée. Recherche par pseudo côté serveur, rang affiché,
 * promotion/rétrogradation. Tout refus serveur nommé (« Réservé aux administrateurs. »,
 * « Au moins un administrateur est requis. »…) est affiché TEL QUEL — le masquage client n'est qu'un
 * confort (INV-1 : la preuve reste côté serveur).
 *
 * Habillage modal : MÊME recette que VersionsModal (scrim clic-hors + panneau pill-floating centré,
 * styles.css `.settings-scrim` / `.settings-panel`) — même vocabulaire visuel dans toute l'app.
 */

interface Props {
  onClose: () => void;
}

/** Onglets de la coque paramètre — `Comptes` actif par défaut (REQ-01). */
type SettingsTab = 'comptes' | 'redemarrage';

/** Rang affiché par compte — vocabulaire figé : « Administrateur » ; pas de synonyme inventé,
 *  le non-admin affiche un simple tiret (Design Notes du plan). */
function rankLabel(account: AdminAccountDto): string {
  return account.isAdmin ? 'Administrateur' : '—';
}

export function SettingsDialog({ onClose }: Props) {
  /** Onglet actif — simple état local ; AUCUN autre état n'est réinitialisé au changement d'onglet
   *  (REQ-01/REQ-21 : `query`, `restartAt` et les feedbacks survivent aux bascules Comptes ↔ Redémarrage). */
  const [tab, setTab] = useState<SettingsTab>('comptes');
  const [accounts, setAccounts] = useState<AdminAccountDto[] | null>(null);
  /** Refus serveur affiché tel quel (liste ET mutations partagent la bannière d'erreur). */
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** Compte dont une mutation est en vol — un seul changement à la fois, anti double-clic. */
  const [busyId, setBusyId] = useState<number | null>(null);

  // ---------- E02 story « Planifier le redémarrage averti » (AD-6) — hébergé INTACT dans l'onglet ----------

  /** Heure exacte choisie par l'admin — valeur native datetime-local du fuseau LOCAL du navigateur. */
  const [restartAt, setRestartAt] = useState('');
  /** Geste de planification en vol — anti double-clic sur les deux modes (immédiat / heure exacte). */
  const [restartBusy, setRestartBusy] = useState(false);
  /** Message nommé SERVEUR affiché TEL QUEL (« Redémarrage planifié… », « …redémarrage manuel… »,
   *  refus 403/400 nommés) — doctrine F4 story 2.1 : jamais de texte inventé masquant l'erreur nommée. */
  const [restartFeedback, setRestartFeedback] = useState<{ message: string; error: boolean } | null>(null);

  // Le champ de recherche reçoit le focus à l'ouverture (geste principal de la fenêtre).
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  /** Réfs des deux onglets — les flèches ←/→ déplacent le focus vers l'onglet qu'elles activent. */
  const tabRefs = useRef<Record<SettingsTab, HTMLButtonElement | null>>({ comptes: null, redemarrage: null });

  /** Drapeau « dernier bascule issue des flèches » : le roving-tablist CONSERVE alors le focus sur
   *  l'onglet activé (EXPERIENCE §barre d'onglets) ; montage et clics vers Comptes focalisent la
   *  recherche (couture AD-12 / « au retour sur Onglet Comptes »). */
  const tabSwitchViaArrows = useRef(false);

  /** Séquence anti-course : une réponse lente d'une frappe précédente ne doit jamais écraser
   *  celle, plus récente, de la frappe suivante. */
  const searchSeqRef = useRef(0);

  /** Chargement piloté (story « Onglets et annuaire A→Z ») : TOUJOURS appeler refresh(trimmed) —
   *  immédiat pour `q` vide (liste complète A→Z dès l'ouverture, REQ-03), debounced 300 ms sinon.
   *  Aucun état « indice» ni plafond : la liste complète vit dans la zone scrollable bornée (REQ-02). */
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      void refresh(trimmed); // vidage du filtre → rechargement immédiat de toute la liste A→Z.
      return;
    }
    const timer = window.setTimeout(() => void refresh(trimmed), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  /** Focus initial dissocié (couture AD-12) — UN effet de montage dédié, jamais dans l'écouteur
   *  captant ci-dessous : son focus volerait le focus à toute couche empilée ensuite (story 2).
   *  Refocus aussi au retour sur `Onglet Comptes` par clic/montage ; les flèches ←/→ gardent le
   *  focus sur l'onglet activé (drapeau tabSwitchViaArrows). */
  useEffect(() => {
    if (tab !== 'comptes') return;
    const viaArrows = tabSwitchViaArrows.current;
    tabSwitchViaArrows.current = false;
    if (!viaArrows) searchRef.current?.focus();
  }, [tab]);

  /** Fenêtre MODALE : Échap ferme SANS laisser le geste descendre au board ouvert derrière, et le
   *  Tab reste confiné dans la fenêtre (ni raccourcis canvas, ni focus sortant) — capture en phase
   *  captante + stopPropagation, même discipline que NavDrawer et les pill-menus (revues quick S2). */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Flèches ←/→ LAISSÉES passer : ce sont les tabs elles-mêmes qui les consomment dans leur
      // onKeyDown local (REQ-01) — un stopPropagation ici les avalerait avant d'arriver au bouton.
      const isTabArrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      if (!isTabArrow) event.stopPropagation(); // tout le reste ne descend jamais au board (canvas, raccourcis).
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
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);

  /** Rafraîchissement de la liste — `opts.preserveError` (couture story 2 / REQ-18) conditionne la
   *  remise à zéro de la bannière : le succès suivant ne l'efface QUE si l'option n'est pas demandée.
   *  Aucun appelant S1 ne passe l'option — comportement inchangé, préparation pour story 2. */
  async function refresh(q: string, opts?: { preserveError?: boolean }) {
    const seq = ++searchSeqRef.current;
    try {
      const loaded = await api.listAdminUsers(q);
      if (seq !== searchSeqRef.current) return; // réponse périmée : une frappe plus récente a pris la main.
      setAccounts(loaded);
      if (!opts?.preserveError) setError(null);
    } catch (err) {
      if (seq !== searchSeqRef.current) return; // périmé aussi côté erreur.
      // Refus nommé serveur remonté tel quel ; la liste est vidée sur TOUT échec — 401 compris :
      // après perte de session, aucun bouton Promouvoir/Rétrograder ne doit rester actif sans justification.
      setAccounts(null);
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  /** Bascule clavier des onglets (REQ-01) — flèches ←/→ en ACTIVATION automatique, gérées ICI et
   *  nulle part dans l'écouteur captant global (couture AD-12 : pas de concurrence sur le focus). */
  function onTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, current: SettingsTab) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();  // sinon la flèche scrollerait / ne ferait rien dans le tablist
    event.stopPropagation(); // l'app n'a AUCUN autre consommateur de ces flèches — barrière locale suffisante.
    const next: SettingsTab = current === 'comptes' ? 'redemarrage' : 'comptes';
    if (next === 'comptes') tabSwitchViaArrows.current = true; // focus reste sur l'onglet activé.
    setTab(next);
    tabRefs.current[next]?.focus();
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void refresh(query.trim()); // Filtre par pseudo côté SERVEUR (insensible à la casse) — jamais client.
  }

  /** Geste de planification du redémarrage (immédiat ou heure exacte) : le message nommé SERVEUR —
   *  succès, « redémarrage manuel » hors unité systemd, ou refus 403/400 — est affiché TEL QUEL
   *  (doctrine F4 story 2.1). Un seul POST en vol à la fois (anti double-clic sur les deux modes). */
  async function submitRestart(plan: () => Promise<unknown>) {
    if (restartBusy) return;
    setRestartBusy(true);
    try {
      const outcome = (await plan()) as { message?: unknown } | null;
      // Succès nommé : scheduled (« Redémarrage planifié… »), manual (« …redémarrage manuel… »,
      // E02-REQ-09) ou superseded — tous affichés tels quels, la variante « error » étant réservée aux refus.
      setRestartFeedback({ message: typeof outcome?.message === 'string' ? outcome.message : '', error: false });
    } catch (err) {
      // Refus nommé serveur (403 « Réservé aux administrateurs. », 400 heure passée…) affiché tel quel.
      setRestartFeedback({ message: err instanceof ApiError ? err.message : 'Erreur inattendue.', error: true });
    } finally {
      setRestartBusy(false);
    }
  }

  /** Promotion/rétrogradation : le rang s'applique aux actions SUIVANTES (E01-REQ-05) ; on rafraîchit
   *  la liste pour afficher le nouveau rang tel que le SERVEUR l'a stocké — jamais dérivé côté client. */
  async function changeRank(account: AdminAccountDto, nextIsAdmin: boolean) {
    if (busyId !== null) return;
    setBusyId(account.id);
    try {
      await api.setAdminUserRank(account.id, nextIsAdmin);
      await refresh(query.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.'); // refus nommé affiché tel quel.
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {/* Couche clic-hors — même sort que le scrim du menu ⋮ / de l'historique (VersionsModal). */}
      <div className="settings-scrim" aria-hidden="true" onClick={onClose} />
      <section
        ref={panelRef as React.RefObject<HTMLElement>}
        tabIndex={-1}
        className="pill-floating settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Paramètres"
        data-settings-dialog=""
      >
        <header className="settings-header">
          <strong>Paramètres</strong>
          <button type="button" aria-label="Fermer les paramètres" onClick={onClose}>
            ✕
          </button>
        </header>

        {/* REQ-01 — coque à onglets ARIA (maquette `key-settings-accounts.html` : `.settings-tabs`).
            `data-settings-ctl` exclut ces boutons de la règle globale button:not(...) de styles.css. */}
        <div className="settings-tabs" role="tablist" aria-label="Sections des paramètres">
          {(['comptes', 'redemarrage'] as const).map((id) => (
            <button
              key={id}
              ref={(node) => { tabRefs.current[id] = node; }}
              type="button"
              data-settings-ctl=""
              className="settings-tab"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={tab === id}
              aria-controls="settings-tabpanel"
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => onTabKeyDown(event, id)}
            >
              {id === 'comptes' ? 'Comptes' : 'Redémarrage'}
            </button>
          ))}
        </div>

        {/* Panneau de l'onglet ACTIF uniquement (rendu conditionnel — Design Notes du plan) ; sa hauteur
            `min-height` stabilisée en CSS élimine tout saut vertical entre les deux onglets (REQ-02). */}
        <section
          id="settings-tabpanel"
          className="settings-tabpanel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${tab}`}
        >
          {tab === 'comptes' ? (
            <>
              {/* E01-REQ-04 — recherche par pseudo (serveur) ; la liste affiche le rang de chaque compte. */}
              <input
                ref={searchRef}
                type="search"
                className="settings-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder="Rechercher un pseudo"
                aria-label="Rechercher un compte par pseudo"
              />

              {/* BRD-1 : un échec API est visible, jamais silencieux — message serveur nommé tel quel. */}
              {error && <p className="error" role="alert">{error}</p>}

              {/* Zone scrollable à hauteur bornée (REQ-02) — squelette 4 lignes pendant le chargement
                  initial (`accounts === null` sans erreur, REQ-03) : JAMAIS d'état vide en vol. */}
              <div className="settings-list-box">
                {accounts === null && !error && (
                  <div className="settings-skeleton-list" role="status" aria-label="Chargement des comptes">
                    {SKELETON_WIDTHS.map((width, index) => (
                      <div key={index} className="settings-skeleton-row">
                        <span className="skel-bar" style={{ width }} />
                        <span className="skel-bar skel-bar-action" aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                )}

                {/* REQ-20 — états vides DISTINCTS, sans bannière d'erreur dans aucun des deux. */}
                {accounts !== null && accounts.length === 0 && (
                  <p className="muted settings-empty-state">
                    {query.trim()
                      ? `Aucun compte ne correspond à « ${query.trim()} ».`
                      : 'Aucun autre compte enregistré.'}
                  </p>
                )}

                {/* Annuaire COMPLET A→Z (serveur, insensible à la casse) — plus de plafond MAX_RESULTS :
                    l'architecture exige « sans troncature », la zone bornée défile en interne. */}
                {accounts !== null && accounts.length > 0 && (
                  <ul className="settings-users settings-list">
                    {accounts.map((account) => (
                      <li key={account.id} className="settings-user-row">
                        <span className="settings-pseudo" title={account.pseudo}>{account.pseudo}</span>
                        {/* Rang COMPACT : une pastille « Administrateur » seulement quand elle s'applique —
                            aucune colonne de tirets vides pour les comptes non-admin (vocabulaire figé). */}
                        {account.isAdmin && <span className="settings-badge-admin">{rankLabel(account)}</span>}
                        {/* SOI-MÊME est exclu de cette liste côté SERVEUR (décision demandeur 2026-12-12 :
                            se rétrograder soi-même n'a pas de sens) — l'action ne peut donc viser qu'un
                            AUTRE compte. Si aucun administrateur ne resterait après la rétrogradation, c'est
                            la garde serveur qui refuse nommé « Au moins un administrateur est requis. » —
                            affiché tel quel (INV-1 : le masquage client n'est jamais la preuve du contrôle). */}
                        <button
                          type="button"
                          className="settings-row-action"
                          disabled={busyId !== null}
                          onClick={() => void changeRank(account, !account.isAdmin)}
                        >
                          {account.isAdmin ? 'Rétrograder' : 'Promouvoir'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            /* E02 story « Planifier le redémarrage averti » (E02-REQ-07/-08, INV-8) — section hébergée
               INTACTE dans son onglet : même texte d'aide, mêmes gestes et retours serveur verbatim.
               La planification est autorisée À TOUT MOMENT ; un POST remplace le plan existant côté serveur. */
            <>
              <p className="muted settings-hint">
                Le redémarrage met en service le nouveau code installé. Les membres connectés à un board
                reçoivent l'avertissement avant l'arrêt ; un nouveau plan remplace le précédent.
              </p>
              <div className="settings-restart-row">
                <button
                  type="button"
                  disabled={restartBusy}
                  onClick={() => void submitRestart(() => api.restartNow())}
                >
                  Redémarrer maintenant (30 s)
                </button>
                {/* Heure exacte — la valeur datetime-local est convertie en ISO avec l'offset local du
                    navigateur ; c'est le SERVEUR qui juge si l'instant est future et valide (E02-REQ-07b). */}
                <input
                  type="datetime-local"
                  value={restartAt}
                  onChange={(e) => setRestartAt(e.target.value)}
                  aria-label="Heure exacte du redémarrage"
                  disabled={restartBusy}
                />
                <button
                  type="button"
                  disabled={restartBusy || restartAt === ''}
                  onClick={() => {
                    const at = new Date(restartAt); // valeur native → instant absolu (offset local inclus).
                    if (Number.isNaN(at.getTime())) return; // garde navigateur : champ invraisemblable ignoré.
                    void submitRestart(() => api.scheduleRestartAt(at.toISOString()));
                  }}
                >
                  Planifier
                </button>
              </div>
              {/* Sortie du POST affichée TELLE QUELLE — succès nommé (plan armé), « redémarrage manuel »
                  nommé hors unité systemd (E02-REQ-09) ou refus 403/400 de la porte unique. */}
              {restartFeedback && (
                <p className={restartFeedback.error ? 'error' : 'muted'} role="status">
                  {restartFeedback.message}
                </p>
              )}
            </>
          )}
        </section>
      </section>
    </>
  );
}