import { useEffect, useMemo, useState } from 'react';
import rawEmojiIndex from '../../../openmoji/index.json';
import {
  emojiSearchEmptyMessage, filterEmojiEntries, visibleCategoryTabs,
  type EmojiIndexEntry, type EmojiSearchIndex,
} from '../emoji-search';
import { loadRecentEmojiFiles, RECENTS_UPDATED_EVENT } from '../emoji-recents';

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

/** Tuile émoji — même rendu que la grille principale ; factorisée pour la servir aussi à la rangée
 *  « Récemment utilisés » sans dupliquer markup ni styles. */
function EmojiTile({ entry, onPick }: { entry: EmojiIndexEntry; onPick: (entry: EmojiIndexEntry) => void }) {
  return (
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
  );
}

/**
 * REQ-13 — panneau Émojis NON MODAL ancré près de la tool-rail gauche : champ « Rechercher un émoji »
 * focus à l'ouverture, grille des visuels locaux affichée immédiatement, état vide sobre « Aucun émoji
 * trouvé pour … » (REQ-14). Fermeture Échap / clic-hors avec restitution du focus au déclencheur ;
 * le crédit OpenMoji — CC BY-SA 4.0 vit dans le menu compte du drawer (NavDrawer, REQ-14).
 *
 * Extension demandeur 2026-12-11 (« un peu comme sur Messenger ») : barre d'onglets de catégories
 * CLDR au-dessus de la grille — l'onglet reste actif pendant la recherche ; rangée « Récemment
 * utilisés » (posages réussis mémorisés par navigateur, emoji-recents.ts) affichée tant que la
 * recherche est vide. Les entrées hors catégorie canonique (`extras-*`, `component`) restent
 * atteignables via « Tous » et la recherche — jamais d'onglet fourre-tout.
 *
 * Précédent IMG-1 (ImageSearchPanel) pour la forme ; l'ancrage diffère : panneau flottant près de la
 * rail à GAUCHE plutôt que drawer droit. Échap est consommé ici en capture (comme les popovers du
 * rail) — UNE couche par appui, le board derrière n'est jamais déclenché pendant que le panneau vit.
 */
export function EmojiPanel({ onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  /** Rangée « Récemment utilisés » — rechargée à l'ouverture et après chaque posage réussi
   *  (événement émis par recordRecentEmoji côté board ; le panneau vit pendant ce temps). */
  const [recents, setRecents] = useState<string[]>(() => loadRecentEmojiFiles());

  useEffect(() => {
    const onUpdated = () => setRecents(loadRecentEmojiFiles());
    window.addEventListener(RECENTS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(RECENTS_UPDATED_EVENT, onUpdated);
  }, []);

  // Grille filtrée en local sur l'index embarqué — recherche THEN onglet (emoji-search), insensible
  // à la casse et aux accents. Onglets réellement présents dans le jeu (visibleCategoryTabs).
  const tabs = useMemo(() => visibleCategoryTabs(EMOJI_INDEX.entries), []);
  const results = useMemo(() => filterEmojiEntries(EMOJI_INDEX.entries, query, category), [query, category]);

  /** Vignettes des posés récents — résolues par fichier depuis l'index ; un id disparu du jeu
   *  (régénération d'assets) est simplement omis, jamais une tuile cassée. */
  const recentEntries = useMemo(() => {
    if (recents.length === 0) return [];
    const byFile = new Map(EMOJI_INDEX.entries.map((entry) => [entry.file, entry]));
    return recents.map((file) => byFile.get(file)).filter((entry): entry is EmojiIndexEntry => Boolean(entry));
  }, [recents]);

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

  const searching = query.trim().length > 0;
  const empty = searching && results.length === 0;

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

        {/* Onglets de catégories (extension 2026-12-11 « comme Messenger ») — saut de ligne automatique
            pour que les dix libellés FR restent visibles d'un coup ; l'onglet actif survit à la saisie. */}
        <div className="emoji-tabs" role="group" aria-label="Catégories d'émojis">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-emoji-panel=""
              className={`emoji-tab${category === tab.id ? ' active' : ''}`}
              aria-pressed={category === tab.id}
              onClick={() => setCategory(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Rangée « Récemment utilisés » — masquée pendant la recherche et quand rien n'a encore été posé ;
            défilement horizontal d'une rangée (Messenger), les poses viennent de recordRecentEmoji. */}
        {!searching && recentEntries.length > 0 && (
          <>
            <p className="emoji-section-label">Récemment utilisés</p>
            <div className="emoji-recent-row">
              {recentEntries.map((entry) => <EmojiTile key={entry.id} entry={entry} onPick={onPick} />)}
            </div>
          </>
        )}

        {empty && <p className="muted emoji-empty">{emojiSearchEmptyMessage(query)}</p>}

        {/* Grille des visuels same-origin — lazy : seuls les tuiles visibles chargent leur SVG.
            Le clic pose l'émoji SANS refermer le panneau (Miro conserve ce comportement persistant). */}
        <div className="emoji-grid">
          {results.map((entry) => <EmojiTile key={entry.id} entry={entry} onPick={onPick} />)}
        </div>
      </aside>
    </>
  );
}