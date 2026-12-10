/**
 * Calculs du viewport du canvas — pur, testable (ZOM-1, PAN-1).
 * Le rendu lui-même se fait par transformation CSS/canvas GPU (transform),
 * sans re-layout : le zoom reste fluide.
 */

export const MIN_SCALE = 0.25; // ZOM-1 : borne basse 25 %
export const MAX_SCALE = 4; // ZOM-1 : borne haute 400 %

export interface Viewport {
  /** Facteur d'échelle du monde (1 = zoom 100 %). */
  scale: number;
  /** Décalage en pixels du point (0,0) du monde à l'écran. */
  x: number;
  y: number;
}

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** Sensibilité de la molette ; deltaY < 0 (vers le haut) = zoom avant. */
export const WHEEL_SENSITIVITY = 0.0015;

/**
 * Normalise deltaY selon l'unité émise par le navigateur
 * (WheelEvent.deltaMode : 0 = pixels, 1 = lignes ~16 px, 2 = pages).
 * Sans cela, les navigateurs en mode « lignes » produisent un zoom quasi imperceptible.
 */
export function wheelPixelDelta(deltaY: number, deltaMode: number, pageHeight = 800): number {
  if (deltaMode === 1) return deltaY * 16;
  if (deltaMode === 2) return deltaY * pageHeight;
  return deltaY;
}

export function wheelFactor(deltaY: number): number {
  return Math.exp(-deltaY * WHEEL_SENSITIVITY);
}

/**
 * ZOM-1 — zoom centré sur le pointeur : après le zoom, le point du monde qui
 * était sous le curseur reste exactement sous le curseur. Les bornes sont
 * appliquées par clamp, sans erreur hors bornes.
 */
export function zoomAt(viewport: Viewport, pointer: { x: number; y: number }, targetScale: number): Viewport {
  const scale = clampScale(targetScale);
  if (scale === viewport.scale) return viewport;
  const ratio = scale / viewport.scale;
  return {
    scale,
    x: pointer.x - (pointer.x - viewport.x) * ratio,
    y: pointer.y - (pointer.y - viewport.y) * ratio,
  };
}

/** PAN-1 — déplacement libre du canvas (glisser-déposer / trackpad). */
export function pan(viewport: Viewport, dx: number, dy: number): Viewport {
  return { scale: viewport.scale, x: viewport.x + dx, y: viewport.y + dy };
}

/** Coordonnées écran → monde (utile pour placer des éléments dès E02). */
export function toWorld(vp: Viewport, screenX: number, screenY: number): { x: number; y: number } {
  return { x: (screenX - vp.x) / vp.scale, y: (screenY - vp.y) / vp.scale };
}

/** Coordonnées monde → écran. */
export function toScreen(vp: Viewport, worldX: number, worldY: number): { x: number; y: number } {
  return { x: worldX * vp.scale + vp.x, y: worldY * vp.scale + vp.y };
}

/** Boîte monde d'un élément pour les cadrages du widget zoom S5 (ajuster-au-contenu,
 *  zoom sur la sélection) — même forme que le `Rect` de selection.ts. */
export interface WorldBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Marge de sécurité du cadrage (~8 % de chaque côté du viewport visible) — les éléments ne
 *  touchent jamais le bord au cadrage (DESIGN.md « Contrôles zoom »). */
export const FIT_MARGIN_RATIO = 0.08;

/**
 * S5 (REQ-13/REQ-14) — cadrage PUR d'un ensemble de boîtes monde dans le viewport visible :
 * boîte englobante centrée avec marge de sécurité, scale borné par clampScale (25–400 %).
 * N'inclut AUCUN état courant : se consomme comme `applyViewport(fitToBoxes(...))` à côté des
 * fonctions moteur existantes, qui restent inchangées (INV-1 — molette gelée).
 *
 * Boîtes dégénérées ignorées ; liste vide ou aucune boîte exploitable → null (OQ-2 : le widget
 * désactive l'entrée plutôt que de tenter un cadrage muet). S'applique même quand le contenu tient
 * déjà dans le viewport — centrage + ajustement, jamais un simple recentrage muet.
 */
export function fitToBoxes(
  view: { width: number; height: number },
  boxes: ReadonlyArray<WorldBox>,
): Viewport | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const box of boxes) {
    if (!(box.w > 0) || !(box.h > 0)) continue; // boîte dégénérée (mesure DOM pas encore montée)
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  if (!(maxX > minX && maxY > minY)) return null; // liste vide / rien d'exploitable (OQ-2)
  const usableWidth = view.width * (1 - 2 * FIT_MARGIN_RATIO);
  const usableHeight = view.height * (1 - 2 * FIT_MARGIN_RATIO);
  if (!(usableWidth > 0 && usableHeight > 0)) return null; // viewport dégénéré — pas de cadrage muet
  // Miro-like : on cadre, quitte à zoomer au-delà de 100 % sur un petit contenu — borné par clampScale.
  const scale = clampScale(Math.min(usableWidth / (maxX - minX), usableHeight / (maxY - minY)));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return { scale, x: view.width / 2 - centerX * scale, y: view.height / 2 - centerY * scale };
}
