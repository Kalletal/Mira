import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SVGProps } from 'react';
import { ApiError, api, DELETED_ACCOUNT_LABEL, type BoardElement } from '../api';
import { applyTheme, saveTheme, storedTheme, type Theme } from '../theme';
import { fitToBoxes, pan, toScreen, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
import { placeAtCenter, templateElements } from '../templates';
import {
  ELEMENT_TYPE_LABELS,
  buildCsvExport,
  buildStyleUndoBefore,
  copyElementAsPng,
  deleteCustomTemplate,
  extractStyleSnapshot,
  formatFrenchDateTime,
  loadCustomTemplates,
  planCustomTemplateInsert,
  saveCustomTemplate,
  stylePatchForTarget,
  triggerFileDownload,
  type CustomTemplate,
  type StyleSnapshot,
} from '../element-export';
// epic-import-tableau-miro S2 (REQ-04..REQ-06) — le parsing d'un export CSV Miro vit dans un module PUR
// testable ; la vue ne fait que brancher : bytes → gardes nommées → UN SEUL POST `table` (canal S1).
import { importMiroCsvExport } from '../csv-import';
import { EmojiPanel } from '../components/EmojiPanel';
import type { EmojiIndexEntry } from '../emoji-search';
import { recordRecentEmoji } from '../emoji-recents';
import { THUMBNAIL_CROP_SESSION_KEY, ThumbnailPicker } from '../components/ThumbnailPicker';
import { ThumbChipPlaceholder, ZoneThumbArt } from '../components/ThumbnailArt';
import { NavDrawer } from '../components/NavDrawer';
import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
import { ZoomWidget } from '../components/ZoomWidget';
import { NotificationBell } from '../components/NotificationBell';
// Story « voir qui est connecté dans la barre » — pile d'avatars du roster `presence.roster`.
import { PresenceStack, presenceDockWidth } from '../components/PresenceStack';
// E04/S2 — panneau Historique restaurable façon Miro (composant séparé comme ThumbnailPicker :
// CanvasBoard fait déjà ~3800 lignes, Design Notes du plan).
import { VersionsModal } from '../components/VersionsModal';
import { removeComment, upsertThread, type CommentThreadDto } from '../comments';

import type { ElementPayload } from '../api';

// ---------- Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — rendu UNIQUE du contenu posé (matrice P-7/P-8) ----------
// Les trois types porte-contenu partagent le même moteur : formats payload PLATS → style CSS sur la pastille de
// contenu + linkification contrôlée du lien http(s) porté. JAMAIS de HTML stocké ni injecté — la chaîne reste plate,
// seuls des nœuds React typés sont produits (aucun vecteur XSS). Le surlignage « transparent » = pas de fond.
function vAlignJustify(vAlign: ElementPayload['vAlign']): 'flex-start' | 'safe center' | 'flex-end' {
  if (vAlign === 'top') return 'flex-start';
  if (vAlign === 'bottom') return 'flex-end';
  return 'safe center';
}

function formattedContentStyle(
  payload: ElementPayload,
  extra?: React.CSSProperties,
  options?: { includeHighlight?: boolean },
): React.CSSProperties {
  const style: React.CSSProperties = { ...(extra ?? {}) };
  if (payload.bold === true) style.fontWeight = '700';
  if (payload.italic === true) style.fontStyle = 'italic';
  // Parité Miro « Style de la police » (2026-12-14) — souligné / barré dans LE DÉCORATEUR unique.
  const decorations: string[] = [];
  if (payload.underline === true) decorations.push('underline');
  if (payload.strikethrough === true) decorations.push('line-through');
  if (decorations.length > 0) style.textDecoration = decorations.join(' ');
  if (payload.align) style.textAlign = payload.align;
  if (typeof payload.lineHeight === 'number' && Number.isFinite(payload.lineHeight)) style.lineHeight = String(payload.lineHeight);
  if (options?.includeHighlight !== false) {
    const highlight = typeof payload.textHighlight === 'string' && payload.textHighlight !== 'transparent' ? payload.textHighlight : null;
    if (highlight) { style.backgroundColor = highlight; style.borderRadius = '2px'; }
  }
  return style;
}

/** Puces Miro : chaque ligne du contenu porte un marqueur « • » ou « 1. » — rendu par chaîne plate, zéro risque de layout. */
function formattedContentNode(
  payload: ElementPayload,
  className: string,
  extra?: React.CSSProperties,
  linksInteractive = true,
): React.ReactNode {
  const raw = String(payload.content ?? '');
  // Parité Miro menu Liste (deux icônes) — puces « • » OU numérotation « 1. 2. … », jamais les deux.
  let text = raw;
  if ((payload.bullets === true || payload.orderedList === true) && raw.length > 0) {
    const asBullets = payload.orderedList !== true;
    let index = 0;
    text = raw
      .split('\n')
      .map((line) => (asBullets ? `• ${line}` : `${++index}. ${line}`))
      .join('\n');
  }
  const hasLink = typeof payload.linkUrl === 'string' && /^https?:\/\//i.test(payload.linkUrl);
  const highlight = typeof payload.textHighlight === 'string' && payload.textHighlight !== 'transparent' ? payload.textHighlight : null;
  const innerContent = hasLink ? (
    <a
      className="content-link"
      href={payload.linkUrl!}
      target="_blank"
      rel="noopener noreferrer"
      style={linksInteractive ? undefined : { pointerEvents: 'none' }}
      onPointerDown={(event) => {
        if (linksInteractive && event.button === 0) event.stopPropagation();
      }}
      onClick={(event) => {
        if (!linksInteractive || event.button !== 0) event.preventDefault();
      }}
      onDoubleClick={(event) => {
        if (linksInteractive) event.stopPropagation();
      }}
    >
      {text || payload.linkUrl}
    </a>
  ) : text;

  const isCard = className === 'sticky-content' || className === 'shape-content';
  if (isCard) {
    const outerStyle = formattedContentStyle(payload, extra, { includeHighlight: false });
    outerStyle.justifyContent = vAlignJustify(payload.vAlign);
    // La spec CSS Text Decoration ne propage pas text-decoration d'un conteneur flex vers ses items flex :
    // on la réplique sur le bloc texte interne (en plus du conteneur externe pour la parité computedStyle).
    const blockStyle: React.CSSProperties = {};
    if (outerStyle.textDecoration) blockStyle.textDecoration = outerStyle.textDecoration;
    if (outerStyle.textAlign) blockStyle.textAlign = outerStyle.textAlign;
    const inlineContent = highlight ? (
      <span style={{ backgroundColor: highlight, borderRadius: '2px' }}>{innerContent}</span>
    ) : innerContent;
    return (
      <div className={className} style={outerStyle}>
        <span className="content-text-block" style={blockStyle}>
          {inlineContent}
        </span>
      </div>
    );
  }
  return (
    <span className={className} style={formattedContentStyle(payload, extra)}>
      {innerContent}
    </span>
  );
}
import {
  RESIZE_CORNERS,
  boardKeyAction,
  pendingToolAfterPlacement,
  captureIds,
  commitBulkAction,
  commitBulkParallel,
  commitGroupDrag,
  commitGroupResize,
  computeResizeFrame,
  normalizeRect,
  planBulkAction,
  frameFormatSize,
  pendingToolFromFrameFormat,
  planFrameAttach,
  planFrameNestTarget,
  planFrameRatio,
  planGroupDrag,
  planGroupResize,
  planZOrder,
  sortElementsForRender,
  rectFullyContains,
  withFrameMembers,
  planFontSizeStep,
  TEXT_DEFAULT_FONT_SIZE,
  // Story « Le lettrage » — miroirs PURS du rendu du CONTENU (famille réellement rendue + taille) : les plans
  // de la pilule et le rendu DOM consomment les MÊMES helpers, jamais deux référentiels divergents.
  renderedFontFamilyId,
  renderedFontSize,
  renderedShapeTextColor,
  MIRO_STICKY_PALETTE,
  // Menu clic droit parité Miro — planners purs du menu contextuel board (unlock-all INV-2, alignement).
  planUnlockAll,
  snapGroupDelta,
  STICKY_DEFAULT_FILL,
  STICKY_PRESET_SIZES,
  isWideSticky,
  stickySizePreset,
  shapeInk,
  selectAllIds,
  toggleId,
  type BulkActionKind,
  type ArmableTool,
  type CommitEntry,
  type FrameFormatId,
  type FrameRatioId,
  type Rect,
  type ResizeCorner,
  type ResizeEntry,
  type ResizeFrame,
  type ResizePlanSource,
  type StickySizePreset,
  type SwitchTypeTarget,
  type ZOrderAction,
} from '../selection';
// epic-historique-restaurable story 1 — pile undo/redo STRICTEMENT PERSONNELLE (module pur).
import { createHistory, remapHistoryIds, type CreateElementSpec, type HistoryEntry, type HistoryOp, type HistoryPatch } from '../history';
// story copier/coller — presse-papiers de session PUR : snapshots de sélection + specs de collage
// (ancrage curseur/décalage d'empilement) ; la vue n'en fait qu'un ref mémoire, jamais persisté.
import { planCopy, planPasteSpecs, type ClipboardContent, type PastePlanEntry } from '../clipboard';
import { SMART_GUIDE_SNAP_PX, planSmartDrag, type SmartGuideLine } from '../smartGuides';
// Menu clic droit parité Miro (story-menu-clic-droit-parite-miro) — composant coque + types de réglages.
import { BoardContextMenu, type BoardCtxActionId, type BoardCtxSettings, type BoardCtxToggleKey } from '../components/BoardContextMenu';
import {
  DRAG_PREVIEW_TIMEOUT_MS,
  applyPresenceReservation,
  cursorColorFor,
  cursorLabelForeground,
  purgeReservedIds,
  decideGesture,
  diffPositions,
  emptyTally,
  isPreviewExpired,
  isTallyComplete,
  mergeDragFrame,
  nextCursorEmission,
  purgeExpiredCursors,
  removePreviewIds,
  replaceCursors,
  stepToward,
  snapshotPositions,
  tallyReserve,
  type CursorPoint,
  type RosterMemberRow,
  type DragPreview,
  type GestureDecision,
  type Move,
  type RemoteCursor,
  type ReservedRegistry,
} from '../presence';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
  /** E01 gouvernance — même entrée « Paramètres » admin dans le drawer partagé (demandeur 2026-12-12) ;
   *  décoratif, la garde dure reste côté serveur roleGate. */
  isAdmin?: boolean;
  /** Ouverture de la fenêtre POPUP Paramètres — gérée par App, relayée au drawer partagé.
   *  Le board reste monté derrière (aucun démontage) — décision demandeur 2026-12-12. */
  onOpenSettings: () => void;
}

// S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
// persistant — jamais consommé au posage (REQ-10).

/** Émoji posé au clic depuis le panneau (REQ-15) — gabarit monde aligné sur le défaut serveur
 *  EMOJI_DEFAULTS (~120×120, clampé 16–4096 comme les formes) ; sert aussi de boîte de repli DOM. */
const EMOJI_PLACE_SIZE = 120;

/** epic-cadre story 3 (REQ-06) — marge englobante NOMMÉE du « Créer un cadre » depuis la sélection
 *  (monde ~24), appliquée aux quatre côtés de la bounding box : le cadre naît déjà attaché,
 *  même pipeline que la pose tracée/clic (Design Notes). */
const FRAME_CREATE_MARGIN = 24;

/** Image posée sans dimensions connues : boîte par défaut (rendu du type `image`, B6 — les images
 *  déjà posées restent affichées et redimensionnables comme avant le retrait). */
const IMAGE_FALLBACK = { w: 240, h: 180 };

/** Entrée d'un drag groupé : alias du type pur partagé avec la persistance testable (selection.ts). */
type DragEntry = CommitEntry;

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  /** epic-cadre story 5 — id de l'ORIGINE du geste quand elle est un cadre : c'est ce geste qui
   *  soumet la décision d'imbrication au relâcher (rattachement / détachement, REQ-15/REQ-16).
   *  null pour tout geste dont l'origine n'est pas un cadre. */
  nestOriginId: string | null;
  entries: DragEntry[];
  /** Toast nommé des verrous laissés en place — différé au premier mouvement confirmé
   *  (revue ADV-1) : un clic sans déplacement ne doit produire aucun bruit. */
  lockNote: string | null;
  warned: boolean;
  /** Décalage monde courant — source fiable au relâcher, y compris après un
   *  pointercancel (F4 : pas de lecture dans la closure React). */
  lastDx: number;
  lastDy: number;
}

/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
 *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
interface MarqueeState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
  moved: boolean;
}

/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
const MARQUEE_THRESHOLD_PX = 4;

// ---------- Menu ⋮ du tableau : icônes Miro-style (demande demandeur 2026-12-12) ----------
/** Icônes du menu contexte tableau — mêmes proportions que le système d'icônes des popovers
 *  (EmojiPanel/ZoomWidget, 24×24 stroke currentColor), définies ici comme ailleurs par fichier. */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}
const IconPrefsSliders = () => <svg {...iconProps()}><path d="M4 6.5 H8.7 M14.3 6.5 H20" /><circle cx="11.5" cy="6.5" r="2.8" /><path d="M4 12 H9.7 M15.3 12 H20" /><circle cx="12.5" cy="12" r="2.8" /><path d="M4 17.5 H8.7 M14.3 17.5 H20" /><circle cx="11.5" cy="17.5" r="2.8" /></svg>;
const IconHistoryClock = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5 V12 L15 14" /></svg>;
/** Chevron « › » des entrées ouvrant un panneau latéral — poussé à droite par margin-left:auto.
 *  JAMAIS de padding sur le svg lui-même : box-sizing:border-box (règle *) rognait la zone du
 *  viewBox dans la largeur intrinsèque de 18 px et peignait une ligne quasi invisible. */
const IconChevronRight = () => <svg {...iconProps()} style={{ marginLeft: 'auto' }}><path d="M9.5 6 L15.5 12 L9.5 18" /></svg>;
const IconSun = () => <svg {...iconProps()}><circle cx="12" cy="12" r="4.5" /><path d="M12 3 V5.5 M12 18.5 V21 M3 12 H5.5 M18.5 12 H21 M5.6 5.6 L7.4 7.4 M16.6 16.6 L18.4 18.4 M18.4 5.6 L16.6 7.4 M7.4 16.6 L5.6 18.4" /></svg>;
const IconMoon = () => <svg {...iconProps()}><path d="M19.5 13.5 A8 8 0 1 1 10.5 4.5 A6.5 6.5 0 0 0 19.5 13.5 Z" /></svg>;
/** Coche de l'option active du panneau Préférences (fond en creux sunken porté par le CSS) —
 *  même piège esquivé que le chevron : pas de padding sur le svg, uniquement margin-left. */
const IconCheck = () => <svg {...iconProps()} style={{ marginLeft: 'auto' }}><path d="M5 12.5 L10 17.5 L19 7" /></svg>;

/** REQ-06 (story tracé au drag) — geste de tracé d'une forme armée sur le fond : même seuil
 *  anti-clic parasite que le marquee, mais l'outil n'est consommé QU'AU RELÂCHER du geste posant.
 *  INV-1 : la prévisualisation vit sur ce calque monde dédié — marquee/zoom/pan inchangés.
 *  epic-cadre (story 1) — le geste du cadre réutilise CETTE machine d'état et le seuil E02 livré
 *  (`kind: 'frame'`) : glissé ≤ MARQUEE_THRESHOLD_PX traité en simple clic, jamais de réinvention. */
interface ShapeTraceState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  kind: ShapeKind | 'frame';
  /** Dépassé le seuil anti-clic parasite — sinon geste traité comme clic seul (REQ-07). */
  moved: boolean;
}

/** Fond blanc PARITÉ MIRO des posages (REQ-07 « jamais noir ») — envoyé à chaque POST de forme ;
 *  les éléments déjà posés gardent la couleur stockée dans leur payload. */
const SHAPE_PLACE_COLOR = '#ffffff';

/** Story Pense-bête (REQ-10) — décalage écran du mini post-it curseur sous le pointeur : le calque vit
 *  HORS .world en coordonnées écran, la taille reste fixe quel que soit le zoom. */
const CURSOR_STICKY_OFFSET_PX = 14;
/** Repli de fond d'un sticky posé sans couleur stockée (aucun cas réel — le client pose toujours une
 *  couleur de palette figée) : blanc neutre lisible en encre sombre via shapeInk. */
const STICKY_FALLBACK_FILL = '#ffffff';

// ---------- Menu clic droit parité Miro — préférences board persistées PAR tableau (story T5) ----------
/** Registre localStorage de la story (même registre que `mira.theme` / `mira-sticky-custom-colors` :
 *  PAS d'API prefs serveur en v1, décision demandeur). Une clé nommée par réglage sous l'espace de nom
 *  du board — le relevé Miro confirme une persistance serveur côté produit ; la persistance locale
 *  par tableau = comportement utilisateur paritaire (Design Notes du plan).
 *  Valeurs INITIALES d'après le relevé live sur vrai Miro (board Daily DEP, 2026-12-14) : quadrillage ✓,
 *  commentaires ✓, aligner ✗, clipser ✓, afficher la taille ✗, suggérer une taille ✓. */
type BoardCtxPrefKey = 'grid' | 'commentsVisible' | 'snapToGrid' | 'clipObjects' | 'showSize' | 'suggestSize';
/** Clé de préférence persistée correspondant à chaque réglage du menu (types croisés testés à la compile). */
const BOARD_CTX_PREF_BY_TOGGLE: Record<BoardCtxToggleKey, BoardCtxPrefKey> = {
  grid: 'grid', comments: 'commentsVisible', snap: 'snapToGrid', clip: 'clipObjects', showSize: 'showSize', suggestSize: 'suggestSize',
};
const BOARD_CTX_PREF_DEFAULTS: Record<BoardCtxPrefKey, boolean> = {
  grid: true,
  commentsVisible: true,
  snapToGrid: false,
  clipObjects: true,
  showSize: false,
  suggestSize: true,
};
const boardCtxPrefStorageKey = (boardId: string, key: BoardCtxPrefKey) => `mira.board.${boardId}.${{
  grid: 'grid', commentsVisible: 'comments-visible', snapToGrid: 'snap-to-grid', clipObjects: 'clip-objects', showSize: 'show-size', suggestSize: 'suggest-size',
}[key]}`;

function loadBoardCtxPrefs(boardId: string): BoardCtxSettings {
  const read = (key: BoardCtxPrefKey, fallback: boolean) => {
    try {
      const raw = window.localStorage.getItem(boardCtxPrefStorageKey(boardId, key));
      return raw === null ? fallback : raw === '1';
    } catch { return fallback; } // stockage indisponible (navigation privée…) → défauts du relevé.
  };
  return {
    grid: read('grid', BOARD_CTX_PREF_DEFAULTS.grid),
    comments: read('commentsVisible', BOARD_CTX_PREF_DEFAULTS.commentsVisible),
    snap: read('snapToGrid', BOARD_CTX_PREF_DEFAULTS.snapToGrid),
    clip: read('clipObjects', BOARD_CTX_PREF_DEFAULTS.clipObjects),
    showSize: read('showSize', BOARD_CTX_PREF_DEFAULTS.showSize),
    suggestSize: read('suggestSize', BOARD_CTX_PREF_DEFAULTS.suggestSize),
  };
}

function saveBoardCtxPref(boardId: string, key: BoardCtxPrefKey, value: boolean): void {
  try { window.localStorage.setItem(boardCtxPrefStorageKey(boardId, key), value ? '1' : '0'); } catch { /* silencieux */ }
}

/** epic-import-tableau-miro S1 — gabarit VIDE 5×5 du rendu d'un tableau dont la matrice est absente
 *  (Design Notes : « Matrice absente ⇒ rendu 5×5 vide »). Miroir du template stocké par le serveur au
 *  POST nu — le repli client ne sert que de ceinturon contre une ligne héritée sans payload.rows. */
const TABLE_TEMPLATE_ROWS = 5;
const TABLE_TEMPLATE_COLS = 5;
/** Borne dure PAR CELLULE miroir du serveur (MAX_TABLE_CELL_LENGTH elements-routes.ts) : maxLength sur
 *  le champ d'édition pour que le 400 nommé ne se déclenche jamais sans qu'on l'ait vu, et garde locale
 *  de l'ajout de lignes. Le serveur reste la source de vérité — jamais un plafond inventé ici. */
const TABLE_CELL_MAX_LENGTH = 400;
/** Plafond de lignes miroir du serveur (MAX_TABLE_ROWS) — aligné sur le REQ-06 de l'import CSV S2 ;
 *  refus NOMMÉ local avant PATCH inutile, même message que le validateur serveur. */
const TABLE_MAX_ROWS = 500;

/** Matrice vide 5×5 du gabarit par défaut (chaque appel construit sa propre matrice — jamais partagée). */
function tableTemplateMatrix(): string[][] {
  return Array.from({ length: TABLE_TEMPLATE_ROWS }, () => new Array<string>(TABLE_TEMPLATE_COLS).fill(''));
}

/** Matrice de cellules d'un tableau tel qu'elle se REND : payload.rows validé par le serveur (rectangulaire,
 *  chaînes) ou gabarit vide 5×5 si absent — aucun calcul inventé au rendu. */
function tableRowsOf(el: BoardElement): string[][] {
  const rows = el.payload.rows;
  if (!Array.isArray(rows) || rows.length === 0) return tableTemplateMatrix();
  return rows;
}

/** story-vignettes-personnalisees-miro — borne du cadre de recadrage carré (parité maquette écran 3). */
const CROP_MIN_SIZE = 48;

/** Équerres du cadre 1:1 avec le signe de leur coin — l'ancre pendant le geste est le coin OPPOSÉ. */
const CROP_CORNERS: ReadonlyArray<{ corner: 'nw' | 'ne' | 'sw' | 'se'; v: [number, number] }> = [
  { corner: 'nw', v: [-1, -1] },
  { corner: 'ne', v: [1, -1] },
  { corner: 'sw', v: [-1, 1] },
  { corner: 'se', v: [1, 1] },
];

/** Geste du cadre de recadrage : déplacement libre ou redimensionnement d'une équerre au ratio constant. */
type CropGesture =
  | { pointerId: number; kind: 'drag'; offX: number; offY: number }
  | { pointerId: number; kind: 'resize'; cornerV: [number, number]; ax: number; ay: number };

/** Redimensionnement par poignée de coin (story-redimensionnement-elements) — les calculs vivent dans
 *  selection.ts ; la vue ne fait que brancher pointeur → frame live → PATCH {x,y,w,h}. Miroir du
 *  GroupDragState : même réservation WS avant mutation, même repli ELN-1/F3 au relâcher. */
interface GroupResizeState {
  pointerId: number;
  corner: ResizeCorner;
  /** Instantanés de départ (géométries entières) — base des frames live et du rollback local. */
  entries: ResizeEntry[];
  lockNote: string | null;
  warned: boolean;
  /** Géométrie live peinte au dernier mouvement ; null = aucun mouvement confirmé depuis le départ. */
  lastFrame: ResizeFrame[] | null;
  /** Sérialisation de la géométrie de départ — détecte un glisser revenu à l'origine (garde drag dx/dy). */
  startKey: string;
  lastKey: string;
}

/** Clé de comparaison des frames live — garde anti re-render inutile, miroir du « delta arrondi
 *  inchangé » du drag groupé. Les dimensions sont entières dès computeResizeFrame. */
function resizeFrameKey(frame: ReadonlyArray<ResizeFrame>): string {
  return frame.map((entry) => `${entry.id}:${entry.x},${entry.y},${entry.w},${entry.h}`).join('|');
}

/** Méta d'un membre distant rendu en nœud de curseur — la position n'y vit PAS : elle est peinte par la
 *  boucle rAF (mutation directe) pour que le balayage ~10 Hz des agrégats ne re-rende jamais la vue. */
interface CursorPeerMeta {
  userId: number;
  pseudo: string;
  colorIndex: number;
}

/** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
function fitTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = 'auto';
  node.style.height = `${node.scrollHeight}px`;
}

/** Sélecteur DOM des éléments dont le clic droit simple ouvre le menu ⋮ à l'emplacement du curseur. */
const RIGHT_CLICK_CTX_ELEMENT_SELECTOR =
  '.element-sticky[data-element-id], .element-text[data-element-id], .element-shape[data-element-id]';

function isRightClickCtxElement(el: BoardElement): boolean {
  return el.type === 'sticky' || el.type === 'text' || el.type === 'shape';
}

/**
 * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
 * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
 * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
 * une div absolue en coordonnées monde.
 */
export function CanvasBoard({ boardId, pseudo, onBack, onLogout, isAdmin = false, onOpenSettings }: Props) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  /** Story Pense-bête (REQ-10) — compteur d'ouverture du menu de couleurs figées côté rail : N arme
   *  l'outil sans couleur et ouvre le menu ; un clic fond avec sticky armé SANS couleur le redemande. */
  const [stickyPaletteSignal, setStickyPaletteSignal] = useState(0);
  /** epic-cadre story 2 (REQ-01 gelé) — compteur d'ouverture du menu figé des formats de cadre :
   *  armTool('frame') et la touche F l'incrémentent SANS ARMER aucun cadre ; seul un choix de tuile
   *  arme ensuite via armFrameFormat. Aucune autre raison de vivre à ce signal : pas de posage-nu. */
  const [frameFormatsSignal, setFrameFormatsSignal] = useState(0);
  /** Story Pense-bête — mini post-it curseur : nœud unique peint en MUTATION DIRECTE (doctrine
   *  peinture GPU des curseurs distants S2 — jamais de re-render par frame). Monté uniquement quand le
   *  sticky est armé AVEC une couleur choisie ; désarmement = démontage, disparition immédiate. */
  const stickyPreviewRef = useRef<HTMLDivElement | null>(null);
  /** Mode Hand (REQ-03 — bascule Sélection ⇄ Hand) : état de navigation PUR (curseur grab,
   *  drag gauche panse, marquee et poignées désactivés). Jamais un `pendingTool` — ne pose rien. */
  const [handMode, setHandMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  /** epic-import-tableau-miro S1 (REQ-02) — cellule ciblée par l'édition inline d'un tableau :
   *  identifiant de l'élément + coordonnées monde de la grille. Un seul champ à la fois, comme le
   *  textarea unique du texte/forme/sticky ; Échap ferme SANS écriture (contrat miroir titre de cadre). */
  const [editingCell, setEditingCell] = useState<{ id: string; row: number; col: number } | null>(null);
  /** Story Émojis OpenMoji (REQ-13) — panneau émoji non modal ancré près de la rail ; persistant
   *  (rester ouvert entre deux poses), fermé par Échap / clic-hors avec focus rendu au déclencheur. */
  const [emojiPanelOpen, setEmojiPanelOpen] = useState(false);
  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  /** Toasts : refus nommé en variante rouge par défaut (comportement existant) ; succès vignette
   *  sobre — story-vignettes-personnalisees-miro (#etats-microcopy). */
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null);
  // M-2 / M-5 / M-7 — style copié en session, modèles personnels localStorage, et panneau Info ouvert.
  const [copiedStyle, setCopiedStyle] = useState<StyleSnapshot | null>(null);
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>(() => loadCustomTemplates());
  const [infoElementId, setInfoElementId] = useState<string | null>(null);
  const infoElement = infoElementId ? elements.find((el) => el.id === infoElementId) ?? null : null;
  useEffect(() => {
    if (infoElementId !== null && infoElement === null) setInfoElementId(null);
  }, [infoElementId, infoElement]);
  /** E02 story « Planifier le redémarrage averti » (E02-REQ-08 / AD-6) — avertissement reçu sur la
   *  room WS : message SERVEUR affiché TEL QUEL + compte à rebours local décompté quand il est fourni.
   *  Persiste au-delà du toast éphémère (le serveur peut mourir avant l'acquittement de l'utilisateur). */
  const [restartWarning, setRestartWarning] = useState<{ message: string; secondsLeft: number | null } | null>(null);

  // ---------- E03/S3 : épingles Commentaire (REQ-13..REQ-18) — fils du board + composeur au clic ----------
  const [threads, setThreads] = useState<CommentThreadDto[]>([]);
  /** Position monde du composeur en attente de publication ; null = pas d'épingle en cours. */
  const [commentDraft, setCommentDraft] = useState<{ x: number; y: number } | null>(null);
  const [commentDraftBody, setCommentDraftBody] = useState('');
  /** Fil ouvert dans son popover (réponses + composer de réponse) — dérivé des threads. */
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const commentDraftPopRef = useRef<HTMLDivElement | null>(null);
  const openThreadPopRef = useRef<HTMLDivElement | null>(null);
  const commentDraftRef = useRef<{ x: number; y: number } | null>(null);
  commentDraftRef.current = commentDraft;
  const openThreadRef = useRef<CommentThreadDto | null>(null);

  /** Positionne un popover commentaire en coordonnées écran bornées dans .canvas-container. */
  const placeCommentPopovers = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const pad = 12;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    const clampNode = (node: HTMLDivElement | null, wx: number, wy: number, offsetX: number) => {
      if (!node) return;
      const screen = toScreen(vpRef.current, wx, wy);
      const pw = node.offsetWidth || 300;
      const ph = node.offsetHeight || 48;
      const maxLeft = Math.max(pad, cw - pw - pad);
      const maxTop = Math.max(pad, ch - ph - pad);
      const left = Math.max(pad, Math.min(maxLeft, screen.x + offsetX));
      const top = Math.max(pad, Math.min(maxTop, screen.y));
      node.style.left = `${Math.round(left)}px`;
      node.style.top = `${Math.round(top)}px`;
    };
    const draft = commentDraftRef.current;
    if (draft) clampNode(commentDraftPopRef.current, draft.x, draft.y, 8);
    const thread = openThreadRef.current;
    if (thread) clampNode(openThreadPopRef.current, thread.x, thread.y, 38);
  }, []);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  /** S6 : handle impératif de la barre d'actions ancrée — repositionnée en peinture directe
   *  depuis applyViewport() sous wheel/pan/cadrages, sans state par frame. */
  const actionBarRef = useRef<SelectionActionBarHandle | null>(null);
  /** S6 (revue ADV-9/EDGE-5) : garde in-flight des actions groupe — un double-clic rapide ne lance
   *  pas deux séquences concurrentes sur les mêmes ids (precedent renameInFlightRef, revue quick S3). */
  const bulkInFlightRef = useRef(false);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  /** Pan actif (clic droit glissé, bouton central ou Espace maintenu) + détection clic droit simple sur élément. */
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    button: number;
    moved: boolean;
    rightClickElementId: string | null;
  } | null>(null);
  const [openCtxRequest, setOpenCtxRequest] = useState<{
    elementId: string;
    seq: number;
    clientX: number;
    clientY: number;
  } | null>(null);
  const consumeOpenCtx = useCallback(() => setOpenCtxRequest(null), []);

  // ---------- Menu contextuel du board (story-menu-clic-droit-parite-miro) — état + handlers ----------
  /** Réglages persistés par tableau (REQ-14..REQ-20) chargés au montage — le composant est remonté
   *  par key={boardId} à chaque ouverture, l'état ne survit jamais entre deux boards. */
  const [boardPrefs, setBoardPrefs] = useState<BoardCtxSettings>(() => loadBoardCtxPrefs(boardId));
  /** Position écran du menu (px RELATIFS au .canvas-container) ; null = fermé. */
  const [boardCtxPos, setBoardCtxPos] = useState<{ left: number; top: number } | null>(null);
  /** Point monde du clic droit d'ouverture — ancrage des « Ajouter … » et du collage (REQ-08/10..12). */
  const boardCtxWorldRef = useRef<{ x: number; y: number } | null>(null);
  /** Focus à restituer à la fermeture (Accessibility Floor, REQ-06) — actifElement d'avant ouverture. */
  const boardCtxReturnFocusRef = useRef<HTMLElement | null>(null);
  const groupDragRef = useRef<GroupDragState | null>(null);
  const groupResizeRef = useRef<GroupResizeState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  /** REQ-06 — tracé au drag d'une forme armée (réf geste + rectangle monde prévisualisé). */
  const shapeTraceRef = useRef<ShapeTraceState | null>(null);
  /** Aperçu monde du geste posant — forme tracée OU cadre armé (epic-cadre : même calque, pas de classes shape-g). */
  const [traceRect, setTraceRect] = useState<(Rect & { kind: ShapeKind | 'frame' }) | null>(null);
  /** Story smart-guides (REQ-01..REQ-08) — guidelines d'alignement/équidistance du drag groupé en cours :
   *  calque DOM ÉPHÉMÈRE rendu dans .world, jamais persisté — vidé à tous les chemins de fin de geste
   *  (relâcher y compris la garde zéro-delta, pointercancel, Échap). Recalculées par planSmartDrag
   *  (smartGuides.ts) depuis le delta brut du geste. */
  const [guideLines, setGuideLines] = useState<SmartGuideLine[]>([]);
  const [dragging, setDragging] = useState(false);
  /** Renégociation demandeur 2026-12-13 : le masquage de la barre + menu ⋮ posé par un PAN GLISSÉ persiste
   *  au relâchement — il reste DISPARU jusqu'au prochain geste de sélection sur le canvas (clic sur un
   *  élément / marquee), comme Miro. Latché au premier MOUVEMENT réel d'un pan actif, JAMAIS effacé à la
   *  fin ni à l'interruption du geste ; remis à zéro par les pointerdown de sélection existants. */
  const [chromeHiddenByPan, setChromeHiddenByPan] = useState(false);

  function showToast(message: string) {
    setToast({ message, error: true });
    window.setTimeout(() => setToast((current) => (current?.message === message ? null : current)), 5000);
  }

  /** Succès neutre — mêmes durée et ancrage que le toast de refus. */
  function showNotice(message: string) {
    setToast({ message });
    window.setTimeout(() => setToast((current) => (current?.message === message ? null : current)), 5000);
  }

  /** E02 story « Planifier le redémarrage averti » — décompte LOCAL d'une seconde quand l'annonce
   *  porte un compte à rebours (mode immédiat, AD-6). UN seul intervalle tant qu'il y a un décompte ;
   *  arrêté au retour à zéro ou au démontage. L'avertissement sans secondes (annonce d'échéance du mode
   *  « heure exacte ») n'est pas décompté — le message serveur seul fait foi. */
  // Le décompte s'arrête DÈS QU'IL ATTEINT ZÉRO : la dépendance passe à false, l'effet recourt et le
  // intervalle est nettoyé — jamais de setInterval résiduel qui tournerait en no-op jusqu'au démontage.
  const hasRestartCountdown = restartWarning !== null && restartWarning.secondsLeft !== null && restartWarning.secondsLeft > 0;
  useEffect(() => {
    if (!hasRestartCountdown) return;
    const timer = window.setInterval(() => {
      setRestartWarning((current) =>
        current !== null && current.secondsLeft !== null && current.secondsLeft > 0
          ? { ...current, secondsLeft: current.secondsLeft - 1 }
          : current,
      );
    }, 1000);
    return () => window.clearInterval(timer); // démontage/changement d'état : jamais d'intervalle orphelin.
  }, [hasRestartCountdown]);

  // ---------- story-vignettes-personnalisees-miro — vignette personnalisée (REQ-01..REQ-14) ----------
  /** REQ-13 : drapeau serveur du GET board — puce barre ET actions ometues pour un non-créateur. */
  const [canCustomizeThumb, setCanCustomizeThumb] = useState(false);

  // ---------- E04/S2 — Historique restaurable façon Miro (REQ-03/REQ-04) ----------
  /** Drapeau serveur du GET board : l'entrée Historique s'omet pour un non-propriétaire (« propriétaire »
   *  = boards.user_id, décision demandeur 2026-12-12 ; garde dure côté routes versions). */
  const [canViewHistory, setCanViewHistory] = useState(false);
  /** E01 story 2 : rang dérivé du GET board — le renommage au clic sur le nom n'est offert qu'au
   *  CRÉATEUR (décision option b) ; les éditeurs voient un titre non interactif. */
  const [isBoardCreator, setIsBoardCreator] = useState(false);
  /** Panneau Historique ouvert (liste datée + restauration dans un nouveau board). */
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [thumbMenuOpen, setThumbMenuOpen] = useState(false);
  /** Upload en vol : actions du picker désactivées (retour discret « Envoi… »). */
  const [thumbBusy, setThumbBusy] = useState(false);

  // Mode recadrage 1:1 (REQ-03..REQ-05) — le cadre vit en coordonnées écran RELATIVES AU CONTENEUR ;
  // geste peint en mutation directe (doctrine applyViewport : pas de re-render par frame).
  const [cropOpen, setCropOpen] = useState(false);
  /** true quand le recadrage vient de la carte accueil — validation = retour #/ (#flux-choix-zone). */
  const cropFromHomeRef = useRef(false);
  /** Consommation unique du drapeau session posé par l'accueil. */
  const cropStartedRef = useRef(false);
  const [cropSaving, setCropSaving] = useState(false);
  const cropFrameRef = useRef<HTMLDivElement | null>(null);
  const cropStateRef = useRef<{ x: number; y: number; size: number } | null>(null);
  const cropGestureRef = useRef<CropGesture | null>(null);

  /** REQ-06 depuis la barre : envoi validé côté client, refus serveur nommé affiché tel quel (REQ-08). */
  async function uploadBoardThumbnail(file: File) {
    if (thumbBusy) return; // un seul envoi à la fois.
    setThumbBusy(true);
    try {
      const thumbnail = await api.uploadThumbnailImage(boardId, file);
      setBoard((current) => (current ? { ...current, thumbnail } : current));
      showNotice('Vignette mise à jour.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Upload impossible.');
    } finally {
      setThumbBusy(false);
    }
  }

  /** story-vignette-emoji-recherche (REQ-05) — clic émoji du sélecteur depuis la puce barre :
   *  pose immédiate, toast « Vignette mise à jour. », sélecteur replié ; refus serveur nommé →
   *  vignette inchangée et le sélecteur reste ouvert pour réessayer. */
  async function pickEmojiThumbnail(file: string) {
    if (thumbBusy) return; // un seul envoi à la fois — même drapeau que l'upload frère : clics rapides ≠ PUT concurrents.
    setThumbBusy(true); // posé AVANT l'await ; grille du sélecteur désactivée via busy tant que le drapeau tient.
    try {
      const thumbnail = await api.setThumbnailEmoji(boardId, file);
      setBoard((current) => (current ? { ...current, thumbnail } : current));
      setThumbMenuOpen(false); // pose appliquée — le toast n'est pas masqué par l'échappée.
      showNotice('Vignette mise à jour.'); // copy exact du contrat #etats-microcopy.
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Vignette impossible.');
    } finally {
      setThumbBusy(false);
    }
  }

  /** REQ-10 — retour immédiat sans dialogue ; l'illustration par défaut reprend la main. */
  async function resetBoardThumbnail() {
    try {
      await api.setThumbnailZone(boardId, null);
      setBoard((current) => (current ? { ...current, thumbnail: null } : current));
      showNotice('Illustration par défaut rétablie.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Retour au défaut impossible.');
    }
  }

  function paintCrop() {
    const node = cropFrameRef.current;
    const state = cropStateRef.current;
    if (!node || !state) return;
    node.style.left = `${state.x}px`;
    node.style.top = `${state.y}px`;
    node.style.width = `${state.size}px`;
    node.style.height = `${state.size}px`;
  }

  /** Ouverture du mode recadrage — cadre carré initial centré, côté mi-viewport borné. */
  function startCropMode() {
    const container = containerRef.current;
    if (!container) return;
    // Ouverture neuve : jamais un geste orphelin hérité d'une session précédente du mode.
    cropGestureRef.current = null;
    const rect = container.getBoundingClientRect();
    const size = Math.min(320, Math.max(CROP_MIN_SIZE, Math.min(rect.width, rect.height) * 0.5));
    cropStateRef.current = { x: (rect.width - size) / 2, y: (rect.height - size) / 2, size };
    setThumbMenuOpen(false);
    // La sélection existante RESTE éclairée sous le voile (contrat #flux-choix-zone, revue A1) —
    // sa protection pendant le mode modal vient du garde clavier cropOpen sur les raccourcis globaux.
    setCropOpen(true);
  }

  // Premier paint après montage de l'overlay — le nœud du cadre n'existe qu'à ce moment.
  useEffect(() => {
    if (cropOpen) paintCrop();
  }, [cropOpen]);

  /** « Choisir une zone » depuis l'accueil : drapeau session un-déclenchement, puis mode recadrage. */
  useEffect(() => {
    if (!board || cropStartedRef.current) return;
    let flag: string | null = null;
    try { flag = window.sessionStorage.getItem(THUMBNAIL_CROP_SESSION_KEY); } catch { /* stockage indisponible */ }
    if (flag !== boardId) return;
    // Consommation UN-DÉCLENCHEMENT réelle : le drapeau est retiré à la lecture — sans cela, rouvrir
    // ce board dans la session relancerait le recadrage tout seul à chaque montage (revue quick E1).
    try { window.sessionStorage.removeItem(THUMBNAIL_CROP_SESSION_KEY); } catch { /* stockage indisponible */ }
    cropStartedRef.current = true;
    cropFromHomeRef.current = true;
    startCropMode();
  }, [board, boardId]);

  /** Début de geste — coordonnées LOCALES au conteneur (bug maquette corrigé : clientX brut faussait la mesure). */
  function beginCropGesture(
    event: { pointerId: number; clientX: number; clientY: number; currentTarget: HTMLElement; preventDefault(): void },
    kind: 'drag' | 'resize',
    cornerV?: [number, number],
  ) {
    const state = cropStateRef.current;
    const container = containerRef.current;
    if (!state || !container) return;
    event.preventDefault();
    const rect = container.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (kind === 'drag') {
      cropGestureRef.current = { pointerId: event.pointerId, kind: 'drag', offX: px - state.x, offY: py - state.y };
    } else if (cornerV) {
      // L'ancre est le coin OPPOSÉ de l'équerre — le ratio 1:1 reste constant pendant tout le geste.
      cropGestureRef.current = {
        pointerId: event.pointerId,
        kind: 'resize',
        cornerV,
        ax: cornerV[0] > 0 ? state.x : state.x + state.size,
        ay: cornerV[1] > 0 ? state.y : state.y + state.size,
      };
    }
    // Capture TENTÉE EN DERNIER, NON FATALE : certains navigateurs la refusent ici — un échec ne doit
    // JAMAIS couper le geste (premier correctif : capture-fatale = cadre immobile, retour demandeur).
    // Sans capture les mouvements ne bubulent que sous le curseur ; le filet window ci-dessous garantit
    // malgré tout le relâchement, quel que soit l'endroit où le pointerUp atterrit.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch { /* navigation sans capture : déplacement direct + filet window suffisent. */ }
  }

  // Filet anti-calque (retour demandeur 2026-12-11 — « la souris reste accrochée au calque ») :
  // endCropGesture ne vivait QUE sur le cadre et les équerres ; tout relâchement livré ailleurs (ou
  // capture perdue en cours de geste) laissait cropGestureRef armé pour toujours. Ce filet window coupe
  // le geste sur TOUT pointerup/cancel pendant cropOpen — cliquer n'importe où détache désormais.
  useEffect(() => {
    if (!cropOpen) return;
    const release = () => { cropGestureRef.current = null; };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [cropOpen]);

  function onCropGestureMove(event: { pointerId: number; clientX: number; clientY: number }) {
    const gesture = cropGestureRef.current;
    const state = cropStateRef.current;
    const container = containerRef.current;
    if (!gesture || !state || !container || gesture.pointerId !== event.pointerId) return;
    const rect = container.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (gesture.kind === 'drag') {
      state.x = Math.max(0, Math.min(rect.width - state.size, px - gesture.offX));
      state.y = Math.max(0, Math.min(rect.height - state.size, py - gesture.offY));
    } else {
      // Côté = plus grande des deux distances à l'ancre (carré au ratio constant), borné par le canvas.
      let size = Math.max(CROP_MIN_SIZE, Math.max(Math.abs(px - gesture.ax), Math.abs(py - gesture.ay)));
      size = gesture.cornerV[0] > 0 ? Math.min(size, rect.width - gesture.ax) : Math.min(size, gesture.ax);
      size = gesture.cornerV[1] > 0 ? Math.min(size, rect.height - gesture.ay) : Math.min(size, gesture.ay);
      state.size = Math.max(CROP_MIN_SIZE, size);
      state.x = gesture.cornerV[0] > 0 ? gesture.ax : gesture.ax - state.size;
      state.y = gesture.cornerV[1] > 0 ? gesture.ay : gesture.ay - state.size;
    }
    paintCrop();
  }

  function endCropGesture() {
    cropGestureRef.current = null;
  }

  /** REQ-03 — applique la zone monde courante ; depuis l'accueil, retour à #/ après validation. */
  async function applyCropZone() {
    const state = cropStateRef.current;
    if (!state || cropSaving) return;
    setCropSaving(true);
    try {
      // Écran (repère conteneur) → monde via la transformation .world courante (origine 0 0, scale vp).
      const origin = toWorld(vpRef.current, state.x, state.y);
      const side = Math.max(16, Math.round(state.size / vpRef.current.scale));
      const zone = { kind: 'zone' as const, x: Math.round(origin.x), y: Math.round(origin.y), w: side, h: side };
      await api.setThumbnailZone(boardId, zone);
      setBoard((current) => (current ? { ...current, thumbnail: zone } : current));
      setCropOpen(false);
      const fromHome = cropFromHomeRef.current;
      // Toast « depuis le board » uniquement (matrice I/O REQ-03..05) — depuis la carte, la
      // navigation immédiate démonterait CanvasBoard avant que la microcopy soit visible (revue A11).
      if (!fromHome) showNotice('Vignette mise à jour.');
      if (fromHome) {
        cropFromHomeRef.current = false;
        window.location.hash = ''; // retour accueil après validation depuis la carte (#flux-choix-zone).
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Zone non enregistrée.'); // refus réseau nommé ; cadre intact.
    } finally {
      setCropSaving(false);
    }
  }

  function cancelCrop() {
    setCropOpen(false);
    cropFromHomeRef.current = false;
  }

  /** Échap annule, Entrée valide (#flux-choix-zone) — via ref pour ne pas se réabonner à chaque rendu. */
  const cropActionsRef = useRef({ apply: () => {}, cancel: () => {} });
  cropActionsRef.current = { apply: () => void applyCropZone(), cancel: cancelCrop };
  useEffect(() => {
    if (!cropOpen) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cropActionsRef.current.cancel();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        cropActionsRef.current.apply();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cropOpen]);

  // ---------- E03/S1 : temps réel — room board WebSocket, réservations, prévisualisations ----------
  // Doctrine AD-3 : la socket ne fait qu'alimenter des calculs purs (presence.ts) et l'état React ;
  // une prévisualisation receveur vit HORS `elements` persisté (REQ-08a) — seule la vérité serveur
  // (`resource.changed`) applique un DTO dans l'état persisté (REQ-09b).

  const wsRef = useRef<WebSocket | null>(null);
  /** La première ouverture ne resynchronise pas ; les ouvertures suivantes (reconnexion) rattrapent. */
  const wsEverOpenedRef = useRef(false);
  /** Lot de réservation en vol — un geste à la fois : agrégation des réponses via presence.ts. */
  const reservePendingRef = useRef<{
    requested: Set<string>;
    tally: ReturnType<typeof emptyTally>;
    resolve(decision: GestureDecision): void;
  } | null>(null);
  /** Émetteur : positions du dernier envoi effectif — base du delta des frames (REQ-07a). */
  const wsLastSentRef = useRef<Map<string, Move>>(new Map());
  /** Une frame a déjà été émise sur le geste courant — drag.start une fois, drag.move ensuite. */
  const wsStartedRef = useRef(false);
  /** Geste en attente de réponse de réservation : pointerId + ancre monde du plan (REQ-03). */
  const pendingGestureRef = useRef<{ pointerId: number; world: { x: number; y: number } } | null>(null);
  /** Préviews receveur, une entrée par porteur (pseudos uniques — ACC-1) : état pur + timer 3 s. */
  const previewsRef = useRef(new Map<string, { state: DragPreview; timer: number }>());
  /** Calque éphémère peint chez les receveurs — JAMAIS recopié dans `elements`. */
  const [previewMoves, setPreviewMoves] = useState<Move[]>([]);

  // ---------- E03/S2 : curseurs distants et emplacement réservé nommé (REQ-10..REQ-12) ----------
  // AD-6 : présence éphémère — état React + registre horodaté pur (presence.ts), JAMAIS dans `elements`.

  /** Registre horodaté des curseurs receveurs — CIBLES (position reçue + vue), une entrée par userId. */
  const cursorsRef = useRef(new Map<number, RemoteCursor>());
  /** Méta des membres distants rendus en nœuds : la MEMBRANSE change rarement ; les POSITIONS vivent dans
   *  cursorsRef et sont peintes par mutation directe en rAF (revue fluide) — jamais de re-render React par frame. */
  const [remoteCursors, setRemoteCursors] = useState<CursorPeerMeta[]>([]);
  /** Clé de comparaison des nœuds montés : deux arrivées d'agrégat même membranie → zéro setState. */
  const cursorPeerKeyRef = useRef('');
  /** Nœuds DOM des curseurs + positions animées peintes — peints en mutation directe par la boucle rAF. */
  const cursorNodesRef = useRef(new Map<number, HTMLDivElement>());
  const animPosRef = useRef(new Map<number, CursorPoint>());
  const paintedTransformRef = useRef(new Map<number, string>());
  const cursorRafRef = useRef<number | null>(null);
  const cursorAnimTsRef = useRef(0);
  /** Registre RECEVEUR elementId → pseudo du détenteur (REQ-12a/b) : anneau + nom peints tant que
   *  l'autre membre édite ; nettoyages idempotents sur edit.released / ressource.deleted / coupure. */
  const [reservedBy, setReservedBy] = useState<ReservedRegistry>({});
  /** Story « voir qui est connecté » — snapshot COMPLET `presence.roster` du serveur (membres uniques,
   *  soi inclus, INV-4) : chaque arrivée/départ remplace l'état tel quel — zéro merge côté client ; la
   *  reconnexion renvoie un snapshot frais au join, resynchronisation gratuite sans code dédié. */
  const [rosterMembers, setRosterMembers] = useState<RosterMemberRow[]>([]);

  // Les pastilles vivent DANS le bloc de l'icône de mise à jour (demande 2026-12-12) : sur <html> on pose
  // --presence-dock-width (largeur EXTERNE de la capsule, que PresenceStack applique aussi en inline —
  // même source, bord à bord garanti jusqu'au FAB rendu ailleurs dans l'arbre par UpdatePanel) et le
  // drapeau data-presence-dock qui soude les deux éléments en UN SEUL rectangle (coins intérieurs
  // carrés). Retirés au démontage : hors board, le bouton seul revient à ses coins arrondis.
  // ⚠ Le drapeau ne se pose QUE si le FAB admin existe réellement (UpdatePanel est rendu isAdmin-seul)
  // — sinon une capsule de présence rendue pour un COMPTE NON-ADMIN héritait des coins gauches coupés
  // prévus pour la soudure au bloc [⬇ | pastilles] : rectangle sans coin arrondi à gauche (bug demandeur
  // 2026-12-12). Hors admin, la capsule seule au coin garde ses quatre coins radius-lg.
  useEffect(() => {
    const root = document.documentElement;
    if (rosterMembers.length > 0 && isAdmin) {
      root.style.setProperty('--presence-dock-width', presenceDockWidth(rosterMembers.length));
      root.dataset.presenceDock = 'true';
    } else {
      root.style.removeProperty('--presence-dock-width');
      delete root.dataset.presenceDock;
    }
    return () => { root.style.removeProperty('--presence-dock-width'); delete root.dataset.presenceDock; };
  }, [rosterMembers, isAdmin]);
  /** Dernier point monde émis — base de la garde delta REQ-10a (rien sans mouvement). */
  const lastCursorSentRef = useRef<CursorPoint | null>(null);
  /** Coalescing rAF : dernier échantillon écran + frame déjà planifiée — « ≤ 1 par frame animée ». */
  const cursorSampleRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const cursorRafScheduledRef = useRef(false);

  function sendWs(type: string, payload: Record<string, unknown>): void {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...payload }));
  }

  /** Libération explicite en fin de geste ; sans effet si la socket est tombée — le serveur libère
   *  déjà à la fermeture (INV-1c), ceci n'est qu'un nettoyage propre. */
  function releaseElements(ids: readonly string[]): void {
    if (ids.length > 0) sendWs('edit.release', { elementIds: Array.from(new Set(ids)) });
  }

  /** Demande de réservation par lot (REQ-03 / INV-1a) — résout dès que toutes les réponses sont
   *  reçues ; toast nommé émis par l'appelant via `decision.deniedNote` (jamais d'échec muet). */
  function reserveElements(ids: readonly string[]): Promise<GestureDecision> {
    return new Promise((resolve) => {
      const socket = wsRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve({ kind: 'cancel', deniedNote: 'Connexion temps réel indisponible.' });
        return;
      }
      if (ids.length === 0) { resolve({ kind: 'proceed', grantedIds: [], deniedNote: null }); return; }
      if (reservePendingRef.current) {
        // Deux gestes concurrentes sur la même room : le second attend la fin du premier.
        resolve({ kind: 'cancel', deniedNote: 'Une réservation est déjà en cours.' });
        return;
      }
      const requested = new Set(ids);
      reservePendingRef.current = { requested, tally: emptyTally(), resolve };
      socket.send(JSON.stringify({ type: 'edit.reserve', elementIds: Array.from(requested) }));
    });
  }

  /** Mutation réservée des chemins mono (barre d'actions) : le lot d'un élément est accordé avant la
   *  première mutation, geste réduit/annulé sur refus nommé (REQ-05). */
  async function mutateReserved(id: string, apply: () => Promise<unknown>): Promise<void> {
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') return;
    try { await apply(); } finally { releaseElements(decision.grantedIds); }
  }

  /** Synchronise les nœuds montés sur la membranie du registre : setState UNIQUEMENT quand un curseur
   *  naît ou meurt — le balayage 10 Hz des agrégats ne re-rend plus la vue, il met à jour des cibles. */
  function syncCursorPeers(): void {
    const peers: CursorPeerMeta[] = Array.from(cursorsRef.current.values(), (cursor) => ({
      userId: cursor.row.userId,
      pseudo: cursor.row.pseudo,
      colorIndex: cursor.row.colorIndex,
    }));
    const key = peers.map((peer) => `${peer.userId}:${peer.pseudo}`).join('|');
    if (key === cursorPeerKeyRef.current) return;
    cursorPeerKeyRef.current = key;
    setRemoteCursors(peers);
  }

  /** Peinture directe d'un nœud à sa position animée — écriture DOM brute, doctrine applyViewport. */
  function paintCursorNode(userId: number): void {
    const node = cursorNodesRef.current.get(userId);
    const pos = animPosRef.current.get(userId);
    if (!node || !pos) return;
    const transform = `translate(${pos.x}px, ${pos.y}px)`;
    if (paintedTransformRef.current.get(userId) === transform) return; // déjà peint ici : aucune invalidation.
    paintedTransformRef.current.set(userId, transform);
    node.style.transform = transform;
  }

  /** Boucle de lissage rAF : chaque frame fait converger les positions peintes vers les cibles reçues
   *  (stepToward pur) — le curseur GLISSE entre deux agrégats ~100 ms au lieu de sauter. Elle s'arrête
   *  seule quand le registre se vide (expiration/purge/coupure) et repart à la prochaine arrivée. */
  function ensureCursorAnimLoop(): void {
    if (cursorRafRef.current !== null || cursorsRef.current.size === 0) return;
    cursorAnimTsRef.current = performance.now(); // premier pas : dt court, jamais un retard accumulé rejoué.
    const step = (ts: number): void => {
      const dt = Math.min(Math.max(ts - cursorAnimTsRef.current, 0), 250);
      cursorAnimTsRef.current = ts;
      for (const [userId, target] of cursorsRef.current) {
        if (!cursorNodesRef.current.has(userId)) continue; // pas encore monté : peint à l'attach du ref.
        const previous = animPosRef.current.get(userId);
        const nextPoint: CursorPoint = previous
          ? stepToward(previous, { x: target.row.x, y: target.row.y }, dt)
          : { x: target.row.x, y: target.row.y };
        animPosRef.current.set(userId, nextPoint);
        paintCursorNode(userId);
      }
      if (cursorsRef.current.size === 0) {
        cursorRafRef.current = null; // registre vidé : la boucle s'arrête seule et repart à la prochaine arrivée.
        return;
      }
      cursorRafRef.current = requestAnimationFrame(step);
    };
    cursorRafRef.current = requestAnimationFrame(step);
  }

  function stopCursorAnimLoop(): void {
    if (cursorRafRef.current !== null) window.cancelAnimationFrame(cursorRafRef.current);
    cursorRafRef.current = null;
  }

  /** Reset complet de la présence receveuse — coupure réseau et démontage/changement de board : rien ne
   *  survit entre deux rooms (aucun ghost, aucune boucle orpheline). */
  function resetRemoteCursors(): void {
    cursorsRef.current = new Map();
    stopCursorAnimLoop();
    animPosRef.current.clear();
    paintedTransformRef.current.clear();
    cursorNodesRef.current.clear();
    cursorPeerKeyRef.current = '';
    setRemoteCursors([]);
  }

  /** Ref de nœud : attache/détache le curseur à la boucle et le peint immédiatement — un nouveau curseur
   *  naît POSÉ sur sa cible (pas de glissade depuis l'origine) ; les suivants sont des membres montés. */
  function registerCursorNode(userId: number, node: HTMLDivElement | null): void {
    if (!node) {
      cursorNodesRef.current.delete(userId);
      animPosRef.current.delete(userId);
      paintedTransformRef.current.delete(userId);
      return;
    }
    cursorNodesRef.current.set(userId, node);
    const target = cursorsRef.current.get(userId)?.row;
    if (!animPosRef.current.has(userId) && target) {
      animPosRef.current.set(userId, { x: target.x, y: target.y });
    }
    paintCursorNode(userId);
  }

  function syncPreviewOverlay(): void {
    const moves: Move[] = [];
    for (const entry of previewsRef.current.values()) moves.push(...Array.from(entry.state.positions.values()));
    setPreviewMoves(moves);
  }

  /** Frame de drag reçue d'un porteur : fusion via presence.ts + timer d'expiration 3 s reseté. */
  function updateHolderPreview(pseudo: string, moves: unknown): void {
    if (typeof pseudo !== 'string' || !pseudo) return;
    const existing = previewsRef.current.get(pseudo);
    if (existing) window.clearTimeout(existing.timer);
    const state = mergeDragFrame(existing?.state ?? null, Array.isArray(moves) ? (moves as Move[]) : [], Date.now());
    previewsRef.current.set(pseudo, {
      state,
      timer: window.setTimeout(() => {
        // REQ-08b : expirée dès 3 s sans frame ni fin — le prédicat pur reste la source de vérité.
        const entry = previewsRef.current.get(pseudo);
        if (entry && isPreviewExpired(entry.state, Date.now())) {
          previewsRef.current.delete(pseudo);
          window.clearTimeout(entry.timer);
          syncPreviewOverlay();
        }
      }, DRAG_PREVIEW_TIMEOUT_MS),
    });
    syncPreviewOverlay();
  }

  function clearHolderPreview(pseudo: string): void {
    const entry = previewsRef.current.get(pseudo);
    if (!entry) return;
    window.clearTimeout(entry.timer);
    previewsRef.current.delete(pseudo);
    syncPreviewOverlay();
  }

  /** Un `resource.changed` remplace l'aperçu de ces ids par la vérité serveur (REQ-09b). */
  function clearPreviewsForIds(ids: ReadonlySet<string>): void {
    for (const [pseudo, entry] of Array.from(previewsRef.current.entries())) {
      const next: DragPreview = removePreviewIds(entry.state, ids);
      if (next.positions.size === 0) { window.clearTimeout(entry.timer); previewsRef.current.delete(pseudo); }
      else previewsRef.current.set(pseudo, { state: next, timer: entry.timer });
    }
    syncPreviewOverlay();
  }

  /** Emission du pointeur monde (REQ-10a) : coalescée en rAF sur les pointermove du conteneur, gated
   *  par la garde delta pure nextCursorEmission(). La socket fermée avale silencieusement l'échantillon —
   *  la reconnexion est gérée par S1, le delta repart propre (lastCursorSent remis à null). */
  function emitCursorPoint(event: { clientX: number; clientY: number }): void {
    cursorSampleRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (cursorRafScheduledRef.current) return; // plusieurs moves par frame : un seul envoi au repaint.
    cursorRafScheduledRef.current = true;
    window.requestAnimationFrame(() => {
      cursorRafScheduledRef.current = false;
      const sample = cursorSampleRef.current;
      const socket = wsRef.current;
      if (!sample || !containerRef.current) return;
      if (!socket || socket.readyState !== WebSocket.OPEN) return; // jamais émis sans connexion ouverte.
      const world = pointerWorld(sample);
      const emission = nextCursorEmission(lastCursorSentRef.current, world);
      if (!emission) return; // position inchangée depuis l'envoi précédent : rien à dire (REQ-10a).
      sendWs('presence.cursor', { x: emission.x, y: emission.y });
      lastCursorSentRef.current = emission;
    });
  }

  /** Expiration client pure des curseurs distants (REQ-11) : balayage périodique du registre horodaté —
   *  seuil 5 s dans purgeExpiredCursors(), tick ici n'est qu'un réveil ; la comparaison de taille évite un
   *  re-render inutile à chaque tick. */
  const CURSOR_PURGE_TICK_MS = 1000;
  useEffect(() => {
    if (!board) return;
    const timer = window.setInterval(() => {
      const purged = purgeExpiredCursors(cursorsRef.current, Date.now());
      if (purged.size === cursorsRef.current.size) return; // rien expiré : pas de re-render utile.
      cursorsRef.current = purged;
      syncCursorPeers(); // démonte les nœuds des curseurs expirés — la boucle rAF s'arrête quand le registre se vide.
    }, CURSOR_PURGE_TICK_MS);
    return () => window.clearInterval(timer);
  }, [board]);

  // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);

  // ---------- Story-theme-sombre : Préférences → thème Clair / Sombre (REQ-01) ----------

  /** Panneau latéral « Préférences » du menu ⋮ (parité Miro, demande demandeur 2026-12-12) — icône +
   *  chevron sur la ligne ; le panneau s'ouvre à droite ALIGNÉ SUR LA HAUTEUR DE SA LIGUE.
   *  Réglages du jour : Clair / Sombre (story-theme-sombre REQ-01) ; structure ouverte aux futurs
   *  paramètres (dont ceux des mises à jour admin). Pas de modal. */
  const [prefsOpen, setPrefsOpen] = useState(false);
  /** Ligne « Préférences » mesurée au clic pour aligner le panneau latéral sur sa hauteur. */
  const prefsRowRef = useRef<HTMLButtonElement | null>(null);
  const [prefsTop, setPrefsTop] = useState(0);
  /** Thème affiché comme actif ; l'attribut <html> posé au chargement par initTheme/le script du head
   *  est lu ici pour ne pas dupliquer la source de vérité. */
  const [theme, setTheme] = useState<Theme>(() => storedTheme());

  /** Choix utilisateur : application immédiate sur <html> + mémorisation (REQ-03/REQ-05). */
  function chooseTheme(next: Theme) {
    if (next === theme) return;
    setTheme(next);
    applyTheme(next);
    saveTheme(next);
  }
  const boardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const titleButtonRef = useRef<HTMLButtonElement | null>(null);
  /** Input du renommage inline — sélectionné UNE seule fois à l'ouverture de l'édition (effet
   *  ci-dessous) ; un ref inline `select()` re-sélectionnait TOUT après chaque frappe et chaque
   *  lettre remplaçait la précédente (« un seul digit s'affiche », constat demandeur 2026-12-12). */
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  /** Verrou anti double-Entrée : un seul PATCH de renommage en vol à la fois (revue quick S3). */
  const renameInFlightRef = useRef(false);
  /** Drapeau d'annulation Échap du titre — posé juste avant la fermeture SANS sauvegarde, consommé
   *  par le onBlur : sans lui, la désolidarisation de l'input à la fermeture (ou son blur résiduel,
   *  Safari compris) déclencherait un commit et violerait « annulation sans appel serveur » (REQ-07). */
  const titleCancelingRef = useRef(false);

  function startTitleEdit() {
    if (!board) return;
    titleCancelingRef.current = false; // nouvelle session d'édition — plus de drapeau résiduel.
    setTitleDraft(board.name);
    setTitleEditing(true);
  }

  /** Clic-hors pendant l'édition du nom : validation immédiate comme Miro (demande demandeur
   *  2026-12-12) — le renommage se persiste au blur, pas seulement à Entrée. Échap passe devant via
   *  titleCancelingRef ; un no-op ou une invalide retombent dans commitTitleEdit (toast nommé). */
  function handleTitleBlur() {
    if (titleCancelingRef.current) { titleCancelingRef.current = false; return; }
    void commitTitleEdit();
  }

  /** Ouverture de l'édition : tout le nom sélectionné d'emblée, MANIÈRE Miro — une seule fois par
   *  ouverture (première frappe = remplacement de la sélection), jamais rejoué par les re-rendus
   *  successifs de l'input contrôlé. */
  useEffect(() => {
    if (titleEditing) titleInputRef.current?.select();
  }, [titleEditing]);

  /** Fermeture de l'édition avec focus rendu au bouton titre — sinon il tombe sur body et un Espace
   *  suivant armerait le pan canvas (revue quick S3). */
  function closeTitleEdit() {
    setTitleEditing(false);
    requestAnimationFrame(() => titleButtonRef.current?.focus());
  }

  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
  async function commitTitleEdit() {
    if (!board || renameInFlightRef.current) return; // pas de PATCH concurrent pendant un vol en cours.
    const next = titleDraft.trim();
    if (!next) {
      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
      // (comme la création E01 — « Le nom du board est requis »).
      showToast('Le nom du board est requis.');
      return;
    }
    if (next === board.name) {
      closeTitleEdit(); // rien à persister : pas de PATCH inutile (ni d'échec réseau sur un no-op).
      return;
    }
    renameInFlightRef.current = true;
    try {
      const renamed = await api.renameBoard(board.id, next);
      setBoard(renamed);
      closeTitleEdit();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
    } finally {
      renameInFlightRef.current = false;
    }
  }

  function closeBoardMenu(restoreFocus = false) {
    setBoardMenuOpen(false);
    // La section Préférences se replie avec son menu — sinon prefsOpen reste vrai en mémoire et
    // tout futur ouvrant du menu hériterait d'un état fuyant (revue bmad-review story-theme-sombre).
    setPrefsOpen(false);
    if (restoreFocus) boardMenuTriggerRef.current?.focus();
  }

  /** Confinement clavier du chrome tant qu'une couche est ouverte — écouteur EN CAPTURE sur window,
   *  pas sur le <header> : la version React ne couvrait pas Échap dès que le focus sortait de la pilule
   *  (revue quick S3, pattern NavDrawer). Une seule couche se ferme par appui Échap (menu d'abord),
   *  avec restitution du focus au déclencheur ⋮ (REQ-08) ; tant que le menu est ouvert, toute autre
   *  touche est contenue — Suppr / Ctrl+A ne traversent pas vers le canvas derrière lui. */
  useEffect(() => {
    if (!titleEditing && !boardMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // avant la cascade « clear-selection » du listener window.
        event.preventDefault();
        if (boardMenuOpen) closeBoardMenu(true);
        else {
          titleCancelingRef.current = true; // le blur de démontage ne commite pas l'édition annulée.
          closeTitleEdit(); // annulation sans appel serveur — nom affiché inchangé.
        }
        return;
      }
      if (boardMenuOpen) event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [titleEditing, boardMenuOpen]);

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      const list = await api.listElements(boardId);
      setElements(list);
      // Réconciliation sélection ↔ ids réellement présents : un élément supprimé par un tiers ne
      // doit plus gonfler le compteur multi ni laisser la barre mono muette après resync (revue ADV-5/EDGE-3).
      const alive = new Set(list.map((element) => element.id));
      setSelectedIds((prev) => {
        let stale = false;
        for (const id of prev) if (!alive.has(id)) { stale = true; break; }
        return stale ? new Set(Array.from(prev).filter((id) => alive.has(id))) : prev;
      });
    } catch {
      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
    }
  }, [boardId]);

  /** E03/S3 : rechargement des fils — ouverture du board ET reconnexion (rattrapage des broadcasts
   *  manqués, même sort que refreshElements). Un échec ne bloque jamais le board. */
  const refreshComments = useCallback(async () => {
    try {
      setThreads(await api.listComments(boardId));
    } catch {
      // Board mort ou session expirée : les épingles restent vides, le canvas vit sans elles.
    }
  }, [boardId]);

  useEffect(() => {
    void refreshComments();
  }, [refreshComments]);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then(async (res) => {
        setBoard(res.board);
        // REQ-13 : la puce barre et ses actions ne vivent que pour un board personnalisable ici.
        setCanCustomizeThumb(Boolean(res.canCustomizeThumbnail));
        // E04/S2 : l'entrée Historique du menu ⋮ ne vit que pour le PROPRIÉTAIRE du board — omette
        // aussi bien pour un board ouvert par URL hors de ses récents (confort UI ; la garde dure est serveur).
        setCanViewHistory(Boolean(res.canViewHistory));
        // E01 story 2 : le renommage au clic sur le nom est réservé au CRÉATEUR (décision option b) —
        // un éditeur obtient un titre non interactif plutôt qu'un éditeur qui échouerait au PATCH.
        setIsBoardCreator(res.role === 'createur');
        try {
          setElements(await api.listElements(boardId));
        } catch {
          // S9/Q1 (décision demandeur 2026-12-10) : un échec APRÈS chargement du board ne remplace
          // plus toute la vue — toast nommé + canvas en grille vide navigable, chrome intact
          // (REQ-22 « le chrome reste immédiatement interactif »). La carte d'erreur ne reste que
          // pour l'échec de getBoard lui-même.
          showToast('Éléments du board indisponibles.');
        }
      })
      .catch((err) => {
        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
        if (err instanceof ApiError && err.status === 404) {
          setMissing(true);
        } else {
          // Erreur non-404 (session expirée, réseau, serveur) : jamais de vue bloquée.
          setLoadError(err instanceof Error ? err.message : 'Erreur inattendue.');
        }
      });
  }, [boardId]);

  /** E03/S1 (REQ-01) — connexion unique à la room temps réel du board, même port HTTP,
   *  cookie de session existant. Fermeture nommée 4401 : pas de boucle de reconnexion (REQ-02).
   *  Reconnexion silencieuse par ailleurs ; à la reopen le rattrapage passe par refreshElements() —
   *  les broadcasts manqués sont rattrapés par la vérité serveur. */
  useEffect(() => {
    if (!board) return; // room ouverte une fois la session du board chargée.
    let destroyed = false;
    let reconnectTimer: number | undefined;

    function connect(): void {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${protocol}://${window.location.host}/boards/${encodeURIComponent(boardId)}/ws`);
      wsRef.current = socket;

      socket.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try { msg = JSON.parse(String(event.data)); } catch { return; }
        if (typeof msg !== 'object' || msg === null) return;
        switch (msg.type) {
          case 'edit.granted':
          case 'edit.denied': {
            // Réponses de réservation agrégées jusqu'à complétude du lot en vol (presence.ts).
            const pending = reservePendingRef.current;
            if (!pending) break; // réponse orpheline (geste abandonné) : ignorée.
            pending.tally = tallyReserve(pending.tally, msg);
            if (isTallyComplete(pending.tally, pending.requested.size)) {
              reservePendingRef.current = null;
              pending.resolve(decideGesture(pending.tally));
            }
            break;
          }
          case 'drag.frame':
            // Prévisualisation receveur — calque éphémère hors `elements` persisté (REQ-08a).
            updateHolderPreview(String(msg.pseudo ?? ''), msg.moves);
            break;
          case 'presence.cursors': {
            // E03/S2 (REQ-10b/REQ-10c) : l'agrégat REMPLACE les cibles receveuses ; la ligne de soi est
            // déjà exclue côté serveur. Le setState ne part que si la MEMBRANSE change — le glissement
            // entre deux agrégats ~100 ms est peint par la boucle rAF (mutation directe, revue fluide).
            cursorsRef.current = replaceCursors(cursorsRef.current, msg.users, Date.now());
            syncCursorPeers();
            ensureCursorAnimLoop();
            break;
          }
          case 'presence.roster': {
            // Story « voir qui est connecté » : snapshot COMPLET — l'état est REMPLACÉ tel quel (pas de
            // merge). Payload inattendu ignoré sans tuer la connexion ; ligne malformée sautée, le reste peint
            // (même doctrine que replaceCursors côté serveur). La couleur arrive calculée (colorIndexFor).
            if (!Array.isArray(msg.users)) break;
            const rows: RosterMemberRow[] = [];
            for (const entry of msg.users) {
              if (typeof entry !== 'object' || entry === null) continue;
              const row = entry as Record<string, unknown>;
              if (typeof row.userId !== 'number' || !Number.isFinite(row.userId)) continue; // ligne malformée ignorée.
              rows.push({ userId: row.userId, pseudo: String(row.pseudo ?? ''), colorIndex: typeof row.colorIndex === 'number' ? row.colorIndex : -1 });
            }
            setRosterMembers(rows);
            break;
          }
          case 'edit.reserved':
          case 'edit.released': {
            // E03/S2 (REQ-12a/REQ-12b) : anneau nommé d'un AUTRE membre — apparition au grant, levée à la
            // libération OU à la coupure INV-1c. Réducteurs purs testés hors DOM dans presence.ts (revue n°8)
            // : doublons et ids déjà partis = no-op idempotents.
            setReservedBy((prev) => applyPresenceReservation(prev, msg));
            break;
          }
          case 'drag.end.remote':
            clearHolderPreview(String(msg.pseudo ?? ''));
            break;
          case 'resource.changed': {
            // REQ-09b : le DTO serveur est appliqué tel quel comme état final — l'aperçu drag de
            // ces ids cède la place à la vérité (AD-3), expéditeur déjà exclu côté serveur.
            const action = msg.action;
            if (action === 'deleted') {
              const id = String(msg.id ?? '');
              // epic-cadre story 5 — miroir LOCAL de la passe serveur élargie : les éléments qui pointaient
              // le cadre supprimé (membres ET frames enfants) voient leur payload.frameId retiré ici même.
              // Sans ce nettoyage, un frame enfant libéré resterait rendu `.is-nested` (titre caché au repos,
              // tri par profondeur trompeur) jusqu'au rechargement/reconnexion. Idempotent : un payload sans
              // ce pointeur sort inchangé — même doctrine que les réducteurs purs existants de ce handler.
              setElements((list) => list.filter((el) => el.id !== id).map((el) => {
                if (typeof el.payload.frameId !== 'string' || el.payload.frameId !== id) return el;
                const { frameId: _gone, ...restPayload } = el.payload;
                return { ...el, payload: restPayload };
              }));
              setSelectedIds((prev) => { if (!prev.has(id)) return prev; const next = new Set(prev); next.delete(id); return next; });
              setEditingId((current) => (current === id ? null : current));
              clearPreviewsForIds(new Set([id]));
              // E03/S2 : l'anneau d'un élément supprimé n'a plus d'emplacement — registre nettoyé (pur).
              setReservedBy((prev) => purgeReservedIds(prev, new Set([id])));
            } else {
              const el = msg.element as BoardElement | undefined;
              if (!el || typeof el.id !== 'string') break;
              setElements((list) => list.some((candidate) => candidate.id === el.id)
                ? list.map((candidate) => (candidate.id === el.id ? el : candidate))
                : [...list, el]);
              clearPreviewsForIds(new Set([el.id]));
            }
            break;
          }
          case 'comment.created':
            // E03/S3 (REQ-18a) : le fil COMPLET (racine + réponses) remplace ou rejoint la liste —
            // réducteur pur testé hors DOM dans comments.ts ; expéditeur déjà exclu côté serveur.
            setThreads((prev) => upsertThread(prev, msg.thread));
            break;
          case 'system.restart_warning': {
            // E02 story « Planifier le redémarrage averti » (E02-REQ-08) — motif ADDITIF diffusé à
            // toutes les rooms sans exclusion d'expéditeur (announce du hub, AD-6). Le message est un
            // texte nommé SERVEUR affiché tel quel ; payload inattendu (message absent ou secondes non
            // numériques) ignoré SANS casser la socket — doctrine des motifs inconnus préservée.
            const restartMessage = typeof msg.message === 'string' && msg.message !== '' ? msg.message : null;
            if (!restartMessage) break;
            const rawSeconds = msg.restartsInSeconds;
            setRestartWarning({
              message: restartMessage,
              secondsLeft:
                typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds > 0
                  ? Math.ceil(rawSeconds)
                  : null, // pas de compte à rebours affiché plutôt qu'un chiffre trompeur.
            });
            break;
          }
          case 'comment.deleted': {
            // REQ-18b : racine ou réponse retirée par id — le réducteur pur tranche les deux cas ;
            // si le fil ouvert vient de partir, le popover dérive simplement en null au rendu.
            const removedId = String(msg.id ?? '');
            setThreads((prev) => removeComment(prev, removedId));
            setOpenThreadId((current) => (current === removedId ? null : current));
            break;
          }
          default:
            // Motif inconnu ignoré des deux côtés ; edit.released n'a pas de rendu visible en S1
            // (l'anneau nommé arrive en S2) — aucune action.
            break;
        }
      };

      socket.onopen = () => {
        if (wsEverOpenedRef.current) { void refreshElements(); void refreshComments(); } // reconnexion : rattrapage des broadcasts manqués — éléments ET fils.
        // E02 story « Planifier le redémarrage averti » : une socket qui ouvre de nouveau marque le
        // retour en service du serveur — l'avertissement de redémarrage (et son décompte local) n'a plus
        // lieu d'être ; sans ce reset la pilule « Redémarrage… » survivrait indéfiniment à chaque onglet.
        setRestartWarning(null);
        wsEverOpenedRef.current = true;
      };

      socket.onclose = (event) => {
        if (destroyed || wsRef.current !== socket) return;
        wsRef.current = null;
        // E03/S2 : présence perdue avec la connexion — curseurs et anneaux distants retirés du rendu
        // (reset propre à la reconnexion ; le delta repart de zéro), jamais de ghost figé.
        resetRemoteCursors();
        lastCursorSentRef.current = null;
        setReservedBy({});
        // Story « roster » : même doctrine — la pile d'avatars ne survit pas à la coupure ; le re-join
        // recevra un snapshot serveur complet (resynchronisation sans code dédié).
        setRosterMembers([]);
        // Réservation en vol perdue avec l'ancienne connexion : on résout en cancel nommé plutôt que
        // de laisser le geste suspendu à jamais et toutes les mutations futures bloquées par
        // « Une réservation est déjà en cours. » (reliquat client — le registre serveur, lui, libère
        // bien côté INV-1c).
        const pending = reservePendingRef.current;
        if (pending) {
          reservePendingRef.current = null;
          pending.resolve({ kind: 'cancel', deniedNote: 'Connexion temps réel indisponible.' });
        }
        // Preview orphelines nettoyées à la coupure — jamais de bloc fantôme figé.
        for (const entry of previewsRef.current.values()) window.clearTimeout(entry.timer);
        previewsRef.current.clear();
        setPreviewMoves([]);
        if (event.code === 4401) return; // REQ-02 « Non authentifié. » : session morte, pas de boucle.
        reconnectTimer = window.setTimeout(() => { if (!destroyed) connect(); }, 2000);
      };
    }

    connect();
    return () => {
      destroyed = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      for (const entry of previewsRef.current.values()) window.clearTimeout(entry.timer);
      previewsRef.current.clear();
      // E03/S2 : démontage/changement de board — même reset présence, rien ne survit entre deux rooms.
      resetRemoteCursors();
      lastCursorSentRef.current = null;
      setReservedBy({});
      setRosterMembers([]);
    };
  }, [board, boardId, refreshElements, refreshComments]);

  const applyViewport = useCallback(() => {
    const vp = vpRef.current;
    // Transformation GPU uniquement : pas de re-layout.
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
      // E03/S2 : variable d'échelle inverse posée en mutation directe (doctrine peinture GPU — pas de
      // re-render par frame) ; les curseurs distants et l'anneau nommé la consomment pour rester à une
      // taille d'écran constante malgré le zoom, comme le borderWidth du marquee.
      worldRef.current.style.setProperty('--cursor-inv-scale', String(1 / vp.scale));
    }
    const container = containerRef.current;
    if (container) {
      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
    }
    // S6 : la barre contextuelle suit le viewport en mutation directe du style (doctrine peinture GPU,
    // pas de state par frame) — repositionnée sur l'union écran des boîtes monde de la sélection.
    actionBarRef.current?.reposition();
    placeCommentPopovers();
    setZoomPercent(Math.round(vp.scale * 100));
  }, [placeCommentPopovers]);

  /** Coordonnées monde du pointeur (relatif au conteneur). */
  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = containerRef.current!.getBoundingClientRect();
    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
  }

  // ---------- epic-historique-restaurable story 1 : pile Undo/Redo personnelle (REQ-06..REQ-10) ----------
  // Pile STRICTEMENT PERSONNELLE en mémoire —vidée au rechargement/démontage du board (REQ-09, le composant
  // est remonté par key={boardId} à chaque ouverture). Les changements d'AUTRUI n'arrivent que par
  // `resource.changed` et ne passent JAMAIS par les points d'enregistrement ci-dessous → intouchables par
  // construction (REQ-06 « geste d'autrui ») ; le serveur exclut déjà l'émetteur des broadcasts.

  const historyRef = useRef(createHistory());
  /** État fidèle de la pile pour les boutons Undo/Redo + raccourcis clavier (REQ-10) — resynchronisé à
   *  chaque geste abouti et chaque réjection terminée. */
  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false });
  /** Garde in-flight du rejouer : pas deux undo/redo concurrents sur la même pile. */
  const historyBusyRef = useRef(false);

  function syncHistoryState(): void {
    const history = historyRef.current;
    setUndoState((prev) => (prev.canUndo === history.canUndo() && prev.canRedo === history.canRedo()
      ? prev
      : { canUndo: history.canUndo(), canRedo: history.canRedo() }));
  }

  /** UN geste abouti = UNE entrée — appelé UNIQUEMENT depuis les chemins de réponse REST confirmés
   *  par le serveur (jamais sur `resource.changed`, jamais pendant une opération inverse rejouée). */
  function recordGesture(entry: HistoryEntry): void {
    historyRef.current.push(entry); // un nouveau geste dégrisse au passage toute la pile redo (REQ-10).
    syncHistoryState();
  }

  /** Spec de recréation à l'identique depuis un élément — dimensions nulles mappées en omis (gabarits
   *  serveur réappliqués comme au posage d'origine), payload porté tel quel.
   *
   *  epic-gestion-comptes-admin story S2 (AD-9) — exception documentée : payload.author vaut le libellé
   *  système DELETED_ACCOUNT_LABEL sur un post-it conservé d'un compte supprimé ; il est RETIRÉ de la spec
   *  (Ctrl+Z après suppression, recréation depuis l'historique) car le serveur refuse ce pseudo à l'écriture.
   *  Le reste du payload est porté à l'identique. */
  function elementToCreateSpec(el: BoardElement): CreateElementSpec {
    const rawPayload = el.payload as Partial<ElementPayload> & Record<string, unknown> | undefined;
    let payload = el.payload;
    if (
      typeof rawPayload?.author === 'string' &&
      rawPayload.author.trim().toLowerCase() === DELETED_ACCOUNT_LABEL.toLowerCase()
    ) {
      const { author: _deletedAuthor, ...rest } = rawPayload as Record<string, unknown>;
      payload = rest as ElementPayload;
    }
    return { type: el.type, x: el.x, y: el.y, w: el.w ?? undefined, h: el.h ?? undefined, payload };
  }

  /**(x) pose(s) venant de réussir → UN geste de création : annuler = DELETE des ids posés ; rétablir =
   *  POST identique avec remapping d'id (les créations portent `replaces` pour le re-suppression). */
  function recordPlacement(created: ReadonlyArray<{ id: string; spec: CreateElementSpec }>): void {
    if (created.length === 0) return;
    recordGesture({
      undoOps: created.map(({ id }) => ({ kind: 'delete' as const, id })),
      redoOps: created.map(({ id, spec }) => ({ kind: 'create' as const, replaces: id, spec })),
    });
  }

  /** Suppression(s) confirmée(s) serveur → UN geste de recréation par snapshot PRIS AVANT le retrait. */
  function recordDeletion(snapshots: ReadonlyArray<BoardElement>): void {
    if (snapshots.length === 0) return;
    const deletedIds = new Set(snapshots.map((el) => el.id));
    recordGesture({
      undoOps: snapshots.map((el) => ({
        kind: 'create' as const,
        replaces: el.id,
        spec: elementToCreateSpec(el),
        // « Réappliqué exactement » (REQ-07) : le POST n'accepte aucun verrou — le verrou d'origine est
        // rejoué en PATCH {lockLevel} sur l'id neuf, dans la même séquence de rejeu.
        ...(el.lockLevel !== 'none' ? { lockLevel: el.lockLevel } : {}),
        // La passe DELETE serveur nettoie transactionnellement le payload.frameId des membres
        // survivants ; sans ce rattachement, annuler la suppression d'un cadre le recréerait VIDE.
        // Capture mono-niveau au moment du geste : membres pointant vers CE cadre, hors ids déjà
        // supprimés dans le même lot (leurs propres specs portent leur payload).
        ...(el.type === 'frame'
          ? {
              attachMembers: elements
                .filter((candidate) =>
                  candidate.id !== el.id && !deletedIds.has(candidate.id) && typeof candidate.payload.frameId === 'string' && candidate.payload.frameId === el.id)
                .map((candidate) => candidate.id),
            }
          : {}),
      })),
      redoOps: snapshots.map(({ id }) => ({ kind: 'delete' as const, id })),
    });
  }

  /** Édition/déplacement/redimensionnement/couleur → UN geste de paires de PATCHs (avant ⇄ après).
   *  Les ids d'un patch ne sont jamais recréés — hors remapping. */
  function recordPatchGesture(pairs: ReadonlyArray<{ id: string; before: HistoryPatch; after: HistoryPatch }>): void {
    if (pairs.length === 0) return;
    recordGesture({
      undoOps: pairs.map(({ id, before }) => ({ kind: 'patch' as const, id, patch: before })),
      redoOps: pairs.map(({ id, after }) => ({ kind: 'patch' as const, id, patch: after })),
    });
  }

  /** Rejoue les opérations inverses d'une entrée via les endpoints existants (zéro changement serveur) :
   *  DELETE/PATCH passent par les mutateurs E02 qui portent déjà toast nommé + refreshElements() au refus ;
   *  le recréation POST a son propre repli. Premier refus → la séquence s'arrête (politique Q1a) et
   *  l'entrée est CONSOMMÉE après resync (matrice I/O REQ-06/REQ-07). Remapping ancien→nouveau appliqué à
   *  chaque création restaurée d'un id (`replaces`) — le re-suppression du Redo cible alors les bons ids. */
  async function replayHistoryEntry(entry: HistoryEntry, ops: ReadonlyArray<Extract<HistoryOp, object>>): Promise<boolean> {
    let ok = true;
    const remappings: Array<[string, string]> = [];
    for (const op of ops) {
      if (!ok) break;
      if (op.kind === 'delete') {
        ok = await deleteElementCore(op.id); // le cœur SANS enregistrement : rejouer n'empile jamais.
      } else if (op.kind === 'patch') {
        ok = await patchAndReplace(op.id, op.patch);
      } else {
        try {
          const res = await api.createElement(boardId, op.spec);
          setElements((list) => [...list, res.element]); // recréation à l'identique — id neuf accepté (Miro).
          if (op.replaces !== undefined) remappings.push([op.replaces, res.element.id]);
          // Verrou d'origine : POST sans lock → PATCH {lockLevel} sur le NEUF id dans la même séquence ;
          // un refus suit déjà la convention toast nommé + refreshElements() du mutateur et stoppe ici
          // (la boucle n'enchaîne plus si ok est faux — politique Q1a préservée).
          if (ok && op.lockLevel) ok = await patchAndReplace(res.element.id, { lockLevel: op.lockLevel });
          // Rattachement des membres capturés au geste : chacun re-pointe son frameId vers le NOUVEL id
          // du cadre recréé (résolu via le remapping ci-dessus), même stop-au-premier-refus.
          if (ok && op.attachMembers) {
            for (const memberId of op.attachMembers) {
              ok = await patchAndReplace(memberId, { payload: { frameId: res.element.id } });
              if (!ok) break;
            }
          }
          // story copier/coller (REQ-07) — lien cadre des copies : `frameLink` porte l'identité (valeur de
          // `replaces`) d'une création FRAME sœur ; résolu dans la map in-flight ci-dessus (le parent est
          // toujours créé avant son membre grâce à l'ordre statique de l'entrée). Cible absente → patch
          // SAUTÉ, contenu préservé — le lien cadre-copies reste correct à CHAQUE cycle undo/redo.
          if (ok && op.frameLink) {
            const linked = remappings.find((pair) => pair[0] === op.frameLink);
            if (linked) ok = await patchAndReplace(res.element.id, { payload: { frameId: linked[1] } });
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Rétablissement impossible.');
          await refreshElements(); // refus serveur (verrou posé entre-temps…) → resync, jamais muet.
          ok = false;
        }
      }
    }
    if (remappings.length > 0) remapHistoryIds(entry, remappings);
    return ok;
  }

  /** Un geste pointeur est-il en cours ? Undo/redo au clavier ne doivent JAMAIS intercepter un drag,
   *  un redimensionnement, une réservation en vol ou un tracé de forme (même priorité qu'Échap dans
   *  la cascade clear-selection) — no-op silencieux tant que le board n'est pas au repos. */
  function pointerGestureActive(): boolean {
    return Boolean(groupDragRef.current || groupResizeRef.current || pendingGestureRef.current || shapeTraceRef.current);
  }

  /** Annulation du geste abouti le plus récent de la session (bouton rail OU Ctrl/Cmd+Z — REQ-06/REQ-08). */
  async function performUndo(): Promise<void> {
    const history = historyRef.current;
    if (historyBusyRef.current || !history.canUndo() || pointerGestureActive()) return; // pas pendant un geste actif.
    historyBusyRef.current = true;
    const entry = history.takeUndo(); // retirée du côté undo ; destination décidée après rejouer complet.
    const generationBefore = history.generation(); // tout push pendant le rejeu async invalide la restauration.
    syncHistoryState(); // boutons fidèles dès le DÉBUT du rejeu, pas seulement à sa fin (REQ-10).
    let ok = false;
    try {
      if (entry) ok = await replayHistoryEntry(entry, entry.undoOps);
    } finally {
      historyBusyRef.current = false;
    }
    // Aboutissement complet → la pile pointe sur l'entrée annulée (Redo disponible, REQ-06/REQ-07) ;
    // refus serveur → entrée consommée après toast nommé + refreshElements() déjà émis ; geste neuf
    // poussé pendant le rejeu → branche périmée consumée au lieu de ressusciter derrière lui (REQ-10).
    if (entry && ok && history.generation() === generationBefore) history.restoreForRedo(entry);
    syncHistoryState();
  }

  /** Rétablissement du changement annulé le plus récent — REAPPLIQUÉ exactement ; sur aboutissement
   *  l'entrée retourne côté undo (« bouton Undo redevient actif », REQ-07). Ctrl+Y / Ctrl+Maj+Z ici aussi. */
  async function performRedo(): Promise<void> {
    const history = historyRef.current;
    if (historyBusyRef.current || !history.canRedo() || pointerGestureActive()) return; // pas pendant un geste actif.
    historyBusyRef.current = true;
    const entry = history.takeRedo();
    const generationBefore = history.generation();
    syncHistoryState(); // même fidélité immédiate des boutons que performUndo (REQ-10).
    let ok = false;
    try {
      if (entry) ok = await replayHistoryEntry(entry, entry.redoOps);
    } finally {
      historyBusyRef.current = false;
    }
    if (entry && ok && history.generation() === generationBefore) history.restoreAfterRedo(entry);
    syncHistoryState();
  }

  // ---------- story copier/coller : presse-papiers de session + copie·couper·coller·dupliquer ----------
  // Presse-papiers et compteurs en REFS — jamais persistés, hors rendu React : vidés au démontage du
  // board (remonté par key={boardId} à chaque ouverture) = portée « session » de REQ-03/REQ-04 gratuite ;
  // la SEULE trace durable d'un collage est son entrée dans la pile undo/redo ci-dessus.

  const clipboardRef = useRef<ClipboardContent | null>(null);
  /** Crans de décalage diagonal depuis le dernier re-copier — premier Ctrl+V exactement sous l'ancre,
   *  chaque cran suivant ajoute PASTE_STACK_STEP (décision demandeur 2026-12-12). */
  const pasteRepeatRef = useRef(0);
  /** Pas de décalage INDÉPENDANT pour Ctrl+D — démarre à 1 (jamais superposé exactement à l'ancre) et
   *  n'écrit JAMAIS dans le presse-papiers ni son compteur (REQ-09 « presse-papiers INCHANGÉ »). */
  const dupRepeatRef = useRef(1);
  /** Garde in-flight collage/duplication — même pattern que historyBusyRef : tant qu'un pipeline de
   *  copies est en vol, tout déclenchement nouveau est un NO-OP silencieux (aucun appel émis, conforme
   *  REQ-10). Sans lui, deux déclenchements rapides (auto-répétition clavier d'un Ctrl+V/Ctrl+D maintenu,
   *  double-clic) calculeraient leurs specs avec le MÊME repeatIndex et superposeraient les copies au
   *  lieu du décalage au pas fixe promis (décision demandeur 2026-12-12, matrice REQ-02). */
  const pasteInFlightRef = useRef(false);

  /** Ancre monde du collage : dernière position pointeur connue (échantillon brut de emitCursorPoint),
   *  repli sur le centre du viewport visible si le pointeur n'a jamais passé par le canvas (REQ-02). */
  function pasteAnchorWorld(): { x: number; y: number } | null {
    const container = containerRef.current;
    if (!container) return null; // board pas monté : pas d'ancrage possible, collage annulé sans bruit.
    const sample = cursorSampleRef.current;
    if (sample) return pointerWorld(sample);
    const rect = container.getBoundingClientRect();
    return toWorld(vpRef.current, rect.width / 2, rect.height / 2); // centre visible — même repli que les posages auto.
  }

  /** REQ-01/REQ-03 — copie PUREMENT locale : snapshot de la sélection dans clipboardRef + remise à zéro
   *  des compteurs d'empilement (re-copier repart du pas fixe). ZÉRO appel serveur (matrice REQ-01 /
   *  REQ-10) ; sélection vide = no-op silencieux. */
  function performCopy(): void {
    const content = planCopy(elements, selectedIds);
    if (!content) return; // rien à copier — pas de contenu, aucun effet.
    clipboardRef.current = content;
    pasteRepeatRef.current = 0; // re-copier remet l'empilement des Ctrl+V à zéro (décision 2026-12-12).
    dupRepeatRef.current = 1;
  }

  /** REQ-08/REQ-08b + INV-2 — couper : la sélection ENTIÈRE d'abord dans le presse-papiers, PUIS le
   *  pipeline gardé existant runBulkAction('delete') (verrous autrui laissés intacts et nommés au toast,
   *  réservation du lot) — aucun code de garde dupliqué ici. Annulable comme un delete existant. */
  async function performCut(): Promise<void> {
    if (selectedIds.size === 0) return; // no-op silencieux — rien d'émis (REQ-10).
    performCopy();
    await runBulkAction('delete');
  }

  /** Création des copies planifiées — cœur partagé de performPaste ET performDuplicate : POST parallèles
   *  via le contrat standard api.createElement (aucune signature API modifiée — Never du plan),
   *  rattachement des copies-membres par PATCH {payload:{frameId}} vers les NOUVEAUX ids cadres (REQ-07,
   *  merge-safe serveur), puis UNE SEULE entrée recordGesture (undo = deletes des copies ; redo = creates
   *  ORDONNÉS parents-cadres avant membres, chacun avec son `replaces` et son `frameLink`) + sélection
   *  immédiate des copies créées (REQ-05). Retourne le nombre de copies réellement créées côté serveur. */
  async function createPastedCopies(plans: readonly PastePlanEntry[]): Promise<number> {
    if (plans.length === 0) return 0;
    // Garde in-flight : un second collage/duplication pendant le vol est un no-op silencieux — aucun
    // appel émis (REQ-10), les compteurs d'empilement restent intacts pour le geste suivant.
    if (pasteInFlightRef.current) return 0;
    pasteInFlightRef.current = true;
    try {
      // POST parallèles — chaque création est un geste serveur autonome qui arrive chez les autres via
      // `resource.changed` sans changement de leur côté (INV-2). Échec partiel sur le pattern insertion
      // modèles : seuls les POST confirmés entrent dans la pile, toast nommé du premier refus + resync.
      const results = await Promise.allSettled(plans.map(async (plan) => (await api.createElement(boardId, plan.spec)).element));
      let firstRefusal: string | null = null;
      const created: Array<{ plan: PastePlanEntry; element: BoardElement }> = [];
      for (let i = 0; i < results.length; i += 1) {
        const result = results[i];
        if (result.status === 'fulfilled') created.push({ plan: plans[i], element: result.value });
        else firstRefusal ??= result.reason instanceof Error ? result.reason.message : 'Création de la copie impossible.';
      }
      if (created.length > 0) setElements((list) => [...list, ...created.map(({ element }) => element)]);
      if (firstRefusal !== null || created.length < plans.length) {
        showToast(firstRefusal ?? 'Création de la copie impossible.');
        await refreshElements(); // realignement sur l'état serveur réel — jamais muet.
      }
      if (created.length === 0) return 0;

      // REQ-07 — rattachement des copies-membres : chaque membre dont le cadre source est COPIÉ dans le même
      // contenu se voit PATCHer {payload:{frameId}} vers le NOUVEL id du cadre recréé (le merge serveur ne
      // touche ni content ni couleur). Cible introuvable (cadre non créé) → patch sauté, contenu préservé.
      const copyBySource = new Map(created.map(({ plan, element }) => [plan.sourceId, element]));
      for (const { plan, element } of created) {
        if (!plan.linkToSourceId) continue;
        const parentCopy = copyBySource.get(plan.linkToSourceId);
        if (!parentCopy || parentCopy.id === element.id) continue; // cible introuvable → sauté, contenu préservé.
        await patchAndReplace(element.id, { payload: { frameId: parentCopy.id } });
      }

      // UNE SEULE entrée pour tout le collage (REQ-06 « les n copies disparaissent d'un geste ») : redo =
      // creates ORDONNÉS parents-cadres avant membres ; chaque op porte replaces = l'id réel de SA copie et,
      // pour un membre rattaché, frameLink = l'identité du cadre copié (résolue à CHAQUE rejeu via la map
      // in-flight replaces→newId de replayHistoryEntry). Ordre par point fixe : une op n'est émise qu'une
      // fois son parent émis — l'acyclicité serveur garantit la terminaison, ceinturon si jamais.
      const remaining = [...created];
      const ordered: Array<{ plan: PastePlanEntry; element: BoardElement }> = [];
      const emittedSources = new Set<string>();
      let orderGuard = remaining.length + 1;
      while (remaining.length > 0 && orderGuard-- > 0) {
        const readyIndex = remaining.findIndex(
          ({ plan }) => !plan.linkToSourceId || !copyBySource.has(plan.linkToSourceId) || emittedSources.has(plan.linkToSourceId),
        );
        if (readyIndex < 0) { ordered.push(...remaining); break; } // ceinturon anti-blocage — acyclique garanti serveur.
        const [entry] = remaining.splice(readyIndex, 1);
        ordered.push(entry);
        emittedSources.add(entry.plan.sourceId);
      }

      recordGesture({
        undoOps: created.map(({ element }) => ({ kind: 'delete' as const, id: element.id })),
        redoOps: ordered.map(({ plan, element }) => {
          const parentCopy = plan.linkToSourceId ? copyBySource.get(plan.linkToSourceId) : undefined;
          return {
            kind: 'create' as const,
            replaces: element.id,
            spec: plan.spec,
            ...(parentCopy && parentCopy.id !== element.id ? { frameLink: parentCopy.id } : {}),
          };
        }),
      });
      // REQ-05 — sélection immédiate des copies créées, déplaçables au geste suivant sans re-sélection.
      setSelectedIds(new Set(created.map(({ element }) => element.id)));
      return created.length;
    } finally {
      pasteInFlightRef.current = false; // relâché à TOUS les chemins de sortie — pas de pipeline figé.
    }
  }

  /** REQ-02/REQ-03/REQ-10 — collage : presse-papiers de session (jamais consommé, jamais persisté),
   *  ancré sur la dernière position pointeur (repli centre visible), décalage d'un pas fixe par Ctrl+V
   *  successif sur le même contenu. Presse-papiers vide (après reload — REQ-04) : no-op silencieux,
   *  AUCUN appel émis. Le compteur ne progresse que si au moins une copie a abouti côté serveur. */
  async function performPaste(): Promise<void> {
    const content = clipboardRef.current;
    if (!content || content.items.length === 0) return; // presse-papiers vide — rien d'émis (REQ-10).
    const anchor = pasteAnchorWorld();
    if (!anchor) return;
    const plans = planPasteSpecs(content, anchor, pasteRepeatRef.current);
    const createdCount = await createPastedCopies(plans);
    if (createdCount > 0) pasteRepeatRef.current += 1; // empilement des collages ABOUTIS seulement.
  }

  /** REQ-09 — dupliquer : snapshot FRAIS de la sélection courante posé avec un décalage diagonal empilé
   *  par Ctrl+D successifs ; les doublons naissent sélectionnés. Le presse-papiers et son compteur ne
   *  sont JAMAIS lus ni écrits ici (Ctrl+V re-colle l'ancienne copie). Sélection vide : no-op silencieux,
   *  zéro appel serveur (REQ-10). */
  async function performDuplicate(): Promise<void> {
    const content = planCopy(elements, selectedIds); // snapshot frais — presse-papiers INCHANGÉ.
    if (!content) return; // sélection vide : no-op silencieux.
    const anchor = pasteAnchorWorld();
    if (!anchor) return;
    const plans = planPasteSpecs(content, anchor, dupRepeatRef.current);
    const createdCount = await createPastedCopies(plans);
    if (createdCount > 0) dupRepeatRef.current += 1; // le prochain Ctrl+D empile un pas de plus.
  }

  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------

  async function placeTextAt(world: { x: number; y: number }) {
    try {
      const spec: CreateElementSpec = { type: 'text', x: world.x, y: world.y };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — annuler retire cette pose.
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
    }
  }

  /** REQ-06/REQ-07 — pose d'une forme. `size` omis → tailles par défaut du serveur ; tracé au drag
   *  → dimensions monde exactes (clampées serveur 16–4096 comme les poignées, bornes gelées).
   *  Fond blanc TOUJOURS envoyé au posage (« jamais noir », REQ-07) et édition de texte automatique
   *  activée aussitôt : le curseur est déjà actif au centre (suite req REQ-07). */
  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind, size?: { w: number; h: number }) {
    try {
      const spec: CreateElementSpec = {
        type: 'shape',
        x: world.x,
        y: world.y,
        w: size ? Math.round(size.w) : undefined,
        h: size ? Math.round(size.h) : undefined,
        payload: { shape, color: SHAPE_PLACE_COLOR },
      };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // REQ-07 — curseur texte déjà actif au centre après le posage.
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — annuler retire cette pose (l'auto-saisie qui suit est son propre geste).
    } catch (err) {
      // INV-2 : refus nommé tel quel ; la forme n'est pas persistée côté client, aucun fantôme.
      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
    }
  }

  /** epic-cadre (REQ-04/REQ-05 + story 5 REQ-15/REQ-16) — pose d'un cadre. `size` omis → gabarit
   *  standard serveur 960×540 au point cliqué ; tracé au drag > seuil E02 → rect monde normalisé du
   *  geste. Miroir de placeShapeAt MOINS l'auto-édition : le titre s'édite en double-click sur son
   *  en-tête (REQ-08), jamais à la pose.
   *  Story 5 — passe d'imbrication JUSTE APRÈS la pose : si un cadre DÉVERROUILLÉ LE PLUS PROFOND
   *  contient entièrement le posé, re-rattachement du posé dedans par PATCH {payload:{frameId}} ;
   *  `ctrlKey` maintenu = pose par simple superposition (aucun rattachement — REQ-16). La passe
   *  d'attache des membres suit TOUJOURS (« si cible trouvée ou non »), les frames exclues sous Ctrl.
   *  Refus serveur nommé en toast, aucun cadre fantôme (INV-2) ; l'outil a été consommé par l'appelant. */
  async function placeFrameAt(world: { x: number; y: number }, size?: { w: number; h: number }, ctrlKey = false) {
    try {
      const spec: CreateElementSpec = {
        type: 'frame',
        x: world.x,
        y: world.y,
        w: size ? Math.round(size.w) : undefined,
        h: size ? Math.round(size.h) : undefined,
      };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id])); // comme une forme posée ; le retour Sélection vient de pendingToolAfterPlacement.
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — la pose du cadre est UN geste ; ses PATCHs d'imbrication
      // (settlePlacedFrameNesting / attachMembersToFrame) restent hors pile : l'opération inverse de la pose
      // est le DELETE du cadre lui-même (les pointeurs fantômes sont nettoyés côté serveur à ce moment).
      await settlePlacedFrameNesting(res.element, ctrlKey);
      void attachMembersToFrame(res.element, ctrlKey);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du cadre impossible.');
    }
  }

  /** epic-cadre story 5 (REQ-15/REQ-16) — cible d'imbrication d'un cadre VIENT DE POSER sur sa boîte
   *  serveur réelle (w/h déjà clampés par le POST — aucune prédiction de gabarit côté client).
   *  planFrameNestTarget exclut l'identité du posé ; Ctrl → superposition pure, aucun PATCH. Le rattachement
   *  passe par mutateReserved (réservation E03/S1 avant la mutation du cadre posé) puis le chemin PATCH
   *  payload existant — refus nommé toasté + refreshElements() realigne, resource.changed au second éditeur. */
  async function settlePlacedFrameNesting(placed: BoardElement, ctrlKey: boolean) {
    if (ctrlKey) return; // REQ-16 — pose par simple superposition : aucun frameId posé ni modifié.
    const target = planFrameNestTarget(
      elements.map((candidate) => ({
        ...elementWorldBox(candidate),
        type: candidate.type,
        frameId: typeof candidate.payload.frameId === 'string' ? candidate.payload.frameId : null,
        lockLevel: candidate.lockLevel,
      })),
      { x: placed.x, y: placed.y, w: placed.w ?? 0, h: placed.h ?? 0 },
      { excludeIds: new Set([placed.id]), ctrlKey },
    );
    if (!target) return; // aucune couverture entière — le cadre se pose seul, les membres suivent via attachMembersToFrame.
    await mutateReserved(placed.id, () => patchAndReplace(placed.id, { payload: { frameId: target } }));
  }

  /** epic-cadre story 3 (REQ-06/REQ-09) — passe d'attachement après pose réussie : éléments entièrement
   *  couverts par le rect ET déverrouillés (planner pur planFrameAttach, couverture TOTALE seulement)
   *  rejoignent le cadre par PATCH {payload:{frameId}} séquentiel « premier refus → arrêt » — les garanties
   *  de commitGroupDrag/runBulkAction couvrent chaque attachement : premier refus → arrêt, refus nommé,
   *  refreshElements() realigne les non-persistés. La réservation par lot précède toute mutation (INV-1a) ;
   *  un membre refusé quitte le lot avec sa note nommée, le reste s'attache. Jamais d'échec muet :
   *  la toast nommé agrégé des exclusions verrou part une fois (calque ADV-2 de runBulkAction).
   *  epic-cadre story 5 (REQ-15/REQ-16) : les FRAMES couvertes rejoignent comme membres (garde levée)
   *  — sauf sous Ctrl maintenu à la pose, où elles restent silencieusement dehors (superposition pure). */
  async function attachMembersToFrame(frame: BoardElement, ctrlKey = false) {
    const plan = planFrameAttach(
      elements
        .filter((el) => el.id !== frame.id)
        .map((el) => ({ ...elementWorldBox(el), type: el.type, lockLevel: el.lockLevel, lockedBy: el.lockedBy })),
      { x: frame.x, y: frame.y, w: frame.w ?? 0, h: frame.h ?? 0 },
      { excludeFrames: ctrlKey },
    );
    if (plan.memberIds.length === 0) {
      if (plan.lockNote) showToast(plan.lockNote); // seuls des verrous étaient couverts — le toast explique l'exclusion.
      return;
    }
    const decision = await reserveElements(plan.memberIds);
    if (decision.deniedNote) showToast(decision.deniedNote);
    try {
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      // Refus de réservation d'un membre → exclu du lot avec la note nommée déjà émise, le geste continue sur les accordées.
      const targets = plan.memberIds.filter((id) => grantedSet.has(id));
      if (targets.length > 0) {
        const result = await commitBulkAction(targets, (id) => patchAndReplace(id, { payload: { frameId: frame.id } }));
        // Toast nommé des exclusions verrou APRÈS la séquence et seulement si tout a persisté — en cas de
        // refus le toast nommant poseur/motif reste dans le slot unique (INV-2, calque runBulkAction).
        if (result.ok && plan.lockNote) showToast(plan.lockNote);
      }
    } finally {
      releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
    }
  }

  /** Story Émojis OpenMoji (REQ-15) — clic sur une vignette du panneau → pose au CENTRE DU VIEWPORT
   *  visible avec un jitter anti-empilement, élément `emoji` persisté par le
   *  POST existant. Refus serveur nommé en toast (INV-2), jamais d'émoji fantôme : l'élément n'est
   *  ajouté à la liste qu'après réponse positive du serveur. Le panneau reste ouvert pour les poses
   *  suivantes (persistant façon Miro). */
  async function placeEmojiAt(entry: EmojiIndexEntry) {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
    try {
      const spec: CreateElementSpec = {
        type: 'emoji',
        x: center.x - EMOJI_PLACE_SIZE / 2,
        y: center.y - EMOJI_PLACE_SIZE / 2,
        w: EMOJI_PLACE_SIZE,
        h: EMOJI_PLACE_SIZE,
        payload: { emoji: entry.file },
      };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — annuler retire cet émoji posé.
      // Extension « Récemment utilisés » (demandeur 2026-12-11) : mémorisé UNIQUEMENT après réponse
      // positive du serveur — un refus INV-2 ne pollue jamais la rangée.
      recordRecentEmoji(entry.file);
    } catch (err) {
      // INV-2 : refus nommé tel quel (server/elements-routes.ts) ; aucun élément local créé.
      showToast(err instanceof Error ? err.message : 'Posage de l’émoji impossible.');
    }
  }

  /** Fermeture du panneau émoji — restitution optionnelle du focus au déclencheur rail (RAIL-5.3 /
   *  REQ-13) ; le marqueur [data-emoji-entry] identifie l'entrée de la tool-rail. */
  function closeEmojiPanel(restoreFocus = false) {
    setEmojiPanelOpen(false);
    if (restoreFocus) document.querySelector<HTMLButtonElement>('[data-emoji-entry]')?.focus();
  }

  // ---------- epic-import-tableau-miro S2 (REQ-04..REQ-06) : import d'un export CSV Miro ----------
  /** Sélecteur fichier natif caché déclenché par l'entrée « Importer un export CSV Miro » du popover
   *  Modèles — même pattern sr-only que celui de ThumbnailPicker ; l'input vit dans CE composant pour que
   *  la rail ne voie jamais les octets. */
  const csvImportInputRef = useRef<HTMLInputElement | null>(null);
  /** Garde in-flight : une seconde sélection pendant un POST en vol ne lance pas un second import. */
  const csvImportInFlightRef = useRef(false);

  /** S2 — import d'un fichier CSV Miro : décodage fatal + délimiteur + guillemets + plafonds NAMÉS dans le
   *  module pur csv-import.ts (REFUS → toast nommé, ZÉRO POST émis). Accepté → UN SEUL POST `table`
   *  existant porte toute la matrice MOT POUR MOT (canal S1) ; persistance serveur + diffusion INV-B2
   *  (broadcastResource générique) gratuites. Pose au centre du viewport courant, cellules ~120×~50 clampées
   *  comme tout type (Design Notes S2 — l'import envoie w/h, différence assumée avec le posage clic de S1).
   *  Échec serveur → toast sur l'erreur retournée tel quel ; rien n'est créé côté client. */
  async function importMiroCsvFile(file: File) {
    if (csvImportInFlightRef.current) return; // un seul POST à la fois — pas de double table par clics rapides.
    csvImportInFlightRef.current = true;
    try {
      let result: ReturnType<typeof importMiroCsvExport>;
      try {
        // Lecture du fichier CHOISI : arrayBuffer() peut rejeter (fichier devenu illisible/localisé)
        // — « jamais muet » du voisinage : toast nommé ici, la rejection ne monte pas hors du handler.
        result = importMiroCsvExport(new Uint8Array(await file.arrayBuffer()));
      } catch {
        showToast('Import du CSV impossible.');
        return;
      }
      if (!result.ok) {
        showToast(result.error); // Refus NAMÉ client (REQ-05/REQ-06) — aucune requête, aucun élément créé.
        return;
      }
      const rows = result.rows;
      const cols = rows[0].length; // L'en-tête est une ligne comme les autres : il compte dans les deux sens.
      const w = Math.min(4096, Math.max(600, cols * 120));
      const h = Math.min(4096, Math.max(250, rows.length * 50));
      const container = containerRef.current;
      if (!container) return; // Vue non montée — pas de viewport courant ; même garde que l'insertion modèle.
      const rect = container.getBoundingClientRect();
      const center = toWorld(vpRef.current, rect.width / 2, rect.height / 2);
      try {
        const res = await api.createElement(boardId, {
          type: 'table',
          x: Math.round(center.x - w / 2), // Table centrée sur le viewport courant (pas de clic dans ce geste).
          y: Math.round(center.y - h / 2),
          w,
          h,
          payload: { rows },
        });
        setElements((list) => [...list, res.element]); // upsert idempotent côté WS — INV-B2 : pas de doublon.
        showNotice(`Tableau importé — ${rows.length} lignes × ${cols} colonnes.`);
      } catch (err) {
        // Échec réseau/serveur → toast sur l'erreur retournée par le serveur TEL QUEL (REQ-04) ;
        // rien n'a été créé côté client, aucun realignement nécessaire.
        showToast(err instanceof ApiError ? err.message : 'Import du CSV impossible.');
      }
    } finally {
      csvImportInFlightRef.current = false;
    }
  }

  /** story-premier-lot-templates (REQ-04/REQ-05 — décision Miro « insert in existing board ») :
   *  template choisi depuis le popover Modèles d'un board OUVERT → éléments INSÉRÉS dans ce board
   *  courant, au centre du viewport visible, en éléments canvas simples libres. POST séquentiels
   *  (LAN interne — pas d'endpoint batch) ; échec réseau = toast nommé existant + realignement,
   *  jamais de pose partielle muette. */
  async function insertTemplateAtViewportCenter(templateId: string) {
    const template = templateElements(templateId);
    if (!template || template.length === 0) return; // vierge/hors lot : rien à insérer ici.
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2, rect.height / 2);
    const placed: Array<{ id: string; spec: CreateElementSpec }> = [];
    try {
      for (const element of placeAtCenter(template, center.x, center.y)) {
        const spec: CreateElementSpec = {
          type: element.type,
          x: element.x,
          y: element.y,
          w: element.w ?? null,
          h: element.h ?? null,
          payload: element.payload,
        };
        const res = await api.createElement(boardId, spec);
        setElements((list) => [...list, res.element]); // upsert idempotent côté WS — pas de doublon.
        placed.push({ id: res.element.id, spec });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Insertion du modèle impossible.');
      await refreshElements(); // pose partielle éventuelle : le board realigné montre l'état réel, jamais muet.
    }
    // UN SEUL geste pour toute l'insertion (N créations) ; en cas d'échec partiel, seuls les POST
    // confirmés entrent dans la pile — les posés côté serveur restent annulables depuis CE board.
    recordPlacement(placed);
  }

  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------

  function replaceElement(next: BoardElement) {
    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
  }

  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
    try {
      const res = await api.patchElement(id, patch);
      replaceElement(res.element);
      return true;
    } catch (err) {
      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
      showToast(err instanceof Error ? err.message : 'Modification refusée.');
      await refreshElements();
      return false;
    }
  }

  /** Supprime un élément côté serveur puis localement ; retourne false sur refus serveur
   *  (toast nommé tel quel + realignement — INV-2). Le booléen alimente la séquence groupe S6
   *  (« premier refus → arrêt ») sans changer le comportement des appelants mono existants.
   *  CŒUR de suppression SANS enregistrement dans la pile : c'est lui que le rejouer undo/redo
   *  consomme (rejouer n'empile jamais) — l'enregistrement PERSONNEL vit dans deleteAndRemove. */
  async function deleteElementCore(id: string): Promise<boolean> {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
      return false;
    }
  }

  /** Suppression mono des chemins d'action utilisateur (barre, texte vidé à la saisie) — le DELETE
   *  confirmé serveur empile SON opération inverse dans la pile personnelle (REQ-06). */
  async function deleteAndRemove(id: string): Promise<boolean> {
    const snapshot = elements.find((el) => el.id === id); // pris AVANT le retrait : base de la recréation à l'identique.
    const ok = await deleteElementCore(id);
    if (ok && snapshot) recordDeletion([snapshot]);
    return ok;
  }

  // ---------- S6 : barre d'actions contextuelle — actions mono et groupe (REQ-15/REQ-16) ----------

  /** Exécute une action sur la sélection multiple : planner pur (cibles + toast nommé agrégé des
   *  laissés intacts, calque planGroupDrag) puis séquence « premier refus → arrêt » (politique Q1a,
   *  commitBulkAction). Un refus serveur mid-séquence : toast nommé tel quel (déjà émis par le
   *  mutateur), cibles suivantes jamais tentées, refreshElements() realigne — jamais d'échec muet. */
  async function runBulkAction(action: BulkActionKind, color?: string) {
    if (bulkInFlightRef.current) return; // une seule séquence groupe en vol à la fois
    const plan = planBulkAction(elements, selectedIds, action, pseudo);
    // Sans cible : le toast nommé des verrous laissés intacts part seul — jamais muet, et rien ne
    // viendra l'écraser ensuite (revue ADV-2).
    if (plan.targets.length === 0) {
      if (plan.lockNote) showToast(plan.lockNote);
      return;
    }
    // E03/S1 (REQ-03 / INV-1a) : le lot des cibles est réservé avant la première mutation de la
    // séquence ; sur refus nommé, geste réduit au sous-ensemble accordé ou annulé (REQ-05).
    const decision = await reserveElements(plan.targets);
    if (decision.deniedNote) showToast(decision.deniedNote);
    bulkInFlightRef.current = true;
    try {
      // Sous-ensemble granted du plan « premier refus → arrêt » — la politique E02/S6 reste intacte
      // pour les PATCH ; la suppression, elle, passe en parallèle best-effort (renégociation
      // demandeur 2026-12-11 : latence du bouton « Supprimer » multi).
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      const targets = plan.targets.filter((id) => grantedSet.has(id));
      if (targets.length > 0) {
        let result: { ok: boolean; done: number };
        if (action === 'delete') {
          // Retrait OPTIMISTE immédiat : les cibles quittent l'écran dès le clic — la latence perçue
          // n'est plus N roundtrips sériés mais un seul aller-retour groupe. Les DELETE partent tous
          // ensemble (commitBulkParallel) ; sur échec, refreshElements() réaligne (les refusées
          // reviennent à leur place) et le premier motif nommé s'affiche — INV-2 préservé.
          const doomed = new Set(targets);
          const doomedSnapshots = elements.filter((el) => doomed.has(el.id)); // base de recréation du geste bulk (REQ-06).
          setElements((list) => list.filter((el) => !doomed.has(el.id)));
          setSelectedIds(new Set());
          if (editingId !== null && doomed.has(editingId)) setEditingId(null);
          let firstRefusal: string | null = null;
          const confirmedIds = new Set<string>(); // ids réellement DELETE côté serveur — survivent à un échec partiel.
          result = await commitBulkParallel(targets, async (id) => {
            try {
              await api.deleteElement(id);
              confirmedIds.add(id);
              return true; // retrait déjà optimiste : aucun setState ici — un seul passage local.
            } catch (err) {
              firstRefusal ??= err instanceof Error ? err.message : 'Suppression refusée.';
              return false;
            }
          });
          // Historique TOUJOURS fidèle à la vérité serveur : on enregistre le sous-ensemble des
          // snapshots RÉELLEMENT supprimés, succès complet comme échec partiel — les cibles refusées,
          // revenues par refreshElements(), n'ont rien à annuler (miroir du préfixe drag/resize).
          recordDeletion(doomedSnapshots.filter((el) => confirmedIds.has(el.id)));
          if (!result.ok) { showToast(firstRefusal ?? 'Suppression refusée.'); await refreshElements(); }
        } else {
          result = await commitBulkAction(targets, async (id) => {
            switch (action) {
              case 'color':
                return patchAndReplace(id, { payload: { color } });
              case 'lockSimple':
                return patchAndReplace(id, { lockLevel: 'simple' });
              case 'lockProtected':
                return patchAndReplace(id, { lockLevel: 'protected' });
              case 'unlock':
                return patchAndReplace(id, { lockLevel: 'none' });
              default:
                return false; // ceinturon : « delete » est intercepté par la branche parallèle avant d'arriver ici.
            }
          });
        }
        // Toast nommé des verrous laissés intacts APRÈS la séquence et seulement si aucune cible n'a
        // été refusée (revue ADV-2) : en cas de refus, le toast nommant poseur/motif reste dans le
        // slot unique — plus important (INV-2), l'intégrité visuelle est realignée par
        // refreshElements() déjà émis sur chaque chemin d'échec.
        if (result.ok && plan.lockNote) showToast(plan.lockNote);
        // REQ-06 « édition couleur » : un bulk entièrement abouti = UN geste groupe de patchs avant⇄après.
        // Les verrous (lock/unlock) ne sont pas des gestes couverts par la matrice I/O — hors pile.
        if (result.ok && action === 'color') {
          const pairs: Array<{ id: string; before: HistoryPatch; after: HistoryPatch }> = [];
          for (const id of targets) {
            const el = elements.find((candidate) => candidate.id === id);
            // Couleurs applicables texte/forme uniquement (miroir du planner planBulkAction) ; l'avant est
            // la couleur stockée ou le rendu par défaut de l'élément.
            if (!el || (el.type !== 'text' && el.type !== 'shape')) continue;
            const before = typeof el.payload.color === 'string'
              ? el.payload.color
              : el.type === 'text' ? '#1f2328' : SHAPE_PLACE_COLOR;
            if (before !== color) pairs.push({ id, before: { payload: { color: before } }, after: { payload: { color } } });
          }
          recordPatchGesture(pairs);
        }
      }
    } finally {
      releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
      bulkInFlightRef.current = false;
    }
  }

  /** Commit de la saisie interne d'une forme OU d'un pense-bête (REQ-07 / REQ-09 — charge additive
   *  `content`, chaîne généralisée plutôt que dupliquée — Design Notes) : le texte est persisté tel
   *  quel, y compris vide ; une forme comme un sticky N'EST JAMAIS supprimés sur contenu vide
   *  (contrairement au texte E02). Même pipeline de réservation mutée que commitText. */
  async function commitCardContent(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    const el = elements.find((e) => e.id === id);
    if (!el || String(el.payload.content ?? '') === content) return; // inchangé : pas d'appel inutile.
    const before = String(el.payload.content ?? '');
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') { refreshElements(); return; } // annulé — le board se realigne, jamais muet.
    try {
      const ok = await patchAndReplace(id, { payload: { content } });
      if (ok) recordPatchGesture([{ id, before: { payload: { content: before } }, after: { payload: { content } } }]); // REQ-06 — édition du contenu interne.
    } finally { releaseElements([id]); }
  }

  /** epic-cadre (REQ-08) — persistance du titre d'un cadre par PATCH {payload:{title}}, même pipeline
   *  de réservation mutée que commitCardContent. Titre vide après trim OU inchangé → AUCUNE écriture
   *  (« édition annulée, titre inchangé » — matrice REQ-08) ; le POST/PATCH serveur retrimme sa borne ≤ 80. */
  async function commitFrameTitle(id: string, raw: string) {
    setEditingId((current) => (current === id ? null : current));
    const title = raw.trim();
    if (!title) return; // titre vide → édition annulée, rien n'est écrit.
    const el = elements.find((e) => e.id === id);
    if (String(el?.payload.title ?? '') === title) return; // inchangé : pas d'appel inutile.
    const beforeTitle = String(el?.payload.title ?? '');
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') { refreshElements(); return; } // annulé — le board se realigne, jamais muet.
    try {
      const ok = await patchAndReplace(id, { payload: { title } });
      if (ok) recordPatchGesture([{ id, before: { payload: { title: beforeTitle } }, after: { payload: { title } } }]); // REQ-06 — édition du titre de cadre.
    } finally { releaseElements([id]); }
  }

  /** Story Pense-bête (REQ-10) — pose d'un carré au fond choisi de la palette figée. Pas de w/h envoyés :
   *  le serveur applique son gabarit ~200×200 clampé comme les formes ; saisie texte activée aussitôt
   *  (curseur déjà actif, frappe directe après le clic). Refus serveur → toast nommé tel quel et AUCUN
   *  post-it fantôme (INV-2) ; l'outil a été consommé par l'appelant — usage unique pareil en succès
   *  comme en refus (REQ-01). */
  async function placeStickyAt(world: { x: number; y: number }, color: string) {
    try {
      const spec: CreateElementSpec = { type: 'sticky', x: world.x, y: world.y, payload: { content: '', color } };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate — édition activée sur la carte posée (REQ-10).
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — annuler retire ce pense-bête.
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du pense-bête impossible.');
    }
  }

  /** epic-import-tableau-miro S1 (REQ-01) — tableau vide posé AU CLIC aux coordonnées monde cliquées :
   *  POST type 'table' SANS w/h ni payload — le serveur applique son gabarit TABLE_DEFAULTS (~600×250,
   *  grille 5×5) et stocke la matrice par défaut. Refus serveur nommé en toast (INV-2), jamais de tableau
   *  fantôme : l'élément n'entre dans la liste qu'après réponse positive du serveur. */
  async function placeTableAt(world: { x: number; y: number }) {
    try {
      const spec: CreateElementSpec = { type: 'table', x: world.x, y: world.y };
      const res = await api.createElement(boardId, spec);
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id])); // comme un sticky posé ; le retour Sélection vient de pendingToolAfterPlacement.
      recordPlacement([{ id: res.element.id, spec }]); // REQ-06 — annuler retire ce tableau posé.
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du tableau impossible.');
    }
  }

  /** epic-import-tableau-miro S1 (REQ-02) — ouverture de l'édition d'une cellule au double-clic :
   *  LCK-1 tranché ICI comme pour onStartEdit — un élément verrouillé refuse avec le message nommé du
   *  poseur, jamais muet ; la sélection reste autorisée. */
  function startTableCellEdit(el: BoardElement, row: number, col: number) {
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
      );
      return;
    }
    setEditingCell({ id: el.id, row, col });
  }

  /** epic-import-tableau-miro S1 (REQ-02) — commit d'une cellule éditée : UNE écriture PATCH remplace la
   *  matrice entière par payload.rows (Design Notes — atomique ; S2 réutilisera le même canal). Inchangé =
   *  AUCUN appel serveur. Refus nommé → toast + realignement déjà portés par patchAndReplace ; INV-B2 :
   *  la diffusion temps réel (`broadcastResource updated`) est émise côté serveur, expéditeur exclu. */
  async function commitTableCell(id: string, row: number, col: number, value: string) {
    setEditingCell((current) => (current && current.id === id ? null : current));
    const el = elements.find((candidate) => candidate.id === id);
    if (!el || el.type !== 'table') return; // ceinturon : l'élément est parti entre-temps.
    const beforeRows = tableRowsOf(el).map((line) => line.slice()); // copie AVANT mutation — undo du geste (revue S1).
    const rows = beforeRows.map((line) => line.slice()); // copie défensive — le PATCH remplace TOUTE la matrice.
    const before = String(rows[row]?.[col] ?? '');
    if (before === value) return; // inchangé : pas d'appel inutile, comme les commits texte/formes/sticky.
    rows[row][col] = value;
    // Discipline E03/S1 identique à commitFrameTitle/commitCardContent (revue S1) : réservation avant
    // mutation (refus nommé jamais muet), geste enregistré pour l'undo, libération en finally.
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') { refreshElements(); return; }
    try {
      const ok = await patchAndReplace(id, { payload: { rows } });
      if (ok) recordPatchGesture([{ id, before: { payload: { rows: beforeRows } }, after: { payload: { rows } } }]); // REQ-06 — édition annulable.
    } finally { releaseElements([id]); }
  }

  /** epic-import-tableau-miro S1 (REQ-03) — ajout de ligne À LA DEMANDE : l'affordance « + » sous la
   *  dernière row (table sélectionnée et déverrouillée) ajoute une ligne vide à la suite des existantes,
   *  par le même PATCH matrice entière. Plafond serveur nommé LOCAL avant requête inutile ; verrous →
   *  refus nommé comme les autres gestes ; nouvelle ligne survit au rechargement (payload.rows persisté). */
  async function addTableRowToBottom(el: BoardElement) {
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
      );
      return;
    }
    const rows = tableRowsOf(el).map((line) => line.slice());
    if (rows.length >= TABLE_MAX_ROWS) {
      // Même borne nommée que le validateur serveur (500 lignes — plafond REQ-06 import CSV S2).
      showToast(`Tableau trop grand : au plus ${TABLE_MAX_ROWS} lignes par tableau (plafond import CSV inclus).`);
      return;
    }
    const beforeRows = rows;
    const columns = Math.max(1, ...rows.map((line) => line.length)); // matrice rectangulaire garantie serveur ; ceinturon pour un payload hérité.
    const nextRows = [...rows, new Array<string>(columns).fill('')];
    // Discipline E03/S1 (revue S1) : réservation avant mutation + geste annulable, comme commitCardContent.
    const decision = await reserveElements([el.id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') { refreshElements(); return; }
    try {
      const ok = await patchAndReplace(el.id, { payload: { rows: nextRows } });
      if (ok) recordPatchGesture([{ id: el.id, before: { payload: { rows: beforeRows } }, after: { payload: { rows: nextRows } } }]); // REQ-06.
    } finally { releaseElements([el.id]); }
  }

  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1).
   *  E03/S1 (REQ-03 / INV-1a) : le commit MUTÉ l'élément — sa réservation est demandée avant toute
   *  mutation (PATCH comme suppression sur contenu vide), geste annulé sur refus nommé (REQ-05). */
  async function commitText(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    if (!content.trim()) {
      await mutateReserved(id, () => deleteAndRemove(id)); // « saisie vide → rien de fantôme créé »
      return;
    }
    const el = elements.find((e) => e.id === id);
    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
    const beforeContent = String(el?.payload.content ?? '');
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') return; // annulé — aucune mutation locale ni émise.
    try {
      const ok = await patchAndReplace(id, { payload: { content } });
      if (ok) recordPatchGesture([{ id, before: { payload: { content: beforeContent } }, after: { payload: { content } } }]); // REQ-06 — édition texte.
    } finally { releaseElements([id]); }
  }

  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !board) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      // deltaMode normalisé (pixels/lignes/pages selon le navigateur — revue F10).
      const pixels = wheelPixelDelta(event.deltaY, event.deltaMode, el.clientHeight || 800);
      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(pixels));
      applyViewport();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board, applyViewport]);

  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
  function elementWorldBox(el: BoardElement): Rect & { id: string } {
    let w = el.w;
    let h = el.h;
    if (w == null || h == null) {
      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
      w ??= node?.offsetWidth ?? 0;
      h ??= node?.offsetHeight ?? 0;
    }
    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
  }

  // ---------- S5 : cadrages du widget zoom bottom-right (REQ-13/REQ-14) — moteur intact (INV-1) ----------

  /** Pas − / + du widget : ×/÷ ce facteur centré sur le centre du viewport visible via `zoomAt`
   *  (bornes MIN/MAX_SCALE par clamp) — décision demandeur 2026-12-10, parité Miro ; les presets
   *  vivent dans le menu %. Aucun calcul de cadrage hors des modules purs testés. */
  const ZOOM_STEP_FACTOR = 1.25;

  /** Centre du viewport visible en coordonnées écran relatives au conteneur (point d'ancrage
   *  des ± et presets : le point monde sous le centre reste au centre — cadrage centré viewport). */
  function viewportCenter(): { x: number; y: number } | null {
    const container = containerRef.current;
    if (!container) return null;
    return { x: container.clientWidth / 2, y: container.clientHeight / 2 };
  }

  /** Preset du menu % (25/50/100/200/400 — REQ-13 gelé) : même cadrage centré sur le viewport. */
  function applyZoomTarget(targetScale: number) {
    const center = viewportCenter();
    if (!center) return;
    vpRef.current = zoomAt(vpRef.current, center, targetScale);
    applyViewport(); // transformation GPU + grille — zoom fluide sans re-layout (REQ-13)
  }

  /** Applique un cadrage pur `fitToBoxes` à partir des boîtes monde données ; liste vide → aucune
   *  action (les entrées du widget sont désactivées dans ce cas — jamais de geste muet, OQ-2). */
  function applyFit(boxes: WorldBox[]) {
    const container = containerRef.current;
    if (!container || boxes.length === 0) return;
    const fitted = fitToBoxes({ width: container.clientWidth, height: container.clientHeight }, boxes);
    if (!fitted) return;
    vpRef.current = fitted;
    applyViewport();
  }

  /** Ajuster-au-contenu (REQ-14) : cadre la boîte englobante de TOUS les éléments, marge incluse. */
  function fitToContent() {
    applyFit(elements.map(elementWorldBox));
  }

  /** Zoom sur la sélection (REQ-14) : union des boîtes des N éléments sélectionnés ; l'entrée du
   *  widget est désactivée sans sélection — la garde ici n'est qu'un ceinturon. */
  function zoomToSelection() {
    applyFit(elements.filter((el) => selectedIds.has(el.id)).map(elementWorldBox));
  }

  // ---------- Menu contextuel du board (story-menu-clic-droit-parite-miro, REQ-01..REQ-22) ----------

  /** Bascule d'un réglage du menu : état réel muté + persisté par tableau ; les coches relues au prochain
   *  affichage reflètent toujours cette valeur (REQ-15 — jamais figées). Masquer les commentaires referme
   *  aussi un fil ouvert, ses épingles venant de disparaître. */
  function toggleBoardPref(key: BoardCtxToggleKey): void {
    // État calculé dans le CORPS du handler — jamais dans l'updater setBoardPrefs : StrictMode actif
    // double-invoque les updaters en dév, ce qui écrirait localStorage deux fois par bascule.
    const next = { ...boardPrefs, [key]: !boardPrefs[key] };
    saveBoardCtxPref(boardId, BOARD_CTX_PREF_BY_TOGGLE[key], next[key]);
    setBoardPrefs(next);
    if (key === 'comments' && boardPrefs.comments) setOpenThreadId(null);
  }

  /** REQ-01 — ouverture du menu au clic droit SIMPLE hors post-it/texte/forme, ancré sous le curseur.
   *  Le focus courant est mémorisé pour la restitution à la fermeture (REQ-06). */
  function openBoardContextMenu(clientX: number, clientY: number): void {
    const container = containerRef.current;
    if (!container) return;
    setOpenCtxRequest(null);
    const rect = container.getBoundingClientRect();
    boardCtxWorldRef.current = toWorld(vpRef.current, clientX - rect.left, clientY - rect.top);
    const active = document.activeElement;
    boardCtxReturnFocusRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setBoardCtxPos({ left: clientX - rect.left, top: clientY - rect.top });
  }

  /** Ouvre le menu ⋮ d'un post-it, texte ou forme à l'emplacement écran du curseur. */
  function openElementContextMenu(elementId: string, clientX: number, clientY: number): void {
    if (!elements.some((el) => el.id === elementId && isRightClickCtxElement(el))) return;
    if (
      document.activeElement instanceof HTMLElement &&
      ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
    ) {
      document.activeElement.blur();
    }
    boardCtxReturnFocusRef.current = null;
    setBoardCtxPos(null);
    setChromeHiddenByPan(false);
    setSelectedIds(new Set([elementId]));
    setOpenCtxRequest((prev) => ({
      elementId,
      seq: (prev?.seq ?? 0) + 1,
      clientX,
      clientY,
    }));
  }

  /** REQ-06 — fermeture avec restitution du focus si l'élément mémorisé est toujours dans le document. */
  function closeBoardContextMenu(): void {
    setBoardCtxPos(null);
    const restore = boardCtxReturnFocusRef.current;
    boardCtxReturnFocusRef.current = null;
    if (restore && document.contains(restore)) {
      try { restore.focus({ preventScroll: true }); } catch { /* nœud détaché au vol — pas de crash */ }
    }
  }

  /** REQ-08/10/11/12/21 — exécution d'une ligne action : les pipelines GARDÉS existants uniquement,
   *  ancrés au point monde du clic droit d'ouverture (le menu est déjà fermé par le composant). */
  function handleBoardCtxAction(id: BoardCtxActionId): void {
    const point = boardCtxWorldRef.current;
    switch (id) {
      case 'paste':
        // Collage sous le curseur via performPaste existante (REQ-08 : presse-papiers de session,
        // ancre dernière position pointeur — le composant a déjà grisé l'entrée quand vide).
        void performPaste();
        return;
      case 'unlock-all':
        void performUnlockAllBoardWide();
        return;
      case 'add-text':
        if (point) void placeTextAt(point); // texte ancré au point + saisie immédiate (pipeline TXT-1).
        return;
      case 'add-sticky':
        if (point) void placeStickyAt(point, STICKY_DEFAULT_FILL); // pipeline pense-bête existant, couleur par défaut.
        return;
      case 'add-comment':
        if (point) {
          setCommentDraft(point);
          setOpenThreadId(null);
          if (pendingTool?.kind === 'comment') setPendingTool(null); // composeur ouvert à ce point — outil consommé.
        }
        return;
      case 'fit-all':
        fitToContent(); // REQ-21 — équivalent Alt+1 de Miro via le cadrage existant (marge 8 %).
        return;
    }
  }

  /** REQ-13/INV-2 — « Déverrouiller tout » BOARD-WIDE : uniquement les verrous du pseudo courant
   *  (planUnlockAll pur), exécutés par le pipeline gardé existant (réservation E03/S1 + PATCH séquentiel
   *  « premier refus → arrêt » ; refus nommé toasté, refreshElements realigne). Les verrous d'autrui ne sont
   *  JAMAIS ciblés — construction du planner pur. Sans cible des nôtres : no-op silencieux (rien d'émis).
   *  Hors pile undo comme runBulkAction('unlock') existant (« les verrous hors matrice I/O »). */
  async function performUnlockAllBoardWide(): Promise<void> {
    if (bulkInFlightRef.current) return; // une seule séquence garde en vol à la fois — même garde que runBulkAction.
    const plan = planUnlockAll(elements, pseudo);
    if (plan.targets.length === 0) return;
    const decision = await reserveElements(plan.targets);
    if (decision.deniedNote) showToast(decision.deniedNote);
    bulkInFlightRef.current = true;
    try {
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      const targets = plan.targets.filter((id) => grantedSet.has(id));
      if (targets.length > 0) {
        const result = await commitBulkAction(targets, (id) => patchAndReplace(id, { lockLevel: 'none' }));
        // Note nommée des verrous d'autrui laissés intacts — seulement si la séquence a abouti
        // (calque ADV-2 : en cas de refus, le toast nommant poseur/motif reste dans le slot unique).
        if (result.ok && plan.foreignNote) showToast(plan.foreignNote);
      }
    } finally {
      releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
      bulkInFlightRef.current = false;
    }
  }

  /** REQ-03 / S4 : projection d'un armement (rail ou clavier) sur l'état du board — `hand` active le
   *  mode navigation en désarmant tout outil posant ; les autres armements quittent Hand sans jamais
   *  toucher la sélection (`select` = retour Sélection, comme Miro). */
  function armTool(tool: ArmableTool) {
    if (tool === 'hand') {
      setPendingTool(null);
      setHandMode(true);
      return;
    }
    // epic-cadre story 2 (REQ-01 gelé, revue quick F1) : l'armement Cadre N'ARME AUCUN cadre — il
    // ouvre uniquement le menu figé des neuf formats. Contrairement au sticky, PAS de miroir de
    // l'armement-nu ici : aucun chemin d'ouverture ne touche pendingTool ni handMode ; seul le choix
    // d'une tuile (armFrameFormat) arme — Échap/scrim préservent donc intégralement l'outil courant.
    if (tool === 'frame') { setFrameFormatsSignal((count) => count + 1); return; }
    setHandMode(false);
    setPendingTool(pendingToolFromArm(tool));
    // Story Pense-bête (REQ-10) : l'armement N — clavier comme segment rail (qui passe par onArm) —
    // arme sans couleur et ouvre le menu des 16 couleurs figées près du rail ; chaque swatch re-projette
    // ensuite l'armement AVEC sa couleur via armStickyWithColor.
    if (tool === 'sticky') setStickyPaletteSignal((count) => count + 1);
  }

  /** Story Pense-bête — swatch du menu figé cliqué : arme l'outil AVEC sa couleur ; le rail referme son
   *  popover lui-même. Aucune autre couche à fermer (même sort qu'un armement classique). */
  function armStickyWithColor(color: string) {
    setHandMode(false);
    setPendingTool({ kind: 'sticky', color });
  }

  /** epic-cadre story 2 — tuile de format du menu figé cliquée : arme l'outil Cadre AVEC le format
   *  choisi (projetage pur pendingToolFromFrameFormat, miroir de armStickyWithColor) ; le rail referme
   *  son popover lui-même. 'custom' garde exactement le geste libre de la story 1 au posage. */
  function armFrameFormat(format: FrameFormatId) {
    setHandMode(false);
    setPendingTool(pendingToolFromFrameFormat(format));
  }

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan au bouton central et à Espace maintenu ;
   *  le drag gauche sur le fond trace désormais le marquee REQ-01.
   *  Complément de parité Miro (2026-12-10, help.miro.com « souris ») : le clic droit + glisser —
   *  geste principal de pan à la souris dans Miro — est ajouté aux gestes existants ; il s'applique
   *  même depuis un élément et le menu contexte navigateur est avalé sur le canvas.
   *  REQ-03 (story cycle de vie des outils) : le mode Hand étend le geste gauche au pan, marquee écarté. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const targetEl = event.target instanceof Element ? event.target : null;
    // En édition texte (<input>/<textarea>), le clic droit garde le menu contexte natif navigateur.
    if (event.button === 2 && targetEl?.closest('input, textarea')) return;

    // Pan : clic droit glissé (parité Miro, REQ-04), bouton central, Espace maintenu ou mode Hand — moteur PAN-1 inchangé.
    // Un clic droit SANS glissement sur un post-it, texte ou forme ouvre son menu ⋮ au curseur au relâcher.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && (spacePan || handMode))) {
      event.preventDefault();
      const rightClickElementId =
        event.button === 2
          ? (targetEl?.closest<HTMLElement>(RIGHT_CLICK_CTX_ELEMENT_SELECTOR)?.dataset.elementId ?? null)
          : null;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        button: event.button,
        moved: event.button !== 2,
        rightClickElementId,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      if (event.button !== 2) setDragging(true);
      return;
    }
    // Clic dans le fond du canvas = geste de sélection (marquee / vidage) : le latch de masquage par pan
    // se réinitialise ici — jamais en fin de pan, uniquement sur un nouveau geste de sélection.
    setChromeHiddenByPan(false);
    setOpenCtxRequest(null);
    if (event.button !== 0) return;

    // Outil armé (Texte/Formes) : le clic pose l'élément et CONSOMME l'outil — retour Sélection au
    // posage, « one-time use » de la doc officielle Miro (REQ-01 ; renégociation demandeur 2026-12-11
    // qui annule la persistance S4 REQ-10). Le commentaire E03 garde sa consommation à la source (composeur).
    const tool = pendingTool;
    if (tool) {
      if (tool.kind === 'comment') { setCommentDraft(pointerWorld(event)); setOpenThreadId(null); setPendingTool(null); return; }
      // Story Pense-bête (REQ-10) : pose AU CLIC (pas de tracé drag en v1), depuis le fond comme depuis
      // un élément ; consommation synchrone pareille en succès et en refus serveur (INV-2).
      if (tool.kind === 'sticky') {
        if (!tool.color) { setStickyPaletteSignal((count) => count + 1); return; } // armé sans couleur : le menu figé revient, rien n'est posé.
        setPendingTool(pendingToolAfterPlacement(tool));
        void placeStickyAt(pointerWorld(event), tool.color);
        return;
      }
      // epic-import-tableau-miro S1 (REQ-01) — le TABLEAU armé se pose AU CLIC comme le sticky : consommation
      // synchrone pareille en succès et en refus serveur ; pas de tracé drag en S1.
      if (tool.kind === 'table') {
        setPendingTool(pendingToolAfterPlacement(tool));
        void placeTableAt(pointerWorld(event));
        return;
      }
      // REQ-06 — une forme armée SE TRACE au drag : l'enfoncement ouvre le geste, la consommation
      // pendingToolAfterPlacement n'a lieu QU'AU RELÂCHER (geste tracé OU clic seul ≤ seuil) ;
      // pas de marquee pendant un geste qui posera une forme. epic-cadre : le cadre armé réutilise ce
      // même geste (seuil E02 partagé — glissé ≤ 4 px traité en simple clic au relâcher).
      if (tool.kind === 'shape' || tool.kind === 'frame') {
        const world = pointerWorld(event);
        shapeTraceRef.current = {
          pointerId: event.pointerId,
          startClientX: event.clientX,
          startClientY: event.clientY,
          startWX: world.x,
          startWY: world.y,
          kind: tool.kind === 'frame' ? 'frame' : tool.shape,
          moved: false,
        };
        setTraceRect(null);
        event.currentTarget.setPointerCapture(event.pointerId);
        return; // ni pose ici, ni marquee — le relâcher tranche (REQ-06/REQ-07)
      }
      setPendingTool(pendingToolAfterPlacement(tool));
      void placeTextAt(pointerWorld(event));
      return; // pas de marquee au clic de posage
    }

    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
    const world = pointerWorld(event);
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWX: world.x,
      startWY: world.y,
      moved: false,
    };
    setMarqueeRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    // E03/S2 (REQ-10a) : le pointeur monde est émis AVANT les branches pan/marquee — coalescé en rAF,
    // gated par la garde delta pure ; il porte aussi pendant un drag d'élément (capture, bulle intacte).
    emitCursorPoint(event);

    // Story Pense-bête (REQ-10) — mini post-it qui suit le pointeur : PEINTURE DIRECTE via ref dans le
    // calque écran hors .world (taille fixe quel que soit le zoom — même doctrine que les curseurs
    // distants S2, aucun re-render par frame). Le nœud n'existe que sticky armé AVEC couleur choisie.
    const previewNode = stickyPreviewRef.current;
    if (previewNode && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      previewNode.style.transform = `translate(${event.clientX - rect.left + CURSOR_STICKY_OFFSET_PX}px, ${event.clientY - rect.top + CURSOR_STICKY_OFFSET_PX}px)`;
    }

    // REQ-06 — tracé au drag d'une forme armée : prévisualisation live à la taille du geste sur le
    // calque monde dédié ; sous le seuil anti-clic parasite rien n'est peint (clic seul → REQ-07).
    const trace = shapeTraceRef.current;
    if (trace && trace.pointerId === event.pointerId) {
      const movedPx = Math.abs(event.clientX - trace.startClientX) + Math.abs(event.clientY - trace.startClientY);
      if (movedPx > MARQUEE_THRESHOLD_PX) trace.moved = true;
      // epic-cadre story 2 — un format fixe ne prévisualise JAMAIS le rect du geste : la pose se fait
      // tel quel au relâcher ; seul Personnalisé/nu (story 1) dessine sa taille en live. Le seuil E02
      // continue de tourner à l'identique pour Personnalisé (clic-vs-geste partagé).
      const fixedFrame = trace.kind === 'frame' && pendingTool?.kind === 'frame' ? frameFormatSize(pendingTool.format) : null;
      if (trace.moved && !fixedFrame) setTraceRect({ ...normalizeRect({ x: trace.startWX, y: trace.startWY }, pointerWorld(event)), kind: trace.kind });
      return;
    }

    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      if (drag.button === 2 && !drag.moved) {
        const movedPx = Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY);
        if (movedPx <= MARQUEE_THRESHOLD_PX) return;
        drag.moved = true;
        setDragging(true);
      }
      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyViewport();
      // Pan GLISSÉ : chrome caché et latché jusqu'au prochain geste de sélection (recette demandeur
      // 2026-12-13). Pose par mouvement réel — un clic droit sans glissement ne masque rien ; l'appel est
      // no-op au-delà du premier frame (React bail-out sur valeur identique, pas de re-render au geste).
      setChromeHiddenByPan(true);
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
    if (marquee.moved) {
      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
    }
  }

  /** Relâcher fond : pan terminé ; tracé de forme posé et consommé (REQ-06), ou marquee capturé
   *  (REQ-02) ou clic simple = vidage. */
  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
    const finishedDrag = dragRef.current;
    if (finishedDrag?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
      const finalMovedPx = Math.abs(event.clientX - finishedDrag.startX) + Math.abs(event.clientY - finishedDrag.startY);
      // Clic droit SIMPLE : soit le menu ⋮ du post-it/texte/forme ancré au curseur,
      // soit le menu de parité Miro du board ancré sous le curseur hors de ces éléments (REQ-01).
      if (finishedDrag.button === 2 && !finishedDrag.moved && finalMovedPx <= MARQUEE_THRESHOLD_PX) {
        const elementId = finishedDrag.rightClickElementId;
        if (!elementId) {
          openBoardContextMenu(event.clientX, event.clientY);
        } else {
          openElementContextMenu(elementId, event.clientX, event.clientY);
        }
      }
    }

    // REQ-06/REQ-07 — fin d'un tracé de forme : pose à la taille du geste et retour Sélection,
    // ou clic seul ≤ seuil traité au sens REQ-07 (taille par défaut Miro, jamais le marquee).
    const trace = shapeTraceRef.current;
    if (trace && trace.pointerId === event.pointerId) {
      shapeTraceRef.current = null;
      setTraceRect(null);
      // Consommation au RELÂCHER du geste posant — même règle pendingToolAfterPlacement que le
      // posage synchrone ; la sélection n'est jamais vidée par un geste de tracé.
      const armed = pendingTool?.kind === 'shape' || pendingTool?.kind === 'frame' ? pendingTool : null;
      setPendingTool(pendingToolAfterPlacement(armed));
      if (trace.kind === 'frame') {
        // epic-cadre story 2 (REQ-04/REQ-05) — format fixe armé : posage TEL QUEL aux dimensions
        // exactes du format, au point déposé comme au clic simple (coin haut-gauche = point), jamais
        // tracé en taille libre. Personnalisé / nu : geste story 1 EXACTEMENT intact — rectangle
        // tracé normalisé au relâcher > seuil, gabarit standard au clic seul ≤ seuil E02 partagé.
        const fixedSize = frameFormatSize(armed?.kind === 'frame' ? armed.format : undefined);
        // epic-cadre story 5 (REQ-16) — Ctrl maintenu au relâcher : pose par simple superposition,
        // aucun rattachement du posé ni des frames couvertes.
        if (fixedSize) {
          void placeFrameAt(pointerWorld(event), fixedSize, event.ctrlKey);
        } else if (trace.moved) {
          // epic-cadre REQ-05 — cadre au rectangle tracé NORMALISÉ, même règle que les formes.
          const traced = normalizeRect({ x: trace.startWX, y: trace.startWY }, pointerWorld(event));
          void placeFrameAt({ x: traced.x, y: traced.y }, traced, event.ctrlKey);
        } else {
          void placeFrameAt(pointerWorld(event), undefined, event.ctrlKey);
        }
      } else if (trace.moved) {
        // Position ET taille du rectangle NORMALISÉ : pour un drag vers le haut/gauche l'aperçu
        // trace depuis le coin minimal — poser au point d'enfoncement brut décalait la forme hors de
        // la zone tracée (revue indépendante quick, finding 1).
        const traced = normalizeRect({ x: trace.startWX, y: trace.startWY }, pointerWorld(event));
        void placeShapeAt({ x: traced.x, y: traced.y }, trace.kind as ShapeKind, traced);
      } else {
        void placeShapeAt(pointerWorld(event), (armed?.kind === 'shape' ? armed.shape : trace.kind) as ShapeKind);
      }
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarqueeRect(null);

    if (!marquee.moved) {
      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
      return;
    }
    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
  }

  /** Geste fond interrompu (perte de focus, geste système, perte de capture pointeur — branché
   *  aussi sur lostpointercapture ; no-op après un relâcher normal) : rien n'est capturé ni pan négligé.
   *  Sans ce câblage un drag/marquee collait après une perte de capture sans pointercancel (menu
   *  contextuel…) — revue ADV-12/EDGE-8. */
  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
    // Geste de tracé interrompu : rien n'est posé, l'outil armé reste armé (jamais d'outil fantôme).
    if (shapeTraceRef.current?.pointerId === event.pointerId) {
      shapeTraceRef.current = null;
      setTraceRect(null);
    }
    if (marqueeRef.current?.pointerId === event.pointerId) {
      marqueeRef.current = null;
      setMarqueeRect(null);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool || spacePan || handMode) return; // pan armé (Espace ou mode Hand REQ-03), jamais un texte fantôme créé au double-clic (revue EDGE-6)
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (clic droit,
    // bouton central, Espace maintenu ou mode Hand REQ-03) — l'évènement doit remonter au conteneur
    // sans être avalé (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && (spacePan || handMode))) return;
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;
    // Clic sur un élément = nouveau geste de sélection canvas → le latch de masquage par pan se relâche et
    // la pilule revient (recette demandeur 2026-12-13) — comme Miro, c'est LE clic qui les fait revenir.
    setChromeHiddenByPan(false);
    setOpenCtxRequest(null);

    // Outil armé : clic sur un élément = posage quand même ; l'outil armé prime toujours sur la
    // bascule Maj+clic, y compris avec Maj maintenue. REQ-01 (renégociation demandeur 2026-12-11,
    // « one-time use » Miro) : l'outil est CONSOMMÉ au posage — retour Sélection immédiat ; la
    // consommation synchrone couvre aussi le refus serveur toasté INV-2. Le commentaire E03 est
    // consommé à sa source (composeur), comme livré.
    const tool = pendingTool;
    if (tool) {
      // E03/S3 : l'outil Commentaire armé prime aussi SUR un élément — le composeur s'ouvre à la
      // position monde du clic, comme le posage texte/forme depuis un bloc.
      if (tool.kind === 'comment') { setCommentDraft(pointerWorld(event)); setOpenThreadId(null); setPendingTool(null); return; }
      // Story Pense-bête (REQ-10) — même pose AU CLIC depuis un élément ; armé sans couleur → menu.
      if (tool.kind === 'sticky') {
        if (!tool.color) { setStickyPaletteSignal((count) => count + 1); return; }
        setPendingTool(pendingToolAfterPlacement(tool));
        void placeStickyAt(pointerWorld(event), tool.color);
        return;
      }
      setPendingTool(pendingToolAfterPlacement(tool));
      // epic-cadre : depuis un élément, le cadre armé se pose AU CLIC comme la forme y est posée
      // (le tracé drag vit sur le fond) — même consommation à la source. story 2 : format fixe armé →
      // dimensions EXACTES du format au point cliqué ; Personnalisé/nu → gabarit standard story 1.
      // epic-import-tableau-miro S1 : le tableau armé se pose AU CLIC depuis un élément comme depuis le fond.
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else if (tool.kind === 'shape') void placeShapeAt(pointerWorld(event), tool.shape);
      else if (tool.kind === 'table') void placeTableAt(pointerWorld(event));
      // epic-cadre story 5 (REQ-16) — Ctrl maintenu pendant la pose : superposition pure du cadre.
      else void placeFrameAt(pointerWorld(event), frameFormatSize(tool.format) ?? undefined, event.ctrlKey);
      return;
    }

    // En cours de saisie : le caret doit vivre sans drag — et un Maj+clic dans la zone texte ne
    // doit pas retirer l'élément édité de la sélection (revue ADV-4/EDGE-2).
    if (editingId === el.id) return;
    // epic-import-tableau-miro S1 — même doctrine pendant l'édition d'une cellule de tableau : le caret vit
    // sans drag, et un clic dans l'élément édité ne déclenche aucun geste groupe.
    if (editingCell !== null && editingCell.id === el.id) return;

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const picked = new Set(selectedIds.has(el.id) ? selectedIds : [el.id]);
    // epic-cadre story 3 (REQ-10) — PORTAGE du cadre : un cadre sélectionné étend ses cibles à ses membres
    // déclarés via la pure withFrameMembers AVANT planGroupDrag — réservation, preview drag.* et rollback
    // existants couvrent alors le bloc sans nouveau chemin ; pointeurs fantômes ignorés (REQ-11). La
    // sélection devient le bloc entier comme Miro (OKR-2 « déplacer d'un bloc »).
    const idsToMove = Array.from(
      withFrameMembers(
        elements.map((candidate) => ({
          id: candidate.id,
          type: candidate.type,
          frameId: typeof candidate.payload.frameId === 'string' ? candidate.payload.frameId : null,
        })),
        picked,
      ),
    );
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
    // jamais un échec silencieux ; la sélection reste autorisée.
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour déplacer ou éditer.`,
      );
      return;
    }

    // Drag groupé : partition déverrouillés/verrous + toast nommé agrégé dans le pur planGroupDrag()
    // (décision demandeur 2026-12-08 ; testable hors DOM — revue VG-3). Positions de départ rondies
    // ici : « positions monde entières » tenue même après un posage à coordonnées flottantes
    // (REQ-04, revue ADV-7/EDGE-11).
    const plan = planGroupDrag(elements, new Set(idsToMove));
    if (plan.moving.length === 0) return;

    const world = pointerWorld(event);
    event.currentTarget.setPointerCapture(event.pointerId);

    // E03/S1 (REQ-03 / INV-1a) : le lot des éléments déverrouillés du geste est réservé AVANT toute
    // mutation — les moves locaux ne démarrent que sur accord. Refus : geste réduit au sous-ensemble
    // accordé ou annulé, toast nommé émis ici via deniedNote (REQ-05), jamais d'échec muet.
    const pending = { pointerId: event.pointerId, world };
    pendingGestureRef.current = pending;
    void reserveElements(plan.moving.map((entry) => entry.id)).then((decision) => {
      if (pendingGestureRef.current !== pending) {
        // Geste clos avant la réponse (up/cancel/Échap) : rien ne démarre, le peu accordé est libéré.
        releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
        return;
      }
      if (decision.deniedNote) showToast(decision.deniedNote);
      pendingGestureRef.current = null;
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      const entries = plan.moving.filter((entry) => grantedSet.has(entry.id));
      if (entries.length === 0 || decision.kind !== 'proceed') return; // annulé — toast nommé déjà parti.
      wsLastSentRef.current = new Map();
      wsStartedRef.current = false;
      groupDragRef.current = { pointerId: pending.pointerId, startWX: pending.world.x, startWY: pending.world.y, entries, lastDx: 0, lastDy: 0, lockNote: plan.lockNote, warned: false, nestOriginId: el.type === 'frame' ? el.id : null };
    });
  }

  /** REQ-25 (v1) — Tab-sur-élément-canvas = sélection de cet élément seul.
   *  `:focus-visible` tranche clavier vs souris : un clic (même Maj+clic bascule, même drag d'un
   *  ensemble déjà sélectionné) ne doit JAMAIS remplacer la sélection par l'élément cliqué —
   *  seuls les foyers au clavier (Tab) déclenchent la sélection. L'édition et l'outil armé ne sont
   *  ni ouverts ni consommés par le focus lui-même. */
  function onElementFocusSelect(event: React.FocusEvent<HTMLDivElement>, el: BoardElement) {
    try {
      if (!event.currentTarget.matches(':focus-visible')) return; // foyer souris : sélection intacte (REQ-03/REQ-04)
    } catch {
      /* Navigateur sans selector :focus-visible — repli : le focus clavier sélectionne quand même. */
    }
    setSelectedIds(new Set([el.id]));
  }

  /** Story smart-guides — mémoïsation DES SEULES mesures DOM des éléments sans dimensions stockées
   *  (blocs texte posés via placeTextAt : w/h null à la pose), indexée par id et remplie à la PREMIÈRE
   *  mesure : le chemin pointermove (union du geste + cibles) recompute géométrie et guidelines par
   *  mouvement — sans ce cache chaque move relançait querySelector+offsetWidth/Height sur tous les
   *  éléments null-dimension, ce que la doctrine peinture GPU exclut. Les w/h STOCKÉS restent lus en
   *  direct à chaque fois (payload live : aucune perte de fraîcheur) ; un élément non encore monté n'est
   *  JAMAIS mis en cache avec une mesure zéro — il sera mesuré au move suivant. */
  const worldSizeCacheRef = useRef(new Map<string, { w: number; h: number }>());

  /** Taille monde d'un élément pour le chemin smart-guides : miroir EXACT de elementWorldBox (même
   *  repli DOM quand w/h stockés sont null) — à la différence près que la mesure est mémorisée par id.
   *  Réservé au drag groupé ; les autres chemins (marquee, cadrages zoom) gardent elementWorldBox. */
  function measuredSize(el: BoardElement): { w: number; h: number } {
    if (el.w != null && el.h != null) return { w: el.w, h: el.h }; // payload live — zéro DOM.
    const cached = worldSizeCacheRef.current.get(el.id);
    if (cached) return { w: el.w ?? cached.w, h: el.h ?? cached.h };
    const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
    if (!node) return { w: el.w ?? 0, h: el.h ?? 0 }; // pas monté : pas de cache zéro définitif.
    const measured = { w: node.offsetWidth, h: node.offsetHeight };
    worldSizeCacheRef.current.set(el.id, measured);
    return { w: el.w ?? measured.w, h: el.h ?? measured.h };
  }

  /** Story smart-guides — boîte UNION du geste depuis les positions de départ RONDIES de la ref
   *  (`startX/startY` + largeurs/hauteurs résolues ; l'état `elements` est déjà décalé pendant le
   *  geste, ses x/y ne sont donc jamais lus ici). C'est cette boîte — pas élément par élément — que
   *  planSmartDrag aimante (EDGE-GROUP : même delta pour tous, sémantique stories 3–5 inchangée) ;
   *  les membres verrous n'y figurent déjà pas (planGroupDrag les exclut des `moving`). */
  function gestureUnionBox(drag: GroupDragState): Rect | null {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const entry of drag.entries) {
      const el = elements.find((candidate) => candidate.id === entry.id);
      if (!el) continue; // ceinturon : élément supprimé en plein geste.
      const size = measuredSize(el); // w/h mémorisés par id — pas de mesure DOM à chaque move ; la position vient des starts ronds de la ref (F4).
      minX = Math.min(minX, entry.startX);
      minY = Math.min(minY, entry.startY);
      maxX = Math.max(maxX, entry.startX + size.w);
      maxY = Math.max(maxY, entry.startY + size.h);
    }
    return Number.isFinite(minX) ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : null;
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const rawDx = Math.round(world.x - drag.startWX);
    const rawDy = Math.round(world.y - drag.startWY);
    // Story smart-guides (REQ-01..REQ-08) — AIMANTATION depuis le delta BRUT, point d'injection
    // unique : les dx/dy aimantés partent dans la ref du geste, donc preview setElements, broadcast
    // WS drag.* et commit E02 / settleFrameDrop suivent SANS toucher au moteur (commitGroupDrag et la
    // politique Q1a inchangés — REQ-06). Seuil monde = 8 px écran ÷ échelle viewport courante
    // (EDGE-ZOOM : même seuil visuel à tout zoom/pan) ; cibles = tous les éléments hors ids du geste,
    // verrous compris en tant que GUIDES (REQ-05 — ils restent immobiles, planGroupDrag inchangé).
    const unionBox = gestureUnionBox(drag);
    if (!unionBox) return; // ceinturon : un geste actif porte toujours au moins une cible déverrouillée.
    // Cibles : x/y live lus tels quels ; w/h via measuredSize (cache par id — zéro DOM au-delà de la
    // première mesure des éléments null-dimension). Les ids du geste seront exclus dans le module.
    // « Aligner sur le quadrillage » (menu clic droit, REQ-17) : delta quantifié pour caler le bord UNION
    // sur la maille monde 28 px — injecté AVANT l'aimantation smart-guides, donc aperçu live, broadcast WS
    // et commit suivent sans toucher au moteur (commitGroupDrag inchangé).
    const aligned = boardPrefs.snap ? snapGroupDelta(unionBox, rawDx, rawDy) : { dx: rawDx, dy: rawDy };
    const snap = planSmartDrag(
      unionBox,
      aligned.dx,
      aligned.dy,
      elements.map((el) => ({ id: el.id, x: el.x, y: el.y, ...measuredSize(el) })),
      SMART_GUIDE_SNAP_PX / vpRef.current.scale,
      new Set(drag.entries.map((entry) => entry.id)), // ids du geste exclus des cibles — jamais de cible vers soi (EDGE-GROUP).
    );
    const dx = snap.dx;
    const dy = snap.dy;
    if (dx === drag.lastDx && dy === drag.lastDy) return; // delta AIMANTÉ inchangé : aucun re-render utile (revue ADV-12 transposée — le jitter dans la guide reste silencieux)
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    setGuideLines(snap.guides); // calque monde des guidelines ; vidé à tous les chemins de fin de geste (REQ-04).
    if (!drag.warned && drag.lockNote !== null && (dx !== 0 || dy !== 0)) {
      showToast(drag.lockNote); // premier mouvement confirmé : le toast nommé des verrous part ici
      drag.warned = true;
    }
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );

    // E03/S1 (REQ-07a) : chaque frame animée AVEC mouvement émet son delta depuis l'envoi précédent —
    // une frame sans movement n'émet rien. La persistance, elle, passe exclusivement par les PATCH.
    const next = drag.entries.map((entry) => ({ id: entry.id, x: entry.startX + dx, y: entry.startY + dy }));
    const moves = diffPositions(wsLastSentRef.current, next);
    if (moves.length > 0) {
      sendWs(wsStartedRef.current ? 'drag.move' : 'drag.start', { moves });
      wsStartedRef.current = true;
      wsLastSentRef.current = snapshotPositions(next);
    }
  }

  /** Remet les éléments donnés à leurs positions de départ (rollback local, jamais réseau-dépendant — F3).
   *  Reçoit également la queue d'entrées non persistées après un échec de commit (revue ADV-1). */
  function restoreElements(entries: ReadonlyArray<DragEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
      }),
    );
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    // Geste clos pendant la réservation en vol : il ne démarrera pas (l'asynchrone libère ce qu'il
    // aura accordé) — sans ce garde, un relâcher rapide laisserait une réservation pendante.
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null;
      return;
    }
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    setGuideLines([]); // REQ-04 — TOUTES les guidelines tombent au relâcher, quel que soit le delta : garde zéro-delta comme chemin de commit sont couverts par ce point unique.
    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
    // pas dans l'état React (F4).
    // Contrat E03/S1 : le geste se termine sur la socket AVANT le commit REST — les receveurs
    // effacent leur prévisualisation, puis la vérité serveur arrive par resource.changed par PATCH.
    // Émis AVANT la garde zéro-delta aussi : un drag parti et revenu à l'origine a émis des frames
    // qui méritent leur fin — sans elle les receveurs pendent jusqu'à l'expiration 3 s (REQ-08b).
    if (wsStartedRef.current) {
      const finalMoves = drag.entries.map((entry) => ({ id: entry.id, x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy }));
      sendWs('drag.end', { moves: finalMoves });
    }
    wsStartedRef.current = false;

    if (drag.lastDx === 0 && drag.lastDy === 0) {
      restoreElements(drag.entries);
      releaseElements(drag.entries.map((entry) => entry.id));
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; politique
    // « premier refus → arrêt » testable hors DOM via le pur commitGroupDrag() (revue VG-2).
    // Persistance partielle assumée en cas d'échec intermédiaire — décision demandeur 2026-12-09 (Q1a) :
    // les éléments déjà patchés gardent leur nouvelle position, refreshElements() realigne l'affichage.
    try {
      const result = await commitGroupDrag(drag.entries, drag.lastDx, drag.lastDy, (id, position) => patchAndReplace(id, position));
      // REQ-06 — UN geste de déplacement groupe : les patches avant⇄après des éléments RÉELLEMENT
      // persistés (préfixe « premier refus → arrêt » en cas d'échec partiel — le repli local ELN-1/F3
      // ci-dessous remet les autres à leur position, ils n'ont rien à annuler).
      {
        const persistedEntries = result.ok ? drag.entries : drag.entries.slice(0, result.persisted);
        recordPatchGesture(persistedEntries.map((entry) => ({
          id: entry.id,
          before: { x: entry.startX, y: entry.startY },
          after: { x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy },
        })));
      }
      if (!result.ok) {
        // Repli ELN-1/F3 hors ligne : tout élément JAMAIS parvenu au serveur reprend visuellement sa
        // position de départ — refreshElements() ne peut pas realigner sans réseau ; sans ce repli local
        // l'écran afficherait des positions non persistées jusqu'au rechargement (revue ADV-1/EDGE-10/VG-5).
        restoreElements(drag.entries.slice(result.persisted));
      } else if (drag.nestOriginId !== null) {
        // epic-cadre story 5 — décision d'imbrication au relâcher du portage d'un cadre : UN SEUL PATCH
        // dans la fenêtre de réservation (avant libération), refus nommé toasté. Commits de position en
        // échec : la décision est écartée — refreshElements() realigne déjà l'état sur le serveur.
        await settleFrameDrop(drag, event.ctrlKey);
      }
    } finally {
      // Libération après commit : la réservation tient pendant toute la persistance, puis tombe.
      releaseElements(drag.entries.map((entry) => entry.id));
      wsLastSentRef.current = new Map();
    }
  }

  /** epic-cadre story 5 (REQ-15/REQ-16, décision demandeur 2026-12-12 option B) — relâcher d'un portage
   *  DONT L'ORIGINE est un cadre : sur sa boîte finale arrondie et hors Ctrl, soit re-rattachement vers
   *  la cible contenante la plus profonde (planFrameNestTarget ; ids du geste exclus — jamais de cible
   *  vers soi ou ses descendants), soit DÉTACHEMENT {payload:{frameId:null}} quand le parent GÉOMÉTRIQUE
   *  actuel ne contient plus entièrement la boîte finale. Ctrl maintenu : ni pose ni levée de frameId.
   *  Pas de parent = aucun PATCH ; descendants non affectés par un détachement (leurs pointeurs suivent).
   *  Refus serveur nommé → toast E02 + refreshElements() realigne — le mutateur patchAndReplace porte déjà
   *  ces deux replis. */
  async function settleFrameDrop(drag: GroupDragState, ctrlKey: boolean) {
    if (ctrlKey || drag.nestOriginId === null) return; // REQ-16 / matrice EDGE_CASE — Ctrl : geste neutre.
    const origin = elements.find((el) => el.id === drag.nestOriginId);
    if (!origin || origin.type !== 'frame') return;
    const entry = drag.entries.find((candidate) => candidate.id === origin.id);
    if (!entry) return; // ceinturon : l'origine est toujours une cible déverrouillée du geste.
    // Boîte finale depuis la ref du geste (doctrine F4 — jamais dans l'état React), dimensions du cadre.
    const box: Rect = { x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy, w: elementWorldBox(origin).w, h: elementWorldBox(origin).h };
    const currentParentId = typeof origin.payload.frameId === 'string' ? origin.payload.frameId : null;
    const target = planFrameNestTarget(
      elements.map((candidate) => ({
        ...elementWorldBox(candidate),
        type: candidate.type,
        frameId: typeof candidate.payload.frameId === 'string' ? candidate.payload.frameId : null,
        lockLevel: candidate.lockLevel,
      })),
      box,
      { excludeIds: new Set(drag.entries.map((candidate) => candidate.id)), ctrlKey },
    );
    if (target && target !== currentParentId) {
      await patchAndReplace(origin.id, { payload: { frameId: target } }); // re-rattachement — UN seul PATCH.
      return;
    }
    if (!target && currentParentId !== null) {
      const parent = elements.find((el) => el.id === currentParentId);
      // Détachement automatique au glisser-sortir : le parent géométrique ne contient plus ENTIÈREMENT
      // la boîte finale arrondie. Un parent fantôme (supprimé entre-temps) détache aussi proprement.
      if (!parent || !rectFullyContains(elementWorldBox(parent), box)) {
        await patchAndReplace(origin.id, { payload: { frameId: null } });
      }
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null; // réservation en vol : l'asynchrone libère ce qu'il accordera.
      return;
    }
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    setGuideLines([]); // REQ-04 — geste annulé : aucune guideline ne survit au pointeur.
    restoreElements(drag.entries);
    releaseElements(drag.entries.map((entry) => entry.id));
  }

  // ---------- Redimensionnement par poignées de coin (story-redimensionnement-elements, REQ-01..REQ-06) ----------
  // Chemin jumeau du drag groupé : mêmes maths pures dans selection.ts (planGroupResize /
  // computeResizeFrame / commitGroupResize), même réservation WS avant toute mutation (E03/S1),
  // mêmes replis ELN-1/F3. Pas de frames drag.* émises pendant le geste : le protocole présence ne
  // porte que des positions — la vérité des dimensions arrive par resource.changed au PATCH.

  /** Sources shapes/images/pense-bêtes/émojis/CADRES de la sélection avec boîtes monde RÉSOLUES
   *  (elementWorldBox : repli DOM mesuré quand w/h stockés sont null) — le pur ne connaît que des
   *  nombres. L'émoji suit shape/image au ratio LIBRE ; seul sticky garde son carré verrouillé ;
   *  le cadre rejoint au ratio libre comme l'image (epic-cadre story 4, REQ-12). CONTRAT gelé :
   *  ce chemin n'étend JAMAIS via withFrameMembers — redimensionner un cadre ne touche QUE son
   *  rectangle, ses membres restent en place avec leurs pointeurs frameId intacts (« resize ≠
   *  portage », INV-C1/C2 ; l'expansion membres reste propre au drag groupé story 3). */
  function resizePlanSources(): ResizePlanSource[] {
    // epic-import-tableau-miro S1 INV-B1 — les TABLES rejoignent l'ensemble redimensionnable au ratio libre
    // comme les formes (matrice re-renderée à la nouvelle taille ; la grille vit en 100 % du conteneur).
    return elements
      .filter((el) => selectedIds.has(el.id) && (el.type === 'shape' || el.type === 'image' || el.type === 'sticky' || el.type === 'emoji' || el.type === 'frame' || el.type === 'table'))
      .map((el) => {
        const box = elementWorldBox(el);
        return { ...el, w: box.w, h: box.h };
      });
  }

  /** Remet les éléments donnés à leur géométrie de départ (rollback local jamais réseau-dépendant —
   *  miroir restoreElements du drag, F3). */
  function restoreResizedEntries(entries: ReadonlyArray<ResizeEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY, w: entry.startW, h: entry.startH } : el;
      }),
    );
  }

  function onResizeHandlePointerDown(event: React.PointerEvent<HTMLDivElement>, corner: ResizeCorner) {
    // Pan prioritaire depuis une poignée comme depuis un élément (garde ADV-2/EDGE-1 transposée) :
    // clic droit / bouton central / Espace+drag ou mode Hand laissent l'évènement remonter au conteneur.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && (spacePan || handMode))) return;
    event.stopPropagation(); // jamais de marquee/drag déclenchés depuis une poignée
    if (!event.isPrimary || event.button !== 0) return;
    if (pendingTool) return; // ceinturon : l'outil armé prime toujours — le calque n'est même pas monté.

    const plan = planGroupResize(resizePlanSources(), selectedIds);
    if (plan.entries.length === 0) return; // sélection sans shape/image/sticky/émoji/cadre déverrouillé — rien à redimensionner.

    const world = pointerWorld(event);
    event.currentTarget.setPointerCapture(event.pointerId);

    // E03/S1 (REQ-03 / INV-1a) : réservation du lot AVANT toute mutation locale, même flux que le
    // drag groupé — refus nommé → geste annulé ou réduit au sous-ensemble accordé, jamais muet.
    const pending = { pointerId: event.pointerId, world };
    pendingGestureRef.current = pending;
    void reserveElements(plan.entries.map((entry) => entry.id)).then((decision) => {
      if (pendingGestureRef.current !== pending) {
        // Geste clos avant la réponse : rien ne démarre, le peu accordé est libéré.
        releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
        return;
      }
      if (decision.deniedNote) showToast(decision.deniedNote);
      pendingGestureRef.current = null;
      if (decision.kind !== 'proceed') return; // annulé — toast nommé déjà parti.
      const grantedSet = new Set(decision.grantedIds);
      const entries = plan.entries.filter((entry) => grantedSet.has(entry.id));
      if (entries.length === 0) return;
      groupResizeRef.current = {
        pointerId: pending.pointerId,
        corner,
        entries,
        lockNote: plan.lockNote,
        warned: false,
        lastFrame: null,
        startKey: resizeFrameKey(computeResizeFrame(entries, corner, world, false)),
        lastKey: '',
      };
    });
  }

  function onResizeHandlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const state = groupResizeRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    // Pas de stopPropagation : l'évènement remonte au conteneur qui émet le pointeur distant (REQ-10a).
    const world = pointerWorld(event);
    // Alt lu sur l'évènement courant : les proportions se verrouillent/déverrouillent en plein geste.
    const frame = computeResizeFrame(state.entries, state.corner, world, event.altKey);
    const key = resizeFrameKey(frame);
    if (key === state.lastKey) return; // géométrie live inchangée : aucun re-render utile.
    state.lastKey = key;
    // Mouvement confirmé = géométrie distincte de celle du départ ; revenir à l'origine REPEINT la
    // géométrie d'origine (l'écran ne peut jamais rester sur une taille intermédiaire non persistée —
    // le relâcher sans changement net saute alors le PATCH, garde lastKey===startKey côté up).
    const moved = key !== state.startKey;
    if (moved && !state.warned && state.lockNote !== null) {
      showToast(state.lockNote); // premier mouvement confirmé : toast nommé des verrous laissés en place.
      state.warned = true;
    }
    state.lastFrame = frame; // source fiable au relâcher, y compris après un pointercancel (miroir F4).
    const painted = new Map(frame.map((entry) => [entry.id, entry]));
    setElements((list) =>
      list.map((el) => {
        const next = painted.get(el.id);
        return next ? { ...el, x: next.x, y: next.y, w: next.w, h: next.h } : el;
      }),
    );
  }

  function onResizeHandlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    // Geste clos pendant la réservation en vol : il ne démarrera pas (l'asynchrone libère ce qu'il accordera).
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null;
      return;
    }
    const state = groupResizeRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    groupResizeRef.current = null;

    // Aucun mouvement confirmé (ou revenu à l'origine) : rien n'a été muté ni persisté — la réservation tombe proprement.
    if (!state.lastFrame || state.lastKey === state.startKey) {
      releaseElements(state.entries.map((entry) => entry.id));
      return;
    }

    // REQ-04 / ELN-1 : un patch {x,y,w,h} par élément via le chemin existant (patchAndReplace : refus
    // serveur → toast nommé tel quel + refreshElements()). Politique « premier refus → arrêt » testable
    // hors DOM dans commitGroupResize ; repli local du préfixe jamais persisté si coupure réseau.
    void (async () => {
      try {
        const result = await commitGroupResize(state.lastFrame!, (id, geometry) => patchAndReplace(id, geometry));
        // REQ-06 — UN geste de redimensionnement groupe ; géométries avant⇄après des éléments
        // réellement persistés (même préfixe Q1a que le drag ; ordre frames == état.entries).
        const finalFrame = state.lastFrame!;
        const persistedFrames = result.ok ? finalFrame : finalFrame.slice(0, result.persisted);
        const geometryPairs: Array<{ id: string; before: HistoryPatch; after: HistoryPatch }> = [];
        for (const frame of persistedFrames) {
          const start = state.entries.find((entry) => entry.id === frame.id); // ordre frames == état.entries ; ceinturon sinon.
          if (!start) continue;
          geometryPairs.push({
            id: frame.id,
            before: { x: start.startX, y: start.startY, w: start.startW, h: start.startH },
            after: { x: frame.x, y: frame.y, w: frame.w, h: frame.h },
          });
        }
        recordPatchGesture(geometryPairs);
        if (!result.ok) {
          // Repli ELN-1/F3 hors ligne : les éléments JAMAIS parvenus au serveur reprennent visuellement
          // leur géométrie de départ — sans ce repli l'écran afficherait des tailles non persistées.
          restoreResizedEntries(state.entries.slice(result.persisted));
        }
      } finally {
        releaseElements(state.entries.map((entry) => entry.id));
      }
    })();
  }

  /** Geste interrompu (perte de focus, geste système, perte de capture — même câblage que le drag). */
  function cancelGroupResizeGesture(event: React.PointerEvent<HTMLDivElement>) {
    event.stopPropagation();
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null; // réservation en vol : l'asynchrone libère ce qu'accordera.
      return;
    }
    const state = groupResizeRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    groupResizeRef.current = null;
    restoreResizedEntries(state.entries); // rien n'a encore été persisté : seul le repli local.
    releaseElements(state.entries.map((entry) => entry.id));
  }

  /** Revue story-redimensionnement (ADV-5/EDGE-1) : Espace maintenu ou outil armé PENDANT la glisse
   *  démontent le calque qui porte la capture pointeur. Sans ce garde explicite, le nettoyage ne reposerait
   *  que sur lostpointercapture après détachement du nœud — livraison variable selon navigateurs — et une
   *  ref + une réservation WS resteraient tenues : gestes suivants bloqués « Une réservation est déjà en
   *  cours » jusqu'à la fermeture de socket. Même corps que la branche Échap, déclenché à la source. */
  useEffect(() => {
    const state = groupResizeRef.current;
    if (!state || !(pendingTool || spacePan || handMode)) return;
    groupResizeRef.current = null;
    restoreResizedEntries(state.entries); // rien n'a encore été persisté : seul le repli local.
    releaseElements(state.entries.map((entry) => entry.id));
  }, [pendingTool, spacePan, handMode]);

  // ---------- E03/S3 : composeur d'épingle, réponses et suppression (REQ-13..REQ-18) ----------

  /** Fil ouvert dérivé — disparaît seul si le fil est parti par resync. */
  const openThread = threads.find((candidate) => candidate.id === openThreadId) ?? null;
  openThreadRef.current = openThread;

  useLayoutEffect(() => {
    placeCommentPopovers();
  }, [commentDraft, openThread, placeCommentPopovers]);

  useEffect(() => {
    if (!commentDraft && !openThread) return;
    const onResize = () => placeCommentPopovers();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [commentDraft, openThread, placeCommentPopovers]);

  // Échap et clic sur l'épingle referment composeur/popover ; la capture passe AVANT la cascade
  // clavier du board (pattern NotificationBell). Fermer sans publier jette le brouillon — geste
  // explicite de l'auteur, pas une perte silencieuse.
  useEffect(() => {
    if (!commentDraft && !openThreadId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setCommentDraft(null);
        setOpenThreadId(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [commentDraft, openThreadId]);

  /** Publication du composeur — échec nommé conservé : brouillon intact, toast affiché. */
  async function publishCommentDraft(): Promise<void> {
    if (!commentDraft) return;
    const body = commentDraftBody.trim();
    if (!body) return; // refus client du vide ; le serveur nomme de même (REQ-13a).
    try {
      const res = await api.createComment(boardId, { body, x: commentDraft.x, y: commentDraft.y });
      // L'expéditeur est EXCLU du broadcast serveur : son épingle vient de la réponse de création.
      setThreads((prev) => upsertThread(prev, res.thread));
      if (res.ignoredMentions?.length) showToast(`Mentions ignorées — pseudos inconnus : ${res.ignoredMentions.join(', ')}.`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Commentaire non publié.');
      return;
    }
    setCommentDraft(null);
    setCommentDraftBody('');
  }

  /** Réponse d'un fil ouvert — la position monde est héritée de la racine côté serveur (REQ-14a). */
  async function publishReply(): Promise<void> {
    if (!openThread) return;
    const body = replyBody.trim();
    if (!body) return;
    try {
      const res = await api.createComment(boardId, { body, parentId: openThread.id });
      // Le fil COMPLET revient (REQ-18a « racine et fils ») : la réponse s'affiche sans rechargement.
      setThreads((prev) => upsertThread(prev, res.thread));
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Réponse non publiée.');
      return;
    }
    setReplyBody('');
  }

  /** Suppression d'un fil — refus nommé du tiers affiché tel quel (« Seul l'auteur… », REQ-18b). */
  async function deleteThread(rootId: string): Promise<void> {
    try {
      await api.deleteComment(rootId);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Suppression refusée.');
      return;
    }
    // Expéditeur exclu du broadcast serveur : le retrait local applique la même vérité.
    setThreads((prev) => removeComment(prev, rootId));
    setOpenThreadId(null);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    // Mode recadrage : AUCUN raccourci canvas ne tourne sous le voile (revue E2) — Sélection-tout,
    // arnement d'outils ou Suppr muteraient l'état d'un mode prétendu modal ; Échap/Entrée du cadre
    // ont leur propre listener (cropOpen). Sans liste de dépendances : garde fraîche à chaque rendu.
    if (!board || cropOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size, alt: event.altKey, shift: event.shiftKey });
      // REQ-11 — V/T/R/O/D arment l'outil (hors zone de saisie et sans modificateur : gardes dans le pur) ;
      // REQ-03 — H active le mode Hand par le même chemin armTool (V y revient, sélection jamais touchée ici).
      if (action && typeof action === 'object') {
        armTool(action.arm);
        return;
      }
      // epic-historique-restaurable story 1 (REQ-08) — Ctrl/Cmd+Z annule ; Ctrl/Cmd+Y et
      // Ctrl/Cmd+Maj+Z rétablissent. La pile est STRICTEMENT personnelle : les gestes d'autrui n'y sont
      // jamais ; hors champ éditable (garde `inField` déjà testée dans le pur — l'undo natif du navigateur
      // survit dans un champ).
      if (action === 'undo') {
        event.preventDefault();
        void performUndo();
        return;
      }
      if (action === 'redo') {
        event.preventDefault();
        void performRedo();
        return;
      }
      // story copier/coller (REQ-01..REQ-04/REQ-08/REQ-09) — les quatre combos Miro hors zone de saisie
      // (garde inField testée dans boardKeyAction : DANS un champ, natif navigateur intact). Le no-op
      // sélection/presse-papiers vide est décidé dans les perform* — REQ-10 « aucune émission serveur ».
      if (action === 'copy') {
        event.preventDefault();
        performCopy(); // purement local — aucun appel réseau possible.
        return;
      }
      if (action === 'paste') {
        event.preventDefault();
        void performPaste();
        return;
      }
      if (action === 'cut') {
        event.preventDefault();
        void performCut(); // copie puis pipeline gardé delete — INV-2 intouché.
        return;
      }
      if (action === 'duplicate') {
        event.preventDefault();
        void performDuplicate();
        return;
      }
      // M-2 / M-3 / M-4 — raccourcis Miro du menu ⋮ (Copier/Coller style, PNG, z-order PgUp/PgDn).
      if (action === 'copy-style') {
        event.preventDefault();
        barCopyStyle();
        return;
      }
      if (action === 'paste-style') {
        event.preventDefault();
        barPasteStyle();
        return;
      }
      if (action === 'copy-png') {
        event.preventDefault();
        barCopyPng();
        return;
      }
      if (action === 'z-front') {
        event.preventDefault();
        barZOrder('to-front');
        return;
      }
      if (action === 'z-forward') {
        event.preventDefault();
        barZOrder('forward');
        return;
      }
      if (action === 'z-back') {
        event.preventDefault();
        barZOrder('to-back');
        return;
      }
      if (action === 'z-backward') {
        event.preventDefault();
        barZOrder('backward');
        return;
      }
      // Menu clic droit parité Miro (REQ-22) — raccourcis des réglages bascules et « Tout afficher »,
      // hors champ éditable (garde testée dans la mappe pure boardKeyAction).
      if (action === 'toggle-grid') {
        event.preventDefault();
        toggleBoardPref('grid');
        return;
      }
      if (action === 'toggle-comments') {
        event.preventDefault();
        toggleBoardPref('comments');
        return;
      }
      if (action === 'fit-all') {
        event.preventDefault();
        fitToContent(); // REQ-21 — Alt+1 : cadre tout le contenu via le cadrage existant.
        return;
      }
      if (action === 'clear-selection') {
        // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
        // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
        if (pendingGestureRef.current) {
          pendingGestureRef.current = null; // E03/S1 : réservation en vol annulée par Échap aussi.
          return;
        }
        if (groupDragRef.current) {
          restoreElements(groupDragRef.current.entries);
          groupDragRef.current = null;
          setGuideLines([]); // REQ-04 — Échap annule le geste : les guidelines tombent avec lui.
          return;
        }
        // Même priorité pour un redimensionnement en cours : géométries de départ restaurées,
        // aucune frame persistée, réservation libérée.
        if (groupResizeRef.current) {
          const state = groupResizeRef.current;
          groupResizeRef.current = null;
          restoreResizedEntries(state.entries);
          releaseElements(state.entries.map((entry) => entry.id));
          return;
        }
        // Un tracé de forme en cours s'annule comme un geste actif : ni pose, ni consommation.
        if (shapeTraceRef.current) {
          shapeTraceRef.current = null;
          setTraceRect(null);
          return;
        }
        if (marqueeRef.current) {
          marqueeRef.current = null;
          setMarqueeRect(null);
          return;
        }
        // 2) UNE couche par appui, en ordre décroissant Miro (REQ-10/REQ-11 ; precedent revue
        // quick S3 « Échap ferme une couche par appui ») : outil armé désarmé d'abord —
        // la sélection n'est jamais touchée tant qu'une couche se referme.
        if (pendingTool) {
          setPendingTool(null);
          return;
        }
        // M-7 — Échap ferme le panneau Info avant de vider la sélection (une couche par appui).
        if (infoElement !== null) {
          setInfoElementId(null);
          return;
        }
        // 3) rien à annuler ni à fermer : la sélection se vide.
        setSelectedIds(new Set());
        return;
      }
      if (action === 'delete-selection') {
        // Renégociation demandeur 2026-12-11 — parité Miro : Suppr supprime la sélection MONO ET
        // MULTI comme le bouton « Supprimer » de la barre : même pipeline groupe `runBulkAction`
        // (planner pur des cibles, verrous autrui laissés intacts et nommés au toast INV-2, lot
        // réservé avant mutation) — l'ancien Never VG-1 « une seule cible » est annulé. Sélection
        // vide : le planner ne produit aucune cible → no-op silencieux justifié.
        void runBulkAction('delete');
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements)); // REQ-05 : tout, verrous compris (revue VG-4 — la pure reçoit les éléments)
      }
      // Pan Espace : jamais depuis un contrôle focusable — l'activation clavier native d'un bouton
      // (Tab → Espace) doit survivre (plancher accessibilité EXPERIENCE.md, revue ADV-6/EDGE-5) ;
      // ni avec Ctrl/Meta/Alt maintenus (raccourcis système type Ctrl+Space préservés).
      const onControl = Boolean(target?.closest('button, a[href], select, input, textarea, [contenteditable="true"], [role="button"]'));
      if (!onControl && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    const onBlurWindow = () => setSpacePan(false); // Alt+Tab / raccourci OS peuvent perdre le keyup Espace — l'arme de pan ne doit jamais rester collée (revue ADV-4/EDGE-1)
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
    };
  });

  // ---------- Rendus de garde (S9 : écrans re-chartés — le report « boutons texte jusqu'à S9 »
  // de S3 est tenu ; jamais de vue bloquée, revue F4 d'E01 préservée) ----------

  if (missing) {
    return (
      /* REQ-24 (BRD-2) : carte propre re-chartée DESIGN.md — plus de bouton texte fléché,
         un seul CTA charbon {components.button-primary-charcoal}. */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="guard-message">Tableau introuvable.</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      /* Erreur de chargement non-404 : même traitement re-charté que la carte 404 (report S3). */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      /* REQ-22 (S9) : silhouettes sunken du chrome (pilule top-left, rail gauche, zoom bottom-right)
         à la place de la carte « Chargement du board… » — jamais de spinner seul. L'annonce
         lecteurs d'écran reste en sr-only ; rien n'est bloquant, le réseau lent se voit ressembler
         au chrome lui-même. */
      <div className="board-loading-skeleton" aria-busy="true">
        <span className="skeleton skeleton-pill-top" aria-hidden="true" />
        <span className="skeleton skeleton-rail-left" aria-hidden="true" />
        <span className="skeleton skeleton-zoom-right" aria-hidden="true" />
        <span className="sr-only" role="status">Chargement du board…</span>
      </div>
    );
  }

  // ---------- S6 : barre d'actions contextuelle ancrée près de la sélection (REQ-15/REQ-16) ----------
  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;

  // Story Pense-bête (REQ-10) — couleur du menu figé si le sticky est armé AVEC une couleur choisie ;
  // null quand l'outil n'est pas armé, armé sans couleur, ou sous un autre outil.
  const stickyArmedColor = pendingTool?.kind === 'sticky' ? (pendingTool.color ?? null) : null;

  // epic-cadre + M-4 — tri unique de rendu (cadres sous les autres éléments, profondeur d'imbrication puis
  // payload.zIndex croissant puis ordre stable rowid ASC), partagé avec planZOrder et planZOrderBounds.
  const renderOrderElements = sortElementsForRender(elements);

  // story-redimensionnement-elements (REQ-01) + Pense-bête (REQ-11) + Émojis OpenMoji (REQ-15) +
  // epic-cadre story 4 (REQ-12) — poignées montées dès que la sélection contient au moins une
  // shape/image/sticky/émoji/CADRE déverrouillée : un seul cadre sur la boîte englobante de cet
  // ensemble (option B Miro). Le sticky verrouille son ratio d'origine (lockedAspect — carré ou large
  // conservé au resize) ; l'émoji suit le ratio libre de l'image ; le cadre aussi au ratio libre —
  // ses MEMBRES ne rejoignent jamais ce geste (pas de withFrameMembers ici, INV-C1/C2) ; texte
  // jamais porteur (REQ-06) ; calque retiré sous outil armé / pan Espace.
  const resizeEntriesForFrame = pendingTool || spacePan || handMode ? [] : planGroupResize(resizePlanSources(), selectedIds).entries; // Hand REQ-03 : navigation pure, poignées masquées
  /** Recette Miro 2026-12-13 (signalement demandeur) — un SEUL liseré visible : quand la boîte à poignées
   *  englobante monte (.resize-overlay), son contour EST le cadre de sélection ; l'outline propre des
   *  éléments couverts serait un second filet parallèle superposé. Classes posées pour que le CSS masque
   *  uniquement ces outlines (les textes non porteurs gardent le leur — jamais dans ce set). */
  const resizeFramedIds = new Set(resizeEntriesForFrame.map((entry) => entry.id));
  let resizableBox: Rect | null = null;
  if (resizeEntriesForFrame.length > 0) {
    const ids = new Set(resizeEntriesForFrame.map((entry) => entry.id));
    for (const el of elements) {
      if (!ids.has(el.id)) continue;
      const box = elementWorldBox(el);
      resizableBox = resizableBox
        ? normalizeRect({ x: Math.min(resizableBox.x, box.x), y: Math.min(resizableBox.y, box.y) }, { x: Math.max(resizableBox.x + resizableBox.w, box.x + box.w), y: Math.max(resizableBox.y + resizableBox.h, box.y + box.h) })
        : { x: box.x, y: box.y, w: box.w, h: box.h };
    }
  }

  /** Callbacks mono/groupe de la barre : le groupe passe par le planner pur + séquence « premier
   *  refus → arrêt » ; le mono conserve exactement les mutateurs E02 (toast nommé, realignement). */
  // E03/S1 (REQ-03 / INV-1a) : chaque action mono passe par la mutation réservée — l'élément est
  // accordé avant sa première mutation ; refus nommé → geste annulé, jamais d'échec muet.
  const barColor = (color: string) => {
    if (singleSelected && singleSelected.lockLevel === 'none') {
      // REQ-06 « édition couleur » mono : avant = couleur stockée ou rendu par défaut texte/forme/sticky ;
      // tous les types colorables entrent dans la pile undo/redo.
      const target = singleSelected;
      void mutateReserved(target.id, async () => {
        const ok = await patchAndReplace(target.id, { payload: { color } });
        if (!ok || (target.type !== 'text' && target.type !== 'shape' && target.type !== 'sticky')) return;
        const before = typeof target.payload.color === 'string'
          ? target.payload.color
          : target.type === 'text'
            ? '#1f2328'
            : target.type === 'sticky'
              ? STICKY_FALLBACK_FILL
              : SHAPE_PLACE_COLOR;
        if (before !== color) recordPatchGesture([{ id: target.id, before: { payload: { color: before } }, after: { payload: { color } } }]);
      });
    } else if (!singleSelected) void runBulkAction('color', color);
  };

  /** Parité Miro Forme (P-2) — contrôle A̲ : couleur INDÉPENDANTE du texte interne d'une forme
   *  (`payload.textColor`), séparée du remplissage (`payload.color`). Undoable avant⇄après. */
  const barShapeTextColor = (textColor: string) => {
    if (!singleSelected || singleSelected.type !== 'shape' || (singleSelected.lockLevel ?? 'none') !== 'none') return;
    const target = singleSelected;
    // Avant = ce qui est RÉELLEMENT STOCKÉ (ou null — champ absent). Un Ctrl+Z d'un premier geste A̲ restitue donc
    // l'ABSENCE via {textColor:null} (null = retrait serveur) plutôt que de figer une encre DÉRIVÉE calculée.
    const before: string | null = typeof target.payload.textColor === 'string' ? target.payload.textColor : null;
    if ((before ?? renderedShapeTextColor(target.payload)).toLowerCase() === textColor.toLowerCase()) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { textColor } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { textColor: before } }, after: { payload: { textColor } } }]);
    });
  };

  /** epic-toolbar-contextuel-element S3 (REQ-04/OKR-2) — stepper taille ▴/▾ WIRÉ de la variante texte :
   *  marche bornée [8,96] par le pur planFontSizeStep (miroirs EXACTS du clamp serveur elements-routes.ts,
   *  émis pour ne jamais partir dans le vide), même pipeline que barColor : mutateReserved + PATCH
   *  {payload:{fontSize}} + recordPatchGesture before/after (refus nommé E03/E02 conservé tel quel).
   *  Texte DÉVERROUILLÉ uniquement — le ceinturon mirror la coupe au verrou du planner planTextBar ;
   *  avant = taille réellement stockée ou rendu par défaut texte (miroir de l'EDGE défaut ?? 16).
   *  La marche est calculée AVANT mutateReserved : à une borne [8,96] un appui ▴/▾ ne réserve RIEN —
   *  pas de round-trip edit.reserve→release ni de toast « réservation en cours » pour un geste sans effet. */
  /* Story « Le lettrage » (REQ-11) — la garde type est ÉLARGIE aux trois types porte-uses du lettrage
     (texte, forme, pense-bête) : le serveur accepte désormais fontSize [8,96] partout ; image/émoji/cadre
     restent hors périmètre (refus nommé serveur conservé). Mêmes miroirs de rendu pour le `before`. */
  const barFontSize = (direction: 'augmenter' | 'diminuer') => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = typeof target.payload.fontSize === 'number' && Number.isFinite(target.payload.fontSize)
      ? target.payload.fontSize
      : TEXT_DEFAULT_FONT_SIZE;
    const after = planFontSizeStep(before, direction === 'augmenter' ? 1 : -1);
    if (after === before) return; // borne atteinte — aucune réservation ni PATCH pour un geste sans effet.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { fontSize: after } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { fontSize: before } }, after: { payload: { fontSize: after } } }]);
    });
  };

  /** Choix direct d'un preset dans le menu Taille (8..64) — partagé par Post-it, Forme et Texte, undoable. */
  const barFontSizeSet = (size: number) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = typeof target.payload.fontSize === 'number' && Number.isFinite(target.payload.fontSize)
      ? target.payload.fontSize
      : TEXT_DEFAULT_FONT_SIZE;
    const after = planFontSizeStep(size, 0);
    if (after === before) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { fontSize: after } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { fontSize: before } }, after: { payload: { fontSize: after } } }]);
    });
  };

  /** Parité Miro Post-it (P-3) — menu S / M / L : met à jour w/h en conservant la variante carré ou large,
   *  undoable (avant⇄après w/h). */
  const barStickySize = (preset: StickySizePreset) => {
    if (!singleSelected || singleSelected.type !== 'sticky' || (singleSelected.lockLevel ?? 'none') !== 'none') return;
    const target = singleSelected;
    const variant = isWideSticky(target.w, target.h) ? 'rect' : 'square';
    const next = STICKY_PRESET_SIZES[preset][variant];
    const beforeW = typeof target.w === 'number' && Number.isFinite(target.w) ? target.w : STICKY_PRESET_SIZES.M[variant].w;
    const beforeH = typeof target.h === 'number' && Number.isFinite(target.h) ? target.h : STICKY_PRESET_SIZES.M[variant].h;
    if (beforeW === next.w && beforeH === next.h) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { w: next.w, h: next.h });
      if (ok) recordPatchGesture([{ id: target.id, before: { w: beforeW, h: beforeH }, after: { w: next.w, h: next.h } }]);
    });
  };

  // ---------- Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — moteur format posé (matrice P-7/P-8) ----------
  // Un PATCH {payload:{…}} plat par geste + recordPatchGesture before/after — MÊME pipeline que barFontChange ;
  // les refus nommés serveur (URL invalide, pseudo inconnu, hors type…) arrivent via patchAndReplace
  // (toast nommé tel quel + realignement). Trois types porte-contenu DÉVERROUILLÉS uniquement — ceinturon
  // mirror de la coupe au verrou des planners ; un geste sans effet ne réserve RIEN.

  /** Bascule d'un drapeau binaire du contenu — élargie parité Miro 2026-12-14 : gras, italique, puces,
   *  souligné, barré, liste ordonnée (mêmes garde-fous + pipeline PATCH/undo). */
  const barPayloadFlag = (field: 'bold' | 'italic' | 'bullets' | 'underline' | 'strikethrough' | 'orderedList') => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = target.payload[field] === true;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { [field]: !before } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { [field]: before } }, after: { payload: { [field]: !before } } }]);
    });
  };

  /** Alignement du contenu — défaut 'center' sur post-it/forme, 'left' sur texte libre. */
  const barAlignSet = (align: 'left' | 'center' | 'right') => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const defaultAlign: 'left' | 'center' | 'right' = target.type === 'text' ? 'left' : 'center';
    const before: 'left' | 'center' | 'right' =
      target.payload.align === 'left' || target.payload.align === 'center' || target.payload.align === 'right'
        ? target.payload.align
        : defaultAlign;
    if (before === align) return; // déjà l'alignement choisi — aucun round-trip pour un geste sans effet.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { align } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { align: before } }, after: { payload: { align } } }]);
    });
  };

  /** Hauteur de ligne — null = retour au rythme normal (le champ quitte le payload côté serveur). */
  const barLineHeightSet = (lineHeight: number | null) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = typeof target.payload.lineHeight === 'number' && Number.isFinite(target.payload.lineHeight) ? target.payload.lineHeight : null;
    if (before === lineHeight) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { lineHeight } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { lineHeight: before } }, after: { payload: { lineHeight } } }]);
    });
  };

  // ---------- Parité Miro barre post-it (2026-12-14) — vAlign, type de liste, masquage auteur : même pipeline.
  /** Position verticale du contenu dans l'élément (rangée 2 du popover Alignement). */
  const barVAlignSet = (vAlign: 'top' | 'middle' | 'bottom') => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before: 'top' | 'middle' | 'bottom' | null =
      target.payload.vAlign === 'top' || target.payload.vAlign === 'middle' || target.payload.vAlign === 'bottom'
        ? target.payload.vAlign
        : null;
    if ((before ?? 'middle') === vAlign) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { vAlign } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { vAlign: before } }, after: { payload: { vAlign } } }]);
    });
  };

  /** Menu Liste Miro — 'bullet' | 'ordered' posent les DEUX drapeaux cohérents ; 'none' ou re-clic retire la liste. */
  const barListSet = (kind: 'bullet' | 'ordered' | 'none') => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const wasBullets = target.payload.bullets === true;
    const wasOrdered = target.payload.orderedList === true;
    const nextBullets = kind === 'bullet' ? !(wasBullets && !wasOrdered) : false;
    const nextOrdered = kind === 'ordered' ? !wasOrdered : false;
    if (nextBullets === wasBullets && nextOrdered === wasOrdered) return; // geste sans effet.
    const patch = { bullets: nextBullets, orderedList: nextOrdered };
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: patch });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { bullets: wasBullets, orderedList: wasOrdered } }, after: { payload: patch } }]);
    });
  };

  /** Auteur post-it (Design Notes « Auteur non intrusif ») :
   *  - 1er clic sans `author` : attribue le pseudo courant + affiche (`hideAuthor: false`) ;
   *  - clics suivants : bascule `hideAuthor` entre visible et masqué. */
  const barToggleHideAuthor = () => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'sticky' && singleSelected.type !== 'text' && singleSelected.type !== 'shape') return;
    const target = singleSelected;
    const currentAuthor =
      typeof target.payload.author === 'string' && target.payload.author.length > 0
        ? target.payload.author
        : null;
    const beforeHide = target.payload.hideAuthor === true;
    if (target.type === 'sticky' && currentAuthor === null && pseudo) {
      void mutateReserved(target.id, async () => {
        const ok = await patchAndReplace(target.id, { payload: { author: pseudo, hideAuthor: false } });
        if (ok) {
          recordPatchGesture([
            {
              id: target.id,
              before: { payload: { author: null, hideAuthor: beforeHide } },
              after: { payload: { author: pseudo, hideAuthor: false } },
            },
          ]);
        }
      });
      return;
    }
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { hideAuthor: !beforeHide } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { hideAuthor: beforeHide } }, after: { payload: { hideAuthor: !beforeHide } } }]);
    });
  };

  /** Lien porté par l'élément — URL http(s) ou null (unlink Miro). Le serveur refuse nommément toute autre forme. */
  const barLinkSet = (url: string | null) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = typeof target.payload.linkUrl === 'string' ? target.payload.linkUrl : null;
    const after = url === null || url.trim().length === 0 ? null : url.trim();
    if (before === after) return; // même lien déjà porté — aucun geste sans effet.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { linkUrl: after } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { linkUrl: before } }, after: { payload: { linkUrl: after } } }]);
    });
  };

  /** Surligneur — les TROIS porte-contenu l'exposent (barres Post-it/Texte/Forme, renégociation 2026-12-13) :
   *  « transparent » = pas de fond ; hex porté tel quel. Le serveur valide déjà textHighlight sur les trois types. */
  const barHighlightSet = (color: 'transparent' | string) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = typeof target.payload.textHighlight === 'string' ? target.payload.textHighlight : 'transparent';
    if (before === color) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { textHighlight: color } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { textHighlight: before } }, after: { payload: { textHighlight: color } } }]);
    });
  };

  /** Bordure ◌ des formes — couleur hex posée ou null (aucune bordure). Largeur : défaut rendu 2px. */
  const barStrokeSet = (color: string | null) => {
    if (!singleSelected || singleSelected.type !== 'shape' || singleSelected.lockLevel !== 'none') return;
    const target = singleSelected;
    const before = typeof target.payload.strokeColor === 'string' ? target.payload.strokeColor : null;
    if (before === color) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { strokeColor: color } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { strokeColor: before } }, after: { payload: { strokeColor: color } } }]);
    });
  };

  /** Attribution d'un post-it — pseudo d'un membre ENREGISTRÉ (refus nommé serveur sinon) ou null. */
  const barAuthorSet = (pseudo: string | null) => {
    if (!singleSelected || singleSelected.type !== 'sticky' || singleSelected.lockLevel !== 'none') return;
    const target = singleSelected;
    const before = typeof target.payload.author === 'string' ? target.payload.author : null;
    if (before === pseudo) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { author: pseudo } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { author: before } }, after: { payload: { author: pseudo } } }]);
    });
  };

  /** Étiquettes d'un post-it — tableau complet trimé côté serveur ; [] = toutes retirées. */
  const barTagsSet = (tags: string[]) => {
    if (!singleSelected || singleSelected.type !== 'sticky' || singleSelected.lockLevel !== 'none') return;
    const target = singleSelected;
    const before = Array.isArray(target.payload.tags) ? [...target.payload.tags] : [];
    if (before.length === tags.length && before.every((tag, index) => tag === tags[index])) return;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { tags } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { tags: before } }, after: { payload: { tags } } }]);
    });
  };

  /** Insertion d'un émoji EN FIN du contenu du post-it sélectionné — chaîne plate (jamais HTML), undoable. */
  const barInsertEmoji = (char: string) => {
    if (!singleSelected || singleSelected.type !== 'sticky' || singleSelected.lockLevel !== 'none') return;
    const target = singleSelected;
    const before = String(target.payload.content ?? '');
    const after = `${before}${char}`;
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { content: after } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { content: before } }, after: { payload: { content: after } } }]);
    });
  };

  /** Menu ⋮ « Effacer le contenu » — vidange du texte de l'élément via le MÊME pipeline undoable que
   *  barInsertEmoji (mutateReserved + recordPatchGesture) ; no-op si rien à effacer. Relevé live Miro 2026-12-14. */
  const barClearContent = () => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'sticky' && singleSelected.type !== 'text' && singleSelected.type !== 'shape') return;
    const target = singleSelected;
    const before = String(target.payload.content ?? '');
    if (!before) return; // rien à effacer — pas de PATCH inutile.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { content: '' } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { content: before } }, after: { payload: { content: '' } } }]);
    });
  };

  /** Menu ⋮ « Copier le lien » — copie l'URL profonde de l'élément dans le presse-papiers + toast confirmé. */
  const barCopyLink = async () => {
    if (!singleSelected) return;
    const url = `${window.location.origin}${window.location.pathname}#/board/${encodeURIComponent(boardId)}?element=${encodeURIComponent(singleSelected.id)}`;
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const helper = document.createElement('textarea');
        helper.value = url;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand('copy');
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }
    if (copied) showNotice('Lien de l’élément copié.');
    else showToast('Copie du lien impossible dans ce navigateur.');
  };

  /** M-2 — « Copier le style » (menu ⋮ ou Ctrl+Alt+C) : capture les styles visuels compatibles en session. */
  const barCopyStyle = () => {
    if (!singleSelected) return;
    const snap = extractStyleSnapshot(singleSelected);
    if (!snap) return;
    setCopiedStyle(snap);
    showNotice('Style copié.');
  };

  /** Attends quelques ms si la réservation d'un clic simple déjà relâché attend encore son ack WS,
   *  évitant un faux « Une réservation est déjà en cours » quand un raccourci clavier suit un clic. */
  async function awaitCancelledClickReservation(): Promise<void> {
    for (let i = 0; i < 25 && reservePendingRef.current && !pendingGestureRef.current; i++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  /** M-2 — « Coller le style » (menu ⋮ ou Ctrl+Alt+V) : applique les styles compatibles sans toucher au contenu, undoable. */
  const barPasteStyle = () => {
    if (!singleSelected || !copiedStyle) return;
    const target = singleSelected;
    if (target.lockLevel !== 'none') {
      if (target.lockLevel === 'protected' && target.lockedBy !== pseudo) {
        showToast(`Élément verrouillé (protégé) par ${target.lockedBy ?? 'un membre de l’équipe'}.`);
      }
      return;
    }
    const patch = stylePatchForTarget(copiedStyle, target.type);
    if (!patch) return;
    const before = buildStyleUndoBefore(target, patch);
    void (async () => {
      await awaitCancelledClickReservation();
      await mutateReserved(target.id, async () => {
        const ok = await patchAndReplace(target.id, { payload: patch });
        if (ok) {
          recordPatchGesture([{ id: target.id, before: { payload: before }, after: { payload: patch } }]);
          showNotice('Style collé.');
        }
      });
    })();
  };

  /** M-3 — « Copier en tant qu'image (PNG) » (menu ⋮ ou Ctrl+Shift+C) : rendu canvas 2× → ClipboardItem ou téléchargement .png. */
  const barCopyPng = () => {
    if (!singleSelected) return;
    const target = singleSelected;
    void (async () => {
      try {
        const result = await copyElementAsPng(target);
        if (result.mode === 'clipboard') {
          showNotice('Image PNG copiée dans le presse-papiers.');
        } else {
          showNotice(`Image PNG téléchargée (${result.filename}).`);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Export PNG impossible.');
      }
    })();
  };

  /** M-4 — « Organiser › » z-order (menu ou PgUp/Shift+PgUp/PgDn/Shift+PgDn) : persiste payload.zIndex, undoable. */
  const barZOrder = (action: ZOrderAction) => {
    if (!singleSelected) return;
    const target = singleSelected;
    if (target.lockLevel !== 'none') {
      if (target.lockLevel === 'protected' && target.lockedBy !== pseudo) {
        showToast(`Élément verrouillé (protégé) par ${target.lockedBy ?? 'un membre de l’équipe'}.`);
      }
      return;
    }
    const patches = planZOrder(elements, target.id, action);
    if (patches.length === 0) return;
    void (async () => {
      await awaitCancelledClickReservation();
      const decision = await reserveElements(patches.map((p) => p.id));
      if (decision.deniedNote) showToast(decision.deniedNote);
      if (decision.kind !== 'proceed') return;
      try {
        const granted = new Set(decision.grantedIds);
        // Lot atomique : si la cible ou un pair en collision n'est pas accordé, on libère tout sans PATCH partiel.
        if (patches.some((p) => !granted.has(p.id))) return;
        const applied: Array<{ id: string; before: HistoryPatch; after: HistoryPatch }> = [];
        for (const patch of patches) {
          const ok = await patchAndReplace(patch.id, { payload: { zIndex: patch.afterZ } });
          if (!ok) break;
          applied.push({
            id: patch.id,
            before: { payload: { zIndex: patch.beforeZ } },
            after: { payload: { zIndex: patch.afterZ } },
          });
        }
        if (applied.length > 0) recordPatchGesture(applied);
      } finally {
        releaseElements(decision.grantedIds);
      }
    })();
  };

  /** M-4 — « Organiser › Déplacer vers le calque › » : attache ou détache `payload.frameId` côté serveur, undoable. */
  const barMoveToLayer = (frameId: string | null) => {
    if (!singleSelected) return;
    const target = singleSelected;
    if (target.lockLevel !== 'none') {
      if (target.lockLevel === 'protected' && target.lockedBy !== pseudo) {
        showToast(`Élément verrouillé (protégé) par ${target.lockedBy ?? 'un membre de l’équipe'}.`);
      }
      return;
    }
    const beforeFrameId = typeof target.payload.frameId === 'string' ? target.payload.frameId : null;
    if (beforeFrameId === frameId) return;
    void (async () => {
      await awaitCancelledClickReservation();
      await mutateReserved(target.id, async () => {
        const ok = await patchAndReplace(target.id, { payload: { frameId } });
        if (ok) {
          recordPatchGesture([
            { id: target.id, before: { payload: { frameId: beforeFrameId } }, after: { payload: { frameId } } },
          ]);
          showNotice(frameId ? 'Élément déplacé dans le cadre.' : 'Élément déplacé sur le tableau.');
        }
      });
    })();
  };

  /** M-5 — « Enregistrer comme modèle » : sauvegarde nommée dans localStorage `mira-custom-templates`. */
  const barSaveTemplate = (name: string): { error?: string } => {
    if (selectedElements.length === 0) return { error: 'Aucun élément sélectionné.' };
    const result = saveCustomTemplate(name, selectedElements);
    if (result.error) return { error: result.error };
    setCustomTemplates(result.templates ?? loadCustomTemplates());
    showNotice(`Modèle « ${result.template!.name} » enregistré.`);
    return {};
  };

  /** M-5 — insertion d'un modèle personnel depuis « Mes modèles » dans ToolRail au centre du viewport, undoable. */
  const barInsertCustomTemplate = async (template: CustomTemplate) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2, rect.height / 2);
    const specs = planCustomTemplateInsert(template, center);
    if (specs.length === 0) return;
    const placed: Array<{ id: string; spec: CreateElementSpec }> = [];
    try {
      for (const body of specs) {
        const spec: CreateElementSpec = {
          type: body.type,
          x: body.x,
          y: body.y,
          w: body.w ?? null,
          h: body.h ?? null,
          payload: body.payload,
        };
        const res = await api.createElement(boardId, spec);
        setElements((list) => [...list, res.element]);
        placed.push({ id: res.element.id, spec });
      }
      if (placed.length > 0) {
        setSelectedIds(new Set(placed.map((entry) => entry.id)));
        showNotice(`Modèle « ${template.name} » inséré.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Insertion du modèle impossible.');
      await refreshElements();
    }
    recordPlacement(placed);
  };

  /** M-5 — suppression d'un modèle personnel depuis « Mes modèles » dans ToolRail. */
  const barDeleteCustomTemplate = (templateId: string) => {
    const target = customTemplates.find((tpl) => tpl.id === templateId);
    setCustomTemplates(deleteCustomTemplate(templateId));
    if (target) showNotice(`Modèle « ${target.name} » supprimé.`);
  };

  /** M-6 — « Exporter au format .csv (Excel) » : UTF-8 BOM + séparateur `;` RFC 4180 + téléchargement. */
  const barExportCsv = () => {
    if (selectedElements.length === 0) return;
    const { content, filename } = buildCsvExport(selectedElements);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    triggerFileDownload(blob, filename);
    showNotice(`Export CSV téléchargé (${filename}).`);
  };

  /** M-7 — « Info › » : ouvre ou referme le panneau Info pour l'élément sélectionné. */
  const barToggleInfo = () => {
    if (!singleSelected) return;
    setInfoElementId((current) => (current === singleSelected.id ? null : singleSelected.id));
  };

  /** Bouton « Commenter » des barres Post-it/Forme — ouvre le composeur de commentaire EXISTANT (E03/S3)
   *  ancré au coin bas-droit de l'élément : zéro modèle neuf, le fil vit dans la table comments du board. */
  const barOpenComment = () => {
    if (!singleSelected) return;
    const anchorX = singleSelected.x + (typeof singleSelected.w === 'number' ? singleSelected.w : 160);
    const anchorY = typeof singleSelected.y === 'number' ? singleSelected.y + (typeof singleSelected.h === 'number' ? singleSelected.h : 40) : singleSelected.y;
    setOpenThreadId(null);
    setCommentDraft({ x: anchorX, y: anchorY });
  };

  /** epic-toolbar-contextuel-element S4 (REQ-09/REQ-04·OKR-2) — sélecteur ▢ WIRÉ de la variante forme :
   *  convertit l'élément parmi les ShapeKind du registre complet des captures miro-menu-formes-* via
   *  PATCH {payload:{shape}} (contrat éprouvé : elements-routes valide déjà le set SHAPES entier ;
   *  tracé au drag posait shape/color à la création — AUCUNE logique serveur).
   *  Même pipeline que barFontSize/barColor : mutateReserved + recordPatchGesture before/after (refus nommé
   *  E03/E02 conservé, undo/redo par la pile d'historique existante). Forme DÉVERROUILLÉE uniquement — le
   *  ceinturon mirror la coupe au verrou du planner planShapeBar. `before` est la forme RÉELLEMENT rendue
   *  (`payload.shape ?? 'rectangle'`, miroir exact du rendu) ; un choix identique à la forme actuelle ne
   *  réserve RIEN — pas de round-trip ni d'entrée de pile pour un geste sans effet. */
  const barShapeChange = (shape: ShapeKind) => {
    if (!singleSelected || singleSelected.type !== 'shape' || (singleSelected.lockLevel ?? 'none') !== 'none') return;
    const target = singleSelected;
    const before: ShapeKind = typeof target.payload.shape === 'string' ? target.payload.shape : 'rectangle';
    if (shape === before) return; // forme déjà celle choisie — aucune réservation ni PATCH pour un geste sans effet.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { shape } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { shape: before } }, after: { payload: { shape } } }]);
    });
  };

  /** Story « Le lettrage » (REQ-12/OKR-2) — sous-menu Police WIRÉ des trois barres : chaque famille choisie
   *  PATCH {payload:{fontFamily}} via le MÊME pipeline que barShapeChange/barFontSize (mutateReserved +
   *  recordPatchGesture before/after ; refus nommé E03/E02 conservé, undo/redo par la pile existante).
   *  Trois types porte-uses DÉVERROUILLÉS uniquement — ceinturon mirror de la coupe au verrou des planners.
   *  `before` est la famille RÉELLEMENT rendue (`renderedFontFamilyId` : défaut du catalogue si non stockée) ;
   *  une famille identique à la rendue ne réserve RIEN — pas de round-trip pour un geste sans effet. */
  const barFontChange = (familyId: string) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'text' && singleSelected.type !== 'shape' && singleSelected.type !== 'sticky') return;
    const target = singleSelected;
    const before = renderedFontFamilyId(target.payload.fontFamily);
    if (familyId === before) return; // déjà la famille choisie — aucune réservation ni PATCH pour un geste sans effet.
    void mutateReserved(target.id, async () => {
      const ok = await patchAndReplace(target.id, { payload: { fontFamily: familyId } });
      if (ok) recordPatchGesture([{ id: target.id, before: { payload: { fontFamily: before } }, after: { payload: { fontFamily: familyId } } }]);
    });
  };

  /** Parité Miro — grille « Autres formes » (27 cases réelles : Carte disabled, Texte, Pense-bête carré/large, 23 formes).
   *  - sticky carré⇄large : reste type:'sticky', met à jour w/h (undoable) ;
   *  - shape→shape : délégué à barShapeChange (undoable) ;
   *  - conversions entre sticky / shape / text : PATCH atomique avec le vrai type cible + géométrie/couleur paritaire,
   *    préservation serveur de content/fontFamily/fontSize/frameId. */
  const barSwitchType = (switchTarget: SwitchTypeTarget) => {
    if (!singleSelected || singleSelected.lockLevel !== 'none') return;
    if (singleSelected.type !== 'sticky' && singleSelected.type !== 'shape' && singleSelected.type !== 'text') return;
    if (switchTarget.kind === 'card') return;

    const target = singleSelected;
    if (switchTarget.kind === 'text') {
      if (target.type === 'text') return;
      void mutateReserved(target.id, async () => {
        await patchAndReplace(target.id, { type: 'text', w: null, h: null, payload: { color: '#1f2328' } });
      });
      return;
    }

    if (switchTarget.kind === 'sticky') {
      if (target.type === 'sticky') {
        const preset = stickySizePreset(target.w, target.h);
        const next = STICKY_PRESET_SIZES[preset][switchTarget.variant];
        const beforeW = typeof target.w === 'number' && Number.isFinite(target.w) ? target.w : STICKY_PRESET_SIZES.M.square.w;
        const beforeH = typeof target.h === 'number' && Number.isFinite(target.h) ? target.h : STICKY_PRESET_SIZES.M.square.h;
        if (beforeW === next.w && beforeH === next.h) return;
        void mutateReserved(target.id, async () => {
          const ok = await patchAndReplace(target.id, { w: next.w, h: next.h });
          if (ok) recordPatchGesture([{ id: target.id, before: { w: beforeW, h: beforeH }, after: { w: next.w, h: next.h } }]);
        });
        return;
      }
      const next = STICKY_PRESET_SIZES.M[switchTarget.variant];
      const rawColor = target.type === 'shape' && typeof target.payload?.color === 'string' ? target.payload.color : '';
      const carriedColor =
        /^#[0-9a-fA-F]{6}$/.test(rawColor) && rawColor.toLowerCase() !== '#ffffff' ? rawColor : MIRO_STICKY_PALETTE[1];
      void mutateReserved(target.id, async () => {
        await patchAndReplace(target.id, { type: 'sticky', w: next.w, h: next.h, payload: { color: carriedColor } });
      });
      return;
    }

    // switchTarget.kind === 'shape'
    if (target.type === 'shape') {
      void barShapeChange(switchTarget.shape);
      return;
    }
    void mutateReserved(target.id, async () => {
      const carried = target.type === 'sticky' && typeof target.payload?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(target.payload.color)
        ? target.payload.color
        : SHAPE_PLACE_COLOR;
      await patchAndReplace(target.id, { type: 'shape', payload: { shape: switchTarget.shape, color: carried } });
    });
  };

  const barLock = (level: 'simple' | 'protected') => {
    if (singleSelected && singleSelected.lockLevel === 'none') {
      void mutateReserved(singleSelected.id, () => patchAndReplace(singleSelected.id, { lockLevel: level }));
    } else if (
      singleSelected &&
      (singleSelected.lockLevel === 'simple' ||
        (singleSelected.lockLevel === 'protected' && singleSelected.lockedBy === pseudo))
    ) {
      // Parité Miro 2026-12-14 : ⋮ « Déverrouiller » lève un verrou simple OU son propre verrou protégé.
      // Un verrou PROTÉGÉ PAR AUTRUI ne se lève jamais depuis cette surface (entrée ⋮ coupée + garde ici).
      void barUnlock();
    } else if (!singleSelected) {
      void runBulkAction(level === 'simple' ? 'lockSimple' : 'lockProtected');
    }
  };
  const barUnlock = () => {
    if (singleSelected) void mutateReserved(singleSelected.id, () => patchAndReplace(singleSelected.id, { lockLevel: 'none' }));
    else void runBulkAction('unlock');
  };
  const barDelete = () => {
    if (singleSelected && !(singleSelected.lockLevel === 'protected' && singleSelected.lockedBy !== pseudo)) {
      void mutateReserved(singleSelected.id, () => deleteAndRemove(singleSelected.id));
    } else if (!singleSelected) {
      void runBulkAction('delete');
    }
  };

  /** epic-cadre story 4 (REQ-13, décision demandeur 2026-12-11 A) — entrée « ratio » mono-cadre de la
   *  barre d'actions : largeur COURANTE conservée et hauteur dérivée h = round(w / ratio) par le pur
   *  planFrameRatio (bornes 16–4096 répliquées client comme le resize). Le PATCH part sur le chemin
   *  w/h clampé déjà livré (clampDim serveur, mêmes champs que les poignées — validatePayload n'accepte
   *  aucun champ geometry dans un payload de frame), même pipeline mutateReserved : réservation E03/S1,
   *  refus nommé tel quel + refreshElements() (INV-C2 / ELN-1), resource.changed au second éditeur.
   *  Le cadre VERROUILLÉ a ses entrées rendues mais DÉSACTIVÉES (mêmes swatches désactivés, SelectionActionBar
   *  cf. CAD-2.3) ; le ceinturon ci-dessous les reprend côté board — un clic sur rendu périmé ne part jamais.
   */
  const barFrameRatio = (ratioId: FrameRatioId) => {
    if (!singleSelected || singleSelected.type !== 'frame' || (singleSelected.lockLevel ?? 'none') !== 'none') return; // mono-cadre DÉVERROUILLÉ uniquement — calque des ceinturons barColor/barLock.
    const start = elementWorldBox(singleSelected); // géométrie AVANT le geste — base du undo avant⇄after (correctif S5).
    const target = planFrameRatio(start.w, ratioId);
    if (!target) return; // id hors des trois ratios purs — jamais deviné (même doctrine que frameFormatSize).
    void mutateReserved(singleSelected.id, async () => {
      const ok = await patchAndReplace(singleSelected.id, { w: target.w, h: target.h });
      // Correctif S5 régression — le geste ratio est annulable comme les autres PATCH (avant⇄after w/h), même
      // recette que geometryPairs du resize : sans cette ligne la pile d'historique ne portait AUCUN retour-arrière.
      if (ok) recordPatchGesture([{ id: singleSelected.id, before: { x: start.x, y: start.y, w: start.w, h: start.h }, after: { x: start.x, y: start.y, w: target.w, h: target.h } }]);
    });
  };

  /** epic-cadre story 3 (REQ-06) — « Créer un cadre » depuis la barre d'actions, toute sélection ≥ 1 :
   *  POST du cadre englobant la bounding box avec la marge constante nommée FRAME_CREATE_MARGIN aux
   *  quatre côtés, puis le MÊME pipeline d'attachement que la pose (placeFrameAt) — les éléments non
   *  verrouillés entièrement couverts rejoignent, sélection finale = le nouveau cadre. Coordonnées rondies :
   *  « positions monde entières » tenue dès le posage ; bornes clampées serveur (clampDim 16–4096). */
  const barCreateFrame = () => {
    if (selectedElements.length === 0) return; // ceinturon : la barre ne se monte que sur sélection.
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const box of selectedElements.map(elementWorldBox)) {
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.w);
      maxY = Math.max(maxY, box.y + box.h);
    }
    void placeFrameAt(
      { x: Math.round(minX - FRAME_CREATE_MARGIN), y: Math.round(minY - FRAME_CREATE_MARGIN) },
      {
        w: Math.round(maxX - minX) + 2 * FRAME_CREATE_MARGIN,
        h: Math.round(maxY - minY) + 2 * FRAME_CREATE_MARGIN,
      },
    );
  };

  return (
    <div className="canvas-page">
      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde ont été re-chartés en S9).
          S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
      <header className="board-chrome">
        <div className="pill-floating board-pill">
          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
          <button
            type="button"
            data-board-pill
            aria-label="Ouvrir la navigation"
            aria-expanded={navDrawerOpen}
            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac ;
            // le drawer modal prend la main — les couches chrome (édition/menu) se referment (revue quick S3).
            onClick={(e) => { e.currentTarget.focus(); setTitleEditing(false); closeBoardMenu(); setNavDrawerOpen(true); }}
          >
            ☰
          </button>

          {/* Wordmark de l'app entre ☰ et la puce — parité capture Miro (« miro » occupe exactement
              cet emplacement ; demande demandeur 2026-12-11). Texte simple en attendant
              story-renommage-mira — aucune invention de logo. */}
          <span className="board-brand">Mira</span>

          {/* REQ-02 / REQ-13 — puce vignette façon Miro : miniature de la vignette courante ou sourire
              fil sobre {colors.ink-muted} ; ABSENTE du chrome pour un board non personnalisable ici. */}
          {canCustomizeThumb && (
            <button
              type="button"
              data-board-pill
              className="thumb-chip"
              aria-label="Vignette du tableau"
              title="Vignette du tableau"
              aria-expanded={thumbMenuOpen}
              onClick={(e) => { e.currentTarget.focus(); setPrefsOpen(false); closeBoardMenu(); setThumbMenuOpen((open) => !open); }}
            >
              {board.thumbnail?.kind === 'image' ? (
                <img className="thumb-chip-img" src={board.thumbnail.url} alt="" />
              ) : board.thumbnail?.kind === 'zone' ? (
                <span className="thumb-chip-zone">
                  <ZoneThumbArt boardId={board.id} zone={board.thumbnail} elements={elements} />
                </span>
              ) : board.thumbnail?.kind === 'emoji' ? (
                /* story-vignette-emoji-recherche (REQ-05) — la puce reprend la vignette courante
                   en miniature (#etats-microcopy « parité Miro »), ici le visuel OpenMoji local. */
                <img className="thumb-chip-img" src={`/openmoji/emoji/${board.thumbnail.file}`} alt="" />
              ) : (
                <ThumbChipPlaceholder />
              )}
            </button>
          )}

          {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
              Échap annule sans appel réseau. */}
          {titleEditing ? (
            <input
              className="board-title-input"
              data-board-pill
              value={titleDraft}
              autoFocus
              aria-label="Nom du board"
              // Borné comme le serveur (MAX_BOARD_NAME_LENGTH) : au-delà, un 400 fermerait l'input en
              // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source de vérité).
              maxLength={200}
              ref={titleInputRef}
              onChange={(event) => setTitleDraft(event.target.value)}
              // Clic-hors = validation immédiate du renommage (demande demandeur 2026-12-12, parité
              // Miro) : le PATCH part au blur ; Échap annule sans appel via titleCancelingRef.
              onBlur={handleTitleBlur}
              onKeyDown={(event) => {
                // isComposing : Entrée de confirmation IME ne soumet pas un texte incomplet (revue quick S3).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void commitTitleEdit();
                }
              }}
            />
          ) : isBoardCreator ? (
            /* Renommage Miro-like au clic direct sur le nom (demande demandeur 2026-12-12) : l'entrée
               « Renommer » du menu ⋮ est devenue redondante et a été retirée — le bouton titre porte seul ce geste.
               Réservé au CRÉATEUR (option b) ; la garde dure des PATCH reste côté serveur. */
            <button ref={titleButtonRef} type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
              {board.name}
            </button>
          ) : (
            /* Éditeur (non-créateur) : titre non interactif — pas d'affichage d'édition vouée au 403 nommé. */
            <span className="board-title">{board.name}</span>
          )}

          {/* Badge décoratif non cliquable (DESIGN.md pill-floating) — statique en v1. */}
          <span className="board-badge">Interne</span>

          {/* Menu contexte tableau ⋮ (REQ-08) : Préférences (thème Clair/Sombre — story-theme-sombre)
              et Historique actifs depuis E04/S2 ; « Renommer » retiré (renommage au clic direct sur le
              nom, demande demandeur 2026-12-12) ; la ligne Historique s'omet pour un non-propriétaire. */}
          <button
            type="button"
            data-board-pill
            ref={boardMenuTriggerRef}
            aria-label="Options du tableau"
            // Disclosure simple, pas de menu ARIA aux flèches : aria-haspopup retiré (revue quick S3,
            // même sort que le retrait fait sur NavDrawer — revue S2 finding 4).
            aria-expanded={boardMenuOpen}
            onClick={(e) => {
              e.currentTarget.focus();
              // Refermer le menu replie aussi la section Préférences (story-theme-sombre).
              setPrefsOpen(false);
              setBoardMenuOpen((open) => !open);
            }}
          >
            ⋮
          </button>

          {boardMenuOpen && (
            <>
              {/* Couche clic-hors transparent : tout clic en dehors referme le menu. */}
              <div className="board-menu-scrim" aria-hidden="true" onClick={() => closeBoardMenu()} />
              <div className="pill-floating board-menu" role="group" aria-label="Options du tableau">
                {/* L'entrée « Renommer » a été RETIRÉE à la demande du demandeur (2026-12-12) : le nom
                    se renommait déjà au clic direct dans la pilule — entrée redondante.
                    Préférences (story-theme-sombre REQ-01 + parité Miro, demande demandeur 2026-12-12) :
                    icône à gauche, chevron « › » à droite — clic ouvre le panneau latéral aligné sur la
                    hauteur de la ligne. Microcopy française factuelle (EXPERIENCE.md Voice and Tone). */}
                <button
                  type="button"
                  data-board-pill
                  ref={prefsRowRef}
                  aria-expanded={prefsOpen}
                  onClick={() => {
                    if (!prefsOpen) setPrefsTop(prefsRowRef.current?.offsetTop ?? 0); // hauteur de la ligne (chevron)
                    setPrefsOpen((open) => !open);
                  }}
                >
                  <IconPrefsSliders />Préférences<IconChevronRight />
                </button>
                {prefsOpen && (
                  /* Panneau secondaire même surface que le menu ⋮, ouvert à DROITE — les futurs
                     paramètres (dont admin) s'empilent ici avec la même forme icône + libellé. */
                  <div className="pill-floating board-menu-sub" role="group" aria-label="Préférences du tableau" style={{ top: prefsTop }}>
                    <button
                      type="button"
                      data-board-pill
                      aria-pressed={theme === 'light'}
                      onClick={() => chooseTheme('light')}
                    >
                      <IconSun />Clair{theme === 'light' && <IconCheck />}
                    </button>
                    <button
                      type="button"
                      data-board-pill
                      aria-pressed={theme === 'dark'}
                      onClick={() => chooseTheme('dark')}
                    >
                      <IconMoon />Sombre{theme === 'dark' && <IconCheck />}
                    </button>
                  </div>
                )}
                {/* Pas de code d'épopée dans le `title` : vocabulaire utilisateur uniquement, même sort
                  que les infobulles « Bientôt — … » de la tool-rail S4 (revue quick S3/S4).
                  E04/S2 : entrée Historique activée et réservée au PROPRIÉTAIRE du board — omise pour
                  tout autre membre (l'undo/redo S1 reste le filet personnel des autres). */}
                {canViewHistory && (
                  <button
                    type="button"
                    data-board-pill
                    title="Historique des versions du tableau"
                    onClick={() => { closeBoardMenu(); setVersionsOpen(true); }}
                  >
                    <IconHistoryClock />Historique
                  </button>
                )}
              </div>
            </>
          )}

          {thumbMenuOpen && canCustomizeThumb && (
            <>
              {/* Couche clic-hors — même sort que celle du menu ⋮ tableau. */}
              <div className="board-menu-scrim" aria-hidden="true" onClick={() => setThumbMenuOpen(false)} />
              <div className="thumb-picker-anchor">
                <ThumbnailPicker
                  thumbnail={board.thumbnail}
                  busy={thumbBusy}
                  onPickEmoji={(file) => void pickEmojiThumbnail(file)}
                  onChooseZone={startCropMode}
                  onUploadFile={(file) => void uploadBoardThumbnail(file)}
                  onReject={(message) => showToast(message)} // refus client nommé, vignette inchangée (REQ-07/08).
                  onReset={() => void resetBoardThumbnail()}
                />
              </div>
            </>
          )}
        </div>

        {/* E03/S3 (REQ-17b) : cloche de notifications in-app côté droit du chrome — badge compteur
            des non-lus, popover « {pseudo} vous a mentionné » + « Tout marquer comme lu » (Miro). */}
        <NotificationBell />

        {/* S5 : le label muet « Zoom % » quitte le header — DESIGN.md L178 proscrit le texte non
            contrôlable ; l'annonce aria-live du pourcentage vit désormais sur le widget bottom-right. */}
      </header>

      {/* S4 (REQ-09..REQ-12) + cycle de vie REQ-01/REQ-03 : tool-rail gauche flottante segmentée —
          outils à usage unique ; raccourcis V/T/R/O/D/H/N ; entrées réservées grisées « bientôt ». */}
      <ToolRail
        activeTool={pendingTool ? (pendingTool.kind === 'comment' ? 'comment' : pendingTool.kind === 'text' ? 'text' : pendingTool.kind === 'sticky' ? 'sticky' : pendingTool.kind === 'frame' ? 'frame' : pendingTool.kind === 'table' ? 'table' : pendingTool.shape) : handMode ? 'hand' : 'select'}
        emojiPanelOpen={emojiPanelOpen}
        // epic-import-tableau-miro S1 — signal fidèle du kind du pendingTool (l'id 'table' est partagé avec
        // le ShapeKind de contour ; la rail ne peut pas trancher seule depuis la chaîne activeTool).
        elementTableArmed={pendingTool?.kind === 'table'}
        onArm={(tool) => armTool(tool)}
        onArmSticky={(color) => armStickyWithColor(color)}
        stickyPaletteSignal={stickyPaletteSignal}
        frameFormatsSignal={frameFormatsSignal}
        onArmFrameFormat={(format) => armFrameFormat(format)}
        onToggleEmoji={() => setEmojiPanelOpen((open) => !open)}
        onNotify={(message) => showToast(message)}
        onInsertTemplate={(templateId) => void insertTemplateAtViewportCenter(templateId)}
        // epic-import-tableau-miro S2 (REQ-04) — l'entrée « Importer un export CSV Miro » du popover
        // Modèles déclenche le sélecteur fichier caché monté juste après la rail.
        onImportCsv={() => csvImportInputRef.current?.click()}
        customTemplates={customTemplates}
        onInsertCustomTemplate={(tpl) => void barInsertCustomTemplate(tpl)}
        onDeleteCustomTemplate={barDeleteCustomTemplate}
        // epic-historique-restaurable story 1 (REQ-06/REQ-07/REQ-10) — état fidèle de la pile personnelle
        // + mêmes chemins que les raccourcis Ctrl+Z / Ctrl+Y / Ctrl+Maj+Z.
        canUndo={undoState.canUndo}
        canRedo={undoState.canRedo}
        onUndo={() => void performUndo()}
        onRedo={() => void performRedo()}
      />

      {/* epic-import-tableau-miro S2 (REQ-04) — sélecteur fichier natif CACHÉ de l'import CSV Miro :
          sr-only + déclenchement par l'entrée du popover Modèles, même pattern que ThumbnailPicker.
          La valeur est remise à zéro à chaque choix : ré-importer le MÊME fichier déclenche aussi change. */}
      <input
        ref={csvImportInputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-import-csv-input
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void importMiroCsvFile(file);
        }}
      />

      {/* Story « voir qui est connecté dans la barre » — pile d'avatars des membres présents (snapshot
          serveur `presence.roster`), ancrée tout à droite du haut : À DROITE de l'icône de mise à jour,
          qui s'écarte vers la gauche via --presence-dock-width (demande 2026-12-12). INV-4 : pas de filtre par rôle. */}
      <PresenceStack members={rosterMembers} />

      {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
          (vpRef, selectedIds, éléments) ; aucun geste gelé n'est retouché (INV-1). */}
      <ZoomWidget
        zoomPercent={zoomPercent}
        hasElements={elements.length > 0}
        hasSelection={selectedIds.size > 0}
        onZoomOut={() => applyZoomTarget(vpRef.current.scale / ZOOM_STEP_FACTOR)}
        onZoomIn={() => applyZoomTarget(vpRef.current.scale * ZOOM_STEP_FACTOR)}
        onPreset={applyZoomTarget}
        onFitContent={fitToContent}
        onZoomToSelection={zoomToSelection}
      />

      {/* E04/S2 — panneau Historique : liste datée + restauration dans un NOUVEAU board. Le succès
          navigue vers le board créé (retour navigable, plan) ; au retour à l'accueil les récents se
          rechargent frais (HomeView récupère la liste au montage). Les refus nommés passent par le toast existant. */}
      {versionsOpen && (
        <VersionsModal
          boardId={boardId}
          onClose={() => setVersionsOpen(false)}
          onRestored={(newBoardId) => {
            window.location.hash = `#/board/${encodeURIComponent(newBoardId)}`;
          }}
          onError={(message) => showToast(message)}
        />
      )}

      {toast && (
        <div className={`toast${toast.error ? ' error' : ''}`} role="status">
          {toast.message}
        </div>
      )}

      {/* E02 story « Planifier le redémarrage averti » (E02-REQ-08) — pilule fixe type bandeau
          hors-ligne, haut-centre : message SERVEUR nommé affiché TEL QUEL + décompte local quand fourni.
          Région aria-live montée en PERMANENCE (doctrine ADV-11 du dépôt) : masquée sr-only vide au
          repos, le texte arrive par changement d'une région déjà présente dans le DOM. Non interactive :
          aucun geste n'est intercepté — pan/zoom restent libres pendant le compte à rebours. */}
      <div className={restartWarning ? 'pill-floating restart-warning-banner' : 'sr-only'} role="status">
        {restartWarning
          ? (
            <>
              {restartWarning.message}
              {restartWarning.secondsLeft !== null && restartWarning.secondsLeft > 0 && (
                // aria-hidden : le compteur décompté muterait la live region role="status" à chaque
                // tick — seuls les lecteurs d'écran annonceraient ~30 s de compte à rebours ; le message
                // serveur nommé seul doit être annoncé, une seule fois.
                <strong className="restart-countdown" aria-hidden="true">{restartWarning.secondsLeft} s</strong>
              )}
            </>
          )
          : ''}
      </div>

      <div className="canvas-area">
        {/* S6 (REQ-15/REQ-16) : le signal visuel de la multi-sélection est porté par la barre groupée
            elle-même ; l'annonce lecteurs d'écran (revue ADV-11 — région permanente dans le DOM) survit
            ici en sr-only, vide sous 2 éléments. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className="sr-only" role="status" aria-live="polite">
          {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
        </div>
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${(spacePan || handMode) && !dragging ? ' pan-ready' : ''}${boardPrefs.grid ? '' : ' grid-off'}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
          onLostPointerCapture={onBackgroundCancel}
          onDoubleClick={onDoubleClickBackground}
          // Complément de parité Miro : clic droit glissé = pan, clic droit simple sur post-it/texte/forme = menu ⋮ au curseur ;
          // le menu contexte navigateur reste préservé uniquement dans les champs d'édition texte.
          onContextMenu={(event) => {
            if (!(event.target instanceof Element && event.target.closest('input, textarea'))) event.preventDefault();
          }}
        >
          {/* Menu de parité Miro au clic droit simple (story-menu-clic-droit-parite-miro) — coque .ctx-menu
              clampée viewport, montée enfant direct du conteneur pour des coordonnées 1:1. */}
          {boardCtxPos && (
            <BoardContextMenu
              left={boardCtxPos.left}
              top={boardCtxPos.top}
              settings={boardPrefs}
              // Presse-papiers de session lu au montage du menu (ref — pas de re-render par copie ;
              // le menu est démonté/remonté à chaque ouverture, la photo reste fraîche).
              canPaste={clipboardRef.current !== null && clipboardRef.current.items.length > 0}
              onAction={handleBoardCtxAction}
              onToggle={(key) => toggleBoardPref(key)}
              onClose={closeBoardContextMenu}
            />
          )}
          <div ref={worldRef} className="world">
            {/* epic-cadre : cadres d'abord (sous les autres éléments — partition stable ci-dessus). */}
            {renderOrderElements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                resizeFramed={resizeFramedIds.has(el.id)}
                editing={el.id === editingId}
                linksInteractive={!spacePan && !handMode && pendingTool === null}
                reservedPseudo={reservedBy[el.id] ?? null}
                onFocusSelect={(event) => onElementFocusSelect(event, el)}
                onPointerDown={(event) => onElementPointerDown(event, el)}
                onPointerMove={onElementPointerMove}
                onPointerUp={onElementPointerUp}
                onPointerCancel={onElementPointerCancel}
                onLostPointerCapture={onElementPointerCancel}
                onStartEdit={() => {
                  // Saisie directe : double-clic sur un texte libre OU une forme (REQ-07 — édition
                  // interne du texte de forme ; LCK-1 bloque sinon — refus nommé).
                  if (el.lockLevel === 'none') setEditingId(el.id);
                  else {
                    const owner = el.lockedBy ?? '—';
                    showToast(
                      el.lockLevel === 'protected'
                        ? `Élément verrouillé (protégé) par ${owner}.`
                        : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
                    );
                  }
                }}
                commitText={(content) => void commitText(el.id, content)}
                commitCardContent={(content) => void commitCardContent(el.id, content)}
                commitFrameTitle={(title) => void commitFrameTitle(el.id, title)}
                cancelEdit={() => setEditingId(null)}
                // epic-import-tableau-miro S1 — édition cellule par cellule (REQ-02/REQ-03) : la cellule ciblée
                // est scopée à CET élément ; l'ajout de ligne ne porte que sur les tableaux.
                cellEdit={editingCell !== null && editingCell.id === el.id ? { row: editingCell.row, col: editingCell.col } : null}
                onStartCellEdit={(row, col) => startTableCellEdit(el, row, col)}
                commitCell={(row, col, value) => void commitTableCell(el.id, row, col, value)}
                cancelCellEdit={() => setEditingCell(null)}
                onAddRow={el.type === 'table' ? () => void addTableRowToBottom(el) : undefined}
              />
            ))}
            {/* story-redimensionnement-elements (REQ-01..REQ-03), recette Miro 2026-12-13 : cadre +
                pastilles rondes aux coins de la sélection redimensionnable — calque monde dans .world, taille d'écran constante
                via --cursor-inv-scale (styles.css). Les gestes des poignées ne traversent pas vers le
                canvas ; le geste lui-même vit dans les handlers onResizeHandle* ci-dessus. */}
            {resizableBox && (
              <div
                className="resize-overlay"
                aria-hidden="true"
                style={{ left: resizableBox.x, top: resizableBox.y, width: resizableBox.w, height: resizableBox.h }}
              >
                {RESIZE_CORNERS.map((corner) => (
                  <div
                    key={corner}
                    className={`resize-handle resize-${corner}`}
                    onPointerDown={(event) => onResizeHandlePointerDown(event, corner)}
                    onPointerMove={onResizeHandlePointerMove}
                    onPointerUp={onResizeHandlePointerUp}
                    onPointerCancel={cancelGroupResizeGesture}
                    onLostPointerCapture={cancelGroupResizeGesture}
                  />
                ))}
              </div>
            )}

            {/* E03/S1 (REQ-07 / REQ-08a) : silhouettes des prévisualisations de drag d'autres
                éditeurs — calque éphémère hors `elements` ; effacé par drag.end.remote, le
                resource.changed correspondant ou l'expiration orpheline à 3 s. */}
            {previewMoves.map((move) => {
              const el = elements.find((candidate) => candidate.id === move.id);
              return (
                <div
                  key={`drag-preview-${move.id}`}
                  className="drag-preview"
                  aria-hidden="true"
                  style={{ left: move.x, top: move.y, width: el?.w ?? undefined, height: el?.h ?? undefined }}
                />
              );
            })}
            {marqueeRect && (
              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
              <div
                className="marquee"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                  // Épaisseur d'écran ~constante malgré le scale du .world (revue ADV-10/ZOM-1 :
                  // 1px monde ≈ invisible à 25 %, gonflé à 4px à 400 %).
                  borderWidth: `${1.5 / vpRef.current.scale}px`,
                }}
              />
            )}
            {guideLines.map((guide, index) =>
              // Story smart-guides — guidelines du drag groupé en cours (REQ-01..REQ-08) : calque
              // monde éphémère dans .world comme le marquee ; trait d'écran constant via l'échelle
              // inverse --cursor-inv-scale posée par applyViewport() (EDGE-ZOOM). Vidées à tous les
              // chemins de fin de geste — jamais persistées (REQ-04).
              guide.axis === 'v' ? (
                <div
                  key={`smart-guide-${index}`}
                  aria-hidden="true"
                  className="smart-guide smart-guide-v"
                  style={{ left: guide.coord, top: guide.from, height: Math.max(1, guide.to - guide.from) }}
                />
              ) : (
                <div
                  key={`smart-guide-${index}`}
                  aria-hidden="true"
                  className="smart-guide smart-guide-h"
                  style={{ top: guide.coord, left: guide.from, width: Math.max(1, guide.to - guide.from) }}
                />
              ),
            )}
            {/* REQ-06 — aperçu live du tracé (retours demandeur) : UNIQUEMENT le contour de la forme
                armée — l'intérieur reprend le fond du canvas (--color-surface-canvas), pas de voile
                blanc pendant le geste. Calque monde dédié (INV-1). */}
            {/* epic-cadre — même calque monde pour le geste du cadre : contour simple, pas de classes
                shape-g (le rendu posé est un rectangle liseré fin, styles.css .frame-trace). */}
            {traceRect && traceRect.kind === 'frame' ? (
              <div
                className="shape-trace frame-trace"
                aria-hidden="true"
                style={{ left: traceRect.x, top: traceRect.y, width: traceRect.w, height: traceRect.h }}
              />
            ) : traceRect ? (
              <div
                className="shape-trace"
                aria-hidden="true"
                style={{ left: traceRect.x, top: traceRect.y, width: traceRect.w, height: traceRect.h }}
              >
                <span className={`shape-frame shape-g-${traceRect.kind}`} />
                <span
                  className={`shape-paint shape-g-${traceRect.kind}`}
                  style={{ background: 'var(--color-surface-canvas)' }}
                />
              </div>
            ) : null}
            {/* E03/S2 (REQ-10c/REQ-11) : curseurs des autres éditeurs — calque monde éphémère, glyph
                flèche couleur d'avatar + pastille pseudo nommée ; expiré à 5 s sans rafraîchissement ou
                immédiatement au retrait de la ligne serveur. A ne se voit jamais lui-même (exclusion socket). */}
            {/* Position peinte DIRECTEMENT en transform par la boucle rAF (revue fluide) — le style inline
                initial pose le curseur sur sa cible au montage, sans glissade depuis l'origine. */}
            {remoteCursors.map((peer) => {
              const avatar = cursorColorFor(peer.colorIndex);
              const target = cursorsRef.current.get(peer.userId)?.row;
              return (
                <div
                  key={`cursor-${peer.userId}`}
                  ref={(node) => registerCursorNode(peer.userId, node)}
                  className="remote-cursor"
                  aria-hidden="true"
                  style={{ transform: target ? `translate(${target.x}px, ${target.y}px)` : undefined, '--cursor-color': avatar, '--cursor-label-color': cursorLabelForeground(avatar) } as React.CSSProperties}
                >
                  {/* Calque d'échelle inverse isolé : la translation animée (parent) reste en unités monde ;
                      glyph + pastille gardent une taille d'écran constante via --cursor-inv-scale. */}
                  <div className="remote-cursor-visual">
                    <svg width="18" height="20" viewBox="0 0 15 17" className="remote-cursor-glyph">
                      <path
                        d="M1.4 0.9 L1.4 13.6 L4.7 10.7 L6.9 16.2 L9.4 15.1 L7.2 9.8 L11.6 9.4 Z"
                        fill="var(--cursor-color)"
                        stroke="#1A1B1E"
                        strokeWidth="1.1"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="remote-cursor-label">{peer.pseudo}</span>
                  </div>
                </div>
              );
            })}
            {/* E03/S3 : épingles Commentaire en coordonnées monde — calque DOM comme les curseurs S2,
                taille d'écran constante via l'échelle inverse --cursor-inv-scale. Le clic ouvre le fil.
                Les gestes canvas ne traversent pas (stopPropagation sur chaque couche).
                « Afficher les commentaires du tableau » (menu clic droit / maj.+C, REQ-16) masque les
                épingles — les fils serveur restent intacts, seule la visibilité bascule. */}
            {(boardPrefs.comments ? threads : []).map((thread) => (
              <div key={`comment-${thread.id}`} className="comment-anchor" style={{ left: thread.x, top: thread.y }}>
                <button
                  type="button"
                  data-comment-pin
                  aria-label={`Commentaire de ${thread.authorPseudo}${thread.replies.length > 0 ? ` — ${thread.replies.length} réponse${thread.replies.length > 1 ? 's' : ''}` : ''}`}
                  className={`comment-pin${openThreadId === thread.id ? ' open' : ''}`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => { setOpenThreadId(openThreadId === thread.id ? null : thread.id); setReplyBody(''); }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" />
                  </svg>
                  {thread.replies.length > 0 && <span className="comment-pin-count">{thread.replies.length}</span>}
                </button>
              </div>
            ))}

            {/* Composeur et fil ouvert sortis de .world → montés dans .canvas-container ci-dessous pour
                un bornage écran exact (jamais coupés hors bord droit/bas du viewport). */}
          </div>
          {/* Composeur d'épingle borné dans .canvas-container (ancré sur la position monde du clic ou de l'élément). */}
          {commentDraft && (
            <div ref={commentDraftPopRef} className="comment-popover-overlay" data-comment-popover>
              <div
                className="pill-floating comment-composer"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                {/* Parité Miro (miro-comment-zoom, 2026-12-14) : bulle MINCE une ligne — champ + flèche d'envoi.
                    Enter publie, Échap annule ; pas de boutons Publier/Annuler (Miro n'en montre aucun). */}
                <input
                  autoFocus
                  aria-label="Nouveau commentaire"
                  placeholder="Commentaire ou @mention"
                  maxLength={2001} // 1 de trop = le refus nommé du serveur se déclenche jamais sans le voir.
                  value={commentDraftBody}
                  onChange={(event) => setCommentDraftBody(event.currentTarget.value)}
                  className="comment-composer-input"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && commentDraftBody.trim().length > 0) void publishCommentDraft();
                    if (event.key === 'Escape') { event.stopPropagation(); setCommentDraft(null); setCommentDraftBody(''); }
                  }}
                />
                <button
                  type="button"
                  className="comment-composer-send"
                  aria-label="Publier le commentaire"
                  disabled={!commentDraftBody.trim()}
                  onClick={() => void publishCommentDraft()}
                >
                  ↑
                </button>
              </div>
            </div>
          )}

          {/* Popover du fil ouvert borné dans .canvas-container : réponses, composer de réponse, suppression. */}
          {openThread && (
            <div ref={openThreadPopRef} className="comment-popover-overlay" data-comment-popover>
              <div
                className="pill-floating comment-thread"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                <p className="comment-entry">
                  <strong>{openThread.authorPseudo}</strong> {openThread.body}
                </p>
                {openThread.replies.map((reply) => (
                  <p key={reply.id} className="comment-entry comment-reply">
                    <strong>{reply.authorPseudo}</strong> {reply.body}
                  </p>
                ))}
                {/* Suppression visible de tous : le serveur nomme le refus d'un tiers (REQ-18b,
                    comportement Miro) — jamais de fausse permission côté client. */}
                <button type="button" data-board-pill className="comment-delete" onClick={() => void deleteThread(openThread.id)}>Supprimer</button>
                <div className="comment-composer-actions">
                  <input
                    aria-label="Répondre"
                    placeholder="Répondre…"
                    maxLength={2001}
                    value={replyBody}
                    onChange={(event) => setReplyBody(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); void publishReply(); }
                    }}
                  />
                  <button type="button" data-board-pill disabled={!replyBody.trim()} onClick={() => void publishReply()}>Répondre</button>
                </div>
              </div>
            </div>
          )}
          {/* Story Pense-bête (REQ-10) — mini post-it curseur : calque écran HORS .world (taille fixe
              quel que soit le zoom), suivi du pointeur en mutation directe dans onPointerMove ; position
              initiale hors cadre jusqu'au premier mouvement. Monté uniquement sticky armé + couleur.
              pointer-events nul : l'aperçu ne vole jamais un geste au canvas. */}
          {stickyArmedColor && (
            <div
              ref={stickyPreviewRef}
              className="cursor-sticky"
              aria-hidden="true"
              style={{ background: stickyArmedColor, transform: 'translate(-9999px, -9999px)' }}
            />
          )}

          {/* S6 (REQ-15/REQ-16) → epic-toolbar-contextuel-element S1 : pilule contextuelle ancrée sur la
              sélection avec menu ⋮ terminal — montée dans .canvas-container pour des coordonnées 1:1 avec
              la projection écran ; les gestes canvas ne traversent pas la pilule (stopPropagation à la
              racine du composant). Les entrées câblées du menu dispatchent sur les handlers existants :
              performCopy/performDuplicate ci-dessus, barre E02 en dessous — aucun chemin presse-papiers
              ou verrou n'est recopié ni modifié (Never du plan). */}
          {selectedIds.size > 0 && (
            <SelectionActionBar
              ref={actionBarRef}
              selectedElements={selectedElements}
              allElements={elements}
              hasCopiedStyle={copiedStyle !== null}
              pseudo={pseudo}
              selectionBoxes={selectedElements.map(elementWorldBox)}
              containerRef={containerRef}
              vpRef={vpRef}
              onColor={barColor}
              onTextColor={barShapeTextColor}
        // Renégociation 2026-12-13 (« tout implémenté ») — moteur format posé des barres contextuelles (matrice P-7/P-8).
        onFormatFlag={(field) => barPayloadFlag(field)}
        onAlignSet={barAlignSet}
        onVAlignSet={barVAlignSet}
        onToggleHideAuthor={barToggleHideAuthor}
        onListSet={barListSet}
        onLineHeightSet={barLineHeightSet}
        onLinkSet={barLinkSet}
        onHighlightSet={barHighlightSet}
        onStrokeSet={barStrokeSet}
        onAuthorSet={barAuthorSet}
        onTagsSet={barTagsSet}
        onInsertEmoji={barInsertEmoji}
        onRequestComment={barOpenComment}
              onFontSizeStep={barFontSize}
              onFontSizeSet={barFontSizeSet}
              onFontChange={barFontChange}
              onSwitchType={barSwitchType}
              onStickySize={barStickySize}
              onLock={barLock}
              onUnlock={barUnlock}
              onDelete={barDelete}
              onCreateFrame={barCreateFrame} // epic-cadre story 3 (REQ-06) — le cadre naît de la sélection.
              onFrameRatio={barFrameRatio} // epic-cadre story 4 (REQ-13) — ratios purs mono-cadre.
              onMenuCopy={() => performCopy()} // S1 menu ⋮ REQ-04 — presse-papiers de session, zéro appel serveur.
              onMenuCopyLink={() => { void barCopyLink(); }} // Menu ⋮ « Copier le lien » — URL profonde + toast.
              onMenuDuplicate={() => { void performDuplicate(); }} // S1 menu ⋮ REQ-04 — copie décalée, presse-papiers inchangé.
              onMenuClearContent={barClearContent} // Relevé live Miro 2026-12-14 — « Effacer le contenu » du menu ⋮ câblé.
              onMenuCopyStyle={barCopyStyle}
              onMenuPasteStyle={barPasteStyle}
              onMenuCopyPng={barCopyPng}
              onMenuZOrder={barZOrder}
              onMenuMoveToLayer={barMoveToLayer}
              onMenuSaveTemplate={barSaveTemplate}
              onMenuExportCsv={barExportCsv}
              onMenuToggleInfo={barToggleInfo}
              openCtxRequest={openCtxRequest}
              onConsumeOpenCtx={consumeOpenCtx}
              boardCtxOpen={boardCtxPos !== null}
              /* Recette demandeur 2026-12-13 (renégociée) : pan caméra actif OU pan glissé non soldé →
                 pilule + menu cachés ; le latch `chromeHiddenByPan` persiste au relâcher et ne se solde que
                 sur un geste de sélection pointerdown existant (fond ou élément). Signaux LECTURE SEULES :
                 moteur gestures, viewport.ts et logique de sélection intouchés. */
              hiddenByPan={dragging || chromeHiddenByPan}
            />
          )}

          {/* M-7 — Panneau Info ancré bas-droite au-dessus du ZoomWidget (aucun HTML brut, fermable × / Échap). */}
          {infoElement && (() => {
            const box = elementWorldBox(infoElement);
            const fallbackAuthor =
              typeof infoElement.payload.author === 'string' && infoElement.payload.author.trim().length > 0
                ? infoElement.payload.author.trim()
                : null;
            // epic-gestion-comptes-admin story S2 (REQ-12) — le serveur résout déjà createdBy/updatedBy sur
            // DELETED_ACCOUNT_LABEL via les drapeaux *_by_deleted : la garde `??` suffit à ne JAMAIS replier
            // la dernière édition d'un compte supprimé sur son créateur (et une ligne legacy sans updatedBy
            // conserve le repli existant).
            const creatorName = infoElement.createdBy ?? fallbackAuthor;
            const editorName = infoElement.updatedBy ?? creatorName;
            const avatarStyleFor = (name: string | null) => {
              if (!name) return undefined;
              let hash = 0;
              for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
              const bg = cursorColorFor(hash % 12);
              return { backgroundColor: bg, color: cursorLabelForeground(bg) };
            };
            const lockLabel =
              infoElement.lockLevel === 'none'
                ? 'Déverrouillé'
                : infoElement.lockLevel === 'protected'
                  ? `Protégé par ${infoElement.lockedBy ?? '—'}`
                  : `Verrouillé par ${infoElement.lockedBy ?? '—'}`;
            return (
              <aside
                className="pill-floating element-info-panel"
                role="dialog"
                aria-label="Informations sur l’élément"
                data-info-panel
                onPointerDown={(event) => event.stopPropagation()}
                onDoubleClick={(event) => event.stopPropagation()}
              >
                <div className="element-info-header">
                  <span className="element-info-title">Informations</span>
                  <button
                    type="button"
                    data-info-panel
                    className="element-info-close"
                    aria-label="Fermer le panneau d’informations"
                    onClick={() => setInfoElementId(null)}
                  >
                    ×
                  </button>
                </div>
                <div className="element-info-section">
                  <div className="element-info-person">
                    <span className="element-info-avatar" style={avatarStyleFor(creatorName)} aria-hidden="true">
                      {creatorName ? creatorName.charAt(0).toUpperCase() : '—'}
                    </span>
                    <div className="element-info-person-meta">
                      <span className="element-info-label">Créé</span>
                      <span className="element-info-value" data-info-creator>{creatorName ?? '—'}</span>
                      <span className="element-info-date" data-info-created-at>{formatFrenchDateTime(infoElement.createdAt)}</span>
                    </div>
                  </div>
                  <div className="element-info-person">
                    <span className="element-info-avatar" style={avatarStyleFor(editorName)} aria-hidden="true">
                      {editorName ? editorName.charAt(0).toUpperCase() : '—'}
                    </span>
                    <div className="element-info-person-meta">
                      <span className="element-info-label">Dernière modification</span>
                      <span className="element-info-value" data-info-editor>{editorName ?? '—'}</span>
                      <span className="element-info-date" data-info-updated-at>{formatFrenchDateTime(infoElement.updatedAt)}</span>
                    </div>
                  </div>
                </div>
                <dl className="element-info-grid">
                  <dt>Type</dt>
                  <dd data-info-type>{ELEMENT_TYPE_LABELS[infoElement.type]}</dd>
                  <dt>Dimensions</dt>
                  <dd data-info-size>{`${Math.round(box.w)} × ${Math.round(box.h)}`}</dd>
                  <dt>Position</dt>
                  <dd data-info-position>{`(${Math.round(infoElement.x)}, ${Math.round(infoElement.y)})`}</dd>
                  <dt>Verrou</dt>
                  <dd data-info-lock>{lockLabel}</dd>
                </dl>
              </aside>
            );
          })()}

          {/* story-vignettes-personnalisees-miro (REQ-04/REQ-05) — mode recadrage 1:1 : voile tamisé ~55 %
              porté par l'ombre géante du cadre (la sélection reste éclairée dessous), équerres de coins au
              ratio constant, barre haute copy exact Miro. L'overlay couvre le conteneur entier : les gestes
              canvas et le chrome sont bloqués pendant le geste — c'est un mode modal assumé. */}
          {cropOpen && (
            /* Modal propre : AUCUN geste ne traverse ce voile — le stopPropagation à la racine empêche
               le conteneur canvas d'armer marquee/pan et de reprendre la capture pointeur quand un clic
               tombe sur le cadre OU sur les boutons de la barre (retours demandeur 2026-12-11). */
            <div className="crop-overlay" role="dialog" aria-label="Choisir la zone de vignette" onPointerDown={(event) => event.stopPropagation()}>
              <div
                ref={cropFrameRef}
                className="crop-frame"
                // stopPropagation OBLIGATOIRE comme sur les équerres : sans lui le pointerdown remontait
                // au conteneur canvas qui arme son marquee et REPREND LA CAPTURE POINTEUR — le cadre ne
                // bougeait plus jamais (retour demandeur 2026-12-11).
                onPointerDown={(event) => { event.stopPropagation(); beginCropGesture(event, 'drag'); }}
                onPointerMove={onCropGestureMove}
                onPointerUp={endCropGesture}
                onPointerCancel={endCropGesture}
              >
                {CROP_CORNERS.map(({ corner, v }) => (
                  <span
                    key={corner}
                    className={`crop-handle crop-${corner}`}
                    onPointerDown={(event) => { event.stopPropagation(); beginCropGesture(event, 'resize', v); }}
                    onPointerMove={onCropGestureMove}
                    onPointerUp={endCropGesture}
                    onPointerCancel={endCropGesture}
                  />
                ))}
              </div>
              {/* Barre flottante HAUT — copy exact des boutons Miro (#flux-choix-zone). */}
              <div className="pill-floating crop-bar">
                {/* data-crop-bar : exclusion du habillage button:not(...) générique — sans elle le fond
                    blanc écrasait l'encre de .crop-apply (label clair sur clair = bouton vide). */}
                <button type="button" data-crop-bar className="crop-apply" disabled={cropSaving} onClick={() => void applyCropZone()}>
                  {cropSaving ? 'Enregistrement…' : '✓ Appliquer en tant que vignette'}
                </button>
                <button type="button" data-crop-bar className="crop-cancel" disabled={cropSaving} onClick={cancelCrop}>Annuler</button>
              </div>
            </div>
          )}
        </div>

        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
        <NavDrawer
          open={navDrawerOpen}
          onClose={() => setNavDrawerOpen(false)}
          pseudo={pseudo}
          onLogout={onLogout}
          isAdmin={isAdmin}
          onOpenSettings={onOpenSettings}
        />

        {/* Story Émojis OpenMoji (REQ-13/REQ-15) — panneau non modal ancré près de la rail gauche :
            recherche FR/EN 100 % locale, pose au clic sans refermer ; Échap / clic-hors rendent le
            focus au déclencheur. L'Échap du panneau est consommé en capture par EmojiPanel lui-même —
            la cascade clavier du board n'a pas de branche émoji à ajouter (precedent rail). */}
        {emojiPanelOpen && <EmojiPanel onPick={(entry) => void placeEmojiAt(entry)} onClose={closeEmojiPanel} />}
      </div>
    </div>
  );
}

/** Polygones en coordonnées [0..100] miroirs des clip-path de styles.css — utilisés uniquement quand
 *  une forme porte un remplissage `transparent` pour tracer son contour fin sans remplir l'intérieur. */
const SHAPE_TRANSPARENT_POLYGONS: Readonly<Record<string, string>> = {
  diamond: '50,0 100,50 50,100 0,50',
  star: '50,0 61.2,34.6 97.6,34.6 68.1,55.9 79.4,90.5 50,69 20.6,90.5 31.9,55.9 2.4,34.6 38.8,34.6',
  triangle: '50,0 100,100 0,100',
  callout: '6,0 94,0 100,8 100,72 94,80 30,80 14,100 18,80 6,80 0,72 0,8',
  'text-block': '0,0 100,0 100,20 62,20 62,82 74,82 74,100 26,100 26,82 38,82 38,20 0,20',
  document: '0,0 79,0 100,21 100,100 0,100',
  note: '0,0 100,0 100,72 76,100 0,100',
  parallelogram: '24,0 100,0 76,100 0,100',
  'arrow-right': '0,32 58,32 58,6 100,50 58,94 58,74 0,74',
  'arrow-left': '0,50 42,6 42,32 100,32 100,74 42,74 42,94',
  'double-arrow': '0,50 18,22 18,38 82,38 82,22 100,50 82,78 82,62 18,62 18,78',
  pentagon: '50,0 97.6,34.6 79.4,90.5 20.6,90.5 2.4,34.6',
  hexagon: '24,6 76,6 100,50 76,94 24,94 0,50',
  octagon: '30,0 70,0 100,30 100,70 70,100 30,100 0,70 0,30',
  trapezoid: '28,0 72,0 100,100 0,100',
  burst: '50,1 64,16.3 84.6,15.4 83.7,36 99,50 83.7,64 84.6,84.6 64,83.7 50,99 36,83.7 15.4,84.6 16.3,64 1,50 16.3,36 15.4,15.4 36,16.3',
  cross: '36,2 64,2 64,36 98,36 98,64 64,64 64,98 36,98 36,64 2,64 2,36 36,36',
  'brace-left': '79.9,1.9 60.1,5.1 40.7,11.5 25.9,21.1 14.7,34.3 6.7,44.2 0.4,50 6.7,55.8 14.7,65.7 25.9,78.9 40.7,88.5 60.1,94.9 79.9,98.1 84.1,93.9 65.9,91.1 49.3,85.5 36.1,77.1 25.3,64.3 17.3,54.2 11.6,50 17.3,45.8 25.3,35.7 36.1,22.9 49.3,14.5 65.9,8.9 84.1,6.1',
  'brace-right': '20.1,1.9 39.9,5.1 59.3,11.5 74.1,21.1 85.3,34.3 93.3,44.2 99.6,50 93.3,55.8 85.3,65.7 74.1,78.9 59.3,88.5 39.9,94.9 20.1,98.1 15.9,93.9 34.1,91.1 50.7,85.5 63.9,77.1 74.7,64.3 82.7,54.2 88.4,50 82.7,45.8 74.7,35.7 63.9,22.9 50.7,14.5 34.1,8.9 15.9,6.1',
  step: '0,10 62,10 98,50 62,90 0,90 32,50',
  'pentagon-arrow': '0,10 72,10 100,50 72,90 0,90',
};

/** Rendu d'un élément du board (texte enrichi, forme, image, pense-bête, émoji, cadre). */
function ElementView({
  el,
  selected,
  /** Recette Miro 2026-12-13 — élément couvert par la boîte à poignées englobante : son outline propre
   *  est masqué (un seul liseré visible). Purement décoratif — aucun effet sur la sélection ni les gestes. */
  resizeFramed,
  editing,
  linksInteractive = true,
  reservedPseudo,
  onFocusSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onStartEdit,
  commitText,
  commitCardContent,
  commitFrameTitle,
  cancelEdit,
  cellEdit = null,
  onStartCellEdit,
  commitCell,
  cancelCellEdit,
  onAddRow,
}: {
  el: BoardElement;
  selected: boolean;
  /** Recette Miro 2026-12-13 — voir le destructuring : masque l'outline propre sous .resize-overlay. */
  resizeFramed?: boolean;
  editing: boolean;
  /** Désactive l'interception des liens pendant un pan (Espace/Main) ou un outil armé. */
  linksInteractive?: boolean;
  /** E03/S2 (REQ-12a) : pseudo du membre qui édite cet élément chez les AUTRES clients —
   *  anneau d'édition + nom tant que la réservation tient, retiré à edit.released/coupure. */
  reservedPseudo?: string | null;
  /** REQ-25 : foyer clavier sur l'élément = le sélectionner (le parent tranche :focus-visible). */
  onFocusSelect: (event: React.FocusEvent<HTMLDivElement>) => void;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** Perte de capture pointeur sans pointercancel : même annulation propre (revue ADV-12/EDGE-8). */
  onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) => void;
  onStartEdit: () => void;
  commitText: (content: string) => void;
  /** REQ-07 / story Pense-bête — commit du texte interne d'une forme OU d'un sticky : charge additive
   *  PATCH {payload:{content}}. Contrairement au texte libre, une forme comme un sticky ne sont
   *  JAMAIS supprimés sur contenu vide (décision Design Notes tracée dans CanvasBoard). */
  commitCardContent: (content: string) => void;
  /** epic-cadre REQ-08 — persistance du titre d'un cadre : PATCH {payload:{title}} strictement Entrée/blur ;
   *  vide ou inchangé côté parent = aucune écriture. PAS le textarea-blur des formes : Entrée valide, Échap annule. */
  commitFrameTitle: (title: string) => void;
  /** epic-cadre REQ-08 — fermeture STRICTE de l'édition du titre (Échap) : aucun appel serveur, titre inchangé. */
  cancelEdit: () => void;
  /** epic-import-tableau-miro S1 — cellule ciblée par l'édition inline de CE tableau ; null ailleurs.
   *  La cellule porte un champ texte autoFocus : Entrée/blur commitent (PATCH matrice entière), Échap
   *  annule sans écriture — contrat strict miroir du titre de cadre. */
  cellEdit?: { row: number; col: number } | null;
  /** epic-import-tableau-miro S1 REQ-02 — ouverture de l'édition d'une cellule (double-clic) ; le parent
   *  tranche les verrous LCK-1 avec le refus nommé, comme onStartEdit. */
  onStartCellEdit?: (row: number, col: number) => void;
  /** epic-import-tableau-miro S1 REQ-02 — commit d'une cellule : le parent remplace la matrice par PATCH. */
  commitCell?: (row: number, col: number, value: string) => void;
  /** epic-import-tableau-miro S1 — fermeture STRICTE de l'édition d'une cellule (Échap) : aucune écriture. */
  cancelCellEdit?: () => void;
  /** epic-import-tableau-miro S1 REQ-03 — demande d'ajout d'une ligne sous la dernière (affordance « + »). */
  onAddRow?: () => void;
}) {
  const base = `element element-${el.type}${selected ? ' selected' : ''}${resizeFramed ? ' resize-framed' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}${reservedPseudo ? ' edit-ring' : ''}`;

  /** epic-cadre — garde d'annulation du titre de cadre : Échap marque l'édition annulée pour que le blur
   *  déclenché par le démontage de l'input n'écrive JAMAIS (contrat strict Entrée valide / Échap annule).
   *  Re-armé à chaque ouverture de l'édition ; consommé par le handler blur. */
  const frameTitleCancelledRef = useRef(false);
  /** epic-import-tableau-miro S1 — même garde d'annulation pour la cellule éditée : Échap marque l'édition
   *  annulée pour que le blur du démontage n'écrive JAMAIS ; re-armé à chaque ouverture, consommé au blur. */
  const cellEditCancelledRef = useRef(false);
  useEffect(() => {
    if (cellEdit !== null) cellEditCancelledRef.current = false; // nouvelle cellule éditée → garde neutre.
  }, [cellEdit]);
  /** Correctif S5 régression — marqueur « pointerdown d'origine sur .frame-header » : la capture pointeur du
   *  geste de clic re-cible mouseup/click/dblclick sur la racine (spec Pointer Events), donc le dblclick natif
   *  n'atteint jamais l'en-tête enfant ; la racine consulte ce marqueur pour ouvrir l'édition comme Miro.
   *  Ref DOM pur — AUCUN state ajouté à un geste (doctrine GPU inchangée). */
  const frameHeaderHitRef = useRef(false);
  useEffect(() => {
    if (editing && el.type === 'frame') frameTitleCancelledRef.current = false; // nouvelle édition → garde neutre.
  }, [editing, el.type]);

  if (el.type === 'text') {
    return (
      <div
        className={base}
        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
        /* Story lettrage (REQ-12) — la famille du lettrage rejoint la taille au style RACINE du texte : le
           contenu ET le champ d'édition héritent de LA famille réellement rendue (`renderedFontFamilyId`). */
        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px`, fontFamily: `'${renderedFontFamilyId(el.payload.fontFamily)}'` }}
        tabIndex={0} // REQ-25 : l'élément entre dans l'ordre de tabulation (chrome puis éléments)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {editing ? (
          <textarea
            rows={1}
            className="text-input"
            style={formattedContentStyle(el.payload)}
            defaultValue={String(el.payload.content ?? '')}
            autoFocus
            onBlur={(event) => commitText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
              event.stopPropagation();
            }}
            onInput={(event) => fitTextarea(event.currentTarget)} // F6c : le cadre grandit à chaque frappe
            ref={fitTextarea}
          />
        ) : (
          formattedContentNode(el.payload, 'text-content', undefined, linksInteractive)
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? 'rectangle');
    const shapeFill = String(el.payload.color ?? SHAPE_PLACE_COLOR);
    const isTransparent = shapeFill === 'transparent';
    const transparentPolygon = isTransparent ? SHAPE_TRANSPARENT_POLYGONS[shape] : undefined;
    // Parité Miro (P-2) : couleur du texte indépendante (`payload.textColor`) avec repli `shapeInk(shapeFill)`.
    const shapeInkColor = renderedShapeTextColor(el.payload);
    // Revue quick 2026-12-13 (finding P-7 ◌) — la bordure suit LA SILHOUETTE : les formes polygonales portent un
    // tracé SVG `non-scaling-stroke` posé AU-DESSUS de la peinture (même mécanique que l'outline transparent),
    // jamais une bordure CSS rectangulaire autour de la boîte d'englobement. Les box nues gardent la bordure CSS.
    const strokeColor = typeof el.payload.strokeColor === 'string' ? el.payload.strokeColor : null;
    const strokeWidthPx =
      typeof el.payload.strokeWidth === 'number' && Number.isFinite(el.payload.strokeWidth)
        ? Math.round(el.payload.strokeWidth as number)
        : 2;
    const silhouettePoints = strokeColor !== null ? SHAPE_TRANSPARENT_POLYGONS[shape] : undefined;
    const shapeContentFont: React.CSSProperties = { fontSize: `${renderedFontSize(el.payload)}px`, fontFamily: `'${renderedFontFamilyId(el.payload.fontFamily)}'` };
    return (
      <div
        className={`${base} element-shape-${shape}${isTransparent ? ' is-transparent' : ''}`}
        data-element-id={el.id}
        style={{
          left: el.x,
          top: el.y,
          width: el.w ?? undefined,
          height: el.h ?? undefined,
          // Renégociation 2026-12-13 — bordure ◌ posée par la barre (P-7) : champ absent = aucune bordure
          // (historique). Polygones → tracé SVG silhouette ; box nues → bordure CSS exacte.
          ...(strokeColor !== null && silhouettePoints === undefined
            ? { border: `${strokeWidthPx}px solid ${strokeColor}` }
            : {}),
        }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        // Double-clic = éditer le texte interne de la forme (REQ-07) ; LCK-1 tranché par le parent.
        onDoubleClick={(event) => { event.stopPropagation(); onStartEdit(); }}
      >
        {/* Silhouette à deux calques : sur fond transparent, les formes box portent une bordure CSS et les
            formes polygonales portent un SVG outline `non-scaling-stroke` pour laisser voir le canvas dessous. */}
        <span className={`shape-frame shape-g-${shape}`} aria-hidden="true">
          {transparentPolygon && (
            <svg
              className="shape-transparent-outline"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                points={transparentPolygon}
                fill="none"
                stroke="var(--color-ink)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
        </span>
        <span className={`shape-paint shape-g-${shape}`} style={{ background: shapeFill }} />
        {silhouettePoints !== undefined && strokeColor !== null && (
          <svg
            className="shape-stroke-outline"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon
              points={silhouettePoints}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidthPx}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {editing ? (
          // REQ-07 + parité affichage ⇄ édition : même wrapper flex align/vAlign et mêmes styles B/I/U/S que .shape-content.
          <div className="shape-edit-wrap" style={{ justifyContent: vAlignJustify(el.payload.vAlign) }}>
            <textarea
              rows={1}
              className="text-input shape-content-input"
              style={formattedContentStyle(el.payload, { ...shapeContentFont, color: shapeInkColor })}
              defaultValue={String(el.payload.content ?? '')}
              autoFocus
              onBlur={(event) => commitCardContent(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
                event.stopPropagation();
              }}
              onInput={(event) => fitTextarea(event.currentTarget)}
              ref={fitTextarea}
            />
          </div>
        ) : (
          formattedContentNode(el.payload, 'shape-content', { ...shapeContentFont, color: shapeInkColor }, linksInteractive)
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'table') {
    // epic-import-tableau-miro S1 (REQ-02/REQ-03) — grille cellulaire rendue depuis payload.rows ; matrice
    // absente ⇒ gabarit vide 5×5 (Design Notes). Édition cellule au double-clic → champ inline (contrat
    // miroir titre de cadre : Entrée valide / blur committe, Échap annule sans écriture) ; l'affordance « + »
    // sous la dernière row — table sélectionnée et déverrouillée seulement — ajoute une ligne à la demande.
    const rows = tableRowsOf(el);
    const cols = Math.max(1, ...rows.map((line) => (Array.isArray(line) ? line.length : 1)));
    return (
      <div
        className={`${base} element-table`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        // Le double-clic des CELLULES ouvre l'éditeur (handler par cellule) ; ailleurs la table n'est pas
        // éditable en S1 — jamais de texte fantôme posé sur elle, et les cellules stoppent leur propagation.
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {/* Grille CSS : les filets des cellules sont portés par le fond du conteneur (gap 1 px).
            Colonnes en repeat(cols, minmax(0,1fr)) — la largeur vient des styles stockés w/h. */}
        <div className="element-table-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {rows.map((line, rowIndex) =>
            Array.from({ length: cols }, (_unused, colIndex) => {
              const cellText = String(line?.[colIndex] ?? '');
              const isEditingCell = cellEdit !== null && cellEdit.row === rowIndex && cellEdit.col === colIndex;
              return (
                <div
                  key={`${rowIndex}:${colIndex}`}
                  className="element-table-cell"
                  title={isEditingCell ? undefined : 'Double-clic pour éditer la cellule'}
                  onDoubleClick={(event) => { event.stopPropagation(); onStartCellEdit?.(rowIndex, colIndex); }}
                >
                  {isEditingCell ? (
                    // maxLength aligné sur la borne serveur (400) : au-delà, un 400 fermerait l'édition en
                    // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source).
                    <input
                      className="element-table-cell-input"
                      aria-label={`Cellule ligne ${rowIndex + 1}, colonne ${colIndex + 1}`}
                      defaultValue={cellText}
                      maxLength={TABLE_CELL_MAX_LENGTH}
                      autoFocus
                      onKeyDown={(event) => {
                        // isComposing : l'Entrée IME ne soumet pas une saisie incomplète (precedent titre cadre).
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } // valide via le commit blur.
                        else if (event.key === 'Escape') { cellEditCancelledRef.current = true; cancelCellEdit?.(); } // annulation STRICTE — aucune écriture.
                        event.stopPropagation();
                      }}
                      onBlur={(event) => {
                        // Blur après démontage ou Échap déjà consommé : rien n'est écrit (contrat titre cadre).
                        if (cellEditCancelledRef.current) { cellEditCancelledRef.current = false; return; }
                        commitCell?.(rowIndex, colIndex, event.currentTarget.value);
                      }}
                    />
                  ) : (
                    <span className="element-table-cell-text">{cellText}</span>
                  )}
                </div>
              );
            }),
          )}
        </div>
        {/* REQ-03 — ajout de ligne À LA DEMANDE : « + » sous la dernière row, table sélectionnée et
            DÉVERROUILLÉE seulement (Design Notes) ; verrous refusés nommément côté board si rendu périmé. */}
        {selected && el.lockLevel === 'none' && onAddRow && (
          <button
            type="button"
            className="element-table-add-row"
            aria-label={`Ajouter une ligne en bas du tableau (${rows.length} lignes)`}
            title="Ajouter une ligne"
            onPointerDown={(event) => event.stopPropagation()} // l'affordance ne déclenche jamais un geste de drag/sélection.
            onClick={(event) => { event.stopPropagation(); onAddRow(); }}
          >
            +
          </button>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'sticky') {
    // Story Pense-bête (REQ-09) — carte papier au fond stocké de la palette figée ; texte interne
    // centré réutilisant la chaîne additive des formes (jamais de suppression sur contenu vide).
    const fill = String(el.payload.color ?? STICKY_FALLBACK_FILL);
    const stickyInkColor = shapeInk(fill); // encre lisible selon la luminance — même règle que les formes.
    /* Story lettrage (REQ-12/REQ-11) — police + taille du CONTENU interne du pense-bête : mêmes miroirs purs
       que la pilule ; le rendu héritait jusque-là des variables CSS (≠ mirror véridique, Design Notes). */
    const stickyContentFont: React.CSSProperties = { fontSize: `${renderedFontSize(el.payload)}px`, fontFamily: `'${renderedFontFamilyId(el.payload.fontFamily)}'` };
    const showAuthorChip =
      typeof el.payload.author === 'string' &&
      el.payload.author.length > 0 &&
      el.payload.hideAuthor !== true;
    const hasTagChips = Array.isArray(el.payload.tags) && el.payload.tags.length > 0;
    const metaChipStyle: React.CSSProperties = {
      color: stickyInkColor,
      background: stickyInkColor === '#1f2328' ? 'rgba(31, 35, 40, 0.12)' : 'rgba(255, 255, 255, 0.18)',
    };
    return (
      <div
        className={`${base} element-sticky`}
        data-element-id={el.id}
        style={{
          left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, background: fill,
        }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        // Double-clic = éditer le texte interne (REQ-09) ; LCK-1 tranché par le parent, comme les formes.
        onDoubleClick={(event) => { event.stopPropagation(); onStartEdit(); }}
      >
        {editing ? (
          <div className="sticky-edit-wrap" style={{ justifyContent: vAlignJustify(el.payload.vAlign) }}>
            <textarea
              rows={1}
              className="text-input sticky-content-input"
              style={formattedContentStyle(el.payload, { ...stickyContentFont, color: stickyInkColor })}
              defaultValue={String(el.payload.content ?? '')}
              autoFocus
              onBlur={(event) => commitCardContent(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
                event.stopPropagation();
              }}
              onInput={(event) => fitTextarea(event.currentTarget)}
              ref={fitTextarea}
            />
          </div>
        ) : (
          formattedContentNode(el.payload, 'sticky-content', { ...stickyContentFont, color: stickyInkColor }, linksInteractive)
        )}
        {/* Renégociation 2026-12-13 (matrice P-8) — attribution et étiquettes du post-it : puces sous le contenu.
            Aucun champ visible → RIEN au DOM (parité Miro : pas de puce vide). */}
        {(showAuthorChip || hasTagChips) && (
          <span className="sticky-meta">
            {showAuthorChip && (
              <span className="sticky-author-chip" style={metaChipStyle}>✍️ {el.payload.author}</span>
            )}
            {(el.payload.tags ?? []).map((tag, index) => (
              <span key={`${index}-${tag}`} className="sticky-tag-chip" style={metaChipStyle}>{tag}</span>
            ))}
          </span>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'frame') {
    // epic-cadre (REQ-07/REQ-08) — rectangle blanc liseré fin + TITRE EN EN-TÊTE, absent tant que
    // l'utilisateur n'a pas titré. Édition : double-clic sur l'en-tête → input inline maxLength 80,
    // Entrée = PATCH {payload:{title}}, Échap/blur-sans-changement = rien n'est écrit.
    // epic-cadre story 5 (REQ-17) — classe `is-nested` dérivée du payload.frameId au rendu : le CSS pur
    // cache le titre AU REPOS de l'imbriqué non survolé/non sélectionné et dessine un léger contour au
    // survol comme à la sélection — aucun état React, l'édition reste accessible une fois sélectionnée.
    const title = el.payload.title === undefined ? '' : String(el.payload.title);
    const nestedClass = typeof el.payload.frameId === 'string' && el.payload.frameId !== null ? ' is-nested' : '';
    return (
      <div
        className={`${base}${nestedClass}`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        /* Correctif S5 régression — marqueur « down d'origine SUR l'en-tête » pris AVANT CAPTURE : le geste de
           clic capture son pointeur (drag existant, INV-T1 inchangé), ce qui re-cible mouseup/click/dblclick sur
           ce div selon la spec Pointer Events ; le dblclick natif n'atteint donc JAMAIS l'en-tête enfant. La racine
           tranche « double-clic SUR l'en-tête » via ce marqueur DOM pur — aucun state ajouté à un geste. */
        onPointerDownCapture={(event) => {
          frameHeaderHitRef.current = Boolean((event.target as HTMLElement | null)?.closest?.('.frame-header'));
        }}
        // Double-clic hors en-tête avalé : jamais de texte fantôme créé sur le fond (comme l'image F12a).
        // Un dblclick RETARGETÉ ici par la capture pointeur ouvre l'édition UNIQUEMENT si le pointerdown d'origine
        // portait sur l'en-tête ; l'enfant garde son handler pour les cas sans capture (cadre verrouillé).
        onDoubleClick={(event) => {
          event.stopPropagation();
          if (!frameHeaderHitRef.current) return;
          frameHeaderHitRef.current = false;
          onStartEdit();
        }}
      >
        {/* En-tête — zone de double-clic pour l'édition du titre ; LCK-1 tranché par le parent
            (onStartEdit : verrou = refus nommé, jamais muet). */}
        <span className="frame-header" onDoubleClick={(event) => { event.stopPropagation(); onStartEdit(); }}>
          {editing ? (
            // maxLength=80 aligné sur la borne serveur : au-delà, un 400 fermerait l'édition en
            // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source de vérité).
            <input
              className="frame-title-input"
              aria-label="Titre du cadre"
              defaultValue={title}
              maxLength={80}
              autoFocus
              onKeyDown={(event) => {
                // isComposing : l'Entrée IME de confirmation ne soumet pas un titre incomplet (precedent board).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } // valide via le commit blur.
                else if (event.key === 'Escape') { frameTitleCancelledRef.current = true; cancelEdit(); } // annulation STRICTE — aucun PATCH.
                event.stopPropagation();
              }}
              onBlur={(event) => {
                // Blur après démontage ou Échap déjà consommé : rien n'est écrit ; blur avec changement → commit,
                // blur sans changement (ou titre vide) : le parent ne fait AUCUNE requête.
                if (frameTitleCancelledRef.current) { frameTitleCancelledRef.current = false; return; }
                commitFrameTitle(event.currentTarget.value);
              }}
            />
          ) : title ? (
            <span className="frame-title">{title}</span>
          ) : null}
        </span>
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'emoji') {
    // Story Émojis OpenMoji (REQ-15) — visuel SVG same-origin du jeu embarqué ; pas de contenu texte
    // (contraire à shape/sticky), double-clic avalé comme pour l'image. w/h stockés au posage,
    // repli DOM sur le gabarit 120×120 si une ligne héritée n'en portait pas.
    return (
      <div
        className={base}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? EMOJI_PLACE_SIZE, height: el.h ?? EMOJI_PLACE_SIZE }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => event.stopPropagation()} // pas d'édition — comme l'image (F12a)
      >
        <img src={`/openmoji/emoji/${String(el.payload.emoji ?? '')}`} alt="" draggable={false} />
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  // image — payload.url est un chemin local servi par l'outil (stockage au posage, F9a)
  return (
    <div
      className={base}
      data-element-id={el.id}
      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
      tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
      onFocus={onFocusSelect}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
    </div>
  );
}