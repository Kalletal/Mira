/**
 * story-vignettes-personnalisees-miro (REQ-03) — rendu SCHÉMATIQUE de la zone choisie dans la
 * vignette d'une tuile : les éléments du board redessinés à partir de leur payload, sans toucher
 * au code E02 (décision demandeur 2026-12-11, option a). Fidelity volontairement simplifiée mais
 * reconnaissable — c'est un aperçu, pas un clone live. Module pur testé comme tileArt.ts :
 * entrées → sorties sérialisables, aucun DOM ni React ici.
 */

/** Vue carrée de la vignette — 100×100 unités arbitraires, le CSS scale en contain (carré conservé). */
export const THUMB_VIEWBOX = 100;

/** Sous-ensemble d'un élément lu par thumbnailShapes — compatible BoardElement sans dépendance.
 *  `shape` suit l'union étendue des 7 kinds (REQ-05) : type-only, effacé à la compilation. */
export interface ThumbElement {
  /** « sticky » (pense-bête, story REQ-09..REQ-11) rejoint la matrice — rendu en rect plein de sa
   *  couleur stockée : schématique comme les formes, la vignette n'affine pas les cartes.
   *  « emoji » (story Émojis OpenMoji, REQ-15) rejoint l'union par compatibilité structurelle :
   *  son visuel SVG n'est pas redessiné dans un aperçu schématique — il ne contribue pas.
   *  epic-cadre (story 1) : « frame » figure aussi dans l'union (les BoardElement du board y sont
   *  passés tels quels) mais ne contribue PAS à la vignette — le cadre est un contenant, son gabarit
   *  par défaut 960×540 noierait le schématique ; ignoré explicitement plus bas.
   *  epic-import-tableau-miro S1 : « table » rejoint l'union par compatibilité structurelle (les
   *  BoardElement du board y sont passés tels quels) mais ne contribue PAS non plus — une grille
   *  cellulaire n'a pas de rendu schématique en S1 ; ignoré explicitement plus bas. */
  type: 'text' | 'shape' | 'image' | 'sticky' | 'emoji' | 'frame' | 'table';
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  payload: {
    content?: string;
    color?: string;
    fontSize?: number;
    shape?: import('./api').ShapeKind;
    url?: string;
    previewUrl?: string | null;
  };
}

/** Rectangle monde de la zone choisie (toujours carré — décision demandeur : jamais recadrée). */
export interface ThumbZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ThumbShape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string }
  | { kind: 'text'; x: number; y: number; text: string; color: string; fontSize: number }
  | { kind: 'image'; x: number; y: number; w: number; h: number; href: string };

/** Encre par défaut — même valeur que le serveur (DEFAULT_COLOR d'elements-routes). */
const DEFAULT_INK = '#1f2328';
/** Boîte de repli d'une image posée sans dimensions — miroir du constant E02 côté canvas. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const MAX_TEXT_CHARS = 160;

/** Le contenu texte peut porter du balisage riche (E02) : la vignette n'en garde que le texte nu. */
function plainText(content: string | undefined): string {
  return (content ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

function elementBounds(el: ThumbElement): { x: number; y: number; w: number; h: number } | null {
  if (el.type === 'image' && (el.w == null || el.h == null)) {
    return { x: el.x, y: el.y, ...IMAGE_FALLBACK };
  }
  if (el.w == null || el.h == null) return null; // ni dimension connue : rien de représentable en aperçu.
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

/** Intersection d'un bounds avec la zone — null si hors champ (l'élément ne contribue pas). */
function intersect(b: { x: number; y: number; w: number; h: number }, zone: ThumbZone) {
  const x = Math.max(b.x, zone.x);
  const y = Math.max(b.y, zone.y);
  const right = Math.min(b.x + b.w, zone.x + zone.w);
  const bottom = Math.min(b.y + b.h, zone.y + zone.h);
  if (right <= x || bottom <= y) return null;
  return { x, y, w: right - x, h: bottom - y };
}

/**
 * Éléments du board → formes de vignette dans le repère carré 0..THUMB_VIEWBOX.
 * L'ordre d'entrée est conservé (z-order du board) ; chaque forme est clippée aux bords de la zone.
 */
export function thumbnailShapes(elements: ReadonlyArray<ThumbElement>, zone: ThumbZone): ThumbShape[] {
  if (!(zone.w > 0) || !(zone.h > 0)) return [];
  const scale = THUMB_VIEWBOX / Math.max(zone.w, zone.h); // la zone est carrée : w ≈ h.
  const shapes: ThumbShape[] = [];

  for (const el of elements) {
    if (el.type === 'emoji') continue; // visuels OpenMoji : non redessinés dans la vignette schématique.
    if (el.type === 'frame') continue; // epic-cadre : contenant visuel — jamais peint dans l'aperçu schématique.
    if (el.type === 'table') continue; // epic-import-tableau-miro S1 : grille cellulaire — pas de rendu schématique en S1, la table ne contribue pas.
    const bounds = elementBounds(el);
    if (!bounds) continue;
    const clipped = intersect(bounds, zone);
    if (!clipped) continue;

    // Monde → repère vignette : translation puis échelle pour les POSITIONS ; les longueurs seules
    // passent par len() (échelle sans translation). Arrondis à 0.1 pour des bornes nettes.
    const tx = (v: number) => Math.round((v - zone.x) * scale * 10) / 10;
    const ty = (v: number) => Math.round((v - zone.y) * scale * 10) / 10;
    const len = (v: number) => Math.round(v * scale * 10) / 10;

    if (el.type === 'image') {
      // Les formes et le texte ne se prêtent pas au clipping SVG par forme ; l'image garde sa
      // portion intersectée via une boîte dédiée rendue en <image> + clip-path côté vue.
      const href = el.payload.url ?? el.payload.previewUrl;
      if (!href) continue;
      shapes.push({ kind: 'image', x: tx(clipped.x), y: ty(clipped.y), w: len(clipped.w), h: len(clipped.h), href });
      continue;
    }

    const fill = el.payload.color ?? DEFAULT_INK;
    // Shapes ET pense-bêtes : ellipse pour le kind éponyme, rect plein sinon — un sticky porte
    // toujours payload.shape absent → il tombe droit sur le rect plein de sa couleur de carte.
    if (el.type === 'shape' || el.type === 'sticky') {
      if ((el.payload.shape ?? 'rectangle') === 'ellipse') {
        shapes.push({
          kind: 'ellipse',
          cx: tx(bounds.x + bounds.w / 2),
          cy: ty(bounds.y + bounds.h / 2),
          rx: len(bounds.w / 2),
          ry: len(bounds.h / 2),
          fill,
        });
      } else {
        // Tous les autres kinds (rectangle, losange et les 4 nouveaux REQ-05) → rect plein :
        // schématique assumé — la vignette n'affine pas les coupes de forme.
        shapes.push({ kind: 'rect', x: tx(clipped.x), y: ty(clipped.y), w: len(clipped.w), h: len(clipped.h), fill });
      }
      continue;
    }

    // Texte : rendu une ligne ancrée en haut-gauche de sa portion visible. La taille monde est
    // mise à l'échelle puis bornée — un texte minuscule reste lisible dans la vignette carrée.
    const text = plainText(el.payload.content);
    if (!text) continue;
    const fontSize = Math.max(4, Math.round((el.payload.fontSize ?? 16) * scale));
    shapes.push({ kind: 'text', x: tx(clipped.x), y: ty(clipped.y + (el.payload.fontSize ?? 16)), text, color: fill, fontSize });
  }

  return shapes;
}