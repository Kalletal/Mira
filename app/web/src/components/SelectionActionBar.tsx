import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import type { BoardElement, ShapeKind } from '../api';
import { toScreen, type Viewport } from '../viewport';
import {
  COLLAPSED_ACTION_BAR_SIZE,
  CONTEXT_MENU_GROUPS,
  FONT_BAR_MENU_IDS,
  FONT_FAMILIES,
  FONT_SIZE_PRESETS,
  FRAME_FORMATS,
  FRAME_RATIO_IDS,
  MIRO_FILL_COLORS,
  MIRO_STICKY_PALETTE,
  MIRO_TEXT_COLORS,
  ORGANIZER_ENTRIES,
  SHAPE_BAR_ENTRIES,
  SHAPE_BAR_SEPARATORS_AFTER,
  STICKY_BAR_ENTRIES,
  STICKY_BAR_SEPARATORS_AFTER,
  STICKY_SIZE_PRESETS,
  SWITCH_TYPE_COLLAPSED_COUNT,
  SWITCH_TYPE_OPTIONS,
  TEXT_BAR_ENTRIES,
  TEXT_BAR_SEPARATORS_AFTER,
  TOOL_RAIL_ZONE_RIGHT_PX,
  activeSwitchTypeId,
  fontFamilyName,
  planActionBarPlacement,
  planBulkAction,
  planContextMenu,
  planMoveToLayerFrames,
  planShapeBar,
  planStickyBar,
  planTextBar,
  planZOrderBounds,
  rectsIntersect,
  shapeInk,
  swatchColorActive,
  type ContextEntryPlan,
  type ContextMenuEntry,
  type FrameRatioId,
  type Rect,
  type ShapeBarEntry,
  type StickyBarEntry,
  type StickySizePreset,
  type SwitchTypeOption,
  type SwitchTypeTarget,
  type TextBarEntry,
  type ZOrderAction,
} from '../selection';
import {
  IconCard,
  IconNote,
  IconShape,
  IconSticky,
  IconTextBlock,
  SHAPE_ICONS,
} from './ToolRail';

export interface SelectionActionBarHandle {
  /** Repositionne la pilule/pastille sur l'union écran courante (à appeler sous zoom/pan). */
  reposition(): void;
}

interface Props {
  /** Éléments sélectionnés — ordre du board ; longueur ≥ 1 garantie. */
  selectedElements: BoardElement[];
  /** Ensemble des éléments du board (calcul pur des bornes z-order et de la liste des calques/cadres). */
  allElements: ReadonlyArray<BoardElement>;
  /** Vrai dès qu'un style visuel a été copié dans la session (active « Coller le style »). */
  hasCopiedStyle: boolean;
  pseudo: string | null;
  /** Boîtes MONDE de la sélection (union d'ancrage) ; projection écran vive via vpRef. */
  selectionBoxes: ReadonlyArray<Rect>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  vpRef: React.RefObject<Viewport>;
  onColor(color: string): void;
  /** Couleur indépendante du texte interne d'une forme (`payload.textColor` — contrôle A̲). */
  onTextColor(color: string): void;
  onFontSizeStep(direction: 'augmenter' | 'diminuer'): void;
  /** Choix direct d'un preset dans le menu Taille (4..64). */
  onFontSizeSet(size: number): void;
  onFontChange(familyId: string): void;
  /** Choix d'une cible réelle dans la grille « Autres formes » (27 cases Miro). */
  onSwitchType(target: SwitchTypeTarget): void;
  /** Choix d'une taille S / M / L sur un pense-bête. */
  onStickySize(preset: StickySizePreset): void;
  // ---------- Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — moteur format posé (matrice P-7/P-8) ----------
  /** Drapeau binaire appliqué à TOUT le contenu : gras, italique ou puces. */
  onFormatFlag(field: 'bold' | 'italic' | 'bullets' | 'underline' | 'strikethrough' | 'orderedList'): void;
  /** Parité Miro 2026-12-14 — popover Alignement rangée 2 (position verticale du contenu, payload.vAlign). */
  onVAlignSet?: (value: 'top' | 'middle' | 'bottom') => void;
  /** Parité Miro 2026-12-14 — bascule barre « Masquer le nom de l'auteur » (payload.hideAuthor). */
  onToggleHideAuthor?: () => void;
  /** Parité Miro 2026-12-14 — menu Liste à puces : choix du TYPE de liste ('none' retire les deux drapeaux). */
  onListSet?: (kind: 'bullet' | 'ordered' | 'none') => void;
  onAlignSet(align: 'left' | 'center' | 'right'): void;
  /** null = retour au rythme normal (champ retiré du payload côté serveur). */
  onLineHeightSet(value: number | null): void;
  /** Lien http(s) porté par l'élément — null = unlink. Le serveur refuse nommément toute autre forme. */
  onLinkSet(url: string | null): void;
  onHighlightSet(color: 'transparent' | string): void;
  onStrokeSet(color: string | null): void;
  /** Attribution d'un post-it — pseudo d'un membre ENREGISTRÉ (refus nommé serveur sinon), null = retrait. */
  onAuthorSet(pseudo: string | null): void;
  onTagsSet(tags: string[]): void;
  /** Insertion d'un émoji en fin du contenu du(post-it sélectionné. */
  onInsertEmoji(char: string): void;
  /** Ouvre le composeur de commentaire existant (E03/S3) ancré sur l'élément. */
  onRequestComment(): void;
  onLock(level: 'simple' | 'protected'): void;
  onUnlock(): void;
  onDelete(): void;
  onCreateFrame(): void;
  onFrameRatio(formatId: FrameRatioId): void;
  onMenuCopy(): void;
  /** Menu ⋮ « Copier le lien » — copie l'URL profonde de l'élément dans le presse-papiers + toast. */
  onMenuCopyLink(): void;
  onMenuDuplicate(): void;
  /** Menu ⋮ « Effacer le contenu » (relevé live Miro 2026-12-14) — vidange undoable du texte. */
  onMenuClearContent(): void;
  /** Menu ⋮ « Copier le style » (M-2). */
  onMenuCopyStyle(): void;
  /** Menu ⋮ « Coller le style » (M-2). */
  onMenuPasteStyle(): void;
  /** Menu ⋮ « Copier en tant qu'image (PNG) » (M-3). */
  onMenuCopyPng(): void;
  /** Menu ⋮ « Organiser › » z-order (M-4). */
  onMenuZOrder(action: ZOrderAction): void;
  /** Menu ⋮ « Organiser › Déplacer vers le calque › » (M-4) : id de cadre cible ou null pour le tableau. */
  onMenuMoveToLayer(frameId: string | null): void;
  /** Menu ⋮ « Enregistrer comme modèle » (M-5) : retourne `{ error }` si invalide pour affichage inline. */
  onMenuSaveTemplate(name: string): { error?: string };
  /** Menu ⋮ « Exporter au format .csv (Excel) » (M-6). */
  onMenuExportCsv(): void;
  /** Menu ⋮ « Info › » (M-7) : ouvre/ferme le panneau Info. */
  onMenuToggleInfo(): void;
  /** Demande d'ouverture directe du menu ⋮ au curseur (clic droit sur post-it, texte ou forme) — consommée une seule fois. */
  openCtxRequest?: { elementId: string; seq: number; clientX: number; clientY: number } | null;
  onConsumeOpenCtx?: () => void;
  /** Menu contextuel du board ouvert : impose l'exclusion mutuelle en refermant tout popover de la pilule. */
  boardCtxOpen?: boolean;
  hiddenByPan?: boolean;
  ref?: Ref<SelectionActionBarHandle>;
}

/** Palette texte/multi-sélection (6 couleurs dont l'encre #1f2328 — préservée pour Texte et groupe). */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

/** Couleur de la coche ✓ sur une pastille de palette post-it selon la luminance (lisible sur noir #1a1a1a). */
function stickyCheckColor(bg: string): string {
  return shapeInk(bg) === '#1f2328' ? '#1a1a1a' : '#ffffff';
}

/** Normalise une chaîne pour la recherche locale (sans accents, ligatures FR pliées, minuscules). */
function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

/** Valide et normalise une URL de lien saisie dans le popover Lien :
 *  - vide → null (retrait du lien) ;
 *  - schéma absent (ex. `example.com`, `localhost:3000`, `example.com:8080/page`) → préfixé `https://` ;
 *  - protocole autre que http/https (ex. `javascript:`, `ftp:`) ou hôte invalide → refus inline. */
function normalizeLinkInput(raw: string): { ok: true; url: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { ok: true, url: null };
  const isSchemelessHostPort = /^(?:localhost|(?:[a-z0-9-]+\.)+[a-z0-9-]+):\d+(?:[/?#]|$)/i.test(trimmed);
  const hasScheme = !isSchemelessHostPort && /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Seuls les liens http:// ou https:// sont autorisés.' };
  }
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Seuls les liens http:// ou https:// sont autorisés.' };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { ok: false, error: 'URL invalide — exemple : https://example.com' };
    }
    return { ok: true, url: candidate };
  } catch {
    return { ok: false, error: 'URL invalide — exemple : https://example.com' };
  }
}

/** Icônes fines monochromes des contrôles de la barre (DESIGN.md « Les icônes sont un système »). */
const stickyIconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function StickyControlIcon({ controlId }: { controlId: string }) {
  switch (controlId) {
    case 'bold':
      return <span className="sticky-glyph miro-text-style-glyph" aria-hidden="true">B</span>;
    case 'align':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M4.5 6.5h15 M7 10.5h10 M4.5 14.5h15 M8 18.5h8" />
        </svg>
      );
    case 'bullets':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M6.4 7h.01 M6.4 12h.01 M6.4 17h.01" strokeWidth="2.4" />
          <path d="M10.5 7h8.5 M10.5 12h8.5 M10.5 17h8.5" />
        </svg>
      );
    case 'link':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M9.5 14.5l5-5" />
          <path d="M13 6.8l1.7-1.7a3.6 3.6 0 0 1 5.1 5.1L18.2 12" />
          <path d="M11 17.2l-1.7 1.7a3.6 3.6 0 0 1-5.1-5.1L5.8 12" />
        </svg>
      );
    case 'line-height':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M4.5 7h7 M4.5 12h7 M4.5 17h7" />
          <path d="M16.5 6v12" />
          <path d="M14.3 8.2 16.5 6l2.2 2.2 M14.3 15.8 16.5 18l2.2-2.2" />
        </svg>
      );
    case 'author':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <circle cx="9.5" cy="8" r="3.2" />
          <path d="M4 18.5c.6-3.2 2.8-5 5.5-5 1.3 0 2.5.4 3.4 1.2" />
          <path d="M14.5 18.5l.6-2.2 4.2-4.2a1.2 1.2 0 0 1 1.7 1.7l-4.2 4.2Z" />
        </svg>
      );
    case 'tag':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M4.5 5.5v6.2l8.4 8.4a1.5 1.5 0 0 0 2.1 0l4.6-4.6a1.5 1.5 0 0 0 0-2.1L11.2 5H5a.5.5 0 0 0-.5.5Z" />
          <circle cx="8.5" cy="9" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'emoji':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M19.5 12a7.5 7.5 0 1 1-7.5-7.5" />
          <path d="M9.5 10.2h.01 M14.5 10.2h.01" strokeWidth="2.2" />
          <path d="M9.2 14.3a3.6 3.6 0 0 0 5.6 0" />
          <path d="M17.5 3.5v4.5 M15.25 5.75h4.5" strokeWidth="1.7" />
        </svg>
      );
    case 'comment':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-3.5 3.5A.8.8 0 0 1 4 19Z" />
          <path d="M9 10h.01 M12 10h.01 M15 10h.01" strokeWidth="2.2" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <rect x="6" y="10.5" width="12" height="8.5" rx="1.5" />
          <path d="M8.7 10.5V7.8a3.3 3.3 0 0 1 6.6 0v2.7" />
        </svg>
      );
    case 'element-type':
      return <IconShape />;
    case 'highlight':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <path d="M9 15.8 L5.6 17l-1.1 2.4 2.4-1.1 1.3-.6Z" />
          <path d="M9.6 15.2 16.8 8a2 2 0 0 1 2.9 2.9l-7.2 7.1-3-2.8Z" fill="currentColor" stroke="none" opacity="0.25" />
          <path d="M12.6 5.4l6 6" />
        </svg>
      );
    case 'fill':
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" />
          <path d="M12 4.5 A7.5 7.5 0 0 1 12 19.5 Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'stroke-style': // « ◌ » bordure Miro (S8) — remplace ≡
      return (
        <svg {...stickyIconProps} aria-hidden="true">
          <circle cx="12" cy="12" r="7" strokeWidth="2.3" strokeDasharray="3.4 2.4" />
        </svg>
      );
    default:
      return null;
  }
}

/** Glyphe d'une entrée de la grille « Autres formes » (27 cases Miro). */
function renderSwitchTypeIcon(option: SwitchTypeOption): ReactNode {
  switch (option.target.kind) {
    case 'card':
      return <IconCard />;
    case 'text':
      return <IconTextBlock />;
    case 'sticky':
      return option.target.variant === 'rect' ? <IconNote /> : <IconSticky />;
    case 'shape':
      return SHAPE_ICONS[option.target.shape]?.() ?? <IconShape />;
  }
}

/** Dimensions de repli avant première mesure DOM (le layout effect corrige avant peinture). */
const FALLBACK_BAR = { width: 320, height: 40 };

const CTX_MENU_GAP = 8;
const CTX_FLIP_PAD = 8;

const STICKY_SIZE_TITLES: Readonly<Record<StickySizePreset, string>> = {
  S: 'Petit (S)',
  M: 'Moyen (M)',
  L: 'Grand (L)',
};

// ---------- Renégociation 2026-12-13 — options du moteur format posé (P-7) ----------
/** Presets Interligne/Hauteur de ligne du menu Miro — null = rythme normal (champ retiré côté serveur). */
const LINE_HEIGHT_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: 'Normale', value: null },
  { label: 'Compacte', value: 1 },
  { label: 'Moyenne', value: 1.5 },
  { label: 'Large', value: 2 },
];

/** Émoji fréquents insérés dans le contenu du post-it (panneau d'insertion Miro — sélection directe). */

/* Parité Miro (miro-smiley, 2026-12-14) — panneau d'insertion émoji en sections : champ « Recherche » puis
   grilles par thème. Personnes / Gestes & cœurs / Symboles ; la recherche filtre réellement par mots-clés FR/EN.
   Décision documentée : glyphes système couleur (comme le rendu Miro) — les visuels OpenMoji restent la story id=5
   du panneau RAIL, pas ce picker de barre. */
const EMOJI_PANEL_SECTIONS: ReadonlyArray<{
  label: string;
  items: ReadonlyArray<{ char: string; keywords: string }>;
}> = [
  {
    label: 'Personnes',
    items: [
      { char: '😀', keywords: 'sourire content heureux joie smile grin happy joy' },
      { char: '😃', keywords: 'sourire heureux joie grand smile happy' },
      { char: '😄', keywords: 'sourire rire heureux smile laugh happy' },
      { char: '😁', keywords: 'sourire dents content grin beam' },
      { char: '😆', keywords: 'rire lol mdr laugh haha' },
      { char: '😅', keywords: 'sueur ouf rire gene sweat relief' },
      { char: '🤣', keywords: 'mdr ptdr rire rofl laugh' },
      { char: '😂', keywords: 'rire larmes joie lol tears joy' },
      { char: '🙂', keywords: 'sourire leger content slight smile' },
      { char: '🙃', keywords: 'envers ironie blague upside down' },
      { char: '😉', keywords: 'clin oeil complice wink' },
      { char: '😊', keywords: 'sourire doux timide blush happy' },
      { char: '😇', keywords: 'ange aureole innocent angel halo' },
      { char: '🥰', keywords: 'amour coeurs tendre love hearts' },
      { char: '😍', keywords: 'amour yeux coeurs fan love heart eyes' },
      { char: '🤩', keywords: 'etoiles waouh fan star struck wow' },
      { char: '😘', keywords: 'bisou baiser amour kiss love' },
      { char: '😗', keywords: 'bisou siffler kiss' },
      { char: '😚', keywords: 'bisou yeux fermes kiss blush' },
      { char: '😋', keywords: 'miam delicieux langue yum delicious' },
      { char: '😛', keywords: 'langue blague taquin tongue playful' },
      { char: '🤪', keywords: 'fou dingue drole crazy zany' },
      { char: '🤨', keywords: 'sceptique doute sourcil raised eyebrow doubt' },
      { char: '🧐', keywords: 'monocle enquete reflechir monocle inspect' },
      { char: '🤓', keywords: 'lunettes intello geek nerd glasses' },
      { char: '😎', keywords: 'cool lunettes soleil classe sunglasses' },
      { char: '🥳', keywords: 'fete anniversaire bravo party celebrate' },
      { char: '😏', keywords: 'malin narquois smirk' },
      { char: '😒', keywords: 'blase agace bof unamused' },
      { char: '😞', keywords: 'decu triste disappointed sad' },
      { char: '😔', keywords: 'triste pensif pensive sad' },
      { char: '😟', keywords: 'inquiet souci worried' },
      { char: '😕', keywords: 'confus perplexe confused' },
      { char: '🙁', keywords: 'triste moue frown sad' },
      { char: '☹️', keywords: 'triste decu frown sad' },
      { char: '😣', keywords: 'effort douleur persevere' },
      { char: '😖', keywords: 'frustre grimace confounded' },
      { char: '😫', keywords: 'fatigue epuise tired' },
      { char: '😩', keywords: 'las fatigue weary' },
      { char: '🥺', keywords: 'supplie mignon pleading puppy' },
      { char: '😢', keywords: 'pleure larme triste cry tear sad' },
      { char: '😭', keywords: 'sanglot pleure fort sob cry' },
      { char: '😤', keywords: 'agace vapeur fier triumph huff' },
      { char: '😠', keywords: 'colere fache enerve angry mad' },
      { char: '😈', keywords: 'diable malin devil evil' },
      { char: '💀', keywords: 'crane mort squelette skull dead' },
      { char: '💩', keywords: 'caca crotte poop' },
      { char: '👿', keywords: 'diable colere imp angry devil' },
    ],
  },
  {
    label: 'Gestes & cœurs',
    items: [
      { char: '👍', keywords: 'pouce haut ok bien super valide thumbs up like' },
      { char: '👎', keywords: 'pouce bas non mauvais thumbs down dislike' },
      { char: '👊', keywords: 'poing check fist bump' },
      { char: '✊', keywords: 'poing force solidarite fist' },
      { char: '👏', keywords: 'bravo applaudir clap' },
      { char: '🙌', keywords: 'bravo hourra mains raise hands' },
      { char: '👐', keywords: 'mains ouvertes open hands' },
      { char: '🤲', keywords: 'mains paumes palms' },
      { char: '🤝', keywords: 'poignee main accord deal handshake' },
      { char: '🙏', keywords: 'merci priere sil te plait please thanks pray' },
      { char: '✌️', keywords: 'victoire paix deux peace victory' },
      { char: '🤞', keywords: 'chance doigts croises crossed fingers luck' },
      { char: '🤟', keywords: 'amour rock signe love you' },
      { char: '🤘', keywords: 'rock metal cornes' },
      { char: '👌', keywords: 'ok parfait nickel perfect' },
      { char: '👈', keywords: 'gauche doigt fleche left point' },
      { char: '👉', keywords: 'droite doigt fleche right point' },
      { char: '👆', keywords: 'haut doigt fleche up point' },
      { char: '👇', keywords: 'bas doigt fleche down point' },
      { char: '☝️', keywords: 'un attention doigt haut index up' },
      { char: '👋', keywords: 'bonjour salut coucou au revoir wave hello hi bye' },
      { char: '🖐️', keywords: 'main cinq stop hand five' },
      { char: '✋', keywords: 'stop main levee raised hand' },
      { char: '❤️', keywords: 'coeur rouge amour aime heart red love' },
      { char: '🧡', keywords: 'coeur orange heart' },
      { char: '💛', keywords: 'coeur jaune heart yellow' },
      { char: '💚', keywords: 'coeur vert heart green' },
      { char: '💙', keywords: 'coeur bleu heart blue' },
      { char: '💜', keywords: 'coeur violet heart purple' },
      { char: '🖤', keywords: 'coeur noir heart black' },
      { char: '💔', keywords: 'coeur brise casse broken heart' },
      { char: '❣️', keywords: 'coeur exclamation heart' },
      { char: '💕', keywords: 'coeurs amour two hearts love' },
      { char: '💞', keywords: 'coeurs tournent revolving hearts' },
    ],
  },
  {
    label: 'Symboles',
    items: [
      { char: '✅', keywords: 'valide coche ok fait check done yes oui' },
      { char: '❌', keywords: 'croix non erreur faux annuler cross no wrong' },
      { char: '➕', keywords: 'plus ajouter add' },
      { char: '➖', keywords: 'moins retirer minus' },
      { char: '⭐', keywords: 'etoile favori note star favorite' },
      { char: '🌟', keywords: 'etoile brille glowing star' },
      { char: '✨', keywords: 'etincelles magie nouveau sparkles magic' },
      { char: '⚡', keywords: 'eclair rapide energie zap lightning fast' },
      { char: '🔥', keywords: 'feu flamme chaud top fire flame hot' },
      { char: '💯', keywords: 'cent parfait score hundred' },
      { char: '🎉', keywords: 'fete confettis bravo celebration party tada' },
      { char: '🏁', keywords: 'drapeau arrivee fin finish flag' },
      { char: '📌', keywords: 'epingle punaises fixer pin pushpin' },
      { char: '📍', keywords: 'epingle lieu carte pin location' },
      { char: '🔔', keywords: 'cloche alerte notification bell alert' },
      { char: '🔒', keywords: 'cadenas verrou ferme lock security' },
      { char: '🔓', keywords: 'cadenas ouvert deverrouille unlock open' },
      { char: '💡', keywords: 'ampoule idee lumiere astuce idea bulb light' },
      { char: '🔍', keywords: 'loupe recherche chercher search zoom find' },
      { char: '♻️', keywords: 'recyclage boucle recycle loop' },
      { char: '⚠️', keywords: 'attention avertissement danger warning alert' },
      { char: '✔️', keywords: 'coche valide ok check tick' },
    ],
  },
];

export function SelectionActionBar({
  selectedElements,
  allElements,
  hasCopiedStyle,
  pseudo,
  selectionBoxes,
  containerRef,
  vpRef,
  onColor,
  onTextColor,
  onFontSizeStep,
  onFontSizeSet,
  onFontChange,
  onSwitchType,
  onStickySize,
  onFormatFlag,
  onAlignSet,
  onVAlignSet,
  onToggleHideAuthor,
  onListSet,
  onLineHeightSet,
  onLinkSet,
  onHighlightSet,
  onStrokeSet,
  onAuthorSet,
  onTagsSet,
  onInsertEmoji,
  onRequestComment,
  onLock,
  onUnlock,
  onDelete,
  onCreateFrame,
  onFrameRatio,
  onMenuCopy,
  onMenuCopyLink,
  onMenuDuplicate,
  onMenuClearContent,
  onMenuCopyStyle,
  onMenuPasteStyle,
  onMenuCopyPng,
  onMenuZOrder,
  onMenuMoveToLayer,
  onMenuSaveTemplate,
  onMenuExportCsv,
  onMenuToggleInfo,
  openCtxRequest = null,
  onConsumeOpenCtx,
  boardCtxOpen = false,
  hiddenByPan = false,
  ref,
}: Props) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const [autoCollapsed, setAutoCollapsed] = useState(false);
  const [userExpanded, setUserExpanded] = useState(false);

  // ---------- menu ⋮ contextuel ----------
  const [ctxOpen, setCtxOpen] = useState(false);
  /** Ancrage écran curseur pour ouverture par clic droit ; null = ancrage classique sur la barre (clic gauche ⋮). */
  const [ctxAnchorPoint, setCtxAnchorPoint] = useState<{ clientX: number; clientY: number } | null>(null);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [organizerTop, setOrganizerTop] = useState(0);
  const [subVertFlip, setSubVertFlip] = useState(false);
  const [layerOpen, setLayerOpen] = useState(false);
  const [layerTop, setLayerTop] = useState(0);
  const [layerPos, setLayerPos] = useState<'right' | 'left' | 'below' | 'above'>('right');
  const ctxMenuRef = useRef<HTMLDivElement | null>(null);
  const ctxScrollRef = useRef<HTMLDivElement | null>(null);
  const organizerRowRef = useRef<HTMLButtonElement | null>(null);
  const subPanelRef = useRef<HTMLDivElement | null>(null);
  const layerRowRef = useRef<HTMLButtonElement | null>(null);
  const layerPanelRef = useRef<HTMLDivElement | null>(null);
  const ctxTriggerRef = useRef<HTMLButtonElement | null>(null);

  // ---------- popover « Enregistrer comme modèle » (M-5) ----------
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [saveTemplateDraft, setSaveTemplateDraft] = useState('');
  const [saveTemplateError, setSaveTemplateError] = useState<string | null>(null);
  const saveTemplatePopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- popover couleur post-it (16 couleurs 4×4) ----------
  const [stickyColorOpen, setStickyColorOpen] = useState(false);
  const stickyDotRef = useRef<HTMLButtonElement | null>(null);
  const stickyPopoverRef = useRef<HTMLSpanElement | null>(null);

  // ---------- popover S/M/L post-it ----------
  const [stickySizeOpen, setStickySizeOpen] = useState(false);
  const stickySizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const stickySizePopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- popovers couleur forme (A̲ textColor 23 + Remplissage 24) ----------
  const [shapeTextColorOpen, setShapeTextColorOpen] = useState(false);
  const shapeTextDotRef = useRef<HTMLButtonElement | null>(null);
  const shapeTextPopRef = useRef<HTMLSpanElement | null>(null);

  const [shapeFillOpen, setShapeFillOpen] = useState(false);
  const shapeFillDotRef = useRef<HTMLButtonElement | null>(null);
  const shapeFillPopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- popover encre texte (6 couleurs) ----------
  const [textColorOpen, setTextColorOpen] = useState(false);
  const textDotRef = useRef<HTMLButtonElement | null>(null);
  const textPopoverRef = useRef<HTMLSpanElement | null>(null);

  // ---------- sous-menu Police partagé (45 polices) ----------
  const [fontOpen, setFontOpen] = useState(false);
  const fontTriggerRef = useRef<HTMLButtonElement | null>(null);
  const fontPopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- sous-menu presets Taille (8..64) partagé ----------
  const [fontSizeOpen, setFontSizeOpen] = useState(false);
  const fontSizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const fontSizePopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- grille « Autres formes » partagée (27 cases Miro) ----------
  const [shapeGridOpen, setShapeGridOpen] = useState(false);
  const [shapeGridExpanded, setShapeGridExpanded] = useState(false);
  const shapeGridTriggerRef = useRef<HTMLButtonElement | null>(null);
  const shapeGridPopRef = useRef<HTMLSpanElement | null>(null);

  // ---------- Renégociation 2026-12-13 — popovers du moteur format posé (P-7/P-8) : UNE instance par contrôle,
  // partagée Post-it/Forme/Texte car une seule barre est montée à la fois pour la sélection mono.
  const [textStyleOpen, setTextStyleOpen] = useState(false);
  const textStyleTriggerRef = useRef<HTMLButtonElement | null>(null);
  // Parité Miro 2026-12-14 — popover Liste (deux icônes), recherche du picker émoji de barre et
  // couleurs personnalisées persistées côté navigateur (décision documentée : localStorage, hors serveur).
  const [bulletsOpen, setBulletsOpen] = useState(false);
  const bulletsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const bulletsPopRef = useRef<HTMLSpanElement | null>(null);
  const [emojiQuery, setEmojiQuery] = useState('');
  const [customStickyColors, setCustomStickyColors] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('mira-sticky-custom-colors') ?? '[]');
      return Array.isArray(raw) ? (raw.filter((c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))).slice(-12) : [];
    } catch { return []; }
  });
  const customColorInputRef = useRef<HTMLInputElement | null>(null);
  const textStylePopRef = useRef<HTMLSpanElement | null>(null);

  const [alignOpen, setAlignOpen] = useState(false);
  const alignTriggerRef = useRef<HTMLButtonElement | null>(null);
  const alignPopRef = useRef<HTMLSpanElement | null>(null);

  const [lineHeightOpen, setLineHeightOpen] = useState(false);
  const lineHeightTriggerRef = useRef<HTMLButtonElement | null>(null);
  const lineHeightPopRef = useRef<HTMLSpanElement | null>(null);

  const [linkOpen, setLinkOpen] = useState(false);
  const linkTriggerRef = useRef<HTMLButtonElement | null>(null);
  const linkPopRef = useRef<HTMLSpanElement | null>(null);
  const [linkDraft, setLinkDraft] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const [highlightOpen, setHighlightOpen] = useState(false);
  const highlightDotRef = useRef<HTMLButtonElement | null>(null);
  const highlightPopRef = useRef<HTMLSpanElement | null>(null);

  const [strokeOpen, setStrokeOpen] = useState(false);
  const strokeDotRef = useRef<HTMLButtonElement | null>(null);
  const strokePopRef = useRef<HTMLSpanElement | null>(null);

  const [authorOpen, setAuthorOpen] = useState(false);
  const authorTriggerRef = useRef<HTMLButtonElement | null>(null);
  const authorPopRef = useRef<HTMLSpanElement | null>(null);
  const [authorDraft, setAuthorDraft] = useState('');

  const [tagOpen, setTagOpen] = useState(false);
  const tagTriggerRef = useRef<HTMLButtonElement | null>(null);
  const tagPopRef = useRef<HTMLSpanElement | null>(null);
  const [tagDraft, setTagDraft] = useState('');

  const [emojiOpen, setEmojiOpen] = useState(false);
  const emojiTriggerRef = useRef<HTMLButtonElement | null>(null);
  const emojiPopRef = useRef<HTMLSpanElement | null>(null);

  const mono = selectedElements.length === 1 ? selectedElements[0] : null;
  const selectionKey = selectedElements.map((el) => el.id).join('|');
  const renderCollapsed = autoCollapsed && !userExpanded;

  /** Exclusion mutuelle globale : ouvrir un popover ferme TOUS les autres (P-5). */
  const closeAllPopovers = useCallback(() => {
    setCtxOpen(false);
    setCtxAnchorPoint(null);
    setOrganizerOpen(false);
    setLayerOpen(false);
    setSaveTemplateOpen(false);
    setSaveTemplateError(null);
    setStickyColorOpen(false);
    setStickySizeOpen(false);
    setTextColorOpen(false);
    setShapeTextColorOpen(false);
    setShapeFillOpen(false);
    setFontOpen(false);
    setFontSizeOpen(false);
    setShapeGridOpen(false);
    setShapeGridExpanded(false);
    // Renégociation 2026-12-13 — exclusion mutuelle ÉTENDUE au moteur format posé (P-5).
    setTextStyleOpen(false);
    setBulletsOpen(false);
    setAlignOpen(false);
    setLineHeightOpen(false);
    setLinkOpen(false);
    setLinkError(null);
    setHighlightOpen(false);
    setStrokeOpen(false);
    setAuthorOpen(false);
    setTagOpen(false);
    setEmojiOpen(false);
    setEmojiQuery('');
  }, []);

  useLayoutEffect(() => {
    setUserExpanded(false);
    setAutoCollapsed(false);
    closeAllPopovers();
  }, [selectionKey, closeAllPopovers]);

  useLayoutEffect(() => {
    if (hiddenByPan || renderCollapsed || boardCtxOpen) closeAllPopovers();
  }, [hiddenByPan, renderCollapsed, boardCtxOpen, closeAllPopovers]);

  useLayoutEffect(() => {
    if (!openCtxRequest || !mono || mono.id !== openCtxRequest.elementId) return;
    setUserExpanded(true);
    setAutoCollapsed(false);
    closeAllPopovers();
    setCtxAnchorPoint({ clientX: openCtxRequest.clientX, clientY: openCtxRequest.clientY });
    setCtxOpen(true);
    onConsumeOpenCtx?.();
  }, [openCtxRequest, mono, closeAllPopovers, onConsumeOpenCtx]);

  /** Placement du menu ⋮ : au curseur lors d'un clic droit (clampé dans `.canvas-container` avec bascule
   *  gauche/haut si besoin), ou ancré à la barre lors d'un clic gauche sur `⋮` (à droite si place, sinon à
   *  gauche hors ToolRail, sinon dessous/dessus). Le scroll vit dans `.ctx-menu-scroll` pour ne jamais
   *  tronquer les sous-menus `.ctx-sub` / `.ctx-sub-layer`. */
  const paintCtxPlacement = useCallback(() => {
    const container = containerRef.current;
    const pill = nodeRef.current;
    const menu = ctxMenuRef.current;
    const scroll = ctxScrollRef.current;
    if (!container || !pill || !menu) return;
    const cb = container.getBoundingClientRect();
    const pb = pill.getBoundingClientRect();
    const prevScrollTop = scroll?.scrollTop ?? 0;
    menu.style.top = '';
    menu.style.left = '';
    menu.style.maxHeight = '';
    menu.style.overflowY = '';
    if (scroll) {
      scroll.style.maxHeight = '';
      scroll.style.overflowY = '';
    }

    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    const padV = 12; // padding 6px haut + 6px bas sur .ctx-menu (conservé pour F-1).
    const availableH = cb.height - 2 * CTX_FLIP_PAD;

    const applyVerticalCap = (capH: number) => {
      if (mh > capH && scroll) {
        scroll.style.maxHeight = `${Math.max(120, Math.floor(capH - padV))}px`;
        scroll.style.overflowY = 'auto';
        if (prevScrollTop > 0) scroll.scrollTop = prevScrollTop;
        return Math.min(mh, capH);
      }
      return mh;
    };

    if (ctxAnchorPoint) {
      menu.dataset.horiz = 'cursor';
      const shownH = applyVerticalCap(availableH);
      const minLeft = cb.left + CTX_FLIP_PAD;
      const maxLeft = Math.max(minLeft, cb.right - CTX_FLIP_PAD - mw);
      const rawLeft =
        ctxAnchorPoint.clientX + mw <= cb.right - CTX_FLIP_PAD
          ? ctxAnchorPoint.clientX
          : ctxAnchorPoint.clientX - mw >= minLeft
            ? ctxAnchorPoint.clientX - mw
            : ctxAnchorPoint.clientX;
      const leftViewport = Math.max(minLeft, Math.min(maxLeft, rawLeft));

      const minTop = cb.top + CTX_FLIP_PAD;
      const maxTop = Math.max(minTop, cb.bottom - CTX_FLIP_PAD - shownH);
      const rawTop =
        ctxAnchorPoint.clientY + shownH <= cb.bottom - CTX_FLIP_PAD
          ? ctxAnchorPoint.clientY
          : ctxAnchorPoint.clientY - shownH >= minTop
            ? ctxAnchorPoint.clientY - shownH
            : ctxAnchorPoint.clientY;
      const topViewport = Math.max(minTop, Math.min(maxTop, rawTop));

      // Le bloc englobant d'un enfant absolu dans `.selection-pill` est sa boîte de padding (`pb + clientLeft/Top`).
      menu.style.left = `${leftViewport - pb.left - pill.clientLeft}px`;
      menu.style.top = `${topViewport - pb.top - pill.clientTop}px`;
      return;
    }

    const fitsRight = pb.right + CTX_MENU_GAP + mw <= cb.right - CTX_FLIP_PAD;
    if (fitsRight) {
      menu.dataset.horiz = 'right';
      const shownH = applyVerticalCap(availableH);
      const topLimit = Math.max(cb.top + CTX_FLIP_PAD, cb.bottom - CTX_FLIP_PAD - shownH);
      const topViewport = Math.max(cb.top + CTX_FLIP_PAD, Math.min(pb.top, topLimit));
      menu.style.top = `${topViewport - pb.top}px`;
      return;
    }

    const railGuardLeft = cb.left + TOOL_RAIL_ZONE_RIGHT_PX;
    const fitsLeft = pb.left - CTX_MENU_GAP - mw >= railGuardLeft;
    if (fitsLeft) {
      menu.dataset.horiz = 'left';
      menu.style.left = `${-(CTX_MENU_GAP + mw)}px`;
      const shownH = applyVerticalCap(availableH);
      const topLimit = Math.max(cb.top + CTX_FLIP_PAD, cb.bottom - CTX_FLIP_PAD - shownH);
      const topViewport = Math.max(cb.top + CTX_FLIP_PAD, Math.min(pb.top, topLimit));
      menu.style.top = `${topViewport - pb.top}px`;
      return;
    }

    // !fitsRight && !fitsLeft : ancré près du bouton ⋮ (hors ToolRail), dessous ou dessus sans couvrir la pilule.
    menu.dataset.horiz = 'near';
    const triggerBox = ctxTriggerRef.current?.getBoundingClientRect() ?? pb;
    const minViewportLeft =
      railGuardLeft + mw <= cb.right - CTX_FLIP_PAD ? railGuardLeft : cb.left + CTX_FLIP_PAD;
    const maxViewportLeft = Math.max(minViewportLeft, cb.right - CTX_FLIP_PAD - mw);
    const desiredViewportLeft = triggerBox.right - mw;
    const leftViewport = Math.max(minViewportLeft, Math.min(maxViewportLeft, desiredViewportLeft));
    menu.style.left = `${leftViewport - pb.left}px`;

    const availBelow = cb.bottom - CTX_FLIP_PAD - (pb.bottom + CTX_MENU_GAP);
    const availAbove = pb.top - CTX_MENU_GAP - (cb.top + CTX_FLIP_PAD);
    if (mh <= availBelow) {
      menu.style.top = `${pb.bottom + CTX_MENU_GAP - pb.top}px`;
    } else if (mh <= availAbove) {
      menu.style.top = `${pb.top - CTX_MENU_GAP - mh - pb.top}px`;
    } else if (availBelow >= 220 || availAbove >= 220) {
      if (availBelow >= availAbove) {
        applyVerticalCap(availBelow);
        menu.style.top = `${pb.bottom + CTX_MENU_GAP - pb.top}px`;
      } else {
        const shownH = applyVerticalCap(availAbove);
        menu.style.top = `${pb.top - CTX_MENU_GAP - shownH - pb.top}px`;
      }
    } else {
      const shownH = applyVerticalCap(availableH);
      const topLimit = Math.max(cb.top + CTX_FLIP_PAD, cb.bottom - CTX_FLIP_PAD - shownH);
      const topViewport = Math.max(cb.top + CTX_FLIP_PAD, Math.min(pb.bottom + CTX_MENU_GAP, topLimit));
      menu.style.top = `${topViewport - pb.top}px`;
    }
  }, [containerRef, ctxAnchorPoint]);

  /** Bornage vertical + ancrage horizontal sous le bouton déclencheur pour TOUS les popovers de la pilule (P-5). */
  const paintAnchoredPopover = useCallback(
    (pop: HTMLElement | null, trigger: HTMLElement | null) => {
      const container = containerRef.current;
      const pill = nodeRef.current;
      if (!container || !pill || !pop) return;
      const cb = container.getBoundingClientRect();
      const pb = pill.getBoundingClientRect();
      const prevScrollTop = pop.scrollTop;
      pop.style.maxHeight = '';
      pop.style.overflowY = '';
      pop.dataset.flip = 'below';

      const availBelow = cb.bottom - CTX_FLIP_PAD - (pb.bottom + CTX_MENU_GAP);
      const availAbove = pb.top - CTX_MENU_GAP - (cb.top + CTX_FLIP_PAD);
      const height = pop.offsetHeight;
      const fitsBelow = height <= availBelow;
      const fitsAbove = height <= availAbove;
      const flip: 'below' | 'above' = fitsBelow
        ? 'below'
        : fitsAbove || availAbove > availBelow
          ? 'above'
          : 'below';
      pop.dataset.flip = flip;
      const chosenAvail = flip === 'below' ? availBelow : availAbove;
      if (height > chosenAvail && chosenAvail > 0) {
        pop.style.maxHeight = `${Math.floor(chosenAvail)}px`;
        pop.style.overflowY = 'auto';
      }
      if (prevScrollTop > 0) pop.scrollTop = prevScrollTop;

      // Ancrage horizontal : bord gauche aligné sur le bouton déclencheur, clampé dans le cadre visible.
      const pw = pop.offsetWidth;
      const minLeft = cb.left + CTX_FLIP_PAD - pb.left;
      const maxLeft = cb.right - CTX_FLIP_PAD - pw - pb.left;
      const desiredLeft = trigger ? trigger.getBoundingClientRect().left - pb.left : 0;
      const clampedLeft = maxLeft < minLeft ? minLeft : Math.max(minLeft, Math.min(maxLeft, desiredLeft));
      pop.style.left = `${clampedLeft}px`;
    },
    [containerRef],
  );

  const place = useCallback(() => {
    const node = nodeRef.current;
    const container = containerRef.current;
    if (!node || !container || selectionBoxes.length === 0) return;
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
    const containerSize = { width: container.clientWidth, height: container.clientHeight };
    const visible = rectsIntersect(union, { x: 0, y: 0, w: containerSize.width, h: containerSize.height });
    node.style.visibility = visible && !hiddenByPan ? '' : 'hidden';
    if (!visible) return;
    if (autoCollapsed && !userExpanded) {
      const plan = planActionBarPlacement(union, containerSize, COLLAPSED_ACTION_BAR_SIZE);
      node.style.left = `${plan.centerX}px`;
      node.style.top = `${plan.top}px`;
      return;
    }
    const measured = {
      width: node.offsetWidth || FALLBACK_BAR.width,
      height: node.offsetHeight || FALLBACK_BAR.height,
    };
    const plan = planActionBarPlacement(union, containerSize, measured);
    node.style.left = `${plan.centerX}px`;
    node.style.top = `${plan.top}px`;

    paintCtxPlacement();
    paintAnchoredPopover(stickyPopoverRef.current, stickyDotRef.current);
    paintAnchoredPopover(stickySizePopRef.current, stickySizeTriggerRef.current);
    paintAnchoredPopover(textPopoverRef.current, textDotRef.current);
    paintAnchoredPopover(shapeTextPopRef.current, shapeTextDotRef.current);
    paintAnchoredPopover(shapeFillPopRef.current, shapeFillDotRef.current);
    paintAnchoredPopover(shapeGridPopRef.current, shapeGridTriggerRef.current);
    paintAnchoredPopover(fontPopRef.current, fontTriggerRef.current);
    paintAnchoredPopover(fontSizePopRef.current, fontSizeTriggerRef.current);
    // Renégociation 2026-12-13 — ancrage des popovers du moteur format posé sous leur déclencheur.
    paintAnchoredPopover(textStylePopRef.current, textStyleTriggerRef.current);
    paintAnchoredPopover(bulletsPopRef.current, bulletsTriggerRef.current);
    paintAnchoredPopover(alignPopRef.current, alignTriggerRef.current);
    paintAnchoredPopover(lineHeightPopRef.current, lineHeightTriggerRef.current);
    paintAnchoredPopover(linkPopRef.current, linkTriggerRef.current);
    paintAnchoredPopover(highlightPopRef.current, highlightDotRef.current);
    paintAnchoredPopover(strokePopRef.current, strokeDotRef.current);
    paintAnchoredPopover(authorPopRef.current, authorTriggerRef.current);
    paintAnchoredPopover(tagPopRef.current, tagTriggerRef.current);
    paintAnchoredPopover(emojiPopRef.current, emojiTriggerRef.current);
    paintAnchoredPopover(saveTemplatePopRef.current, ctxTriggerRef.current);

    if (plan.collapsed && !autoCollapsed) setAutoCollapsed(true);
  }, [
    selectionBoxes,
    containerRef,
    vpRef,
    autoCollapsed,
    userExpanded,
    hiddenByPan,
    paintCtxPlacement,
    paintAnchoredPopover,
  ]);

  useImperativeHandle(ref, () => ({ reposition: place }), [place]);

  useLayoutEffect(() => {
    place();
  });

  useLayoutEffect(() => {
    if (!ctxOpen || !organizerOpen) return;
    const container = containerRef.current;
    const menu = ctxMenuRef.current;
    const sub = subPanelRef.current;
    const row = organizerRowRef.current;
    const scrollTop = ctxScrollRef.current?.scrollTop ?? 0;
    let nextTop = row ? row.offsetTop - scrollTop : 0;
    if (container && menu && sub) {
      sub.style.left = '';
      sub.style.right = '';
      const cb = container.getBoundingClientRect();
      const mb = menu.getBoundingClientRect();
      const sw = sub.offsetWidth;
      const minTop = cb.top + CTX_FLIP_PAD - mb.top;
      const maxTop = Math.max(minTop, cb.bottom - CTX_FLIP_PAD - mb.top - sub.offsetHeight);
      nextTop = Math.max(minTop, Math.min(maxTop, nextTop));
      const fitsRight = mb.right + CTX_MENU_GAP + sw <= cb.right - CTX_FLIP_PAD;
      const fitsLeft = mb.left - CTX_MENU_GAP - sw >= cb.left + CTX_FLIP_PAD;
      if (fitsRight) {
        setSubVertFlip(false);
      } else if (fitsLeft) {
        setSubVertFlip(true);
      } else {
        setSubVertFlip(false);
        const minLeft = cb.left + CTX_FLIP_PAD;
        const maxLeft = Math.max(minLeft, cb.right - CTX_FLIP_PAD - sw);
        const clampedLeft = Math.max(minLeft, Math.min(maxLeft, mb.right + CTX_MENU_GAP));
        sub.style.left = `${clampedLeft - mb.left - menu.clientLeft}px`;
        sub.style.right = 'auto';
      }
    }
    setOrganizerTop(nextTop);
  }, [ctxOpen, organizerOpen, containerRef]);

  useLayoutEffect(() => {
    if (!ctxOpen || !organizerOpen || !layerOpen) return;
    const container = containerRef.current;
    const sub = subPanelRef.current;
    const layer = layerPanelRef.current;
    const row = layerRowRef.current;
    let nextTop = row ? row.offsetTop : 0;
    if (container && sub && layer) {
      layer.style.maxHeight = '';
      layer.style.maxWidth = '';
      layer.style.left = '';
      layer.style.right = '';
      const cb = container.getBoundingClientRect();
      const sb = sub.getBoundingClientRect();
      const maxAllowedW = Math.max(120, Math.floor(cb.width - 2 * CTX_FLIP_PAD));
      if (layer.offsetWidth > maxAllowedW) layer.style.maxWidth = `${maxAllowedW}px`;
      const lw = layer.offsetWidth;
      const lh = layer.offsetHeight;
      const fitsRight = sb.right + CTX_MENU_GAP + lw <= cb.right - CTX_FLIP_PAD;
      const fitsLeft = sb.left - CTX_MENU_GAP - lw >= cb.left + CTX_FLIP_PAD;
      if (!subVertFlip && fitsRight) {
        setLayerPos('right');
        const minTop = cb.top + CTX_FLIP_PAD - sb.top;
        const maxTop = Math.max(minTop, cb.bottom - CTX_FLIP_PAD - sb.top - lh);
        nextTop = Math.max(minTop, Math.min(maxTop, nextTop));
      } else if (subVertFlip && fitsLeft) {
        setLayerPos('left');
        const minTop = cb.top + CTX_FLIP_PAD - sb.top;
        const maxTop = Math.max(minTop, cb.bottom - CTX_FLIP_PAD - sb.top - lh);
        nextTop = Math.max(minTop, Math.min(maxTop, nextTop));
      } else {
        // Évite de recouvrir .ctx-menu ou .zoom-widget : ouvre au-dessous ou au-dessus de .ctx-sub,
        // avec bornage horizontal et vertical strict dans .canvas-container.
        const rawBelow = cb.bottom - 76 - (sb.bottom + CTX_MENU_GAP);
        const fullBelow = cb.bottom - CTX_FLIP_PAD - (sb.bottom + CTX_MENU_GAP);
        const availBelow = rawBelow >= 60 ? rawBelow : Math.max(0, fullBelow);
        const availAbove = Math.max(0, sb.top - CTX_MENU_GAP - (cb.top + CTX_FLIP_PAD));
        const pos = lh <= availBelow || availBelow >= availAbove ? 'below' : 'above';
        setLayerPos(pos);
        const avail = pos === 'below' ? availBelow : availAbove;
        if (avail > 0) {
          layer.style.maxHeight = `${Math.max(1, Math.floor(avail - 4))}px`;
        }
        const minLeft = cb.left + CTX_FLIP_PAD;
        const maxLeft = Math.max(minLeft, cb.right - CTX_FLIP_PAD - lw);
        const clampedLeft = Math.max(minLeft, Math.min(maxLeft, sb.left));
        layer.style.left = `${clampedLeft - sb.left - sub.clientLeft}px`;
        layer.style.right = 'auto';
      }
    }
    setLayerTop(nextTop);
  }, [ctxOpen, organizerOpen, layerOpen, subVertFlip, containerRef]);

  useEffect(() => {
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  const contain = (event: React.SyntheticEvent) => event.stopPropagation();

  const anyLayerOpen =
    ctxOpen ||
    saveTemplateOpen ||
    stickyColorOpen ||
    stickySizeOpen ||
    textColorOpen ||
    shapeTextColorOpen ||
    shapeFillOpen ||
    fontOpen ||
    fontSizeOpen ||
    shapeGridOpen ||
    textStyleOpen ||
    bulletsOpen ||
    alignOpen ||
    lineHeightOpen ||
    linkOpen ||
    highlightOpen ||
    strokeOpen ||
    authorOpen ||
    tagOpen ||
    emojiOpen;

  // Capture globale sur window tant qu'un popover/menu est ouvert (même pattern que boardMenuOpen dans CanvasBoard) :
  // même si le focus a glissé sur document.body (ex. après clic sur un chip supprimé du DOM), Échap ferme d'abord
  // la couche ouverte et restitue le focus au déclencheur sans jamais désélectionner l'élément dessous.
  const escapeHandlerRef = useRef<() => void>(() => {});
  escapeHandlerRef.current = () => {
    if (layerOpen) {
      setLayerOpen(false);
      layerRowRef.current?.focus();
      return;
    }
    if (organizerOpen) {
      setOrganizerOpen(false);
      organizerRowRef.current?.focus();
      return;
    }
    if (saveTemplateOpen) {
      closeAllPopovers();
      ctxTriggerRef.current?.focus();
      return;
    }
    if (ctxOpen) {
      closeAllPopovers();
      ctxTriggerRef.current?.focus();
      return;
    }
    if (stickyColorOpen) {
      closeAllPopovers();
      stickyDotRef.current?.focus();
      return;
    }
    if (stickySizeOpen) {
      closeAllPopovers();
      stickySizeTriggerRef.current?.focus();
      return;
    }
    if (shapeTextColorOpen) {
      closeAllPopovers();
      shapeTextDotRef.current?.focus();
      return;
    }
    if (shapeFillOpen) {
      closeAllPopovers();
      shapeFillDotRef.current?.focus();
      return;
    }
    if (fontOpen) {
      closeAllPopovers();
      fontTriggerRef.current?.focus();
      return;
    }
    if (fontSizeOpen) {
      closeAllPopovers();
      fontSizeTriggerRef.current?.focus();
      return;
    }
    if (shapeGridOpen) {
      closeAllPopovers();
      shapeGridTriggerRef.current?.focus();
      return;
    }
    if (textStyleOpen) {
      closeAllPopovers();
      textStyleTriggerRef.current?.focus();
      return;
    }
    if (bulletsOpen) {
      closeAllPopovers();
      bulletsTriggerRef.current?.focus();
      return;
    }
    if (alignOpen) {
      closeAllPopovers();
      alignTriggerRef.current?.focus();
      return;
    }
    if (lineHeightOpen) {
      closeAllPopovers();
      lineHeightTriggerRef.current?.focus();
      return;
    }
    if (linkOpen) {
      closeAllPopovers();
      linkTriggerRef.current?.focus();
      return;
    }
    if (highlightOpen) {
      closeAllPopovers();
      highlightDotRef.current?.focus();
      return;
    }
    if (strokeOpen) {
      closeAllPopovers();
      strokeDotRef.current?.focus();
      return;
    }
    if (authorOpen) {
      closeAllPopovers();
      authorTriggerRef.current?.focus();
      return;
    }
    if (tagOpen) {
      closeAllPopovers();
      tagTriggerRef.current?.focus();
      return;
    }
    if (emojiOpen) {
      closeAllPopovers();
      emojiTriggerRef.current?.focus();
      return;
    }
    closeAllPopovers();
    textDotRef.current?.focus();
  };

  // Événement natif `change` (et non React `onChange` qui écoute `input` en continu pendant le drag du picker) :
  // applique la couleur et mémorise les 12 plus récentes une seule fois à la validation.
  const commitCustomColorRef = useRef<(raw: string) => void>(() => {});
  commitCustomColorRef.current = (rawValue: string) => {
    const value = rawValue.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(value)) return;
    setCustomStickyColors((prev) => {
      const next = [...prev.filter((c) => c !== value), value].slice(-12);
      try { localStorage.setItem('mira-sticky-custom-colors', JSON.stringify(next)); } catch { /* stockage plein — session seulement */ }
      return next;
    });
    onColor(value);
  };

  useEffect(() => {
    if (!stickyColorOpen || mono?.type !== 'sticky') return;
    const input = customColorInputRef.current;
    if (!input) return;
    const onNativeChange = () => commitCustomColorRef.current(input.value);
    input.addEventListener('change', onNativeChange);
    return () => input.removeEventListener('change', onNativeChange);
  }, [stickyColorOpen, mono?.type]);

  useEffect(() => {
    if (!anyLayerOpen || hiddenByPan || renderCollapsed) return;
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (nodeRef.current?.style.visibility === 'hidden') return;
      event.preventDefault();
      event.stopPropagation();
      escapeHandlerRef.current();
    };
    window.addEventListener('keydown', onWindowKeyDown, true);
    return () => window.removeEventListener('keydown', onWindowKeyDown, true);
  }, [anyLayerOpen, hiddenByPan, renderCollapsed]);

  // ---------- plans purs consommés par la pilule ----------
  const zOrderBounds = mono ? planZOrderBounds(allElements, mono.id) : { canForward: false, canBackward: false };
  const ctxPlan = mono ? planContextMenu(mono, pseudo, { hasCopiedStyle, zOrder: zOrderBounds }) : null;
  const stickyPlan = mono?.type === 'sticky' ? planStickyBar(mono, pseudo) : null;
  const textPlan = mono?.type === 'text' ? planTextBar(mono, pseudo) : null;
  const shapePlan = mono?.type === 'shape' ? planShapeBar(mono, pseudo) : null;
  const organizerStates = new Map<string, ContextEntryPlan>(
    ctxPlan?.organizer.map((state) => [state.id, state]) ?? [],
  );
  const layerFrames = mono && organizerOpen && layerOpen ? planMoveToLayerFrames(allElements, mono.id) : [];

  const runWiredEntry = (id: string): boolean => {
    switch (id) {
      case 'copy':
        onMenuCopy();
        return true;
      case 'copy-link':
        onMenuCopyLink();
        return true;
      case 'copy-png':
        onMenuCopyPng();
        return true;
      case 'duplicate':
        onMenuDuplicate();
        return true;
      case 'delete':
        onDelete();
        return true;
      case 'copy-style':
        onMenuCopyStyle();
        return true;
      case 'paste-style':
        onMenuPasteStyle();
        return true;
      case 'link':
        setLinkDraft(typeof mono?.payload.linkUrl === 'string' ? mono.payload.linkUrl : '');
        setLinkError(null);
        setLinkOpen(true);
        return true;
      case 'lock':
        if (mono && mono.lockLevel !== 'none') onUnlock();
        else onLock('simple');
        return true;
      case 'create-frame':
        onCreateFrame();
        return true;
      case 'add-comment': // Relevé live Miro 2026-12-14 — réutilise le composeur E03/S3 du bouton « Commenter ».
        onRequestComment();
        return true;
      case 'clear-content': // Relevé live Miro 2026-12-14 — vidange undoable via le handler du board.
        onMenuClearContent();
        return true;
      case 'save-template':
        setSaveTemplateDraft('');
        setSaveTemplateError(null);
        setSaveTemplateOpen(true);
        return true;
      case 'export-csv':
        onMenuExportCsv();
        return true;
      case 'info':
        onMenuToggleInfo();
        return true;
      default:
        return false;
    }
  };

  /** Rendu visuel d'un contrôle générique (glyphe typographique ou icône SVG). */
  const stickyVisual = (entry: StickyBarEntry | TextBarEntry | ShapeBarEntry) => {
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

  /** Icône gauche dynamique du déclencheur « Autres formes » selon le type/forme actif. */
  const renderActiveTypeIcon = (): ReactNode => {
    if (!mono) return <IconShape />;
    if (mono.type === 'sticky') {
      return stickyPlan?.isWide ? <IconNote /> : <IconSticky />;
    }
    if (mono.type === 'text') {
      return <IconTextBlock />;
    }
    if (mono.type === 'shape') {
      const kind = (shapePlan?.currentShape ?? 'rectangle') as ShapeKind;
      return SHAPE_ICONS[kind]?.() ?? <IconShape />;
    }
    return <IconShape />;
  };

  /** Valeur cliquable (menu presets 8..64) + chevrons stepper ▴/▾ — partagé par les 3 barres. */
  const wiredSizeStepper = (label: string, size: number, enabled: boolean) => (
    <span className="text-fontsize" data-control="font-size">
      <button
        ref={fontSizeTriggerRef}
        type="button"
        className="sticky-ctl text-fontsize-value"
        disabled={!enabled}
        aria-label={`${label} — ${size}`}
        title={`${label} (${size})`}
        aria-expanded={fontSizeOpen}
        onClick={() => {
          if (!enabled) return;
          const next = !fontSizeOpen;
          closeAllPopovers();
          if (next) setFontSizeOpen(true);
        }}
      >
        {size}
      </button>
      <span className="sticky-stepper">
        {(['augmenter', 'diminuer'] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            className="sticky-ctl"
            disabled={!enabled}
            aria-label={`${label} (${direction})`}
            onClick={() => {
              if (!enabled) return;
              closeAllPopovers();
              onFontSizeStep(direction);
            }}
          >
            {direction === 'augmenter' ? '▴' : '▾'}
          </button>
        ))}
      </span>
    </span>
  );

  /** Bouton Police : compact `Aa` sur Post-it, nom seul (sans `Aa`) sur Forme et Texte. */
  const wiredFontButton = (
    label: string,
    currentFamilyId: string,
    enabled: boolean,
    mode: 'compact' | 'name',
  ) => (
    <button
      ref={fontTriggerRef}
      type="button"
      className={`sticky-ctl sticky-font-trigger${mode === 'compact' ? ' sticky-font-compact' : ''}`}
      data-control="font-family"
      disabled={!enabled}
      aria-label={`${label} — ${fontFamilyName(currentFamilyId)}`}
      title={`${label} — ${fontFamilyName(currentFamilyId)}`}
      aria-expanded={fontOpen}
      onClick={() => {
        if (!enabled) return;
        const next = !fontOpen;
        closeAllPopovers();
        if (next) setFontOpen(true);
      }}
    >
      {mode === 'compact' ? (
        <span className="sticky-glyph" aria-hidden="true">Aa</span>
      ) : (
        <span className="sticky-text" style={{ fontFamily: `'${currentFamilyId}'` }}>
          {fontFamilyName(currentFamilyId)}
        </span>
      )}
    </button>
  );

  /** Déclencheur gauche dynamique « Autres formes » — ouvre la grille Miro 27 cases. */
  const wiredShapeGridButton = (label: string, enabled: boolean) => (
    <button
      ref={shapeGridTriggerRef}
      type="button"
      className="sticky-ctl"
      data-control="element-type"
      disabled={!enabled}
      aria-label={label}
      title={label}
      aria-expanded={shapeGridOpen}
      onClick={() => {
        if (!enabled) return;
        const next = !shapeGridOpen;
        closeAllPopovers();
        if (next) setShapeGridOpen(true);
      }}
    >
      {renderActiveTypeIcon()}
    </button>
  );

  // ---------- Renégociation 2026-12-13 — contrôles du moteur format posé, PARTAGÉS Post-it/Forme/Texte ----------
  /** Déclencheur générique d'un popover posé : exclusion mutuelle (P-5), état actif optionnel, init de brouillon.
   *  Une seule barre est montée pour la sélection mono — les refs déclencheur/popover sont donc partagées sans risque. */
  const wiredFormatControl = (args: {
    controlId: string;
    label: string;
    enabled: boolean;
    open: boolean;
    setOpen(next: boolean): void;
    triggerRef: React.RefObject<HTMLButtonElement | null>;
    active?: boolean;
    onOpen?(): void;
    children: ReactNode;
  }) => (
    <button
      ref={args.triggerRef}
      type="button"
      className={`sticky-ctl${args.active ? ' is-active' : ''}`}
      data-control={args.controlId}
      disabled={!args.enabled}
      aria-label={args.label}
      title={args.label}
      aria-expanded={args.open}
      onClick={() => {
        if (!args.enabled) return;
        const next = !args.open;
        closeAllPopovers();
        args.onOpen?.();
        if (next) args.setOpen(true);
      }}
    >
      {args.children}
    </button>
  );

  /** Action directe posée (puces, commentaire) — aucun popover : le geste part au clic. */
  const wiredFormatAction = (args: {
    controlId: string;
    label: string;
    enabled: boolean;
    active?: boolean;
    onActivate(): void;
    children: ReactNode;
  }) => (
    <button
      type="button"
      className={`sticky-ctl${args.active ? ' is-active' : ''}`}
      data-control={args.controlId}
      disabled={!args.enabled}
      aria-label={args.label}
      title={args.label}
      onClick={() => {
        if (!args.enabled) return;
        closeAllPopovers();
        args.onActivate();
      }}
    >
      {args.children}
    </button>
  );

  const monoAlign: 'left' | 'center' | 'right' =
    mono?.payload.align === 'left' || mono?.payload.align === 'center' || mono?.payload.align === 'right'
      ? mono.payload.align
      : mono?.type === 'sticky' || mono?.type === 'shape'
        ? 'center'
        : 'left';

  const monoVAlign: 'top' | 'middle' | 'bottom' =
    mono?.payload.vAlign === 'top' || mono?.payload.vAlign === 'middle' || mono?.payload.vAlign === 'bottom'
      ? mono.payload.vAlign
      : 'middle';

  const submitLinkDraft = () => {
    const parsed = normalizeLinkInput(linkDraft);
    if (!parsed.ok) {
      setLinkError(parsed.error);
      return;
    }
    setLinkError(null);
    onLinkSet(parsed.url);
    closeAllPopovers();
  };

  const renderStickyControl = (entry: StickyBarEntry) => {
    if (!stickyPlan) return null;
    const state = stickyPlan.controls.find((candidate) => candidate.id === entry.id);
    const enabled = state?.enabled === true && state.wired === true;

    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, enabled);
    }
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, stickyPlan.currentFontFamily, enabled, 'compact');
    }
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, stickyPlan.currentFontSize, enabled);
    }
    if (entry.id === 'sticky-size') {
      return (
        <button
          ref={stickySizeTriggerRef}
          type="button"
          className="sticky-ctl sticky-size-trigger"
          data-control="sticky-size"
          disabled={!enabled}
          aria-label={`${entry.label} — ${stickyPlan.currentSizePreset}`}
          title={`${entry.label} — ${STICKY_SIZE_TITLES[stickyPlan.currentSizePreset]}`}
          aria-expanded={stickySizeOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !stickySizeOpen;
            closeAllPopovers();
            if (next) setStickySizeOpen(true);
          }}
        >
          <span className="sticky-glyph" aria-hidden="true">{stickyPlan.currentSizePreset}</span>
        </button>
      );
    }
    if (entry.id === 'color') {
      return (
        <button
          ref={stickyDotRef}
          type="button"
          className="sticky-ctl sticky-color-dot"
          style={{ background: stickyPlan.currentFill }}
          data-control="color"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${stickyPlan.currentFill}`}
          aria-expanded={stickyColorOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !stickyColorOpen;
            closeAllPopovers();
            if (next) setStickyColorOpen(true);
          }}
        />
      );
    }

    // ---------- Renégociation 2026-12-13 — rangée post-it TOUTE fonctionnelle (plus de « bientôt ») ----------
    if (entry.id === 'text-style') {
      return wiredFormatControl({
        controlId: 'text-style', label: entry.label, enabled,
        open: textStyleOpen, setOpen: setTextStyleOpen, triggerRef: textStyleTriggerRef,
        active:
          mono?.payload.bold === true ||
          mono?.payload.italic === true ||
          mono?.payload.underline === true ||
          mono?.payload.strikethrough === true,
        children: <span className="sticky-glyph miro-text-style-glyph" aria-hidden="true">B</span>,
      });
    }
    if (entry.id === 'align') {
      return wiredFormatControl({
        controlId: 'align', label: entry.label, enabled,
        open: alignOpen, setOpen: setAlignOpen, triggerRef: alignTriggerRef,
        children: <StickyControlIcon controlId="align" />,
      });
    }
    if (entry.id === 'bullets') {
      // Parité Miro (miro-bullets-zoom, 2026-12-14) : PAS une bascule directe — un popover carte à DEUX icônes
      // [• liste][1. numérotée] ; re-cliquer le type déjà actif = retire la liste (onListSet('none')).
      return wiredFormatControl({
        controlId: 'bullets', label: entry.label, enabled,
        open: bulletsOpen, setOpen: setBulletsOpen, triggerRef: bulletsTriggerRef,
        active: mono?.payload.bullets === true || mono?.payload.orderedList === true,
        children: <StickyControlIcon controlId="bullets" />,
      });
    }
    if (entry.id === 'link') {
      return wiredFormatControl({
        controlId: 'link', label: entry.label, enabled,
        open: linkOpen, setOpen: setLinkOpen, triggerRef: linkTriggerRef,
        active: typeof mono?.payload.linkUrl === 'string',
        onOpen: () => {
          setLinkDraft(typeof mono?.payload.linkUrl === 'string' ? mono.payload.linkUrl : '');
          setLinkError(null);
        },
        children: <StickyControlIcon controlId="link" />,
      });
    }
    if (entry.id === 'author') {
      // Parité Miro (relevé §12, 2026-12-14) : BASCULE directe Auteur (1er clic attribue le pseudo courant + affiche ;
      // clics suivants basculent hideAuthor). Actif lorsque la puce auteur est visible.
      const authorVisible =
        typeof mono?.payload.author === 'string' &&
        mono.payload.author.length > 0 &&
        mono.payload.hideAuthor !== true;
      return wiredFormatAction({
        controlId: 'author', label: entry.label, enabled,
        active: authorVisible,
        onActivate: () => onToggleHideAuthor?.(),
        children: <StickyControlIcon controlId="author" />,
      });
    }
    if (entry.id === 'tag') {
      return wiredFormatControl({
        controlId: 'tag', label: entry.label, enabled,
        open: tagOpen, setOpen: setTagOpen, triggerRef: tagTriggerRef,
        active: Array.isArray(mono?.payload.tags) && mono.payload.tags.length > 0,
        onOpen: () => { setTagDraft(''); },
        children: <StickyControlIcon controlId="tag" />,
      });
    }
    if (entry.id === 'emoji') {
      return wiredFormatControl({
        controlId: 'emoji', label: entry.label, enabled,
        open: emojiOpen, setOpen: setEmojiOpen, triggerRef: emojiTriggerRef,
        children: <StickyControlIcon controlId="emoji" />,
      });
    }
    if (entry.id === 'comment') {
      return wiredFormatAction({
        controlId: 'comment', label: entry.label, enabled,
        onActivate: () => onRequestComment(),
        children: <StickyControlIcon controlId="comment" />,
      });
    }
    if (enabled) {
      return (
        <button
          type="button"
          className="sticky-ctl"
          data-control={entry.id}
          aria-label={entry.label}
          title={entry.label}
          onClick={() => {
            closeAllPopovers();
            onLock('simple');
          }}
        >
          {stickyVisual(entry)}
        </button>
      );
    }
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
  };

  const renderTextControl = (entry: TextBarEntry) => {
    if (!textPlan) return null;
    const state = textPlan.controls.find((candidate) => candidate.id === entry.id);
    const enabled = state?.enabled === true && state.wired === true;

    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, enabled);
    }
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, textPlan.currentFontFamily, enabled, 'name');
    }
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, textPlan.currentFontSize, enabled);
    }
    if (entry.id === 'color') {
      return (
        <button
          ref={textDotRef}
          type="button"
          className="sticky-ctl sticky-color-dot"
          style={{ background: textPlan.currentFill }}
          data-control="color"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${textPlan.currentFill}`}
          aria-expanded={textColorOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !textColorOpen;
            closeAllPopovers();
            if (next) setTextColorOpen(true);
          }}
        />
      );
    }

    // ---------- Renégociation 2026-12-13 — rangée texte TOUTE fonctionnelle (plus de « bientôt ») : même moteur posé que Post-it/Forme.
    if (entry.id === 'bold') {
      return wiredFormatControl({
        controlId: 'bold', label: entry.label, enabled,
        open: textStyleOpen, setOpen: setTextStyleOpen, triggerRef: textStyleTriggerRef,
        active:
          mono?.payload.bold === true ||
          mono?.payload.italic === true ||
          mono?.payload.underline === true ||
          mono?.payload.strikethrough === true,
        children: <span className="sticky-glyph miro-text-style-glyph" aria-hidden="true">B</span>,
      });
    }
    if (entry.id === 'align') {
      return wiredFormatControl({
        controlId: 'align', label: entry.label, enabled,
        open: alignOpen, setOpen: setAlignOpen, triggerRef: alignTriggerRef,
        children: <StickyControlIcon controlId="align" />,
      });
    }
    if (entry.id === 'bullets') {
      // Parité Miro (miro-bullets-zoom, 2026-12-14) : PAS une bascule directe — un popover carte à DEUX icônes
      // [• liste][1. numérotée] ; re-cliquer le type déjà actif = retire la liste (onListSet('none')).
      return wiredFormatControl({
        controlId: 'bullets', label: entry.label, enabled,
        open: bulletsOpen, setOpen: setBulletsOpen, triggerRef: bulletsTriggerRef,
        active: mono?.payload.bullets === true || mono?.payload.orderedList === true,
        children: <StickyControlIcon controlId="bullets" />,
      });
    }
    if (entry.id === 'line-height') {
      return wiredFormatControl({
        controlId: 'line-height', label: entry.label, enabled,
        open: lineHeightOpen, setOpen: setLineHeightOpen, triggerRef: lineHeightTriggerRef,
        active: typeof mono?.payload.lineHeight === 'number',
        children: <StickyControlIcon controlId="line-height" />,
      });
    }
    if (entry.id === 'link') {
      return wiredFormatControl({
        controlId: 'link', label: entry.label, enabled,
        open: linkOpen, setOpen: setLinkOpen, triggerRef: linkTriggerRef,
        active: typeof mono?.payload.linkUrl === 'string',
        onOpen: () => {
          setLinkDraft(typeof mono?.payload.linkUrl === 'string' ? mono.payload.linkUrl : '');
          setLinkError(null);
        },
        children: <StickyControlIcon controlId="link" />,
      });
    }
    if (entry.id === 'highlight') {
      const highlight = typeof mono?.payload.textHighlight === 'string' && mono.payload.textHighlight !== 'transparent'
        ? mono.payload.textHighlight
        : null;
      return (
        <button
          ref={highlightDotRef}
          type="button"
          className={`sticky-ctl sticky-color-dot${highlight ? '' : ' is-transparent-swatch'}`}
          style={{ background: highlight ?? undefined }}
          data-control="highlight"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${highlight ?? 'aucun surlignage'}`}
          aria-expanded={highlightOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !highlightOpen;
            closeAllPopovers();
            if (next) setHighlightOpen(true);
          }}
        >
          {!highlight && (
            <svg className="transparent-slash-icon" viewBox="0 0 20 20" aria-hidden="true">
              <line x1="3" y1="17" x2="17" y2="3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
        </button>
      );
    }
    if (entry.id === 'comment') {
      return wiredFormatAction({
        controlId: 'comment', label: entry.label, enabled,
        onActivate: () => onRequestComment(),
        children: <StickyControlIcon controlId="comment" />,
      });
    }
    if (enabled) {
      return (
        <button
          type="button"
          className="sticky-ctl"
          data-control={entry.id}
          aria-label={entry.label}
          title={entry.label}
          onClick={() => {
            closeAllPopovers();
            onLock('simple');
          }}
        >
          {stickyVisual(entry)}
        </button>
      );
    }
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
  };

  const renderShapeControl = (entry: ShapeBarEntry) => {
    if (!shapePlan) return null;
    const state = shapePlan.controls.find((candidate) => candidate.id === entry.id);
    const enabled = state?.enabled === true && state.wired === true;

    if (entry.id === 'element-type') {
      return wiredShapeGridButton(entry.label, enabled);
    }
    if (entry.id === 'font-family') {
      return wiredFontButton(entry.label, shapePlan.currentFontFamily, enabled, 'name');
    }
    if (entry.id === 'font-size') {
      return wiredSizeStepper(entry.label, shapePlan.currentFontSize, enabled);
    }
    if (entry.id === 'color') {
      return (
        <button
          ref={shapeTextDotRef}
          type="button"
          className="sticky-ctl shape-text-color-btn"
          data-control="color"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${shapePlan.currentTextColor}`}
          aria-expanded={shapeTextColorOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !shapeTextColorOpen;
            closeAllPopovers();
            if (next) setShapeTextColorOpen(true);
          }}
        >
          <span className="shape-text-color-letter" aria-hidden="true">A</span>
          <span
            className="shape-text-color-bar"
            style={{ background: shapePlan.currentTextColor }}
            aria-hidden="true"
          />
        </button>
      );
    }
    if (entry.id === 'fill') {
      const isTransparent = shapePlan.currentFill === 'transparent';
      return (
        <button
          ref={shapeFillDotRef}
          type="button"
          className={`sticky-ctl sticky-color-dot${isTransparent ? ' is-transparent-swatch' : ''}`}
          style={{ background: isTransparent ? undefined : shapePlan.currentFill }}
          data-control="fill"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${isTransparent ? 'transparent' : shapePlan.currentFill}`}
          aria-expanded={shapeFillOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !shapeFillOpen;
            closeAllPopovers();
            if (next) setShapeFillOpen(true);
          }}
        >
          {isTransparent && (
            <svg className="transparent-slash-icon" viewBox="0 0 20 20" aria-hidden="true">
              <line x1="3" y1="17" x2="17" y2="3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
        </button>
      );
    }

    // ---------- Renégociation 2026-12-13 — rangée forme TOUTE fonctionnelle (plus de « bientôt ») ----------
    if (entry.id === 'text-style') {
      return wiredFormatControl({
        controlId: 'text-style', label: entry.label, enabled,
        open: textStyleOpen, setOpen: setTextStyleOpen, triggerRef: textStyleTriggerRef,
        active:
          mono?.payload.bold === true ||
          mono?.payload.italic === true ||
          mono?.payload.underline === true ||
          mono?.payload.strikethrough === true,
        children: <span className="sticky-glyph miro-text-style-glyph" aria-hidden="true">B</span>,
      });
    }
    if (entry.id === 'align') {
      return wiredFormatControl({
        controlId: 'align', label: entry.label, enabled,
        open: alignOpen, setOpen: setAlignOpen, triggerRef: alignTriggerRef,
        children: <StickyControlIcon controlId="align" />,
      });
    }
    if (entry.id === 'line-height') {
      return wiredFormatControl({
        controlId: 'line-height', label: entry.label, enabled,
        open: lineHeightOpen, setOpen: setLineHeightOpen, triggerRef: lineHeightTriggerRef,
        active: typeof mono?.payload.lineHeight === 'number',
        children: <StickyControlIcon controlId="line-height" />,
      });
    }
    if (entry.id === 'bullets') {
      // Parité Miro (miro-bullets-zoom, 2026-12-14) : PAS une bascule directe — un popover carte à DEUX icônes
      // [• liste][1. numérotée] ; re-cliquer le type déjà actif = retire la liste (onListSet('none')).
      return wiredFormatControl({
        controlId: 'bullets', label: entry.label, enabled,
        open: bulletsOpen, setOpen: setBulletsOpen, triggerRef: bulletsTriggerRef,
        active: mono?.payload.bullets === true || mono?.payload.orderedList === true,
        children: <StickyControlIcon controlId="bullets" />,
      });
    }
    if (entry.id === 'link') {
      return wiredFormatControl({
        controlId: 'link', label: entry.label, enabled,
        open: linkOpen, setOpen: setLinkOpen, triggerRef: linkTriggerRef,
        active: typeof mono?.payload.linkUrl === 'string',
        onOpen: () => {
          setLinkDraft(typeof mono?.payload.linkUrl === 'string' ? mono.payload.linkUrl : '');
          setLinkError(null);
        },
        children: <StickyControlIcon controlId="link" />,
      });
    }
    if (entry.id === 'highlight') {
      const highlight = typeof mono?.payload.textHighlight === 'string' && mono.payload.textHighlight !== 'transparent'
        ? mono.payload.textHighlight
        : null;
      return (
        <button
          ref={highlightDotRef}
          type="button"
          className={`sticky-ctl sticky-color-dot${highlight ? '' : ' is-transparent-swatch'}`}
          style={{ background: highlight ?? undefined }}
          data-control="highlight"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${highlight ?? 'aucun surlignage'}`}
          aria-expanded={highlightOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !highlightOpen;
            closeAllPopovers();
            if (next) setHighlightOpen(true);
          }}
        >
          {!highlight && (
            <svg className="transparent-slash-icon" viewBox="0 0 20 20" aria-hidden="true">
              <line x1="3" y1="17" x2="17" y2="3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
        </button>
      );
    }
    if (entry.id === 'stroke-style') {
      const stroke = typeof mono?.payload.strokeColor === 'string' ? mono.payload.strokeColor : null;
      return (
        <button
          ref={strokeDotRef}
          type="button"
          className={`sticky-ctl${stroke ? ' is-active' : ''}`}
          style={stroke ? { color: stroke } : undefined}
          data-control="stroke-style"
          disabled={!enabled}
          aria-label={entry.label}
          title={`${entry.label} — ${stroke ?? 'aucune bordure'}`}
          aria-expanded={strokeOpen}
          onClick={() => {
            if (!enabled) return;
            const next = !strokeOpen;
            closeAllPopovers();
            if (next) setStrokeOpen(true);
          }}
        >
          <StickyControlIcon controlId="stroke-style" />
        </button>
      );
    }
    if (entry.id === 'comment') {
      return wiredFormatAction({
        controlId: 'comment', label: entry.label, enabled,
        onActivate: () => onRequestComment(),
        children: <StickyControlIcon controlId="comment" />,
      });
    }
    if (enabled) {
      return (
        <button
          type="button"
          className="sticky-ctl"
          data-control={entry.id}
          aria-label={entry.label}
          title={entry.label}
          onClick={() => {
            closeAllPopovers();
            onLock('simple');
          }}
        >
          {stickyVisual(entry)}
        </button>
      );
    }
    const soon = (state?.wired ?? false) === false;
    return (
      <button
        type="button"
        className="sticky-ctl sticky-soon-row"
        disabled
        data-control={entry.id}
        title={!soon ? undefined : `Bientôt — ${entry.label}`}
        aria-label={soon ? `${entry.label} — bientôt` : entry.label}
      >
        {stickyVisual(entry)}
      </button>
    );
  };

  const glyphFor = (entry: ContextMenuEntry) => {
    if (!entry.glyph) return null;
    return entry.glyph === 'chevron' ? (
      <span className="ctx-glyph" aria-hidden="true">›</span>
    ) : (
      <span className="ctx-glyph" aria-hidden="true">ⓘ</span>
    );
  };

  const renderCtxItem = (entry: ContextMenuEntry) => {
    const state = ctxPlan?.entries.find((candidate) => candidate.id === entry.id);
    const enabled = state?.enabled ?? false;
    const displayLabel = state?.label ?? entry.label;
    if (entry.id === 'organize') {
      return (
        <button
          key={entry.id}
          type="button"
          ref={organizerRowRef}
          className={`ctx-item${organizerOpen ? ' ctx-open' : ''}`}
          disabled={!enabled}
          aria-expanded={enabled ? organizerOpen : undefined}
          onClick={() => {
            if (!enabled) return;
            setOrganizerOpen((open) => {
              if (open) setLayerOpen(false);
              return !open;
            });
          }}
        >
          <span className="ctx-label">{displayLabel}</span>
          {glyphFor(entry)}
        </button>
      );
    }
    if (enabled) {
      return (
        <button
          key={entry.id}
          type="button"
          className="ctx-item"
          onClick={() => {
            closeAllPopovers();
            runWiredEntry(entry.id);
          }}
        >
          <span className="ctx-label">{displayLabel}</span>
          {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
          {glyphFor(entry)}
        </button>
      );
    }
    return (
      <button
        key={entry.id}
        type="button"
        className="ctx-item"
        disabled
        aria-label={displayLabel}
      >
        <span className="ctx-label">{displayLabel}</span>
        {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
        {glyphFor(entry)}
      </button>
    );
  };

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
        <button type="button" aria-label="Plus d’actions sur la sélection" onClick={() => setUserExpanded(true)}>
          ⋯
        </button>
      </div>
    );
  }

  // ---------- Mode mono ----------
  if (mono) {
    const foreignProtected = mono.lockLevel === 'protected' && mono.lockedBy !== pseudo;
    const hideSkeletonActions = mono.type === 'sticky' || mono.type === 'text' || mono.type === 'shape';
    // TOUS les popovers montés (historiques + moteur format posé) portent la classe z-index : un popover enfant
    // ne peut jamais passer SOUS le chrome titre, quel que soit son déclencheur.
    const anyPopoverOpen =
      saveTemplateOpen ||
      stickyColorOpen ||
      stickySizeOpen ||
      textColorOpen ||
      shapeTextColorOpen ||
      shapeFillOpen ||
      fontOpen ||
      fontSizeOpen ||
      shapeGridOpen ||
      textStyleOpen || bulletsOpen || alignOpen || lineHeightOpen || linkOpen || highlightOpen || strokeOpen || authorOpen || tagOpen || emojiOpen;

    return (
      <div
        ref={nodeRef}
        className={`pill-floating selection-pill${ctxOpen ? ' ctx-open' : ''}${anyPopoverOpen ? ' sticky-color-open' : ''}`}
        role="toolbar"
        aria-label="Actions sur l’élément"
        onPointerDown={contain}
        onDoubleClick={contain}
        onContextMenu={(event) => {
          const target = event.target instanceof Element ? event.target : null;
          if (target?.closest('input, textarea')) return;
          event.preventDefault();
          if (target?.classList.contains('ctx-scrim')) closeAllPopovers();
        }}
      >
        {/* Barre Post-it Miro (sans « Convertir en ») */}
        {mono.type === 'sticky' && stickyPlan && (
          <span className="sticky-bar">
            {STICKY_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderStickyControl(entry)}
                {STICKY_BAR_SEPARATORS_AFTER.includes(entry.id) && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* Barre Texte */}
        {mono.type === 'text' && textPlan && (
          <span className="sticky-bar">
            {TEXT_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderTextControl(entry)}
                {TEXT_BAR_SEPARATORS_AFTER.includes(entry.id) && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* Barre Forme Miro (sans « Convertir en ») */}
        {mono.type === 'shape' && shapePlan && (
          <span className="sticky-bar">
            {SHAPE_BAR_ENTRIES.map((entry) => (
              <Fragment key={entry.id}>
                {renderShapeControl(entry)}
                {SHAPE_BAR_SEPARATORS_AFTER.includes(entry.id) && (
                  <span className="sticky-bar-sep" role="separator" aria-orientation="vertical" />
                )}
              </Fragment>
            ))}
          </span>
        )}

        {/* Squelette E02 (cadre, image, émoji + affichage d'état verrou pour tous les types) */}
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
        {/* Parité Miro 2026-12-14 : AUCUNE chip d'état de verrou courant dans la barre (le relevé Miro n'en montre aucune) —
            l'état reste porté par le badge sur l'élément et le menu ⋮ (« Verrouiller »). SEULE exception de sécurité
            INV-T2 : un verrou PROTÉGÉ posé par un AUTRE doit nommer son refus à l'écran (exigence governance). */}
        {/* Squelette HISTORIQUE conservé pour les surfaces non-renégociées (CADRE) — la parité Miro 2026-12-14 a
            retiré ces chips sur post-it/texte/forme uniquement. */}
        {!hideSkeletonActions && mono.lockLevel === 'simple' && (
          <>
            <span className="muted">🔒 verrou posé par {mono.lockedBy ?? '—'}</span>
            <button type="button" onClick={onUnlock}>Lever le verrou</button>
          </>
        )}
        {!hideSkeletonActions && mono.lockLevel === 'protected' && !foreignProtected && (
          <>
            <span className="muted">🛡 protégé par {mono.lockedBy ?? pseudo}</span>
            <button type="button" onClick={onUnlock}>Retirer la protection</button>
          </>
        )}
        {mono.lockLevel === 'protected' && foreignProtected && (
          <span className="muted">🛡 verrou protégé par {mono.lockedBy ?? '—'} — modification refusée</span>
        )}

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

        {!hideSkeletonActions && (
          <button type="button" onClick={onCreateFrame}>
            Créer un cadre
          </button>
        )}
        {!hideSkeletonActions && (
          <button type="button" className="danger" disabled={foreignProtected} onClick={onDelete}>
            Supprimer
          </button>
        )}

        {/* Bouton ⋮ terminal — plat comme Miro */}
        <button
          ref={ctxTriggerRef}
          type="button"
          className="sticky-ctl ctx-trigger"
          aria-label="Plus d’actions sur la sélection"
          aria-expanded={ctxOpen}
          onClick={() => {
            const next = !ctxOpen;
            closeAllPopovers();
            if (next) setCtxOpen(true);
          }}
        >
          ⋮
        </button>

        {/* Menu ⋮ */}
        {ctxOpen && ctxPlan && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <div
              ref={ctxMenuRef}
              className="pill-floating ctx-menu"
              role="group"
              aria-label="Plus d’actions sur la sélection"
            >
              <div ref={ctxScrollRef} className="ctx-menu-scroll">
                {CONTEXT_MENU_GROUPS.map((group, groupIndex) => (
                  <Fragment key={`g${groupIndex}`}>
                    {groupIndex > 0 && <div className="ctx-sep" role="separator" />}
                    {group.map((entry) => renderCtxItem(entry))}
                  </Fragment>
                ))}
              </div>

              {organizerOpen && (
                <div
                  ref={subPanelRef}
                  className="pill-floating ctx-sub"
                  role="group"
                  aria-label="Organiser la sélection"
                  style={{ top: organizerTop }}
                  data-flip={subVertFlip ? 'left' : undefined}
                >
                  {ORGANIZER_ENTRIES.map((entry) => {
                    const state = organizerStates.get(entry.id);
                    const enabled = state?.enabled ?? false;
                    if (entry.id === 'move-to-layer') {
                      return (
                        <button
                          key={entry.id}
                          ref={layerRowRef}
                          type="button"
                          className={`ctx-item${layerOpen ? ' ctx-open' : ''}`}
                          disabled={!enabled}
                          aria-expanded={enabled ? layerOpen : undefined}
                          onClick={() => {
                            if (!enabled) return;
                            setLayerOpen((open) => !open);
                          }}
                        >
                          <span className="ctx-label">{entry.label}</span>
                          {glyphFor(entry)}
                        </button>
                      );
                    }
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className="ctx-item"
                        disabled={!enabled}
                        onClick={() => {
                          if (!enabled) return;
                          closeAllPopovers();
                          onMenuZOrder(entry.id as ZOrderAction);
                        }}
                      >
                        <span className="ctx-label">{entry.label}</span>
                        {entry.shortcut && <span className="ctx-shortcut">{entry.shortcut}</span>}
                        {glyphFor(entry)}
                      </button>
                    );
                  })}

                  {layerOpen && mono && (
                    <div
                      ref={layerPanelRef}
                      className="pill-floating ctx-sub ctx-sub-layer"
                      role="group"
                      aria-label="Déplacer vers le calque"
                      style={layerPos === 'right' || layerPos === 'left' ? { top: layerTop } : undefined}
                      data-flip={layerPos === 'left' ? 'left' : undefined}
                      data-pos={layerPos}
                    >
                      <button
                        type="button"
                        className="ctx-item"
                        data-layer-target="board"
                        onClick={() => {
                          closeAllPopovers();
                          onMenuMoveToLayer(null);
                        }}
                      >
                        <span className="ctx-label">Tableau (hors cadre)</span>
                        {!mono.payload.frameId && <span className="ctx-check" aria-hidden="true">✓</span>}
                      </button>
                      {layerFrames.length > 0 && <div className="ctx-sep" role="separator" />}
                      {layerFrames.map((frame) => (
                        <button
                          key={frame.id}
                          type="button"
                          className="ctx-item"
                          data-layer-target={frame.id}
                          onClick={() => {
                            closeAllPopovers();
                            onMenuMoveToLayer(frame.id);
                          }}
                        >
                          <span className="ctx-label">{frame.title}</span>
                          {frame.current && <span className="ctx-check" aria-hidden="true">✓</span>}
                        </button>
                      ))}
                      <div className="ctx-sep" role="separator" />
                      <button
                        type="button"
                        className="ctx-item"
                        data-layer-target="new-frame"
                        onClick={() => {
                          closeAllPopovers();
                          onCreateFrame();
                        }}
                      >
                        <span className="ctx-label">Nouveau cadre</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Popover « Enregistrer comme modèle » (M-5) */}
        {mono && saveTemplateOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={saveTemplatePopRef}
              className="pill-floating sticky-color-popover format-input-popover format-template-popover"
              role="group"
              aria-label="Enregistrer comme modèle"
            >
              <input
                type="text"
                data-template-name-input
                value={saveTemplateDraft}
                placeholder="Nom du modèle…"
                maxLength={60}
                aria-label="Nom du modèle"
                autoFocus
                onChange={(event) => {
                  setSaveTemplateDraft(event.currentTarget.value);
                  if (saveTemplateError) setSaveTemplateError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') return;
                  event.stopPropagation();
                  if (event.key === 'Enter') {
                    const res = onMenuSaveTemplate(saveTemplateDraft);
                    if (res.error) setSaveTemplateError(res.error);
                    else closeAllPopovers();
                  }
                }}
              />
              <button
                type="button"
                data-template-save
                className="sticky-ctl format-style-option"
                onClick={() => {
                  const res = onMenuSaveTemplate(saveTemplateDraft);
                  if (res.error) setSaveTemplateError(res.error);
                  else closeAllPopovers();
                }}
              >
                Enregistrer
              </button>
              {saveTemplateError && (
                <span className="format-link-error" role="alert">{saveTemplateError}</span>
              )}
            </span>
          </>
        )}

        {/* Popover S / M / L — Post-it */}
        {mono.type === 'sticky' && stickyPlan && stickySizeOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={stickySizePopRef}
              className="pill-floating sticky-color-popover sticky-size-popover"
              role="group"
              aria-label="Taille du pense-bête"
            >
              {STICKY_SIZE_PRESETS.map((preset) => {
                const isActive = stickyPlan.currentSizePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-sticky-size={preset}
                    className={`sticky-ctl sticky-size-option${isActive ? ' active' : ''}`}
                    title={STICKY_SIZE_TITLES[preset]}
                    aria-label={isActive ? `${preset} — taille actuelle` : preset}
                    onClick={() => {
                      onStickySize(preset);
                      closeAllPopovers();
                    }}
                  >
                    <span>{preset}</span>
                    {isActive && <span className="popover-check" aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Popover 16 couleurs 4×4 — Post-it (avec coche ✓) */}
        {mono.type === 'sticky' && stickyPlan && stickyColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={stickyPopoverRef}
              className="pill-floating sticky-color-popover"
              role="group"
              aria-label="Couleurs de pense-bête"
            >
              {/* Parité Miro 2026-12-14 (miro-color-zoom) : en-tête « Couleurs par défaut », pastilles CERCLES avec
                  ✓ ENCRE SOMBRE sur l'actif, puis section « Couleurs personnalisées » persistée + bouton rond « + ». */}
              <span className="format-palette-header">Couleurs par défaut</span>
              {MIRO_STICKY_PALETTE.map((color) => {
                const isActive = stickyPlan.currentFill.toLowerCase() === color;
                return (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl sticky-color-swatch${isActive ? ' active' : ''}`}
                    style={{ background: color }}
                    title={color}
                    aria-label={`Pense-bête ${color}`}
                    onClick={() => { onColor(color); closeAllPopovers(); }}
                  >
                    {isActive && (
                      <span className="swatch-check" style={{ color: stickyCheckColor(color) }} aria-hidden="true">✓</span>
                    )}
                  </button>
                );
              })}
              <span className="format-palette-divider" role="separator" />
              <span className="format-palette-header format-palette-custom">Couleurs personnalisées</span>
              <div className="format-palette-custom-row">
                <label className="sticky-ctl sticky-color-swatch format-palette-add" title="Ajouter une couleur personnalisée" aria-label="Ajouter une couleur personnalisée">
                  +
                  <input
                    ref={customColorInputRef}
                    type="color"
                    data-custom-color-input
                    tabIndex={-1}
                    defaultValue={/^#[0-9a-f]{6}$/i.test(stickyPlan.currentFill) ? stickyPlan.currentFill : '#fcf4a1'}
                  />
                </label>
                {customStickyColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl sticky-color-swatch${stickyPlan.currentFill.toLowerCase() === color ? ' active' : ''}`}
                    style={{ background: color }}
                    title={color}
                    aria-label={`Pense-bête personnalisée ${color}`}
                    onClick={() => { onColor(color); closeAllPopovers(); }}
                  >
                    {stickyPlan.currentFill.toLowerCase() === color && (
                      <span className="swatch-check" style={{ color: stickyCheckColor(color) }} aria-hidden="true">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </span>
          </>
        )}

        {/* Popover encre 6 couleurs — Texte */}
        {mono.type === 'text' && textPlan && textColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={textPopoverRef}
              className="pill-floating sticky-color-popover text-palette"
              role="group"
              aria-label="Couleur du texte"
            >
              {PALETTE.map((color) => {
                const isActive = textPlan.currentFill === color;
                return (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl sticky-color-swatch${isActive ? ' active' : ''}`}
                    style={{ background: color }}
                    title={color}
                    aria-label={`Couleur du texte ${color}`}
                    onClick={() => {
                      onColor(color);
                      closeAllPopovers();
                    }}
                  >
                    {isActive && (
                      <span className="swatch-check" style={{ color: shapeInk(color) }} aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Popover Couleur du texte A̲ — Forme (23 couleurs Miro, payload.textColor indépendant) */}
        {mono.type === 'shape' && shapePlan && shapeTextColorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={shapeTextPopRef}
              className="pill-floating sticky-color-popover miro-color-palette shape-text-palette"
              role="group"
              aria-label="Couleur du texte de la forme"
            >
              {MIRO_TEXT_COLORS.map((color) => {
                const isActive = shapePlan.currentTextColor.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl miro-color-swatch${isActive ? ' active' : ''}`}
                    style={{ background: color }}
                    title={color}
                    aria-label={`Couleur du texte ${color}`}
                    onClick={() => {
                      onTextColor(color);
                      closeAllPopovers();
                    }}
                  >
                    {isActive && (
                      <span className="swatch-check" style={{ color: shapeInk(color) }} aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Popover Remplissage — Forme (24 couleurs Miro dont 'transparent') */}
        {mono.type === 'shape' && shapePlan && shapeFillOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span
              ref={shapeFillPopRef}
              className="pill-floating sticky-color-popover miro-color-palette shape-fill-palette"
              role="group"
              aria-label="Remplissage, couleur et opacité de la forme"
            >
              {MIRO_FILL_COLORS.map((color) => {
                const isTransparent = color === 'transparent';
                const isActive = shapePlan.currentFill.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl miro-color-swatch${isTransparent ? ' is-transparent-swatch' : ''}${isActive ? ' active' : ''}`}
                    style={{ background: isTransparent ? undefined : color }}
                    title={isTransparent ? 'Transparent' : color}
                    aria-label={
                      isTransparent
                        ? 'Remplissage, couleur et opacité transparent'
                        : `Remplissage, couleur et opacité ${color}`
                    }
                    onClick={() => {
                      onColor(color);
                      closeAllPopovers();
                    }}
                  >
                    {isTransparent && (
                      <svg className="transparent-slash-icon" viewBox="0 0 20 20" aria-hidden="true">
                        <line x1="3" y1="17" x2="17" y2="3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    )}
                    {isActive && !isTransparent && (
                      <span className="swatch-check" style={{ color: shapeInk(color) }} aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* ---------- Renégociation 2026-12-13 — popovers du moteur format posé, partagés Post-it/Forme/Texte ---------- */}

        {/* Parité Miro 2026-12-14 — menu Liste à puces : carte pilule à DEUX icônes (• liste · 1. numérotée),
            relevé miro-bullets-zoom. Re-cliquer le type actif = onListSet('none'). */}
        {mono && bulletsOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={bulletsPopRef} className="pill-floating sticky-color-popover format-list-popover" role="group" aria-label="Liste à puces">
              {([['bullet', 'Ajouter une liste'], ['ordered', 'Numérotée']] as const).map(([kind, label]) => {
                const isActive = kind === 'ordered' ? mono.payload.orderedList === true : (mono.payload.bullets === true && mono.payload.orderedList !== true);
                return (
                  <button
                    key={kind}
                    type="button"
                    data-list-kind={kind}
                    className={`sticky-ctl format-align-icon${isActive ? ' active' : ''}`}
                    aria-label={`${label}${isActive ? ' — actif' : ''}`}
                    title={isActive ? 'Supprimer la liste' : label}
                    onClick={() => { onListSet?.(kind); closeAllPopovers(); }}
                  >
                    <svg viewBox="0 0 20 16" width="20" height="15" aria-hidden="true">
                      {kind === 'bullet' ? (
                        <>
                          <circle cx="4" cy="3.4" r="1.4" fill="currentColor" /><line x1="8" y1="3.4" x2="17" y2="3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                          <circle cx="4" cy="8" r="1.4" fill="currentColor" /><line x1="8" y1="8" x2="15" y2="8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                          <circle cx="4" cy="12.6" r="1.4" fill="currentColor" /><line x1="8" y1="12.6" x2="17" y2="12.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </>
                      ) : (
                        <>
                          <text x="0.5" y="5.4" fontSize="5.2" fill="currentColor">1</text><line x1="8" y1="3.4" x2="17" y2="3.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                          <text x="0.5" y="10.4" fontSize="5.2" fill="currentColor">2</text><line x1="8" y1="8" x2="15" y2="8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                          <text x="0.5" y="15.4" fontSize="5.2" fill="currentColor">3</text><line x1="8" y1="12.6" x2="17" y2="12.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        </>
                      )}
                    </svg>
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Type de texte : Gras / Italique appliqués à TOUT le contenu (payload.bold / payload.italic). */}
        {mono && textStyleOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={textStylePopRef} className="pill-floating sticky-color-popover format-style-popover" role="group" aria-label="Style de la police">
              {/* Parité Miro (miro-style-zoom, 2026-12-14) : carte pilule à quatre GLYPHES [B][I][U][S̶] chacun rendu
                  DANS SON STYLE (famille serif comme le relevé), SANS libellés ni coche — l'état vit sur le bouton barre. */}
              {([['bold', 'Gras'], ['italic', 'Italique'], ['underline', 'Souligné'], ['strikethrough', 'Barré']] as const).map(([field, label]) => (
                <button
                  key={field}
                  type="button"
                  data-format-flag={field}
                  className={`sticky-ctl format-style-glyph-option${mono.payload[field] === true ? ' active' : ''}`}
                  aria-label={`${label}${mono.payload[field] === true ? ' — actif' : ''}`}
                  title={label}
                  onClick={() => { onFormatFlag(field); closeAllPopovers(); }}
                >
                  <span
                    className="sticky-glyph format-style-sample"
                    style={{ fontWeight: field === 'bold' ? 700 : undefined, fontStyle: field === 'italic' ? 'italic' : undefined, textDecoration: field === 'underline' || field === 'strikethrough' ? (field === 'underline' ? 'underline' : 'line-through') : undefined }}
                  >
                    {field === 'bold' ? 'B' : field === 'italic' ? 'I' : field === 'underline' ? 'U' : 'S'}
                  </span>
                </button>
              ))}
            </span>
          </>
        )}

        {/* Alignement du contenu — Gauche / Centre / Droite (payload.align). */}
        {mono && alignOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={alignPopRef} className="pill-floating sticky-color-popover format-align-popover" role="group" aria-label="Alignement">
              {/* Parité Miro (relevé §7, 2026-12-14) : grille 2×3 d'ICÔNES sans texte — rangée 1 gauche/centre/droite
                  du CONTENU ; rangée 2 haut/milieu/bas dans l'ÉLÉMENT (payload.vAlign). */}
              <div className="format-align-row" role="group" aria-label="Alignement horizontal">
                {([['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    data-align={value}
                    className={`sticky-ctl format-align-icon${monoAlign === value ? ' active' : ''}`}
                    aria-label={`${label}${monoAlign === value ? ' — alignement actuel' : ''}`}
                    title={label}
                    onClick={() => { onAlignSet(value); closeAllPopovers(); }}
                  >
                    <svg viewBox="0 0 20 16" width="18" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                      {value === 'left' && (<><line x1="3" y1="3" x2="17" y2="3" /><line x1="3" y1="8" x2="12" y2="8" /><line x1="3" y1="13" x2="15" y2="13" /></>)}
                      {value === 'center' && (<><line x1="3" y1="3" x2="17" y2="3" /><line x1="6" y1="8" x2="14" y2="8" /><line x1="5" y1="13" x2="15" y2="13" /></>)}
                      {value === 'right' && (<><line x1="3" y1="3" x2="17" y2="3" /><line x1="8" y1="8" x2="17" y2="8" /><line x1="5" y1="13" x2="17" y2="13" /></>)}
                    </svg>
                  </button>
                ))}
              </div>
              <div className="format-align-row" role="group" aria-label="Alignement vertical">
                {([['top', 'Haut'], ['middle', 'Milieu vertical'], ['bottom', 'Bas']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    data-v-align={value}
                    className={`sticky-ctl format-align-icon${monoVAlign === value ? ' active' : ''}`}
                    aria-label={`${label}${monoVAlign === value ? ' — position actuelle' : ''}`}
                    title={label}
                    onClick={() => { onVAlignSet?.(value); closeAllPopovers(); }}
                  >
                    <svg viewBox="0 0 16 20" width="14" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                      {value === 'top' && (<><line x1="3" y1="3" x2="13" y2="3" /><line x1="5.5" y1="8" x2="10.5" y2="8" /></>)}
                      {value === 'middle' && (<><line x1="5.5" y1="7" x2="10.5" y2="7" /><line x1="3" y1="10" x2="13" y2="10" /><line x1="5.5" y1="13" x2="10.5" y2="13" /></>)}
                      {value === 'bottom' && (<><line x1="5.5" y1="12" x2="10.5" y2="12" /><line x1="3" y1="17" x2="13" y2="17" /></>)}
                    </svg>
                  </button>
                ))}
              </div>
            </span>
          </>
        )}

        {/* Hauteur de ligne / Interligne — presets Miro ; Normale retire le champ (payload.lineHeight). */}
        {mono && lineHeightOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={lineHeightPopRef} className="pill-floating sticky-color-popover format-lineheight-popover" role="group" aria-label="Hauteur de ligne">
              {LINE_HEIGHT_OPTIONS.map((option) => {
                const isActive = (typeof mono.payload.lineHeight === 'number' ? mono.payload.lineHeight : null) === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    data-line-height={option.value ?? 'normal'}
                    className={`sticky-ctl format-style-option${isActive ? ' active' : ''}`}
                    aria-label={isActive ? `${option.label} — rythme actuel` : option.label}
                    title={`${option.label}${option.value === null ? '' : ` (×${String(option.value)})`}`}
                    onClick={() => { onLineHeightSet(option.value); closeAllPopovers(); }}
                  >
                    <span>{option.label}</span>
                    {isActive && <span className="popover-check" aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Lien porté — saisie http(s) ; Appliquer normalise et pose linkUrl (erreur inline si protocole interdit), Retirer = unlink. */}
        {mono && linkOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={linkPopRef} className="pill-floating sticky-color-popover format-input-popover format-link-popover" role="group" aria-label="Lien">
              <div className="format-link-row">
                <input
                  type="text"
                  data-link-input
                  className="format-link-field"
                  value={linkDraft}
                  placeholder="Coller un lien"
                  aria-label="URL du lien"
                  aria-invalid={linkError !== null}
                  onChange={(event) => {
                    setLinkDraft(event.currentTarget.value);
                    if (linkError !== null) setLinkError(null);
                  }}
                  onKeyDown={(event) => {
                    // Échap LAISSE REMONTER jusqu'à la pilule : le popover se ferme et le focus revient au déclencheur.
                    if (event.key === 'Escape') return;
                    event.stopPropagation(); // pas de raccourci board avalé par le champ
                    if (event.key === 'Enter') submitLinkDraft();
                  }}
                />
                <button type="button" data-link-apply className="sticky-ctl format-style-option" aria-label="Appliquer le lien" onClick={submitLinkDraft}>
                  Appliquer
                </button>
                {typeof mono.payload.linkUrl === 'string' && mono.payload.linkUrl.length > 0 && (
                  <button
                    type="button"
                    data-link-remove
                    className="sticky-ctl format-style-option danger"
                    aria-label="Retirer le lien"
                    onClick={() => {
                      setLinkError(null);
                      onLinkSet(null);
                      closeAllPopovers();
                    }}
                  >
                    Retirer
                  </button>
                )}
              </div>
              {linkError && (
                <span className="format-link-error" role="alert" data-link-error>
                  {linkError}
                </span>
              )}
            </span>
          </>
        )}

        {/* Surligneur — Forme : payload.textHighlight (« transparent » = aucun fond). */}
        {mono && highlightOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={highlightPopRef} className="pill-floating sticky-color-popover miro-color-palette format-highlight-popover" role="group" aria-label="Surlignage">
              {MIRO_FILL_COLORS.map((color) => {
                const isTransparent = color === 'transparent';
                const current = typeof mono.payload.textHighlight === 'string' && mono.payload.textHighlight !== 'transparent' ? mono.payload.textHighlight : null;
                const isActive = (isTransparent ? null : color.toLowerCase()) === (current?.toLowerCase() ?? null) || (isTransparent && current === null);
                return (
                  <button
                    key={color}
                    type="button"
                    data-color={color}
                    className={`sticky-ctl miro-color-swatch${isTransparent ? ' is-transparent-swatch' : ''}${isActive ? ' active' : ''}`}
                    style={{ background: isTransparent ? undefined : color }}
                    title={isTransparent ? 'Aucun surlignage' : color}
                    aria-label={isTransparent ? 'Surlignage aucun' : `Surlignage ${color}`}
                    onClick={() => { onHighlightSet(color); closeAllPopovers(); }}
                  >
                    {isTransparent && (
                      <svg className="transparent-slash-icon" viewBox="0 0 20 20" aria-hidden="true">
                        <line x1="3" y1="17" x2="17" y2="3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </span>
          </>
        )}

        {/* Bordure ◌ — Forme : payload.strokeColor (null = aucune). Le surligneur « transparent » n'est PAS un hex → exclu. */}
        {mono && strokeOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={strokePopRef} className="pill-floating sticky-color-popover miro-color-palette format-stroke-popover" role="group" aria-label="Bordure">
              <button
                type="button"
                data-stroke-none
                className={`sticky-ctl format-style-option${typeof mono.payload.strokeColor !== 'string' ? ' active' : ''}`}
                aria-label={typeof mono.payload.strokeColor === 'string' ? 'Aucune bordure' : 'Aucune bordure — actuelle'}
                onClick={() => { onStrokeSet(null); closeAllPopovers(); }}
              >
                Aucune bordure
              </button>
              {MIRO_FILL_COLORS.filter((color) => color !== 'transparent').map((color) => (
                <button
                  key={color}
                  type="button"
                  data-color={color}
                  className={`sticky-ctl miro-color-swatch${mono.payload.strokeColor === color ? ' active' : ''}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`Bordure ${color}`}
                  onClick={() => { onStrokeSet(color); closeAllPopovers(); }}
                />
              ))}
            </span>
          </>
        )}

        {/* Attribution post-it — pseudo saisi, validé CONTRE users côté serveur (refus nommé sinon). */}
        {mono && authorOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={authorPopRef} className="pill-floating sticky-color-popover format-input-popover" role="group" aria-label="Auteur">
              <input
                type="text"
                data-author-input
                value={authorDraft}
                placeholder="Pseudo d’un membre…"
                maxLength={80}
                aria-label="Pseudo de l’auteur"
                onChange={(event) => setAuthorDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                  // Échap LAISSE REMONTER jusqu'à la pilule (fermeture nommée + restitution du focus).
                  if (event.key === 'Escape') return;
                  event.stopPropagation();
                  if (event.key === 'Enter') { onAuthorSet(authorDraft.trim().length > 0 ? authorDraft.trim() : null); closeAllPopovers(); }
                }}
              />
              <button type="button" data-author-apply className="sticky-ctl format-style-option" aria-label="Attribuer l’auteur" onClick={() => { onAuthorSet(authorDraft.trim().length > 0 ? authorDraft.trim() : null); closeAllPopovers(); }}>
                Attribuer
              </button>
              {typeof mono.payload.author === 'string' && (
                <button type="button" data-author-remove className="sticky-ctl format-style-option danger" aria-label="Retirer l’auteur" onClick={() => { onAuthorSet(null); closeAllPopovers(); }}>
                  Retirer
                </button>
              )}
            </span>
          </>
        )}

        {/* Étiquettes post-it — chips retirables + ajout (≤ 12, libellés ≤ 40 trimés côté serveur). */}
        {mono && tagOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={tagPopRef} className="pill-floating sticky-color-popover format-input-popover format-tag-popover" role="group" aria-label="Étiquette">
              {/* Parité Miro (relevé §13) : [pastille couleur][champ souligné « Saisir le nom de l'étiquette… »] — Enter ajoute. */}
              <span className="format-tag-dot" aria-hidden="true" />
              {(mono.payload.tags ?? []).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  data-tag-remove={tag}
                  className="sticky-ctl format-style-option"
                  aria-label={`Retirer l’étiquette ${tag}`}
                  onClick={() => onTagsSet((mono.payload.tags ?? []).filter((current) => current !== tag))}
                >
                  {tag} <span aria-hidden="true">✕</span>
                </button>
              ))}
              <input
                type="text"
                data-tag-input
                value={tagDraft}
                placeholder="Saisir le nom de l’étiquette…"
                maxLength={40}
                aria-label="Libellé de l’étiquette à ajouter"
                onChange={(event) => setTagDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                  // Échap LAISSE REMONTER jusqu'à la pilule (fermeture nommée + restitution du focus).
                  if (event.key === 'Escape') return;
                  event.stopPropagation();
                  // Dédoublonnage client : un libellé déjà présent est ignoré (le serveur refuse aussi les doublons, refus nommé).
                  const draft = tagDraft.trim();
                  if (event.key === 'Enter' && draft.length > 0 && (mono.payload.tags ?? []).length < 12 && !(mono.payload.tags ?? []).includes(draft)) { onTagsSet([...(mono.payload.tags ?? []), draft]); setTagDraft(''); }
                }}
              />
            </span>
          </>
        )}

        {/* Émoji — insertion directe en fin du contenu du post-it (chaîne plate, JAMAIS de HTML). */}
        {mono && emojiOpen && (
          <>
            <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
            <span ref={emojiPopRef} className="pill-floating sticky-color-popover format-emoji-popover" role="group" aria-label="Insérer un émoji">
              {/* Parité Miro (miro-smiley) : champ « Recherche » puis sections à grille 8 colonnes. */}
              <input
                type="search"
                className="format-emoji-search"
                placeholder="Recherche"
                aria-label="Rechercher un émoji"
                value={emojiQuery}
                onChange={(event) => setEmojiQuery(event.currentTarget.value)}
                onKeyDown={(event) => {
                  // Échap LAISSE REMONTER jusqu'à la pilule : le popover se ferme et le focus revient au déclencheur.
                  if (event.key === 'Escape') return;
                  event.stopPropagation();
                }}
              />
              {(() => {
                const rawQuery = emojiQuery.trim();
                if (rawQuery.length === 0) {
                  return EMOJI_PANEL_SECTIONS.map((section) => (
                    <div key={section.label} className="format-emoji-section">
                      <span className="format-emoji-label">{section.label}</span>
                      <div className="format-emoji-grid">
                        {section.items.map(({ char }) => (
                          <button key={`${section.label}-${char}`} type="button" data-insert-emoji={char} className="sticky-ctl format-emoji-option" aria-label={`Insérer ${char}`} title={char} onClick={() => { onInsertEmoji(char); closeAllPopovers(); }}>{char}</button>
                        ))}
                      </div>
                    </div>
                  ));
                }
                const tokens = normalizeSearch(rawQuery).split(/\s+/).filter(Boolean);
                const seen = new Set<string>();
                const matches: string[] = [];
                for (const section of EMOJI_PANEL_SECTIONS) {
                  const sectionNorm = normalizeSearch(section.label);
                  for (const item of section.items) {
                    if (seen.has(item.char)) continue;
                    const haystack = `${sectionNorm} ${normalizeSearch(item.keywords)} ${item.char}`;
                    if (rawQuery === item.char || tokens.every((token) => haystack.includes(token))) {
                      seen.add(item.char);
                      matches.push(item.char);
                    }
                  }
                }
                if (matches.length === 0) {
                  return <p className="format-emoji-empty" data-emoji-empty>Aucun résultat</p>;
                }
                return (
                  <div className="format-emoji-section">
                    <span className="format-emoji-label">Résultats</span>
                    <div className="format-emoji-grid">
                      {matches.map((char) => (
                        <button key={char} type="button" data-insert-emoji={char} className="sticky-ctl format-emoji-option" aria-label={`Insérer ${char}`} title={char} onClick={() => { onInsertEmoji(char); closeAllPopovers(); }}>{char}</button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </span>
          </>
        )}

        {/* Sous-menu presets Taille (8..64) partagé */}
        {fontSizeOpen && (stickyPlan || textPlan || shapePlan) && (() => {
          const currentSize =
            stickyPlan?.currentFontSize ?? textPlan?.currentFontSize ?? shapePlan?.currentFontSize;
          if (currentSize === undefined) return null;
          return (
            <>
              <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
              <span
                ref={fontSizePopRef}
                className="pill-floating sticky-color-popover fontsize-preset-popover"
                role="group"
                aria-label="Choisir la taille de police"
              >
                {FONT_SIZE_PRESETS.map((preset) => {
                  const isActive = Math.round(currentSize) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-font-size={preset}
                      className={`sticky-ctl fontsize-preset-option${isActive ? ' active' : ''}`}
                      aria-label={isActive ? `${preset} — taille actuelle` : `${preset}`}
                      onClick={() => {
                        onFontSizeSet(preset);
                        closeAllPopovers();
                      }}
                    >
                      <span>{preset}</span>
                      {isActive && <span className="popover-check" aria-hidden="true">✓</span>}
                    </button>
                  );
                })}
              </span>
            </>
          );
        })()}

        {/* Sous-menu Police partagé (45 polices embarquées) */}
        {fontOpen && (stickyPlan || textPlan || shapePlan) && (() => {
          const currentFamilyId =
            stickyPlan?.currentFontFamily ?? textPlan?.currentFontFamily ?? shapePlan?.currentFontFamily;
          if (!currentFamilyId) return null;
          return (
            <>
              <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
              <span
                ref={fontPopRef}
                className="pill-floating sticky-color-popover sticky-font-popover"
                role="group"
                aria-label="Choisir la police"
              >
                {/* Contenu exact du menu Miro (relevé live + décision demandeur 2026-12-14) :
                    deux entrées « Aa » — sans-serif par défaut puis écriture manuscrite. L'ITÉRATION se fait
                    sur FONT_BAR_MENU_IDS (PAS sur le catalogue alphabétique qui placerait Caveat avant Noto)
                    — relevé miro-aa-menu.png : l'échantillon SANS-SERIF est en haut, la manuscrite en bas. */}
                {FONT_BAR_MENU_IDS.flatMap((id) => {
                  const family = FONT_FAMILIES.find((entry) => entry.id === id);
                  return family ? [family] : [];
                }).map((family) => (
                  <button
                    key={family.id}
                    type="button"
                    data-font-id={family.id}
                    style={{ fontFamily: `'${family.id}'` }}
                    className={`sticky-ctl font-option${currentFamilyId === family.id ? ' active' : ''}`}
                    title={family.name}
                    aria-label={currentFamilyId === family.id ? `${family.name} — police actuelle` : family.name}
                    onClick={() => {
                      onFontChange(family.id);
                      closeAllPopovers();
                    }}
                  >
                    {/* Relevé live Miro 2026-12-14 (post-it) : les entrées du menu de police rendent un
                        échantillon « Aa » DANS la famille proposée — pas le nom de la police. Nom conservé
                        en title/aria-label pour l'accessibilité et la recherche visuelle. */}
                    <span className="font-option-sample" aria-hidden="true">Aa</span>
                  </button>
                ))}
              </span>
            </>
          );
        })()}

        {/* Grille « Autres formes » partagée — 27 cases Miro (SWITCH_TYPE_OPTIONS) */}
        {shapeGridOpen && mono && (() => {
          const visibleOptions = shapeGridExpanded
            ? SWITCH_TYPE_OPTIONS
            : SWITCH_TYPE_OPTIONS.slice(0, SWITCH_TYPE_COLLAPSED_COUNT);
          const activeId = activeSwitchTypeId(mono);
          return (
            <>
              <div className="ctx-scrim" aria-hidden="true" onClick={closeAllPopovers} />
              <span
                ref={shapeGridPopRef}
                className="pill-floating sticky-color-popover shape-grid-popover"
                role="group"
                aria-label="Autres formes"
              >
                {visibleOptions.map((option) => {
                  const isActive = !option.disabled && activeId === option.id;
                  const shapeKind = option.target.kind === 'shape' ? option.target.shape : undefined;
                  if (option.disabled) {
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled
                        data-switch-id={option.id}
                        className="sticky-ctl shape-grid-option sticky-soon-row"
                        title={`Bientôt — ${option.label}`}
                        aria-label={`${option.label} — bientôt`}
                      >
                        {renderSwitchTypeIcon(option)}
                      </button>
                    );
                  }
                  const activeSuffix = option.target.kind === 'shape' ? 'forme actuelle' : 'type actuel';
                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-switch-id={option.id}
                      data-kind={shapeKind}
                      className={`sticky-ctl shape-grid-option${isActive ? ' active' : ''}`}
                      title={option.label}
                      aria-label={isActive ? `${option.label} — ${activeSuffix}` : option.label}
                      onClick={() => {
                        onSwitchType(option.target);
                        closeAllPopovers();
                      }}
                    >
                      {renderSwitchTypeIcon(option)}
                    </button>
                  );
                })}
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

  // ---------- Mode groupe ----------
  const ids = new Set(selectedElements.map((el) => el.id));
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
      {selectedElements.some((el) => el.type === 'text' || el.type === 'shape') && (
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
      {anyLocked && (
        <button type="button" onClick={onUnlock}>
          Lever le verrou
        </button>
      )}

      <button type="button" onClick={onCreateFrame}>
        Créer un cadre
      </button>

      <button type="button" className="danger" onClick={onDelete}>
        Supprimer
      </button>
    </div>
  );
}
