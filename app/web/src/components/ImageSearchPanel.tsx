import { useState } from 'react';
import { ApiError, api, type ImageHit } from '../api';

interface Props {
  /** Posage de l'image choisie (coordonnées monde calculées par le parent). */
  onPick: (hit: ImageHit) => void;
  onClose: () => void;
}

/**
 * E02 / IMG-1 — panneau de recherche d'images : requête → grille de résultats
 * (banque libre de droits via la couture serveur), clic = posage.
 * Les erreurs du fournisseur s'affichent ici ; le board n'est jamais modifié en cas d'échec.
 *
 * S7 (REQ-17) : l'ancrage est un drawer droit flottant piloté par styles.css. L'exclusion F8 du
 * habillage générique est portée par [data-image-drawer] sur les deux boutons ; la racine porte le
 * même marqueur comme conteneur (symétrie ToolRail, inerte pour les sélecteurs). La logique IMG-1
 * (search, grille, erreurs inline, autoFocus) est strictement inchangée.
 */
export function ImageSearchPanel({ onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ImageHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    try {
      const hits = await api.searchImages(q);
      setResults(hits);
    } catch (err) {
      // Fournisseur indisponible ou non configuré : message clair, rien côté board.
      setResults(null);
      setError(err instanceof Error ? err.message : 'Recherche impossible.');
      if (!(err instanceof ApiError)) setError('Recherche d’images impossible pour le moment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="image-panel" data-image-drawer="" aria-label="Recherche d'images">
      <header>
        <strong>Images libres de droits</strong>
        <button type="button" data-image-drawer="" className="image-panel-close" onClick={onClose} aria-label="Fermer le panneau image">✕</button>
      </header>

      <form onSubmit={search}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher une image…"
          autoFocus
        />
        <button type="submit" data-image-drawer="" className="image-search-submit" disabled={busy || !query.trim()}>
          {busy ? '…' : 'Rechercher'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {results !== null && results.length === 0 && <p className="muted">Aucun résultat.</p>}

      <div className="image-grid">
        {results?.map((hit) => (
          <button
            key={hit.id}
            type="button"
            className="image-hit"
            title={hit.sourcePage ?? undefined}
            onClick={() => onPick(hit)}
          >
            {hit.previewUrl ? (
              <img src={hit.previewUrl} alt="" loading="lazy" />
            ) : (
              <span className="muted">aperçu indisponible</span>
            )}
          </button>
        ))}
      </div>
    </aside>
  );
}