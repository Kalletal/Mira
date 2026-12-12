import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api';

interface Props {
  /** E01 — le DTO d'authentification porte aussi le rang : premier compte inscrit = administrateur. */
  onAuthenticated: (pseudo: string, isAdmin: boolean) => void;
}

/** Inscription et connexion — comptes maison pseudo + mot de passe (ACC-1, ACC-2). */
export function AuthView({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [pseudo, setPseudo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = mode === 'register' ? await api.register(pseudo, password) : await api.login(pseudo, password);
      onAuthenticated(res.user.pseudo, res.user.isAdmin);
    } catch (err) {
      // Messages explicites du serveur ; génériques côté connexion (ACC-3).
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Erreur inattendue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen centered">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>Mira</h1>
        <p className="muted">
          {mode === 'register' ? 'Créer un compte' : 'Se connecter'} — comptes internes de l&apos;équipe.
        </p>
        <div className="tabs" role="tablist">
          <button type="button" className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => { setMode('login'); setError(null); }}>
            Connexion
          </button>
          <button type="button" className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => { setMode('register'); setError(null); }}>
            Inscription
          </button>
        </div>
        <label>
          Pseudo
          <input value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="username" autoFocus />
        </label>
        <label>
          Mot de passe{mode === 'register' ? ' (8 caractères min.)' : ''}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>
          {mode === 'register' ? 'Créer mon compte' : 'Se connecter'}
        </button>
      </form>
    </div>
  );
}