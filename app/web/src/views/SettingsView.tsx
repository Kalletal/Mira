import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, type AdminAccountDto } from '../api';

/**
 * E01 story « Un administrateur gouverne les comptes » (E01-REQ-04/-05) — écran Paramètres :
 * recherche par pseudo côté serveur, liste avec rang affiché, promotion/rétrogradation. Tout refus
 * serveur nommé (« Réservé aux administrateurs. », « Au moins un administrateur est requis. »…) est
 * affiché TEL QUEL — le masquage client n'est qu'un confort (INV-1 : la preuve reste côté serveur).
 */

interface Props {
  onBack: () => void;
}

/** Rang affiché par compte — vocabulaire figé : « Administrateur » ; pas de synonyme inventé,
 *  le non-admin affiche un simple tiret (Design Notes du plan). */
function rankLabel(account: AdminAccountDto): string {
  return account.isAdmin ? 'Administrateur' : '—';
}

export function SettingsView({ onBack }: Props) {
  const [accounts, setAccounts] = useState<AdminAccountDto[] | null>(null);
  /** Refus serveur affiché tel quel (liste ET mutations partagent la bannière d'erreur). */
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** Compte dont une mutation est en vol — un seul changement à la fois, anti double-clic. */
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = useCallback(async (q: string) => {
    try {
      setAccounts(await api.listAdminUsers(q));
      setError(null);
    } catch (err) {
      // Refus nommé serveur remonté tel quel ; la liste est vidée sur TOUT échec — 401 compris :
      // après perte de session, aucun bouton Promouvoir/Rétrograder ne doit rester actif sans justification.
      setAccounts(null);
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }, []);

  useEffect(() => {
    void refresh(''); // Liste complète à l'arrivée — sans `q`, le serveur renvoie tout (E01-REQ-04).
  }, [refresh]);

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void refresh(query); // Filtre par pseudo côté SERVEUR (insensible à la casse) — jamais client.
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
    <div className="screen screen-home">
      <main className="home-main settings-main">
        <button type="button" className="settings-back muted" onClick={onBack}>← Accueil</button>
        <h1 className="home-greeting">Paramètres</h1>

        {/* E01-REQ-04 — recherche par pseudo (serveur) ; la liste affiche le rang de chaque compte. */}
        <div className="home-search settings-search">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Rechercher un pseudo"
            aria-label="Rechercher un compte par pseudo"
          />
        </div>

        {/* BRD-1 : un échec API est visible, jamais silencieux — message serveur nommé tel quel. */}
        {error && <p className="error" role="alert">{error}</p>}

        {accounts !== null && accounts.length === 0 && (
          <p className="muted">Aucun compte ne correspond à « {query.trim()} ».</p>
        )}

        {accounts !== null && accounts.length > 0 && (
          <ul className="board-list board-rows settings-users">
            {accounts.map((account) => (
              <li key={account.id} className="board-row">
                <span className="settings-pseudo">{account.pseudo}</span>
                {/* Rang affiché par compte — « Administrateur » / « — », vocabulaire figé. */}
                <span className={`settings-rank${account.isAdmin ? ' is-admin' : ''}`}>{rankLabel(account)}</span>
                <span className="settings-actions">
                  {!account.isAdmin && (
                    <button type="button" disabled={busyId !== null} onClick={() => void changeRank(account, true)}>
                      Promouvoir administrateur
                    </button>
                  )}
                  {/* Rétrograder SOI-MÊME est offert : si aucun administrateur ne resterait, c'est la
                      garde serveur qui refuse nommé « Au moins un administrateur est requis. » — affiché
                      tel quel (INV-1 : le masquage client n'est jamais la preuve du contrôle). */}
                  {account.isAdmin && (
                    <button type="button" disabled={busyId !== null} onClick={() => void changeRank(account, false)}>
                      Rétrograder
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}