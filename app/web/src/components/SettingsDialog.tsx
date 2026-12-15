import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type AdminAccountDto } from '../api';

/** Focusables du panneau — bornes du confinement Tab (même discipline que NavDrawer / revues quick S2). */
// Aligné 1:1 sur la constante FOCUSABLE de la maquette (key-settings-accounts.html L964) : les
// contrôles DÉSACTIVÉS ne sont pas ciblables — sinon Tab s'arrête sur un input disabled silencieux.
const FOCUSABLE_SELECTOR = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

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

  // ---------- epic-gestion-comptes-admin story S2 (REQ-07..REQ-19) — suppression unitaire + popup empilé ----------

  /** Compte cible du `Popup de confirmation` — non-null tant qu'il est ouvert ; case collaborative
   *  et verrouillage en vol vivent à côté. UNE seule requête destructive possible : INV-7. */
  const [confirmTarget, setConfirmTarget] = useState<AdminAccountDto | null>(null);
  /** Case « Supprimer le contenu collaboratif » — RÉINITIALISÉE DÉCOCHÉE à chaque ouverture (REQ-09). */
  const [purgeCollaborative, setPurgeCollaborative] = useState(false);
  /** Requête DELETE en vol — verrouille le popup : libellé « Suppression… », contrôles désactivés,
   *  Échap et clic voile SANS EFFET jusqu'à la réponse serveur (REQ-19). */
  const [deleteBusy, setDeleteBusy] = useState(false);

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

  // epic-gestion-comptes-admin story S2 — couture clavier/focus du popup empilé (AD-12) :
  //   - confirmDialogRef : cible du confinement Tab quand le popup est ouvert ;
  //   - confirmCancelRef : « Annuler » reçoit le focus initial à l'ouverture (EXPERIENCE K2) ;
  //   - deleteTriggerId/Node : bouton `Supprimer` SOURCE de la ligne — l'annulation lui rend le
  //     focus à la fermeture (REQ-16) ; succès 204 → c'est la RECHERCHE qui reprend le focus.
  const confirmDialogRef = useRef<HTMLElement | null>(null);
  const confirmCancelRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerNode = useRef<HTMLButtonElement | null>(null);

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

      // epic-gestion-comptes-admin story S2 (AD-12 / REQ-16 / REQ-19) — arbitrage des DEUX couches :
      // popup ouvert → Échap ferme SEUL le popup (ignoré en vol), Tab y reste confiné ; sinon le
      // comportement S1 inchangé (Échap ferme Paramètres, Tab confiné au panneau).
      const dialog = confirmTarget !== null ? confirmDialogRef.current : panelRef.current;

      if (event.key === 'Escape') {
        event.preventDefault();
        if (confirmTarget !== null) {
          if (!deleteBusy) closeDeleteConfirm(); // en vol : Échap sans effet (REQ-19).
          return;
        }
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) {
        event.preventDefault(); // popup en vol : tous ses contrôles sont désactivés — le focus reste au conteneur.
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault(); // jamais laisser sortir : ramène au début du conteneur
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
  }, [onClose, confirmTarget, deleteBusy, panelRef]);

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

  // ---------- epic-gestion-comptes-admin story S2 — cycle du `Popup de confirmation` (REQ-08/-09/-16/-18/-19/-22) ----------

  /** Ouverture : la case collaborative est RÉINITIALISÉE décochée à CHAQUE ouverture (INV-7 / REQ-09),
   *  le bouton source de la ligne est mémorisé pour lui rendre le focus à l'annulation, puis « Annuler »
   *  reçoit le focus initial via l'effet dédié ci-dessous. */
  function openDeleteConfirm(account: AdminAccountDto, trigger: HTMLButtonElement | null) {
    deleteTriggerNode.current = trigger;
    setPurgeCollaborative(false);
    setDeleteBusy(false);
    setConfirmTarget(account);
  }

  /** Annulation (bouton, ✕, Échap, clic voile hors vol) : SEUL le popup se ferme — Paramètres reste
   *  ouvert, aucun appel serveur, et le focus revient au bouton `Supprimer` source (REQ-16). */
  function closeDeleteConfirm() {
    if (deleteBusy) return; // en vol : toute annulation est sans effet (REQ-19).
    setConfirmTarget(null);
    const trigger = deleteTriggerNode.current;
    if (trigger?.isConnected) trigger.focus();
  }

  /** « Annuler » focalisé à l'ouverture du popup (EXPERIENCE K2) — effet DEDIÉ : jamais dans l'écouteur
   *  captant global, qui ne volerait le focus qu'à un changement d'état de la couche empilée. */
  useEffect(() => {
    if (confirmTarget !== null) confirmCancelRef.current?.focus();
  }, [confirmTarget]);

  /** Soumission « Supprimer définitivement » — LE seul émetteur du DELETE (INV-7).
   *
   *  Succès 204 (REQ-22, anti-réinsertion) : searchSeqRef est incrémenté AVANT tout retrait de ligne —
   *  toute réponse GET en vol devient périmée par construction et ne réinsère JAMAIS le compte supprimé ;
   *  pas de refresh complet (réseau évité, focus préservé). La ligne quitte `accounts` immédiatement et
   *  le focus revient à la recherche. Échec (REQ-18) : popup fermé, erreur serveur verbatim dans la
   *  bannière `Onglet Comptes`, refresh preserveError sur 404 ; réseau non-ApiError = message générique.
   */
  async function submitDelete() {
    const target = confirmTarget;
    if (!target || deleteBusy) return; // anti double-soumission stricte (REQ-19).
    setDeleteBusy(true);
    try {
      await api.deleteAdminUser(target.id, { purgeCollaborative });
      searchSeqRef.current += 1;
      const removedId = target.id;
      setAccounts((previous) => (previous ? previous.filter((account) => account.id !== removedId) : previous));
      deleteTriggerNode.current = null;
      setConfirmTarget(null);
      window.setTimeout(() => searchRef.current?.focus(), 0); // succès → focus recherche (EXPERIENCE K4).
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Erreur inattendue.'; // refus nommé SERVEUR verbatim.
      setConfirmTarget(null);
      setError(message);
      if (err instanceof ApiError && err.status === 404) {
        void refresh(query.trim(), { preserveError: true }); // bannière conservée, liste resynchronisée.
      }
    } finally {
      setDeleteBusy(false);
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
                        {/* epic-gestion-comptes-admin story S2 (REQ-07) — action unitaire discrète qui passe
                            DANGER au survol/focus (.is-danger). Ni case à cocher ni action en lot (Never du plan) ;
                            la suppression définitive n'est JAMAIS émise sans le popup de confirmation (INV-7). */}
                        <button
                          type="button"
                          className="settings-row-action is-danger"
                          disabled={busyId !== null || deleteBusy}
                          onClick={(event) => openDeleteConfirm(account, event.currentTarget)}
                        >
                          Supprimer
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

      {/* epic-gestion-comptes-admin story S2 — COUCHE 2 : `Popup de confirmation` empilé au-dessus de
          Paramètres (scrim z-index 80 / dialog pill-floating 81, maquette key-settings-accounts.html).
          Rendu conditionNELLEMENT après la section principale ; role="alertdialog" + aria-modal (EXPERIENCE §ARIA).
          En vol : « Suppression… », contrôles désactivés et clic voile ignoré (REQ-19). */}
      {confirmTarget && (
        <>
          <div
            className="settings-confirm-scrim"
            aria-hidden="true"
            onClick={() => {
              if (!deleteBusy) closeDeleteConfirm(); // hors vol : clic voile = annulation (REQ-16).
            }}
          />
          <section
            ref={(node) => { confirmDialogRef.current = node; }}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="settings-confirm-title"
            className="pill-floating settings-confirm-dialog"
          >
            <header className="settings-confirm-header">
              <h3 className="settings-confirm-title" id="settings-confirm-title">Supprimer le compte ?</h3>
              <button
                type="button"
                aria-label="Fermer la confirmation"
                disabled={deleteBusy}
                onClick={() => closeDeleteConfirm()}
              >
                ✕
              </button>
            </header>

            <div className="settings-confirm-copy">
              {/* Vocabulaire figé EXPERIENCE §Vocabulaire — pseudo en gras, jamais de texte inventé. */}
              <p>
                Le compte <strong>{confirmTarget.pseudo}</strong>, ses sessions actives et tous ses tableaux seront supprimés.
              </p>
              <p className="muted">Cette action est irréversible.</p>
            </div>

            {/* Encart option collaborative — case réinitialisée décochée à chaque ouverture (INV-7/REQ-09)
                et sous-texte DYNAMIQUE aux DEUX variantes maquette (L1110–1119), commuté sur l'état de la case. */}
            <div className="settings-confirm-option">
              <label className="settings-confirm-check">
                <input
                  type="checkbox"
                  checked={purgeCollaborative}
                  disabled={deleteBusy} // en vol : la case est ignorée (REQ-19).
                  onChange={(event) => setPurgeCollaborative(event.target.checked)}
                />
                <span className="settings-confirm-check-title">Supprimer le contenu collaboratif</span>
              </label>
              <p className="settings-confirm-check-desc">
                {purgeCollaborative
                  ? "Cochée : ses éléments et commentaires sur les tableaux d'autrui seront supprimés. Les éléments et réponses d'autrui sont préservés."
                  : "Décochée : ses éléments et commentaires sur les tableaux d'autrui restent visibles sous « Compte supprimé »."}
              </p>
            </div>

            <div className="settings-confirm-actions">
              {/* Annuler focalisé à l'ouverture ; désactivé en vol. */}
              <button
                ref={confirmCancelRef}
                type="button"
                className="settings-cancel-btn"
                disabled={deleteBusy}
                onClick={() => closeDeleteConfirm()}
              >
                Annuler
              </button>
              {/* Porteur danger — LE seul émetteur du DELETE ; libellé figé « Suppression… » en vol (REQ-19). */}
              <button type="button" className="settings-danger-btn" disabled={deleteBusy} onClick={() => void submitDelete()}>
                {deleteBusy ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}