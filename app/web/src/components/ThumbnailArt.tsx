import type { Board } from '../api';
import { THUMB_VIEWBOX, thumbnailShapes, type ThumbElement } from '../boardThumbArt';
import { TILE_BG_TOKENS, tileArtFor } from '../tileArt';

/**
 * story-vignettes-personnalisees-miro — rendu de la vignette « zone » (REQ-03) : les éléments du
 * board redessinés SCHÉMATIQUEMENT par le module pur boardThumbArt (décision demandeur 2026-12-11,
 * option a). Partagé entre la tuile des récents et la miniature de la puce barre. La zone reste un
 * CARRÉ : le SVG se centre en contain dans sa boîte — aucun recadrage vers le 16/9 (jamais).
 */

type Zone = Extract<NonNullable<Board['thumbnail']>, { kind: 'zone' }>;

export function ZoneThumbArt({ boardId, zone, elements }: { boardId: string; zone: Zone; elements: ReadonlyArray<ThumbElement> }) {
  const shapes = thumbnailShapes(elements, zone);
  // Fond pastel déterministe assorti à l'illustration par défaut du même board — continuité visuelle.
  const art = tileArtFor(boardId);
  return (
    <svg className="tile-thumb-zone" viewBox={`0 0 ${THUMB_VIEWBOX} ${THUMB_VIEWBOX}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect width={THUMB_VIEWBOX} height={THUMB_VIEWBOX} fill={`var(--tile-art-${TILE_BG_TOKENS[art.paletteIndex]})`} />
      {shapes.map((shape, index) => {
        if (shape.kind === 'ellipse') {
          return <ellipse key={index} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={shape.fill} />;
        }
        if (shape.kind === 'image') {
          // Étirement dans la portion intersectée — schématique assumé, pas de clipping par source.
          return <image key={index} href={shape.href} x={shape.x} y={shape.y} width={shape.w} height={shape.h} preserveAspectRatio="none" />;
        }
        if (shape.kind === 'text') {
          return (
            <text key={index} x={shape.x} y={shape.y} fill={shape.color} fontSize={shape.fontSize} fontFamily="'Inter', system-ui, sans-serif">
              {shape.text}
            </text>
          );
        }
        return <rect key={index} x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill={shape.fill} />;
      })}
    </svg>
  );
}

/** Puce sobre SANS vignette active (contrat #etats-microcopy) : sourire FIL {colors.ink-muted}, jamais vide. */
export function ThumbChipPlaceholder() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" />
      <path d="M5.4 9.2c.7 1 1.6 1.5 2.6 1.5s1.9-.5 2.6-1.5" strokeLinecap="round" />
    </svg>
  );
}