/**
 * Menu contextuel du board (story-menu-clic-droit-parite-miro T1) — coque visuelle paritaire de la capture
 * Miro du demandeur : 16 entrées, même ordre/libellés/raccourcis/séparateurs/coches, famille `.ctx-menu`
 * DESIGN.md (réplique de `pill-floating ctx-menu` de la pilule post-it), clamp viewport près des bords.
 *
 * Décision demandeur 2026-12-14 : DEUXIÈME menu distinct du ⋮ post-it — celui-ci s'ouvre depuis les zones
 * du board hors éléments ; « Démarrer le chat au curseur », « Définir la vue de démarrage » ×2 et
 * « Souris ou pavé tactile » sont grisées pour parité structurelle (aucun équivalent Mira en v1).
 *
 * Fermeture REQ-06 : Échap OU clic/geste extérieur (pointerdown capture, hors du menu) — avec restitution
 * du focus gérée par l'appelant. Parité relevée sur vrai Miro 2026-12-14 : un CLIC sur n'importe quelle
 * ligne (action comme bascule) referme le menu immédiatement ; les coches des réglages reflètent toujours
 * l'état réel courant reçu en props (REQ-15 — jamais figées).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

/** Réglages à coche du groupe « paramètres canvas » — adossés aux préférences persistées par board. */
export interface BoardCtxSettings {
  /** Afficher le quadrillage (défaut true comme Miro au relevé). */
  grid: boolean;
  /** Afficher les commentaires du tableau (défaut true). */
  comments: boolean;
  /** Aligner sur le quadrillage (défaut false — relevé ✗). */
  snap: boolean;
  /** Clipser les objets (défaut true ✓ au relevé). */
  clip: boolean;
  /** Afficher la taille de l'objet (défaut false ✗ au relevé). */
  showSize: boolean;
  /** Suggérer une taille d'objet (défaut true ✓ au relevé). */
  suggestSize: boolean;
}

export type BoardCtxToggleKey = keyof BoardCtxSettings;

/** Ids des entrées action (les bascules passent par onToggle avec leur clé de réglage). */
export type BoardCtxActionId = 'paste' | 'unlock-all' | 'add-text' | 'add-sticky' | 'add-comment' | 'fit-all';

/** Ligne d'action : `id` absent ⟺ ligne purement visuelle GRISÉE (parité structurelle, jamais câblée). */
interface CtxRow {
  kind: 'action'; id?: BoardCtxActionId; label: string; shortcut?: string;
}
interface CtxToggleRow {
  kind: 'toggle'; key: BoardCtxToggleKey; label: string; shortcut?: string;
}
/** Séparateur de groupe (relevé DOM Miro 2026-12-14 : quatre traits, positions reproduites). */
interface CtxSep { kind: 'sep' }

type CtxRowModel = CtxRow | CtxToggleRow | CtxSep;

/** REGISTRE PUR des seize lignes dans l'ordre exact relevé sur vrai Miro (board Daily DEP, 2026-12-14) :
 *  ordre, libellés FR verbatim, rappels de raccourcis et quatre séparateurs. Aucune ligne IA/Marketplace
 *  (Never du plan). Les entrées sans équivalent Mira en v1 sont grisées (décision demandeur). */
export const BOARD_CTX_ROWS: readonly CtxRowModel[] = [
  { kind: 'action', id: 'paste', label: 'Coller', shortcut: 'Ctrl + V' },
  { kind: 'action', id: 'unlock-all', label: 'Déverrouiller tout' },
  { kind: 'sep' },
  { kind: 'action', id: 'add-text', label: 'Ajouter du texte' },
  { kind: 'action', id: 'add-sticky', label: 'Ajouter un pense-bête' },
  { kind: 'action', id: 'add-comment', label: 'Ajouter un commentaire' },
  // Grisée (decision demandeur) : à activer quand epic-temps-real-equipe apportera les cursors.
  { kind: 'action', label: 'Démarrer le chat du curseur', shortcut: '/' },
  { kind: 'sep' },
  // Grisées (decision demandeur) : pas de vue de démarrage en v1.
  { kind: 'action', label: 'Définir la vue de démarrage' },
  { kind: 'action', label: 'Définir la vue actuelle comme vue de démarrage' },
  { kind: 'sep' },
  { kind: 'toggle', key: 'grid', label: 'Afficher le quadrillage', shortcut: 'G' },
  { kind: 'toggle', key: 'comments', label: 'Afficher les commentaires du tableau', shortcut: 'maj. + C' },
  { kind: 'toggle', key: 'snap', label: 'Aligner sur le quadrillage' },
  { kind: 'toggle', key: 'clip', label: 'Clipser les objets' },
  { kind: 'toggle', key: 'showSize', label: 'Afficher la taille de l’objet' },
  { kind: 'toggle', key: 'suggestSize', label: 'Suggérer une taille d’objet' },
  { kind: 'sep' }, // séparateur 4 — relevé DOM Miro : trait au-dessus de « Souris ou pavé tactile ».
  // Grisée (decision demandeur) : parité structurelle, sous-menu non câblé en v1.
  { kind: 'action', label: 'Souris ou pavé tactile' },
  { kind: 'action', id: 'fit-all', label: 'Tout afficher', shortcut: 'Alt + 1' },
];

/** Marge de clamp viewport (px) — le menu reste entièrement dans le conteneur près des bords (REQ-05). */
const CTX_EDGE_PAD = 8;
/** Padding vertical interne du menu (6 px haut + 6 px bas, coque .ctx-menu) — déduit du cap de hauteur
 *  pour que la zone DÉFILANTE mesure exactement la place restante. */
const MENU_PADDING_V_PX = 12;

export interface BoardContextMenuProps {
  /** Ancrage écran du clic droit, en px RELATIFS au .canvas-container parent. */
  left: number;
  top: number;
  settings: BoardCtxSettings;
  /** Presse-papiers de session non vide — sinon « Coller » part grisé (REQ-09 : jamais d'action silencieuse). */
  canPaste: boolean;
  onAction: (id: BoardCtxActionId) => void;
  onToggle: (key: BoardCtxToggleKey) => void;
  onClose: () => void;
}

export function BoardContextMenu({ left, top, settings, canPaste, onAction, onToggle, onClose }: BoardContextMenuProps) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  /** Wrapper défilant interne — reçoit le cap max-height en peinture directe (doctrine paintCtxPlacement). */
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // Refs fraîches pour les listeners fenêtre montés une seule fois (le parent re-render souvent).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  /** Clamp viewport : mesurer puis peindre left/top directement — même doctrine peinture que la pilule.
   *  REQ-05 : cap de hauteur AUSSI — sur vue basse le menu complet (~750 px) dépasse le conteneur dont
   *  l'overflow:hidden rognerait les lignes basses (inatteignables) ; au-delà du cap, la zone défilante
   *  prend overflowY:auto et chaque ligne reste atteignable. */
  useLayoutEffect(() => {
    const node = nodeRef.current;
    const container = node?.parentElement; // monté ENFANT direct de .canvas-container (position:relative).
    if (!node || !container) return;
    const scrollNode = scrollRef.current;
    const mw = node.offsetWidth;
    const mh = node.offsetHeight;

    const availableH = container.clientHeight - 2 * CTX_EDGE_PAD;
    const shownH = Math.min(mh, availableH); // hauteur réellement affichée après cap — sert au clamp vertical.

    if (scrollNode) { scrollNode.style.maxHeight = ''; scrollNode.style.overflowY = ''; }
    const maxLeft = Math.max(CTX_EDGE_PAD, container.clientWidth - CTX_EDGE_PAD - mw);
    const maxTop = Math.max(CTX_EDGE_PAD, container.clientHeight - CTX_EDGE_PAD - shownH);
    node.style.left = `${Math.min(Math.max(left, CTX_EDGE_PAD), maxLeft)}px`;
    node.style.top = `${Math.min(Math.max(top, CTX_EDGE_PAD), maxTop)}px`;

    if (mh > availableH && scrollNode) {
      // Cap sur le wrapper de scroll : padding interne déduit — les lignes basses restent atteignables.
      scrollNode.style.maxHeight = `${Math.max(120, Math.floor(availableH - MENU_PADDING_V_PX))}px`;
      scrollNode.style.overflowY = 'auto';
    }
  }, [left, top]);

  /** REQ-06 — Échap (capture : passe avant le dispatcher clavier global → une seule couche par appui) et
   *  clic/geste extérieur. Le pointerdown capture ne bloque PAS les gestes canvas : un droit glissé garde
   *  son pan (le menu se ferme au pressé, comme Miro qui remplace/referme l'ancien). */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
    };
    const onPointerDown = (event: PointerEvent | MouseEvent) => {
      if (!nodeRef.current?.contains(event.target as Node)) closeRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, []);

  const runAction = (id: BoardCtxActionId) => { onClose(); onAction(id); };
  const runToggle = (key: BoardCtxToggleKey) => { onClose(); onToggle(key); };

  // stopPropagation sur le RACINE : sans cela le pointerdown d'un clic sur une ligne remonte jusqu'à
  // .canvas-container, qui ouvre un geste marquee avec capture pointeur — la capture REDIRIGE le click
  // suivant vers le conteneur et l'onClick de la ligne ne se déclenche jamais (même recette que les
  // épingles/pilules existantes : stopPropagation sur chaque couche interactive).
  return (
    <div
      ref={nodeRef}
      className="pill-floating ctx-menu board-ctx"
      role="menu"
      aria-label="Menu du tableau"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div ref={scrollRef} className="board-ctx-scroll">
        {BOARD_CTX_ROWS.map((row, index) => {
          if (row.kind === 'sep') return <div key={`sep-${index}`} className="board-ctx-sep" role="separator" />;
          if (row.kind === 'toggle') {
            const checked = settings[row.key];
            return (
              <button
                key={row.key}
                type="button"
                role="menuitemcheckbox"
                aria-checked={checked}
                className="ctx-item board-ctx-item"
                data-board-ctx-toggle={row.key}
                onClick={() => runToggle(row.key)}
              >
                <span className={`board-ctx-check${checked ? ' on' : ''}`} aria-hidden="true">
                  {checked && (
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8.5 L6.5 12 L13 4.5" />
                    </svg>
                  )}
                </span>
                <span className="ctx-label">{row.label}</span>
                {row.shortcut && <span className="ctx-shortcut">{row.shortcut}</span>}
              </button>
            );
          }
          // REQ-09 — presse-papiers de session vide : « Coller » part GRISÉ (état conforme au relevé,
          // jamais d'action silencieuse ni de plantage). Ligne sans id ⟺ grisée structurelle.
          // Épingles masquées (« Afficher les commentaires du tableau » OFF) : « Ajouter un commentaire »
          // est GRISÉ — ouvrir le composeur publicerait un fil invisible sans garde (revue REQ-16).
          const disabled = !row.id
            || (row.id === 'paste' && !canPaste)
            || (row.id === 'add-comment' && !settings.comments);
          return (
            <button
              key={`${index}-${row.label}`}
              type="button"
              role="menuitem"
              className="ctx-item board-ctx-item"
              disabled={disabled} /* grisée : disabled natif, jamais focusable — convention .ctx-item:disabled */
              data-board-ctx-action={row.id ?? undefined}
              onClick={() => { if (row.id && !disabled) runAction(row.id); }}
            >
              {/* Colonne de coche vide pour aligner les libellés comme la capture (✓ Miro). */}
              <span className="board-ctx-check" aria-hidden="true" />
              <span className="ctx-label">{row.label}</span>
              {row.shortcut && <span className="ctx-shortcut">{row.shortcut}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
