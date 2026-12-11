/**
 * story-illustrations-defaut-colorees — module PUR doctrine `templates.ts`/`theme.ts` :
 * illustration PAR DÉFAUT des tuiles « éléments récents », déterministe par board et testable
 * hors DOM. Le hash de l'identité du board (aucun stockage) garantit la stabilité REQ-02 entre
 * rechargements ; les teintes restent dans la famille de marque (DESIGN.md Colors : bleu, jaune +
 * déclinaisons pâles, papier blanc). Le rendu SVG vit côté vue — ce module ne connaît ni React
 * ni jetons CSS, seulement des clés de couleur résolues par l'appelant.
 */

/** Clés de teinte décoratives : résolues en `var(--tile-art-*)` par le renderer (HomeView). */
export type TileColor = 'blue' | 'yellow' | 'paper';

/** Primitive géométrique du viewBox 320×180 (ratio 16/9 de la tuile). `rotate` en degrés autour
 *  du centre de la forme — post-its posés « à la main » comme les vignettes Miro. */
export type TileShape = {
  kind: 'rect' | 'circle';
  x: number; y: number; width: number; height: number;
  color: TileColor;
  rotate?: number;
  /** Barre « capsule » — rayon maximal (demi-hauteur) au lieu du coin doux standard. */
  pill?: boolean;
};

export interface TileArt {
  composition: number;
  paletteIndex: number;
}

/** Trois fonds pastel (clés de jeton CSS --tile-art-bg-*) : sunken chaud, bleu pâle dérivé du
 *  primary, jaune pâle dédié. Chaque clé a une variante -dark résolue par le thème — le module
 *  ignore les valeurs et donc le thème actif ; seul le rendu consomme les jetons (REQ-01). */
export const TILE_BG_TOKENS = ['bg-warm', 'bg-blue-pale', 'bg-yellow-pale'] as const;

/** Composition « Mur de post-its » — grille décalée de notes jaune/bleu/papier. */
const POST_IT_WALL: readonly TileShape[] = [
  { kind: 'rect', x: 24, y: -18, width: 74, height: 74, color: 'paper' },
  { kind: 'rect', x: 110, y: 16, width: 80, height: 80, color: 'yellow' },
  { kind: 'rect', x: 206, y: -10, width: 70, height: 70, color: 'blue' },
  { kind: 'rect', x: 46, y: 78, width: 84, height: 84, color: 'blue', rotate: 3 },
  { kind: 'rect', x: 150, y: 102, width: 76, height: 76, color: 'paper' },
  { kind: 'rect', x: 238, y: 74, width: 90, height: 90, color: 'yellow', rotate: -2 },
];

/** Composition « Piles de cartes » — trois panneaux empilés en diagonale. */
const STACKED_CARDS: readonly TileShape[] = [
  { kind: 'rect', x: 48, y: -30, width: 150, height: 96, color: 'blue' },
  { kind: 'rect', x: 92, y: 26, width: 150, height: 96, color: 'paper' },
  { kind: 'rect', x: 136, y: 82, width: 150, height: 96, color: 'yellow' },
  { kind: 'circle', x: 24, y: 118, width: 56, height: 56, color: 'paper' },
];

/** Composition « Flux » — grand disque ancré à gauche + barres capsule qui coulent à droite. */
const FLOW_BARS: readonly TileShape[] = [
  { kind: 'circle', x: -40, y: 18, width: 150, height: 150, color: 'blue' },
  { kind: 'rect', x: 96, y: 32, width: 190, height: 30, color: 'paper', pill: true },
  { kind: 'rect', x: 128, y: 76, width: 158, height: 30, color: 'yellow', pill: true },
  { kind: 'rect', x: 96, y: 120, width: 190, height: 30, color: 'paper', pill: true },
  { kind: 'circle', x: 258, y: 122, width: 44, height: 44, color: 'blue' },
];

/** Composition « Tableau planifié » — barre-titre + deux colonnes + points post-it. */
const PLANNED_BOARD: readonly TileShape[] = [
  { kind: 'rect', x: 28, y: 18, width: 264, height: 30, color: 'blue', pill: true },
  { kind: 'rect', x: 28, y: 62, width: 78, height: 100, color: 'yellow' },
  { kind: 'rect', x: 121, y: 62, width: 78, height: 100, color: 'paper' },
  { kind: 'rect', x: 214, y: 62, width: 78, height: 100, color: 'yellow' },
  { kind: 'circle', x: 44, y: 130, width: 46, height: 46, color: 'blue' },
];

/** Composition « Bulles » — cercles dispersés de tailles variées, un grand hors-champ à droite. */
const BUBBLES: readonly TileShape[] = [
  { kind: 'circle', x: 210, y: -50, width: 180, height: 180, color: 'yellow' },
  { kind: 'circle', x: 36, y: 40, width: 96, height: 96, color: 'blue' },
  { kind: 'circle', x: 120, y: -18, width: 56, height: 56, color: 'paper' },
  { kind: 'circle', x: 96, y: 116, width: 72, height: 72, color: 'yellow' },
  { kind: 'circle', x: 186, y: 92, width: 40, height: 40, color: 'blue' },
];

/** Lot GELÉ des compositions par défaut — tout ajout est un renégociation demandeur (même
 *  discipline que le lot templates). N=5 × 3 fonds = 15 visages distincts. */
export const COMPOSITIONS: readonly (readonly TileShape[])[] = [
  POST_IT_WALL, STACKED_CARDS, FLOW_BARS, PLANNED_BOARD, BUBBLES,
];

/** Hash FNV-1a 32 bits — déterministe par construction entre sessions (REQ-02), défini pour
 *  toute chaîne y compris vide ou unicode (les couplets surrogés comptent comme deux unités). */
function hashFnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Sélection déterministe de l'illustration d'un board : même id → toujours la même composition
 *  et le même fond. Fonction pure — aucun stockage, aucune dépendance au moment du rendu. */
export function tileArtFor(boardId: string): TileArt {
  const hash = hashFnv1a(boardId);
  return {
    composition: hash % COMPOSITIONS.length,
    paletteIndex: Math.floor(hash / COMPOSITIONS.length) % TILE_BG_TOKENS.length,
  };
}
