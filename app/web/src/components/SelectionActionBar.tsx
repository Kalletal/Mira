import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import type { BoardElement, ShapeKind } from '../api';
import { toScreen, type Viewport } from '../viewport';
import { COLLAPSED_ACTION_BAR_SIZE, CONTEXT_MENU_GROUPS, FONT_FAMILIES, FRAME_FORMATS, FRAME_RATIO_IDS, ORGANIZER_ENTRIES, SHAPE_BAR_ENTRIES, SHAPE_BAR_SEPARATORS_AFTER, SHAPE_GRID_COLLAPSED_COUNT, SHAPE_OPTIONS, STICKY_BAR_ENTRIES, TEXT_BAR_ENTRIES, TEXT_BAR_SEPARATORS_AFTER, fontFamilyName, planActionBarPlacement, planBulkAction, planContextMenu, planShapeBar, planStickyBar, planTextBar, rectsIntersect, swatchColorActive, type ContextEntryPlan, type ContextMenuEntry, type FrameRatioId, type Rect, type ShapeBarEntry, type StickyBarEntry, type TextBarEntry } from '../selection';
/* Retours demandeur 2026-12-13 — parité capture Miro : glyphes de forme du rail réutilisés TELS QUELS dans
   la GRILLE « Autres formes » et le popover ▢ (source unique ToolRail, jamais recopiés). */
import { SHAPE_ICONS, STICKY_COLORS } from './ToolRail';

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
  /** epic-toolbar-contextuel-element S3 (REQ-04/OKR-2) — stepper taille WIRÉ ▴/▾ de la variante texte :
   *  routed au board qui émet le PATCH {payload:{fontSize}} borné [8,96] via planFontSizeStep (miroir serveur),
   *  même pipeline mutateReserved + recordPatchGesture que barColor. */
  onFontSizeStep(direction: 'augmenter' | 'diminuer'): void;
  /** epic-toolbar-contextuel-element S4 (REQ-09/REQ-04·OKR-2) — sélecteur ▢ WIRÉ de la variante forme :
   *  chaque entrée du registre SHAPE_OPTIONS émet ce callback → le board PATCH {payload:{shape}} via barShapeChange
   *  (même pipeline mutateReserved + recordPatchGesture que barColor/barFontSize). */
  onShapeChange(shape: ShapeKind): void;
  /** Story « Le lettrage » (REQ-12/OKR-2) — chaque ligne du sous-menu Police (les trois barres) émet ce
   *  callback avec l'id du catalogue → le board PATCH {payload:{fontFamily}} via barFontChange (même pipeline
   *  mutateReserved + recordPatchGesture ; geste sans effet = pas de round-trip). */
  onFontChange(familyId: string): void;
  /** Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — chaque forme choisie
   *  dans la GRILLE « Autres formes » émet ce callback → le board pose/convertit l'élément en CETTE silhouette :
   *  shape → PATCH {payload:{shape}} (barShapeChange existant) ; sticky/texte → conversion + silhouette via les
   *  surfaces PATCH serveur (UN seul {type:'shape', payload:{shape}}, atomique côté serveur). Le popover convert
   *  libellé de 2029319 a été SUPPRIMÉ avec la surface « Convertir en » (décision demandeur définitive). */
  onPickShape(shape: ShapeKind): void;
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

/** Palette texte/forme — Miro-like : SIX couleurs dont l'encre #1f2328 (transportée depuis CanvasBoard, S6).
 *  JAMAIS réutilisée pour le sticky : sa politique de couleur est la palette figée 16 couleurs du rail
 *  (`STICKY_COLORS` importé depuis ToolRail — source de vérité unique des couleurs post-it). */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

/** Icônes fines monochromes des contrôles post-it de la rangée (DESIGN.md « Les icônes sont un système ») :
 *  mêmes primitives que celles de ToolRail — trait currentColor, viewBox monde 24. Dessins keyed par l'id
 *  du registre pur : le composant ne décide AUCUN état câblé/grisé, seulement le rendu visuel. */
const stickyIconProps = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Glyphe icône d'un contrôle de la rangée post-it — `null` pour les glyphes typographiques (B/I/U, Aa) et
 *  le stepper taille rendus séparément. */
function StickyControlIcon({ controlId }: { controlId: string }) {
  switch (controlId) {
    case 'align': // lignes de largeurs variées — parité icône d'alignement Miro.
      return <svg {...stickyIconProps} aria-hidden="true"><path d="M5 7h14 M5 12h9 M5 17h12" /></svg>;
    case 'bullets': // puces + lignes — parité icône liste à puces.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M6.4 7h.01 M6.4 12h.01 M6.4 17h.01" strokeWidth="2.4" />
          <path d="M10.5 7h8.5 M10.5 12h8.5 M10.5 17h8.5" />
        </svg>
      );
    case 'link': // maillon brisé de liaison — parité icône lien.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M9.5 14.5l5-5" />
          <path d="M13 6.8l1.7-1.7a3.6 3.6 0 0 1 5.1 5.1L18.2 12" />
          <path d="M11 17.2l-1.7 1.7a3.6 3.6 0 0 1-5.1-5.1L5.8 12" />
        </svg>
      );
    case 'line-height': // deux lignes + flèche verticale double sens — parité icône interligne.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M4.5 7h9 M4.5 17h9" />
          <path d="M18 5v14" />
          <path d="M16 7l2-2 2 2 M16 17l2 2 2-2" />
        </svg>
      );
    case 'comment': // bulle — même dessin que IconComment de ToolRail (même système).
      return <svg {...stickyIconProps} aria-hidden="true"><path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" /></svg>;
    case 'lock': // cadenas — parité glyphe verrou de la capture.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <rect x="6" y="10.5" width="12" height="8.5" rx="1.5" />
          <path d="M8.7 10.5V7.8a3.3 3.3 0 0 1 6.6 0v2.7" />
        </svg>
      );
    // ---------- Entrées de la rangée TEXTE (S3 « La barre texte porte taille et encre câblées ») — mêmes primitives. ----------
    case 'element-type': // carré + cercle superposés — icône type Miro des captures ; CÂBLÉE depuis la décision demandeur 2026-12-13 (grille de formes « Autres formes » des captures miro-menu-formes-*).
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <rect x="4" y="10" width="9.5" height="8.5" rx="1.5" />
          <circle cx="16" cy="8.5" r="4" />
        </svg>
      );
    case 'highlight': // marqueur à biseau — parité glyphe surligneur de la capture. Jamais câblé.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M9 15.8 L5.6 17l-1.1 2.4 2.4-1.1 1.3-.6Z" />
          <path d="M9.6 15.2 16.8 8a2 2 0 0 1 2.9 2.9l-7.2 7.1-3 -2.8Z" fill="currentColor" stroke="none" opacity="0.25" />
          <path d="M12.6 5.4l6 6" />
        </svg>
      );
    case 'fill': // cercle à moitié rempli — glyphe opacité/remplissage de la capture.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" />
          <path d="M12 4.5 A7.5 7.5 0 0 1 12 19.5 Z" fill="currentColor" stroke="none" />
        </svg>
      );
    // ---------- Entrées de la rangée FORME (S4 « La barre forme choisit sa forme et ses couleurs ») — mêmes primitives. ----------
    case 'stroke-style': // trois traits d épaisseurs variées — parité glyphe trait/épaisseur de la capture forme. Jamais câblé.
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M5 7h14" strokeWidth="0.8" />
          <path d="M5 12h14" strokeWidth="1.6" />
          <path d="M5 17h14" strokeWidth="2.6" />
        </svg>
      );
    default:
      return null;
  }
}

/** Dimensions de repli avant première mesure DOM (le layout effect corrige avant peinture). */
const FALLBACK_BAR = { width: 320, height: 40 };

/** Écart du menu ⋮ sous la pilule et marge de retournement dans le conteneur (px écran) — alignés
 *  sur ACTION_BAR_GAP_PX / PLACEMENT_EDGE_PAD_PX côté pur. */
const CTX_MENU_GAP = 8;
const CTX_FLIP_PAD = 8;

export function SelectionActionBar({ selectedElements, pseudo, selectionBoxes, containerRef, vpRef, onColor, onFontSizeStep, onShapeChange, onFontChange, onPickShape, onLock, onUnlock, onDelete, onCreateFrame, onFrameRatio, onMenuCopy, onMenuDuplicate, hiddenByPan = false, ref }: Props) {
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

  // ---------- variante post-it (« La barre post-it affiche ses contrôles à la Miro ») — popover pastille couleur ----------
  /** Popover des 16 couleurs figées (`STICKY_COLORS`) ouvert depuis la pastille de la rangée. */
  const [stickyColorOpen, setStickyColorOpen] = useState(false);
  /** Déclencheur pastille — reçoit le focus restitué à la fermeture clavier (même sort que ctxTriggerRef). */
  const stickyDotRef = useRef<HTMLButtonElement | null>(null);
  /** Popover couleur monté — mesuré/reposé en mutation directe par paintStickyPopoverPlacement. */
  const stickyPopoverRef = useRef<HTMLSpanElement | null>(null);
  /** Retournement mesuré du popover quand le cadre ne donne pas place en dessous/à droite (.canvas-container
   *  overflow:hidden — aucune chrome fantôme hors cadre visible, INV-T3). */
  const [subVertFlip, setSubVertFlip] = useState(false); // sous-menu ouvert vers la GAUCHE de la pilule si pas de place à droite.

  // ---------- variante forme (« La barre forme choisit sa forme et ses couleurs comme Miro », S4) — popover sélecteur ▢ + DEUX pastilles couleur ----------
  /** Popover-sélecteur du registre SHAPE_OPTIONS complet des captures miro-menu-formes-* (libellés FR du tool-rail) ouvert depuis le bouton ▢ de la rangée. */
  const [shapeSelectorOpen, setShapeSelectorOpen] = useState(false);
  /** Déclencheur ▢ — reçoit le focus restitué à la fermeture clavier (même sort que ctxTriggerRef). */
  const shapeSelDotRef = useRef<HTMLButtonElement | null>(null);
  /** Popover sélecteur monté — mesuré/reposé en mutation directe par paintShapeSelectorPopoverPlacement. */
  const shapeSelPopRef = useRef<HTMLSpanElement | null>(null);
  /** Pastille « Couleur du texte » : dot → popover PALETTE (six couleurs dont l encre, réutilisée TELLE QUELLE). */
  const [shapeTextColorOpen, setShapeTextColorOpen] = useState(false);
  const shapeTextDotRef = useRef<HTMLButtonElement | null>(null);
  const shapeTextPopRef = useRef<HTMLSpanElement | null>(null);
  /** Pastille « Remplissage, couleur et opacité » : MÊME champ unique payload.color (décision demandeur 2026-12-13),
   *  donc même popover PALETTE — ouvert depuis sa propre pastille avec ses propres refs de focus/bornage. */
  const [shapeFillOpen, setShapeFillOpen] = useState(false);
  const shapeFillDotRef = useRef<HTMLButtonElement | null>(null);
  const shapeFillPopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- variante texte (« La barre texte porte taille et encre câblées comme Miro », S3) — popover encre ----------
  /** Popover PALETTE (six couleurs dont l'encre, même palette texte/shape du composant) ouvert depuis la pastille
   *  « Couleur du texte » de la rangée. */
  const [textColorOpen, setTextColorOpen] = useState(false);
  /** Déclencheur pastille encre — reçoit le focus restitué à la fermeture clavier (même sort que stickyDotRef). */
  const textDotRef = useRef<HTMLButtonElement | null>(null);
  /** Popover encre monté — mesuré/reposé en mutation directe par paintTextPopoverPlacement. */
  const textPopoverRef = useRef<HTMLSpanElement | null>(null);

  // ---------- Story « Le lettrage » (REQ-12) — sous-menu Police PARTAGÉ par les trois barres ----------
  /** Liste verticale du catalogue embarqué (≥ 41 familles, chaque ligne rendue dans SA propre police via la
   *  feuille @font-face /fonts/font-faces.css), ouverte depuis le bouton Police de N'IMPORTE QUELLE des trois
   *  rangées — UN seul état : une mono-sélection ne porte qu'une seule variante à la fois, les trois popovers
   *  « couleur » existent en triplets par variante mais ici la liste est STRICTEMENT IDENTIQUE sur les barres. */
  const [fontOpen, setFontOpen] = useState(false);
  /** Déclencheur Police — reçoit le focus restitué à la fermeture clavier (même sort que textDotRef). */
  const fontTriggerRef = useRef<HTMLButtonElement | null>(null);
  /** Popover Police monté — mesuré/reposé en mutation directe par paintFontPopoverPlacement. */
  const fontPopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — GRILLE « Autres formes » PARTAGÉE ----------
  /** Grille des 27 formes des captures miro-menu-formes-* (SHAPE_OPTIONS), ouverte depuis l'icône element-type
   *  de N'IMPORTE QUELLE des trois rangées — UN seul état : une mono-sélection ne porte qu'une seule variante à la fois.
   *  SANS AUCUNE surface « Convertir en » (décision demandeur 2026-12-13, définitive). */
  const [shapeGridOpen, setShapeGridOpen] = useState(false);
  /** État LOCAL du picker : TANT QUE PLIÉE la grille montre les SHAPE_GRID_COLLAPSED_COUNT premières formes + footer
   *  « Plus de formes » ; dépliée, le set COMPLET avec son contrôle bas (« Afficher toutes les formes… », capture
   *  miro-menu-formes-etendue). L'état meurt à la fermeture du popover et au changement de sélection. */
  const [shapeGridExpanded, setShapeGridExpanded] = useState(false);
  /** Déclencheur element-type — reçoit le focus restitué à la fermeture clavier (même sort que fontTriggerRef). */
  const shapeGridTriggerRef = useRef<HTMLButtonElement | null>(null);
  /** Grille « Autres formes » montée — mesurée/reposée en mutation directe par paintShapeGridPopoverPlacement. */
  const shapeGridPopRef = useRef<HTMLSpanElement | null>(null);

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

  // Fermeture du menu ⋮ ET du popover couleur AVANT PAINTRE au changement de sélection — un useLayoutEffect,
  // pas le post-peinture : aucune frame où le popover contextuel survivrait d'une sélection à l'autre.
  useLayoutEffect(() => {
    setCtxOpen(false);
    setOrganizerOpen(false);
    setStickyColorOpen(false);
    setTextColorOpen(false);
    setShapeSelectorOpen(false); // S4 — les trois popovers forme meurent avec le changement de sélection.
    setShapeTextColorOpen(false);
    setShapeFillOpen(false);
    setFontOpen(false); // Lettrage — idem : le sous-menu Police meurt avec le changement de sélection.
    closeShapeGrid(); // Grille « Autres formes » 2026-12-13 — idem : meurt (repliée) avec la sélection.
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
    menu.style.left = '';
    menu.style.maxHeight = '';
    menu.style.overflowY = '';

    // Horizontal : la pose par défaut pend à DROITE de la pilule (CSS left calc(100%+écart)) ; bascule
    // 'left' seulement si ce côté déborde ET que le miroir tient ENTIÈREMENT, sinon on garde le défaut.
    const fitsRight = pb.right + CTX_MENU_GAP + mw <= cb.right - CTX_FLIP_PAD;
    const fitsLeft = pb.left - CTX_MENU_GAP - mw >= cb.left + CTX_FLIP_PAD;
    menu.dataset.horiz = !fitsRight && fitsLeft ? 'left' : 'right';

    // Ni côté ne tient (pille très large — la rangée forme S4 en compte 17 contrôles) : la containment prime
    // sur la pose préférée — le menu reste classé 'right' mais se CLAMPE inline dans le conteneur, exactement
    // comme le bornage vertical ci-dessous ; remis à zéro dès qu'un côté naturel suffit (seul le dernier état calc subsiste).
    if (!fitsRight && !fitsLeft) {
      const clampedX = Math.min(pb.right + CTX_MENU_GAP, cb.right - CTX_FLIP_PAD - mw);
      menu.style.left = `${Math.max(cb.left + CTX_FLIP_PAD, clampedX) - pb.left}px`;
    }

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

  /** Bornage d'un popover couleur ancré sur la pilule — recette F4 S2 SHARED par les variantes post-it et
   *  texte (même recipe, deux pops) : mutation directe du même genre que paintCtxPlacement — pose par défaut
   *  SOUS la pilule ; si elle ne tient pas entièrement dans le cadre overflow:hidden (sélection proche du bord
   *  bas), data-flip='above' la retourne AU-DESSUS de la pilule. Aucune state ajouté au geste — rappelé à chaque
   *  passage de place() (ouverture, pan/zoom, resize). */
  const paintColorPopover = useCallback((pop: HTMLElement | null) => {
    const container = containerRef.current;
    const pill = nodeRef.current;
    if (!container || !pill || !pop) return; // popover non monté — rien à repeindre.
    const cb = container.getBoundingClientRect();
    const pb = pill.getBoundingClientRect();
    // offsetHeight est indépendant de la position posée ; le ceinturon data-flip='below' remet la pose
    // par défaut avant chaque mesure (seul le dernier état calculé subsiste).
    pop.dataset.flip = 'below';
    const fitsBelow = pb.bottom + CTX_MENU_GAP + pop.offsetHeight <= cb.bottom - CTX_FLIP_PAD;
    pop.dataset.flip = fitsBelow ? 'below' : 'above';
  }, [containerRef]);

  /** Bornage du popover couleur de la variante post-it (recette shared ci-dessus sur stickyPopoverRef). */
  const paintStickyPopoverPlacement = useCallback(() => paintColorPopover(stickyPopoverRef.current), [paintColorPopover, containerRef]);
  /** Bornage du popover encre de la variante texte (MÊME recette — INV-T3 : jamais hors cadre). */
  const paintTextPopoverPlacement = useCallback(() => paintColorPopover(textPopoverRef.current), [paintColorPopover, containerRef]);

  /** Ancrage horizontal FOLLOW-THE-TRIGGER PARTAGÉ (popover ▢ sélecteur S4 et grille de formes « Autres formes ») :
   *  depuis que element-type OCCUPE LA TÊTE des rangées (retours demandeur 2026-12-13), l'ancrage CSS statique
   *  « premier contrôle » ne désigne plus le déclencheur — le bord gauche du popover suit le POSÉ RÉEL de son
   *  icône, peint inline RELATIF à la pilule (offsetParent positionné) en mutation directe (même doctrine GPU),
   *  bornage dans le conteneur (INV-T3) ; retour au CSS si plus de déclencheur. Source UNIQUE des deux pops. */
  const anchorPopoverLeftToTrigger = useCallback((pop: HTMLElement | null, triggerSelector: string) => {
    if (!pop) return;
    const container = containerRef.current;
    const pill = nodeRef.current;
    if (!container || !pill) return; // popover non monté — rien à peindre au-delà du flip.
    const triggerEl = pill.querySelector<HTMLElement>(triggerSelector);
    if (!triggerEl) { pop.style.left = ''; return; } // plus de déclencheur : retour à la pose CSS.
    const cb = container.getBoundingClientRect();
    const pb = pill.getBoundingClientRect();
    const tb = triggerEl.getBoundingClientRect();
    // left inline RELATIF à la pilule — bord gauche aligné sur l'icône, clampé dans le cadre.
    const minLeft = cb.left + CTX_FLIP_PAD - pb.left;
    const maxLeft = cb.right - CTX_FLIP_PAD - pop.offsetWidth - pb.left;
    pop.style.left = `${Math.max(minLeft, Math.min(maxLeft, tb.left - pb.left))}px`;
  }, [containerRef]);

  /** Les trois popovers de la variante forme S4 suivent la MÊME recette shared (pose sous la pilule,
   *  data-flip='above' près du bord bas) — le popover-sélecteur ▢ n'invente AUCUNE abstraction nouvelle :
   *  recipe partagée + ancrage follow-the-trigger sur l'icône ▢ via le helper partagé ci-dessus. */
  const paintShapeSelectorPopoverPlacement = useCallback(() => {
    // Recette shared d'abord (data-flip sous/dessus) ; puis ancrage horizontal follow-the-trigger.
    paintColorPopover(shapeSelPopRef.current);
    anchorPopoverLeftToTrigger(shapeSelPopRef.current, '.sticky-bar [data-control="shape"]');
  }, [paintColorPopover, anchorPopoverLeftToTrigger]);
  /** Bornage du popover « Couleur du texte » de la variante forme (même recette — INV-T3). */
  const paintShapeTextColorPopoverPlacement = useCallback(() => paintColorPopover(shapeTextPopRef.current), [paintColorPopover, containerRef]);
  /** Bornage du popover « Remplissage » de la variante forme (même recette — INV-T3). */
  const paintShapeFillPopoverPlacement = useCallback(() => paintColorPopover(shapeFillPopRef.current), [paintColorPopover, containerRef]);

  /** Bornage du sous-menu Police PARTAGÉ des trois barres (lettrage) — MÊME recette shared : pose SOUS la pilule,
   *  data-flip='above' près du bord bas (la liste est bornée en hauteur + défilement interne par le CSS). */
  const paintFontPopoverPlacement = useCallback(() => paintColorPopover(fontPopRef.current), [paintColorPopover, containerRef]);

  /** Bornage de la GRILLE « Autres formes » PARTAGÉE des trois barres (retours 2026-12-13) — MÊME recette shared : pose
   *  SOUS la pilule, data-flip='above' près du bord bas. Aucune state ajouté au geste. Exige du plan : « ancré sous
   *  l'icône (recette anchorPopoverLeftToTrigger) » — MÊME ancrage follow-the-trigger partagé sur le déclencheur
   *  element-type (la recette n'est PAS recopiée : helper unique, source commune des deux popovers). */
  const paintShapeGridPopoverPlacement = useCallback(() => {
    paintColorPopover(shapeGridPopRef.current);
    anchorPopoverLeftToTrigger(shapeGridPopRef.current, '.sticky-bar [data-control="element-type"]');
  }, [paintColorPopover, anchorPopoverLeftToTrigger]);

  /** Fermeture ET repli de la grille « Autres formes » — point d'entrée unique partagé par Échap, clic-hors,
   *  choix consommé et changement de sélection (toujours refermée PLIÉE : la forme du menu suit les captures). */
  function closeShapeGrid() {
    setShapeGridOpen(false);
    setShapeGridExpanded(false);
  }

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
    // Menu ⋮ OU popover couleur (post-it, texte ou forme) OU popover sélecteur ▢ ouvert : re-placés à CHAQUE
    // passage (pan/zoom live via reposition(), resize fenêtre) pour rester ENTIÈREMENT dans le cadre —
    // mutation directe, aucun state au geste.
    paintCtxPlacement();
    paintStickyPopoverPlacement();
    paintTextPopoverPlacement();
    paintShapeSelectorPopoverPlacement();
    paintShapeTextColorPopoverPlacement();
    paintShapeFillPopoverPlacement();
    paintShapeGridPopoverPlacement();
    paintFontPopoverPlacement();
    // Manque de place réel détecté à la mesure → bascule en pastille (rendu suivant re-placera).
    if (plan.collapsed && !autoCollapsed) setAutoCollapsed(true);
  }, [selectionBoxes, containerRef, vpRef, autoCollapsed, userExpanded, hiddenByPan, paintCtxPlacement, paintStickyPopoverPlacement, paintTextPopoverPlacement, paintShapeSelectorPopoverPlacement, paintShapeTextColorPopoverPlacement, paintShapeFillPopoverPlacement, paintFontPopoverPlacement, paintShapeGridPopoverPlacement]);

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
   *  focus est restitué au déclencheur (EXPERIENCE.md L96 : popovers fermés par Échap avec restitution
   *  du focus). Étendu au popover couleur de la variante post-it (mêmes garanties) ; hors popovers :
   *  la hiérarchie board existante garde la main sans interférence. */
  const onPillEscape = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (!ctxOpen && !stickyColorOpen && !textColorOpen && !shapeSelectorOpen && !shapeTextColorOpen && !shapeFillOpen && !fontOpen && !shapeGridOpen) return; // hors popovers : aucun geste avalé — hiérarchie board intacte.
    event.preventDefault();
    event.stopPropagation(); // UN couche par appui : ce geste ne descend PAS vers la sélection du board.
    if (organizerOpen) { setOrganizerOpen(false); return; } // 1er Échap : referme le sous-menu Organiser seul, menu ⋮ ouvert reste.
    if (ctxOpen) {
      closeCtxMenu();
      ctxTriggerRef.current?.focus(); // restitution clavier — l'attention revient au déclencheur à la fermeture.
      return;
    }
    if (stickyColorOpen) {
      setStickyColorOpen(false); // popover couleur post-it seul ouvert : se referme, focus restitué à la pastille.
      stickyDotRef.current?.focus();
      return;
    }
    if (shapeSelectorOpen) {
      setShapeSelectorOpen(false); // popover sélecteur ▢ forme seul ouvert (S4) : mêmes garanties — se referme, focus restitué au déclencheur.
      shapeSelDotRef.current?.focus();
      return;
    }
    if (shapeTextColorOpen) {
      setShapeTextColorOpen(false); // popover « Couleur du texte » forme seul ouvert : idem.
      shapeTextDotRef.current?.focus();
      return;
    }
    if (shapeFillOpen) {
      setShapeFillOpen(false); // popover « Remplissage » forme seul ouvert : idem.
      shapeFillDotRef.current?.focus();
      return;
    }
    if (fontOpen) {
      setFontOpen(false); // sous-menu Police seul ouvert (lettrage) : mêmes garanties — se referme, focus restitué au déclencheur.
      fontTriggerRef.current?.focus();
      return;
    }
    if (shapeGridOpen) {
      closeShapeGrid(); // grille « Autres formes » seule ouverte (retours 2026-12-13) : mêmes garanties — se referme repliée, focus restitué à l'icône type.
      shapeGridTriggerRef.current?.focus();
      return;
    }
    setTextColorOpen(false); // popover encre texte seul ouvert (S3) : mêmes garanties — se referme, focus restitué.
    textDotRef.current?.focus();
  };

  // ---------- plans purs consommés par la pilule : menu ⋮ + variante post-it (états seuls, jamais les effets) ----------
  const ctxPlan = mono ? planContextMenu(mono, pseudo) : null;
  /** Routage par type (REQ-06) : le planner de la rangée post-it ne vit QUE sur un sticky — aucune
   *  décision câblé/grisé dans ce composant. Squelette mono remanié à la demande du demandeur 2026-12-13 :
   *  Verrouiller / Protéger / Créer un cadre / Supprimer retirés sur post-it/texte/forme (menu ⋮ câblé) ;
   *  l'affichage d'état des verrous E02 reste partagé entre tous les types. */
  const stickyPlan = mono?.type === 'sticky' ? planStickyBar(mono, pseudo) : null;
  /** Routage par type étendu à la variante TEXTE (S3 REQ-08) : le planner de la rangée texte ne vit QUE sur
   *  un texte — partitions câblées séparées par type ; squelette remanié 2026-12-13 (idem post-it). */
  const textPlan = mono?.type === 'text' ? planTextBar(mono, pseudo) : null;
  /** Routage par type étendu à la variante FORME (S4 REQ-09 adapté) : le planner de la rangée forme ne vit QUE sur
   *  une shape — partitions câblées séparées par type ; squelette remanié 2026-12-13 (idem post-it). */
  const shapePlan = mono?.type === 'shape' ? planShapeBar(mono, pseudo) : null;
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

  /** Rendu visuel d'un contrôle de la rangée post-it — glyphe typographique (`B`/`I`/`U` stylés via CSS
   *  [data-control], `Aa` + « Auto »), stepper taille ▴/▾ ou icône fine keyed par id.
   *  PUREMENT visuel : l'état vient du plan, jamais d'une décision locale. */
  const stickyVisual = (entry: StickyBarEntry) => {
    if (entry.glyph || entry.text) {
      return (
        <>
          {entry.glyph && <span className="sticky-glyph" aria-hidden="true">{entry.glyph}</span>}
          {entry.text && <span className="sticky-text">{entry.text}</span>}
        </>
      );
    }
    return <StickyControlIcon controlId={entry.id} />;
  };

  /** Story lettrage — stepper ▴/▾ CÂBLÉ partagé par les TROIS rangées (même markup que le stepper S3 du texte,
   *  désormais factorisé) : la taille RÉELLEMENT rendue affichée à gauche des deux chevrons (miroir
   *  plan.currentFontSize — jamais une valeur inventée), chaque chevron émet onFontSizeStep quand l'état du
   *  planner autorise ; disabled sur verrou sans marqueur « bientôt » possible (contrôle câblé). */
  const wiredSizeStepper = (label: string, size: number, enabled: boolean) => (
    <span className="text-fontsize" data-control="font-size">
      {/* Affichage texte NON interactif : pas de champ numérique saisi à la main (YAGNI — Design Notes S3). */}
      <span className="text-fontsize-value">{size}</span>
      <span className="sticky-stepper">
        {(['augmenter', 'diminuer'] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            className="sticky-ctl"
            disabled={!enabled}
            aria-label={`${label} (${direction})`}
            onClick={() => { if (enabled) onFontSizeStep(direction); }}
          >
            {direction === 'augmenter' ? '▴' : '▾'}
          </button>
        ))}
      </span>
    </span>
  );

  /** Story lettrage — bouton Police ACTIF partagé par les TROIS rangées (REQ-12) : glyphe typographique « Aa » +
   *  la famille RÉELLEMENT rendue (`plan.currentFontFamily`, miroir du rendu), ouvre/ferme le sous-menu PARTAGÉ
   *  du catalogue embarqué ; disabled sur verrou (INV-T2 — pas de geste muet possible). */
  const wiredFontButton = (label: string, currentFamilyId: string, enabled: boolean) => (
    <button
      ref={fontTriggerRef}
      type="button"
      className="sticky-ctl sticky-font-trigger"
      data-control="font-family"
      disabled={!enabled}
      aria-label={`${label} — ${fontFamilyName(currentFamilyId)}`}
      title={`${label} — ${fontFamilyName(currentFamilyId)}`}
      aria-expanded={fontOpen}
      onClick={() => { if (enabled) setFontOpen((open) => !open); }}
    >
      <span className="sticky-glyph" aria-hidden="true">Aa</span>
      {/* Chaque rangée affichait le texte figé de sa capture ; la doctrine miroirs S2/S3 exige LA famille
          réellement rendue — consommée du plan, jamais recopiée ici. */}
      <span className="sticky-text" style={{ fontFamily: `'${currentFamilyId}'` }}>{fontFamilyName(currentFamilyId)}</span>
    </button>
  );

  /** Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — bouton d'icône TYPE
   *  CÂBLÉ PARTAGÉ par les TROIS rangées : glyphe type existant (jamais changé ni repositionné), clic ouvre/ferme
   *  la GRILLE DE FORMES des captures miro-menu-formes-* (tooltip « Autres formes », capture initiale) — AUCUNE
   *  surface « Convertir en » (décision demandeur définitive). Même effet de survol que Police/Taille (.sticky-ctl hover).
   *  Disabled sur verrou comme tous les contrôles de modification (INV-T2 — grille jamais ouverte sous verrou). */
  const wiredShapeGridButton = (label: string, enabled: boolean) => (
    <button
      ref={shapeGridTriggerRef}
      type="button"
      className="sticky-ctl"
      data-control="element-type"
      disabled={!enabled}
      /* Nom accessible + tooltip CONSUMÉS DU REGISTRE (entry.label « Autres formes » des trois barres, verbatim
         de la capture miro-menu-formes-initiale) — plus jamais recopiés en dur ici. */
      aria-label={label}
      title={label}
      aria-expanded={shapeGridOpen}
      onClick={() => { if (enabled) setShapeGridOpen((open) => !open); }}
    >
      <StickyControlIcon controlId="element-type" />
    </button>
  );

  /** Un contrôle de la rangée post-it : états CONSOMMÉS du planner planStickyBar. Les entrées sans engine
   *  sortent boutons NATIVEMENT disabled avec marqueur « bientôt » (title + nom accessible suffixé,
   *  convention rail-soon — inertes au clic ET au clavier, jamais focusables, REQ-05). La pastille couleur
   *  ouvre/ferme le popover des 16 couleurs ; « Verrouiller » dispatche sur barLock E02 existant. */
  const renderStickyControl = (entry: StickyBarEntry) => {
    if (!stickyPlan) return null; // la rangée ne se monte que sur mono post-it — garde de narrowing, jamais atteinte en rendu.
    const state = stickyPlan.controls.find((candidate) => candidate.id === entry.id);

    // Retours demandeur 2026-12-13 — icône type CÂBLÉE : GRILLE « Autres formes » des captures Miro.
    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, state?.enabled === true && state.wired === true);
    }

    // Story lettrage (REQ-12) — Police CÂBLÉE : bouton actif ouvrant le sous-menu PARTAGÉ du catalogue
    // embarqué ; la famille affichée est celle RÉELLEMENT rendue (miroir plan.currentFontFamily).
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, stickyPlan.currentFontFamily, state?.enabled === true && state.wired === true);
    }

    // Story lettrage (REQ-12/REQ-11) — stepper taille CÂBLÉ comme celui du texte S3 : la valeur réellement
    // rendue + ▴/▾ émettant onFontSizeStep (bornes [8,96] miroirs serveur), coupés sur verrou (INV-T2).
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, stickyPlan.currentFontSize, state?.enabled === true && state.wired === true);
    }

    // Pastille couleur (REQ-04/OKR-2) — dot affichant le fill RÉELLEMENT rendu (plan.currentFill), popover
    // enfant 4×4 ; désactivée sur post-it verrouillé (INV-T2 : impossible d'ouvrir la pastille, pas de geste muet).
    if (entry.id === 'color') {
      return (
        <button
          ref={stickyDotRef}
          type="button"
          className="sticky-ctl sticky-color-dot"
          /* Le dot affiche le fill RÉELLEMENT rendu — même lecture que le rendu du post-it (EDGE défaut). */
          style={{ background: stickyPlan.currentFill }}
          data-control="color"
          disabled={!state?.enabled || !state?.wired}
          aria-label={entry.label}
          title={`${entry.label} — ${stickyPlan?.currentFill ?? ''}`}
          aria-expanded={stickyColorOpen}
          onClick={() => setStickyColorOpen((open) => !open)}
        />
      );
    }

    // « Verrouiller » câblé sur l'engine E02 existant (même handler que le bouton squelette) — actif
    // uniquement sur post-it déverrouillé ; déjà verrouillé, lever/retrait nommés vivent dans le squelette S1.
    if (state?.wired === true && state.enabled === true) {
      return (
        <button type="button" className="sticky-ctl" data-control={entry.id} aria-label={entry.label} title={entry.label} onClick={() => onLock('simple')}>
          {stickyVisual(entry)}
        </button>
      );
    }

    // Grisée OU câblée coupée par le verrou : bouton nativement disabled, aucun effet au clic ni au
    // clavier (REQ-05). Mêmes libellés conditionnels que la rangée du menu ⋮ — « bientôt » réservé aux
    // entrées SANS engine ; sur un contrôle câblé coupé par verrou c'est l'état du verrou qui parle.
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled={state ? !state.enabled || !state.wired : true}
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
  };

  /** Un contrôle de la rangée TEXTE (S3 « La barre texte porte taille et encre câblées ») : états CONSOMMÉS
   *  du planner planTextBar — mêmes garanties que la variante post-it (boutons NATIVEMENT disabled pour les
   *  grisées « bientôt », inertes au clic ET au clavier, jamais focusables, REQ-05). Les différences sont les
   *  câblages : le stepper taille porte LA valeur réellement rendue et émet onFontSizeStep (le board mirror
   *  [8,96] serveur), la pastille encre ouvre le popover PALETTE — palette texte/shape réutilisée TELLE QUELLE. */
  const renderTextControl = (entry: TextBarEntry) => {
    if (!textPlan) return null; // la rangée ne se monte que sur mono texte — garde de narrowing, jamais atteinte en rendu.
    const state = textPlan.controls.find((candidate) => candidate.id === entry.id);

    // Retours demandeur 2026-12-13 — icône type CÂBLÉE : MÊME GRILLE « Autres formes » des captures Miro.
    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, state?.enabled === true && state.wired === true);
    }

    // Story lettrage (REQ-12/REQ-13) — Police CÂBLÉE sur la rangée texte : sous-menu PARTAGÉ du catalogue
    // embarqué ; la famille affichée est celle RÉELLEMENT rendue (miroir planTextBar.currentFontFamily).
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, textPlan.currentFontFamily, state?.enabled === true && state.wired === true);
    }

    // Stepper taille WIRÉ (REQ-04/OKR-2) : la taille RÉELLEMENT rendue affichée à gauche des deux chevrons ▴/▾
    // — factorisé dans wiredSizeStepper depuis le recâblage lettrage sur les trois barres, markup STRICTEMENT
    // identique au stepper S3 livré (EDGE défaut : le stepper part de LA taille, jamais une valeur inventée).
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, textPlan.currentFontSize, state?.enabled === true && state.wired === true);
    }

    // Pastille ENCRE « Couleur du texte » (REQ-04/OKR-2) — dot affichant la couleur RÉELLEMENT rendue
    // (plan.currentFill), popover PALETTE enfant ; désactivée sur texte verrouillé (REQ-07 : pas de geste muet).
    if (entry.id === 'color') {
      return (
        <button
          ref={textDotRef}
          type="button"
          className="sticky-ctl sticky-color-dot"
          /* Le dot affiche la couleur RÉELLEMENT rendue — même lecture que le rendu du texte (EDGE défaut). */
          style={{ background: textPlan.currentFill }}
          data-control="color"
          disabled={!state?.enabled || !state?.wired}
          aria-label={entry.label}
          title={`${entry.label} — ${textPlan.currentFill}`}
          aria-expanded={textColorOpen}
          onClick={() => setTextColorOpen((open) => !open)}
        />
      );
    }

    // « Verrouiller » câblé sur l'engine E02 existant (même handler que le bouton squelette) — actif uniquement
    // sur texte déverrouillé ; déjà verrouillé, lever/retrait nommés vivent dans le squelette S1 inchangé.
    if (state?.wired === true && state.enabled === true) {
      return (
        <button type="button" className="sticky-ctl" data-control={entry.id} aria-label={entry.label} title={entry.label} onClick={() => onLock('simple')}>
          {stickyVisual(entry)}
        </button>
      );
    }

    // Grisée « bientôt » OU câblée coupée par le verrou : bouton nativement disabled, aucun effet au clic ni au
    // clavier (REQ-05). Mêmes libellés conditionnels que la rangée post-it — « bientôt » réservé aux entrées
    // SANS engine ; sur un contrôle câblé coupé par verrou c'est l'état du verrou qui parle.
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled={state ? !state.enabled || !state.wired : true}
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
  };

  /** Les trois popovers de la variante forme sont MUTUELLEMENT EXCLUSIFS (recette couches .board-menu) :
   *  ouvrir l'un referme les deux autres — jamais deux chrome posés superposés sous la pilule. Re-cliquer
   *  le déclencheur ouvert le referme (même sort que le menu ⋮). */
  const openShapePopover = (which: 'selector' | 'color' | 'fill') => {
    setShapeSelectorOpen(which === 'selector' && !shapeSelectorOpen);
    setShapeTextColorOpen(which === 'color' && !shapeTextColorOpen);
    setShapeFillOpen(which === 'fill' && !shapeFillOpen);
  };

  /** Un contrôle de la rangée FORME (S4 « La barre forme choisit sa forme et ses couleurs comme Miro ») :
   *  états CONSOMMÉS du planner planShapeBar — mêmes garanties que les variantes post-it/texte (boutons
   *  NATIVEMENT disabled pour les grisées « bientôt », inertes au clic ET au clavier, jamais focusables,
   *  REQ-05). Différences de câblage : le sélecteur ▢ ouvre le popover du registre complet (`SHAPE_OPTIONS`, libellés
   *  FR du tool-rail) avec la forme réelle marquée active ; les DEUX pastilles (« Couleur du texte »,
   *  « Remplissage, couleur et opacité » — champ UNIQUE payload.color) ouvrent le popover PALETTE existant. */
  const renderShapeControl = (entry: ShapeBarEntry) => {
    if (!shapePlan) return null; // la rangée ne se monte que sur mono forme — garde de narrowing, jamais atteinte en rendu.
    const state = shapePlan.controls.find((candidate) => candidate.id === entry.id);

    // Retours demandeur 2026-12-13 — icône type AJOUTÉE en tête par parité : MÊME GRILLE « Autres formes »
    // des captures Miro que les deux autres barres.
    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, state?.enabled === true && state.wired === true);
    }

    // Story lettrage (REQ-12/REQ-11) — Police CÂBLÉE sur la rangée forme : sous-menu PARTAGÉ du catalogue
    // embarqué ; la famille affichée est celle RÉELLEMENT rendue (miroir planShapeBar.currentFontFamily).
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, shapePlan.currentFontFamily, state?.enabled === true && state.wired === true);
    }

    // Story lettrage (REQ-12/REQ-11) — stepper taille CÂBLÉ comme celui du texte S3 : le serveur accepte désormais
    // `fontSize` [8,96] sur les trois types porte-uses ; chevrons coupés sur verrou (INV-T2), plus de grisage.
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, shapePlan.currentFontSize, state?.enabled === true && state.wired === true);
    }

    // Les DEUX pastilles couleur (REQ-04/OKR-2) — même champ unique payload.color stocké par Mira pour une forme :
    // le dot affiche LE fill réellement rendu (`payload.color ?? '#ffffff'`, JAMAIS l'encre texte), popover PALETTE enfant ;
    // désactivée sur forme verrouillée (REQ-07 : pas de geste muet possible).
    if (entry.id === 'color' || entry.id === 'fill') {
      const isOpen = entry.id === 'color' ? shapeTextColorOpen : shapeFillOpen;
      return (
        <button
          ref={entry.id === 'color' ? shapeTextDotRef : shapeFillDotRef}
          type="button"
          className="sticky-ctl sticky-color-dot"
          /* Le dot affiche le fill RÉELLEMENT rendu — même lecture que le calque .shape-paint du rendu (EDGE défaut). */
          style={{ background: shapePlan.currentFill }}
          data-control={entry.id}
          disabled={!state?.enabled || !state?.wired}
          aria-label={entry.label}
          title={`${entry.label} — ${shapePlan.currentFill}`}
          aria-expanded={isOpen}
          onClick={() => { if (state?.enabled && state.wired) openShapePopover(entry.id as 'color' | 'fill'); }}
        />
      );
    }

    // Sélecteur ▢ WIRÉ (REQ-09 adapté) — ouvre le popover listant tout SHAPE_OPTIONS, la forme réellement rendue y est
    // marquée active ; chaque choix émet onShapeChange → barShapeChange → PATCH {payload:{shape}} puis consomme le popover.
    if (entry.id === 'shape') {
      const activeLabel = SHAPE_OPTIONS.find((option) => option.kind === shapePlan.currentShape)?.label ?? shapePlan.currentShape;
      return (
        <button
          ref={shapeSelDotRef}
          type="button"
          className="sticky-ctl sticky-shape-selector"
          data-control="shape"
          disabled={!state?.enabled || !state.wired}
          aria-label={`${entry.label} — ${activeLabel}`}
          title={`Forme — ${activeLabel}`}
          aria-expanded={shapeSelectorOpen}
          onClick={() => { if (state?.enabled && state.wired) openShapePopover('selector'); }}
        >
          <span className="sticky-glyph" aria-hidden="true">▢</span>
        </button>
      );
    }

    // « Verrouiller » câblé sur l'engine E02 existant (même handler que le bouton squelette) — actif uniquement
    // sur forme déverrouillée ; déjà verrouillée, lever/retrait nommés vivent dans le squelette S1 inchangé.
    if (state?.wired === true && state.enabled === true) {
      return (
        <button type="button" className="sticky-ctl" data-control={entry.id} aria-label={entry.label} title={entry.label} onClick={() => onLock('simple')}>
          {stickyVisual(entry)}
        </button>
      );
    }

    // Grisée « bientôt » OU câblée coupée par le verrou : bouton nativement disabled, aucun effet au clic ni au
    // clavier (REQ-05). Mêmes libellés conditionnels que les autres rangées — « bientôt » réservé aux entrées SANS engine.
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled={state ? !state.enabled || !state.wired : true}
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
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
    /* Retouche demandeur 2026-12-13 : sur les trois types à barre contextuelle Miro (post-it, texte,
       forme), le squelette S1 ne porte PLUS « 🔒 Verrouiller », « 🛡 Protéger », « Créer un cadre » ni
       « Supprimer » — ces actions vivent dans le menu ⋮ déjà câblé (handleCtxAction : lock / create-frame /
       delete). L'affichage d'état de verrou et « Lever le verrou » ne sont PAS touchés (INV-T2/E02) ;
       cadre, image et multi-sélection conservent leur squelette intact. */
    const hideSkeletonActions = mono.type === 'sticky' || mono.type === 'text' || mono.type === 'shape';
    return (
      <div
        ref={nodeRef}
        className={`pill-floating selection-pill${ctxOpen ? ' ctx-open' : ''}${(stickyColorOpen || textColorOpen || shapeSelectorOpen || shapeTextColorOpen || shapeFillOpen || fontOpen || shapeGridOpen) ? ' sticky-color-open' : ''}`}
        role="toolbar"
        aria-label="Actions sur l’élément"
        onPointerDown={contain}
        onDoubleClick={contain}
        onKeyDown={onPillEscape}
      >
        {/* epic-toolbar-contextuel-element story « La barre post-it affiche ses contrôles à la Miro » —
            variante post-it : rangée de contrôles verbatim de miro-barre-contextuelle-post-it-2026-12-12.png,
            états consommés du planner pur planStickyBar (routage par type REQ-06). Greffée DEVANT le
            squelette S1 REMANIÉ à la demande du demandeur 2026-12-13 : Verrouiller, Protéger,
            Créer un cadre et Supprimer sont retirés de ce type (actions via le menu ⋮ câblé) ; l'affichage
            d'état des verrous nommés E02 reste inchangé. */}
        {mono.type === 'sticky' && stickyPlan && (
          <span className="sticky-bar">
            {STICKY_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderStickyControl(entry)}
                {/* Filets verticaux verbatim de la capture — rendus APRÈS les entrées : un filet entre
                    l'interligne et la pastille couleur, un entre la pastille et le commentaire (ordre du
                    ticket « interligne ‖ pastille couleur ‖ commentaire »). */}
                {(entry.id === 'line-height' || entry.id === 'color') && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* epic-toolbar-contextuel-element story « La barre texte porte taille et encre câblées comme Miro » —
            variante TEXTE : rangée verbatim de miro-barre-contextuelle-texte-2026-12-12.png, états consommés du
            planner pur planTextBar (routage par type REQ-08). Greffée DEVANT le squelette S1 inchangé (décision
            Q1=B de S2 étendue au texte, puis squelette remanié à la demande du demandeur 2026-12-13 :
            Verrouiller, Protéger, Créer un cadre et Supprimer retirés (menu ⋮ câblé) ; affichage d'état des
            verrous E02 intact. */}
        {mono.type === 'text' && textPlan && (
          <span className="sticky-bar">
            {TEXT_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderTextControl(entry)}
                {/* Filets verticaux verbatim de la capture — rendus APRÈS les entrées inscrites au registre
                    TEXT_BAR_SEPARATORS_AFTER : après font-size · line-height · lien · opacité/remplissage. */}
                {TEXT_BAR_SEPARATORS_AFTER.includes(entry.id) && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* epic-toolbar-contextuel-element S4 « La barre forme choisit sa forme et ses couleurs comme Miro » —
            variante FORME : rangée verbatim de miro-barre-contextuelle-forme-2026-12-12.png (adaptée REQ-09 :
            « Convertir en » RETIRÉ à la demande du demandeur 2026-12-13), états consommés du planner pur
            planShapeBar (routage par type). Greffée DEVANT un squelette remanié à la demande du demandeur
            2026-12-13 : Verrouiller, Protéger, Créer un cadre et Supprimer retirés de ce type (menu ⋮ câblé) ;
            l'affichage d'état des verrous nommés E02 reste inchangé.
            Les swatches INLINE mono-forme DISPARAISSENT du DOM (comme le texte en S3) ; le mode groupe les
            garde jusqu'à S5. */}
        {mono.type === 'shape' && shapePlan && (
          <span className="sticky-bar">
            {SHAPE_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderShapeControl(entry)}
                {/* Filets verticaux verbatim de la capture — rendus APRÈS les entrées inscrites au registre
                    SHAPE_BAR_SEPARATORS_AFTER : après font-family · font-size · bullets (liste) · link · fill. */}
                {SHAPE_BAR_SEPARATORS_AFTER.includes(entry.id) && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* Verrous — les boutons d'action « Verrouiller » / « Protéger » sont retirés sur
            post-it/texte/forme à la demande du demandeur 2026-12-13 (menu ⋮ : entrée « Verrouiller ») ;
            l'AFFICHAGE d'état posé ci-dessous reste pour tous les types. */}
        {!hideSkeletonActions && mono.lockLevel === 'none' && (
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

        {/* epic-cadre story 3 (REQ-06) — le cadre naît de la sélection : toute taille ≥ 1 (le mono aussi).
            Retiré sur post-it/texte/forme à la demande du demandeur 2026-12-13 — menu ⋮ : « Créer un cadre ». */}
        {!hideSkeletonActions && (
          <button type="button" onClick={onCreateFrame}>
            Créer un cadre
          </button>
        )}

        {/* Supprimer — retiré sur post-it/texte/forme à la demande du demandeur 2026-12-13 ; menu ⋮ : « Supprimer ». */}
        {!hideSkeletonActions && (
          <button type="button" className="danger" disabled={foreignProtected} onClick={onDelete}>
            Supprimer
          </button>
        )}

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

        {/* Popover pastille couleur de la variante post-it — grille 4×4 des 16 couleurs figées
            (`STICKY_COLORS` IMPORTÉ depuis ToolRail, source de vérité unique ; jamais recopié).
            Chaque swatch émet onColor → barColor → PATCH {payload:{color}} (REQ-04/OKR-2), puis consomme
            le popover comme le menu rail. Enfant de la pilule : suit l'ancrage live et se masque avec elle.
            Le scrim re-cliquable referme sans effet — mêmes garanties que la scrim du menu ⋮. */}
        {mono.type === 'sticky' && stickyPlan && stickyColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={() => setStickyColorOpen(false)} />
            <span ref={stickyPopoverRef} className="pill-floating sticky-color-popover" role="group" aria-label="Couleurs de pense-bête">
              {STICKY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  /* Actif = le fill RÉELLEMENT rendu (EDGE défaut : jamais une couleur inventée).
                     `sticky-ctl` porté pour l'exclusion du reset générique button:not(...) — même discipline. */
                  className={`sticky-ctl sticky-color-swatch${stickyPlan.currentFill === color ? ' active' : ''}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`Pense-bête ${color}`}
                  onClick={() => { onColor(color); setStickyColorOpen(false); }}
                />
              ))}
            </span>
          </>
        )}

        {/* Popover pastille ENCRE de la variante texte (S3) — grille PALETTE (six couleurs dont l'encre, palette
            réutilisée TELLE QUELLE, jamais recopiée). Chaque swatch émet onColor → barColor → PATCH
            {payload:{color}} (REQ-04/OKR-2), puis consomme le popover comme le menu rail. Enfant de la pilule :
            suit l'ancrage live et se masque avec elle ; bornage data-flip par paintTextPopoverPlacement (INV-T3). */}
        {mono.type === 'text' && textPlan && textColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={() => setTextColorOpen(false)} />
            <span ref={textPopoverRef} className="pill-floating sticky-color-popover text-palette" role="group" aria-label="Couleur du texte">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  /* Actif = la couleur RÉELLEMENT rendue (EDGE défaut : jamais une couleur inventée).
                     `sticky-ctl` porté pour l'exclusion du reset générique button:not(...) — même discipline. */
                  className={`sticky-ctl sticky-color-swatch${textPlan.currentFill === color ? ' active' : ''}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`Couleur du texte ${color}`}
                  onClick={() => { onColor(color); setTextColorOpen(false); }}
                />
              ))}
            </span>
          </>
        )}

        {/* S4 — popover-sélecteur ▢ de la variante forme : liste COMPLÈTE du registre SHAPE_OPTIONS (27 kinds des
            captures miro-menu-formes-* — libellés FR du tool-rail, ordre identique aux SHAPES serveur), la forme RÉELLEMENT rendue marquée active. Chaque choix
            émet onShapeChange → barShapeChange → PATCH {payload:{shape}} puis consomme le popover comme un menu rail.
            Recette de placement partagée : ancrage + data-flip peints en mutation directe (paintColorPopover).
            Enfant de la pilule : suit l'ancrage live et se masque avec elle (INV-T3). */}
        {mono.type === 'shape' && shapePlan && shapeSelectorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={() => setShapeSelectorOpen(false)} />
            <span ref={shapeSelPopRef} className="pill-floating sticky-color-popover shape-shape-popover" role="group" aria-label="Changer la forme">
              {SHAPE_OPTIONS.map((option) => (
                <button
                  key={option.kind}
                  type="button"
                  data-kind={option.kind}
                  /* Actif = LA forme réellement rendue (EDGE défaut : jamais une valeur inventée).
                     `sticky-ctl` porté pour l'exclusion du reset générique button:not(...) — même discipline. */
                  className={`sticky-ctl shape-option${shapePlan.currentShape === option.kind ? ' active' : ''}`}
                  title={option.label}
                  aria-label={shapePlan.currentShape === option.kind ? `${option.label} — forme actuelle` : option.label}
                  onClick={() => { onShapeChange(option.kind); setShapeSelectorOpen(false); }}
                >
                  {/* Grille d'icônes Miro-like (capture demandeur 2026-12-13) : le glyphe du RAIL porte la
                      silhouette ; le nom reste porté par aria-label/title — accessible name inchangé, les
                      tests et lecteurs d'écran ne voient aucune régression. */}
                  {SHAPE_ICONS[option.kind] && SHAPE_ICONS[option.kind]()}
                </button>
              ))}
            </span>
          </>
        )}

        {/* S4 — popover PALETTE de la pastille « Couleur du texte » forme : grille PALETTE réutilisée TELLE QUELLE,
            six couleurs dont l'encre ; chaque swatch émet onColor → barColor existant (champ unique payload.color,
            décision demandeur 2026-12-13), puis consomme le popover. Même recette de bornage data-flip (INV-T3). */}
        {mono.type === 'shape' && shapePlan && shapeTextColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={() => setShapeTextColorOpen(false)} />
            <span ref={shapeTextPopRef} className="pill-floating sticky-color-popover text-palette" role="group" aria-label="Couleur du texte de la forme">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  /* Actif = le fill RÉELLEMENT rendu (`payload.color ?? '#ffffff'`, jamais l'encre ni une couleur inventée). */
                  className={`sticky-ctl sticky-color-swatch${shapePlan.currentFill === color ? ' active' : ''}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`Couleur du texte ${color}`}
                  onClick={() => { onColor(color); setShapeTextColorOpen(false); }}
                />
              ))}
            </span>
          </>
        )}

        {/* S4 — popover PALETTE de la pastille « Remplissage, couleur et opacité » forme : MÊME champ unique
            payload.color (Mira ne stocke qu'une seule couleur par forme — l'encre du texte interne s'inverse
            automatiquement par luminance), donc même palette et mêmes swatches que la pastille précédente. */}
        {mono.type === 'shape' && shapePlan && shapeFillOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={() => setShapeFillOpen(false)} />
            <span ref={shapeFillPopRef} className="pill-floating sticky-color-popover text-palette" role="group" aria-label="Remplissage, couleur et opacité de la forme">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  /* Actif = le fill RÉELLEMENT rendu — miroir exact du calque .shape-paint du rendu. */
                  className={`sticky-ctl sticky-color-swatch${shapePlan.currentFill === color ? ' active' : ''}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`Remplissage, couleur et opacité ${color}`}
                  onClick={() => { onColor(color); setShapeFillOpen(false); }}
                />
              ))}
            </span>
          </>
        )}

        {/* Story lettrage (REQ-12) — sous-menu Police PARTAGÉ par les trois barres : liste verticale du catalogue
            embarqué (FONT_FAMILIES — source de vérité unique, ≥ 41 contractuel REQ-13), CHAQUE ligne rendue dans SA
            propre police via la feuille @font-face /fonts/font-faces.css. La famille réellement rendue y est marquée
            active ; chaque choix émet onFontChange → barFontChange → PATCH {payload:{fontFamily}} puis consomme le
            popover comme un menu rail. Enfant de la pilule : suit l'ancrage live et se masque avec elle (INV-T3) ;
            fermeture Échap/clic extérieur = mêmes garanties que les popovers couleur existants. */}
        {fontOpen && (stickyPlan || textPlan || shapePlan) && (() => {
          const currentFamilyId = stickyPlan?.currentFontFamily ?? textPlan?.currentFontFamily ?? shapePlan?.currentFontFamily;
          if (!currentFamilyId) return null; // aucune variante montée : garde de narrowing, jamais atteinte en rendu.
          return (
            <>
              <div className="ctx-scrim" aria-hidden="true" onClick={() => setFontOpen(false)} />
              <span ref={fontPopRef} className="pill-floating sticky-color-popover sticky-font-popover" role="group" aria-label="Choisir la police">
                {FONT_FAMILIES.map((family) => (
                  <button
                    key={family.id}
                    type="button"
                    data-font-id={family.id}
                    /* Chaque ligne est rendue dans LA famille qu'elle nomme (REQ-13) — @font-face embarqués, zéro réseau. */
                    style={{ fontFamily: `'${family.id}'` }}
                    /* Actif = la famille RÉELLEMENT rendue (EDGE défaut : jamais une valeur inventée).
                       `sticky-ctl` porté pour l'exclusion du reset générique button:not(...) — même discipline. */
                    className={`sticky-ctl font-option${currentFamilyId === family.id ? ' active' : ''}`}
                    title={family.name}
                    aria-label={currentFamilyId === family.id ? `${family.name} — police actuelle` : family.name}
                    onClick={() => { onFontChange(family.id); setFontOpen(false); }}
                  >
                    {family.name}
                  </button>
                ))}
              </span>
            </>
          );
        })()}

        {/* Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — GRILLE DE FORMES
            PARTAGÉE des trois barres, verbatim des captures miro-menu-formes-{initiale,etendue}-2026-12-13.png :
            grille 3 COLONNES d'icônes outline SANS LIBELLÉ (SHAPE_OPTIONS — ordre+glyphs du registre unique ;
            le nom reste porté par aria-label/title), ancrée sous l'icône déclencheur. Pliée : les SHAPE_GRID_
            COLLAPSED_COUNT premières formes + footer « Plus de formes » ; dépliée : set COMPLET avec son contrôle
            bas (« Afficher toutes les formes… », tronqué par le CSS comme la capture — ce reclique replie la grille :
            aucun contenu au-delà n'existe, jamais d'action muette). Chaque choix émet onPickShape puis consomme le
            popover (replié) ; sur une forme l'entrée réellement rendue est marquée active (anneau Miro). Recette de
            bornage partagée data-flip (paintColorPopover) ; enfant de la pilule : suit l'ancrage live et se masque
            avec elle (INV-T3). AUCUNE surface « Convertir en » ici ni ailleurs (décision demandeur définitive). */}
        {shapeGridOpen && mono && (() => {
          const visibleOptions = shapeGridExpanded ? SHAPE_OPTIONS : SHAPE_OPTIONS.slice(0, SHAPE_GRID_COLLAPSED_COUNT);
          // Actif = LA forme réellement rendue — même miroir que le sélecteur ▢ (plan.currentShape), jamais payload brut.
          const currentShape = mono.type === 'shape' && shapePlan ? shapePlan.currentShape : null;
          return (
            <>
              <div className="ctx-scrim" aria-hidden="true" onClick={closeShapeGrid} />
              <span ref={shapeGridPopRef} className="pill-floating sticky-color-popover shape-grid-popover" role="group" aria-label="Autres formes">
                {visibleOptions.map((option) => {
                  const isActive = currentShape === option.kind;
                  return (
                    <button
                      key={option.kind}
                      type="button"
                      data-kind={option.kind}
                      /* Actif = LA forme réellement rendue (EDGE défaut : jamais une valeur inventée).
                         `sticky-ctl` porté pour l'exclusion du reset générique button:not(...) — même discipline. */
                      className={`sticky-ctl shape-grid-option${isActive ? ' active' : ''}`}
                      title={option.label}
                      aria-label={isActive ? `${option.label} — forme actuelle` : option.label}
                      onClick={() => { onPickShape(option.kind); closeShapeGrid(); }}
                    >
                      {/* Glyphe du RAIL (source unique ToolRail, jamais recopié) — icône seule, aucun libellé visible. */}
                      {SHAPE_ICONS[option.kind] && SHAPE_ICONS[option.kind]()}
                    </button>
                  );
                })}
                {/* Footer des captures : « Plus de formes » déplie l'étendu ; une fois dépliée, le contrôle bas
                    « Afficher toutes les formes… » REPLIE la grille (plus rien au-delà — jamais d'inertie muette). */}
                {/* `sticky-ctl` porté pour échapper au reset générique button:not(...) — même discipline CSS. */}
                <button
                  type="button"
                  className="sticky-ctl shape-grid-footer"
                  data-shape-grid-toggle={shapeGridExpanded ? 'collapse' : 'expand'}
                  aria-expanded={shapeGridExpanded}
                  onClick={() => setShapeGridExpanded((expanded) => !expanded)}
                >
                  {shapeGridExpanded ? 'Afficher toutes les formes…' : 'Plus de formes'}
                </button>
              </span>
            </>
          );
        })()}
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