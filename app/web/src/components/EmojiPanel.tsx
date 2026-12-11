import { useEffect, useMemo, useState } from 'react';
import rawEmojiIndex from '../../../openmoji/index.json';
import { emojiSearchEmptyMessage, searchEmojiIndex, type EmojiIndexEntry, type EmojiSearchIndex } from '../emoji-search';

/** Index FR/EN EMBARQUÉ au bundle (produit par scripts/fetch-openmoji.mjs depuis la release OpenMoji
 *  épinglée + traductions françaises) : la grille s'affiche immédiatement et le filtrage est 100 %
 *  local — zéro requête externe pour rechercher ou afficher un émoji (REQ-14). Seuls les VISUELS eux-mêmes
 *  sont chargés en same-origin depuis /openmoji/emoji/ (montage statique de server/app.ts), comme toute
 *  image posée sous /assets. */
const EMOJI_INDEX = rawEmojiIndex as unknown as EmojiSearchIndex;

interface Props {
  /** Clic sur une vignette : pose de l'émoji par le parent (centre du viewport + jitter, REQ-15).
   *  Le panneau NE se referme pas — comportement persistant façon Miro : recherche puis poses successives. */
  onPick: (entry: EmojiIndexEntry) => void;
  /** Fermeture avec restitution optionnelle du focus au déclencheur rail (pattern RAIL-5.3). */
  onClose: (restoreFocus: boolean) => void;
}

/**
 * REQ-13 — panneau Émojis NON MODAL ancré près de la tool-rail gauche : champ « Rechercher un émoji »
 * focus à l'ouverture, grille des visuels locaux affichée immédiatement, état vide sobre « Aucun émoji
 * trouvé pour … » (REQ-14). Fermeture Échap / clic-hors avec restitution du focus au déclencheur ;
 * le crédit OpenMoji — CC BY-SA 4.0 vit dans le menu compte du drawer (NavDrawer, REQ-14).
 *
 * Précédent IMG-1 (ImageSearchPanel) pour la forme ; l'ancrage diffère : panneau flottant près de la
 * rail à GAUCHE plutôt que drawer droit. Échap est consommé ici en capture (comme les popovers du
 * rail) — UNE couche par appui, le board derrière n'est jamais déclenché pendant que le panneau vit.
 */
export function EmojiPanel({ onPick, onClose }: Props) {
  const [query, setQuery] = useState('');

  // Grille filtrée en local sur l'index embarqué — insensible à la casse et aux accents (emoji-search).
  const results = useMemo(() => searchEmojiIndex(EMOJI_INDEX.entries, query), [query]);

  /** Échap referme UNE couche sans déclencher la cascade canvas : écouteur EN CAPTURE sur window qui
   *  ne consomme QUE Échap — la saisie dans le champ de recherche traverse normalement (panneau
   *  persistant : taper « soleil » doit arriver dans l'input, contrairement au popover du rail). */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation(); // la cascade Échap du board ne voit jamais cette touche ici.
      onClose(true);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const empty = query.trim().length > 0 && results.length === 0;

  return (
    <>
      {/* Clic-hors : scrim transparent plein cadre — même mécanisme que rail-popover-scrim (RAIL-5.3),
          couche dédiée au panneau émoji pour rester au-dessus du chrome et sous le panneau. */}
      <div className="emoji-panel-scrim" aria-hidden="true" onClick={() => onClose(true)} />
      <aside className="pill-floating emoji-panel" data-emoji-panel="" aria-label="Émojis OpenMoji">
        <header>
          <strong>Émojis</strong>
          <button type="button" data-emoji-panel="" className="emoji-panel-close" onClick={() => onClose(true)} aria-label="Fermer le panneau émojis">✕</button>
        </header>

        {/* Recherche 100 % locale : pas de formulaire réseau — le filtrage vit dans emoji-search.ts,
            testé (soleil / SOLEIL / zertyu). Enter est simplement avalé pour ne jamais recharger. */}
        <form role="search" onSubmit={(event) => event.preventDefault()}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un émoji…"
            aria-label="Rechercher un émoji"
            autoFocus
          />
        </form>

        {empty && <p className="muted emoji-empty">{emojiSearchEmptyMessage(query)}</p>}

        {/* Grille des visuels same-origin — lazy : seuls les tuiles visibles chargent leur SVG.
            Le clic pose l'émoji SANS refermer le panneau (Miro conserve ce comportement persistant). */}
        <div className="emoji-grid">
          {results.map((entry) => (
            <button
              key={entry.id}
              type="button"
              data-emoji-panel=""
              className="emoji-hit"
              title={entry.label ?? entry.name ?? entry.id}
              aria-label={`Poser l'émoji ${entry.label ?? entry.name ?? entry.id}`}
              onClick={() => onPick(entry)}
            >
              <img src={`/openmoji/emoji/${entry.file}`} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      </aside>
    </>
  );
}