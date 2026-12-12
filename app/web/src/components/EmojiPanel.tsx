import { useEffect, useMemo, useState } from 'react';
import type { ReactNode, SVGProps } from 'react';
import {
  emojiSearchEmptyMessage, filterEmojiEntries, visibleCategoryTabs, loadEmbeddedEmojiIndex,
  EMOJI_CATEGORY_TABS, GRID_DISPLAY_LIMIT, type EmojiIndexEntry, type EmojiSearchIndex,
} from '../emoji-search';
import { loadRecentEmojiFiles, RECENTS_UPDATED_EVENT } from '../emoji-recents';

/** Index FR/EN chargé À LA DEMANDE depuis le même montage statique (/openmoji/index.json, promis caché)
 *  — sortie du bundle initial pour la vitesse d'affichage générale (retour demandeur 2026-12-11) ;
 *  filtrage toujours 100 % local, zéro requête EXTERNE (REQ-14 intact). */

/** Icônes outline 18 px `stroke: currentColor` — même système d'icônes que la tool-rail (DESIGN.md :
 *  « les icônes sont un système ») ; aucun émoji ni glyphe illustré dans le chrome du panneau. */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}
const IconClock = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5 V12 L15 14" /></svg>;
const IconSmiley = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.5" /><path d="M9 9.6 V9.7 M15 9.6 V9.7" strokeWidth="2.4" /><path d="M8.3 14 a4.8 4.8 0 0 0 7.4 0" /></svg>;
const IconPeople = () => <svg {...iconProps()}><circle cx="9" cy="8.5" r="3.25" /><path d="M3.75 19.5 c0-3.2 2.3-5.25 5.25-5.25 s5.25 2.05 5.25 5.25" /><circle cx="16.75" cy="9.5" r="2.4" /><path d="M16.4 14.3 c2.6 .35 4.1 2.2 4.1 4.7" /></svg>;
const IconPaw = () => <svg {...iconProps()}><ellipse cx="12" cy="16" rx="4.4" ry="3.4" /><circle cx="6.8" cy="10.6" r="1.7" /><circle cx="10.2" cy="7.9" r="1.7" /><circle cx="13.8" cy="7.9" r="1.7" /><circle cx="17.2" cy="10.6" r="1.7" /></svg>;
const IconMug = () => <svg {...iconProps()}><path d="M5 7.5 h10.5 V15 a4.5 4.5 0 0 1 -4.5 4.5 H9.5 A4.5 4.5 0 0 1 5 15 Z" /><path d="M15.5 9.5 h1.75 a2.6 2.6 0 0 1 0 5.25 H15.5" /></svg>;
const IconGlobe = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="4" ry="8.5" /><path d="M3.75 12 H20.25" /></svg>;
const IconTrophy = () => <svg {...iconProps()}><path d="M7.5 4.5 h9 v4.75 a4.5 4.5 0 0 1 -9 0 Z" /><path d="M7.5 6 H4.75 A2.9 2.9 0 0 0 7.8 9.9" /><path d="M16.5 6 h2.75 A2.9 2.9 0 0 1 16.2 9.9" /><path d="M12 13.75 V16.5" /><path d="M8.75 19.5 H15.25" /></svg>;
const IconBriefcase = () => <svg {...iconProps()}><rect x="4" y="8" width="16" height="11" rx="2" /><path d="M9.5 8 V6.25 A1.75 1.75 0 0 1 11.25 4.5 h1.5 A1.75 1.75 0 0 1 14.5 6.25 V8" /><path d="M4 13 H20" /></svg>;
const IconSymbols = () => <svg {...iconProps()}><path d="M9.5 5 L8 19 M16 5 L14.5 19 M4.75 9.25 H19.25 M4.75 14.75 H19.25" /></svg>;
const IconFlag = () => <svg {...iconProps()}><path d="M6 3.75 V20.25" /><path d="M6 5 h11 L14.5 8.5 L17 12 H6" /></svg>;

/** Onglet « Récemment utilisés » — pseudo-catégorie du panneau (pas un groupe CLDR). */
const RECENTS_TAB = 'recents';

/** Symbole de chaque catégorie canonique — la rangée du panneau ne montre que celles non vides
 *  (visibleCategoryTabs), chacune avec son libellé FR en infobulle/aria-label. EXPORTÉ : le sélecteur
 *  de vignette (ThumbnailPicker) réutilise LA MÊME rangée de symboles — aucune duplication d'icônes. */
export const CATEGORY_ICONS: Record<string, () => ReactNode> = {
  'smileys-emotion': IconSmiley,
  'people-body': IconPeople,
  'animals-nature': IconPaw,
  'food-drink': IconMug,
  'travel-places': IconGlobe,
  'activities': IconTrophy,
  'objects': IconBriefcase,
  'symbols': IconSymbols,
  'flags': IconFlag,
};

interface Props {
  /** Clic sur une vignette : pose de l'émoji par le parent (centre du viewport + jitter, REQ-15).
   *  Le panneau NE se referme pas — comportement persistant façon Miro : recherche puis poses successives. */
  onPick: (entry: EmojiIndexEntry) => void;
  /** Fermeture avec restitution optionnelle du focus au déclencheur rail (pattern RAIL-5.3). */
  onClose: (restoreFocus: boolean) => void;
}

/** Tuile émoji — même rendu partout (grille, rangée récents) ; factorisée pour ne pas dupliquer markup/styles. */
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
 * REQ-13 — panneau Émojis ancré près de la tool-rail gauche : champ « Rechercher un émoji » focus à
 * l'ouverture, grille des visuels locaux immédiate, état vide sobre (REQ-14). Fermeture Échap /
 * clic-hors avec restitution du focus ; crédit OpenMoji — CC BY-SA 4.0 au menu compte du drawer.
 *
 * Présentation « comme la messagerie » (renégociation demandeur 2026-12-11) : rangée de SYMBOLES en
 * haut (horloge = récents, puis une icône par catégorie CLDR non vide), contenu sous un titre de
 * section en capitales ; la recherche parcourt tout l'index quel que soit le symbole choisi. La vue
 * « Récemment utilisés » s'ouvre par défaut dès qu'il y a des posés mémorisés (emoji-recents.ts).
 */
export function EmojiPanel({ onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  /** Vue courante : 'recents' ou un slug CLDR. Défaut : récents s'il y en a ; sinon la première catégorie non vide — résolue quand l'index
   *  arrive (effet plus bas), '' pendant le tick de fetch. */
  const [category, setCategory] = useState<string>(() => (
    loadRecentEmojiFiles().length > 0 ? RECENTS_TAB : ''
  ));
  /** Posés mémorisés — rechargés à l'ouverture et après chaque posage réussi (événement émis par
   *  recordRecentEmoji côté board ; le panneau vit pendant ce temps). */
  const [recents, setRecents] = useState<string[]>(() => loadRecentEmojiFiles());

  useEffect(() => {
    const onUpdated = () => setRecents(loadRecentEmojiFiles());
    window.addEventListener(RECENTS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(RECENTS_UPDATED_EVENT, onUpdated);
  }, []);

  /** Index chargé au premier rendu puis caché module — vide pendant le tick de fetch local. */
  const [emojiIndex, setEmojiIndex] = useState<EmojiSearchIndex | null>(null);
  useEffect(() => {
    let alive = true;
    void loadEmbeddedEmojiIndex().then((loaded) => { if (alive) setEmojiIndex(loaded); });
    return () => { alive = false; };
  }, []);

  // Recherche globale THEN catégorie pour la navigation sans requête (emoji-search) ; onglets = les
  // catégories réellement présentes dans le jeu.
  const entries = useMemo(() => emojiIndex?.entries ?? [], [emojiIndex]);
  // Catégorie par défaut dès que l'index est là (remplace l'ancien initializer sur EMOJI_INDEX).
  useEffect(() => {
    if (category === '' && entries.length > 0) {
      setCategory(visibleCategoryTabs(entries).find((tab) => tab.id !== 'all')?.id ?? 'all');
    }
  }, [entries, category]);
  const tabs = useMemo(() => visibleCategoryTabs(entries).filter((tab) => tab.id !== 'all'), [entries]);
  const results = useMemo(() => (entries.length === 0 ? [] : filterEmojiEntries(entries, query, category)), [entries, query, category]);

  /** Vignettes des posés récents — résolues par fichier depuis l'index ; un id disparu du jeu
   *  (régénération d'assets) est simplement omis, jamais une tuile cassée. */
  const recentEntries = useMemo(() => {
    if (recents.length === 0 || entries.length === 0) return [];
    const byFile = new Map(entries.map((entry) => [entry.file, entry]));
    return recents.map((file) => byFile.get(file)).filter((entry): entry is EmojiIndexEntry => Boolean(entry));
  }, [recents, entries]);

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
  const labelOf = (id: string) => EMOJI_CATEGORY_TABS.find((tab) => tab.id === id)?.label ?? '';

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

        {/* Recherche 100 % locale sur TOUT l'index — les symboles ne bornent pas la saisie. */}
        <form role="search" onSubmit={(event) => event.preventDefault()}>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un émoji…"
            aria-label="Rechercher un émoji"
            autoFocus
          />
        </form>

        {/* Rangée de symboles (présentation messagerie, demandeur 2026-12-11) : horloge = récents
            (masquée tant que rien n'est mémorisé), puis une icône par catégorie CLDR non vide —
            infobulle + aria-label portent le libellé FR. */}
        <div className="emoji-tabs" role="group" aria-label="Catégories d'émojis">
          {recentEntries.length > 0 && (
            <button
              type="button"
              data-emoji-panel=""
              className={`emoji-tab${!searching && category === RECENTS_TAB ? ' active' : ''}`}
              title="Récemment utilisés"
              aria-label="Récemment utilisés"
              aria-pressed={!searching && category === RECENTS_TAB}
              onClick={() => setCategory(RECENTS_TAB)}
            >
              <IconClock />
            </button>
          )}
          {tabs.map((tab) => {
            const Icon = CATEGORY_ICONS[tab.id];
            if (!Icon) return null; // catégorie sans symbole dessiné : atteignable via la recherche.
            return (
              <button
                key={tab.id}
                type="button"
                data-emoji-panel=""
                className={`emoji-tab${!searching && category === tab.id ? ' active' : ''}`}
                title={tab.label}
                aria-label={tab.label}
                aria-pressed={!searching && category === tab.id}
                onClick={() => setCategory(tab.id)}
              >
                <Icon />
              </button>
            );
          })}
        </div>

        {empty && <p className="muted emoji-empty">{emojiSearchEmptyMessage(query)}</p>}

        {/* Contenu d'UNE vue à la fois — titre de section en capitales comme la messagerie. La
            recherche remplace tout (résultats globaux sans titre ; état vide affiché ci-dessus) ;
            sinon : récents, ou la catégorie choisie ('all' = repli théorique index complet). */}
        {/* Lot rendu borné à GRID_DISPLAY_LIMIT — la recherche filtre l'index ENTIER, seule la
            liste affichée est plafonnée ; ligne d'indice vers l'affinage si tronqué. */}
        {searching ? (
          <>
            <div className="emoji-grid">
              {results.slice(0, GRID_DISPLAY_LIMIT).map((entry) => <EmojiTile key={entry.id} entry={entry} onPick={onPick} />)}
            </div>
            {results.length > GRID_DISPLAY_LIMIT && (
              <p className="muted emoji-grid-more">{results.length} émojis trouvés — les {GRID_DISPLAY_LIMIT} premiers affichés ; affinez la recherche.</p>
            )}
          </>
        ) : category === RECENTS_TAB && recentEntries.length > 0 ? (
          <>
            <p className="muted emoji-section-label">Récemment utilisés</p>
            <div className="emoji-grid">
              {recentEntries.map((entry) => <EmojiTile key={entry.id} entry={entry} onPick={onPick} />)}
            </div>
          </>
        ) : (
          <>
            {labelOf(category) !== '' && <p className="muted emoji-section-label">{labelOf(category)}</p>}
            <div className="emoji-grid">
              {results.slice(0, GRID_DISPLAY_LIMIT).map((entry) => <EmojiTile key={entry.id} entry={entry} onPick={onPick} />)}
            </div>
            {results.length > GRID_DISPLAY_LIMIT && (
              <p className="muted emoji-grid-more">{results.length} émojis — les {GRID_DISPLAY_LIMIT} premiers affichés ; affinez la recherche.</p>
            )}
          </>
        )}
      </aside>
    </>
  );
}