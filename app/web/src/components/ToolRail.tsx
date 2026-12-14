import { useEffect, useRef, useState } from 'react';
import type { ReactNode, SVGProps } from 'react';
import { ApiError, api, type ShapeKind } from '../api';
import { FRAME_FORMATS, MIRO_STICKY_PALETTE, SHAPE_OPTIONS, frameFormatSize, pendingToolFromArm as pendingToolFromArmPure, type ArmableTool, type FrameFormatId } from '../selection';
import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS } from '../templates';
import type { CustomTemplate } from '../element-export';

/** Outil en attente posé sur le canvas — usage unique façon Miro (REQ-01, renégociation
 *  demandeur 2026-12-11) : consommé dès le clic de posage, retour Sélection immédiat.
 *  Story Pense-bête (REQ-10) : `sticky` armé SANS couleur ouvre le menu figé ; chaque swatch arme
 *  AVEC la couleur choisie — le pose au clic n'exige qu'un sticky coloré.
 *  epic-cadre (story 1) : `frame` se trace au drag ou se pose au clic seul — même geste que les formes.
 *  epic-cadre (story 2, REQ-03) : `format` porte le format figé choisi dans le menu ; absent ou
 *  'custom' = geste libre story 1 intact. Seul un choix de tuile arme JAMAIS une ouverture de menu.
 *  epic-import-tableau-miro S1 (REQ-01) : `table` — LE TYPE D'ÉLÉMENT tableau posé au clic d'un gabarit
 *  vide 5×5 ; à ne PAS confondre avec le ShapeKind 'table' (forme de contour du popover Formes). */
export type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: ShapeKind } | { kind: 'comment' } | { kind: 'sticky'; color?: string } | { kind: 'frame'; format?: FrameFormatId } | { kind: 'table' };

/** Story Pense-bête (REQ-09/REQ-10) — PALETTE FIGÉE de 16 couleurs Miro (source unique MIRO_STICKY_PALETTE
 *  dans selection.ts). Menu du rail, mini post-it curseur, pose et palette barre consomment les mêmes 16 teintes. */
export const STICKY_COLORS: readonly string[] = MIRO_STICKY_PALETTE;

/** Nom par défaut fixe des tableaux créés via « Créer un tableau vierge » — même convention que le
 *  bouton « + » du drawer (NavDrawer, décision demandeur 2026-12-09). */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

interface Props {
  /** Outil visuellement actif sur la rail ; `select` quand rien n'est armé (l'état « Sélection » est
   *  le mode permanent par défaut, comme le curseur de Miro) ; `hand` en mode navigation REQ-03. */
  activeTool: ArmableTool;
  /** Story Émojis OpenMoji (REQ-13) — état du panneau émoji ancré près de la rail : bascule par
   *  l'entrée dédiée ; l'état vit dans le board. */
  emojiPanelOpen: boolean;
  /** Arme un outil (`select` = désarme tout / retour Sélection, `hand` = mode Hand), ou bascule la tool.
   *  Les outils posants sont à usage unique : consommés au clic de posage par le board (REQ-01). */
  onArm(tool: ArmableTool): void;
  /** Story Pense-bête (REQ-10) — swatch du menu figé cliqué : arme l'outil AVEC sa couleur
   *  (remplace un armement sans couleur éventuel). Le rail referme son popover lui-même. */
  onArmSticky(color: string): void;
  /** Story Pense-bête (REQ-10) — compteur d'ouverture du menu des couleurs ancré près du rail :
   *  chaque armement clavier N (ou posage sans couleur repassé par le board) l'incrémente, le rail
   *  ouvre alors son popover « sticky » (même chemin que le clic sur le segment). */
  stickyPaletteSignal?: number;
  /** epic-cadre story 2 (REQ-01 gelé) — compteur d'ouverture du menu figé des formats de cadre :
   *  armTool('frame') et la touche F l'incrémentent SANS ARMER aucun cadre ; le rail ouvre son
   *  popover « formats » (même mécanique que sticky, PAS sa sémantique d'armement-nu — revue quick F1). */
  frameFormatsSignal?: number;
  /** epic-cadre story 2 (REQ-03) — tuile de format cliquée : arme l'outil Cadre AVEC le format
   *  choisi ('custom' = geste libre story 1). Le rail referme son popover lui-même. */
  onArmFrameFormat(format: FrameFormatId): void;
  /** epic-import-tableau-miro S1 — LE TYPE D'ÉLÉMENT tableau est armé (pendingTool.kind === 'table') :
   *  signal LECTURE SEULE du board vers le rail, car la chaîne activeTool partage l'id 'table' entre
   *  le type d'élément et le ShapeKind de contour — sans ce marqueur les deux segments Formes/Tableau
   *  s'allumeraient en même temps. Décoratif : aucune action, jamais un armement. */
  elementTableArmed?: boolean;
  /** Story Émojis OpenMoji (REQ-13) — bascule du panneau émoji ; aucune arming d'outil posant. */
  onToggleEmoji(): void;
  /** Refus nommé des posages/créations (toast du board — INV-2, jamais d'échec muet). */
  onNotify(message: string): void;
  /** story-premier-lot-templates (REQ-05) — template choisi depuis le popover Modèles d'un board OUVERT :
   *  insertion au centre du viewport courant par le board lui-même (pas de nouveau board). */
  onInsertTemplate(templateId: string): void;
  /** epic-import-tableau-miro S2 (REQ-04) — entrée OPTIONNELLE « Importer un export CSV Miro » dans le
   *  popover Modèles : le board ouvre son propre sélecteur fichier caché (pattern ThumbnailPicker).
   *  Absente = l'entrée n'existe pas ; la rail ne voit jamais les octets ni le parsing. */
  onImportCsv?: () => void;
  /** M-5 — modèles personnels enregistrés depuis le menu ⋮ (`mira-custom-templates`), affichés sous
   *  le lot gelé `TEMPLATE_CARDS` dans une section dédiée « Mes modèles ». */
  customTemplates?: ReadonlyArray<CustomTemplate>;
  onInsertCustomTemplate?: (template: CustomTemplate) => void;
  onDeleteCustomTemplate?: (templateId: string) => void;
  /** epic-historique-restaurable story 1 (REQ-10) — état FIDÈLE de la pile undo/redo personnelle :
   *  un bouton n'est actif que si son action existe dans la session courante, grisé sinon. */
  canUndo: boolean;
  /** epic-historique-restaurable story 1 (REQ-10) — idem côté rétablissement. */
  canRedo: boolean;
  /** epic-historique-restaurable story 1 (REQ-06/REQ-07) — clic Annuler : rejoue l'opération inverse du
   *  dernier geste abouti de la session (boutons ET raccourcis Ctrl+Z partagent ce chemin). */
  onUndo(): void;
  /** epic-historique-restaurable story 1 (REQ-07) — clic Rétablir : réapplique exactement le changement
   *  annulé (raccourcis Ctrl+Y / Ctrl+Maj+Z également). */
  onRedo(): void;
}

/** Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — les kinds ARMABLES
 *  du popover Formes sont TOUT LE SET DES CAPTURES : la source unique d'ordre + libellés est SHAPE_OPTIONS
 *  (selection.ts, miroir du SHAPES serveur) ; plus de liste locale ici (jamais deux sources de vérité).
 *  Suffixes de raccourci clavier conservés verbatim pour les trois kinds qui en portaient un. */
const RAIL_SHORTCUT_HINT: Readonly<Partial<Record<ShapeKind, string>>> = { rectangle: 'R', ellipse: 'O', diamond: 'D' };

/** epic-cadre story 2 — boîte d'aperçu écran des tuiles du menu Cadre : SOURCE UNIQUE de toute la
 *  géométrie d'aperçu, portée en style inline par les JSX (rects proportionnels ET carré libre
 *  Personnalisé) ; le CSS ne porte QUE le tracé pointillé, jamais ces dimensions. */
const FRAME_PREVIEW_BOX_PX = 20;
/** Coté plancher au-dessous duquel un rect proportionnel deviendrait illisible (Mobile, A4…). */
const FRAME_PREVIEW_MIN_SIDE_PX = 6;

/** Icônes outline inline 20 px `stroke: currentColor` — trait fin {colors.ink}, dessin géométrique
 *  sobre (DESIGN.md « les icônes sont un système ») ; aucune librairie, même sort que NavDrawer S2. */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}
const IconCursor = () => <svg {...iconProps()}><path d="M6 3.5 L18.5 11 L12.6 12.4 L9.4 17 Z" /><path d="M12.5 13.5 L16 20" /></svg>;
const IconTemplates = () => <svg {...iconProps()}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>;
const IconText = () => <svg {...iconProps()}><path d="M6 6 V4.5 H18 V6" /><path d="M12 4.5 V19.5" /><path d="M9.5 19.5 H14.5" /></svg>;
export const IconShape = () => <svg {...iconProps()}><rect x="5" y="5" width="14" height="14" rx="2" /><circle cx="16.5" cy="7.5" r="3.5" fill="var(--color-surface-base)" /></svg>;
const IconFrame = () => <svg {...iconProps()}><rect x="4" y="4" width="16" height="16" rx="1" strokeDasharray="3 3" /><path d="M9 2.5 V6 M15 2.5 V6 M9 18 V21.5 M15 18 V21.5 M2.5 9 H6 M2.5 15 H6 M18 9 H21.5 M18 15 H21.5" strokeWidth="1.25" /></svg>;
// epic-import-tableau-miro S1 — grille du type d'élément Tableau : cadre quadrillé de cellules (même
// système outline DESIGN.md). Volontairement DISTINCT du glyphe IconTable du popover Formes (forme de
// contour « tableau ») — deux outils, deux glyphes.
const IconRailTable = () => <svg {...iconProps()}><rect x="4" y="5.2" width="16" height="13.6" rx="2" /><path d="M4 9.7 H20 M4 14.2 H20 M12 5.2 V18.8" strokeWidth="1.25" /></svg>;
// REQ-12 (story rail ordre Miro) — « Formats & Flux » : deux blocs reliés par un connecteur coudé
// (contenu structuré en flux). Entrée réservée grisée, dessin géométrique sobre du même système.
const IconFlow = () => <svg {...iconProps()}><rect x="3.5" y="4" width="7" height="6" rx="1.5" /><rect x="13.5" y="14" width="7" height="6" rx="1.5" /><path d="M10.5 7 H17 V14" /></svg>;
// REQ-12 (story rail ordre Miro) — « Dessin à main levée » : crayon outline (le moteur de tracés
// reste un chantier ultérieur — décision demandeur 2026-12-11).
const IconPencil = () => <svg {...iconProps()}><path d="M5.5 18.5 L6.3 15.4 L15.9 5.8 a2.05 2.05 0 0 1 2.9 2.9 L9.2 18.3 Z" /><path d="M14.2 7.5 l2.9 2.9" /></svg>;
const IconComment = () => <svg {...iconProps()}><path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" /></svg>;
// Story Émojis OpenMoji (REQ-13) — sourire outline du même système d'icônes : jamais d'émoji
// illustré dans le chrome (doctrine RAIL-1 / DESIGN.md).
const IconEmoji = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.5" /><path d="M9 9.6 V9.7 M15 9.6 V9.7" strokeWidth="2.4" /><path d="M8.3 14 a4.8 4.8 0 0 0 7.4 0" /></svg>;
// Story Pense-bête — note outline avec coin rabattu bas-droite (même système d'icônes DESIGN.md).
export const IconSticky = () => <svg {...iconProps()}><path d="M5 4.5 h14 a0.5 0.5 0 0 1 0.5 0.5 V14 L14.5 19.5 H5 a0.5 0.5 0 0 1 -0.5 -0.5 V5 a0.5 0.5 0 0 1 0.5 -0.5 Z" /><path d="M14.5 19.5 V15 a0.5 0.5 0 0 1 0.5 -0.5 H19.5" /></svg>;
const IconUndo = () => <svg {...iconProps()}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
const IconRedo = () => <svg {...iconProps()} style={{ transform: 'scaleX(-1)' }}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
// Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro », captures
// miro-menu-formes-{initiale,etendue}-2026-12-13.png) — SET COMPLET des glyphes du menu Miro, tracés depuis
// les captures (même système outline 24/DESIGN.md). L'ordre de SHAPE_ICONS suit l'ordre des captures.
export const IconCard = () => <svg {...iconProps()}><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M6.9 10h4.6 M6.9 13.2h3" strokeWidth="1.5" /><circle cx="15.9" cy="10.1" r="0.55" fill="currentColor" stroke="none" /></svg>;
// Capture : « T » serif du menu — barre haute + fût + pied bas.
export const IconTextBlock = () => <svg {...iconProps()}><path d="M6.2 5.3h11.6" /><path d="M8.4 5.3c0 .9-.7 1.6-1.6 1.6 M15.6 5.3c0 .9.7 1.6 1.6 1.6" strokeWidth="1.2" /><path d="M12 5.3V18.9" /><path d="M8.9 18.9h6.2" /></svg>;
// Capture : page au coin relevé (courbe de coin reprise en pli canonique haut-droite, même famille visuelle).
const IconDocument = () => <svg {...iconProps()}><path d="M6.4 3.8h7l4.3 4.3V19a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 19V5.2a1.4 1.4 0 0 1 1.4-1.4Z" /><path d="M13.4 3.8v4.3h4.3" /></svg>;
// Capture : note paysage au coin relevé bas-droite (courbe intérieure).
export const IconNote = () => <svg {...iconProps()}><rect x="3.7" y="5.6" width="16.6" height="12.8" rx="2.6" /><path d="M14 18.4c.2-3.1 1.9-4.8 5.9-5" /></svg>;
const IconRectangle = () => <svg {...iconProps()}><rect x="4.5" y="6.5" width="15" height="11" rx="1.5" /></svg>;
// Capture r2 : le cercle OUVERT du menu Miro remplace l'ellipse écrasée de la rail (parité glyphe capture).
const IconEllipse = () => <svg {...iconProps()}><circle cx="12" cy="12" r="8.2" /></svg>;
const IconDiamond = () => <svg {...iconProps()}><path d="M12 3.5 L20.5 12 L12 20.5 L3.5 12 Z" /></svg>;
// REQ-05 — icônes outline des kinds E02 élargis (même système que les existantes, DESIGN.md).
const IconRoundedSquare = () => <svg {...iconProps()}><rect x="4.5" y="4.5" width="15" height="15" rx="4.5" /></svg>;
const IconStar = () => <svg {...iconProps()}><path d="M12 3.5 L14.6 9.2 L20.8 9.9 L16.2 14.1 L17.5 20.2 L12 17.1 L6.5 20.2 L7.8 14.1 L3.2 9.9 L9.4 9.2 Z" /></svg>;
const IconTriangle = () => <svg {...iconProps()}><path d="M12 4 L20.5 19.5 L3.5 19.5 Z" /></svg>;
const IconCallout = () => <svg {...iconProps()}><path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V13 a2 2 0 0 1 -2 2 H10 L5.5 19 A0.7 0.7 0 0 1 4 18.5 Z" /></svg>;
const IconParallelogram = () => <svg {...iconProps()}><path d="M8.6 6h11.6l-4.8 12H3.8Z" /></svg>;
// Flèches bloc des captures (r4) : corps rectangulaire + pointe.
const IconArrowRight = () => <svg {...iconProps()}><path d="M3.9 9.1h8.5V5.6L20.1 12l-7.7 6.4v-3.5H3.9Z" /></svg>;
const IconArrowLeft = () => <svg {...iconProps()}><path d="M20.1 9.1h-8.5V5.6L3.9 12l7.7 6.4v-3.5h8.5Z" /></svg>;
const IconDoubleArrow = () => <svg {...iconProps()}><path d="M2.8 12l4.2-3.7v2.3h10V8.3L21.2 12l-4.2 3.7v-2.3H7v2.3Z" /></svg>;
const IconPentagon = () => <svg {...iconProps()}><path d="M12 3.7 L20.6 9.9 17.3 20.2 H6.7 L3.4 9.9 Z" /></svg>;
const IconHexagon = () => <svg {...iconProps()}><path d="M7.2 5.4h9.6l3.6 6.6-3.6 6.6H7.2L3.6 12Z" /></svg>;
const IconOctogon = () => <svg {...iconProps()}><path d="M8.9 3.9h6.2l5 5v6.2l-5 5H8.9l-5-5V8.9Z" /></svg>;
// Capture r6 : rectangle compartimenté en trois colonnes verticales.
const IconTable = () => <svg {...iconProps()}><rect x="4" y="5.3" width="16" height="13.4" rx="1.7" /><path d="M9.3 5.3v13.4 M14.7 5.3v13.4" strokeWidth="1.5" /></svg>;
const IconTrapezoid = () => <svg {...iconProps()}><path d="M8.6 5.7h6.8l4.7 12.5H3.9Z" /></svg>;
// Capture r6 : contour festonné (approximation « explosion » 8 pointes du même système).
const IconBurst = () => <svg {...iconProps()}><path d="M12 2.4 L14.8 5.3 L18.8 5.2 L18.7 9.2 L21.6 12 L18.7 14.8 L18.8 18.8 L14.8 18.7 L12 21.6 L9.2 18.7 L5.2 18.8 L5.3 14.8 L2.4 12 L5.3 9.2 L5.2 5.2 L9.2 5.3 Z" /></svg>;
const IconCross = () => <svg {...iconProps()}><path d="M9.6 3.9h4.8v5.7H20.1v4.8h-5.7v5.7H9.6v-5.7H3.9V9.6h5.7Z" /></svg>;
const IconCylinder = () => <svg {...iconProps()}><ellipse cx="12" cy="7" rx="6.6" ry="3" /><path d="M5.4 7v9.8c0 1.7 3 3.1 6.6 3.1s6.6-1.4 6.6-3.1V7" /></svg>;
const IconBraceLeft = () => <svg {...iconProps()}><path d="M14.1 3.6c-2.9 0-2.5 3.1-2.5 4.9 0 1.7.8 3.2-2.3 3.5 3.1.3 2.3 1.8 2.3 3.5 0 1.8-.4 4.9 2.5 4.9" /></svg>;
const IconBraceRight = () => <svg {...iconProps()}><path d="M9.9 3.6c2.9 0 2.5 3.1 2.5 4.9 0 1.7-.8 3.2 2.3 3.5-3.1.3-2.3 1.8-2.3 3.5 0 1.8.4 4.9-2.5 4.9" /></svg>;
// Capture r8 : « étape » — pointe à droite, encoche en V côté gauche.
const IconStep = () => <svg {...iconProps()}><path d="M3.8 5.7H13l7.2 6.3L13 18.3H3.8l3.7-6.3Z" /></svg>;
// Capture r8 : plaque à pointe droite (pentagone fléché).
const IconPentagonArrow = () => <svg {...iconProps()}><path d="M4 5.9h10.9L20.3 12l-5.4 6.1H4Z" /></svg>;

/** Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — les glyphes de forme
 *  sont EXPORTÉS pour la GRILLE D'ICÔNES « Autres formes » ET le popover-sélecteur ▢ de la barre contextuelle.
 *  Source unique = ces composants, jamais recopiés dans SelectionActionBar. L'ORDRE du registre suit l'ordre des
 *  captures demandeur (miro-menu-formes-*), aligné sur SHAPE_OPTIONS/SHAPES serveur. */
export const SHAPE_ICONS: Readonly<Record<ShapeKind, () => ReactNode>> = {
  card: IconCard,
  'text-block': IconTextBlock,
  document: IconDocument,
  note: IconNote,
  rectangle: IconRectangle,
  'rounded-square': IconRoundedSquare,
  ellipse: IconEllipse,
  triangle: IconTriangle,
  diamond: IconDiamond,
  callout: IconCallout,
  parallelogram: IconParallelogram,
  star: IconStar,
  'arrow-right': IconArrowRight,
  'arrow-left': IconArrowLeft,
  'double-arrow': IconDoubleArrow,
  pentagon: IconPentagon,
  hexagon: IconHexagon,
  octagon: IconOctogon,
  table: IconTable,
  trapezoid: IconTrapezoid,
  burst: IconBurst,
  cross: IconCross,
  cylinder: IconCylinder,
  'brace-left': IconBraceLeft,
  'brace-right': IconBraceRight,
  step: IconStep,
  'pentagon-arrow': IconPentagonArrow,
};

/** Projetage des entrées armables sur l'état `pendingTool` du board (source de vérité CanvasBoard).
 *  Déménagé dans selection.ts (pur, testable) par la story « tracé au drag » — ici simple re-export
 *  pour ne pas toucher aux importateurs existants. */
export { pendingToolFromArmPure as pendingToolFromArm };

/** Les 7 kinds de forme — désormais définis dans api.ts (miroir du SHAPES serveur) ; re-export
 *  ici pour les importateurs historiques (CanvasBoard). */
export type { ShapeKind };

type RailPopover = 'shapes' | 'templates' | 'sticky' | 'formats' | null;

/**
 * Tool-rail gauche flottante du board (REQ-09..REQ-12, ordre de la doc officielle Miro « Toolbars »),
 * colonne unique SANS filet entre les segments (renégociation demandeur 2026-12-11) :
 * Sélection ⇄ Hand · Formats & Flux (réservé) · Modèles · Pense-bête ·
 * Texte · Formes et lignes · Dessin à main levée (réservé) · Cadre (F, epic-cadre story 1) — l'entrée
 * Image est retirée par B6 (REQ-16, décision demandeur 2026-12-11) · Émojis (panneau OpenMoji ancré
 * près de la rail, REQ-13) · Commentaire — puis, en carte pill dédiée juste en dessous (petit espacement), Undo/Redo.
 * Les entrées réservées restent visibles grisées « bientôt » et inertes. Le popover Modèles présente
 * le premier lot interne depuis la même source que l'accueil (`templates.ts`) — carte vierge inchangée
 * + Grille hebdomadaire insert-in-place.
 */
export function ToolRail({ activeTool, emojiPanelOpen, elementTableArmed = false, onArm, onArmSticky, stickyPaletteSignal = 0, frameFormatsSignal = 0, onArmFrameFormat, onToggleEmoji, onNotify, onInsertTemplate, onImportCsv, customTemplates = [], onInsertCustomTemplate, onDeleteCustomTemplate, canUndo, canRedo, onUndo, onRedo }: Props) {
  const [popover, setPopover] = useState<RailPopover>(null);
  const [busy, setBusy] = useState(false);
  /** Garde de course (pattern NavDrawer S2 finding 9) : le popover a pu se fermer pendant l'await. */
  const wasOpenRef = useRef(false);

  /** Fermeture du popover avec restitution optionnelle du focus au déclencheur (pattern menu ⋮ S3). */
  function closePopover(restoreFocus = false) {
    wasOpenRef.current = false; // garde de course purgée sur tous les chemins de fermeture (revue S2 #7).
    if (restoreFocus && popover) railTriggerRefs.current[popover]?.focus();
    setPopover(null);
  }

  const railTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({ shapes: null, templates: null, sticky: null, formats: null });

  function togglePopover(name: Exclude<RailPopover, null>) {
    wasOpenRef.current = popover !== name; // ouverture → vraie ; bascule fermeture → fausse (garde purgée).
    setPopover((current) => (current === name ? null : name));
  }

  /** Story Pense-bête (REQ-10) — le board demande l'ouverture du menu figé quand N arme l'outil sans
   *  couleur (le chemin clavier passe par armTool côté board, jamais par un état local du rail). */
  useEffect(() => {
    if (stickyPaletteSignal > 0) setPopover('sticky');
  }, [stickyPaletteSignal]);

  /** epic-cadre story 2 (REQ-01 gelé) — le board demande l'ouverture du menu des formats de cadre
   *  (segment cliqué OU touche F, tous deux via armTool → signal). MÉCANIQUE dupliquée du sticky,
   *  PAS son armement-nu : ouvrir ce menu n'arme AUCUN cadre ; seul un choix de tuile arme. */
  useEffect(() => {
    if (frameFormatsSignal > 0) setPopover('formats');
  }, [frameFormatsSignal]);

  /** Confinement clavier tant qu'un popover est ouvert — écouteur EN CAPTURE sur window (pattern
   *  NavDrawer S2 / menu ⋮ S3) : Échap referme UNE couche sans déclencher la cascade canvas, et les
   *  autres touches ne traversent pas vers le board derrière le panneau. */
  useEffect(() => {
    if (!popover) return;
    const onKey = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        closePopover(true);
      }
      // Panneau non modal volontairement : pas de confinement Tab (precedent menu ⋮ S3).
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  /** « Créer un tableau vierge » (REQ-12) : action E01 identique au « + » du drawer — création puis
   *  ouverture ; refus serveur nommé en toast, jamais de navigation silencieuse. */
  async function onCreateBlankBoard() {
    if (busy || !wasOpenRef.current) return;
    setBusy(true);
    try {
      const created = await api.createBoard(UNTITLED_BOARD_NAME);
      // Course : popover refermé ou session perdue entre-temps → aucune navigation importée.
      if (!wasOpenRef.current) return;
      window.location.hash = `#/board/${encodeURIComponent(created.id)}`;
    } catch (err) {
      if (!wasOpenRef.current) return;
      onNotify(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setBusy(false);
      wasOpenRef.current = false; // le popover se referme après un choix effectué.
      setPopover(null);
    }
  }

  /** Le segment Formes est actif tant qu'une forme du SET MIRO complet est armée (règle S4 conservée, set
   *  élargi aux retours 2026-12-13) ; le popover choisit laquelle. epic-import-tableau-miro S1 : jamais quand
   *  c'est LE TYPE D'ÉLÉMENT tableau qui est armé — l'id 'table' partagé entre les deux outils ne doit pas
   *  allumer les deux segments à la fois (démarrage par elementTableArmed, signal fidèle du board). */
  const shapesActive = !elementTableArmed && SHAPE_OPTIONS.map((option) => option.kind).includes(activeTool as ShapeKind); // motif historique (cast ArmableTool → ShapeKind conservé).

  // REQ-05 + retours 2026-12-13 — popover étendu au SET COMPLET des captures Miro, ordre du registre unique
  // SHAPE_OPTIONS (ordre des captures) ; libellés FR avec les suffixes de raccourci verbatim des kinds historiques.
  const shapeEntries: Array<{ kind: ShapeKind; label: string; icon: () => ReactNode }> = SHAPE_OPTIONS.map((option) => {
    const hint = RAIL_SHORTCUT_HINT[option.kind];
    return { kind: option.kind, label: hint ? `${option.label} (${hint})` : option.label, icon: SHAPE_ICONS[option.kind] };
  });

  return (
    // Pile transparente : deux cartes pill empilées (renégociation demandeur 2026-12-11) — le rail
    // principal puis une carte dédiée Undo/Redo juste en dessous, petit espacement entre les deux.
    <div className="tool-rail-stack">
      <div className="pill-floating tool-rail" role="toolbar" aria-label="Outils du board" data-tool-rail>
      {/* Colonne unique d'outils d'édition, espacement par `gap` du conteneur (filets retirés sur
          demande du demandeur 2026-12-11) — l'ordre suit toujours la doc officielle Miro « Toolbars ». */}
      {/* REQ-03 — bascule Sélection ⇄ Hand : recliquer la flèche alors qu'elle est active (et qu'aucun
          outil posant n'est armé) passe en mode main ; y revenir par un second clic. H/V font le même
          aller-retour au clavier côté board ; pas de bouton Hand dédié — la bascule vit dans ce segment
          Sélection ⇄ Hand (renégociation 2026-12-11, EXPERIENCE.md ① ; ordre REQ-12 livré). */}
      <button
        type="button"
        data-tool-rail
        className={`rail-btn${activeTool === 'select' ? ' active' : ''}`}
        title={activeTool === 'hand' ? 'Sélection — retour flèche (V)' : 'Sélection (V) — recliquer : main (H)'}
        aria-label={`Sélection — raccourci V ; recliquer ou H pour la main`}
        aria-pressed={activeTool === 'select'}
        onClick={() => { onArm(activeTool === 'select' ? 'hand' : 'select'); setPopover(null); wasOpenRef.current = false; }}
      >
        <IconCursor />
      </button>

      {/* Formats & Flux — entrée réservée (décision demandeur 2026-12-11, EXPERIENCE.md ②) : visible
          grisée « bientôt », inerte au clic ET au clavier (bouton disabled, jamais focusable).
          Microcopy utilisateur uniquement — aucun identifiant d'épopée dans le chrome. */}
      <span title="Bientôt — Formats & Flux">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Formats & Flux — bientôt">
          <IconFlow />
        </button>
      </span>

      {/* Modèles — popover léger ; premier lot interne branché depuis `templates.ts` (même set que le
          carrousel accueil, même ordre). Le popover s'ancre au centre de la rail. */}
      <button
          type="button"
          data-tool-rail
          ref={(node) => { railTriggerRefs.current.templates = node; }}
          className={`rail-btn${popover === 'templates' ? ' active' : ''}`}
          title="Modèles"
          aria-label="Modèles — créer un tableau"
          aria-expanded={popover === 'templates'}
          // focus() explicite : restitution fiable du déclencheur au clic souris Safari/Firefox mac
          // (même sort que le menu ⋮ S3) — sans lui, la fermeture clic-hors n'a pas de cible à rendre.
          onClick={(e) => { e.currentTarget.focus(); togglePopover('templates'); }}
        >
          <IconTemplates />
        </button>

      {/* Story Pense-bête (REQ-09..REQ-11) — arme l'outil N et ouvre le menu des 16 couleurs figées.
          Position définitive ④ de l'ordre Miro (REQ-12 livré) : entre Modèles et Texte. */}
      <button
        type="button"
        data-tool-rail
        ref={(node) => { railTriggerRefs.current.sticky = node; }}
        className={`rail-btn${activeTool === 'sticky' ? ' active' : ''}`}
        title="Pense-bête (N) — couleurs figées"
        aria-label="Pense-bête — raccourci N ; menu de 16 couleurs figées"
        aria-pressed={activeTool === 'sticky'}
        // focus() explicite : restitution fiable du déclencheur au clic souris Safari/Firefox mac
        // (même sort que Modèles/Formes) ; l'ouverture du popover passe par le board — armement + signal.
        onClick={(e) => { e.currentTarget.focus(); onArm('sticky'); }}
      >
        <IconSticky />
      </button>

      {/* epic-import-tableau-miro S1 (REQ-01) — le Tableau se POSE au clic d'un gabarit vide 5×5,
          comme les formes ; AUCUN raccourci clavier inventé pour ce bouton (Never du plan). L'état actif
          vient de elementTableArmed (le kind du pendingTool, pas la chaîne activeTool ambiguë avec le
          ShapeKind 'table' de contour). */}
      <button
        type="button"
        data-tool-rail
        className={`rail-btn${elementTableArmed ? ' active' : ''}`}
        title="Tableau — clique au canvas pour poser une grille vide 5×5"
        aria-label="Tableau — pose une grille vide de 5 lignes et 5 colonnes ; double-clic cellule pour éditer, + sous la dernière ligne pour ajouter une ligne"
        aria-pressed={elementTableArmed}
        onClick={(e) => { e.currentTarget.focus(); onArm('element-table'); }}
      >
        <IconRailTable />
      </button>

      <button
        type="button"
        data-tool-rail
        className={`rail-btn${activeTool === 'text' ? ' active' : ''}`}
        title="Texte (T)"
        aria-label={`Texte — raccourci T`}
        aria-pressed={activeTool === 'text'}
        onClick={() => { onArm('text'); setPopover(null); wasOpenRef.current = false; }}
      >
        <IconText />
      </button>

      {/* Formes et lignes — popover du registre SHAPE_OPTIONS complet façon Miro (retours 2026-12-13) ; lignes connectées :
          candidates ultérieures, non-goal v1 (EXPERIENCE.md ⑥). */}
      <button
          type="button"
          data-tool-rail
          ref={(node) => { railTriggerRefs.current.shapes = node; }}
          className={`rail-btn${shapesActive ? ' active' : ''}`}
          title="Formes et lignes"
          aria-label="Formes — rectangle, carré arrondi, ellipse, losange, étoile, triangle, bulle"
          aria-expanded={popover === 'shapes'}
          // focus() explicite : idem Modèles (revue quick S4).
          onClick={(e) => { e.currentTarget.focus(); togglePopover('shapes'); }}
        >
          <IconShape />
        </button>

      {/* Dessin à main levée — entrée réservée (décision demandeur 2026-12-11, EXPERIENCE.md ⑦) :
          moteur de tracés = chantier ultérieur ; même pattern inerte que Formats & Flux. */}
      <span title="Bientôt — Dessin à main levée">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Dessin à main levée — bientôt">
          <IconPencil />
        </button>
      </span>

      {/* Cadre (epic-cadre story 2, REQ-01 gelé) — le segment et la touche F OUVRENT LE MENU FIGÉ
          des neuf formats SANS ARMER aucun cadre : onArm('frame') n'émet côté board que le signal
          d'ouverture ; l'état actif ne naît que d'un armement réel après choix de tuile.
          Pas de code d'épopée dans le `title` : microcopy utilisateur uniquement (revue quick S4). */}
      <button
        type="button"
        data-tool-rail
        ref={(node) => { railTriggerRefs.current.formats = node; }}
        className={`rail-btn${activeTool === 'frame' ? ' active' : ''}`}
        title="Cadre (F) — formats figés : Personnalisé, A4, Lettre, 16:9…"
        aria-label="Cadre — raccourci F ; menu de neuf formats figés"
        aria-pressed={activeTool === 'frame'}
        aria-expanded={popover === 'formats'}
        onClick={(e) => { e.currentTarget.focus(); onArm('frame'); }}
      >
        <IconFrame />
      </button>

      {/* Story Émojis OpenMoji (REQ-13, ordre Miro #10 « Stickers, Emoji and GIFs ») — bascule du
          panneau ancré près de la rail : toggle piloté par le board, jamais un outil posant armé.
          L'entrée Image a été retirée par B6 (REQ-16). */}
      <button
        type="button"
        data-tool-rail
        data-emoji-entry=""
        className={`rail-btn${emojiPanelOpen ? ' active' : ''}`}
        title="Émojis — OpenMoji"
        aria-label="Panneau Émojis (jeu OpenMoji)"
        aria-expanded={emojiPanelOpen}
        // focus() explicite : restitution fiable du déclencheur à la fermeture Échap/clic-hors
        // du panneau émoji, même sort que Modèles/Formes.
        onClick={(e) => { e.currentTarget.focus(); onToggleEmoji(); }}
      >
        <IconEmoji />
      </button>

      {/* Commentaire (E03/S3 — segment dégrisé) : arme le composeur d'épingle ; le clic sur le
          canvas ouvre la saisie à la position monde choisie. */}
      <button
        type="button"
        data-tool-rail
        ref={(node) => { railTriggerRefs.current.comment = node; }}
        className={`rail-btn${activeTool === 'comment' ? ' active' : ''}`}
        title="Commentaire — épingler un commentaire au board"
        aria-label="Épingler un commentaire"
        onClick={(e) => { e.currentTarget.focus(); onArm('comment'); }}
      >
        <IconComment />
      </button>


      {/* Popovers (Formes / Modèles) : ouverts à droite du segment, même mécanique que le menu ⋮ S3.
          Clic-hors comme Échap rendent le focus au déclencheur (RAIL-5.3) — le scrim non focalisable
          défocusse le bouton dans tous les navigateurs sans cette restauration (revue quick S4). */}
      {popover && <div className="rail-popover-scrim" aria-hidden="true" onClick={() => closePopover(true)} />}
      {/* Story Pense-bête — grille 4×4 des 16 couleurs figées ; chaque swatch arme l'outil AVEC sa
          couleur puis referme le popover (palette figée : aucune entrée personnalisée, jamais). */}
      {popover === 'sticky' && (
        <div className="pill-floating rail-popover sticky-palette" role="group" aria-label="Couleurs de pense-bête">
          {STICKY_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              data-tool-rail
              className="sticky-swatch"
              style={{ background: color }}
              title={color}
              aria-label={`Pense-bête ${color}`}
              onClick={() => {
                onArmSticky(color);
                wasOpenRef.current = false; // choix effectué → popover refermé (garde purgée).
                setPopover(null);
              }}
            />
          ))}
        </div>
      )}
      {/* epic-cadre story 2 — grille des neuf formats figés du cadre : tuiles à aperçu proportionnel
          + label, chemin fermé par le choix d'une tuile. Échap/scrim ferment SANS toucher pendingTool
          (closePopover existant) — l'outil courant est intégralement préservé (REQ-01 gelé). */}
      {popover === 'formats' && (
        <div className="pill-floating rail-popover formats-palette" role="group" aria-label="Formats de cadre">
          {FRAME_FORMATS.map((fmt) => {
            const size = frameFormatSize(fmt.id);
            // Aperçu rect aux proportions exactes du format, borné à la boîte FRAME_PREVIEW_BOX_PX ;
            // Personnalisé (size null) → carré libre de la même boîte, pointillé par le CSS.
            const previewStyle = size
              ? {
                  width: Math.max(FRAME_PREVIEW_MIN_SIDE_PX, Math.round((size.w / Math.max(size.w, size.h)) * FRAME_PREVIEW_BOX_PX)),
                  height: Math.max(FRAME_PREVIEW_MIN_SIDE_PX, Math.round((size.h / Math.max(size.w, size.h)) * FRAME_PREVIEW_BOX_PX)),
                }
              : { width: FRAME_PREVIEW_BOX_PX, height: FRAME_PREVIEW_BOX_PX };
            return (
              <button
                key={fmt.id}
                type="button"
                data-tool-rail
                className={`frame-format-tile${size ? '' : ' format-free'}`}
                title={size ? `${fmt.label} — ${size.w} × ${size.h}` : fmt.label}
                aria-label={`Cadre ${fmt.label}`}
                onClick={() => {
                  onArmFrameFormat(fmt.id); // seul producteur d'armement frame (REQ-01 gelé).
                  wasOpenRef.current = false; // choix effectué → popover refermé (garde purgée, motif sticky).
                  setPopover(null);
                }}
              >
                <span className="format-preview" style={previewStyle} />
                <span>{fmt.label}</span>
              </button>
            );
          })}
        </div>
      )}
      {popover === 'shapes' && (
        <div className="pill-floating rail-popover" role="group" aria-label="Formes et lignes">
          {shapeEntries.map(({ kind, label, icon: Icon }) => (
            <button key={kind} type="button" data-tool-rail onClick={() => { onArm(kind); setPopover(null); wasOpenRef.current = false; }}>
              <Icon /> {label}
            </button>
          ))}
        </div>
      )}
      {popover === 'templates' && (
        <div className="pill-floating rail-popover" role="group" aria-label="Modèles">
          {/* Lot gelé, source unique templates.ts : carte vierge (comportement E01 inchangé) puis
              Grille hebdomadaire — insert-in-place au centre du viewport ouvert, pas de nouveau board. */}
          {TEMPLATE_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              data-tool-rail
              disabled={busy}
              onClick={() => {
                if (!wasOpenRef.current) return;
                if (card.id === BLANK_TEMPLATE_ID) {
                  void onCreateBlankBoard(); // fermeture + garde de course dans son propre finally — inchangé.
                } else {
                  onInsertTemplate(card.id); // insert-in-place : pas d'await côté rail, toast posé par le board.
                  wasOpenRef.current = false; // choix effectué → popover refermé (garde purgée).
                  setPopover(null);
                }
              }}
            >
              {card.label}
            </button>
          ))}
          {/* epic-import-tableau-miro S2 (REQ-04) — entrée OPTIONNELLE après le lot gelé : le board ouvre
              son sélecteur fichier caché ; même garde clic-hors que les cartes, aucun import ici. */}
          {onImportCsv && (
            <button
              type="button"
              data-tool-rail
              data-import-csv-miro
              disabled={busy} // même garde que les cartes sœurs : pas de picker natif pendant onCreateBlankBoard en vol.
              onClick={() => {
                if (!wasOpenRef.current) return; // même garde clic-hors que les cartes ci-dessus.
                wasOpenRef.current = false; // choix effectué → popover refermé (garde purgée).
                setPopover(null);
                onImportCsv(); // le board déclenche son input fichier caché (pattern ThumbnailPicker).
              }}
            >
              Importer un export CSV Miro
            </button>
          )}
          {/* M-5 — section « Mes modèles » (localStorage `mira-custom-templates`), sans altérer TEMPLATE_CARDS gelé. */}
          {customTemplates.length > 0 && onInsertCustomTemplate && (
            <div className="rail-custom-templates" role="group" aria-label="Mes modèles">
              <div className="rail-templates-sep" role="separator" />
              <div className="rail-templates-heading">Mes modèles</div>
              {customTemplates.map((tpl) => (
                <div key={tpl.id} className="rail-custom-template-row" data-custom-template-id={tpl.id}>
                  <button
                    type="button"
                    data-tool-rail
                    className="rail-custom-template-insert"
                    disabled={busy}
                    onClick={() => {
                      if (!wasOpenRef.current) return;
                      wasOpenRef.current = false;
                      setPopover(null);
                      onInsertCustomTemplate(tpl);
                    }}
                  >
                    {tpl.name}
                  </button>
                  {onDeleteCustomTemplate && (
                    <button
                      type="button"
                      data-tool-rail
                      className="rail-custom-template-delete"
                      aria-label={`Supprimer le modèle ${tpl.name}`}
                      title={`Supprimer « ${tpl.name} »`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteCustomTemplate(tpl.id);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Carte dédiée Undo/Redo (renégociation demandeur 2026-12-11, Fermée par epic-historique-restaurable
          story 1) : pill séparée juste sous le rail — boutons ACTIFS selon la pile personnelle du board
          (REQ-10 : actif seulement si l'action existe dans la session courante). Le grisage réutilise la
          convention `:disabled` existante (styles.css), aucun CSS neuf. */}
      <div className="pill-floating tool-rail" role="group" aria-label="Historique">
        <button
          type="button"
          data-tool-rail
          data-history-button="undo"
          className="rail-btn"
          disabled={!canUndo}
          title={canUndo ? 'Annuler (Ctrl+Z)' : 'Rien à annuler'}
          aria-label="Annuler — Ctrl+Z"
          onClick={() => onUndo()}
        >
          <IconUndo />
        </button>
        <button
          type="button"
          data-tool-rail
          data-history-button="redo"
          className="rail-btn"
          disabled={!canRedo}
          title={canRedo ? 'Rétablir (Ctrl+Y ou Ctrl+Maj+Z)' : 'Rien à rétablir'}
          aria-label="Rétablir — Ctrl+Y ou Ctrl+Maj+Z"
          onClick={() => onRedo()}
        >
          <IconRedo />
        </button>
      </div>
    </div>
  );
}