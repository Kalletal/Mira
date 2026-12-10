import { useEffect, useRef, useState } from 'react';
import type { SVGProps } from 'react';

/**
 * Widget zoom flottant bottom-right du board (S5, REQ-13/REQ-14) : ajuster-au-contenu · − ·
 * pourcentage cliquable avec menu ▾ (25/50/100/200/400) · + · zoom sur la sélection.
 * Le pourcentage est un CONTRÔLE, pas une étiquette grise muette (DESIGN.md « Contrôles de zoom » —
 * le texte muet du header est proscrit). Les cadrages sont calculés côté board via les helpers purs
 * de viewport.ts (`zoomAt` centré + `fitToBoxes`) ; ce composant n'émet que des intentions.
 */

interface Props {
  /** Pourcentage affiché (arrondi) — mis à jour par le board après chaque cadrage. */
  zoomPercent: number;
  /** Au moins un élément chargé : l'ajustement-au-contenu n'a quoi cadrer qu'au-delà de cela. */
  hasElements: boolean;
  /** Sélection non vide (matrice REQ-14) : le zoom sur la sélection en dépend. */
  hasSelection: boolean;
  onZoomOut(): void;
  onZoomIn(): void;
  /** Preset du menu % — facteur de scale cible (0,25…4), borné côté board par clampScale. */
  onPreset(scale: number): void;
  /** Ajuster-au-contenu : cadre la boîte englobante de TOUS les éléments (REQ-14). */
  onFitContent(): void;
  /** Zoom sur la sélection : cadre l'union des boîtes de la sélection courante (REQ-14). */
  onZoomToSelection(): void;
}

/** Presets du menu % — REQ-13 gelé : 25/50/100/200/400, bornes clamps MIN/MAX_SCALE comprises. */
const PRESETS = [0.25, 0.5, 1, 2, 4];

/** Libellés Voice and Tone des infobulles d'entrées inactives — état légitime, pas « bientôt » :
 *  on nomme la condition qui les réactive (doctrine refus jamais muets, adapté au chrome). */
const FIT_DISABLED_HINT = 'Ajuster au contenu — ajoute du contenu au tableau pour cadrer.';
const SELECTION_DISABLED_HINT = 'Zoom sur la sélection — sélectionne des éléments d\'abord.';

/** Icônes outline inline 20 px `stroke: currentColor` — même système que la tool-rail S4 (DESIGN.md :
 *  « les icônes sont un système », aucun emoji ni glyphe bricolé). */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}
const IconMinus = () => <svg {...iconProps()}><path d="M5 12 H19" /></svg>;
const IconPlus = () => <svg {...iconProps()}><path d="M12 5 V19 M5 12 H19" /></svg>;
/** Ajuster-au-contenu : quatre coins de cadre — geste « contenu plein écran ». */
const IconFitContent = () => <svg {...iconProps()}><path d="M4 9 V4 h5" /><path d="M20 9 V4 h-5" /><path d="M4 15 v5 h5" /><path d="M20 15 v5 h-5" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></svg>;
/** Zoom sur la sélection : équerres de cadre + contenu — le selection-frame Miro-like. */
const IconZoomSelection = () => <svg {...iconProps()}><path d="M4 7 V4 h3 M20 7 V4 h-3 M4 17 v3 h3 M20 17 v3 h-3" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></svg>;
const IconChevron = () => <svg {...iconProps()}><path d="M6 9.5 L12 15.5 L18 9.5" /></svg>;

/**
 * Pilule flottante ancrée bas-droite (miroir de l'ancrage .tool-rail S4 — z-index 45 comme le
 * chrome). Le menu % suit le pattern reveal S3/S4 : scrim clic-hors + écouteur window EN CAPTURE,
 * Échap ferme UNE couche avec restitution du focus au déclencheur %, pas de confinement Tab.
 */
export function ZoomWidget({ zoomPercent, hasElements, hasSelection, onZoomOut, onZoomIn, onPreset, onFitContent, onZoomToSelection }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const percentTriggerRef = useRef<HTMLButtonElement | null>(null);

  function closeMenu(restoreFocus = false) {
    if (restoreFocus && menuOpen) percentTriggerRef.current?.focus();
    setMenuOpen(false);
  }

  /** Confinement clavier tant que le menu est ouvert — écouteur EN CAPTURE sur window (pattern
   *  NavDrawer S2 / menu ⋮ S3 / popovers rail S4) : Échap referme UNE couche sans déclencher la
   *  cascade canvas, les autres touches ne traversent pas vers le board derrière. */
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu(true);
      }
      // Menu non modal volontairement : pas de confinement Tab (precedent menu ⋮ S3).
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div className="pill-floating zoom-widget" role="toolbar" aria-label="Zoom du board" data-zoom-widget>
      {/* Ajuster-au-contenu — désactivé sans élément (décision demandeur 2026-12-10 : jamais de
          « reset » muet ; l'infobulle nomme la condition). Le span enveloppe porte le title : un
          bouton disabled ne survole pas de tooltip fiablement seul (precedent entrées S4). */}
      <span title={hasElements ? 'Ajuster au contenu' : FIT_DISABLED_HINT}>
        <button type="button" data-zoom-widget aria-label="Ajuster au contenu" disabled={!hasElements} onClick={onFitContent}>
          <IconFitContent />
        </button>
      </span>

      {/* Pas − / + — ×/÷ 1,25 centré sur le viewport visible, borné 25–400 % côté board (REQ-13). */}
      <span title="Dézoomer">
        <button type="button" data-zoom-widget aria-label="Dézoomer" onClick={onZoomOut}>
          <IconMinus />
        </button>
      </span>

      {/* Pourcentage = contrôle (pas une étiquette) : clic ouvre le menu des presets 25…400 %. */}
      <button
        type="button"
        data-zoom-widget
        className="zoom-percent"
        ref={percentTriggerRef}
        title="Niveau de zoom"
        aria-label={`Zoom ${zoomPercent} % — ouvrir le menu des niveaux`}
        aria-expanded={menuOpen}
        // focus() explicite : restitution fiable du déclencheur au clic souris Safari/Firefox mac
        // (même sort que le menu ⋮ S3 et les popovers rail S4).
        onClick={(e) => { e.currentTarget.focus(); setMenuOpen((open) => !open); }}
      >
        {zoomPercent} % <IconChevron />
      </button>

      <span title="Zoomer">
        <button type="button" data-zoom-widget aria-label="Zoomer" onClick={onZoomIn}>
          <IconPlus />
        </button>
      </span>

      {/* Zoom sur la sélection — jamais muet : désactivé sans sélection (matrice REQ-14). */}
      <span title={hasSelection ? 'Zoom sur la sélection' : SELECTION_DISABLED_HINT}>
        <button type="button" data-zoom-widget aria-label="Zoom sur la sélection" disabled={!hasSelection} onClick={onZoomToSelection}>
          <IconZoomSelection />
        </button>
      </span>

      {/* Annonce du pourcentage aux lecteurs d'écran — le span aria-live du header E02 est transporté
          ici (Accessibility Floor EXPERIENCE.md) : chaque cadrage est annoncé poliment. */}
      <span className="sr-only" role="status" aria-live="polite">Zoom {zoomPercent} %</span>

      {/* Menu des presets — même mécanique que le menu ⋮ S3 / popovers rail S4 : scrim clic-hors,
          Échap rend le focus au déclencheur %. */}
      {menuOpen && <div className="zoom-menu-scrim" aria-hidden="true" onClick={() => closeMenu(true)} />}
      {menuOpen && (
        <div className="pill-floating zoom-menu" role="group" aria-label="Niveaux de zoom">
          {PRESETS.map((preset) => (
            // Fermeture avec restitution du focus au déclencheur % comme Échap/clic-hors :
            // sinon le bouton présélectionné se démonte sous le focus, qui retombe sur body et
            // un Espace suivant armerait le pan canvas (même justification que closeTitleEdit S3,
            // finding revue quick S5).
            <button key={preset} type="button" data-zoom-widget onClick={() => { onPreset(preset); closeMenu(true); }}>
              {Math.round(preset * 100)} %
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
