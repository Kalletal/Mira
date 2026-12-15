import crypto from 'node:crypto';
// fs/path partis avec l'extraction de la allowlist OpenMoji vers ./openmoji-files.
import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { ElementRow, ElementType, LockLevel } from './db';
import type { ImageStore } from './images';
import type { SessionUser } from './app';
import type { RealtimeHub } from './realtime';
// story-vignette-emoji-recherche : format sûr + allowlist du jeu OpenMoji embarqué — module partagé
// CONSOMMÉ tel quel (extraction, pas duplication) ; la vignette emoji garde la même double garde.
import { EMOJI_FILE_RE, knownEmojiFiles } from './openmoji-files';
// Story « Le lettrage » (REQ-12/REQ-13) : allowlist du catalogue de polices embarqué (app/fonts/index.json)
// — même module partagé que les émojis, jamais un chemin libre ni une famille hors jeu acceptés.
import { MAX_FONT_FAMILY_LENGTH, isKnownFontFamily } from './font-catalog';
// Renégociation 2026-12-13 (« plus de bientôt — tout implémenté ») : résolution du pseudo auteur CONTRE le
// registre réel (même fonction que les verrous et le moteur commentaire E03/S3 — jamais un pseudo inventé en base).
import { DELETED_ACCOUNT_LABEL, findByPseudo } from './db';

/**
 * E02 — routes des éléments de board (texte enrichi, formes, images) et verrous.
 * REQ-05..REQ-07 (story tracé au drag) : kinds de forme (matrice SHAPES élargie aux captures Miro
 * 2026-12-13 — cf. commentaire du registre) ; charge additive `content` sur les
 * formes (texte interne centré) — le POST accepte déjà w/h clampés → le tracé persiste sans route neuve.
 *
 * INV-2 est gardée ICI, côté serveur : l'UI ne fait que refléter le refus.
 * Lecture retenue du bloc gelé (« refuse… et affiche qui a posé le verrou »,
 * cas membre B ≠ poseur A) : un élément protégé reste modifiable/supprimable
 * par SON poseur — sinon aucun manager ne pourrait délier ses propres blocs
 * figés (UJ-A/UJ-C) ; tous les autres membres sont refusés avec 403.
 */

export interface ElementsContext {
  db: DatabaseSync;
  requireAuth(req: Request, res: Response): SessionUser | null;
  /** Stockage local des images posées (retravail F9a) : URL externe → chemin servi par l'outil. */
  imageStore?: ImageStore | null;
  /** E03/S1 (AD-3 / REQ-09a) : hub temps réel — diffusion `resource.changed` après mutation
   *  réussie, expéditeur exclu. Absent dans les tests unitaires purs : mutations inchangées. */
  realtime?: Pick<RealtimeHub, 'broadcastResource'>;
}

// Story Pense-bête (REQ-09..REQ-11) : « sticky » rejoint la matrice des types — charge additive
// couleur + texte interne, mêmes colonnes w/h clampées que tout élément de board.
// Story Émojis OpenMoji (REQ-13..REQ-15) : « emoji » rejoint la matrice — payload minimal { emoji }
// validé contre l'ALLOWLIST des visuels embarqués sous app/openmoji/emoji (jamais un chemin libre).
// epic-cadre (story 1, REQ-04/REQ-05) : « frame » rejoint la matrice — regroupement visuel posable
// par clic ou tracé, titre inline payload.title ; un type d'élément parmi les autres, PAS un calque.
// epic-import-tableau-miro (S1, REQ-01..REQ-03) : « table » rejoint la matrice — grille cellulaire
// payload.rows (matrice 2D de chaînes), gabarit 5×5 au POST nu ; jamais convertible (Never du plan).
const ELEMENT_TYPES: readonly ElementType[] = ['text', 'shape', 'image', 'sticky', 'emoji', 'frame', 'table'];
/** Retours demandeur 2026-12-13 (conversion « Type d'élément », REQ-05' assoupli) — MATRICE DE CONVERSION
 *  bornée : seuls post-it ⇄ texte ⇄ forme convertissent entre eux ; image/émoji/cadre ne le sont JAMAIS.
 *  La conversion est un UPDATE du type sur la ligne polymorphe existante (Design Notes : aucun delete+create —
 *  id/versions/gestes d'undo existants continuent de s'appliquer) ; le CONTENU `content` est porté à l'identique
 *  (les trois types sont contentOwner du validateur), la couleur et la typographie retombent sur les défauts de
 *  la cible (« couleur = défaut sticky » — matrice I/O gelée). Verrous E02 : le garde refusesProtected vit en
 *  tête de PATCH — la conversion l'hérite sans exception (INV-T2), refus nommé sinon. */
const CONVERTIBLE_TYPES: readonly ElementType[] = ['sticky', 'text', 'shape'];
const LOCK_LEVELS: readonly LockLevel[] = ['none', 'simple', 'protected'];
/** REQ-05 (popover Formes façon Miro) — kinds posables ; ids stables anglais alignés sur l'existant.
 *  Le tracé au drag persiste ses w/h via clampDim comme les poignées (bornes gelées).
 *
 *  Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — MATRICE ÉLARGIE
 *  au SET COMPLET des captures demandeur (miro-menu-formes-{initiale,etendue}-2026-12-13.png) :
 *  l'ordre du tableau est L'ORDRE DES CAPTURES (grille 3 colonnes : initiale = les 4 premières lignes,
 *  dépliée = les 9 lignes). Les 7 kinds historiques E02 gardent leurs ids stables — les éléments posés
 *  avant cette story restent valides sans migration. Le miroir client vit dans web/src/api.ts (ShapeKind)
 *  et le registre d'affichage (libellés + ordre) dans web/src/selection.ts (SHAPE_OPTIONS).
 */
const SHAPES = [
  'card', 'text-block', 'document', 'note',
  'rectangle', 'rounded-square', 'ellipse', 'triangle', 'diamond',
  'callout', 'parallelogram', 'star',
  'arrow-right', 'arrow-left', 'double-arrow',
  'pentagon', 'hexagon', 'octagon',
  'table', 'trapezoid', 'burst',
  'cross', 'cylinder', 'brace-left', 'brace-right',
  'step', 'pentagon-arrow',
] as const;
type ShapeKind = (typeof SHAPES)[number];

/** Tailles par défaut des formes posées d'un clic — rectangle/ellipse/diamond GELÉS (story E02,
 *  test serveur) ; rounded-square/star/triangle/callout inchangés ; les kinds des captures Miro
 *  suivent la même logique de gabarit que Miro (formats lisibles, clampDim garde 16–4096). */
const SHAPE_DEFAULTS: Record<ShapeKind, { w: number; h: number }> = {
  card: { w: 170, h: 130 },
  rectangle: { w: 180, h: 120 },
  'text-block': { w: 130, h: 150 },
  document: { w: 150, h: 180 },
  note: { w: 170, h: 130 },
  'rounded-square': { w: 150, h: 150 },
  ellipse: { w: 150, h: 150 },
  triangle: { w: 170, h: 150 },
  diamond: { w: 170, h: 170 },
  callout: { w: 200, h: 140 },
  parallelogram: { w: 190, h: 130 },
  star: { w: 160, h: 160 },
  'arrow-right': { w: 200, h: 120 },
  'arrow-left': { w: 200, h: 120 },
  'double-arrow': { w: 220, h: 90 },
  pentagon: { w: 170, h: 160 },
  hexagon: { w: 180, h: 150 },
  octagon: { w: 170, h: 170 },
  table: { w: 200, h: 140 },
  trapezoid: { w: 180, h: 130 },
  burst: { w: 170, h: 160 },
  cross: { w: 160, h: 150 },
  cylinder: { w: 150, h: 170 },
  'brace-left': { w: 80, h: 200 },
  'brace-right': { w: 80, h: 200 },
  step: { w: 200, h: 130 },
  'pentagon-arrow': { w: 210, h: 130 },
};

/** Pense-bête posé d'un clic (REQ-10) — gabarit carré ~200×200 monde appliqué au POST sans w/h,
 *  même logique que les formes ; clampDim garde 16–4096 comme le resize. Le client envoie toujours
 *  la couleur choisie dans sa palette figée ; un posage brut sans payload retombe sur ce blanc neutre. */
const STICKY_DEFAULTS = { w: 200, h: 200 };
const STICKY_PLACE_COLOR = '#ffffff';

/** Émoji posé d'un clic (REQ-15) — gabarit ~120×120 monde appliqué au POST sans w/h,
 *  même logique que les formes ; clampDim garde 16–4096 comme le resize. Le payload { emoji }
 *  nomme le FICHIER du visuel (ex. « 2600.svg ») validé contre l'index embarqué — jamais un chemin libre. */
const EMOJI_DEFAULTS = { w: 120, h: 120 };

/** Cadre posé d'un clic (epic-cadre REQ-04) — gabarit standard 960×540 monde (point cliqué = coin
 *  haut-gauche) appliqué au POST sans w/h, même logique que les formes ; clampDim garde 16–4096.
 *  Aligné sur l'esprit des formats (« menu des formats » = story 2). Constante nommée par décision
 *  Design Notes — pas de valeur magic dans le POST. */
const FRAME_DEFAULTS = { w: 960, h: 540 };
/** Tableau posé d'un clic (epic-import-tableau-miro REQ-01) — gabarit ~600×250 monde pour une grille
 *  5×5 (~120×~45 par cellule, Design Notes), appliqué au POST sans w/h, même logique que les formes ;
 *  clampDim garde 16–4096 comme le resize. Constante nommée par décision Design Notes — pas de
 *  valeur magic dans le POST (precedent FRAME_DEFAULTS). */
const TABLE_DEFAULTS = { w: 600, h: 250 };
/** Bornes SERVERUES de la matrice d'un tableau (Design Notes) : ≤ 500 lignes × 30 colonnes — alignées
 *  sur le plafond REQ-06 de l'import CSV S2 pour que le validateur n'ait jamais à refuser un import
 *  futur légal ; chaque cellule bornée courte, refus NAMMÉ au-delà. Jamais d'écriture partielle :
 *  une matrice invalide est refusée AVANT toute mutation (merged jamais retourné en erreur). */
const MAX_TABLE_ROWS = 500;
const MAX_TABLE_COLS = 30;
const MAX_TABLE_CELL_LENGTH = 400;
/** Gabarit par défaut stocké au POST nu : grille vide 5×5 (cellule vide = chaîne "") — REQ-01.
 *  Construit par fonction pour qu'aucune matrice ne soit partagée entre éléments. */
const TABLE_TEMPLATE_ROWS = 5;
const TABLE_TEMPLATE_COLS = 5;
function tableTemplateRows(): string[][] {
  return Array.from({ length: TABLE_TEMPLATE_ROWS }, () => new Array<string>(TABLE_TEMPLATE_COLS).fill(''));
}
/** Titre d'un cadre (REQ-08) — borne gelée par le plan : trimé côté serveur et client (maxLength=80). */
const MAX_FRAME_TITLE_LENGTH = 80;
// EMOJI_FILE_RE + knownEmojiFiles() vivent désormais dans ./openmoji-files (module partagé extrait
// par story-vignette-emoji-recherche) — messages de refus inchangés, même double garde qu'avant.

const DEFAULT_COLOR = '#1f2328'; // encre
const MAX_TEXT_LENGTH = 4000;
const MIN_FONT_SIZE = 4;
const MAX_FONT_SIZE = 96;
const DEFAULT_FONT_SIZE = 16;
const MIN_DIMENSION = 16;
const MAX_DIMENSION = 4096;
const MAX_URL_LENGTH = 2000;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const HTTP_URL_RE = /^https?:\/\//i;

// ---------- Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — moteur format posé des barres ----------
// Champs payload PLATS appliqués à TOUT le contenu de l'élément (jamais de HTML stocké ; rendu stylisé CSS/spans).
const ALIGN_VALUES = ['left', 'center', 'right'] as const;
// Parité Miro 2026-12-14 (« Style de la police » 4 glyphes + alignement 2×3) — nouveaux champs de format.
const V_ALIGN_VALUES = ['top', 'middle', 'bottom'] as const;
const MIN_LINE_HEIGHT = 0.75;
const MAX_LINE_HEIGHT = 4;
const MIN_STROKE_WIDTH = 1;
const MAX_STROKE_WIDTH = 24;
const AUTHOR_PSEUDO_MAX = 80;
const TAG_TEXT_MAX = 40;
const MAX_TAGS_PER_ELEMENT = 12;
const MIN_Z_INDEX = -1_000_000;
const MAX_Z_INDEX = 1_000_000;

type Row<T> = Record<string, unknown> & T;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clampDim(value: unknown): number | null {
  if (!isFiniteNumber(value)) return null;
  return Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, value));
}

/** payload brut reçu → payload validé, ou message d'erreur. */
function validatePayload(
  type: ElementType,
  existing: Record<string, unknown>,
  incoming: unknown,
): { payload?: Record<string, unknown>; error?: string } {
  if (incoming !== undefined && (typeof incoming !== 'object' || incoming === null || Array.isArray(incoming))) {
    return { error: 'Le champ payload doit être un objet.' };
  }
  // Payload absent traité comme vide : les valeurs par défaut du type s'appliquent quand même
  // (création sans payload → texte avec content ''/couleur/taille, forme validée).
  const patch = (incoming ?? {}) as Record<string, unknown>;
  const merged = { ...existing };

  if ('content' in patch) {
    // Charge ADDITIVE des formes (story « tracé au drag »), étendue aux pense-bêtes (REQ-09) : le
    // texte interne porté pour l'édition centrale. Les textes gardent leur validation historique.
    const contentOwner = type === 'text' || type === 'shape' || type === 'sticky';
    if (!contentOwner) return { error: '« content » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.content !== 'string' || patch.content.length > MAX_TEXT_LENGTH) {
      return { error: `Le texte doit contenir au plus ${MAX_TEXT_LENGTH} caractères.` };
    }
    merged.content = patch.content;
  }
  if ('color' in patch) {
    const allowTransparent = type === 'shape' && patch.color === 'transparent';
    if (!allowTransparent && (typeof patch.color !== 'string' || !HEX_COLOR_RE.test(patch.color))) {
      return { error: 'Couleur invalide : format #rrggbb attendu.' };
    }
    merged.color = patch.color;
  }
  if ('textColor' in patch) {
    if (type !== 'shape') return { error: '« textColor » ne concerne que les formes.' };
    // null = retrait de la couleur explicite — la forme retombe sur l'encre AUTOMATIQUE par luminance du fill
    // (même discipline « null = retrait du champ » que lineHeight/linkUrl/strokeColor/author ; indispensable pour
    // qu'un Ctrl+Z d'un geste A̲ initial restaure l'ABSENCE du champ plutôt qu'une encre dérivée figée).
    if (patch.textColor === null) {
      delete merged.textColor;
    } else if (typeof patch.textColor !== 'string' || !HEX_COLOR_RE.test(patch.textColor)) {
      return { error: 'Couleur de texte invalide : format #rrggbb attendu, ou null pour revenir à l’encre automatique.' };
    } else {
      merged.textColor = patch.textColor;
    }
  }
  if ('fontSize' in patch) {
    // Story « Le lettrage » (REQ-11/INV-2/E02) : la taille rejoint les TROIS types porte-uses du lettrage
    // (texte, forme, pense-bête) — mêmes bornes [4,96] clampées partout (aligné preset Miro 4..64) ; image/émoji/cadre gardent un refus
    // NAMMÉ distinct du hors-bornes (« Taille de texte invalide. » reste le hors-numérique des trois types).
    const sizeOwner = type === 'text' || type === 'shape' || type === 'sticky';
    if (!sizeOwner) return { error: '« fontSize » ne concerne que les textes, les formes et les pense-bêtes.' };
    // Parité Miro (« Automatique » en tête du menu Taille) — null retire le champ : retour au rendu AUTO.
    if (patch.fontSize === null || patch.fontSize === undefined) delete merged.fontSize;
    else if (!isFiniteNumber(patch.fontSize)) return { error: 'Taille de texte invalide.' };
    else merged.fontSize = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, patch.fontSize));
  }
  if ('fontFamily' in patch) {
    // Story « Le lettrage » (REQ-12/REQ-13) : famille du lettrage des trois types porte-uses — id DU CATALOGUE
    // embarqué uniquement (allowlist server/font-catalog.ts). Hors catalogue → 400 nommé, payload INCHANGÉ au
    // refus (merged n'est jamais retourné en erreur — aucune écriture partielle). JAMAIS de défaut stocké : un
    // élément sans fontFamily retombe sur le défaut du rendu CSS (Design Notes — pas de police inventée en base).
    const familyOwner = type === 'text' || type === 'shape' || type === 'sticky';
    if (!familyOwner) return { error: '« fontFamily » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.fontFamily !== 'string' || patch.fontFamily.length === 0 || patch.fontFamily.length > MAX_FONT_FAMILY_LENGTH) {
      return { error: `Champ « fontFamily » invalide : identifiant de famille attendu (${MAX_FONT_FAMILY_LENGTH} caractères au plus).` };
    }
    if (!isKnownFontFamily(patch.fontFamily)) {
      return { error: `Police inconnue : « ${patch.fontFamily} » ne fait pas partie du catalogue de polices embarqué.` };
    }
    merged.fontFamily = patch.fontFamily;
  }
  if ('shape' in patch) {
    if (type !== 'shape') return { error: '« shape » ne concerne que les formes.' };
    if (typeof patch.shape !== 'string' || !(SHAPES as readonly string[]).includes(patch.shape)) {
      return { error: `Forme invalide : attendu ${SHAPES.join(', ')}.` };
    }
    merged.shape = patch.shape;
  }
  if ('title' in patch) {
    // epic-cadre REQ-08 : champ réservé au type 'frame', trimé et borné à 80 caractères —
    // la validation stricte Entrée/Échap reste côté client (le serveur garde la borne dure).
    if (type !== 'frame') return { error: '« title » ne concerne que les cadres.' };
    if (typeof patch.title !== 'string' || patch.title.trim().length > MAX_FRAME_TITLE_LENGTH) {
      return { error: `Le titre du cadre doit contenir au plus ${MAX_FRAME_TITLE_LENGTH} caractères.` };
    }
    merged.title = patch.title.trim();
  }
  if ('frameId' in patch) {
    // epic-cadre story 3 (REQ-06/REQ-09..REQ-11) — membre-ship : pointeur vers le cadre parent porté par
    // l'ÉLÉMENT. La garde de FORME « type frame → refus » est LEVÉE par la story 5 (REQ-15) : un cadre
    // comme porteur porte désormais son propre rattachement — imbrication à toute profondeur.
    // Ce garde ne porte plus que la forme (inchangée : chaîne non vide | null) ; l'existence, le type,
    // le même board et l'ACYCLICITÉ sont vérifiés côté route dans refusesFrameTarget (accès db).
    if (patch.frameId !== null && (typeof patch.frameId !== 'string' || patch.frameId.length === 0)) {
      return { error: 'Frame cible invalide : identifiant du cadre attendu, ou null pour détacher.' };
    }
    merged.frameId = patch.frameId; // existence + même board vérifiés après validation (refusesFrameTarget).
  }
  if ('zIndex' in patch) {
    // M-4 — ordre d'empilement (menu « Organiser › ») : entier fini borné sur TOUS les types d'éléments ;
    // null/undefined retire le champ (retour à l'empilement par défaut / annulation Ctrl+Z).
    if (patch.zIndex === null || patch.zIndex === undefined) {
      delete merged.zIndex;
    } else if (
      typeof patch.zIndex !== 'number' ||
      !Number.isInteger(patch.zIndex) ||
      patch.zIndex < MIN_Z_INDEX ||
      patch.zIndex > MAX_Z_INDEX
    ) {
      return { error: `Champ « zIndex » invalide : un entier entre ${MIN_Z_INDEX} et ${MAX_Z_INDEX} est attendu, ou null.` };
    } else {
      merged.zIndex = patch.zIndex;
    }
  }
  if ('emoji' in patch) {
    // Story Émojis OpenMoji (REQ-15) : champ réservé au type 'emoji', valeur = fichier de visuel
    // de l'allowlist embarquée — jamais un chemin libre, jamais un id hors jeu.
    if (type !== 'emoji') return { error: '« emoji » ne concerne que les émojis.' };
    if (typeof patch.emoji !== 'string' || !EMOJI_FILE_RE.test(patch.emoji)) {
      return { error: `Émoji invalide : attendu un visuel OpenMoji du jeu embarqué (ex. « 2600.svg »).` };
    }
    if (!knownEmojiFiles().has(patch.emoji)) {
      return { error: `Émoji inconnu : « ${patch.emoji} » ne fait pas partie du jeu OpenMoji embarqué.` };
    }
    merged.emoji = patch.emoji;
  }
  if ('rows' in patch) {
    // epic-import-tableau-miro (REQ-02/REQ-03) — champ réservé au type 'table' : matrice RECTANGULAIRE
    // de chaînes (lignes × colonnes ; cellule vide = ""), bornée ≤ 500×30 avec cellules ≤ 400.
    // Une seule écriture remplace la matrice entière (Design Notes) — S2 (import CSV) réutilisera ce canal.
    if (type !== 'table') return { error: '« rows » ne concerne que les tableaux.' };
    const matrix = patch.rows;
    if (!Array.isArray(matrix)) {
      return { error: `Les lignes d'un tableau doivent former une matrice.` }; // un tableau de lignes jamais autre chose.
    }
    if (matrix.length > MAX_TABLE_ROWS) {
      return { error: `Tableau trop grand : au plus ${MAX_TABLE_ROWS} lignes par tableau (plafond import CSV inclus).` };
    }
    let columnCount = -1;
    for (const rawRow of matrix as unknown[]) {
      if (!Array.isArray(rawRow)) {
        return { error: `Ligne de tableau invalide : chaque ligne doit être une liste de cellules.` };
      }
      const row = rawRow as unknown[];
      if (columnCount === -1) columnCount = row.length; // la largeur se règle sur la PREMIÈRE ligne — matrice rectangulaire.
      if (row.length !== columnCount) {
        return { error: `Matrice invalide : toutes les lignes d'un tableau doivent avoir le même nombre de cellules.` };
      }
      for (const rawCell of row) {
        if (typeof rawCell !== 'string') {
          return { error: `Cellule invalide : une cellule se saisit en texte (chaîne).` };
        }
        if (rawCell.length > MAX_TABLE_CELL_LENGTH) {
          return { error: `Cellule trop longue : au plus ${MAX_TABLE_CELL_LENGTH} caractères par cellule.` };
        }
      }
    }
    // Borne MINIMALE (revue S1) — une matrice vide ou sans cellule ne se stocke jamais : le client
    // rendrait absent/vide comme un gabarit 5×5 inventé (rendu ≠ stocké). Refus NAMÉ, écriture inchangée.
    if (matrix.length === 0 || columnCount <= 0) {
      return { error: `Matrice invalide : un tableau compte au moins une ligne d’au moins une cellule.` };
    }
    if (columnCount > MAX_TABLE_COLS) {
      return { error: `Tableau trop large : au plus ${MAX_TABLE_COLS} colonnes par tableau (plafond import CSV inclus).` };
    }
    // Copie défensive : la matrice stockée n'est jamais celle du body (jamais d'écriture partielle —
    // un refus ultérieur de la même requête ne peut pas toucher ce qui vient d'être validé).
    merged.rows = (matrix as string[][]).map((row) => row.slice());
  }
  if ('url' in patch) {
    if (type !== 'image') return { error: '« url » ne concerne que les images.' };
    if (
      typeof patch.url !== 'string' ||
      patch.url.length > MAX_URL_LENGTH ||
      !HTTP_URL_RE.test(patch.url)
    ) {
      return { error: 'URL d’image invalide : http(s) attendu.' };
    }
    merged.url = patch.url;
  }
  // ---------- Renégociation 2026-12-13 — format posé par les barres contextuelles (matrice P-7/P-8) ----------
  // Les TROIS types porte-contenu acceptent le formatage ; refus NAMMÉ par champ hors type, écriture jamais partielle.
  const formatOwner = type === 'text' || type === 'shape' || type === 'sticky';
  if ('bold' in patch) {
    if (!formatOwner) return { error: '« bold » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.bold !== 'boolean') return { error: 'Champ « bold » invalide : vrai ou faux attendu.' };
    merged.bold = patch.bold;
  }
  if ('italic' in patch) {
    if (!formatOwner) return { error: '« italic » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.italic !== 'boolean') return { error: 'Champ « italic » invalide : vrai ou faux attendu.' };
    merged.italic = patch.italic;
  }
  if ('align' in patch) {
    if (!formatOwner) return { error: '« align » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.align !== 'string' || !(ALIGN_VALUES as readonly string[]).includes(patch.align)) {
      return { error: `Alignement invalide : attendu ${ALIGN_VALUES.join(', ')}.` };
    }
    merged.align = patch.align;
  }
  // Parité Miro barre post-it (menu « Style de la police ») — souligné / barré, mêmes garde-fous que gras/italique.
  if ('underline' in patch || 'strikethrough' in patch) {
    if (!formatOwner) return { error: '« underline » et « strikethrough » ne concernent que les textes, les formes et les pense-bêtes.' };
  }
  if ('underline' in patch) {
    if (typeof patch.underline !== 'boolean') return { error: 'Champ « underline » invalide : vrai ou faux attendu.' };
    merged.underline = patch.underline;
  }
  if ('strikethrough' in patch) {
    if (typeof patch.strikethrough !== 'boolean') return { error: 'Champ « strikethrough » invalide : vrai ou faux attendu.' };
    merged.strikethrough = patch.strikethrough;
  }
  // Parité Miro alignement 2×3 — rangée verticale (position du contenu dans l'élément) ; null retire le champ.
  if ('vAlign' in patch) {
    if (!formatOwner) return { error: '« vAlign » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (patch.vAlign === null || patch.vAlign === undefined) delete merged.vAlign;
    else if (typeof patch.vAlign !== 'string' || !(V_ALIGN_VALUES as readonly string[]).includes(patch.vAlign)) {
      return { error: `vAlign invalide : attendu ${V_ALIGN_VALUES.join(', ')}.` };
    } else merged.vAlign = patch.vAlign;
  }
  // Parité Miro menu Liste à puces (deux icônes : • liste / 1. numérotée) — drapeau ordinal porté par payload.
  if ('orderedList' in patch) {
    if (!formatOwner) return { error: '« orderedList » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.orderedList !== 'boolean') return { error: 'Champ « orderedList » invalide : vrai ou faux attendu.' };
    merged.orderedList = patch.orderedList;
  }
  // Parité Miro bascule barre post-it « Masquer le nom de l'auteur » — MÉTADONNÉE pense-bête (ne suit pas hors sticky).
  if ('hideAuthor' in patch) {
    if (!formatOwner) return { error: '« hideAuthor » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.hideAuthor !== 'boolean') return { error: 'Champ « hideAuthor » invalide : vrai ou faux attendu.' };
    merged.hideAuthor = patch.hideAuthor;
  }
  if ('lineHeight' in patch) {
    if (!formatOwner) return { error: '« lineHeight » ne concerne que les textes, les formes et les pense-bêtes.' };
    // null = retour au rythme NORMAL du rendu (le champ quitte le payload — même discipline qu'un unlink).
    if (patch.lineHeight === null) {
      delete merged.lineHeight;
    } else if (!isFiniteNumber(patch.lineHeight)) {
      return { error: 'Hauteur de ligne invalide.' };
    } else {
      merged.lineHeight = Math.min(MAX_LINE_HEIGHT, Math.max(MIN_LINE_HEIGHT, patch.lineHeight));
    }
  }
  if ('bullets' in patch) {
    if (!formatOwner) return { error: '« bullets » ne concerne que les textes, les formes et les pense-bêtes.' };
    if (typeof patch.bullets !== 'boolean') return { error: "Champ « bullets » invalide : vrai ou faux attendu." };
    merged.bullets = patch.bullets;
  }
  if ('linkUrl' in patch) {
    if (!formatOwner) return { error: '« linkUrl » ne concerne que les textes, les formes et les pense-bêtes.' };
    // null = lien retiré (unlink Miro) ; sinon http(s) borné comme l'URL image.
    if (patch.linkUrl === null) {
      merged.linkUrl = null;
    } else if (
      typeof patch.linkUrl !== 'string' ||
      patch.linkUrl.length > MAX_URL_LENGTH ||
      !HTTP_URL_RE.test(patch.linkUrl)
    ) {
      return { error: "Lien invalide : une URL http(s) est attendue, ou null pour retirer le lien." };
    } else {
      merged.linkUrl = patch.linkUrl;
    }
  }
  // Surligneur : les TROIS types porte-contenu l'exposent (barre texte Miro compris) — « transparent » retire le fond.
  if ('textHighlight' in patch) {
    if (!formatOwner) return { error: '« textHighlight » ne concerne que les textes, les formes et les pense-bêtes.' };
    const ok = patch.textHighlight === 'transparent' ||
      (typeof patch.textHighlight === 'string' && HEX_COLOR_RE.test(patch.textHighlight));
    if (!ok) return { error: "Surlignage invalide : une couleur #rrggbb ou « transparent » est attendue." };
    merged.textHighlight = patch.textHighlight;
  }
  // Bordure ◌ et son épaisseur : réservées aux FORMES — la silhouette porte le trait, pas le texte.
  if ('strokeColor' in patch || 'strokeWidth' in patch) {
    if (type !== 'shape') return { error: '« strokeColor » et « strokeWidth » ne concernent que les formes.' };
  }
  if ('strokeColor' in patch) {
    // null = pas de bordure ; sinon hex — la largeur éventuelle viendra dans le même PATCH ou restera au défaut du rendu.
    if (patch.strokeColor !== null && (typeof patch.strokeColor !== 'string' || !HEX_COLOR_RE.test(patch.strokeColor))) {
      return { error: 'Couleur de bordure invalide : format #rrggbb attendu, ou null pour aucune bordure.' };
    }
    merged.strokeColor = patch.strokeColor;
  }
  if ('strokeWidth' in patch) {
    if (!isFiniteNumber(patch.strokeWidth)) return { error: 'Épaisseur de bordure invalide.' };
    merged.strokeWidth = Math.min(MAX_STROKE_WIDTH, Math.max(MIN_STROKE_WIDTH, patch.strokeWidth));
  }
  if ('author' in patch) {
    // Attribution Post-it (matrice P-8) — chaîne trimée bornée ; l'EXISTENCE du pseudo est vérifiée au niveau route
    // (refusesUnknownAuthorPseudos), comme le moteur commentaire résout ses @mentions contre users.
    if (type !== 'sticky') return { error: "« author » ne concerne que les pense-bêtes." };
    if (patch.author === null) {
      merged.author = null;
    } else if (typeof patch.author !== 'string' || patch.author.trim().length === 0 || patch.author.trim().length > AUTHOR_PSEUDO_MAX) {
      return { error: `Auteur invalide : un pseudo de membre est attendu (${AUTHOR_PSEUDO_MAX} caractères au plus), ou null pour retirer l'auteur.` };
    } else {
      merged.author = patch.author.trim();
    }
  }
  if ('tags' in patch) {
    // Étiquettes Post-it (matrice P-8) — tableau de libellés courts, borné en nombre et en taille.
    if (type !== 'sticky') return { error: "« tags » ne concerne que les pense-bêtes." };
    if (!Array.isArray(patch.tags) || patch.tags.length > MAX_TAGS_PER_ELEMENT) {
      return { error: `Étiquettes invalides : jusqu'à ${MAX_TAGS_PER_ELEMENT} libellés sont attendus.` };
    }
    for (const tag of patch.tags as unknown[]) {
      if (typeof tag !== 'string' || tag.trim().length === 0 || tag.trim().length > TAG_TEXT_MAX) {
        return { error: `Étiquette invalide : un libellé non vide est attendu (${TAG_TEXT_MAX} caractères au plus).` };
      }
    }
    const trimmed = (patch.tags as string[]).map((tag) => tag.trim());
    // Dédoublonnage EXIGÉ : deux chips identiques sur le même post-it sont ambigües à retirer — refus nommé.
    const seen = new Set<string>();
    for (const tag of trimmed) {
      if (seen.has(tag)) return { error: `Étiquette invalide : « ${tag} » est déjà présente sur ce pense-bête.` };
      seen.add(tag);
    }
    merged.tags = trimmed;
  }

  for (const key of ['previewUrl', 'sourcePage'] as const) {
    if (key in patch && patch[key] !== undefined && patch[key] !== null) {
      if (typeof patch[key] !== 'string' || !HTTP_URL_RE.test(String(patch[key]))) {
        return { error: `Champ « ${key} » invalide.` };
      }
      merged[key] = patch[key];
    }
  }
  for (const key of ['width', 'height'] as const) {
    if (key in patch && patch[key] !== undefined && patch[key] !== null) {
      if (!isFiniteNumber(patch[key]) || patch[key] <= 0) return { error: `Champ « ${key} » invalide.` };
      merged[key] = patch[key];
    }
  }

  // Obligations par type, vérifiées sur le payload fusionné.
  if (type === 'text') {
    merged.content ??= '';
    merged.color ??= DEFAULT_COLOR;
    merged.fontSize ??= DEFAULT_FONT_SIZE;
  } else if (type === 'shape') {
    if (!merged.shape) return { error: `Forme requise : attendu ${SHAPES.join(', ')}.` };
    merged.color ??= DEFAULT_COLOR;
  } else if (type === 'sticky') {
    // Aucun champ obligatoire : le client pose toujours sa couleur de palette ; sans payload,
    // la carte retombe sur un blanc neutre lisible en encre sombre (jamais l'encre d'écriture).
    merged.content ??= '';
    merged.color ??= STICKY_PLACE_COLOR;
  } else if (type === 'image') {
    if (!merged.url) return { error: 'URL d’image requise.' };
  } else if (type === 'emoji') {
    // Payload minimal { emoji } OBLIGATOIRE — refus nommé si absent ou hors allowlist (INV-2).
    if (!merged.emoji) return { error: 'Émoji requis : choisissez un visuel dans le panneau Émojis.' };
  } else if (type === 'table') {
    // epic-import-tableau-miro REQ-01 — matrice absente ⇒ gabarit 5×5 vide stocké dès la création :
    // un tableau posé est immédiatement rendu et persisté avec sa structure par défaut.
    merged.rows ??= tableTemplateRows();
  }

  return { payload: merged };
}

/** Renégociation 2026-12-13 — refus NAMMÉ si l'auteur posé n'est pas un membre enregistré (registre users,
 *  même résolution insensible à la casse que findByPseudo et le moteur commentaire). Appelé APRÈS
 *  validatePayload : aucune écriture partielle possible.
 *
 *  epic-gestion-comptes-admin story S2 (AD-9) — validation CIBLÉE sur la requête ENTRANTE (`body.payload`,
 *  pas le payload fusionné) : un post-it CONSERVÉ portant author = DELETED_ACCOUNT_LABEL doit rester
 *  éditable (contenu, couleur, position… sans rejouer l'auteur stocké). Deux règles ADDITIVES :
 *   - la clé 'author' absente du corps ou posée à null/blank ne valide RIEN (retrait d'auteur toujours permis) ;
 *   - DELETED_ACCOUNT_LABEL est refusé sur POST et PATCH (comparaison NOCASE) — le libellé « Compte supprimé »
 *     est un rendu système, jamais un pseudo posable à la main (REQ-12 ERROR_CASE). */
function refusesUnknownAuthorPseudos(ctx: ElementsContext, incomingPayload: unknown, res: Response): boolean {
  if (typeof incomingPayload !== 'object' || incomingPayload === null) return false;
  const raw = (incomingPayload as Record<string, unknown>).author;
  if (!('author' in (incomingPayload as object)) || typeof raw !== 'string' || raw.trim().length === 0) {
    return false; // clé absente / null / vide : rien à valider dans la requête courante.
  }
  const pseudo = raw.trim();
  if (pseudo.toLowerCase() === DELETED_ACCOUNT_LABEL.toLowerCase()) {
    res.status(400).json({ error: `Auteur invalide : « ${DELETED_ACCOUNT_LABEL} » est un libellé système réservé.` });
    return true;
  }
  if (!findByPseudo(ctx.db, pseudo)) {
    res.status(400).json({ error: `Auteur inconnu : « ${pseudo} » n'est pas un membre enregistré.` });
    return true;
  }
  return false;
}

function elementDto(
  row: Row<ElementRow>,
  pseudos: { lockedBy: string | null; createdBy: string | null; updatedBy: string | null },
) {
  let payload: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(row.payload);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>;
    }
  } catch {
    // Ligne corrompue : on renvoie un payload vide plutôt que de casser le board.
  }
  return {
    id: row.id,
    boardId: row.board_id,
    type: row.type,
    x: row.x,
    y: row.y,
    w: row.w,
    h: row.h,
    payload,
    lockLevel: row.lock_level,
    lockedBy: pseudos.lockedBy,
    createdAt: String(row.created_at).replace(' ', 'T') + 'Z',
    createdBy: pseudos.createdBy,
    updatedAt: String(row.updated_at).replace(' ', 'T') + 'Z',
    updatedBy: pseudos.updatedBy,
  };
}

function loadElement(ctx: ElementsContext, id: string): Row<ElementRow> | undefined {
  return ctx.db.prepare('SELECT * FROM elements WHERE id = ?').get(id) as unknown as Row<ElementRow> | undefined;
}

function userPseudoById(
  ctx: ElementsContext,
  userId: number | null | undefined,
  cache?: Map<number, string | null>,
): string | null {
  if (userId === null || userId === undefined) return null;
  if (cache && cache.has(userId)) return cache.get(userId)!;
  const user = ctx.db.prepare('SELECT pseudo FROM users WHERE id = ?').get(userId) as
    | { pseudo: string }
    | undefined;
  const pseudo = user?.pseudo ?? null;
  cache?.set(userId, pseudo);
  return pseudo;
}

function lockedByPseudo(ctx: ElementsContext, row: ElementRow): string | null {
  return userPseudoById(ctx, row.locked_by);
}

function elementDtoForRow(
  ctx: ElementsContext,
  row: Row<ElementRow>,
  cache?: Map<number, string | null>,
) {
  // epic-gestion-comptes-admin story S2 (AD-8) — drapeaux *_by_deleted : quand le compte auteur a été
  // supprimé en mode conservation, la ligne pointe NULL et LE DRAPEAU porte l'information ; le DTO
  // rend DELETED_ACCOUNT_LABEL. Ligne legacy (created_by = NULL ET flag 0) : createdBy reste null (« — »).
  return elementDto(row, {
    lockedBy: userPseudoById(ctx, row.locked_by, cache),
    createdBy:
      row.created_by_deleted === 1 ? DELETED_ACCOUNT_LABEL : userPseudoById(ctx, row.created_by, cache),
    updatedBy:
      row.updated_by_deleted === 1 ? DELETED_ACCOUNT_LABEL : userPseudoById(ctx, row.updated_by, cache),
  });
}

/** epic-gestion-comptes-admin story S2 (« Story seam contracts ») — HELPERS MODULE EXPORTÉS pour la
 *  resync live post-commit de governance-routes (suppression unitaire d'un compte) : LE DTO exact d'un
 *  élément survivant, identique à celui des routes éléments (cache de pseudos reconstruit par appel).
 *  Le chemin ne consomme QUE ctx.db (userPseudoById / lockedByPseudo / elementDtoForRow) — le contexte
 *  minimal `{ db }` est donc fidèle ; null si la ligne a disparu entre-temps. */
export function loadElementDto(db: DatabaseSync, id: string): ReturnType<typeof elementDto> | null {
  const row = db.prepare('SELECT * FROM elements WHERE id = ?').get(id) as unknown as Row<ElementRow> | undefined;
  if (!row) return null;
  return elementDtoForRow({ db } as ElementsContext, row, new Map<number, string | null>());
}

// ---------- epic-cadre story 3 (REQ-06/REQ-09..REQ-11) — intégrité référenciel du membre-ship ----------
// validatePayload ne porte que la FORME de frameId ; l'existence, le board et l'acyclicité de la cible
// vivent ici, où la db est accessible. Le même garde couvre POST (création directe) et PATCH
// (attachement après pose / création depuis sélection / re-rattachement au dépôt story 5) — un pointeur
// fantôme saisi hors UI ne rejoint jamais une ligne.

/** Vrai quand la cible du frameId doit être refusée : réponse nommée déjà émise sur `res`.
 *  null/absent = détachement ou sans changement → validé. Chaîne = rattachement à un cadre existant,
 *  de type frame, du MÊME board — jamais un orphelin ni un pointeur croisé entre tableaux.
 *  epic-cadre story 5 (REQ-15 ERROR_CASE) — anti-cycle OBLIGATOIRE : `selfId` est l'élément patché
 *  (null au POST, où le nouvel élément ne peut être cible d'AUCUNE chaîne existante). La remontée des
 *  parents depuis la cible refuse un rattachement vers soi-même ou l'un de SES descendants — sans ce
 *  garde, un PATCH hors UI pourrait créer une hiérarchie cyclique que les BFS clients ignorent par visited. */
function refusesFrameTarget(
  ctx: ElementsContext,
  boardId: string,
  payloadToStore: Record<string, unknown>,
  res: Response,
  selfId: string | null = null,
): boolean {
  const target = payloadToStore.frameId;
  if (typeof target !== 'string') return false; // null ou absent : rien à résoudre.
  if (selfId !== null && target === selfId) {
    res.status(400).json({ error: 'Imbrication impossible : un cadre ne peut pas être imbriqué dans soi-même ou l\u2019un de ses descendants.' });
    return true;
  }
  const row = ctx.db.prepare('SELECT id, type, board_id FROM elements WHERE id = ?').get(target) as
    | { id: string; type: ElementType; board_id: string }
    | undefined;
  if (!row) {
    res.status(400).json({ error: 'Cadre introuvable : le « frameId » cible un élément inexistant.' });
    return true;
  }
  if (row.type !== 'frame') {
    res.status(400).json({ error: 'La cible du « frameId » doit être un cadre.' });
    return true;
  }
  if (row.board_id !== boardId) {
    res.status(400).json({ error: 'Le cadre du « frameId » appartient à un autre tableau.' });
    return true;
  }
  // Anti-cycle (story 5) : remonter la chaîne parents DEPUIS la cible ; si l'élément patché s'y
  // trouve, le rattachement fermerait une boucle — refus nommé, aucune mutation partielle.
  if (selfId !== null) {
    const seen = new Set<string>([target]);
    let cursor: string | null = target;
    while (cursor !== null) {
      const parentRow = ctx.db.prepare('SELECT payload FROM elements WHERE id = ?').get(cursor) as
        | { payload: string }
        | undefined;
      if (!parentRow) break;
      let parentId: unknown;
      try {
        const parsed = JSON.parse(parentRow.payload);
        parentId = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).frameId : undefined;
      } catch { parentId = undefined; } // payload corrompu : la chaîne s'arrête ici.
      if (typeof parentId !== 'string' || seen.has(parentId)) break;
      if (parentId === selfId) {
        res.status(400).json({ error: 'Imbrication impossible : un cadre ne peut pas être imbriqué dans soi-même ou l\u2019un de ses descendants.' });
        return true;
      }
      seen.add(parentId);
      cursor = parentId;
    }
  }
  return false;
}

/** INV-2 : vrai quand la modification doit être refusée (protégé + demandeur ≠ poseur). */
function refusesProtected(
  ctx: ElementsContext,
  res: Response,
  row: Row<ElementRow>,
  user: SessionUser,
): boolean {
  if (row.lock_level !== 'protected' || row.locked_by === user.id) return false;
  const pseudo = lockedByPseudo(ctx, row);
  res.status(403).json({
    error: `Élément verrouillé (protégé) par ${pseudo ?? 'un membre de l’équipe'}.`,
    lockedBy: pseudo,
  });
  return true;
}

export function registerElementRoutes(app: Express, ctx: ElementsContext): void {
  const { db } = ctx;

  /** S8 — toute mutation d'élément marque le board comme modifié (colonne « Dernière
   * modification » des récents de l'accueil, REQ-21). */
  function touchBoard(boardId: string): void {
    db.prepare("UPDATE boards SET updated_at = datetime('now') WHERE id = ?").run(boardId);
  }

  // ---------- Lecture des éléments d'un board ----------

  app.get('/api/boards/:boardId/elements', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const board = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
    if (!board) {
      // BRD-3 : pas d'éléments orphelins — 404 propre.
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    // Ordre d'empilement = ordre de pose, déterministe au rechargement (F10 :
    // rowid suit l'insertion ; created_at est précis à la seconde et id un UUID aléatoire).
    const rows = db
      .prepare('SELECT * FROM elements WHERE board_id = ? ORDER BY rowid ASC')
      .all(req.params.boardId) as unknown as Row<ElementRow>[];
    const pseudoCache = new Map<number, string | null>();
    res.json({ elements: rows.map((row) => elementDtoForRow(ctx, row, pseudoCache)) });
  });

  // ---------- Création d'un élément ----------

  app.post('/api/boards/:boardId/elements', async (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const board = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
    if (!board) {
      // BRD-3 : refus propre, aucun élément orphelin créé.
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawType = body.type;
    if (typeof rawType !== 'string' || !(ELEMENT_TYPES as readonly string[]).includes(rawType)) {
      res.status(400).json({ error: `Type d’élément invalide : attendu ${ELEMENT_TYPES.join(', ')}.` });
      return;
    }
    const type = rawType as ElementType;
    if (!isFiniteNumber(body.x) || !isFiniteNumber(body.y)) {
      res.status(400).json({ error: 'Position (x, y) requise en coordonnées monde.' });
      return;
    }

    const validated = validatePayload(type, {}, body.payload);
    if (validated.error) {
      res.status(400).json({ error: validated.error });
      return;
    }
    // epic-cadre story 3 : la cible d'un frameId porté dès la création est validée comme au PATCH —
    // jamais un orphelin ni un pointeur croisé entre tableaux, par erreur nommée. Story 5 (REQ-15) :
    // selfId omis/null — le nouvel élément ne peut pas encore être l'ancêtre de quiconque.
    // Renégociation 2026-12-13 : l'auteur posé doit être un membre enregistré — refus NAMMÉ avant toute écriture.
    // AD-9 : la garde auteur porte sur le payload ENTRANTE de la requête — pas le payload fusionné.
    if (refusesUnknownAuthorPseudos(ctx, body.payload, res)) return;
    if (refusesFrameTarget(ctx, req.params.boardId, validated.payload!, res)) return;

    let w = clampDim(body.w);
    let h = clampDim(body.h);
    if (type === 'shape') {
      // Forme posée d'un clic : tailles par défaut si non fournies (pas de redimensionnement en E02).
      const size = SHAPE_DEFAULTS[validated.payload!.shape as ShapeKind];
      w ??= size.w;
      h ??= size.h;
    }
    if (type === 'sticky') {
      // Pense-bête posé au clic : carré ~200×200 par défaut, clampé 16–4096 comme les formes.
      w ??= STICKY_DEFAULTS.w;
      h ??= STICKY_DEFAULTS.h;
    }
    if (type === 'emoji') {
      // Émoji posé au clic depuis le panneau : gabarit ~120×120 par défaut, clampé 16–4096 comme les formes.
      w ??= EMOJI_DEFAULTS.w;
      h ??= EMOJI_DEFAULTS.h;
    }
    if (type === 'frame') {
      // Cadre posé au clic (REQ-04) : gabarit standard 960×540 par défaut, clampé 16–4096 ;
      // un tracé drag porte déjà ses w/h normalisés (REQ-05).
      w ??= FRAME_DEFAULTS.w;
      h ??= FRAME_DEFAULTS.h;
    }
    if (type === 'table') {
      // Tableau posé au clic (epic-import-tableau-miro REQ-01) : gabarit ~600×250 (grille 5×5) par
      // défaut, clampé 16–4096 comme tout type ; le client n'envoie jamais w/h au posage d'une table.
      w ??= TABLE_DEFAULTS.w;
      h ??= TABLE_DEFAULTS.h;
    }

    // Image posée : l'octet est téléchargé UNE fois côté serveur et le board ne
    // référence plus que le chemin local (conditions Pixabay + IMG-1 « rechargée plus tard »).
    let payloadToStore = validated.payload!;
    if (type === 'image') {
      if (!ctx.imageStore) {
        res.status(503).json({ error: "Le stockage d'images n'est pas configuré sur ce serveur." });
        return;
      }
      try {
        const localUrl = await ctx.imageStore.storeExternal(String(payloadToStore.url));
        payloadToStore = { ...payloadToStore, url: localUrl };
      } catch (err) {
        // Échec réseau / type non-image / trop lourd : rien créé côté board.
        const detail = err instanceof Error ? err.message : '';
        res.status(502).json({
          error:
            detail === 'Image trop lourde.' || detail === 'Image vide.'
              ? `L'image n'a pas été posée : ${detail} Choisissez une autre image.`
              : "Téléchargement de l'image impossible — réessayez ou choisissez une autre image.",
        });
        return;
      }
    }

    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO elements (id, board_id, type, x, y, w, h, payload, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(id, req.params.boardId, type, body.x, body.y, w, h, JSON.stringify(payloadToStore), user.id, user.id);
    touchBoard(req.params.boardId);

    const row = loadElement(ctx, id);
    const dto = elementDtoForRow(ctx, row!);
    // E03/S1 (REQ-09a / AD-3) : mutation réussie → DTO final diffusé aux autres participants,
    // expéditeur exclu par identité membre. Additif : jamais bloquant sur l'échec d'un envoi WS.
    ctx.realtime?.broadcastResource(req.params.boardId, { action: 'created', element: dto }, user.id);
    res.status(201).json({ element: dto });
  });

  // ---------- Modification / verrouillage (PATCH) et suppression ----------

  app.patch('/api/elements/:id', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const row = loadElement(ctx, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Élément introuvable.' });
      return;
    }
    // INV-2 : refus serveur (y compris hors UI) avec identification du poseur.
    if (refusesProtected(ctx, res, row, user)) return;

    const body = (req.body ?? {}) as Record<string, unknown>;
    let x = row.x;
    let y = row.y;
    if ('x' in body || 'y' in body) {
      // ELN-1 : mouvement exact en coordonnées monde — les deux axes validés ensemble.
      const nx = 'x' in body ? body.x : row.x;
      const ny = 'y' in body ? body.y : row.y;
      if (!isFiniteNumber(nx) || !isFiniteNumber(ny)) {
        res.status(400).json({ error: 'Position (x, y) invalide.' });
        return;
      }
      x = nx;
      y = ny;
    }

    let w = row.w;
    let h = row.h;
    if ('w' in body || 'h' in body) {
      if ('w' in body && body.w !== null) {
        const nw = clampDim(body.w);
        if (nw === null) { res.status(400).json({ error: 'Largeur invalide.' }); return; }
        w = nw;
      } else if ('w' in body) {
        w = null;
      }
      if ('h' in body && body.h !== null) {
        const nh = clampDim(body.h);
        if (nh === null) { res.status(400).json({ error: 'Hauteur invalide.' }); return; }
        h = nh;
      } else if ('h' in body) {
        h = null;
      }
    }

    let currentPayload: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(row.payload);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        currentPayload = parsed as Record<string, unknown>;
      }
    } catch { /* payload corrompu : repart de vide */ }

    // Retours demandeur 2026-12-13 (REQ-05') — champ optionnel `type` au PATCH : conversion bornée à la
    // matrice CONVERTIBLE_TYPES − type courant. Hors matrice (image/émoji/frame/cible invalide) OU cible =
    // type déjà porté → 400 NAMMÉ, payload INCHANGÉ (aucune écriture — discipline S6). Les verrous E02 sont
    // déjà appliqués en tête de PATCH (refusesProtected) : la conversion l'hérite sans exception (INV-T2).
    let targetType: ElementType = row.type;
    if ('type' in body && body.type !== undefined) {
      const rawType = body.type;
      // DOUBLE garde : la cible ET la source doivent être dans la matrice — image/émoji/frame ne sortent
      // JAMAIS non plus d'une conversion (jamais convertissables dans aucun sens, Never gelé).
      if (
        typeof rawType !== 'string' ||
        !CONVERTIBLE_TYPES.includes(rawType as ElementType) ||
        !CONVERTIBLE_TYPES.includes(row.type) ||
        rawType === row.type
      ) {
        res.status(400).json({
          error: 'Conversion impossible : seuls post-it, texte et forme sont convertibles entre eux — image, émoji et cadre ne le sont jamais.',
        });
        return;
      }
      targetType = rawType as ElementType;
    }

    let payloadJson = row.payload;
    if ('payload' in body || targetType !== row.type) {
      // Conversion : le CONTENU est porté à l'identique (Boundaries — les trois types sont contentOwner),
      // la couleur / fontSize / fontFamily retombent sur les défauts de la cible (« couleur = défaut sticky »).
      // La forme par défaut d'une cible 'shape' vaut rectangle si la source n'en portait aucune ; le rattachement
      // frameId (membre-ship, non lié au type) est porté tel quel — revalidé ci-dessous comme tout frameId.
      const base: Record<string, unknown> = targetType !== row.type ? {} : currentPayload;
      if (targetType !== row.type) {
        if (typeof currentPayload.content === 'string') base.content = currentPayload.content;
        if (
          typeof currentPayload.fontFamily === 'string' &&
          currentPayload.fontFamily.length > 0 &&
          currentPayload.fontFamily.length <= MAX_FONT_FAMILY_LENGTH &&
          isKnownFontFamily(currentPayload.fontFamily)
        ) {
          base.fontFamily = currentPayload.fontFamily;
        }
        if (isFiniteNumber(currentPayload.fontSize)) {
          base.fontSize = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, currentPayload.fontSize));
        }
        // Renégociation demandeur 2026-12-13 (« tout implémenté ») — le FORMAT POSÉ suit le contenu entre les types
        // convertibles : même moteur pour les trois porte-contenu (P-7), chaque champ revalidé par validatePayload.
        if (typeof currentPayload.bold === 'boolean') base.bold = currentPayload.bold;
        if (typeof currentPayload.italic === 'boolean') base.italic = currentPayload.italic;
        if (currentPayload.align === 'left' || currentPayload.align === 'center' || currentPayload.align === 'right') {
          base.align = currentPayload.align;
        }
        if (isFiniteNumber(currentPayload.lineHeight)) {
          base.lineHeight = Math.min(MAX_LINE_HEIGHT, Math.max(MIN_LINE_HEIGHT, currentPayload.lineHeight));
        }
        if (typeof currentPayload.bullets === 'boolean') base.bullets = currentPayload.bullets;
        if (typeof currentPayload.underline === 'boolean') base.underline = currentPayload.underline;
        if (typeof currentPayload.strikethrough === 'boolean') base.strikethrough = currentPayload.strikethrough;
        if (typeof currentPayload.orderedList === 'boolean') base.orderedList = currentPayload.orderedList;
        if (
          currentPayload.vAlign === 'top' ||
          currentPayload.vAlign === 'middle' ||
          currentPayload.vAlign === 'bottom'
        ) {
          base.vAlign = currentPayload.vAlign;
        }
        if (
          typeof currentPayload.linkUrl === 'string' &&
          currentPayload.linkUrl.length <= MAX_URL_LENGTH &&
          HTTP_URL_RE.test(currentPayload.linkUrl)
        ) {
          base.linkUrl = currentPayload.linkUrl;
        }
        if (
          currentPayload.textHighlight === 'transparent' ||
          (typeof currentPayload.textHighlight === 'string' && HEX_COLOR_RE.test(currentPayload.textHighlight))
        ) {
          base.textHighlight = currentPayload.textHighlight;
        }
        // Auteur/étiquettes : MÉTADONNÉES post-it — elles ne suivent PAS hors du pense-bête (décision assumée).
        if (targetType === 'shape') {
          base.shape = typeof currentPayload.shape === 'string' && SHAPES.includes(currentPayload.shape as ShapeKind)
            ? currentPayload.shape
            : 'rectangle';
          // Encre explicite d'une forme source portée vers une CIBLE shape ; sinon défaut de la cible.
          if (typeof currentPayload.textColor === 'string' && HEX_COLOR_RE.test(currentPayload.textColor)) {
            base.textColor = currentPayload.textColor;
          }
        }
        if (typeof currentPayload.frameId === 'string' && currentPayload.frameId.length > 0) {
          base.frameId = currentPayload.frameId;
        }
        if (
          typeof currentPayload.zIndex === 'number' &&
          Number.isInteger(currentPayload.zIndex) &&
          currentPayload.zIndex >= MIN_Z_INDEX &&
          currentPayload.zIndex <= MAX_Z_INDEX
        ) {
          base.zIndex = currentPayload.zIndex;
        }
      }
      const validated = validatePayload(targetType, base, body.payload);
      if (validated.error) {
        res.status(400).json({ error: validated.error });
        return;
      }
      // epic-cadre story 3 : attachement / détachement d'un membre — la cible du frameId doit être un
      // cadre existant de ce board (INV-2 reste couverte en amont par refusesProtected, tout PATCH x/y compris).
      // Story 5 (REQ-15) : le porteur peut être UN CADRE lui-même ; selfId = l'élément patché active le
      // garde anti-cycle (soi-même ou descendant → 400 nommé, aucune mutation partielle).
      // AD-9 : validation limitée à la clé 'author' EXPLICITE du corps entrant — un post-it conservé
      // sous « Compte supprimé » reste éditable sans rejouer l'auteur stocké.
      if (refusesUnknownAuthorPseudos(ctx, body.payload, res)) return;
      if (refusesFrameTarget(ctx, row.board_id, validated.payload!, res, row.id)) return;
      // Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — conversion-via-shape
      // du PICKER : une source SANS gabarit (texte auto-largeur : w/h null en base) convertie vers « shape » hérite
      // des tailles par défaut DU KIND posé, exactement comme le POST d'une forme. Sans ce garde-fou la silhouette
      // naîtrait sans dimension (boîte effondrée — inactionnable). La garde est PAR DIMENSION MANQUANTE : chaque
      // côté null reçoit son défaut du kind, que l'autre côté ait été fourni au body ou non (revue de rendu :
      // une seule des deux envoyée ne doit jamais laisser la moitié null en base).
      if (targetType === 'shape') {
        const size = SHAPE_DEFAULTS[validated.payload!.shape as ShapeKind];
        w ??= size.w;
        h ??= size.h;
      }
      if (targetType === 'sticky') {
        w ??= STICKY_DEFAULTS.w;
        h ??= STICKY_DEFAULTS.h;
      }
      payloadJson = JSON.stringify(validated.payload);
    }

    let lockLevel: LockLevel = row.lock_level;
    let lockedBy: number | null = row.locked_by;
    if ('lockLevel' in body) {
      if (typeof body.lockLevel !== 'string' || !(LOCK_LEVELS as readonly string[]).includes(body.lockLevel)) {
        res.status(400).json({ error: `Verrou invalide : attendu ${LOCK_LEVELS.join(', ')}.` });
        return;
      }
      lockLevel = body.lockLevel as LockLevel;
      // Le poseur du verrou est identifié (INV-2 / LCK-1 « poseur affiché »).
      lockedBy = lockLevel === 'none' ? null : user.id;
    }

    // Conversion (REQ-05') : la colonne `type` rejoint l'UPDATE — sans conversion targetType === row.type,
    // l'instruction reste strictement équivalente à celle livrée avant la story (UNE passe unique, pas de
    // chemin SQL duplicata).
    // AD-8 : éditer réattribue la DERNIÈRE ÉDITION à l'éditeur courant — le drapeau « auteur supprimé »
    // retombé à 0 avec updated_by (sinon le panneau Info garderait « Compte supprimé » sur une édition neuve).
    db.prepare(
      `UPDATE elements SET type = ?, x = ?, y = ?, w = ?, h = ?, payload = ?, lock_level = ?, locked_by = ?, updated_by = ?, updated_by_deleted = 0, updated_at = datetime('now') WHERE id = ?`
    ).run(targetType, x, y, w, h, payloadJson, lockLevel, lockedBy, user.id, row.id);
    touchBoard(row.board_id);

    const updated = loadElement(ctx, row.id)!;
    const dto = elementDtoForRow(ctx, updated);
    // REQ-09a : seul un PATCH réussi est diffusé — les refus (INV-2) n'émettent aucun broadcast.
    ctx.realtime?.broadcastResource(row.board_id, { action: 'updated', element: dto }, user.id);
    res.json({ element: dto });
  });

  app.delete('/api/elements/:id', (req, res) => {
    const user = ctx.requireAuth(req, res);
    if (!user) return;
    const row = loadElement(ctx, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Élément introuvable.' });
      return;
    }
    // INV-2 : la suppression d'un élément protégé est refusée hors de son poseur.
    if (refusesProtected(ctx, res, row, user)) return;
    // epic-cadre story 3 (REQ-11) — intégrité référenciel : supprimer un cadre nettoie côté serveur le
    // frameId de ses membres en UNE passe du board (les pointeurs restants deviennent des fantômes que les
    // planners purs ignorent par conception — aucune dérive accumulée, aucun UPDATE parasite).
    // epic-cadre story 5 (REQ-15) : la passe est ÉLARGIE aux frames enfants — le filtre « type != frame »
    // est retiré ; tout élément du board pointant sur le cadre supprimé voit son frameId nettoyé, et les
    // cadres enfants libérés RESTENT sur le board à leur position (libération sans perte, esprit CAD-3).
    // ATOMICITÉ (precedent db.ts/ensureElementTypes) : nettoyage + suppression de la ligne cadre vivent dans
    // UNE transaction explicite — un crash entre deux statements ne peut pas laisser des membres détachés
    // alors que le parent survit ; une interruption annule tout, jamais de demi-suppression.
    const remove = db.prepare('DELETE FROM elements WHERE id = ?');
    if (row.type !== 'frame') {
      remove.run(row.id); // suppression simple : un seul statement — atomique d'office.
    } else {
      db.exec('BEGIN IMMEDIATE');
      try {
        // Story 5 : PLUS de filtre par type — les frames enfants rejoignent la passe de nettoyage.
        const members = db
          .prepare('SELECT id, payload FROM elements WHERE board_id = ?')
          .all(row.board_id) as unknown as { id: string; payload: string }[];
        // updated_at + updated_by bumpés comme tous les autres chemins d'écriture d'élément (POST/PATCH) ;
        // AD-8 : le détachement réattribue la dernière édition — updated_by_deleted retombe à 0.
        const clean = db.prepare("UPDATE elements SET payload = ?, updated_by = ?, updated_by_deleted = 0, updated_at = datetime('now') WHERE id = ?");
        for (const member of members) {
          let parsedPayload: Record<string, unknown>;
          try {
            const parsed = JSON.parse(member.payload);
            if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) continue;
            parsedPayload = parsed as Record<string, unknown>;
          } catch { continue; } // payload corrompu : jamais pointeur net à nettoyer.
          if (parsedPayload.frameId !== row.id) continue;
          const { frameId: _gone, ...rest } = parsedPayload;
          clean.run(JSON.stringify(rest), user.id, member.id);
        }
        remove.run(row.id);
        db.exec('COMMIT');
      } catch (err) {
        // Interruption en plein nettoyage : tout est annulé — les membres gardent leur pointeur intact
        // plutôt qu'un détachement partiel non récupérable ; l'erreur remonte.
        try { db.exec('ROLLBACK'); } catch { /* rien d'actif à annuler si le BEGIN même a échoué */ }
        throw err;
      }
    }
    touchBoard(row.board_id);
    // REQ-09a : la suppression est une mutation réussie comme une autre — id diffusé, expéditeur exclu.
    ctx.realtime?.broadcastResource(row.board_id, { action: 'deleted', id: row.id }, user.id);
    res.status(204).end();
  });
}