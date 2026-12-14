import type { BoardElement, ElementPayload, ElementType } from './api';
import {
  SHAPE_DEFAULT_FILL,
  SHAPE_DEFAULT_SHAPE,
  STICKY_DEFAULT_FILL,
  renderedFontFamilyId,
  renderedFontSize,
  renderedShapeTextColor,
  shapeInk,
} from './selection';

// ============================================================================
// Utilitaires communs : libellés FR, dates Info, téléchargement navigateur
// ============================================================================

export const ELEMENT_TYPE_LABELS: Readonly<Record<ElementType, string>> = {
  sticky: 'Pense-bête',
  text: 'Texte',
  shape: 'Forme',
  frame: 'Cadre',
  table: 'Tableau',
  image: 'Image',
  emoji: 'Émoji',
};

const VALID_ELEMENT_TYPES: ReadonlySet<string> = new Set<ElementType>([
  'text',
  'shape',
  'image',
  'sticky',
  'emoji',
  'frame',
  'table',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Formate une date ISO serveur en français lisible pour le panneau Info (M-7). */
export function formatFrenchDateTime(iso: string | null | undefined): string {
  if (!iso || typeof iso !== 'string') return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    const datePart = new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
    const timePart = new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    return `${datePart} à ${timePart}`;
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/** Déclenche un téléchargement fichier côté navigateur (CSV Excel ou repli PNG). */
export function triggerFileDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// 1. Copier / Coller le style (M-2)
// ============================================================================

export interface StyleSnapshot {
  sourceType: 'sticky' | 'shape' | 'text';
  color?: string;
  textColor?: string | null;
  fontFamily: string;
  fontSize: number | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  align: 'left' | 'center' | 'right';
  vAlign: 'top' | 'middle' | 'bottom' | null;
  lineHeight: number | null;
  bullets: boolean;
  orderedList: boolean;
  textHighlight: string;
  strokeColor?: string | null;
  strokeWidth?: number;
}

function isStyleBearingType(type: ElementType): type is 'sticky' | 'shape' | 'text' {
  return type === 'sticky' || type === 'shape' || type === 'text';
}

function defaultAlignForType(type: 'sticky' | 'shape' | 'text'): 'left' | 'center' | 'right' {
  return type === 'text' ? 'left' : 'center';
}

/** Extrait l'instantané de style visuel d'un élément (sans contenu, auteur, étiquettes, lien, calque ou zIndex). */
export function extractStyleSnapshot(
  element: Pick<BoardElement, 'type' | 'payload'> | null | undefined,
): StyleSnapshot | null {
  if (!element || !isStyleBearingType(element.type)) return null;
  const p = element.payload ?? {};
  const align =
    p.align === 'left' || p.align === 'center' || p.align === 'right'
      ? p.align
      : defaultAlignForType(element.type);
  const vAlign =
    p.vAlign === 'top' || p.vAlign === 'middle' || p.vAlign === 'bottom' ? p.vAlign : null;
  const fontSize =
    typeof p.fontSize === 'number' && Number.isFinite(p.fontSize) ? p.fontSize : null;
  const lineHeight =
    typeof p.lineHeight === 'number' && Number.isFinite(p.lineHeight) ? p.lineHeight : null;
  const textHighlight =
    p.textHighlight === 'transparent' ||
    (typeof p.textHighlight === 'string' && HEX_COLOR_RE.test(p.textHighlight))
      ? p.textHighlight
      : 'transparent';

  let color: string | undefined;
  if (element.type === 'sticky') {
    color = typeof p.color === 'string' && HEX_COLOR_RE.test(p.color) ? p.color : STICKY_DEFAULT_FILL;
  } else if (element.type === 'shape') {
    color =
      p.color === 'transparent' || (typeof p.color === 'string' && HEX_COLOR_RE.test(p.color))
        ? p.color
        : SHAPE_DEFAULT_FILL;
  } else {
    color = typeof p.color === 'string' && HEX_COLOR_RE.test(p.color) ? p.color : '#1f2328';
  }

  const snapshot: StyleSnapshot = {
    sourceType: element.type,
    color,
    fontFamily: renderedFontFamilyId(p.fontFamily),
    fontSize,
    bold: Boolean(p.bold),
    italic: Boolean(p.italic),
    underline: Boolean(p.underline),
    strikethrough: Boolean(p.strikethrough),
    align,
    vAlign,
    lineHeight,
    bullets: Boolean(p.bullets),
    orderedList: Boolean(p.orderedList),
    textHighlight,
  };

  if (element.type === 'shape') {
    snapshot.textColor =
      typeof p.textColor === 'string' && HEX_COLOR_RE.test(p.textColor) ? p.textColor : null;
    snapshot.strokeColor =
      typeof p.strokeColor === 'string' && HEX_COLOR_RE.test(p.strokeColor) ? p.strokeColor : null;
    if (typeof p.strokeWidth === 'number' && Number.isFinite(p.strokeWidth)) {
      snapshot.strokeWidth = p.strokeWidth;
    }
  }
  return snapshot;
}

/** Construit un patch payload serveur-valide pour appliquer un StyleSnapshot sur une cible.
 *  Ne touche JAMAIS au texte (`content`), étiquettes (`tags`), auteur (`author`), lien (`linkUrl`),
 *  rattachement (`frameId`) ni empilement (`zIndex`). */
export function stylePatchForTarget(
  snapshot: StyleSnapshot | null | undefined,
  targetType: ElementType,
): ElementPayload | null {
  if (!snapshot || !isStyleBearingType(targetType)) return null;

  const patch: ElementPayload = {
    fontFamily: snapshot.fontFamily,
    // Le serveur accepte null sur fontSize pour retirer la taille explicite (retour Auto).
    fontSize: (snapshot.fontSize ?? null) as unknown as number,
    bold: snapshot.bold,
    italic: snapshot.italic,
    underline: snapshot.underline,
    strikethrough: snapshot.strikethrough,
    align: snapshot.align,
    vAlign: snapshot.vAlign,
    lineHeight: snapshot.lineHeight,
    bullets: snapshot.bullets,
    orderedList: snapshot.orderedList,
    textHighlight: snapshot.textHighlight,
  };

  if (targetType === 'sticky') {
    // Un post-it n'accepte pas 'transparent' et ne reprend pas l'encre d'un bloc Texte comme fond.
    if (
      (snapshot.sourceType === 'sticky' || snapshot.sourceType === 'shape') &&
      typeof snapshot.color === 'string' &&
      HEX_COLOR_RE.test(snapshot.color)
    ) {
      patch.color = snapshot.color;
    }
  } else if (targetType === 'shape') {
    if (snapshot.sourceType === 'shape') {
      if (snapshot.color !== undefined) patch.color = snapshot.color;
      patch.textColor = snapshot.textColor ?? null;
      patch.strokeColor = snapshot.strokeColor ?? null;
      if (snapshot.strokeWidth !== undefined) patch.strokeWidth = snapshot.strokeWidth;
    } else if (snapshot.sourceType === 'sticky') {
      if (typeof snapshot.color === 'string' && HEX_COLOR_RE.test(snapshot.color)) {
        patch.color = snapshot.color;
      }
      patch.textColor = null;
    } else if (snapshot.sourceType === 'text') {
      if (typeof snapshot.color === 'string' && HEX_COLOR_RE.test(snapshot.color)) {
        patch.textColor = snapshot.color;
      }
    }
  } else if (targetType === 'text') {
    if (snapshot.sourceType === 'text' && typeof snapshot.color === 'string' && HEX_COLOR_RE.test(snapshot.color)) {
      patch.color = snapshot.color;
    } else if (snapshot.sourceType === 'shape' && typeof snapshot.textColor === 'string' && HEX_COLOR_RE.test(snapshot.textColor)) {
      patch.color = snapshot.textColor;
    }
  }

  return patch;
}

/** Construit le payload `before` serveur-valide pour qu'un `Ctrl+Z` annule proprement un Coller le style. */
export function buildStyleUndoBefore(
  target: Pick<BoardElement, 'type' | 'payload'>,
  appliedPatch: ElementPayload,
): ElementPayload {
  const p = target.payload ?? {};
  const before: ElementPayload = {};
  const alignDefault = isStyleBearingType(target.type) ? defaultAlignForType(target.type) : 'center';

  if ('color' in appliedPatch) {
    before.color =
      typeof p.color === 'string' && (p.color === 'transparent' || HEX_COLOR_RE.test(p.color))
        ? p.color
        : target.type === 'text'
          ? '#1f2328'
          : target.type === 'shape'
            ? SHAPE_DEFAULT_FILL
            : STICKY_DEFAULT_FILL;
  }
  if ('textColor' in appliedPatch) {
    before.textColor = typeof p.textColor === 'string' && HEX_COLOR_RE.test(p.textColor) ? p.textColor : null;
  }
  if ('fontFamily' in appliedPatch) {
    before.fontFamily = renderedFontFamilyId(p.fontFamily);
  }
  if ('fontSize' in appliedPatch) {
    before.fontSize = (
      typeof p.fontSize === 'number' && Number.isFinite(p.fontSize) ? p.fontSize : null
    ) as unknown as number;
  }
  if ('bold' in appliedPatch) before.bold = Boolean(p.bold);
  if ('italic' in appliedPatch) before.italic = Boolean(p.italic);
  if ('underline' in appliedPatch) before.underline = Boolean(p.underline);
  if ('strikethrough' in appliedPatch) before.strikethrough = Boolean(p.strikethrough);
  if ('align' in appliedPatch) {
    before.align = p.align === 'left' || p.align === 'center' || p.align === 'right' ? p.align : alignDefault;
  }
  if ('vAlign' in appliedPatch) {
    before.vAlign = p.vAlign === 'top' || p.vAlign === 'middle' || p.vAlign === 'bottom' ? p.vAlign : null;
  }
  if ('lineHeight' in appliedPatch) {
    before.lineHeight = typeof p.lineHeight === 'number' && Number.isFinite(p.lineHeight) ? p.lineHeight : null;
  }
  if ('bullets' in appliedPatch) before.bullets = Boolean(p.bullets);
  if ('orderedList' in appliedPatch) before.orderedList = Boolean(p.orderedList);
  if ('textHighlight' in appliedPatch) {
    before.textHighlight =
      p.textHighlight === 'transparent' ||
      (typeof p.textHighlight === 'string' && HEX_COLOR_RE.test(p.textHighlight))
        ? p.textHighlight
        : 'transparent';
  }
  if ('strokeColor' in appliedPatch) {
    before.strokeColor = typeof p.strokeColor === 'string' && HEX_COLOR_RE.test(p.strokeColor) ? p.strokeColor : null;
  }
  if ('strokeWidth' in appliedPatch) {
    before.strokeWidth = typeof p.strokeWidth === 'number' && Number.isFinite(p.strokeWidth) ? p.strokeWidth : 2;
  }
  return before;
}

// ============================================================================
// 2. Export CSV Excel (UTF-8 BOM, séparateur `;`, RFC 4180) (M-6)
// ============================================================================

export const CSV_UTF8_BOM = '\uFEFF';
export const CSV_DELIMITER = ';';

/** Échappe une cellule CSV selon RFC 4180 avec délimiteur `;` (Excel FR). */
export function escapeCsvCell(value: string): string {
  const needsQuotes =
    value.includes(CSV_DELIMITER) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r');
  if (!needsQuotes) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function slugifyFilename(raw: string, fallback: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return cleaned || fallback;
}

function elementTextSummary(el: BoardElement): string {
  if (el.type === 'frame') return String(el.payload.title ?? '');
  if (el.type === 'table') {
    const rows = Array.isArray(el.payload.rows) ? el.payload.rows : [];
    return rows.map((row) => row.join(' | ')).join('\n');
  }
  if (el.type === 'emoji') return String(el.payload.emoji ?? '');
  if (el.type === 'image') return String(el.payload.url ?? '');
  return String(el.payload.content ?? '');
}

/** Construit un export CSV Excel UTF-8 avec BOM (`\uFEFF`) et séparateur `;`.
 *  - Tableau unique : matrice `payload.rows` directe.
 *  - Autre élément / multi-sélection : `Type;Contenu;Étiquettes;Auteur;Couleur;Lien`. */
export function buildCsvExport(elements: ReadonlyArray<BoardElement>): { content: string; filename: string } {
  if (elements.length === 1 && elements[0].type === 'table') {
    const rawRows = elements[0].payload.rows;
    const rows =
      Array.isArray(rawRows) && rawRows.length > 0
        ? rawRows
        : Array.from({ length: 5 }, () => ['', '', '', '', '']);
    const body = rows
      .map((line) => line.map((cell) => escapeCsvCell(String(cell ?? ''))).join(CSV_DELIMITER))
      .join('\r\n');
    const firstNonEmpty = rows.flat().find((cell) => cell.trim().length > 0) ?? '';
    return {
      content: `${CSV_UTF8_BOM}${body}`,
      filename: `${slugifyFilename(firstNonEmpty, 'tableau')}.csv`,
    };
  }

  const header = ['Type', 'Contenu', 'Étiquettes', 'Auteur', 'Couleur', 'Lien'];
  const lines = [header.map(escapeCsvCell).join(CSV_DELIMITER)];
  for (const el of elements) {
    const tags = Array.isArray(el.payload.tags) ? el.payload.tags.join(', ') : '';
    const author =
      typeof el.payload.author === 'string' && el.payload.author.trim().length > 0
        ? el.payload.author
        : el.createdBy ?? '';
    const color = typeof el.payload.color === 'string' ? el.payload.color : '';
    const link = typeof el.payload.linkUrl === 'string' ? el.payload.linkUrl : '';
    const row = [
      ELEMENT_TYPE_LABELS[el.type] ?? el.type,
      elementTextSummary(el),
      tags,
      author,
      color,
      link,
    ];
    lines.push(row.map(escapeCsvCell).join(CSV_DELIMITER));
  }

  const baseSlug =
    elements.length === 1
      ? slugifyFilename(
          elementTextSummary(elements[0]) || ELEMENT_TYPE_LABELS[elements[0].type],
          elements[0].type,
        )
      : `mira-selection-${elements.length}`;

  return {
    content: `${CSV_UTF8_BOM}${lines.join('\r\n')}`,
    filename: `${baseSlug}.csv`,
  };
}

// ============================================================================
// 3. Copier en tant qu'image (PNG 2×) (M-3)
// ============================================================================

export const PNG_EXPORT_SCALE = 2;
const PNG_EXPORT_PAD = 16;

const SHAPE_POLYGONS: Readonly<Record<string, string>> = {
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

/** Dimensions logiques (avant facteur 2×) pour l'export PNG d'un élément. */
export function computePngCanvasSize(el: Pick<BoardElement, 'type' | 'w' | 'h' | 'payload'>): {
  width: number;
  height: number;
  pad: number;
} {
  let width = typeof el.w === 'number' && Number.isFinite(el.w) && el.w > 0 ? Math.round(el.w) : 200;
  let height = typeof el.h === 'number' && Number.isFinite(el.h) && el.h > 0 ? Math.round(el.h) : 200;

  if (el.type === 'text') {
    const content = String(el.payload.content ?? '');
    const fontSize = renderedFontSize(el.payload);
    const rawLines = content.split(/\r?\n/);
    const maxChars = Math.max(8, ...rawLines.map((l) => l.length));
    if (el.w === null || el.w === undefined) {
      width = Math.min(640, Math.max(160, Math.round(maxChars * fontSize * 0.62 + 32)));
    }
    if (el.h === null || el.h === undefined) {
      const lineHeight =
        typeof el.payload.lineHeight === 'number' && Number.isFinite(el.payload.lineHeight)
          ? el.payload.lineHeight
          : 1.35;
      const wrapped = wrapTextLines(
        content,
        Math.max(24, width - 12),
        (sample) => sample.length * fontSize * 0.62,
        { bullets: Boolean(el.payload.bullets), orderedList: Boolean(el.payload.orderedList) },
      );
      height = Math.max(48, Math.round(wrapped.length * fontSize * lineHeight + 28));
    }
  } else if (el.type === 'table') {
    width = el.w ?? 600;
    height = el.h ?? 250;
  } else if (el.type === 'frame') {
    width = el.w ?? 960;
    height = el.h ?? 540;
  } else if (el.type === 'emoji') {
    width = el.w ?? 120;
    height = el.h ?? 120;
  }

  return {
    width: Math.min(2048, Math.max(48, width)),
    height: Math.min(2048, Math.max(48, height)),
    pad: PNG_EXPORT_PAD,
  };
}

/** Nom de fichier `.png` propre pour l'export ou le repli téléchargement. */
export function pngFilenameForElement(el: BoardElement): string {
  const base = slugifyFilename(
    elementTextSummary(el) || ELEMENT_TYPE_LABELS[el.type],
    el.type,
  );
  return `${base}.png`;
}

/** Découpe un texte en lignes tenant dans `maxWidth`, avec préfixes liste si actifs. */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measureWidth: (sample: string) => number,
  opts?: { bullets?: boolean; orderedList?: boolean },
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const result: string[] = [];
  const safeMax = Math.max(24, maxWidth);

  paragraphs.forEach((rawPara, paraIndex) => {
    const prefix = opts?.orderedList
      ? `${paraIndex + 1}. `
      : opts?.bullets
        ? '• '
        : '';
    const content = rawPara.trimEnd();
    if (content.length === 0) {
      result.push(prefix.trimEnd());
      return;
    }
    const words = content.split(/\s+/);
    if (prefix && words.length > 0) {
      words[0] = `${prefix}${words[0]}`;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureWidth(candidate) <= safeMax) {
        current = candidate;
      } else {
        if (current) result.push(current);
        if (measureWidth(word) <= safeMax) {
          current = word;
        } else {
          // Mot trop long : césure caractère par caractère.
          let chunk = '';
          for (const ch of word) {
            if (chunk && measureWidth(chunk + ch) > safeMax) {
              result.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) result.push(current);
  });

  return result;
}

/** Convertit une chaîne SVG `x,y x,y` (repère 0..100) en coordonnées canvas. */
export function parsePolygonPoints(
  pointsStr: string,
  w: number,
  h: number,
): Array<{ x: number; y: number }> {
  return pointsStr
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [px, py] = pair.split(',').map(Number);
      return { x: (px / 100) * w, y: (py / 100) * h };
    })
    .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFormattedTextBlock(
  ctx: CanvasRenderingContext2D,
  payload: ElementPayload,
  box: { x: number; y: number; w: number; h: number },
  inkColor: string,
  defaultAlign: 'left' | 'center' | 'right',
): void {
  const content = String(payload.content ?? '');
  if (!content) return;

  const fontSize = renderedFontSize(payload);
  const familyId = renderedFontFamilyId(payload.fontFamily);
  const fontStyle = payload.italic ? 'italic' : 'normal';
  const fontWeight = payload.bold ? '700' : '400';
  const lineHeightFactor =
    typeof payload.lineHeight === 'number' && Number.isFinite(payload.lineHeight)
      ? payload.lineHeight
      : 1.35;
  const lineStep = fontSize * lineHeightFactor;
  const align = payload.align ?? defaultAlign;
  const vAlign = payload.vAlign ?? 'middle';
  const highlight =
    typeof payload.textHighlight === 'string' &&
    payload.textHighlight !== 'transparent' &&
    HEX_COLOR_RE.test(payload.textHighlight)
      ? payload.textHighlight
      : null;

  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();

  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px '${familyId}', 'Noto Sans', system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;

  const lines = wrapTextLines(content, box.w, (s) => ctx.measureText(s).width, {
    bullets: Boolean(payload.bullets),
    orderedList: Boolean(payload.orderedList),
  });
  const totalHeight = lines.length * lineStep;

  let startY = box.y + lineStep / 2;
  if (vAlign === 'middle') {
    startY = box.y + Math.max(0, (box.h - totalHeight) / 2) + lineStep / 2;
  } else if (vAlign === 'bottom') {
    startY = box.y + Math.max(0, box.h - totalHeight) + lineStep / 2;
  }

  const anchorX =
    align === 'left'
      ? box.x
      : align === 'right'
        ? box.x + box.w
        : box.x + box.w / 2;

  lines.forEach((line, idx) => {
    const cy = startY + idx * lineStep;
    const textWidth = ctx.measureText(line).width;
    const leftX =
      align === 'left'
        ? anchorX
        : align === 'right'
          ? anchorX - textWidth
          : anchorX - textWidth / 2;

    if (highlight && line.length > 0) {
      ctx.fillStyle = highlight;
      ctx.fillRect(leftX - 2, cy - fontSize * 0.62, textWidth + 4, fontSize * 1.24);
    }

    ctx.fillStyle = inkColor;
    ctx.fillText(line, anchorX, cy);

    if (line.length > 0 && (payload.underline || payload.strikethrough)) {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(1, fontSize / 14);
      if (payload.underline) {
        const uy = cy + fontSize * 0.45;
        ctx.beginPath();
        ctx.moveTo(leftX, uy);
        ctx.lineTo(leftX + textWidth, uy);
        ctx.stroke();
      }
      if (payload.strikethrough) {
        ctx.beginPath();
        ctx.moveTo(leftX, cy);
        ctx.lineTo(leftX + textWidth, cy);
        ctx.stroke();
      }
    }
  });

  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Rend l'élément sélectionné sur un `<canvas>` 2× haute netteté et renvoie un Blob `image/png`. */
export async function renderElementToPngBlob(el: BoardElement): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Rendu PNG indisponible hors navigateur.');
  }
  if (document.fonts && typeof document.fonts.ready?.then === 'function') {
    await document.fonts.ready.catch(() => undefined);
  }

  let { width, height, pad } = computePngCanvasSize(el);
  const canvas = document.createElement('canvas');
  canvas.width = (width + pad * 2) * PNG_EXPORT_SCALE;
  canvas.height = (height + pad * 2) * PNG_EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexte 2D indisponible pour le rendu PNG.');

  // Texte auto-dimensionné (h null) : mesurer exactement les lignes enveloppées avant le clip/dessin.
  if (el.type === 'text' && (el.h === null || el.h === undefined)) {
    const fontSize = renderedFontSize(el.payload);
    const familyId = renderedFontFamilyId(el.payload.fontFamily);
    const fontStyle = el.payload.italic ? 'italic' : 'normal';
    const fontWeight = el.payload.bold ? '700' : '400';
    const lineHeight =
      typeof el.payload.lineHeight === 'number' && Number.isFinite(el.payload.lineHeight)
        ? el.payload.lineHeight
        : 1.35;
    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px '${familyId}', 'Noto Sans', system-ui, sans-serif`;
    const exactLines = wrapTextLines(
      String(el.payload.content ?? ''),
      Math.max(24, width - 12),
      (s) => ctx.measureText(s).width,
      { bullets: Boolean(el.payload.bullets), orderedList: Boolean(el.payload.orderedList) },
    );
    const exactHeight = Math.min(2048, Math.max(48, Math.ceil(exactLines.length * fontSize * lineHeight + 28)));
    if (exactHeight !== height) {
      height = exactHeight;
      canvas.height = (height + pad * 2) * PNG_EXPORT_SCALE;
    }
  }

  ctx.scale(PNG_EXPORT_SCALE, PNG_EXPORT_SCALE);
  ctx.translate(pad, pad);

  if (el.type === 'sticky') {
    const fill =
      typeof el.payload.color === 'string' && HEX_COLOR_RE.test(el.payload.color)
        ? el.payload.color
        : STICKY_DEFAULT_FILL;
    const ink = shapeInk(fill);

    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = fill;
    drawRoundedRectPath(ctx, 0, 0, width, height, 4);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, 0, 0, width, height, 4);
    ctx.stroke();

    const showAuthor =
      typeof el.payload.author === 'string' &&
      el.payload.author.length > 0 &&
      el.payload.hideAuthor !== true;
    const tags = Array.isArray(el.payload.tags) ? el.payload.tags : [];
    const metaReserve = showAuthor || tags.length > 0 ? 28 : 0;

    drawFormattedTextBlock(
      ctx,
      el.payload,
      { x: 14, y: 14, w: Math.max(24, width - 28), h: Math.max(24, height - 28 - metaReserve) },
      ink,
      'center',
    );

    if (showAuthor || tags.length > 0) {
      const chips: string[] = [];
      if (showAuthor) chips.push(`✍ ${el.payload.author}`);
      chips.push(...tags);
      ctx.save();
      ctx.font = "500 11px 'Noto Sans', system-ui, sans-serif";
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      let cx = 10;
      const cy = height - 16;
      const chipBg = ink === '#1f2328' ? 'rgba(31, 35, 40, 0.12)' : 'rgba(255, 255, 255, 0.2)';
      for (const chip of chips) {
        const tw = ctx.measureText(chip).width;
        const cw = tw + 12;
        if (cx + cw > width - 8) break;
        ctx.fillStyle = chipBg;
        drawRoundedRectPath(ctx, cx, cy - 9, cw, 18, 9);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.fillText(chip, cx + 6, cy);
        cx += cw + 5;
      }
      ctx.restore();
    }
  } else if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? SHAPE_DEFAULT_SHAPE);
    const fill =
      typeof el.payload.color === 'string' && el.payload.color.length > 0
        ? el.payload.color
        : SHAPE_DEFAULT_FILL;
    const isTransparent = fill === 'transparent';
    const ink = renderedShapeTextColor(el.payload);
    const strokeColor =
      typeof el.payload.strokeColor === 'string' && HEX_COLOR_RE.test(el.payload.strokeColor)
        ? el.payload.strokeColor
        : isTransparent
          ? '#1f2328'
          : null;
    const strokeWidth =
      typeof el.payload.strokeWidth === 'number' && Number.isFinite(el.payload.strokeWidth)
        ? el.payload.strokeWidth
        : isTransparent
          ? 1.5
          : 2;

    const polyStr = SHAPE_POLYGONS[shape];
    ctx.save();
    if (shape === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    } else if (polyStr) {
      const pts = parsePolygonPoints(polyStr, width, height);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
    } else if (shape === 'rounded-square' || shape === 'card') {
      drawRoundedRectPath(ctx, 0, 0, width, height, 14);
    } else {
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
    }

    if (!isTransparent) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (strokeColor) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }
    ctx.restore();

    drawFormattedTextBlock(
      ctx,
      el.payload,
      { x: 14, y: 14, w: Math.max(24, width - 28), h: Math.max(24, height - 28) },
      ink,
      'center',
    );
  } else if (el.type === 'text') {
    const ink =
      typeof el.payload.color === 'string' && HEX_COLOR_RE.test(el.payload.color)
        ? el.payload.color
        : '#1f2328';
    drawFormattedTextBlock(
      ctx,
      el.payload,
      { x: 6, y: 6, w: Math.max(24, width - 12), h: Math.max(24, height - 12) },
      ink,
      'left',
    );
  } else if (el.type === 'table') {
    const rows =
      Array.isArray(el.payload.rows) && el.payload.rows.length > 0
        ? el.payload.rows
        : Array.from({ length: 5 }, () => ['', '', '', '', '']);
    const rowCount = rows.length;
    const colCount = Math.max(1, ...rows.map((r) => r.length));
    const cellW = width / colCount;
    const cellH = height / rowCount;

    ctx.fillStyle = '#ffffff';
    drawRoundedRectPath(ctx, 0, 0, width, height, 6);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = "400 13px 'Noto Sans', system-ui, sans-serif";
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        const cx = c * cellW;
        const cy = r * cellH;
        if (r === 0) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(cx + 0.5, cy + 0.5, cellW - 1, cellH - 1);
        }
        ctx.strokeStyle = '#cbd5e1';
        ctx.strokeRect(cx, cy, cellW, cellH);

        const cellText = String(rows[r]?.[c] ?? '');
        if (cellText) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(cx + 6, cy + 2, Math.max(4, cellW - 12), Math.max(4, cellH - 4));
          ctx.clip();
          ctx.fillStyle = '#1f2328';
          ctx.fillText(cellText, cx + 6, cy + cellH / 2);
          ctx.restore();
        }
      }
    }
  } else if (el.type === 'frame') {
    ctx.fillStyle = '#ffffff';
    drawRoundedRectPath(ctx, 0, 24, width, Math.max(24, height - 24), 6);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = "600 14px 'Noto Sans', system-ui, sans-serif";
    ctx.fillStyle = '#334155';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(String(el.payload.title || 'Cadre'), 4, 12);
  } else if (el.type === 'image' || el.type === 'emoji') {
    const src =
      el.type === 'image'
        ? String(el.payload.url ?? '')
        : el.payload.emoji
          ? `/openmoji/emoji/${el.payload.emoji}`
          : '';
    const img = src ? await loadImageElement(src) : null;
    if (img) {
      ctx.drawImage(img, 0, 0, width, height);
    } else {
      ctx.fillStyle = '#f1f5f9';
      drawRoundedRectPath(ctx, 0, 0, width, height, 6);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();
    }
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Impossible d'encoder l'image PNG."));
    }, 'image/png');
  });
}

export interface CopyPngDeps {
  render?: (el: BoardElement) => Promise<Blob>;
  writeClipboard?: (blob: Blob) => Promise<void>;
  download?: (blob: Blob, filename: string) => void;
}

/** Copie l'élément en PNG dans le presse-papiers (`ClipboardItem`), avec repli automatique en téléchargement `.png`. */
export async function copyElementAsPng(
  el: BoardElement,
  deps?: CopyPngDeps,
): Promise<{ mode: 'clipboard' | 'download'; filename: string }> {
  const filename = pngFilenameForElement(el);
  const render = deps?.render ?? renderElementToPngBlob;
  const download = deps?.download ?? triggerFileDownload;
  const blob = await render(el);

  const writeClipboard =
    deps?.writeClipboard ??
    (typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
      ? async (pngBlob: Blob) => {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        }
      : null);

  if (writeClipboard) {
    try {
      await writeClipboard(blob);
      return { mode: 'clipboard', filename };
    } catch {
      // Presse-papiers refusé ou indisponible → repli téléchargement .png explicite.
    }
  }

  download(blob, filename);
  return { mode: 'download', filename };
}

// ============================================================================
// 4. Modèles personnels (localStorage `mira-custom-templates`) (M-5)
// ============================================================================

export const CUSTOM_TEMPLATES_STORAGE_KEY = 'mira-custom-templates';
export const MAX_CUSTOM_TEMPLATE_NAME = 60;
export const MAX_CUSTOM_TEMPLATES = 50;

export interface CustomTemplateItem {
  type: ElementType;
  dx: number;
  dy: number;
  w: number | null;
  h: number | null;
  payload: ElementPayload;
}

export interface CustomTemplate {
  id: string;
  name: string;
  createdAt: string;
  items: CustomTemplateItem[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeTemplatePayload(payload: ElementPayload | undefined): ElementPayload {
  let cloned: Record<string, unknown> = {};
  try {
    const raw = JSON.parse(JSON.stringify(payload ?? {}));
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      cloned = raw as Record<string, unknown>;
    }
  } catch {
    cloned = {};
  }
  // Un modèle réinséré sur un board ne doit jamais référencer un cadre d'origine ni imposer un zIndex figé.
  delete cloned.frameId;
  delete cloned.zIndex;
  return cloned as ElementPayload;
}

function isValidTemplateItem(raw: unknown): raw is CustomTemplateItem {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const item = raw as Record<string, unknown>;
  if (typeof item.type !== 'string' || !VALID_ELEMENT_TYPES.has(item.type)) return false;
  if (typeof item.dx !== 'number' || !Number.isFinite(item.dx)) return false;
  if (typeof item.dy !== 'number' || !Number.isFinite(item.dy)) return false;
  if (item.w !== null && (typeof item.w !== 'number' || !Number.isFinite(item.w))) return false;
  if (item.h !== null && (typeof item.h !== 'number' || !Number.isFinite(item.h))) return false;
  if (typeof item.payload !== 'object' || item.payload === null || Array.isArray(item.payload)) return false;
  return true;
}

function isValidCustomTemplate(raw: unknown): raw is CustomTemplate {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const tpl = raw as Record<string, unknown>;
  if (typeof tpl.id !== 'string' || tpl.id.length === 0) return false;
  if (typeof tpl.name !== 'string' || tpl.name.trim().length === 0) return false;
  if (typeof tpl.createdAt !== 'string') return false;
  if (!Array.isArray(tpl.items) || tpl.items.length === 0) return false;
  return tpl.items.every(isValidTemplateItem);
}

/** Charge les modèles personnels depuis `localStorage` (`mira-custom-templates`), tolérant aux données corrompues. */
export function loadCustomTemplates(storage?: StorageLike | null): CustomTemplate[] {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCustomTemplate).slice(0, MAX_CUSTOM_TEMPLATES);
  } catch {
    return [];
  }
}

/** Enregistre un ou plusieurs éléments sélectionnés comme modèle nommé dans `mira-custom-templates`. */
export function saveCustomTemplate(
  rawName: string,
  elements: ReadonlyArray<Pick<BoardElement, 'type' | 'x' | 'y' | 'w' | 'h' | 'payload'>>,
  storage?: StorageLike | null,
  nowIso: string = new Date().toISOString(),
): { template?: CustomTemplate; templates?: CustomTemplate[]; error?: string } {
  const name = rawName.trim();
  if (name.length === 0) {
    return { error: 'Saisissez un nom pour enregistrer ce modèle.' };
  }
  if (name.length > MAX_CUSTOM_TEMPLATE_NAME) {
    return { error: `Le nom du modèle doit contenir au plus ${MAX_CUSTOM_TEMPLATE_NAME} caractères.` };
  }
  if (elements.length === 0) {
    return { error: 'Sélectionnez au moins un élément à enregistrer.' };
  }
  if (
    elements.some(
      (el) =>
        el.type === 'image' &&
        (typeof el.payload?.url !== 'string' || !/^https?:\/\//i.test(el.payload.url)),
    )
  ) {
    return { error: "Impossible d'enregistrer une image locale comme modèle." };
  }

  const minX = Math.min(...elements.map((el) => el.x));
  const minY = Math.min(...elements.map((el) => el.y));
  const items: CustomTemplateItem[] = elements.map((el) => ({
    type: el.type,
    dx: Math.round(el.x - minX),
    dy: Math.round(el.y - minY),
    w: typeof el.w === 'number' && Number.isFinite(el.w) ? Math.round(el.w) : null,
    h: typeof el.h === 'number' && Number.isFinite(el.h) ? Math.round(el.h) : null,
    payload: sanitizeTemplatePayload(el.payload),
  }));

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `tpl-${crypto.randomUUID()}`
      : `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const template: CustomTemplate = { id, name, createdAt: nowIso, items };
  const existing = loadCustomTemplates(storage);
  const templates = [template, ...existing].slice(0, MAX_CUSTOM_TEMPLATES);

  const store = storage === undefined ? defaultStorage() : storage;
  if (store) {
    try {
      store.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    } catch {
      return { error: 'Impossible de sauvegarder le modèle dans le stockage local.' };
    }
  }
  return { template, templates };
}

/** Supprime un modèle personnel par id et met à jour `mira-custom-templates`. */
export function deleteCustomTemplate(
  id: string,
  storage?: StorageLike | null,
): CustomTemplate[] {
  const templates = loadCustomTemplates(storage).filter((tpl) => tpl.id !== id);
  const store = storage === undefined ? defaultStorage() : storage;
  if (store) {
    try {
      store.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    } catch {
      // Ignore quota/privacy errors on delete.
    }
  }
  return templates;
}

/** Projette les corps POST d'un modèle personnel centré sur le centre monde du viewport. */
export function planCustomTemplateInsert(
  template: CustomTemplate,
  viewportCenter: { x: number; y: number },
): Array<{ type: ElementType; x: number; y: number; w?: number | null; h?: number | null; payload: ElementPayload }> {
  if (template.items.length === 0) return [];
  const maxRight = Math.max(...template.items.map((item) => item.dx + (item.w ?? 200)));
  const maxBottom = Math.max(...template.items.map((item) => item.dy + (item.h ?? 200)));
  const originX = Math.round(viewportCenter.x - maxRight / 2);
  const originY = Math.round(viewportCenter.y - maxBottom / 2);

  return template.items.map((item) => ({
    type: item.type,
    x: originX + item.dx,
    y: originY + item.dy,
    w: item.w,
    h: item.h,
    payload: sanitizeTemplatePayload(item.payload),
  }));
}
