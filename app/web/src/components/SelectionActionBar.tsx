import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import type { BoardElement } from '../api';
import { toScreen, type Viewport } from '../viewport';
import { COLLAPSED_ACTION_BAR_SIZE, FRAME_FORMATS, FRAME_RATIO_IDS, planActionBarPlacement, planBulkAction, rectsIntersect, swatchColorActive, type FrameRatioId, type Rect } from '../selection';

/**
 * Barre d'actions contextuelle ancrée sur la sélection (S6, REQ-15/REQ-16) : pilule flottante
 * posée près de l'union des boîtes écran — au-dessus par défaut, en dessous si near-edge haut,
 * bornes latérales clampées dans le canvas ; repli pastille « ⋯ » quand la barre pleine ne tient
 * pas horizontalement (manque de place réel, pas un breakpoint). Le mono-sélection conserve les
 * comportements E02 à l'identique (verrous nommés, refus protégé autrui, suppression danger) ;
 * la multi-sélection applique couleur/verrous/suppression au groupe via des callbacks émis au board.
 *
 * Ancrage live sans re-render par frame : `reposition()` (handle impératif appelé par le board
 * dans applyViewport sous wheel/pan, et par useLayoutEffect à chaque rendu) muté le style left/top
 * en peinture directe — doctrine GPU du canvas existant, aucun state ajouté au geste.
 */

export interface SelectionActionBarHandle {
  /** Repositionne la barre/pastille sur l'union écran courante (à appeler sous zoom/pan). */
  reposition(): void;
}

interface Props {
  /** Éléments sélectionnés — ordre du board ; longueur ≥ 1 garantie (le board ne monte le composant que dès qu'il y a sélection). */
  selectedElements: BoardElement[];
  pseudo: string | null; // distinguo « mon verrou protégé » / autrui — mêmes règles que E02
  /** Boîtes MONDE de la sélection (union d'ancrage) ; projection écran vive via vpRef. */
  selectionBoxes: ReadonlyArray<Rect>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  vpRef: React.RefObject<Viewport>;
  onColor(color: string): void;
  onLock(level: 'simple' | 'protected'): void;
  onUnlock(): void;
  onDelete(): void;
  /** epic-cadre story 3 (REQ-06) — « Créer un cadre » : pose le cadre englobant la sélection (toute
   *  taille ≥ 1) avec marge constante, puis attache les membres non verrouillés ; routed au board. */
  onCreateFrame(): void;
  /** epic-cadre story 4 (REQ-13, décision A 2026-12-11) — entrée « ratio » MONO-CADRE : réduit le cadre
   *  au pur ratio choisi (largeur conservée, hauteur dérivée planFrameRatio) ; routed au board. */
  onFrameRatio(formatId: FrameRatioId): void;
  /** Handle impératif React 19 (ref en prop) — reposition() appelle sous zoom/pan. */
  ref?: Ref<SelectionActionBarHandle>;
}

/** Palette texte/forme — Miro-like : encre + six couleurs (transportée depuis CanvasBoard, S6). */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

/** Dimensions de repli avant première mesure DOM (le layout effect corrige avant peinture). */
const FALLBACK_BAR = { width: 320, height: 40 };

export function SelectionActionBar({ selectedElements, pseudo, selectionBoxes, containerRef, vpRef, onColor, onLock, onUnlock, onDelete, onCreateFrame, onFrameRatio, ref }: Props) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  /** Repli auto détecté (manque de place réel) — tant que l'utilisateur n'a pas déplié. */
  const [autoCollapsed, setAutoCollapsed] = useState(false);
  /** Dépliage explicite depuis la pastille ⋯ : prime sur le repli auto jusqu'au prochain changement de sélection. */
  const [userExpanded, setUserExpanded] = useState(false);

  const mono = selectedElements.length === 1 ? selectedElements[0] : null;
  const selectionKey = selectedElements.map((el) => el.id).join('|');

  // Toute nouvelle sélection ré-évalue le repli (le dépliage manuel ne survit pas au geste suivant).
  useEffect(() => {
    setUserExpanded(false);
    setAutoCollapsed(false);
  }, [selectionKey]);

  /** Peint la position courante : union écran des boîtes monde → planner pur → style inline direct. */
  const place = useCallback(() => {
    const node = nodeRef.current;
    const container = containerRef.current;
    if (!node || !container || selectionBoxes.length === 0) return;
    // Projection écran de l'union des boîtes monde (lecture vive du viewport — zoom/pan sans state).
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const box of selectionBoxes) {
      const tl = toScreen(vpRef.current, box.x, box.y);
      const br = toScreen(vpRef.current, box.x + box.w, box.y + box.h);
      minX = Math.min(minX, tl.x);
      minY = Math.min(minY, tl.y);
      maxX = Math.max(maxX, br.x);
      maxY = Math.max(maxY, br.y);
    }
    const union: Rect = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    // Repli rendu : la pastille est mesurée/placée avec ses dimensions connues (pas le DOM).
    const containerSize = { width: container.clientWidth, height: container.clientHeight };
    // Sélection entièrement pannée/zoomée hors du cadre : pas de chrome fantôme ancré sur un sujet
    // invisible — l'anti-pattern « barre déconnectée du sujet » de DESIGN.md (revue S6 ADV-8/EDGE-4).
    const visible = rectsIntersect(union, { x: 0, y: 0, w: containerSize.width, h: containerSize.height });
    node.style.visibility = visible ? '' : 'hidden';
    if (!visible) return;
    if (autoCollapsed && !userExpanded) {
      const plan = planActionBarPlacement(union, containerSize, COLLAPSED_ACTION_BAR_SIZE);
      node.style.left = `${plan.centerX}px`;
      node.style.top = `${plan.top}px`;
      return;
    }
    const measured = { width: node.offsetWidth || FALLBACK_BAR.width, height: node.offsetHeight || FALLBACK_BAR.height };
    const plan = planActionBarPlacement(union, containerSize, measured);
    node.style.left = `${plan.centerX}px`;
    node.style.top = `${plan.top}px`;
    // Manque de place réel détecté à la mesure → bascule en pastille (rendu suivant re-placera).
    if (plan.collapsed && !autoCollapsed) setAutoCollapsed(true);
  }, [selectionBoxes, containerRef, vpRef, autoCollapsed, userExpanded]);

  // Handle reconstruit à chaque rendu : la closure place() porte toujours l'état courant (auto/dépli).
  useImperativeHandle(ref, () => ({ reposition: place }), [place]);

  // Ancrage avant peinture à chaque rendu (sélection, dépliage, bascule auto) — mutation directe.
  useLayoutEffect(() => {
    place();
  });

  // Resize fenêtre : le manque de place (trigger du repli) évolue avec la viewport réelle.
  useEffect(() => {
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  // Les gestes canvas ne traversent pas la barre : aucun marquee/double-clic-fantôme derrière elle.
  const contain = (event: React.SyntheticEvent) => event.stopPropagation();

  const renderCollapsed = autoCollapsed && !userExpanded;

  if (renderCollapsed) {
    return (
      <div
        ref={nodeRef}
        className="pill-floating element-actionbar action-pill"
        role="toolbar"
        aria-label={`Actions sur la sélection (${selectedElements.length} éléments)`}
        onPointerDown={contain}
        onDoubleClick={contain}
      >
        {/* Clic = déplie la barre complète ancrée comme ci-dessus (trigger du repli : manque de place réel). */}
        <button type="button" aria-label="Plus d’actions sur la sélection" onClick={() => setUserExpanded(true)}>
          ⋯
        </button>
      </div>
    );
  }

  // ---------- Mode mono : comportements E02 à l'identique (matrice INV-1) ----------
  if (mono) {
    const foreignProtected = mono.lockLevel === 'protected' && mono.lockedBy !== pseudo;
    return (
      <div
        ref={nodeRef}
        className="pill-floating element-actionbar"
        role="toolbar"
        aria-label="Actions sur l’élément"
        onPointerDown={contain}
        onDoubleClick={contain}
      >
        {(mono.type === 'text' || mono.type === 'shape') && (
          <span className="swatches">
            {PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Couleur ${color}`}
                className={mono.payload.color === color ? 'swatch active' : 'swatch'}
                style={{ background: color }}
                disabled={foreignProtected || mono.lockLevel !== 'none'}
                onClick={() => onColor(color)}
              />
            ))}
          </span>
        )}

        {/* Verrous */}
        {mono.lockLevel === 'none' && (
          <>
            <button type="button" onClick={() => onLock('simple')}>
              🔒 Verrouiller
            </button>
            <button type="button" onClick={() => onLock('protected')}>
              🛡 Protéger
            </button>
          </>
        )}
        {mono.lockLevel === 'simple' && (
          <>
            <span className="muted">🔒 verrou posé par {mono.lockedBy ?? '—'}</span>
            <button type="button" onClick={onUnlock}>
              Lever le verrou
            </button>
          </>
        )}
        {mono.lockLevel === 'protected' && !foreignProtected && (
          <>
            <span className="muted">🛡 protégé par {mono.lockedBy ?? pseudo}</span>
            <button type="button" onClick={onUnlock}>
              Retirer la protection
            </button>
          </>
        )}
        {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement, pas d'échec muet. */}
        {mono.lockLevel === 'protected' && foreignProtected && (
          <span className="muted">🛡 verrou protégé par {mono.lockedBy ?? '—'} — modification refusée</span>
        )}

        {/* epic-cadre story 4 (REQ-13, décision A) — entrée « ratio » mono-CADRE : les trois ratios purs du
            registre story 2 (labels depuis FRAME_FORMATS, source de vérité unique des proportions). Mêmes
            désactivations que les swatches dès qu'un verrou est posé — un cadre verrouillé ne prend aucun
            ratio, sans geste muet. Chrome et replis inchangés : simple groupe de boutons dans la pilule. */}
        {mono.type === 'frame' && (
          <span className="frame-ratio-group" role="group" aria-label="Ratio du cadre">
            {FRAME_RATIO_IDS.map((ratioId) => (
              <button
                key={ratioId}
                type="button"
                disabled={foreignProtected || mono.lockLevel !== 'none'}
                onClick={() => onFrameRatio(ratioId)}
              >
                {FRAME_FORMATS.find((format) => format.id === ratioId)?.label ?? ratioId}
              </button>
            ))}
          </span>
        )}

        {/* epic-cadre story 3 (REQ-06) — le cadre naît de la sélection : toute taille ≥ 1 (le mono aussi). */}
        <button type="button" onClick={onCreateFrame}>
          Créer un cadre
        </button>

        <button type="button" className="danger" disabled={foreignProtected} onClick={onDelete}>
          Supprimer
        </button>
      </div>
    );
  }

  // ---------- Mode groupe : mêmes actions appliquées au groupe (REQ-16) ----------
  const ids = new Set(selectedElements.map((el) => el.id));
  // Actif d'un swatch : toutes les cibles couleur partagent la couleur (Design Notes — plus déduit d'un seul élément).
  const colorTargets = planBulkAction(selectedElements, ids, 'color', pseudo).targets;
  const anyLocked = selectedElements.some((el) => el.lockLevel !== 'none');

  return (
    <div
      ref={nodeRef}
      className="pill-floating element-actionbar"
      role="toolbar"
      aria-label={`Actions sur la sélection (${selectedElements.length} éléments)`}
      onPointerDown={contain}
      onDoubleClick={contain}
    >
      {(selectedElements.some((el) => el.type === 'text' || el.type === 'shape')) && (
        <span className="swatches">
          {PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Couleur ${color}`}
              className={swatchColorActive(colorTargets, selectedElements, color) ? 'swatch active' : 'swatch'}
              style={{ background: color }}
              onClick={() => onColor(color)}
            />
          ))}
        </span>
      )}

      <button type="button" onClick={() => onLock('simple')}>
        🔒 Verrouiller
      </button>
      <button type="button" onClick={() => onLock('protected')}>
        🛡 Protéger
      </button>
      {/* Lèvement groupe : cibles = tout sauf protégé autrui (planner pur) — les laissés intacts
          sont nommés au toast agrégé émis par le board, jamais muets (INV-2). */}
      {anyLocked && (
        <button type="button" onClick={onUnlock}>
          Lever le verrou
        </button>
      )}

      {/* epic-cadre story 3 (REQ-06) — « Créer un cadre » sur la sélection groupe comme sur le mono :
          bounding box + marge constante, membres non verrouillés attachés au passage. */}
      <button type="button" onClick={onCreateFrame}>
        Créer un cadre
      </button>

      <button type="button" className="danger" onClick={onDelete}>
        Supprimer
      </button>
    </div>
  );
}