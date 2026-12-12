import { useEffect, useRef, useState } from 'react';
import { ApiError, api, type Board } from '../api';
import { THUMBNAIL_CROP_SESSION_KEY, ThumbnailPicker } from './ThumbnailPicker';
import { ZoneThumbArt } from './ThumbnailArt';
import type { ThumbElement } from '../boardThumbArt';
import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../tileArt';

/** Grille TUILES des tableaux — extraite de HomeView (story S8 / vignettes personnalisées) pour la
 *  page Favoris (renégociation demandeur 2026-12-12 : sélecteur liste/tuiles sur cette page aussi).
 *  Source unique assumée : un deuxième consommateur nommé justifie le partage — les deux surfaces
 *  rendent EXACTEMENT les mêmes tuiles (aperçu, pastille, nom, « Mis à jour », menu ⋮ de vignette).
 *  Le parent garde la propriété des données (`boards` + `onThumbnailPatched`) ; tout l'état du flux
 *  vignette vit ici — y compris le toast bas local (#etats-microcopy), rendu en position fixed. */

interface Props {
  /** Tuiles à rendre (déjà filtrées par la vue hôte). */
  boards: Board[];
  /** Répercussion d'une vignette modifiée dans l'état de la vue hôte (miroir du patchBoardThumbnail S8). */
  onThumbnailPatched(boardId: string, thumbnail: Board['thumbnail']): void;
}

export function BoardTiles({ boards, onThumbnailPatched }: Props) {
  /** Échappée du bouton ⋮ ouverte sur CE board ; deux temps : le menu (« Modifier la vignette »,
   *  retour au défaut conditionnel), puis le sélecteur complet (#selecteur-vignette). */
  const [thumbMenuId, setThumbMenuId] = useState<string | null>(null);
  /** Board dont l'échappée affiche le SÉLECTEUR (et non le menu intermédiaire) — story emoji. */
  const [thumbPickerBoardId, setThumbPickerBoardId] = useState<string | null>(null);
  /** Board dont l'upload est en vol — une seule écriture à la fois, actions désactivées. */
  const [thumbBusyBoardId, setThumbBusyBoardId] = useState<string | null>(null);
  const [note, setNote] = useState<{ message: string; error?: boolean } | null>(null);

  /** Toast local — même pattern que CanvasBoard showToast (délibérément dupliqué : extraire un
   *  composant partagé toucherait le code E03 pour rien ; Design Notes du plan). */
  function showNote(message: string, error = false) {
    setNote({ message, error });
    window.setTimeout(() => setNote((current) => (current?.message === message ? null : current)), 5000);
  }

  /** Éléments chargés pour dessiner les vignettes de type zone (module pur boardThumbArt). */
  const [zoneElements, setZoneElements] = useState<Map<string, ThumbElement[]>>(new Map());
  const zoneFetchedRef = useRef<Set<string>>(new Set());

  // Les vignettes zone ont besoin des éléments réels — un fetch par board à vignette zone, tenté une fois.
  useEffect(() => {
    const pending = boards.filter((board) => board.thumbnail?.kind === 'zone' && !zoneFetchedRef.current.has(board.id));
    for (const board of pending) zoneFetchedRef.current.add(board.id); // tentative marquée même en échec : pas de boucle de retry.
    void Promise.all(
      pending.map(async (board) => {
        try {
          const els = await api.listElements(board.id);
          setZoneElements((prev) => new Map(prev).set(board.id, els));
        } catch { /* zone non representable : la tuile garde son illustration par défaut */ }
      }),
    );
  }, [boards]);

  /** REQ-06 — envoi de l'image validée côté client ; le refus serveur nommé s'affiche tel quel. */
  async function uploadThumbnailFor(board: Board, file: File) {
    if (thumbBusyBoardId) return; // un seul envoi à la fois.
    setThumbBusyBoardId(board.id);
    try {
      onThumbnailPatched(board.id, await api.uploadThumbnailImage(board.id, file));
      showNote('Vignette mise à jour.');
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Upload impossible.', true);
    } finally {
      setThumbBusyBoardId(null);
    }
  }

  /** REQ-10 — retour immédiat sans dialogue ; l'illustration par défaut reprend la main. */
  async function resetThumbnailFor(boardId: string) {
    try {
      onThumbnailPatched(boardId, await api.setThumbnailZone(boardId, null));
      showNote('Illustration par défaut rétablie.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Retour au défaut impossible.', true);
    }
  }

  /** story-vignette-emoji-recherche (REQ-05) — clic émoji du sélecteur : pose immédiate, toast
   *  « Vignette mise à jour. », échappée refermée ; refus serveur nommé → vignette inchangée. */
  async function setEmojiThumbnailFor(board: Board, file: string) {
    if (thumbBusyBoardId) return; // un seul envoi à la fois — même drapeau que l'upload frère : clics rapides ≠ PUT concurrents.
    setThumbBusyBoardId(board.id); // posé AVANT l'await ; grille désactivée via busy tant que le drapeau tient.
    try {
      onThumbnailPatched(board.id, await api.setThumbnailEmoji(board.id, file));
      closeThumbMenu();
      showNote('Vignette mise à jour.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showNote(err instanceof ApiError ? err.message : 'Vignette impossible.', true);
    } finally {
      setThumbBusyBoardId(null);
    }
  }

  /** Fermeture de l'échappée ⋮ dans ses deux temps — sélecteur ET menu intermédiaire. */
  function closeThumbMenu() {
    setThumbMenuId(null);
    setThumbPickerBoardId(null);
  }

  /** Point d'entrée carte (#flux-choix-zone) : drapeau session un-déclenchement puis navigation —
   *  hash-routes gelées, précédent FOCUS_SEARCH_SESSION_KEY. Le board s'ouvre en mode recadrage. */
  function chooseZoneFor(boardId: string) {
    try { window.sessionStorage.setItem(THUMBNAIL_CROP_SESSION_KEY, boardId); } catch { /* stockage indisponible : entrée manuelle possible depuis la barre du board */ }
    closeThumbMenu();
    window.location.hash = `#/board/${encodeURIComponent(boardId)}`;
  }

  return (
    <>
      <ul className="recent-grid">
        {boards.map((board) => {
          const updated = formatDay(board.updatedAt ?? board.createdAt);
          return (
          <li key={board.id}>
            {/* Tuiles Miro-like (story-tuiles-recents-miro) : aperçu sobre + badge pastille
                bas-gauche, pied nom puis « Mis à jour » — la liste vit dans BoardsTable. */}
            <>
              <a href={`#/board/${encodeURIComponent(board.id)}`} className="recent-tile">
                {/* story-vignettes-personnalisees-miro (REQ-06/REQ-09) : la vignette personnalisée
                    REMPLACE l'illustration par défaut ; badge pastille conservé au-dessus. */}
                <span className={`tile-thumb${board.thumbnail?.kind === 'emoji' ? ' tile-thumb--emoji' : ''}`} aria-hidden="true">
                  {board.thumbnail?.kind === 'image' ? (
                    <img className="tile-thumb-img" src={board.thumbnail.url} alt="" />
                  ) : board.thumbnail?.kind === 'zone' ? (
                    <ZoneThumbArt boardId={board.id} zone={board.thumbnail} elements={zoneElements.get(board.id) ?? []} />
                  ) : board.thumbnail?.kind === 'emoji' ? (
                    /* story-vignette-emoji-recherche (REQ-05) — visuel OpenMoji local centré
                       (~56 px) sur fond sunken, gabarit 16/9 de .tile-thumb intact. */
                    <img className="tile-thumb-emoji-img" src={`/openmoji/emoji/${board.thumbnail.file}`} alt="" />
                  ) : (
                    /* Aucune vignette : illustration par défaut colorée (story-illustrations-defaut-colorees). */
                    <TileThumbArt boardId={board.id} />
                  )}
                  <span className="tile-badge">
                    <span
                      className="board-dot"
                      style={{ background: board.color ?? 'var(--color-line)' }}
                    />
                  </span>
                </span>
                {/* title = nom lisible au survol quand l'ellipsis tronque (revue n°6) ;
                    ligne « Mis à jour » OMISE si la date manque — même comportement que
                    la liste, qui masque un champ vide plutôt que d'afficher « — » (n°5). */}
                <span className="tile-name" title={board.name}>{board.name}</span>
                {updated && <span className="tile-meta muted">Mis à jour&nbsp;: {updated}</span>}
              </a>
              {/* REQ-01 — menu ⋮ des tuiles : entrée « Choisir une zone » / « Uploader une image ».
                  Les tableaux sont par compte (GET /api/boards filtre user_id) : toutes les tuiles
                  affichées sont personnalisables ici ; le serveur revalidate l'écriture (REQ-12). */}
              <button
                type="button"
                className="tile-thumb-btn"
                aria-label={`Options de vignette pour ${board.name}`}
                aria-expanded={thumbMenuId === board.id}
                onClick={() => {
                  // Bascule ⋮ : l'échappée revient toujours à SON premier temps (le menu).
                  if (thumbMenuId === board.id) { closeThumbMenu(); return; }
                  setThumbPickerBoardId(null);
                  setThumbMenuId(board.id);
                }}
              >
                ⋮
              </button>
              {thumbMenuId === board.id && (
                <>
                  {/* Couche clic-hors — même sort que le scrim du menu tableau. */}
                  <div className="tile-thumb-scrim" aria-hidden="true" onClick={closeThumbMenu} />
                  <div className="tile-thumb-pop">
                    {thumbPickerBoardId === board.id ? (
                      /* Temps 2 — sélecteur unique du contrat #selecteur-vignette : emoji +
                         recherche FR ; les flux zone/upload vivent dans son pied. */
                      <ThumbnailPicker
                        thumbnail={board.thumbnail}
                        busy={thumbBusyBoardId === board.id}
                        onPickEmoji={(file) => void setEmojiThumbnailFor(board, file)}
                        onChooseZone={() => chooseZoneFor(board.id)}
                        onUploadFile={(file) => void uploadThumbnailFor(board, file)}
                        onReject={(message) => showNote(message, true)}
                        onReset={() => void resetThumbnailFor(board.id)}
                      />
                    ) : (
                      /* Temps 1 — menu ⋮ : « Modifier la vignette » ouvre le sélecteur ; le
                         retour au défaut reste conditionnel (contrat #etats-microcopy REQ-06).
                         Les tableaux sont par compte : tuiles toutes personnalisables ici. */
                      <div className="pill-floating thumb-menu" role="group" aria-label="Vignette du tableau">
                        <button type="button" onClick={() => setThumbPickerBoardId(board.id)}>
                          Modifier la vignette
                        </button>
                        {board.thumbnail && (
                          <>
                            <div className="thumb-menu-sep" aria-hidden="true" />
                            <button type="button" disabled={thumbBusyBoardId === board.id} onClick={() => void resetThumbnailFor(board.id)}>
                              Revenir à l'illustration par défaut
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          </li>
          );
        })}
      </ul>

      {/* Toast local des actions vignette — copy du contrat #etats-microcopy ; refus en variante rouge. */}
      {note && (
        <div className={`toast home-note${note.error ? ' error' : ''}`} role="status">
          {note.message}
        </div>
      )}
    </>
  );
}

/** story-illustrations-defaut-colorees (REQ-01/REQ-02) — illustration PAR DÉFAUT de la tuile :
 *  composition colorée déterministe par `board.id` (module pur tile-art), jamais le quadrillage
 *  vide du board. Le fond pastel porte un jeton --tile-art-bg-* : thème sombre assombri sans JS.
 *  Dimensions pilotées par le CSS (.tile-thumb-art en absolute inset 0) — la boîte 16/9 vient de
 *  .tile-thumb, donc squelette et tuile peuplée gardent le même gabarit (REQ-03). */
export function TileThumbArt({ boardId }: { boardId: string }) {
  const art = tileArtFor(boardId);
  return (
    /* Dimensions intrinsèques explicites (doctrine vignette template — revue quick itération 0) :
       filet si la classe de dimensionnement venait à être retirée ; le CSS absolute/inset prime. */
    <svg className="tile-thumb-art" width={320} height={180} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x={0} y={0} width={320} height={180} fill={`var(--tile-art-${TILE_BG_TOKENS[art.paletteIndex]})`} />
      {COMPOSITIONS[art.composition].map((shape, index) => {
        const fill = `var(--tile-art-${shape.color})`;
        if (shape.kind === 'circle') {
          return <circle key={index} cx={shape.x + shape.width / 2} cy={shape.y + shape.height / 2}
            r={Math.min(shape.width, shape.height) / 2} fill={fill} />;
        }
        const rotate = shape.rotate === undefined ? undefined
          : `rotate(${shape.rotate} ${shape.x + shape.width / 2} ${shape.y + shape.height / 2})`;
        return <rect key={index} x={shape.x} y={shape.y} width={shape.width} height={shape.height}
          rx={shape.pill ? shape.height / 2 : 8} fill={fill} transform={rotate} />;
      })}
    </svg>
  );
}

/** Date courte FR (jour/mois/année) pour le pied des tuiles — « Mis à jour : … » façon Miro,
 *  sans l'heure ni d'auteur (décisions 2026-12-09/2026-12-10). Chaîne vide si donnée absente :
 *  la ligne est alors omise, comme les champs vides de la vue liste. */
function formatDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', { dateStyle: 'short' });
}