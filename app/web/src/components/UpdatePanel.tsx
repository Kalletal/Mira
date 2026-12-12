import { useCallback, useEffect, useRef, useState } from 'react';
import type { SVGProps } from 'react';
import { ApiError, api, type UpdateStateDto } from '../api';

/**
 * E02 «Détecter, télécharger et installer une mise à jour» — surimpression ADMIN-SEULE ancrée en
 * HAUT À DROITE des DEUX surfaces (accueil et board), décision demandeur 2026-12-12 (« Identique à
 * Miro », grappe d'icônes en haut à droite) : icône flottante qui ouvre un panneau non modal ancré
 * sous elle — pas d'entrée drawer, pas de SettingsDialog. UN SEUL composant monté par App (props
 * isAdmin) au-dessus des deux vues ; le masquage ici est décoratif, la preuve du contrôle reste le
 * 403 serveur de LA porte unique role-gate (INV-2).
 *
 * Pas de bus temps réel : pendant le run l'état est pollé (~1 s, Design Notes) — la sortie stdout
 * de scripts/update.sh remonte tronquée dans le job ; AUCUN redémarrage n'est proposé ici (la
 * fenêtre build→restart reste assumée, story 2.2). Fermeture Échap / clic-hors avec restitution du
 * focus au déclencheur — même recette que EmojiPanel (precedent panneau ancré non modal).
 */

/** Icône outline — même système d'icônes que la tool-rail et les panneaux existants. */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}

/** Icône « mise à jour » : flèche de téléchargement sous un plateau — calque des icônes existantes. */
const IconUpdate = () => (
  <svg {...iconProps()}>
    <path d="M12 4.5 V14" />
    <path d="M8 10.5 L12 14.5 L16 10.5" />
    <path d="M5 18.5 H19" />
  </svg>
);

/** Point de progression sobre pendant le run — jamais un spinner seul isolé du message nommé. */
const UpdateSpinner = () => (
  <span className="update-spinner" role="status" aria-label="Mise à jour en cours">
    <span /><span /><span />
  </span>
);

/** Polling : GET /state est rafraîchi toutes les ~1 s pendant que le job tourne, puis s'arrête
 *  naturellement dès qu'il atteint un état terminal (idle/done/error). */
const POLL_INTERVAL_MS = 1000;

export function UpdatePanel() {
  const [open, setOpen] = useState(false);
  /** État serveur — null tant que la première vérification n'est pas revenue. */
  const [state, setState] = useState<UpdateStateDto | null>(null);
  /** Erreur de VÉRIFICATION nommée (« Vérification impossible… ») — affichée telle quelle. */
  const [verifyError, setVerifyError] = useState<string | null>(null);
  /** Refus nommé du POST run (ex. « Une mise à jour est déjà en cours. »). */
  const [actionError, setActionError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await api.updateState();
      setState(next);
      setVerifyError(null);
    } catch (err) {
      // Convention spine : le message nommé serveur est affiché TEL QUEL — aucun texte inventé ne s'y substitue.
      setVerifyError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }, []);

  // Ouverture du panneau → vérification immédiate des versions.
  useEffect(() => {
    if (!open) return;
    void refresh();
  }, [open, refresh]);

  const running = state?.job.status === 'running';

  // Poll ~1 s UNIQUEMENT pendant le run — pas de second chemin temps réel (notifier WS réservé
  // à l'avertissement redémarrage, story 2.2). L'intervalle se démonte dès qu'un état terminal revient.
  useEffect(() => {
    if (!open || !running) return;
    const timer = window.setInterval(() => void refresh(), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [open, running, refresh]);

  // Échap referme cette couche sans déclencher la cascade canvas : écoute EN CAPTURE sur window,
  // focus restitué au déclencheur (même recette que EmojiPanel / rail-popover).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close(true);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  function close(restoreFocus: boolean) {
    setOpen(false);
    setActionError(null);
    if (restoreFocus) document.querySelector<HTMLButtonElement>('[data-update-fab]')?.focus();
  }

  /** E02-REQ-05 — lance la mise à jour ; le job passe à « running » côté serveur et le polling ci-dessus prend le relais. */
  async function runUpdate() {
    setStarting(true);
    setActionError(null);
    try {
      await api.updateRun();
      await refresh(); // l'état « running » arrive sans attendre le premier tick du poll.
    } catch (err) {
      // Convention spine : TOUTE ApiError porte un message nommé affiché tel quel — « Une mise à jour
      // est déjà en cours. » comme 409 ou « Vérification impossible… » comme toute autre erreur serveur.
      setActionError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setStarting(false);
    }
  }

  const job = state?.job ?? null;
  const showOutput = Boolean(job && (running || job.status === 'error') && job.output.trim() !== '');
  // Les lignes de sortie sont relues en dernier — la progression reste lisible dans la boîte bornée.
  const outputRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [job?.output]);

  return (
    <>
      {/* Déclencheur ancré haut-droite — hors flux canvas, au-dessus des DEUX surfaces ; masqué pour un
          non-admin par le montage conditionnel dans App (décoratif — INV-2 : l'épreuve reste le 403 serveur). */}
      <button
        type="button"
        data-update-fab=""
        className="update-fab"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Mises à jour"
        aria-label="Mises à jour de l'application"
        onClick={() => setOpen((v) => !v)}
      >
        <IconUpdate />
      </button>

      {open && (
        <>
          {/* Clic-hors : scrim transparent plein cadre — même mécanisme que le panneau émoji. */}
          <div className="update-panel-scrim" aria-hidden="true" onClick={() => close(true)} />
          <section className="pill-floating update-panel" role="dialog" aria-label="Mise à jour de l'application">
            <h2 className="update-title">Mise à jour</h2>

            {verifyError !== null && (
              <p className="update-error" role="alert">{verifyError}</p>
            )}

            {!running && job?.status === 'done' && job.message && (
              <p className="update-success" role="status">{job.message}</p>
            )}
            {!running && job?.status === 'error' && job.message && (
              <>
                <p className="update-error" role="alert">{job.message}</p>
                {showOutput && job && <pre ref={outputRef} className="update-output">{job.output.trim()}</pre>}
              </>
            )}

            {running ? (
              <div className="update-running">
                <UpdateSpinner />
                <span>Mise à jour en cours{state?.job.tag ? ` — ${state.job.tag}` : ''}…</span>
                {showOutput && job && <pre ref={outputRef} className="update-output">{job.output.trim()}</pre>}
              </div>
            ) : (
              <>
                {/* Chaîne gelée E02-REQ-03 « Mise à jour disponible » + version cible — phrase nommée rendue
                    dès que state.available est vrai, au-dessus des versions comparées. */}
                {state?.available && state.latest !== null && (
                  <p className="update-available">Mise à jour disponible&nbsp;— {state.latest}</p>
                )}
                {/* Versions comparées depuis git (AD-3) — affichées dans les DEUX états (« la dernière
                    est installée » comprises, E02-REQ-04 validé demandeur 2026-12-12). */}
                <dl className="update-versions">
                  <div>
                    <dt>Installée</dt>
                    <dd>{state?.installed ?? 'inconnue'}</dd>
                  </div>
                  {state?.latest && (
                    <div>
                      <dt>Dernière version</dt>
                      <dd>{state.latest}</dd>
                    </div>
                  )}
                </dl>

                {actionError !== null && <p className="update-error" role="alert">{actionError}</p>}

                {starting ? (
                  <button type="button" className="primary update-run" disabled>Lancement…</button>
                ) : state?.available ? (
                  <button type="button" className="primary update-run" onClick={() => void runUpdate()}>
                    Mettre à jour
                  </button>
                ) : (
                  <p className="update-muted">
                    {state === null
                      ? 'Vérification des versions…'
                      : state.latest === null
                        ? 'Aucune étiquette de version côté dépôt — rien à installer.'
                        : 'La dernière version est installée.'}
                  </p>
                )}
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}