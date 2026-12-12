import { useEffect, useMemo, useRef, useState } from 'react';
import type { BoardThumbnail } from '../api';
import { filterEmojiEntries, loadEmbeddedEmojiIndex, visibleCategoryTabs, GRID_DISPLAY_LIMIT, type EmojiSearchIndex } from '../emoji-search';
import { CATEGORY_ICONS } from './EmojiPanel';

/**
 * story-vignettes-personnalisees-miro + story-vignette-emoji-recherche — sélecteur de vignette du
 * contrat UX (#selecteur-vignette), composant UNIQUE réutilisé aux deux points d'entrée (EXPERIENCE.md
 * #points-dentree) : le menu ⋮ des tuiles des récents et la puce icône de la barre du board ouvert.
 * En-tête (+ « Retour au défaut » conditionnel REQ-10), champ « Rechercher un emoji » à filtrage 100 %
 * local sur l'index OpenMoji FR embarqué, onglets catégories CLDR traduites FR (décision demandeur
 * « réutilise le code actuel » — visibleCategoryTabs sans « Tous », grille lazy-load comme EmojiPanel),
 * clic émoji = pose immédiate ; le pied mène aux flux zone/upload du socle.
 */

/** Drapeau session un-déclenchement « ouvrir le mode recadrage sur ce board » posé par l'accueil
 *  (hash-routes gelées → sessionStorage, précédent FOCUS_SEARCH_SESSION_KEY de NavDrawer). */
export const THUMBNAIL_CROP_SESSION_KEY = 'mira:thumb-crop';

/** Garde CLIENT avant envoi (EXPERIENCE.md #flux-upload) : PNG/JPEG ≤ 5 Mo — plafond confirmé
 *  demandeur (story Decision 2026-12-11). Le serveur revalidé magic bytes + taille (REQ-07). */
export const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024;

/** Copy du contrat UX (#etats-microcopy) — refus local nommé, vignette précédente inchangée. */
export const THUMBNAIL_REJECT_MESSAGE = 'Image refusée — PNG ou JPEG, 5 Mo maximum.';

/** Index FR/EN chargé À LA DEMANDE (même loader caché qu'EmojiPanel — sortie du bundle initial pour la
 *  vitesse générale, retour demandeur 2026-12-11) : le filtrage reste 100 % local sur cet index ;
 *  « zertyu » ne déclenche AUCUN envoi réseau (REQ-02/03 intacts). */

/** Copy d'état vide DU CONTRAT VIGNETTE — guillemets FR avec espaces insécables, requête telle que
 *  saisie (maquette écran 2). `emojiSearchEmptyMessage` porte le copy de l'autre story (« émoji »,
 *  sans guillemets) et n'est volontairement PAS réutilisé. */
export function thumbnailEmojiEmptyMessage(query: string): string {
  return `Aucun emoji trouvé pour «\u00a0${query.trim()}\u00a0»`;
}

interface Props {
  /** Vignette courante — pilote l'affichage conditionnel de « Revenir à l'illustration par défaut ». */
  thumbnail: BoardThumbnail | null | undefined;
  /** Envoi en cours : actions désactivées et libellé d'état discret (spinner du contrat #flux-upload). */
  busy?: boolean;
  /** Clic sur un émoji de la grille — pose immédiate par l'appelant (REQ-05) ; le sélecteur ne
   *  décide jamais du sort réseau, comme pour les flux zone/upload déjà délégués. */
  onPickEmoji(file: string): void;
  onChooseZone(): void;
  /** Fichier déjà validé client — l'appelant fait l'envoi réseau et ses toasts. */
  onUploadFile(file: File): void;
  /** Refus local nommé (format/taille) — l'appelant l'affiche tel quel (vignette inchangée). */
  onReject(message: string): void;
  onReset(): void;
}

export function ThumbnailPicker({ thumbnail, busy = false, onPickEmoji, onChooseZone, onUploadFile, onReject, onReset }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const hasThumbnail = Boolean(thumbnail);

  // ---------- sélecteur emoji : recherche locale + onglets catégories (REQ-01..REQ-04) ----------
  const [query, setQuery] = useState('');
  /** Onglet CLDR courant — « Tous » exclu du contrat vignette ; défaut résolu à l'arrivée de l'index. */
  const [category, setCategory] = useState<string>('');
  /** Index chargé au premier rendu puis caché module (EmojiPanel partage le même loader). */
  const [emojiIndex, setEmojiIndex] = useState<EmojiSearchIndex | null>(null);
  useEffect(() => {
    let alive = true;
    void loadEmbeddedEmojiIndex().then((loaded) => { if (alive) setEmojiIndex(loaded); });
    return () => { alive = false; };
  }, []);

  const entries = useMemo(() => emojiIndex?.entries ?? [], [emojiIndex]);
  useEffect(() => {
    if (category === '' && entries.length > 0) {
      setCategory(visibleCategoryTabs(entries).find((tab) => tab.id !== 'all')?.id ?? '');
    }
  }, [entries, category]);
  // Onglets réellement affichés (catégories présentes dans le jeu), recherche globale THEN catégorie —
  // filterEmojiEntries consommé TEL QUEL : si un ajustement s'imposait il se ferait avec ses tests.
  const tabs = useMemo(() => visibleCategoryTabs(entries).filter((tab) => tab.id !== 'all'), [entries]);
  const results = useMemo(() => (entries.length === 0 ? [] : filterEmojiEntries(entries, query, category)), [entries, query, category]);
  const searching = query.trim().length > 0;
  const empty = searching && results.length === 0;
  /** Libellé FR du titre de section — même source que les onglets (EMOJI_CATEGORY_TABS), '' si inconnu. */
  const categoryLabelOf = (id: string): string => tabs.find((tab) => tab.id === id)?.label ?? '';

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Remise à zéro AVANT validation : sélectionner deux fois le même fichier redéclenche le changement.
    event.target.value = '';
    if (!file) return;
    // MIME renseigné mais non conforme = refus nommé ; type vide/inconnu laissé passer — les magic
    // bytes SERVEUR tranchent (revue E5 : le client ne doit pas être plus strict que la règle métier).
    if (file.type && file.type !== 'image/png' && file.type !== 'image/jpeg') {
      onReject(THUMBNAIL_REJECT_MESSAGE);
      return;
    }
    if (file.size === 0 || file.size > THUMBNAIL_MAX_BYTES) {
      onReject(THUMBNAIL_REJECT_MESSAGE);
      return;
    }
    onUploadFile(file);
  }

  return (
    <div className="pill-floating thumb-picker" role="group" aria-label="Vignette du tableau" aria-busy={busy || undefined}>
      {/* En-tête façon maquette écran 2 : titre + retour au défaut conditionnel (#etats-microcopy —
          affiché seulement si une vignette personnalisée est active, REQ-06/REQ-10). */}
      <header className="thumb-picker-header">
        <strong>Vignette du tableau</strong>
        {/* data-thumb-picker : exclusion du habillage bouton générique (précédent [data-emoji-panel]). */}
        {hasThumbnail && (
          <button type="button" data-thumb-picker="" disabled={busy} onClick={onReset}>
            Retour au défaut
          </button>
        )}
      </header>

      {/* Recherche 100 % locale sur TOUT l'index embarqué — « soleil »/« SOLEIL » convergent
          (accents et casse ignorés), zéro envoi réseau quel que soit le résultat (REQ-02/03). */}
      <div className="thumb-picker-search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un emoji"
          aria-label="Rechercher un emoji"
          autoFocus
        />
      </div>

      {/* Rangée de SYMBOLES façon messagerie — MÊME système que la sélection émoji de la tool-rail
          (demandeur 2026-12-11) : catégories CLDR déjà livrées, symboles CATEGORY_ICONS exportés
          d'EmojiPanel réutilisés tels quels ; la saisie non vide cherche dans tout l'index. */}
      <div className="emoji-tabs" role="group" aria-label="Catégories d'émojis">
        {tabs.map((tab) => {
          const Icon = CATEGORY_ICONS[tab.id];
          if (!Icon) return null; // catégorie sans symbole dessiné : atteignable via la recherche.
          return (
            <button
              key={tab.id}
              type="button"
              data-thumb-picker=""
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

      {/* État vide AU COPY EXACT du contrat — guillemets FR, requête telle que saisie ; aucune
          mutation émise (REQ-04 : fermer sans clic laisse la vignette inchangée). */}
      {empty && <p className="muted thumb-picker-empty">{thumbnailEmojiEmptyMessage(query)}</p>}

      {/* Grille défilante des visuels locaux — lazy loading côté DOM comme EmojiPanel ; clic = pose
          immédiate déléguée à l'appelant (le toast « Vignette mise à jour. » est de lui). */}
      {!empty && (
        <>
          {/* Titre de section en capitales au-dessus de la grille — même convention que le panneau
              messagerie ; absent pendant la recherche globale (résultats sans titre). */}
          {!searching && categoryLabelOf(category) !== '' && (
            <p className="muted emoji-section-label">{categoryLabelOf(category)}</p>
          )}
          <div className="thumb-picker-grid">
          {/* Lot rendu borné (même plafond que le panneau rail — lenteur demandeur 2026-12-11) ;
              la recherche couvre toujours l'index entier. */}
          {results.slice(0, GRID_DISPLAY_LIMIT).map((entry) => (
            <button
              key={entry.id}
              type="button"
              data-thumb-picker=""
              disabled={busy}
              /* MÊME habillage que les tuiles de la rail (.emoji-hit : bordure nulle, hover contour
                 bleu) — demande demandeur 2026-12-11 ; le data-thumb-picker suffit à exclure le
                 habillage bouton générique, aucun CSS dédié ici. */
              className="emoji-hit"
              title={entry.label ?? entry.name ?? entry.id}
              aria-label={`Choisir l'émoji ${entry.label ?? entry.name ?? entry.id}`}
              onClick={() => onPickEmoji(entry.file)}
            >
                <img src={`/openmoji/emoji/${entry.file}`} alt="" loading="lazy" draggable={false} />
              </button>
            ))}
          </div>
          {results.length > GRID_DISPLAY_LIMIT && (
            <p className="muted emoji-grid-more">{results.length} émojis — les {GRID_DISPLAY_LIMIT} premiers affichés ; affinez la recherche.</p>
          )}
        </>
      )}

      {/* Pied du contrat : les deux flux socle restent accessibles depuis le sélecteur. */}
      <footer className="thumb-picker-footer">
        <button type="button" data-thumb-picker="" className="thumb-pick-link" disabled={busy} onClick={onChooseZone}>
          Sélectionner sur le tableau
        </button>
        <button type="button" data-thumb-picker="" className="thumb-pick-chip" disabled={busy} onClick={() => fileRef.current?.click()}>
          {/* Envoi en vol : retour discret sans spinner dédié — libellé d'état (contrat #flux-upload). */}
          {busy ? 'Envoi…' : 'Charger'}
        </button>
      </footer>

      {/* Sélecteur fichier natif caché (contrat #flux-upload) — le clic passe par l'action visible. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onFileChange}
      />
    </div>
  );
}