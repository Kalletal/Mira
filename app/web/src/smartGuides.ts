/**
 * Smart guides du drag groupé — PUR, testable sans DOM (REQ-01..REQ-08, EDGE-GROUP/ZOOM).
 * Même doctrine que viewport.ts / presence.ts / planGroupDrag : le module ne calcule QUE de la
 * géométrie en coordonnées monde ; la conversion du seuil écran→monde (px ÷ vp.scale) et le rendu
 * des lignes (calque DOM dans .world) restent à CanvasBoard. La vue écrit les deltas AIMANTÉS dans
 * la ref du geste (`drag.lastDx/lastDy`) : preview, broadcast WS `drag.*`, commit E02 et
 * settleFrameDrop relisent déjà cette ref — le reste du moteur de drag reste inchangé.
 * INV-2 : delta rendu entier UNE fois à la sortie ; aucun état persistant ici (les guidelines ne
 * survivent jamais au geste — REQ-04).
 */

import type { Rect } from './selection';

/** REQ-01/REQ-07 — seuil d'aimantation visuel : 8 px ÉCRAN convertis en monde par la vue
 *  (SMART_GUIDE_SNAP_PX / vp.scale) — EDGE-ZOOM : même seuil visuel à toute échelle MIN..MAX. */
export const SMART_GUIDE_SNAP_PX = 8;

/** Cible d'alignement du geste — boîte monde simple ; l'id sert à exclure les éléments DU MÊME
 *  geste des cibles (EDGE-GROUP). Aucun champ de verrou ici : REQ-05 — un voisin verrouillé reste
 *  une cible géométrique valide, sa NON-mobileté étant garantie en amont par planGroupDrag. */
export interface GuideTargetBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Guideline monde à tracer dans `.world` — axe 'v' : ligne verticale left=coord, de `from` à `to` ;
 *  axe 'h' : ligne horizontale top=coord, de `from` à `to`. Coordonnées monde brutes. */
export interface SmartGuideLine {
  axis: 'v' | 'h';
  coord: number;
  from: number;
  to: number;
}

/** Plan aimanté du geste : décalages FINAUX entiers (INV-2) + lignes à tracer ([] = aucune
 *  guideline — REQ-03 hors seuil). */
export interface SmartDragPlan {
  dx: number;
  dy: number;
  guides: SmartGuideLine[];
}

type Axis = 'x' | 'y';

/** Projection d'une boîte sur un axe : position de départ + longueur monde. */
function span(box: Rect, axis: Axis): { at: number; len: number } {
  return axis === 'x' ? { at: box.x, len: box.w } : { at: box.y, len: box.h };
}

/** Les trois lignes d'alignement candides d'une boîte sur un axe : bord début, centre, bord fin. */
function edgeValues(at: number, len: number): [number, number, number] {
  return [at, at + len / 2, at + len];
}

/** Couche gagnante sur un axe : la ligne candidate la PLUS PROCHE du delta brut (distance =
 *  |adjust|) ; à distance égale, l'alignement prime sur l'équidistance (Design Notes). */
interface AxisSnap {
  kind: 'align' | 'spacing';
  /** Décalage signé ajouté au delta brut arrondi de cet axe. */
  adjust: number;
  /** |adjust| — critère « la ligne candidate la plus proche gagne » (REQ-01..REQ-08). */
  distance: number;
  /** align : valeur exacte de la ligne partagée (bord ou centre) dans l'espace de l'axe. */
  coord?: number;
  /** spacing : milieux des deux gaps égaux, dans l'espace de l'axe. */
  gapMidpoints?: [number, number];
  /** Cibles géométriquement impliquées par le calage — sert aux spans croisés des lignes. */
  targets: GuideTargetBox[];
}

/**
 * Meilleure candidate d'aimantation sur UN axe parmi :
 * - REQ-01/REQ-02 — ALIGNEMENTS : bords L/R et centres du déplacé × bords/centres de chaque cible,
 *   à ≤ seuil monde ; la paire la plus proche du delta brut gagne (« closest wins ») ;
 * - REQ-07/08 — ÉQUIDISTANCE : pour deux cibles du même axe, la position où gap gauche == gap droit
 *   (`eqLeft = (leftEnd + rightStart − w)/2`, formule retenue dans les Design Notes) ; la distance
 *   |eqLeft − brut| équivaut à la moitié de l'écart entre les deux gaps — « équidistance ≤ seuil »
 *   au sens littéral. Le corridor doit être plus large que le déplacé après calage (jamais un
 *   calage dans le dos d'une cible). En conflit de distance, l'alignement prime.
 */
function collectAxisSnap(
  axis: Axis,
  rawStart: number,
  movingLen: number,
  pool: ReadonlyArray<GuideTargetBox>,
  thresholdWorld: number,
): AxisSnap | null {
  let best: AxisSnap | null = null;
  const consider = (candidate: AxisSnap) => {
    if (!best || candidate.distance < best.distance || (candidate.distance === best.distance && candidate.kind === 'align' && best.kind !== 'align')) {
      best = candidate;
    }
  };

  // Alignements bord/centre — REQ-01/REQ-02 : chaque bord et centre du déplacé contre chaque
  // bord, centre et bord opposé de chaque cible ; toute paire à ≤ seuil est candidate.
  const movingEdges = edgeValues(rawStart, movingLen);
  for (const target of pool) {
    const t = span(target, axis);
    const targetEdges = edgeValues(t.at, t.len);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const adjust = targetEdges[j] - movingEdges[i];
        if (Math.abs(adjust) <= thresholdWorld) consider({ kind: 'align', adjust, distance: Math.abs(adjust), coord: targetEdges[j], targets: [target] });
      }
    }
  }

  // Équidistance — REQ-07/08 : chaque PAIR de cibles du même axe ; la boîte se cale là où ses deux
  // gaps sont égaux. Paires trop étroites (corridor ≤ largeur déplacée) écartées.
  for (let i = 0; i < pool.length; i += 1) {
    for (let j = i + 1; j < pool.length; j += 1) {
      const a = span(pool[i], axis);
      const b = span(pool[j], axis);
      // Ordre gauche → droite le long de l'axe, quelle que soit l'entrée du tableau.
      const left = a.at <= b.at ? { box: pool[i], ...a } : { box: pool[j], ...b };
      const right = a.at <= b.at ? { box: pool[j], ...b } : { box: pool[i], ...a };
      const corridorHalf = (right.at - (left.at + left.len) - movingLen) / 2;
      if (corridorHalf <= 0) continue; // pas de place pour un gap gauche == gap droit > 0.
      const eqStart = (left.at + left.len + right.at - movingLen) / 2;
      const adjust = eqStart - rawStart;
      if (Math.abs(adjust) <= thresholdWorld) {
        consider({
          kind: 'spacing',
          adjust,
          distance: Math.abs(adjust),
          gapMidpoints: [(left.at + left.len + eqStart) / 2, (eqStart + movingLen + right.at) / 2],
          targets: [left.box, right.box],
        });
      }
    }
  }

  return best;
}

/** Span croisé d'une guideline : union des étendues perpendiculaires du déplacé (position FINALE)
 *  et de chaque cible impliquée — la ligne couvre les deux boîtes comme Miro. */
function crossedSpan(boxes: ReadonlyArray<Rect>, crossAxis: Axis): { from: number; to: number } {
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const box of boxes) {
    const s = span(box, crossAxis);
    from = Math.min(from, s.at);
    to = Math.max(to, s.at + s.len);
  }
  return { from, to };
}

/**
 * Plan d'aimantation du geste — point D'INJECTION unique de la story : appelé depuis
 * onElementPointerMove après le delta brut arrondi ; les dx/dy rendus sont écrits tels quels dans
 * drag.lastDx/lastDy, donc preview/broadcast/commit/settleFrameDrop suivent sans modification.
 *
 * @param unionBox   boîte UNION du geste en positions monde de DÉPART (les membres verrous n'enfont
 *                   jamais partie — planGroupDrag ; EDGE-GROUP : l'aimantation se calcule sur cette
 *                   boîte, pas élément par élément).
 * @param rawDx/rawDy delta brut écran→monde du pointeur (la vue le rondit déjà une fois ; re-rondi ici
 *                   en filet — INV-2 « positions monde entières », arrondi FINAL unique à la sortie).
 * @param targets    boîtes monde de TOUTES les cibles possibles (verrous compris — REQ-05).
 * @param thresholdWorld seuil monde = SMART_GUIDE_SNAP_PX / vp.scale (EDGE-ZOOM, calculé par la vue).
 * @param excludeIds ids du geste à écarter des cibles — jamais de cible vers soi (EDGE-GROUP).
 */
export function planSmartDrag(
  unionBox: Rect,
  rawDx: number,
  rawDy: number,
  targets: ReadonlyArray<GuideTargetBox>,
  thresholdWorld: number,
  excludeIds?: ReadonlySet<string>,
): SmartDragPlan {
  // Décalages bruts entiers (filet INV-2) puis snap indépendant par axe.
  const baseDx = Math.round(rawDx);
  const baseDy = Math.round(rawDy);
  const plan: SmartDragPlan = { dx: baseDx, dy: baseDy, guides: [] };
  // Seuil dégénéré (négatif/NaN/zéro) : jamais de calage inventé — delta brut tel quel.
  if (!(thresholdWorld > 0)) return plan;
  const pool = targets.filter((target) => !excludeIds?.has(target.id));
  if (pool.length === 0) return plan;

  // Snap indépendant par axe : alignements et équidistance collectés puis départagés par distance.
  const snappedX = collectAxisSnap('x', unionBox.x + baseDx, unionBox.w, pool, thresholdWorld);
  const snappedY = collectAxisSnap('y', unionBox.y + baseDy, unionBox.h, pool, thresholdWorld);

  // Arrondi FINAL unique du delta aimanté (l'ajout d'un adjust à mi-corridor peut produire .5).
  plan.dx = Math.round(baseDx + (snappedX?.adjust ?? 0));
  plan.dy = Math.round(baseDy + (snappedY?.adjust ?? 0));

  // Boîte déplacée FINALE — base des spans croisés des guidelines.
  const moved: Rect = { x: unionBox.x + plan.dx, y: unionBox.y + plan.dy, w: unionBox.w, h: unionBox.h };
  if (snappedX) pushGuides(plan.guides, 'v', snappedX, [moved, ...snappedX.targets]);
  if (snappedY) pushGuides(plan.guides, 'h', snappedY, [moved, ...snappedY.targets]);
  return plan;
}

/** Trace les lignes d'un snap gagnant : alignement = 1 ligne à sa coord ; équidistance = 2 lignes
 *  aux milieux des gaps égaux (Design Notes REQ-07/08). Spans croisés sur les boîtes impliquées. */
function pushGuides(guides: SmartGuideLine[], axis: 'v' | 'h', snap: AxisSnap, boxes: ReadonlyArray<Rect>) {
  const crossAxis: Axis = axis === 'v' ? 'y' : 'x';
  const crossed = crossedSpan(boxes, crossAxis);
  if (snap.kind === 'align' && snap.coord !== undefined) {
    guides.push({ axis, coord: snap.coord, from: crossed.from, to: crossed.to });
    return;
  }
  for (const midpoint of snap.gapMidpoints ?? []) {
    guides.push({ axis, coord: midpoint, from: crossed.from, to: crossed.to });
  }
}