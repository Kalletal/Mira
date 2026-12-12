import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import type { BoardElement } from '../api';
import { toScreen, type Viewport } from '../viewport';
import { COLLAPSED_ACTION_BAR_SIZE, CONTEXT_MENU_GROUPS, FRAME_FORMATS, FRAME_RATIO_IDS, ORGANIZER_ENTRIES, planActionBarPlacement, planBulkAction, planContextMenu, rectsIntersect, swatchColorActive, type ContextEntryPlan, type ContextMenuEntry, type FrameRatioId, type Rect } from '../selection';

/**
 * Pilule contextuelle ancrée sur la sélection (S6 REQ-15/REQ-16 → epic-toolbar-contextuel-element S1) :
 * pilule flottante posée près de l'union des boîtes écran — au-dessus par défaut, en dessous si near-edge
 * haut, bornes latérales clampées dans le canvas ; repli pastille « ⋯ » quand la pilule pleine ne tient pas
 * horizontalement (manque de place réel, pas un breakpoint). Le mono-sélection conserve les comportements E02
 * à l'identique (verrous nommés, refus protégé autrui, suppression danger) ; la multi-sélection applique
 * couleur/verrous/suppression au groupe via des callbacks émis au board.
 *
 * epic-toolbar-contextuel-element S1 — reprise « à l'identique » de miro-menu-plus-element-2026-12-12.png :
 * les contrôles E02 existants RESTENT en surface dans la pilule (décision demandeur 2026-12-12 Q1=A, rien ne
 * migre avant S2–S5) et un bouton ⋮ terminal ouvre le menu du planner pur `planContextMenu` : Copier ·
 * Dupliquer · Supprimer · Créer un cadre dispatchent sur les handlers actuels du board (REQ-04), « Verrouiller »
 * sur barLock E02, tout ce qui n'a pas d'engine sort grisée « bientôt » inerte (Q2=A + Never z-order/calques/
 * liens/styles/modèle/export/Info). La variante multi est un livrable S5 — le ⋮ n'existe qu'en mono-sélection.
 *
 * Ancrage live sans re-render par frame : `reposition()` (handle impératif appelé par le board dans
 * applyViewport sous wheel/pan, et par useLayoutEffect à chaque rendu) mute le style left/top en peinture
 * directe — doctrine GPU du canvas existant, aucun state ajouté au geste.
 */

export interface SelectionActionBarHandle {
  /** Repositionne la pilule/pastille sur l'union écran courante (à appeler sous zoom/pan). */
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
  /** epic-toolbar-contextuel-element S1 (REQ-04) — « Copier » du menu ⋮ : presse-papiers de session
   *  (performCopy côté board), ZÉRO appel serveur ; routed au board. */
  onMenuCopy(): void;
  /** epic-toolbar-contextuel-element S1 (REQ-04) — « Dupliquer » du menu ⋮ : copie décalée des
   *  sélections (performDuplicate côté board), presse-papiers inchangé ; routed au board. */
  onMenuDuplicate(): void;
  /** Recette demandeur (renégociée 2026-12-13) : true → pilule ET menu cachés. Le board le porte pour
   *  `dragging || latch` : pan caméra actif OU pan GLISSÉ non soldé — le masquage persiste au relâcher et
   *  ne se solde que sur un geste de sélection canvas (clic élément / marquee), comme Miro. Signal LECTURE
   *  SEULE du board depuis ses handlers pointer existants : moteur gestures, viewport.ts et sélection non touchés. */
  hiddenByPan?: boolean;
  /** Handle impératif React 19 (ref en prop) — reposition() appelle sous zoom/pan. */
  ref?: Ref<SelectionActionBarHandle>;
}

/** Palette texte/forme — Miro-like : encre + six couleurs (transportée depuis CanvasBoard, S6). */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

/** Dimensions de repli avant première mesure DOM (le layout effect corrige avant peinture). */
const FALLBACK_BAR = { width: 320, height: 40 };

/** Écart du menu ⋮ sous la pilule et marge de retournement dans le conteneur (px écran) — alignés
 *  sur ACTION_BAR_GAP_PX / PLACEMENT_EDGE_PAD_PX côté pur. */
const CTX_MENU_GAP = 8;
const CTX_FLIP_PAD = 8;

export function SelectionActionBar({ selectedElements, pseudo, selectionBoxes, containerRef, vpRef, onColor, onLock, onUnlock, onDelete, onCreateFrame, onFrameRatio, onMenuCopy, onMenuDuplicate, hiddenByPan = false, ref }: Props) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  /** Repli auto détecté (manque de place réel) — tant que l'utilisateur n'a pas déplié. */
  const [autoCollapsed, setAutoCollapsed] = useState(false);
  /** Dépliage explicite depuis la pastille ⋯ : prime sur le repli auto jusqu'au prochain changement de sélection. */
  const [userExpanded, setUserExpanded] = useState(false);

  // ---------- menu ⋮ contextuel (S1) — disclosure simple façon .board-menu du titre ----------
  const [ctxOpen, setCtxOpen] = useState(false);
  /** Sous-menu « Organiser » ouvert (z-order/calques grisés — ouverture = navigation pure, pas une action). */
  const [organizerOpen, setOrganizerOpen] = useState(false);
  /** Décalage mesuré du sous-menu sur la hauteur de sa ligne (même sort que Préférences du menu ⋮ tableau). */
  const [organizerTop, setOrganizerTop] = useState(0);
  /** Retournement mesuré du popover quand le cadre ne donne pas place en dessous/à droite (.canvas-container
   *  overflow:hidden — aucune chrome fantôme hors cadre visible, INV-T3). */
  const [subVertFlip, setSubVertFlip] = useState(false); // sous-menu ouvert vers la GAUCHE de la pilule si pas de place à droite.

  const ctxMenuRef = useRef<HTMLDivElement | null>(null);
  const organizerRowRef = useRef<HTMLButtonElement | null>(null);
  const subPanelRef = useRef<HTMLDivElement | null>(null);
  /** Déclencheur ⋮ — reçoit le focus restitué à la fermeture clavier (Échap, EXPERIENCE.md L96). */
  const ctxTriggerRef = useRef<HTMLButtonElement | null>(null);

  const mono = selectedElements.length === 1 ? selectedElements[0] : null;
  const selectionKey = selectedElements.map((el) => el.id).join('|');

  // Toute nouvelle sélection ré-évalue le repli (le dépliage manuel ne survit pas au geste suivant).
  useEffect(() => {
    setUserExpanded(false);
    setAutoCollapsed(false);
  }, [selectionKey]);

  // Fermeture du menu ⋮ AVANT PAINTRE au changement de sélection — un useLayoutEffect, pas le post-peinture :
  // aucune frame où le popover contextuel survivrait d'une sélection à l'autre.
  useLayoutEffect(() => {
    setCtxOpen(false);
    setOrganizerOpen(false);
  }, [selectionKey]);

  /** Placement du menu ⋮ OUVERT — recalculé et peint en mutation DIRECTE (attribut data-horiz + offset
   *  inline de bornage vertical) à chaque passage de place() : pan/zoom live, resize fenêtre. AUCUN state
   *  ajouté au geste (doctrine GPU conservée). Parité Miro (recette demandeur 2026-12-12) : pose par défaut
   *  À DROITE du bouton ⋮, bord haut aligné sur la pilule ; toutes les garanties de CONTAINMENT restent :
   *  bascule à gauche si le côté droit ne tient pas et que le miroir tient entièrement, bornage vertical
   *  dans .canvas-container (et défilement interne si le menu dépasse le cadre lui-même) — jamais de chrome
   *  fantôme hors du conteneur overflow:hidden. */
  const paintCtxPlacement = useCallback(() => {
    const container = containerRef.current;
    const pill = nodeRef.current;
    const menu = ctxMenuRef.current;
    if (!container || !pill || !menu) return; // pas de popover monté — rien à repeindre.
    const cb = container.getBoundingClientRect();
    const pb = pill.getBoundingClientRect();
    // offsetWidth/Height sont indépendants de la position posée ; les overrides inline sont remis à zéro
    // avant chaque passe (seul le dernier état calculé subsiste).
    const mw = menu.offsetWidth;
    const mh0 = menu.offsetHeight;
    menu.style.top = '';
    menu.style.maxHeight = '';
    menu.style.overflowY = '';

    // Horizontal : la pose par défaut pend à DROITE de la pilule (CSS left calc(100%+écart)) ; bascule
    // 'left' seulement si ce côté déborde ET que le miroir tient ENTIÈREMENT, sinon on garde le défaut.
    const fitsRight = pb.right + CTX_MENU_GAP + mw <= cb.right - CTX_FLIP_PAD;
    const fitsLeft = pb.left - CTX_MENU_GAP - mw >= cb.left + CTX_FLIP_PAD;
    menu.dataset.horiz = !fitsRight && fitsLeft ? 'left' : 'right';

    // Vertical : ancré haut ≈ pilule (base CSS top:0) ; un débordement BAS se résout par bornage inline.
    // La hauteur AFFICHÉE (bornée à la place disponible) sert au calcul — l'intervalle de clamp ne s'inverse
    // donc JAMAIS ; menu plus haut que le cadre → hauteur bornée + défilement interne. Replié vers le haut
    // puis aux pads : le déclencheur peut être couvert — un menu ENTIÈREMENT dans le cadre prime.
    const mh = mh0;
    const availableH = cb.height - 2 * CTX_FLIP_PAD;
    if (mh > availableH) {
      menu.style.maxHeight = `${availableH}px`;
      menu.style.overflowY = 'auto';
    }
    // Position naturelle : haut aligné sur la pilule ; on ne peut remonter que dans le cadre (jamais vers
    // le bas — la pose Miro est haute). Inline « 0px » quand aucun bornage n'est nécessaire.
    const shownH = Math.min(mh, availableH);
    const topLimit = Math.max(cb.top + CTX_FLIP_PAD, cb.bottom - CTX_FLIP_PAD - shownH);
    const topViewport = Math.max(cb.top + CTX_FLIP_PAD, Math.min(pb.top, topLimit));
    menu.style.top = `${topViewport - pb.top}px`;
  }, [containerRef]);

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
    // Pan caméra actif → chrome caché immédiatement (recette demandeur) ; le menu ⋮ et sa scrim (enfants)
    // suivent la pastille : aucune interception de geste pendant le pan (INV-T3 conservée).
    node.style.visibility = visible && !hiddenByPan ? '' : 'hidden';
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
    // Menu ⋮ ouvert : re-placé à CHAQUE passage (pan/zoom live via reposition(), resize fenêtre) pour
    // rester ENTIÈREMENT dans le cadre — mutation directe, aucun state ajouté au geste.
    paintCtxPlacement();
    // Manque de place réel détecté à la mesure → bascule en pastille (rendu suivant re-placera).
    if (plan.collapsed && !autoCollapsed) setAutoCollapsed(true);
  }, [selectionBoxes, containerRef, vpRef, autoCollapsed, userExpanded, hiddenByPan, paintCtxPlacement]);

  // Handle reconstruit à chaque rendu : la closure place() porte toujours l'état courant (auto/dépli).
  useImperativeHandle(ref, () => ({ reposition: place }), [place]);

  // Ancrage avant peinture à chaque rendu (sélection, dépliage, bascule auto) — mutation directe.
  useLayoutEffect(() => {
    place();
  });



  /** Mesure du sous-menu « Organiser » : ancré sur la hauteur de sa ligne (sort Préférences), retourné à
   *  GAUCHE quand le cadre ne donne pas la place à droite. Lit le menu DÉJÀ placé par paintCtxPlacement
   *  (layout effect sans deps exécuté avant celui-ci à chaque rendu) — pas de state ajouté au geste. */
  useLayoutEffect(() => {
    if (!ctxOpen || !organizerOpen) return;
    setOrganizerTop(organizerRowRef.current?.offsetTop ?? 0);
    const container = containerRef.current;
    const menu = ctxMenuRef.current;
    const sub = subPanelRef.current;
    if (container && menu && sub) {
      const cb = container.getBoundingClientRect();
      const mb = menu.getBoundingClientRect();
      setSubVertFlip(mb.right + CTX_MENU_GAP + sub.offsetWidth <= cb.right ? false : mb.left - sub.offsetWidth >= cb.left);
    }
  }, [ctxOpen, organizerOpen, containerRef]);

  // Resize fenêtre : le manque de place (trigger du repli) évolue avec la viewport réelle.
  useEffect(() => {
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  // Les gestes canvas ne traversent pas la pilule : aucun marquee/double-clic-fantôme derrière elle.
  const contain = (event: React.SyntheticEvent) => event.stopPropagation();

  /** Fermeture du menu ⋮ (scrim clic-hors, déclencheur re-cliqué) — sous-menu refermé avec lui. */
  const closeCtxMenu = useCallback(() => {
    setCtxOpen(false);
    setOrganizerOpen(false);
  }, []);

  /** Échap sur la pilule : UN couche par appui (précédent « Échap ferme une couche par appui », revue
   *  quick S3) — d'abord le sous-menu Organiser s'il est ouvert, sinon tout referme ; le geste ne passe
   *  PAS à la hiérarchie Échap du board (stopPropagation avant son listener window en bubbling) et le
   *  focus est restitué au déclencheur .ctx-trigger (EXPERIENCE.md L96 : popovers fermés par Échap avec
   *  restitution du focus). Hors menu : la hiérarchie board existante garde la main sans interférence. */
  const onCtxKeyDown = (event: React.KeyboardEvent) => {
    if (!ctxOpen || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation(); // UN couche par appui : ce geste ne descend PAS vers la sélection du board.
    if (organizerOpen) { setOrganizerOpen(false); return; } // 1er Échap : referme le sous-menu Organiser seul, menu ⋮ ouvert reste.
    closeCtxMenu();
    ctxTriggerRef.current?.focus(); // restitution clavier — l'attention revient au déclencheur à la fermeture.
  };

  // ---------- plan du menu ⋮ : planner pur (états seuls, jamais les effets — doctrine planBulkAction) ----------
  const ctxPlan = mono ? planContextMenu(mono, pseudo) : null;
  const organizerStates = new Map<string, ContextEntryPlan>(ctxPlan?.organizer.map((state) => [state.id, state]) ?? []);

  /** Dispatch des entrées câblées (REQ-04) — UNIQUEMENT les ids du planner ; le menu ne connaît aucun
   *  effet : chaque handler reste celui du board (presse-papiers de session, pipeline verrous E02). */
  const runWiredEntry = (id: string): boolean => {
    switch (id) {
      case 'copy': onMenuCopy(); return true;
      case 'duplicate': onMenuDuplicate(); return true;
      case 'delete': onDelete(); return true;
      case 'lock': onLock('simple'); return true; // engine verrous E02 — même handler que le bouton pilule.
      case 'create-frame': onCreateFrame(); return true;
      default: return false; // jamais atteint : l'entrée grisée est disabled et n'y dispatche pas (REQ-05).
    }
  };

  /** Glyphe de droite d'une entrée — capture verbatim (« › » chevrons, ⓘ modèle). */
  const glyphFor = (entry: ContextMenuEntry) => {
    if (!entry.glyph) return null;
    return entry.glyph === 'chevron'
      ? <span className="ctx-glyph" aria-hidden="true">›</span>
      : <span className="ctx-glyph" aria-hidden="true">ⓘ</span>;
  };

  /** Ligne d'une entrée du registre principal. Les entrées sans engine sont des boutons NATIVEMENT
   *  disabled — inertes au clic et au clavier, jamais focusables (convention rail-soon de ToolRail),
   *  avec le marqueur « bientôt » à droite (REQ-05). Exception : « Organiser » est une NAVIGATION vers
   *  son sous-menu (toujours interactivable) — ses cinq entrées internes restent grisées. */
  const renderCtxItem = (entry: ContextMenuEntry) => {
    if (entry.id === 'organize') {
      return (
        <button
          key={entry.id}
          type="button"
          ref={organizerRowRef}
          className={`ctx-item${organizerOpen ? ' ctx-open' : ''}`}
          aria-expanded={organizerOpen}
          onClick={() => setOrganizerOpen((open) => !open)}
        >
          <span className="ctx-label">{entry.label}</span>
          {glyphFor(entry)}
        </button>
      );
    }
    const state = ctxPlan?.entries.find((candidate) => candidate.id === entry.id);
    const wired = state?.wired ?? false;
    const enabled = state?.enabled ?? false;
    if (wired && enabled) {
      return (
        <button
          key={entry.id}
          type="button"
          className="ctx-item"
          onClick={() => { closeCtxMenu(); runWiredEntry(entry.id); }}
        >
          <span className="ctx-label">{entry.label}</span>
          {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
          {glyphFor(entry)}
        </button>
      );
    }
    // Entrée sans engine (grisée « bientôt ») OU câblée coupée par le verrou (protégé autrui / déjà
    // verrouillé, REQ-07/INV-T2) : bouton disabled — aucun effet au clic ni au clavier.
    return (
      <button
        key={entry.id}
        type="button"
        className="ctx-item ctx-soon-row"
        disabled
        title={!wired ? `Bientôt — ${entry.label}` : undefined}
        aria-label={!wired ? `${entry.label} — bientôt` : entry.label}
      >
        <span className="ctx-label">{entry.label}</span>
        {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
        {!wired && <span className="ctx-soon">bientôt</span>}
        {glyphFor(entry)}
      </button>
    );
  };

  const renderCollapsed = autoCollapsed && !userExpanded;

  if (renderCollapsed) {
    return (
      <div
        ref={nodeRef}
        className="pill-floating selection-pill action-pill"
        role="toolbar"
        aria-label={`Actions sur la sélection (${selectedElements.length} éléments)`}
        onPointerDown={contain}
        onDoubleClick={contain}
      >
        {/* Clic = déplie la pilule complète ancrée comme ci-dessus (trigger du repli : manque de place réel). */}
        <button type="button" aria-label="Plus d’actions sur la sélection" onClick={() => setUserExpanded(true)}>
          ⋯
        </button>
      </div>
    );
  }

  // ---------- Mode mono : comportements E02 à l'identique (matrice INV-1) + menu ⋮ terminal S1 ----------
  if (mono) {
    const foreignProtected = mono.lockLevel === 'protected' && mono.lockedBy !== pseudo;
    return (
      <div
        ref={nodeRef}
        className={`pill-floating selection-pill${ctxOpen ? ' ctx-open' : ''}`}
        role="toolbar"
        aria-label="Actions sur l’élément"
        onPointerDown={contain}
        onDoubleClick={contain}
        onKeyDown={onCtxKeyDown}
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

        {/* epic-toolbar-contextuel-element S1 — bouton ⋮ TERMINAL (capture verbatim) : ouvre le menu du
            planner pur sur les contrôles ci-dessus. Disclosure simple, pas de menu ARIA aux flèches —
            même sort que le menu ⋮ du titre de board (revue quick S3). */}
        <button
          ref={ctxTriggerRef}
          type="button"
          className="ctx-trigger"
          aria-label="Plus d’actions sur la sélection"
          aria-expanded={ctxOpen}
          onClick={() => setCtxOpen((open) => !open)}
        >
          ⋮
        </button>

        {ctxOpen && ctxPlan && (
          <>
            {/* Couche clic-hors transparent — tout clic en dehors referme le menu (sort .board-menu-scrim). */}
            <div className="ctx-scrim" aria-hidden="true" onClick={closeCtxMenu} />
            {/* Recette .board-menu recopiée en classes propres à la pilule (Design Notes : menus composés
                par contexte, tokens partagés) — posé ENFANT de la pilule : suit l'ancrage live et se cache
                avec elle hors cadre (INV-T3). */}
            <div
              ref={ctxMenuRef}
              className="pill-floating ctx-menu"
              role="group"
              aria-label="Plus d’actions sur la sélection"
              /* Pose par défaut à droite / top:0 tenus par la base CSS ; data-horiz (bascule gauche) et
                 l'offset vertical de bornage sont posés EN MUTATION DIRECTE par paintCtxPlacement (avant
                 peinture via le layout effect de place(), puis pan/zoom/resize) — jamais en props React. */
            >
              {CONTEXT_MENU_GROUPS.map((group, groupIndex) => (
                <Fragment key={`g${groupIndex}`}>
                  {/* Séparateurs verbatim de la capture : un filet entre chaque groupe du registre. */}
                  {groupIndex > 0 && <div className="ctx-sep" role="separator" />}
                  {group.map((entry) => renderCtxItem(entry))}
                </Fragment>
              ))}

              {/* Sous-menu « Organiser » — z-order/calques : cinq entrées verbatim toutes grisées « bientôt »
                  (Never du plan). Pas de contenu tiers derrière le chevron « Déplacer vers le calque ». */}
              {organizerOpen && (
                <div
                  ref={subPanelRef}
                  className="pill-floating ctx-sub"
                  role="group"
                  aria-label="Organiser la sélection"
                  style={{ top: organizerTop }} /* aligné verticalement sur la rangée Organiser (sort Préférences du menu ⋮ tableau) */
                  data-flip={subVertFlip ? 'left' : undefined}
                >
                  {ORGANIZER_ENTRIES.map((entry) => {
                    // État CONSOMMÉ du planner (jamais recopié ici) : les suites prouvent que z-order /
                    // calques sortent TOUJOURS grisées « bientôt » (Never) — disabled suit son enabled,
                    // repli désactivé si jamais l'entrée manquait au plan.
                    const state = organizerStates.get(entry.id);
                    return (
                      <button key={entry.id} type="button" className="ctx-item ctx-soon-row" disabled={state ? !state.enabled : true} title={`Bientôt — ${entry.label}`} aria-label={`${entry.label} — bientôt`}>
                        <span className="ctx-label">{entry.label}</span>
                        {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
                        {(state?.wired ?? false) === false && <span className="ctx-soon">bientôt</span>}
                        {glyphFor(entry)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  // ---------- Mode groupe : mêmes actions appliquées au groupe (REQ-16) — le menu ⋮ contextuel viendra en S5 ----------
  const ids = new Set(selectedElements.map((el) => el.id));
  // Actif d'un swatch : toutes les cibles couleur partagent la couleur (Design Notes — plus déduit d'un seul élément).
  const colorTargets = planBulkAction(selectedElements, ids, 'color', pseudo).targets;
  const anyLocked = selectedElements.some((el) => el.lockLevel !== 'none');

  return (
    <div
      ref={nodeRef}
      className="pill-floating selection-pill"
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