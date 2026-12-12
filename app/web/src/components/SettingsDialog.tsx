import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type AdminAccountDto } from '../api';

/** Focusables du panneau — bornes du confinement Tab (même discipline que NavDrawer / revues quick S2). */
const FOCUSABLE_SELECTOR = 'button:not([disabled]), a[href], input, select, textarea';

/** Plafond d'affichage des résultats de recherche (décision demandeur 2026-12-12 : « il ne doit pas
 *  y avoir la liste de tous les utilisateurs visibles à l'écran ») — au-delà, on invite à affiner. */
const MAX_RESULTS = 8;

/**
 * E01 story « Un administrateur gouverne les comptes » (E01-REQ-04/-05) — Paramètres en FENÊTRE
 * POPUP (décision demandeur 2026-12-12 : « pas dans une pleine page »). Recherche par pseudo côté
 * serveur, liste avec rang affiché, promotion/rétrogradation. Tout refus serveur nommé
 * (« Réservé aux administrateurs. », « Au moins un administrateur est requis. »…) est affiché TEL
 * QUEL — le masquage client n'est qu'un confort (INV-1 : la preuve reste côté serveur).
 *
 * Habillage modal : MÊME recette que VersionsModal (scrim clic-hors + panneau pill-floating centré,
 * styles.css `.settings-scrim` / `.settings-panel`) — même vocabulaire visuel dans toute l'app.
 */

interface Props {
  onClose: () => void;
}

/** Rang affiché par compte — vocabulaire figé : « Administrateur » ; pas de synonyme inventé,
 *  le non-admin affiche un simple tiret (Design Notes du plan). */
function rankLabel(account: AdminAccountDto): string {
  return account.isAdmin ? 'Administrateur' : '—';
}

export function SettingsDialog({ onClose }: Props) {
  const [accounts, setAccounts] = useState<AdminAccountDto[] | null>(null);
  /** Refus serveur affiché tel quel (liste ET mutations partagent la bannière d'erreur). */
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** Compte dont une mutation est en vol — un seul changement à la fois, anti double-clic. */
  const [busyId, setBusyId] = useState<number | null>(null);

  // ---------- E02 story « Planifier le redémarrage averti » (AD-6) ----------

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

  /** Séquence anti-course : une réponse lente d'une frappe précédente ne doit jamais écraser
   *  celle, plus récente, de la frappe suivante. */
  const searchSeqRef = useRef(0);

  /** Recherche pilotée (décision demandeur 2026-12-12 : « il ne doit pas y avoir la liste de tous
   *  les utilisateurs visibles à l'écran ») — PAS d'annuaire complet au montage ; le filtre serveur
   *  ne tourne que sur une requête non vide, avec un debounce court pour ne pas interpeller le
   *  serveur à chaque lettre. */
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      searchSeqRef.current += 1; // toute réponse en vol est neutralisée (retour à l'état indice).
      setAccounts(null);
      setError(null);
      return;
    }
    const timer = window.setTimeout(() => void refresh(trimmed), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  /** Fenêtre MODALE : Échap ferme SANS laisser le geste descendre au board ouvert derrière, et le
   *  Tab reste confiné dans la fenêtre (ni raccourcis canvas, ni focus sortant) — capture en phase
   *  captante + stopPropagation, même discipline que NavDrawer et les pill-menus (revues quick S2). */
  useEffect(() => {
    searchRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      event.stopPropagation(); // rien ne descend jamais au board pendant que la fenêtre est ouverte.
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

  async function refresh(q: string) {
    const seq = ++searchSeqRef.current;
    try {
      const loaded = await api.listAdminUsers(q);
      if (seq !== searchSeqRef.current) return; // réponse périmée : une frappe plus récente a pris la main.
      setAccounts(loaded);
      setError(null);
    } catch (err) {
      if (seq !== searchSeqRef.current) return; // périmé aussi côté erreur.
      // Refus nommé serveur remonté tel quel ; la liste est vidée sur TOUT échec — 401 compris :
      // après perte de session, aucun bouton Promouvoir/Rétrograder ne doit rester actif sans justification.
      setAccounts(null);
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void refresh(query); // Filtre par pseudo côté SERVEUR (insensible à la casse) — jamais client.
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
   *  la liste pour afficher le nouveau rang tel que le serveur l'a stocké. */
  async function changeRank(account: AdminAccountDto, nextIsAdmin: boolean) {
    if (busyId !== null) return;
    setBusyId(account.id);
    try {
      await api.setAdminUserRank(account.id, nextIsAdmin);
      await refresh(query);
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

        {/* Gabarit SECTIONS (demandeur 2026-12-12 : affichage compact, la fenêtre accueillera
            d'autres paramètres au fil des mises à jour admin) — un bloc « Comptes » aujourd'hui,
            chaque futur réglage viendra en section sœur avec son titre. */}
        <section className="settings-section" aria-label="Comptes">
          {/* État INDICE (décision demandeur 2026-12-12 : jamais d'annuaire visible d'emblée) —
              aucun compte n'est chargé ni affiché tant que la recherche est vide. */}
          {accounts === null && !query.trim() && (
            <p className="muted settings-hint">
              Recherchez un compte par pseudo pour afficher son rang et gérer ses droits.
            </p>
          )}

          {/* Aucun résultat pour la requête tapée. */}
          {accounts !== null && accounts.length === 0 && (
            <p className="muted">Aucun compte ne correspond à « {query.trim()} ».</p>
          )}

          {accounts !== null && accounts.length > 0 && (
            <ul className="settings-users settings-list">
              {/* Plafond d'affichage : une recherche large NE redevient jamais « toute la liste » —
                  au-delà de MAX_RESULTS, on invite à affiner (décision demandeur). */}
              {accounts.slice(0, MAX_RESULTS).map((account) => (
                  <li key={account.id} className="settings-user-row">
                    <span className="settings-pseudo" title={account.pseudo}>{account.pseudo}</span>
                    {/* Rang COMPACT : une pastille « Administrateur » seulement quand elle s'applique —
                        aucune colonne de tirets vides pour les comptes non-admin (vocabulary figé conservé). */}
                    {account.isAdmin && <span className="settings-badge-admin">{rankLabel(account)}</span>}
                    {/* SOI-MÊME est exclu de cette liste côté SERVEUR (décision demandeur 2026-12-12 :
                        se rétrograder soi-même n'a pas de sens) — l'action ne peut donc viser qu'un
                        AUTRE compte. Si aucun administrateur ne resterait après la rétrogradation, c'est
                        la garde serveur qui refuse nommé « Au moins un administrateur est requis. » —
                        affiché tel quel (INV-1 : le masquage client n'est jamais la preuve du contrôle).
                        Libellés raccourcis (« Promouvoir » / « Rétrograder ») pour la compacité demandée —
                        mêmes verbes que l'affichage précédent, contexte « Comptes »+Fenêtre Paramètres. */}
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

          {/* Note de plafond — visible seulement au-delà du cap, jamais pendant une recherche normale. */}
          {accounts !== null && accounts.length > MAX_RESULTS && (
            <p className="muted settings-hint">
              Résultats limités à {MAX_RESULTS} — affinez votre recherche pour voir la suite.
            </p>
          )}
        </section>

        {/* E02 story « Planifier le redémarrage averti » (E02-REQ-07/-08) — section sœur du bloc
            « Comptes » promise par le gabarit ci-dessus. La planification est autorisée À TOUT MOMENT
            (décision demandeur OQ2→a 2026-12-12 : sans exiger d'update installé au préalable) ; l'écran
            le DIT — le redémarrage met en service le nouveau code. Pas de bouton annuler ni replanification
            multiple (hors périmètre du ticket) : un POST remplace simplement le plan existant côté serveur.
            Le masquage ici est décoratif — la preuve du contrôle reste le 403 nommé de LA porte unique. */}
        <section className="settings-section" aria-label="Redémarrage">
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
        </section>
      </section>
    </>
  );
}