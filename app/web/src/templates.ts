/**
 * Premier lot de templates internes (story-premier-lot-templates) — module PUR doctrine
 * `presence.ts`/`selection.ts` : définition déclarée du lot gelé + assemblage de la grille,
 * testable hors DOM. Les DEUX surfaces (carrousel accueil, popover Modèles ②) consomment ce
 * module comme source unique — même set, même ordre.
 *
 * Lot GELÉ (décision demandeur 2026-12-08) : exactement deux cartes, « Créer un tableau vierge »
 * puis « Grille hebdomadaire ». Tout ajout ultérieur est une renégociation demandeur.
 * Les éléments posés restent des éléments canvas simples (texte/shape) — aucun objet structuré
 * type Table/Timeline (hors-périmètre PRD).
 */

export type TemplateElementType = 'text' | 'shape';

/** Description d'un élément monde pré-assemblé — même forme que le corps de POST /elements. */
export interface TemplateElement {
  type: TemplateElementType;
  x: number;
  y: number;
  w?: number | null;
  h?: number | null;
  payload: { content?: string; color?: string; fontSize?: number; shape?: 'rectangle' | 'ellipse' | 'diamond' };
}

/** Carte du lot — seule définition partagée entre l'accueil et le popover Modèles. */
export interface TemplateCard {
  id: string;
  label: string;
}

export const BLANK_TEMPLATE_ID = 'blank-board';
export const WEEKLY_GRID_TEMPLATE_ID = 'weekly-grid';

/** Le lot gelé : carte vierge en PREMIÈRE position, Grille hebdomadaire juste après (REQ-01). */
export const TEMPLATE_CARDS: readonly TemplateCard[] = [
  { id: BLANK_TEMPLATE_ID, label: 'Créer un tableau vierge' },
  { id: WEEKLY_GRID_TEMPLATE_ID, label: 'Grille hebdomadaire' },
];

/** En-têtes des colonnes de planification Lundi→Vendredi (REQ-04 / PRD). */
export const WEEK_DAY_HEADERS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'] as const;

// Géométrie pinée par les tests module pur — ajustable sans renégociation (le lot des CARTES est
// gelé, pas la pixel-perfecture ; Design Notes du plan). Repère : grille ancrée en (0, 0) ;
// `placeAtCenter` translate l'ensemble pour la pose dans un board ouvert.
export const GRID_COLUMN_WIDTH = 220; // largeur d'une colonne de planification (= cadre rectangle)
export const GRID_COLUMN_GAP = 60;    // gouttière entre deux colonnes — pitch = width + gap
const GRID_HEADER_BAND = 48;          // bandeau texte au-dessus du cadre de chaque colonne
export const GRID_FRAME_HEIGHT = 760; // hauteur du rectangle-cadre sous l'en-tête

/** Blanc des colonnes — MÊME valeur que les formes posées à la main (SHAPE_PLACE_COLOR de
 *  CanvasBoard) et sa doctrine « jamais noir » : sans couleur déclarée ici, le serveur appliquait
 *  DEFAULT_COLOR (#1f2328 encre) — des colonnes noires signalaées par le demandeur 2026-12-11. */
const TEMPLATE_SHAPE_COLOR = '#ffffff';

/** Assemblage « Grille hebdomadaire » : pour chaque jour, un texte d'en-tête + une fine forme
 *  rectangle sous l'en-tête comme cadre de colonne — tout en éléments canvas simples libres. */
export function assembleWeeklyGrid(): TemplateElement[] {
  const pitch = GRID_COLUMN_WIDTH + GRID_COLUMN_GAP;
  const elements: TemplateElement[] = [];
  WEEK_DAY_HEADERS.forEach((day, index) => {
    const x = index * pitch;
    // En-tête texte du jour (Lundi→Vendredi de gauche à droite).
    elements.push({ type: 'text', x, y: 0, payload: { content: day, fontSize: 20 } });
    // Cadre de colonne : fine forme rectangle sous l'en-tête.
    elements.push({
      type: 'shape',
      x,
      y: GRID_HEADER_BAND,
      w: GRID_COLUMN_WIDTH,
      h: GRID_FRAME_HEIGHT,
      payload: { shape: 'rectangle', color: TEMPLATE_SHAPE_COLOR },
    });
  });
  return elements;
}

/** Boîte englobante d'éléments monde (même forme que `WorldBox` de viewport.ts — indépendance du module pur). */
export interface ElementBounds { x: number; y: number; w: number; h: number }

export function elementsBounds(elements: ReadonlyArray<TemplateElement>): ElementBounds | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of elements) {
    const w = el.w ?? 0;
    const h = el.h ?? 0; // texte sans mesure : point ancré — le centre reste porté par les formes.
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + w);
    maxY = Math.max(maxY, el.y + h);
  }
  if (!(maxX > minX) && !(maxY > minY)) return null; // lot vide / dégénéré
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Éléments du template demandés — vierge = [] (création déjà gérée en E01), inconnu = null.
 *  `null` est INATTEIGNABLE depuis les DEUX surfaces actuelles : elles n'itérent que sur
 *  TEMPLATE_CARDS, dont chaque id a son chemin déclaré ici ou dans le module. Tout futur appelant
 *  passant un id hors lot doit afficher un refus nommé — jamais de pose muette. */
export function templateElements(templateId: string): TemplateElement[] | null {
  if (templateId === BLANK_TEMPLATE_ID) return [];
  if (templateId === WEEKLY_GRID_TEMPLATE_ID) return assembleWeeklyGrid();
  return null; // id hors lot gelé — contrat ci-dessus ; les appelants actuels ne peuvent pas l'atteindre.
}

/** Décision Miro « insert in existing board » : translation PURE du lot pour que sa boîte
 *  englobante soit centrée sur (centerX, centerY) monde — posés au centre du viewport visible. */
export function placeAtCenter(elements: ReadonlyArray<TemplateElement>, centerX: number, centerY: number): TemplateElement[] {
  const bounds = elementsBounds(elements);
  if (!bounds) return []; // rien à poser → aucune pose partielle.
  const dx = centerX - (bounds.x + bounds.w / 2);
  const dy = centerY - (bounds.y + bounds.h / 2);
  return elements.map((el) => ({ ...el, x: el.x + dx, y: el.y + dy }));
}
