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