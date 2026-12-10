# Prompt relecteur — Quick lens (story 5, epic-refonte-ux-mira)

> Session autonome : ce prompt se passe dans une session séparée (idéalement un autre LLM),
> sans contexte partagé. Tous les fichiers référencés sont inclus en dessous ; aucune lecture
> de fichier n'est nécessaire. Colle l'intégralité du bloc ci-dessous au relecteur, puis
> rapporte sa réponse telle quelle à la session bmad-build d'origine.

**Instruction du relecteur (lentille Quick, verbatim — les chemins cités correspondent aux
sections « § FICHIER — » et « § DIFF SOUS REVUE » de ce document) :**

Read the plan below (§ FICHIER — plan story-le-widget-zoom…-plan.md) — the plan holding the
acceptance criteria and intent — and the files its frontmatter `context:` lists (sections §
FICHIER : EXPERIENCE.md, DESIGN.md, CanvasBoard.tsx post-change, viewport.ts post-change ; les
fichiers créés/touchés par le diff — ZoomWidget.tsx, styles.css, manual-tests.md,
viewport.test.ts — figurent dans la section DIFF). Agent instruction files (AGENTS.md, CLAUDE.md)
were checked at the repository root and in every touched directory: none exist. Then read the
unified diff at § DIFF SOUS REVUE — it is the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria
(citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes
wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only
— no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do
not invoke any skill, and do not spawn subagents of your own — you are the reviewer.

---

## § FICHIER — plan story-le-widget-zoom-bottom-right-pilote-le-viewport-sans-regresse-plan.md

---
title: 'Le widget zoom bottom-right pilote le viewport sans régresser la molette gelée'
type: feature
ticket: '5'
created: '2026-12-10'
status: in-review
baseline_revision: f338fb1d2ebd78f1e8b820128728476a7cacee94
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Contrôles zoom L61, Accessibility Floor L91–L93)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (pill-floating L68–74, spec widget L161, Don't « zoom muet » L178)
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/viewport.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-13, REQ-14 · INV-1 · OKR-2

**Problem:** Le board n'expose le zoom que via la molette et un label muet « Zoom % » non contrôlable dans le header — les cadrages Miro-like (− / +, menu de pourcentages, ajuster-au-contenu, zoom sur la sélection) sont absents alors que DESIGN.md L178 proscrit le texte muet.

**Approach:** Une pilule flottante bottom-right (tokens `pill-floating` + boutons icônes 40 px comme la tool-rail) pilote le viewport existant via les helpers purs de `viewport.ts` ; le label « Zoom % » du header est remplacé par le widget, sans toucher au moteur molette gelé (INV-1).

**Décisions d'intention (2026-12-10, demandeur : « choisis le comportement idéal en restant conforme à Miro ») :**
- **Pas de − / + = multiplicatif ×/÷ 1,25 centré sur le viewport visible**, borné par MIN/MAX_SCALE — les spines ne fixent pas le pas ; Miro traite ± comme un ajustement progressif du niveau (presets atteints via le menu %, cf. help.miro.com « Toolbars » + community.miro.com : ± = changement de pourcentage gradual, clic sur % = 100 %). Les presets 25/50/100/200/400 restent dans le menu ▾ conforme au REQ-13 gelé.
- **« Ajuster-au-contenu » désactivé (`disabled`) quand aucun élément n'existe** — Miro ne documente pas ce cas ; l'alternative « reset muet » heurterait la règle maison « jamais d'échec muet », et le disabled symétrise avec l'entrée « zoom sur la sélection » du REQ-14.

## Boundaries & Constraints

**Always:** INV-1 — coordonnées monde et zoom molette au pointeur 25–400 % intacts (fonctions `zoomAt`/`wheelFactor`/gestion wheel inchangées, tests ZOM/PAN verts) ; refus nommés INV-2 non concernés (aucun appel réseau dans ce change).

**Never:** Ne pas modifier le handler wheel ni les maths du moteur (`viewport.ts` : ajouts purs à côté, aucune fonction existante retouchée) ; aucun travail serveur ; pas de payloads E03/E04/undo — le widget est un consommateur d'état existant (`selectedIds`, éléments chargés).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-13 | Menu % : preset | Clic sur 25/50/100/200/400 du menu ▾ | Viewport applique le preset, centré sur le centre du viewport visible, borné par `clampScale` ; % affiché mis à jour | Aucune erreur attendue |
| REQ-13 | Pas − / + multiplicatif | Clic + : cible = scale × 1,25 ; clic − : ÷ 1,25 — via `zoomAt(vp, centre du viewport, cible)` | Cadrage centré viewport, borné par MIN/MAX_SCALE ; annonce live mise à jour | À une borne (400 % ou 25 %) le clamp absorbe le clic sans état corrompu |
| INV-1 | Non-régression molette | Molette au pointeur sur canvas | Zoom/pan inchangés — suite de tests ZOM/PAN existante verte sans modification | Échec des tests = bloquant |
| REQ-14 | Ajuster-au-contenu avec éléments | Clic ajuster, ≥ 1 élément visible | Viewport cadre la boîte englobante de TOUS les éléments (marge de sécurité incluse), scale clampé 25–400 % ; cadrage appliqué même quand le contenu tient déjà dans le viewport (centrage + ajustement) | Board vide : entrée `disabled` (décision du jour) — aucun clic possible, pas d'action muette |
| REQ-14 | Ajuster-au-contenu sur board vide | Aucun élément chargé/affiché | Entrée désactivée (`disabled` natif), infobulle convenable Voice and Tone | Aucune action déclenchable |
| REQ-14 | Zoom sur la sélection multi | Clic avec N éléments sélectionnés | Viewport cadre l'union des boîtes des N éléments, scale clampé | Jamais muet — entrée inactive si aucune sélection (ligne suivante) |
| REQ-14 | Pas de sélection | Clic « zoom sur la sélection » sans sélection | Impossible : entrée désactivée (`disabled`, état grisées « bientôt » du chrome non applicable — ici disabled natif + infobulle convenue Voice and Tone) | Aucune erreur possible |
| REQ-13/14 | Menu ouvert, Échap / clic-hors | Popover % ouvert | Fermeture UNE couche (pattern window-capture S3/S4), focus restitué au déclencheur %, canvas intact derrière | Aucune erreur attendue |

</frozen-after-approval>

## Code Map

- `app/web/src/viewport.ts` -- module pur gelé côté moteur : `Viewport{scale,x,y}`, `MIN_SCALE=0.25`/`MAX_SCALE=4`, `clampScale`, `zoomAt(vp,pointer,target)`, `pan`, `toWorld/toScreen`. **Aucun helper fit/bounds** — à ajouter (pur). NE PAS toucher aux fonctions existantes (INV-1).
- `app/web/src/views/CanvasBoard.tsx` -- état viewport `vpRef` L86 ; `applyViewport` L224–L238 (transform GPU + grille, `setZoomPercent` L237) ; wheel non-passif L351–L365 (INTACT — Never) ; `elementWorldBox` ~L369–L377 (boîte monde avec fallback DOM pour `w/h=null`) — réutiliser tel quel pour le fit ; `selectedIds: ReadonlySet<string>` L82 ; label muet à retirer : `<span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>` **L799** (proscrit DESIGN.md L178).
- `app/web/src/api.ts` -- `BoardElement { x, y, w: number|null, h: number|null }` — le fallback DOM d'`elementWorldBox` absorbe les nulls.
- `app/web/src/styles.css` -- pattern S4 `.tool-rail`/`.rail-popover` + precedent S3 `.board-menu(-scrim)` : popover ancré au widget, scrim clic-hors ; tokens pill-floating (padding `--spacing-2/--spacing-3`, `{rounded.xl}` via classe existante) ; z-index 45 comme chrome.
- `app/web/src/components/ToolRail.tsx` -- precedent de composant rail/popover (refs déclencheurs, `closePopover(restoreFocus)`, confinement keydown capture) à répliquer pour le menu %.
- `app/web/tests/viewport.test.ts` -- harnais node --test + tsx existant (`npm test`) : cas du nouveau helper de fit à ajouter ici.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` L61/L75–79/L161, `EXPERIENCE.md` L61/L91–93 -- spec widget + plancher accessibilité (aria-live, focus {colors.primary}, restitution menu).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/viewport.ts` -- ajouter un helper pur de cadrage (`fitToBoxes(viewport-independent): Viewport|null` — boîte englobante + marge de sécurité → scale/x/y clampés 25–400 %) -- aucun code de calcul hors module testable (INV-1).
- [x] `app/web/tests/viewport.test.ts` -- cas unitaires du fit : cadre l'union, clamp aux bornes, contenu unique, liste vide (comportement OQ-2) -- matrice I/O couverte mécaniquement.
- [x] `app/web/src/components/ZoomWidget.tsx` -- nouveau composant : pilule flottante bas-droite `[ajuster-au-contenu][−][% ▾ menu 25/50/100/200/400][+][zoom-sur-la-sélection]`, popover % en pattern S3/S4 (confinement capture + focus restitué Échap/clic-hors), `disabled` natif sans sélection -- REQ-13/REQ-14.
- [x] `app/web/src/views/CanvasBoard.tsx` -- monter `<ZoomWidget>` ; retirer le span « Zoom % » L799 en conservant l'annonce `aria-live="polite"` du pourcentage sur le widget (Accessibility Floor) ; brancher les boîtes éléments (`elementWorldBox`) et la taille du conteneur -- INV-1 : rien d'autre ne bouge.
- [x] `app/web/src/styles.css` -- bloc `.zoom-widget` ancré bas-droite (ancrage miroir de `.tool-rail`, z-index 45) + styles popover/scrim réutilisant les conventions S3/S4 -- REQ-01 tokens.
- [x] `app/docs/manual-tests.md` -- section ZOOM-1..ZOOM-6 + « Résultat attendu récapitulatif (S5) » -- doctrine checks manuels S1–S4.

**Acceptance Criteria:**
- REQ-13: WHEN l'utilisateur clique −, + ou un preset du menu %, le board shall appliquer le cadrage borné 25–400 % sans re-layout et la molette au pointeur shall rester inchangée (tests ZOM/PAN verts).
- OKR-2: WHEN un membre recopie une semaine réelle, les cadrages zoom quotidiens ( presets, ajuster-au-contenu, zoom sur sélection ) shall être faisables depuis le widget sans retour à Miro.

## Implementation Notes

- 2026-12-10 — implémenté : `fitToBoxes` + `WorldBox` + `FIT_MARGIN_RATIO=0.08` ajoutés à côté des fonctions moteur (aucune existante retouchée) ; composant `ZoomWidget.tsx` (icônes outline 20 px comme S4, menu % pattern reveal S3/S4 avec scrim + écouteur capture et restitution du focus au déclencheur %) ; montage dans `CanvasBoard` après `<ToolRail>`, handlers `applyZoomTarget` (± / presets via `zoomAt(vp, centre, cible)`) et `applyFit` (fitToBoxes sur les boîtes `elementWorldBox`) ; label muet « Zoom % » retiré du header, annonce `aria-live="polite"` transportée en `sr-only` dans le widget ; bloc CSS `.zoom-widget/.zoom-menu(-scrim)` ancré bas-droite z-index 45, boutons exclus du habillage générique via `[data-zoom-widget]`.
- Audit matrice I/O → couverture de tests (suite 2026-12-10, `npm test` = 68/68 vertes) :
  - REQ-13 preset / pas ± / clamp aux bornes → unitaires « ZOOM-±/% » (centrage via zoomAt au centre + absorption des bornes sans état corrompu).
  - INV-1 non-régression molette → suite ZOM/PAN existante inchangée et verte.
  - REQ-14 fit avec éléments / contenu unique déjà visible / union multi-sélection / clamps → unitaires « ZOOM-fit » (union centrée + marge, agrandissement au-delà de 100 %, bornes MIN/MAX).
  - REQ-14 board vide / pas de sélection → contrat `null` d'`fitToBoxes` unitaire (« liste vide ou boîtes dégénérées », OQ-2) ; le rendu DOM « disabled natif + infobulle » n'a pas de harnais composant dans ce dépôt (precedent S3/S4 : mêmes états couverts par les checks manuels ZOOM-4.3/ZOOM-5.2 documentés).
  - Menu ouvert Échap/clic-hors UNE couche avec focus restitué → pattern identique au menu ⋮ S3 et aux popovers rail S4 déjà revus ; check manuel ZOOM-3.3.
- Vérification : `cd app && npm test` → 68 pass / 0 fail (dont les 5 nouveaux cas S5) ; `npm run build` (typecheck + esbuild web) → sans erreur.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Aucun nouveau moteur** : presets et ± passent par `zoomAt(vp, centre du viewport visible, cible)` — le point monde sous le centre reste fixe ; seul le fit ajoute un helper pur à `viewport.ts`, consommé comme `applyViewport(fit(...))`.
- **Menu % = reveal pattern S3/S4** : refs déclencheur + `closePopover(true)` sur scrim et Échap, écouteur window EN CAPTURE ; pas de confinement Tab (precedent explicite).
- **« Zoom % » header remplacé, annonce préservée** : DESIGN.md L178 proscrit le texte muet non contrôlable ; le `aria-live="polite"` existant est transporté sur le pourcentage du widget pour les lecteurs d'écran (EXPERIENCE.md Accessibility Floor).
- **Fit avec marge de sécurité** (~8 % du viewport, jeton spacing) et jamais au-delà de `MAX_SCALE` ni en dessous de `MIN_SCALE`.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète + nouveaux cas fit verts, ZOM/PAN intacts
- `cd app && npm run build` -- expected: typecheck + build web sans erreur
---

## § FICHIER — app/web/src/viewport.ts (post-change)

```ts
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
```

---

## § FICHIER — app/web/src/views/CanvasBoard.tsx (post-change, intégral)

```tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { NavDrawer } from '../components/NavDrawer';
import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
import { ZoomWidget } from '../components/ZoomWidget';
import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
}

// S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
// persistant — jamais consommé au posage (REQ-10).

/** Palette texte/forme — Miro-like : encre + six couleurs. */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

/** Image posée sans dimensions connues : boîte par défaut. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid

/** Entrée d'un drag groupé : alias du type pur partagé avec la persistance testable (selection.ts). */
type DragEntry = CommitEntry;

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  entries: DragEntry[];
  /** Toast nommé des verrous laissés en place — différé au premier mouvement confirmé
   *  (revue ADV-1) : un clic sans déplacement ne doit produire aucun bruit. */
  lockNote: string | null;
  warned: boolean;
  /** Décalage monde courant — source fiable au relâcher, y compris après un
   *  pointercancel (F4 : pas de lecture dans la closure React). */
  lastDx: number;
  lastDy: number;
}

/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
 *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
interface MarqueeState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
  moved: boolean;
}

/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
const MARQUEE_THRESHOLD_PX = 4;

/** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
function fitTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = 'auto';
  node.style.height = `${node.scrollHeight}px`;
}

/**
 * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
 * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
 * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
 * une div absolue en coordonnées monde.
 */
export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  /** Pan actif (bouton central ou Espace maintenu) — logique PAN-1 préservée. */
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const groupDragRef = useRef<GroupDragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [dragging, setDragging] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
  }

  // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const boardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const titleButtonRef = useRef<HTMLButtonElement | null>(null);
  /** Verrou anti double-Entrée : un seul PATCH de renommage en vol à la fois (revue quick S3). */
  const renameInFlightRef = useRef(false);

  function startTitleEdit() {
    if (!board) return;
    setBoardMenuOpen(false); // « Renommer » choisi dans le menu : il se referme avant l'édition.
    setTitleDraft(board.name);
    setTitleEditing(true);
  }

  /** Fermeture de l'édition avec focus rendu au bouton titre — sinon il tombe sur body et un Espace
   *  suivant armerait le pan canvas (revue quick S3). */
  function closeTitleEdit() {
    setTitleEditing(false);
    requestAnimationFrame(() => titleButtonRef.current?.focus());
  }

  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
  async function commitTitleEdit() {
    if (!board || renameInFlightRef.current) return; // pas de PATCH concurrent pendant un vol en cours.
    const next = titleDraft.trim();
    if (!next) {
      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
      // (comme la création E01 — « Le nom du board est requis »).
      showToast('Le nom du board est requis.');
      return;
    }
    if (next === board.name) {
      closeTitleEdit(); // rien à persister : pas de PATCH inutile (ni d'échec réseau sur un no-op).
      return;
    }
    renameInFlightRef.current = true;
    try {
      const renamed = await api.renameBoard(board.id, next);
      setBoard(renamed);
      closeTitleEdit();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
    } finally {
      renameInFlightRef.current = false;
    }
  }

  function closeBoardMenu(restoreFocus = false) {
    setBoardMenuOpen(false);
    if (restoreFocus) boardMenuTriggerRef.current?.focus();
  }

  /** Confinement clavier du chrome tant qu'une couche est ouverte — écouteur EN CAPTURE sur window,
   *  pas sur le <header> : la version React ne couvrait pas Échap dès que le focus sortait de la pilule
   *  (revue quick S3, pattern NavDrawer). Une seule couche se ferme par appui Échap (menu d'abord),
   *  avec restitution du focus au déclencheur ⋮ (REQ-08) ; tant que le menu est ouvert, toute autre
   *  touche est contenue — Suppr / Ctrl+A ne traversent pas vers le canvas derrière lui. */
  useEffect(() => {
    if (!titleEditing && !boardMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // avant la cascade « clear-selection » du listener window.
        event.preventDefault();
        if (boardMenuOpen) closeBoardMenu(true);
        else closeTitleEdit(); // annulation sans appel serveur — nom affiché inchangé.
        return;
      }
      if (boardMenuOpen) event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [titleEditing, boardMenuOpen]);

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      const list = await api.listElements(boardId);
      setElements(list);
      // Réconciliation sélection ↔ ids réellement présents : un élément supprimé par un tiers ne
      // doit plus gonfler le compteur multi ni laisser la barre mono muette après resync (revue ADV-5/EDGE-3).
      const alive = new Set(list.map((element) => element.id));
      setSelectedIds((prev) => {
        let stale = false;
        for (const id of prev) if (!alive.has(id)) { stale = true; break; }
        return stale ? new Set(Array.from(prev).filter((id) => alive.has(id))) : prev;
      });
    } catch {
      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
    }
  }, [boardId]);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then(async (res) => {
        setBoard(res.board);
        try {
          setElements(await api.listElements(boardId));
        } catch {
          setLoadError('Éléments du board indisponibles.');
        }
      })
      .catch((err) => {
        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
        if (err instanceof ApiError && err.status === 404) {
          setMissing(true);
        } else {
          // Erreur non-404 (session expirée, réseau, serveur) : jamais de vue bloquée.
          setLoadError(err instanceof Error ? err.message : 'Erreur inattendue.');
        }
      });
  }, [boardId]);

  const applyViewport = useCallback(() => {
    const vp = vpRef.current;
    // Transformation GPU uniquement : pas de re-layout.
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
    }
    const container = containerRef.current;
    if (container) {
      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
    }
    setZoomPercent(Math.round(vp.scale * 100));
  }, []);

  /** Coordonnées monde du pointeur (relatif au conteneur). */
  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = containerRef.current!.getBoundingClientRect();
    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
  }

  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------

  async function placeTextAt(world: { x: number; y: number }) {
    try {
      const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
    }
  }

  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind) {
    try {
      // Taille par défaut laissée au serveur (source de vérité unique SHAPE_DEFAULTS) ;
      // le point cliqué devient le coin haut-gauche stocké.
      const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
    }
  }

  /** IMG-1 : clic sur un résultat → posage au centre du viewport (jitter anti-empilement). */
  async function placeImageHit(hit: ImageHit) {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
    let w: number | null = null;
    let h: number | null = null;
    if (hit.width && hit.height) {
      const factor = Math.min(1, IMAGE_MAX_SIDE / Math.max(hit.width, hit.height));
      w = Math.round(hit.width * factor);
      h = Math.round(hit.height * factor);
    } else {
      ({ w, h } = IMAGE_FALLBACK);
    }
    try {
      const res = await api.createElement(boardId, {
        type: 'image',
        x: center.x - (w ?? 0) / 2,
        y: center.y - (h ?? 0) / 2,
        w,
        h,
        payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
      });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
    }
  }

  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------

  function replaceElement(next: BoardElement) {
    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
  }

  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
    try {
      const res = await api.patchElement(id, patch);
      replaceElement(res.element);
      return true;
    } catch (err) {
      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
      showToast(err instanceof Error ? err.message : 'Modification refusée.');
      await refreshElements();
      return false;
    }
  }

  async function deleteAndRemove(id: string) {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
    }
  }

  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1). */
  async function commitText(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    if (!content.trim()) {
      await deleteAndRemove(id); // « saisie vide → rien de fantôme créé »
      return;
    }
    const el = elements.find((e) => e.id === id);
    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
    await patchAndReplace(id, { payload: { content } });
  }

  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !board) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      // deltaMode normalisé (pixels/lignes/pages selon le navigateur — revue F10).
      const pixels = wheelPixelDelta(event.deltaY, event.deltaMode, el.clientHeight || 800);
      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(pixels));
      applyViewport();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board, applyViewport]);

  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
  function elementWorldBox(el: BoardElement): Rect & { id: string } {
    let w = el.w;
    let h = el.h;
    if (w == null || h == null) {
      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
      w ??= node?.offsetWidth ?? 0;
      h ??= node?.offsetHeight ?? 0;
    }
    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
  }

  // ---------- S5 : cadrages du widget zoom bottom-right (REQ-13/REQ-14) — moteur intact (INV-1) ----------

  /** Pas − / + du widget : ×/÷ ce facteur centré sur le centre du viewport visible via `zoomAt`
   *  (bornes MIN/MAX_SCALE par clamp) — décision demandeur 2026-12-10, parité Miro ; les presets
   *  vivent dans le menu %. Aucun calcul de cadrage hors des modules purs testés. */
  const ZOOM_STEP_FACTOR = 1.25;

  /** Centre du viewport visible en coordonnées écran relatives au conteneur (point d'ancrage
   *  des ± et presets : le point monde sous le centre reste au centre — cadrage centré viewport). */
  function viewportCenter(): { x: number; y: number } | null {
    const container = containerRef.current;
    if (!container) return null;
    return { x: container.clientWidth / 2, y: container.clientHeight / 2 };
  }

  /** Preset du menu % (25/50/100/200/400 — REQ-13 gelé) : même cadrage centré sur le viewport. */
  function applyZoomTarget(targetScale: number) {
    const center = viewportCenter();
    if (!center) return;
    vpRef.current = zoomAt(vpRef.current, center, targetScale);
    applyViewport(); // transformation GPU + grille — zoom fluide sans re-layout (REQ-13)
  }

  /** Applique un cadrage pur `fitToBoxes` à partir des boîtes monde données ; liste vide → aucune
   *  action (les entrées du widget sont désactivées dans ce cas — jamais de geste muet, OQ-2). */
  function applyFit(boxes: WorldBox[]) {
    const container = containerRef.current;
    if (!container || boxes.length === 0) return;
    const fitted = fitToBoxes({ width: container.clientWidth, height: container.clientHeight }, boxes);
    if (!fitted) return;
    vpRef.current = fitted;
    applyViewport();
  }

  /** Ajuster-au-contenu (REQ-14) : cadre la boîte englobante de TOUS les éléments, marge incluse. */
  function fitToContent() {
    applyFit(elements.map(elementWorldBox));
  }

  /** Zoom sur la sélection (REQ-14) : union des boîtes des N éléments sélectionnés ; l'entrée du
   *  widget est désactivée sans sélection — la garde ici n'est qu'un ceinturon. */
  function zoomToSelection() {
    applyFit(elements.filter((el) => selectedIds.has(el.id)).map(elementWorldBox));
  }

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan réservé au bouton central et
   *  à Espace maintenu ; le drag gauche sur le fond trace désormais le marquee REQ-01. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;

    // Pan : bouton central de la souris ou Espace maintenu (moteur PAN-1 inchangé).
    if (event.button === 1 || (event.button === 0 && spacePan)) {
      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      return;
    }
    if (event.button !== 0) return;

    // Outil armé (Texte/Formes) : le clic pose l'élément et l'outil RESTE armé — geste Miro
    // persistant (REQ-10, renégocie la décision Q3 2026-12-09 « outil consommé au 1er clic »).
    const tool = pendingTool;
    if (tool) {
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return; // pas de marquee au clic de posage
    }

    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
    const world = pointerWorld(event);
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWX: world.x,
      startWY: world.y,
      moved: false,
    };
    setMarqueeRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyViewport();
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
    if (marquee.moved) {
      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
    }
  }

  /** Relâcher fond : pan terminé ; marquee capturé (REQ-02) ou clic simple = vidage. */
  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarqueeRect(null);

    if (!marquee.moved) {
      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
      return;
    }
    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
  }

  /** Geste fond interrompu (perte de focus, geste système, perte de capture pointeur — branché
   *  aussi sur lostpointercapture ; no-op après un relâcher normal) : rien n'est capturé ni pan négligé.
   *  Sans ce câblage un drag/marquee collait après une perte de capture sans pointercancel (menu
   *  contextuel…) — revue ADV-12/EDGE-8. */
  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
    if (marqueeRef.current?.pointerId === event.pointerId) {
      marqueeRef.current = null;
      setMarqueeRect(null);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool || spacePan) return; // Espace maintenu = pan, jamais un texte fantôme créé au double-clic (revue EDGE-6)
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (bouton central
    // ou Espace maintenu) — l'évènement doit remonter au conteneur sans être avalé
    // (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 1 || (event.button === 0 && spacePan)) return;
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil armé : clic sur un élément = posage quand même ; l'outil armé prime toujours sur la
    // bascule Maj+clic, y compris avec Maj maintenue. S4 (REQ-10) : l'outil n'est PLUS consommé au
    // posage — il reste actif jusqu'à Échap ou retour Sélection (renégociation de la décision Q3
    // 2026-12-09 « l'outil est consommé », geste Miro persistant).
    const tool = pendingTool;
    if (tool) {
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    // En cours de saisie : le caret doit vivre sans drag — et un Maj+clic dans la zone texte ne
    // doit pas retirer l'élément édité de la sélection (revue ADV-4/EDGE-2).
    if (editingId === el.id) return;

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
    // jamais un échec silencieux ; la sélection reste autorisée.
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour déplacer ou éditer.`,
      );
      return;
    }

    // Drag groupé : partition déverrouillés/verrous + toast nommé agrégé dans le pur planGroupDrag()
    // (décision demandeur 2026-12-08 ; testable hors DOM — revue VG-3). Positions de départ rondies
    // ici : « positions monde entières » tenue même après un posage à coordonnées flottantes
    // (REQ-04, revue ADV-7/EDGE-11).
    const plan = planGroupDrag(elements, new Set(idsToMove));
    if (plan.moving.length === 0) return;

    const world = pointerWorld(event);
    groupDragRef.current = { pointerId: event.pointerId, startWX: world.x, startWY: world.y, entries: plan.moving, lastDx: 0, lastDy: 0, lockNote: plan.lockNote, warned: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const dx = Math.round(world.x - drag.startWX);
    const dy = Math.round(world.y - drag.startWY);
    if (dx === drag.lastDx && dy === drag.lastDy) return; // delta arrondi inchangé : aucun re-render utile (revue ADV-12)
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    if (!drag.warned && drag.lockNote !== null && (dx !== 0 || dy !== 0)) {
      showToast(drag.lockNote); // premier mouvement confirmé : le toast nommé des verrous part ici
      drag.warned = true;
    }
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );
  }

  /** Remet les éléments donnés à leurs positions de départ (rollback local, jamais réseau-dépendant — F3).
   *  Reçoit également la queue d'entrées non persistées après un échec de commit (revue ADV-1). */
  function restoreElements(entries: ReadonlyArray<DragEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
      }),
    );
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
    // pas dans l'état React (F4).
    if (drag.lastDx === 0 && drag.lastDy === 0) {
      restoreElements(drag.entries);
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; politique
    // « premier refus → arrêt » testable hors DOM via le pur commitGroupDrag() (revue VG-2).
    // Persistance partielle assumée en cas d'échec intermédiaire — décision demandeur 2026-12-09 (Q1a) :
    // les éléments déjà patchés gardent leur nouvelle position, refreshElements() realigne l'affichage.
    const result = await commitGroupDrag(drag.entries, drag.lastDx, drag.lastDy, (id, position) => patchAndReplace(id, position));
    if (!result.ok) {
      // Repli ELN-1/F3 hors ligne : tout élément JAMAIS parvenu au serveur reprend visuellement sa
      // position de départ — refreshElements() ne peut pas realigner sans réseau ; sans ce repli local
      // l'écran afficherait des positions non persistées jusqu'au rechargement (revue ADV-1/EDGE-10/VG-5).
      restoreElements(drag.entries.slice(result.persisted));
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    restoreElements(drag.entries);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size, alt: event.altKey });
      // REQ-11 — V/T/R/O/D arment l'outil (hors zone de saisie et sans modificateur : gardes dans le pur).
      if (action && typeof action === 'object') {
        setPendingTool(pendingToolFromArm(action.arm));
        return;
      }
      if (action === 'clear-selection') {
        // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
        // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
        if (groupDragRef.current) {
          restoreElements(groupDragRef.current.entries);
          groupDragRef.current = null;
          return;
        }
        if (marqueeRef.current) {
          marqueeRef.current = null;
          setMarqueeRect(null);
          return;
        }
        // 2) UNE couche par appui, en ordre décroissant Miro (REQ-10/REQ-11 ; precedent revue
        // quick S3 « Échap ferme une couche par appui ») : outil armé désarmé d'abord, puis le
        // panneau image — la sélection n'est jamais touchée tant qu'une couche se referme.
        if (pendingTool) {
          setPendingTool(null);
          return;
        }
        if (imagePanelOpen) {
          setImagePanelOpen(false);
          return;
        }
        // 3) rien à annuler ni à fermer : la sélection se vide.
        setSelectedIds(new Set());
        return;
      }
      if (action === 'delete-selection') {
        // Never « pas de suppression groupée au clavier » (revue VG-1) : boardKeyAction ne renvoie
        // cette action que pour EXACTEMENT un élément — la garde vit dans le pur, plus inline ici.
        const [onlyId] = Array.from(selectedIds);
        void deleteAndRemove(onlyId);
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements)); // REQ-05 : tout, verrous compris (revue VG-4 — la pure reçoit les éléments)
      }
      // Pan Espace : jamais depuis un contrôle focusable — l'activation clavier native d'un bouton
      // (Tab → Espace) doit survivre (plancher accessibilité EXPERIENCE.md, revue ADV-6/EDGE-5) ;
      // ni avec Ctrl/Meta/Alt maintenus (raccourcis système type Ctrl+Space préservés).
      const onControl = Boolean(target?.closest('button, a[href], select, input, textarea, [contenteditable="true"], [role="button"]'));
      if (!onControl && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    const onBlurWindow = () => setSpacePan(false); // Alt+Tab / raccourci OS peuvent perdre le keyup Espace — l'arme de pan ne doit jamais rester collée (revue ADV-4/EDGE-1)
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
    };
  });

  // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------

  if (missing) {
    return (
      <div className="screen centered">
        <div className="card">
          <p>Board introuvable.</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="screen centered">
        <div className="card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="screen centered">
        <div className="card"><p>Chargement du board…</p></div>
      </div>
    );
  }

  // La barre d'actions E02 ne s'affiche que pour exactement un élément sélectionné.
  const selected = selectedIds.size === 1 ? (elements.find((el) => selectedIds.has(el.id)) ?? null) : null;
  // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
  const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);

  return (
    <div className="canvas-page">
      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
          S9). S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
      <header className="board-chrome">
        <div className="pill-floating board-pill">
          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
          <button
            type="button"
            data-board-pill
            aria-label="Ouvrir la navigation"
            aria-expanded={navDrawerOpen}
            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac ;
            // le drawer modal prend la main — les couches chrome (édition/menu) se referment (revue quick S3).
            onClick={(e) => { e.currentTarget.focus(); setTitleEditing(false); setBoardMenuOpen(false); setNavDrawerOpen(true); }}
          >
            ☰
          </button>

          {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
              Échap annule sans appel réseau. */}
          {titleEditing ? (
            <input
              className="board-title-input"
              data-board-pill
              value={titleDraft}
              autoFocus
              aria-label="Nom du board"
              // Borné comme le serveur (MAX_BOARD_NAME_LENGTH) : au-delà, un 400 fermerait l'input en
              // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source de vérité).
              maxLength={200}
              ref={(node) => node?.select()} // renommage Miro-like : tout le nom sélectionné d'emblée.
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                // isComposing : Entrée de confirmation IME ne soumet pas un texte incomplet (revue quick S3).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void commitTitleEdit();
                }
              }}
            />
          ) : (
            <button ref={titleButtonRef} type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
              {board.name}
            </button>
          )}

          {/* Badge décoratif non cliquable (DESIGN.md pill-floating) — statique en v1. */}
          <span className="board-badge">Interne</span>

          {/* Menu contexte tableau ⋮ (REQ-08) : Renommer actif ; Préférences/Historique grisées
              « bientôt » jusqu'au thème sombre (backlog) et à E04 — inertes. */}
          <button
            type="button"
            data-board-pill
            ref={boardMenuTriggerRef}
            aria-label="Options du tableau"
            // Disclosure simple, pas de menu ARIA aux flèches : aria-haspopup retiré (revue quick S3,
            // même sort que le retrait fait sur NavDrawer — revue S2 finding 4).
            aria-expanded={boardMenuOpen}
            onClick={(e) => { e.currentTarget.focus(); setBoardMenuOpen((open) => !open); }}
          >
            ⋮
          </button>

          {boardMenuOpen && (
            <>
              {/* Couche clic-hors transparent : tout clic en dehors referme le menu. */}
              <div className="board-menu-scrim" aria-hidden="true" onClick={() => closeBoardMenu()} />
              <div className="pill-floating board-menu" role="group" aria-label="Options du tableau">
                <button type="button" data-board-pill onClick={startTitleEdit}>Renommer</button>
                <button type="button" data-board-pill disabled title="Bientôt — thème clair/sombre">Préférences <span className="muted">bientôt</span></button>
                {/* Pas de code d'épopée dans le `title` : vocabulaire utilisateur uniquement, même sort
                  que les infobulles « Bientôt — … » de la tool-rail S4 (revue quick S3/S4). */}
              <button type="button" data-board-pill disabled title="Bientôt — annuler/rétablir">Historique <span className="muted">bientôt</span></button>
              </div>
            </>
          )}
        </div>

        {/* S5 : le label muet « Zoom % » quitte le header — DESIGN.md L178 proscrit le texte non
            contrôlable ; l'annonce aria-live du pourcentage vit désormais sur le widget bottom-right. */}
      </header>

      {/* S4 (REQ-09..REQ-12) : tool-rail gauche flottante segmentée — remplace la barre plate E02.
          Outils persistants + raccourcis V/T/R/O/D ; entrées réservées grisées « bientôt ». */}
      <ToolRail
        activeTool={pendingTool ? (pendingTool.kind === 'text' ? 'text' : pendingTool.shape) : 'select'}
        imagePanelOpen={imagePanelOpen}
        onArm={(tool) => setPendingTool(pendingToolFromArm(tool))}
        onToggleImage={() => setImagePanelOpen((open) => !open)}
        onNotify={(message) => showToast(message)}
      />

      {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
          (vpRef, selectedIds, éléments) ; aucun geste gelé n'est retouché (INV-1). */}
      <ZoomWidget
        zoomPercent={zoomPercent}
        hasElements={elements.length > 0}
        hasSelection={selectedIds.size > 0}
        onZoomOut={() => applyZoomTarget(vpRef.current.scale / ZOOM_STEP_FACTOR)}
        onZoomIn={() => applyZoomTarget(vpRef.current.scale * ZOOM_STEP_FACTOR)}
        onPreset={applyZoomTarget}
        onFitContent={fitToContent}
        onZoomToSelection={zoomToSelection}
      />

      {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
      {selected && (
        <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
          {(selected.type === 'text' || selected.type === 'shape') && (
            <span className="swatches">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Couleur ${color}`}
                  className={selected.payload.color === color ? 'swatch active' : 'swatch'}
                  style={{ background: color }}
                  disabled={foreignProtected || selected.lockLevel !== 'none'}
                  onClick={() => void patchAndReplace(selected.id, { payload: { color } })}
                />
              ))}
            </span>
          )}

          {/* Verrous */}
          {selected.lockLevel === 'none' && (
            <>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'simple' })}>
                🔒 Verrouiller
              </button>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'protected' })}>
                🛡 Protéger
              </button>
            </>
          )}
          {selected.lockLevel === 'simple' && (
            <>
              <span className="muted">🔒 verrou posé par {selected.lockedBy ?? '—'}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Lever le verrou
              </button>
            </>
          )}
          {selected.lockLevel === 'protected' && !foreignProtected && (
            <>
              <span className="muted">🛡 protégé par {selected.lockedBy ?? pseudo}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Retirer la protection
              </button>
            </>
          )}
          {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement,
              pas d'échec muet ; les gestes de drag/double-clic déclenchent aussi le toast nommé. */}
          {selected.lockLevel === 'protected' && foreignProtected && (
            <span className="muted">🛡 verrou protégé par {selected.lockedBy ?? '—'} — modification refusée</span>
          )}

          <button type="button" className="danger" disabled={foreignProtected} onClick={() => void deleteAndRemove(selected.id)}>
            Supprimer
          </button>
        </div>
      )}

      {toast && (
        <div className="toast error" role="status">
          {toast}
        </div>
      )}

      <div className="canvas-area">
        {/* Retour utilisateur de l'état multi (revue ADV-2) : la barre d'actions reste mono-sélection,
            le compteur garantit que ≥ 2 éléments sélectionnés n'est jamais un état sans signal. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className={selectedIds.size >= 2 ? 'selection-count' : 'sr-only'} role="status" aria-live="polite">
          {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
        </div>
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
          onLostPointerCapture={onBackgroundCancel}
          onDoubleClick={onDoubleClickBackground}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                editing={el.id === editingId}
                onPointerDown={(event) => onElementPointerDown(event, el)}
                onPointerMove={onElementPointerMove}
                onPointerUp={onElementPointerUp}
                onPointerCancel={onElementPointerCancel}
                onLostPointerCapture={onElementPointerCancel}
                onStartEdit={() => {
                  // Saisie directe : double-clic sur un texte libre (LCK-1 bloque sinon — refus nommé).
                  if (el.lockLevel === 'none') setEditingId(el.id);
                  else {
                    const owner = el.lockedBy ?? '—';
                    showToast(
                      el.lockLevel === 'protected'
                        ? `Élément verrouillé (protégé) par ${owner}.`
                        : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
                    );
                  }
                }}
                commitText={(content) => void commitText(el.id, content)}
              />
            ))}
            {marqueeRect && (
              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
              <div
                className="marquee"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                  // Épaisseur d'écran ~constante malgré le scale du .world (revue ADV-10/ZOM-1 :
                  // 1px monde ≈ invisible à 25 %, gonflé à 4px à 400 %).
                  borderWidth: `${1.5 / vpRef.current.scale}px`,
                }}
              />
            )}
          </div>
        </div>

        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
        <NavDrawer
          open={navDrawerOpen}
          onClose={() => setNavDrawerOpen(false)}
          pseudo={pseudo}
          onLogout={onLogout}
        />

        {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
      </div>
    </div>
  );
}

/** Rendu d'un élément du board (texte enrichi, forme, image). */
function ElementView({
  el,
  selected,
  editing,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onStartEdit,
  commitText,
}: {
  el: BoardElement;
  selected: boolean;
  editing: boolean;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** Perte de capture pointeur sans pointercancel : même annulation propre (revue ADV-12/EDGE-8). */
  onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) => void;
  onStartEdit: () => void;
  commitText: (content: string) => void;
}) {
  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}`;

  if (el.type === 'text') {
    return (
      <div
        className={base}
        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {editing ? (
          <textarea
            className="text-input"
            defaultValue={String(el.payload.content ?? '')}
            autoFocus
            onBlur={(event) => commitText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
              event.stopPropagation();
            }}
            onInput={(event) => fitTextarea(event.currentTarget)} // F6c : le cadre grandit à chaque frappe
            ref={fitTextarea}
          />
        ) : (
          <span className="text-content">{String(el.payload.content ?? '')}</span>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? 'rectangle');
    // F7 : la coupe du losange vit sur un calque interne — le conteneur garde
    // contour de sélection et badge 🔒/🛡 visibles.
    const isDiamond = shape === 'diamond';
    return (
      <div
        className={`${base} element-${shape}`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => event.stopPropagation()} // F12a : jamais de texte fantôme derrière une forme
      >
        {isDiamond && <span className="diamond-fill" style={{ background: String(el.payload.color ?? '#1f2328') }} />}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  // image — payload.url est un chemin local servi par l'outil (stockage au posage, F9a)
  return (
    <div
      className={base}
      data-element-id={el.id}
      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
    </div>
  );
}```

---

## § FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (intégral)

```md
---
name: Mira
description: Système visuel du whiteboard collaboratif de planning interne (~20 personnes). Posture « même thème que Miro » : chrome flottant sur canvas plein cadre, thèmes clair et sombre (calqués sur Miro), icônes fines monochromes, bleu d'action unique et accent jaune. Références capturées dans imports/ (captures Miro réelles fournies par le demandeur, 2026-12-08).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - imports/accueil-miro-reference.png
  - imports/sidebar-navigation-menu-profil-reference.png
  - imports/board-canvas-chrome-reference.png
  - imports/topbar-pill-board-titre-reference.png
  - imports/menu-tableau-preferences-undo-reference.png
created: 2026-12-08
updated: 2026-12-08
colors:
  # Chrome et surfaces — blanc cassé Miro, jamais de gris pur en fond de page.
  surface-base: '#FFFFFF'      # pilules, cartes, panneaux flottants
  surface-canvas: '#FFFFFF'    # fond du board (le canvas est blanc)
  surface-page: '#FBFAF8'      # accueil/auth — blanc chaud très légèrement teinté
  surface-sunken: '#F4F3F0'    # sections en creux (bandeau « Commencer de zéro », hover doux)
  ink: '#1A1B1E'               # texte principal + boutons charbon (« Inviter des membres »)
  ink-muted: '#6B7280'         # texte secondaire, métadonnées, placeholders
  line: '#E5E4E0'              # filets et bordures chauds sur surfaces claires
  grid-canvas: '#EBEAE6'       # grille/pointillés du canvas infini — doit rester sous le seuil d'attention
  # Marque — deux couleurs, c'est tout.
  primary: '#4262FF'           # bleu Miro-like : CTA (« Partager »), sélection d'éléments, focus clavier
  brand-yellow: '#FFD302'      # jaune de marque (logo Mira) ; badges type « Interne » en déclinaison pâle
  badge-soft-bg: '#FFF6C9'     # fond des badges pastille (« Interne », états) sur texte ink
  danger: '#DE3541'            # suppression, erreurs — uniquement pour cela
  lock-simple: '#8A8F98'       # verrou simple (anti-accident), discret
  lock-protected: '#B08900'    # verrou protégé, relié au jaune de marque en version lisible
  # Thème sombre — calqué sur le thème dark de Miro : gris-noyeux, jamais noir pur ;
  # accents et couleurs d'encre des éléments inchangés.
  surface-base-dark: '#232427'      # pilules, popovers, panneaux flottants
  surface-canvas-dark: '#16171A'    # fond du board en thème sombre
  surface-page-dark: '#1B1C1E'      # accueil/auth sombre
  surface-sunken-dark: '#303134'    # sections creuses / hover / outil actif, sombre
  ink-on-dark: '#F2F2EF'            # texte/icônes sur surfaces sombres (équivalent de {colors.ink})
  line-dark: '#3A3B3E'              # filets et bordures sombres
  grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
  badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
typography:
  ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: 14px
    lineHeight: 1.45
  ui-sm: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 12px }
  greeting:                      # titre d'accueil « Belle soirée, Mira » — le moment éditorial
    fontFamily: "'Source Serif Pro', Georgia, serif"   # serif éditorial calqué sur la home Miro (substitut libre)
    fontSize: 44px
    fontWeight: '500'
    lineHeight: 1.1
    letterSpacing: '-0.01em'
  board-title: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14px, fontWeight: '600' }
rounded:
  sm: 4px          # inputs, petits contrôles
  md: 8px          # boutons, vignettes template
  lg: 12px         # cartes, popovers menus
  xl: 16px         # pilules flottantes (topbar board, barre zoom), panneaux latéraux
  full: 9999px     # boutons icônes ronds dans la tool-rail, swatches, badges
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  gutter-page: 40px    # marge latérale accueil/auth (plein écran large)
components:
  pill-floating:               # la pièce maîtresse du chrome : topbar board, barre zoom, tool-rail segmentée
    background: '{colors.surface-base}'
    radius: '{rounded.xl}'
    border: '1px solid {colors.line}'
    shadow: '0 2px 12px rgba(26,27,30,0.08)'   # ombre douce « pose sur le canvas », jamais dure
    padding: '{spacing.2} {spacing.3}'
  icon-button-rail:            # bouton icône de la tool-rail verticale
    size: 40px
    radius: '{rounded.full}'
    foreground: '{colors.ink}'
    background-active: '{colors.surface-sunken}'   # outil actif : fond en creux, PAS un remplissage noir
  button-primary-charcoal:     # « Inviter des membres », actions globales
    background: '{colors.ink}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '10px 20px'
  button-action-blue:          # « Partager » et CTA d'action sur contenu
    background: '{colors.primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '8px 16px'
  template-card:               # vignette du carrousel « Commencer de zéro »
    background: '{colors.surface-base}'
    border: '1px solid {colors.line}'
    radius: '{rounded.lg}'
    preview-height: 96px       # aperçu miniature du contenu, label sous la carte
  board-row:                   # ligne du tableau « Revenir aux éléments récents »
    background: transparent
    hover: '{colors.surface-sunken}'
    padding: '12px {spacing.4}'
    divider-bottom: '1px solid {colors.line}'
  swatch-palette:              # couleur d'encre/forme (barre de contexte)
    size: 20px
    radius: '{rounded.full}'
    ring-active: '2px solid {colors.primary} (offset 2px)'
  selection-frame:             # cadre de sélection sur élément du canvas
    stroke: '2px {colors.primary}'
    handles: 8px carrés blancs bordés primary aux coins
---

## Brand & Style

Mira est l'outil de planning hebdomadaire d'une équipe interne d'environ 20 personnes : grids dessinées à la main sur un canvas infini, blocs colorés, verrous, images. Le produit n'a pas de vocation marché — il doit surtout **disparaître derrière le travail** : quand quelqu'un ouvre Mira, ce qu'il voit c'est son tableau, pas l'outil.

La posture visuelle est celle que le demandeur a posée sans ambiguïté : « vraiment similaire à Miro ». Cela se traduit par trois discipline :

1. **Le canvas est le produit.** Toute la chrome (pilules de titre, tool-rail, contrôles de zoom) flotte au-dessus d'un fond blanc plein cadre avec sa grille discrète. Aucun bandeau applicatif massif, aucune barre système opaque : les panneaux flottants laissent voir le travail autour d'eux.
2. **Deux couleurs de marque, c'est tout.** Le bleu `{colors.primary}` signifie « action et sélection » ; le jaune `{colors.brand-yellow}` est la signature de la marque (logo). Tout le reste est une échelle neutre chaude — blanc cassé, encre charbon, filets gris-beige. Les couleurs vives n'appartiennent qu'aux **éléments du board** (palette d'encre des textes/formes), jamais au chrome.
3. **Les icônes sont un système, pas des décorations.** Trait fin 1,5–2 px, monochrome `{colors.ink}`, dessin géométrique sobre — l'équivalent visuel de la police d'icônes Miro. Zéro emoji dans le chrome (les emoji actuels ▭ ◯ ◇ 🔒 🛡 🖼 sont bannis du rendu cible).

Moment éditorial unique : le **titre d'accueil** (« Belle soirée, {pseudo} ») en serif `{typography.greeting}` — la seule place où Mira ose une voix d'éditorialiste. Partout ailleurs, la police UI neutre parle.

Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboard planning ») ; le renommage effectif dans l'app et la documentation est une tâche d'implémentation, pas un sujet de design.

## Colors

- **Encre `#1A1B1E`** — texte, icônes, boutons charbon globaux (« Inviter des membres », « + » nouveau board). Le charbon remplace le noir pur : plus doux sur blanc cassé.
- **Blanc surface `#FFFFFF` / page `#FBFAF8` / creux `#F4F3F0` (sunken)** — trois niveaux de blanc chaud qui hiérarchisent sans bordures : carte flottante > page > section creuse. Le « sunken » sert aussi au hover doux des lignes et à l'état actif des boutons-icônes.
- **Filet `#E5E4E0`** — la bordure par défaut ; tiède, presque invisible. Ne pas refroidir vers le gris bleuté (tromperait avec du Tailwind default).
- **Grille canvas `#EBEAE6`** — la grille du monde infini doit être perçue comme texture, jamais comme contenu : mêmes valeurs que les filets, densité fine (~28 px monde), suit zoom/pan. Grille de **fines lignes 1 px** (et non des points), comme le Miro actuel — elle donne la lecture « tableau blanc ».
- **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
- **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
- **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.

**Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.

## Typography

Une seule voix UI — `{typography.ui}` 14 px/1.45 (12 px en métadonnées) : menus, boutons, labels de colonnes, toasts. Le canvas rend le **contenu des éléments** dans la couleur et la taille choisies par l'auteur (palette d'encre), en police UI. Une variante « manuscrite » type post-it reste une candidate lointaine, hors du présent contrat.

Le serif du `{typography.greeting}` apparaît **uniquement** dans le titre d'accueil et l'écran vide « aucun board ». C'est la ponctuation, pas une voix — le serif ne descend jamais en dessous d'un usage-titre et ne quitte pas ces deux surfaces.

## Layout & Spacing

Échelle 4/8/12/16/24/32. Accueil et auth : contenu centré, `gutter-page` 40 px, sections empilées (salutation → recherche → carrousel templates → tableau des récents), largeur utile ~1200 px avec aération généreuse — l'accueil respire comme la home Miro, dense uniquement dans le tableau.

Board : composition **plein cadre** — `.canvas-container` occupe tout l'espace sous-jacent ; chaque élément de chrome est un overlay flottant ancré (top-left pilule titre, left-middle tool-rail, bottom-right zoom). Le panneau latéral de navigation remplace/chevauche le canvas quand il est ouvert (drawer 280 px : il chevauche le contenu, au lieu de réduire le canvas — comme Miro).

Breakpoints : la cible est **desktop/laptop** ; sous 1024 px la tool-rail devient icônes seules resserrée et le panneau latéral un drawer (détail comportemental → EXPERIENCE.md Responsive & Platform).

## Elevation & Depth

Une seule ombre de chrome : `0 2px 12px rgba(26,27,30,0.08)` sur toute pilule flottante — douce, diffuse, « posée sur le canvas ». Aucune élévation par dégradé ni bordure épaisse. Les cartes templates et lignes du tableau sont **aplaties** (bordure `{colors.line}` seule) : l'élévation est réservée à ce qui flotte au-dessus du travail — chrome, popovers, toasts.

## Shapes

Rayons en cascade : `sm` 4 (inputs), `md` 8 (boutons standards, vignettes), `lg` 12 (popovers, cartes), `xl` 16 (**pilules flottantes** — c'est le rayon signature du chrome Miro-like), `full` pour tout ce qui est bouton-icône rond ou pastille. Les pilules de chrome portent presque toujours le rayon `{rounded.xl}` : un coin à 8 px sur une barre flottante trahirait le prototype.

## Components

- **Pill floating (topbar board)** — ancre haut-gauche avec `{spacing.2} {spacing.3}`, contenu : ☰ ouverture du panneau latéral → logo Mira → pastille couleur du board + nom (édition inline au clic) → badge « Interne » (`{colors.badge-soft-bg}` sur `{typography.ui-sm}`) → ⋮ menu. Séparateurs verticaux `line` entre groupes, comme la capture de référence.
- **Tool-rail verticale** — carte blanche flottante ancrée à gauche (margin 12 px du bord), boutons-icônes `{components.icon-button-rail}` empilés, regroupements par filet : [sélection · modèles · texte · formes et lignes · cadre · image/autocollant · commentaire] puis segment séparé **undo/redo en bas**. Outil actif = fond `{colors.surface-sunken}`, jamais noir plein. Inventaire détaillé → EXPERIENCE.md Component Patterns ; exclusions IA/média/intégrations notées là aussi.
- **Contrôles de zoom (bottom-right)** — pilule flottante : ajuster-au-contenu, − , pourcentage cliquable (reset 100 % via chevron menu), + . Le pourcentage est un contrôle, pas une étiquette grise muette — c'est la correction n°1 de l'existant.
- **Barre d'actions contextuelle** — popover flottante ancrée **près de l'élément sélectionné** (au-dessus par défaut, repliée sous si near-edge) : palette `{components.swatch-palette}`, verrouiller 🔒→icône cadenas `lock-simple`, protéger → bouclier `lock-protected` avec nom du poseur, supprimer en `danger`. Fin de l'ancrage « collé au topbar » actuel.
- **Template-card** — vignette 16/9 `{components.template-card}`, aperçu miniature real-ish (miniaturisation du contenu réel ou illustration sobre aux couleurs du produit), label `{typography.ui-sm}` sous la carte ; première carte = « + Créer un tableau vierge », puis les templates internes dont **Grille hebdomadaire** (décision demandeur 2026-12-08 ; pré-assemblage en éléments simples, conforme au PRD — voir EXPERIENCE.md Information Architecture).
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas de colonne éditeur ni « En ligne » en v1 : le dashboard réel de Miro ne les affiche pas ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294)) et la donnée serveur n'existe pas ; bascule grille/liste à droite comme la home Miro.
- **Panneau latéral** — 280 px, fond `{colors.surface-page}`, logo + bouton « + » charbon rond en haut ; entrées Accueil / Mes tableaux / Rechercher avec icônes outline (minimalisme acté — Favoris/Parcourir/Espaces écartés) ; compte utilisateur ancré en bas → menu profil (Profil, Se déconnecter — sans IA ni Marketplace).
- **Toast** — pilule `lg` centrée bas-canvas, fond `{colors.ink}` texte blanc pour confirmations discrètes ; variante rouge `danger` réservée aux refus serveur (les messages INV-2 nommant le poseur passent par là).

## Do's and Don'ts

| À faire | À éviter |
|---|---|
| Faire flotter tout le chrome sur un canvas plein cadre (`xl`, ombre douce) | Bandeaux/topbars opaques pleine largeur ; chrome massif |
| Deux couleurs de marque (bleu action/sélection, jaune signature) + neutres chauds | Couleurs vives dans le chrome ; plus d'une CTA bleue par écran |
| Icônes fines monochromes en système cohérent | Emoji comme icônes ; glyphes Unicode bricolés |
| Réserver la couleur vive aux éléments du board (palette d'encre) | Colorer les textes/forms avec les couleurs de marque |
| Serif `{typography.greeting}` sur accueil + écran vide uniquement | Étendre le serif aux titres UI, menus ou boards |
| Barre d'actions ancrée près de l'élément sélectionné | Barre contextuelle ancrée à un bord quelconque déconnecté du sujet |
| Zoom = widget bottom-right avec −/%/+ cliquables | Zoom affiché en texte muet non contrôlable |
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |```

---

## § FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (intégral)

```md
---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-09
---

## Foundation

Web applicatif **desktop/laptop d'abord** (session unique par onglet, hash-routes existantes conservées : `#/`, `#/board/{id}`). L'identité visuelle vit dans [`DESIGN.md`](./DESIGN.md) — tokens `{colors.*}`, `{typography.*}`, pilules flottantes `pill-floating` ; cette spine ne redéfinit que le comportemental. Aucune système de composants externe aujourd'hui (CSS maison, React 19) : les spec visuelles de DESIGN.md.Components sont la cible à atteindre, l'existant E02 est la base à rechromer, pas à réécrire (le moteur canvas GPU — `.world` transformée, coordonnées monde, zoom molette au pointeur 25–400 % — est gelé et inchangé).

Exclusions produit assumées, héritées du PRD et confirmées par le demandeur : **aucun outil IA** (pas de « Par quoi on commence ? », pas de questions en langage naturel dans la recherche, pas de Sidekicks), **ni Marketplace/intégrations tiers**, ni médias vidéo/audios. Toute surface qui tenterait ces contours est hors contrat.

## Information Architecture

```
Auth (connexion / inscription — comptes maison pseudo+mot de passe)
  └─ Accueil  #/            ← titre d'accueil, recherche, « Commencer de zéro », tableaux récents
       ├─ [drawer] Panneau latéral   (Accueil · Favoris* · Rechercher* · compte → menu profil → déconnexion)
       └─ Board    #/board/{id}      ← canvas plein cadre + chrome flottant
```

| Surface | Atteinte depuis | Rôle |
|---|---|---|
| Auth — Connexion / Inscription | Ouverture sans session ; sortie du menu profil | Une carte centrée sur `{colors.surface-page}`, tab Connexion/Inscription, messages d'erreur explicites (ACC-3 : jamais détailler un échec de connexion) |
| Accueil | Après auth ; « Accueil » dans le drawer | Salutation serif `{typography.greeting}` (« Belle soirée, {pseudo} ») · recherche (voir Voice below — pas de question IA) · carrousel « Commencer de zéro » · tableau « Revenir aux éléments récents » avec bascule liste/tuiles, colonnes Nom (+ Modifié par), Dernière ouvert |
| Drawer panneau latéral | ☰ dans la pilule du board ; burger accueil | 280 px en drawer au-dessus du contenu (ferme Échap/clic-hors) : entrées nav + compte en bas → menu **Profil** · **Se déconnecter**. *Entrées « Favoris », « Parcourir », « Espaces » de la capture Miro écartées : v1 = Accueil / Mes tableaux / Rechercher (minimalisme confirmé par le demandeur, 2026-12-08) — l'équipe de 20 n'a pas besoin d'espaces imbriqués* |
| Board — canvas + chrome | Ligne du tableau récents ; lien direct | Voir la section dédiée ci-dessous |

Le menu « ⋮ » de la pilule du board ouvre le contexte tableau, calqué sur la capture `imports/menu-tableau-preferences-undo-reference.png` mais élagué au périmètre : **Renommer** (édition inline du nom), **Préférences** (thème **Clair / Sombre**, grille visible/cachée, densité) ; hors périmètre v1 : états, écrans interactifs, attribution de statut. Undo/Rétablir restent visibles ici ET en bas de tool-rail avec leurs raccourcis (`Ctrl+Z` / `Ctrl+Y`) — portés par E04 (voir Interaction Primitives).

Les **templates proposés** (carrousel « Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set) : première carte « Créer un tableau vierge », puis des templates internes dont **« Grille hebdomadaire »** en tête — pré-assemblés en éléments simples sur le canvas, sans aucun format structuré (maximum conforme au PRD). Le premier lot exact s'affine au ticketing.

## Voice and Tone

Microcopy française, verbes concrets, zéro exclamation decorative. Le ton Miro (« Par quoi on commence ? ») est séduisant mais glisse vers l'IA : Mira reste factual et chaleureux sobrement.

| À faire | À éviter |
|---|---|
| « Belle soirée, Gilles » (salutation serif, seule exception lyrique) | « Bien ouais, on retourne travailler ! 🚀 » |
| Refus verrou : « Élément protégé par Cédric — modification refusée » (INV-2 : le poseur est nommé, tel quel depuis E02) | « Action impossible » sans sujet ni auteur |
| « Tableau introuvable. ← Retour à mes tableaux » | Écran 404 technique / vue bloquée |
| Recherche : placeholder « Rechercher un tableau » — tableaux seuls en v1, comme le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959)) ; membres = @mentions E03 | « Rechercher ou poser une question » (contour IA, exclu) |
| Toast réseau : « Position restaurée — la modification n'a pas abouti. » | Silencieux par échec (ELN-1 l'interdit déjà côté code) |

## Component Patterns

Comportements ; le visuel vit dans `DESIGN.md.Components`. Inventaire du chrome, dérivé des captures du demandeur avec les exclusions notées :

| Composant | Emplacement | Règles de comportement |
|---|---|---|
| Pilule titre board | top-left flottante | ☰ ouvre le drawer · nom = édition inline au clic (Entrée valide, Échap annule ; PATCH serveur) · badge « Interne » non cliquable · ⋮ → menu contexte tableau ci-dessus. Le bouton « ← Mes boards » quitte la pilule : la navigation arrière passe par ☰/drawer et le logo (comme Miro), plus de flèche texte |
| Tool-rail gauche | flottante, bord gauche | Haut→bas, segments séparés par filet : **① Sélection** (V — outil par défaut permanent) · **② Modèles/templates** (popover léger ; v1 acté — « tableau vierge » en première carte puis templates internes dont « Grille hebdomadaire », voir Information Architecture) · **③ Texte** (T) · **④ Formes et lignes** (popover rectangle / ellipse / losange — périmètre E02 ; flèches et lignes = candidate ultérieure, hors v1) · **⑤ Cadre** — regroupe visuellement des éléments : cadre délimité + titre court, regroupement simple non imbriqué en v1 (profondeur d'implémentation à fixer au ticketing) · **⑥ Image (autocollant)** → panneau recherche images libres de droits · **⑦ Commentaire** (E03 — réservé grisé « bientôt » tant qu'E03 n'est pas livré). Segment bas séparé : **Undo / Redo** — visibles mais grisés « bientôt (E04) » jusqu'à la livraison de l'historique, puis actifs. *Exclus définitivement : Formats et flux IA, stylo/pen, emojis & gif, médias, intégrations.* |
| Outils persistants | global board | Contrairement à l'existant (outil consommé au 1er clic), un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le geste Miro. Clic suivant = poser un autre élément du même type |
| Barre d'actions contextuelle | ancrée près de l'élément sélectionné | Apparaît au-dessus de la sélection (sous si near-edge) : swatches palette encre+6, verrouiller / protéger (nom du poseur affiché), supprimer. Se replie sur une pastille « ⋯ » si écran étroit. Multi-sélection (actée) : mêmes actions appliquées au groupe — couleur, verrou, suppression |
| Contrôles zoom | bottom-right flottante | − · % cliquable (menu : 25/50/100/200/400) · + · ajuster-au-contenu et « zoom sur la sélection ». Molette = zoom au pointeur (gelé E01, inchangé) |
| Panneau recherche images | drawer droit 320 px | Comportement IMG-1 conservé (requête → grille Pixabay → clic posage) ; améliorations : posage **au clic dans le panneau** conservé mais l'image arrive au centre du viewport visible avec jitter (existant, OK) ; ajout depuis URL écarté (upload hors périmètre PRD) |
| Toasts refus/erreur | bas-canvas centré | Refus INV-2 et ELN-1 affichés tels quels, nommant le poseur ; variante danger `DESIGN.md`. Jamais d'échec muet (déjà garanti côté code E02 — conservé) |

## State Patterns

| État | Surface | Traitement |
|---|---|---|
| Chargement accueil / board | global | Skeletons sobres aux couleurs `{colors.surface-sunken}` (lignes du tableau, pilule+tool-rail en gris) — jamais de spinner centré seul ; le canvas charge vide puis peuplé |
| Accueil sans board | Accueil | Écran vide serif : « Rien pour l'instant. » + une seule action « Créer un tableau vierge ». Pas d'illustration bruyante |
| Board 404 / supprimé (BRD-2) | Board | Carte propre « Tableau introuvable » + retour accueil — conservé de l'existant, re-charté |
| Éléments en cours de chargement | Canvas | Le chrome (pilule, rail, zoom) est **immédiatement interactif** ; le canvas affiche la grille puis les éléments — aucun état bloqué |
| Refus serveur (INV-1b/INV-2, ELN-1) | Toast + rollback | Message nommé → l'élément revient visuellement à son état serveur (existant E02 : conservé tel quel, c'est un acquis de parité) |
| Hors-ligne / réseau coupé | global | Bandeau pilule haut-centre ambre `{colors.badge-soft-bg}` « Hors connexion — vos actions reprendront au retour » ; le canvas reste navigable (pan/zoom sont locaux) |
| Verrous | Élément + barre contexte | Badge cadenas `lock-simple` / bouclier `lock-protected` sur l'élément ; drag ou double-clic refusé → toast nommé ; la sélection reste toujours autorisée (matrice E02, inchangée) |
| Édition en cours (futur E03) | Élément | Anneau `{colors.primary}` + curseur/nom de l'éditeur (INV-1a/b) — la spine réserve le emplacement visuel dès maintenant pour que E03 se greffe sans refonte |

## Interaction Primitives

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Renégociation demandeur 2026-12-09 : le drag gauche sur le fond quitte le pan pour tracer la box de sélection — parité Miro d'origine. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris — gestes principaux de navigation depuis la renégociation 2026-12-09. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — livrée (story `backlog/story-multi-selection-canvas`, implémentée + testée, validation demandeur en attente) : clic gauche + glisse sur le fond trace une box de sélection contour bleu foncé / intérieur bleu clair qui capture tout élément traversé ou contenu dans le rectangle ; la box remplace la sélection au relâcher (parité Miro), `Maj+clic` ajoute/retire un à un ; drag groupé des éléments sélectionnés — les verrous restent en place avec toast nommé. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable).
- **Redimensionnement** — acté par le demandeur (2026-12-08) : poignées aux coins de la sélection ; texte auto-largeur conservé, formes/images redimensionnables par glisse de coin ; Alt = proportions verrouillées. *Même renégociation de scope au ticketing.*
- **Undo / Redo** — portage acté par le demandeur (2026-12-08) : c'est **E04, Historique & restauration**, qui porte l'implémentation. D'ici là, boutons rail/menu ⋮ et raccourcis `Ctrl+Z`/`Ctrl+Y` affichés grisés « bientôt » ; une fois E04 livré, le geste se comporte comme celui de Miro.
- **Raccourcis clavier board** : V sélection · T texte · R rectangle / O ellipse / D losange · Suppr suppression (existant) · Échap = désarme outil, ferme panneaux, désélectionne (ordre décroissant comme Miro) · `Ctrl+A` tout sélectionner.
- **Tactile/multitouch** : écarté — confirmé non nécessaire par le demandeur (2026-12-08) ; l'équipe travaille sur poste. Le code actuel ignore le multi-pointeur par design, on le laisse ainsi.

**Clavier global :** `/` focuse le champ de recherche de l'accueil, Entrée ouvre le premier résultat (pas de palette/commande en v1) ; Tab suit l'ordre de lecture partout.

## Accessibility Floor

Comportemental (contraste et tokens vivent dans DESIGN.md) : cible **WCAG 2.2 AA** sur chrome et contrôles — atteignable avec les tokens actuels `{colors.ink}`/`{colors.primary}` ; la grille canvas et le jaune badge restent sous contrôle de ratio car non porteurs d'information seule (le verrou protégé est aussi nommé textuellement dans sa barre/toast). Focus visible `{colors.primary}` partout, y compris sur éléments du canvas — le Tab-y focus un élément revient à le sélectionner (v1). Toasts et refus en `aria-live=polite` (déjà le cas zoom/lock en E02 — étendu aux confirmations). Rôles `toolbar` conservés ; menus ⋮ = popovers fermés par Échap avec restitution du focus.

## Responsive & Platform

| Breakpoint | Comportement chrome |
|---|---|
| ≥ 1280 px | Chrome complet : drawer accessible, tool-rail étiquetée au hover (tooltips), barre contextuelle complète |
| 1024–1279 px | Tool-rail icônes seules resserrées ; panneau image en overlay plein écran plutôt que colonne |
| < 1024 px | Non vise — Mira est un outil poste de travail (tactile écarté, décision demandeur) ; en dessous, simple dégradation consultative sans garantie |

## Inspiration & Anti-patterns

- **Lifté de Miro (références du demandeur) :** le chrome flottant plein cadre ; pilule titre top-left + tool-rail gauche + zoom bottom-right ; drawer latéral avec compte en bas ; accueil salutation-serif + carrousel templates + tableau des récents ; outils persistants jusqu'Échap ; undo/redo au bas du rail et via `Ctrl+Z/Y`.
- **Conservé de l'existant E01/E02 (acquis, ne pas régresser) :** zoom molette au pointeur 25–400 %, fond pointillé/grille qui suit le viewport, double-clic → texte ici, refus nommés INV-1/INV-2 avec rollback visuel ELN-1, jamais de vue bloquée.
- **Rejeté — IA sous quelque forme que ce soit** (question en langage naturel, generateurs, sidekick) : hors périmètre PRD et exclusion explicite du demandeur ; la recherche ne reste que tableaux/membres.
- **Rejeté — Marketplace, intégrations tierces, médias vidéo/audio** : idem (hors-périmètre PRD).
- **Rejeté — structures natives lourdes** (Tables, Timeline/Gantt gérés comme objets) : le PRD exclut les formats structurés ; la grille hebdo reste dessinée à main nue sur canvas libre `[NOTE]` un template « Grille hebdomadaire » pré-assemblé en éléments est le maximum autorisé sans renégociation.

## Key Flows

### Flow 1 — La semaine ordinaire (UJ-A du PRD, protagonistes : Cédric le manager puis l'équipe)

1. Cédric ouvre Mira ; accueil : « Belle soirée, Cédric », tableau « Revenir aux éléments récents » en tête avec *Daily DEP*.
2. Il clique la ligne — chrome flottant apparaît sur canvas vierge ; il arme Formes → rectangle et trace au clic-glissé les colonnes Lundi→Vendredi de sa grid (drag-to-size), puis ajuste un bloc d'un drag de poignée.
3. Il double-clique le fond : un curseur texte surgit, il tape « CÉDRIC », choisit sa couleur d'encre dans la barre contextuelle ancrée au-dessus du bloc, arme le bouclier → **protégé** sur les blocs figés.
4. Pendant ce temps, Sam arme Texte (T) et pose ses missions colorées sur sa ligne ; l'outil reste armé, elle enchaîne les posages sans re-cliquer l'icône — comme chez Miro.
5. **Climax :** la grid entière de la semaine est posée : Cédric zoome à 25 % avec la molette au pointeur pour lire tout le département d'un coup (zoom widget affichant « 25 % »), ajuste un bloc mal placé d'un drag, `Ctrl+Z` annule un mot mal frappé. Personne n'a ouvert Miro ; chaque geste quotidien est le geste attendu.

Défaillance : Sam tente de déplacer un bloc protégé → toast « Élément protégé par Cédric — modification refusée », le bloc reste intact (INV-2) ; réseau coupé pendant son drag → retour visuel à la position serveur + toast (ELN-1).

### Flow 2 — Le rattrapage (UJ-C du PRD, protagoniste : Sam après une fausse manœuvre) `[surface E04 — conçue maintenant, livrée plus tard]`

1. Sam sélectionne trop d'éléments et supprime par erreur plusieurs blocs.
2. Menu ⋮ de la pilule → **Historique** (emplacement réservé dès v1 du menu, entrée désactivée « bientôt »).
3. `[E04]` Il choisit la version d'avant dans le temps-ligne des versions, restaure ; les verrous protégés de Cédric reviennent intacts (INV-2), son propre travail d'heures est conservé tant que la version choisie le contient.
4. **Climax :** en quelques clics, le board redevient celui d'avant l'accident — c'est ce filet qui autorise « tout le monde peut supprimer » (PRD).

### Flow 3 — L'atelier d'équipe (UJ-B) `[surface E06/E03 — greffe réservée]`

Pendant un point, on arme Commentaire/vote depuis la tool-rail (entrées « bientôt » → actives en E03/E06) ; les curseurs et avatars des éditeurs apparaissent sur le canvas sans qu'aucune autre surface n'ait à être refondue — l'emplacement visuel est réservé dès maintenant dans State Patterns.

---
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*```

---

## § DIFF SOUS REVUE — diff unifié depuis baseline f338fb1 (app/, fichiers non suivis inclus)

```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 9293c90..46edf68 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -390,3 +390,65 @@ prime, le pan reste disponible).
 | Échap | Une couche par appui, ordre décroissant Miro (RAIL-4) |
 | Modèles | Tableau vierge créé/ouvert ; refus nommé sans navigation si API coupée (RAIL-5) |
 | Gestes | Zoom molette / pan / marquee inchangés — tests ZOM/PAN verts (RAIL-6) |
+
+---
+
+# Story S5 — Widget zoom bottom-right (REQ-13, REQ-14)
+
+Prérequis : un compte, au moins un board existant avec quelques éléments posés. Le header du board
+n'affiche plus le label muet « Zoom % » ; une **pilule flottante bas-droite** porte désormais les
+contrôles de zoom (ajuster-au-contenu · − / % ▾ / + · zoom sur la sélection).
+
+## ZOOM-1 — Widget rendu, label muet remplacé (REQ-01, REQ-13)
+
+1. Ouvrir un board : le widget est ancré **bas-droite**, en pilule flottante chartée DESIGN.md
+   (tokens, boutons icônes 40 px outline — aucun emoji ni glyphe bricolé) ;
+2. Le header ne contient plus de texte « Zoom % » muet non contrôlable (DESIGN.md L178) ;
+3. Le pourcentage affiché dans le widget est un **contrôle** (clic → menu), pas une étiquette grise.
+
+## ZOOM-2 — Pas − / + multiplicatifs centrés viewport (REQ-13)
+
+1. Clic répété sur **+** : le zoom augmente par pas d'environ × 1,25, **centré sur le centre du
+   viewport visible** (le contenu central ne dérive pas latéralement) ;
+2. Clic répété sur **−** : dézoom symétrique ÷ 1,25 ;
+3. À 400 % comme à 25 %, les clics au-delà de la borne sont **absorbés par le clamp** — aucun état
+   corrompu (le pourcentage reste aux bornes, pan/zoom toujours fonctionnels).
+
+## ZOOM-3 — Menu % : presets et fermetures (REQ-13)
+
+1. Clic sur le **%▾** → popover au-dessus du widget avec 25 / 50 / 100 / 200 / 400 % ;
+2. Choisir un preset : le viewport l'applique, centré sur le centre du viewport visible ; le %
+   affiché se met à jour (et l'annonce aria-live « Zoom N % » suit) ;
+3. **Échap** et **clic-hors** ferment le menu d'un seul geste avec le focus rendu au bouton % —
+   tant qu'il est ouvert, Échap ne désarme pas l'outil ni la sélection du board (une couche par appui).
+
+## ZOOM-4 — Ajuster-au-contenu (REQ-14)
+
+1. Avec des éléments étalés : clic ajuster → le viewport cadre **tous** les éléments (boîte
+   englobante + marge de sécurité, rien ne touche le bord), scale borné 25–400 % ;
+2. Un contenu minuscule est **agrandi** pour cadrer (jamais un simple recentrage muet) ;
+3. Sur board **vide** : l'entrée est désactivée (grisée, clic sans effet) avec infobulle nommant la
+   condition — aucun geste muet possible.
+
+## ZOOM-5 — Zoom sur la sélection (REQ-14)
+
+1. Sélectionner plusieurs éléments (marquee ou Maj+clic) puis cliquer l'entrée : le viewport cadre
+   **l'union des boîtes** de la sélection, scale borné ;
+2. Sans aucune sélection : entrée désactivée avec infobulle convenant la condition — jamais muette.
+
+## ZOOM-6 — Gestes intacts (INV-1)
+
+Rejouer sans régression : zoom **molette au pointeur** 25–400 % inchangé (ZOM-1), pan Espace+drag et
+bouton central (PAN-1), marquee clic-glisser fond, Maj+clic — avec le widget rendu. Zoom fluide sans
+re-layout aux bornes ; suite `npm test` ZOM/PAN + cadrages S5 verte.
+
+## Résultat attendu récapitulatif (S5)
+
+| Case | Attendu |
+|---|---|
+| Widget | Pilule bas-droite chartée, % = contrôle ; plus de label muet au header (ZOOM-1) |
+| − / + | ×/÷ 1,25 centré viewport, bornes absorbées sans état corrompu (ZOOM-2) |
+| Menu % | Presets 25–400 appliqués centrés ; Échap/clic-hors avec focus restitué à % (ZOOM-3) |
+| Ajuster | Cadre l'englobante de tous les éléments avec marge, même contenu déjà visible ; désactivé board vide (ZOOM-4) |
+| Sélection | Union des boîtes sélectionnées cadrée ; désactivé sans sélection (ZOOM-5) |
+| Gestes | Molette/pan/marquee inchangés — suite de tests verte (ZOOM-6, INV-1) |
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 120bb05..ec1e5d3 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -207,8 +207,9 @@ button {
    style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit.
    S2 : même sort pour les boutons du drawer de navigation ([data-nav-drawer]) qui portent leur
    propre habillage .nav-drawer-* ; S3 : même sort pour les boutons de la pilule titre ([data-board-pill]) ;
-   S4 : idem pour les boutons icônes de la tool-rail ([data-tool-rail]). */
-button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]) {
+   S4 : idem pour les boutons icônes de la tool-rail ([data-tool-rail]) ;
+   S5 : même sort pour les contrôles du widget zoom ([data-zoom-widget]). */
+button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]):not([data-zoom-widget]) {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
   border-radius: var(--radius-md);    /* boutons standards : rayon md */
@@ -533,6 +534,99 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   z-index: 1; /* sous le popover, au-dessus du reste — clic-hors referme */
 }
 
+/* ===================== S5 — widget zoom bottom-right flottant (REQ-13/REQ-14) ===================== */
+
+/* Pilule flottante ancrée bas-droite (miroir de l'ancrage .tool-rail) : ajuster-au-contenu · − /
+   % ▾ / + · zoom sur la sélection. z-index 45 comme le chrome S3 ; pas de `transform` ici non plus —
+   il transformerait le contexte des enfants et le scrim clic-hors cesserait d'être ancré au viewport
+   (même doctrine que .tool-rail S4). */
+.zoom-widget {
+  position: absolute;
+  right: var(--spacing-3);
+  bottom: var(--spacing-3);
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-1);
+  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
+  z-index: 45;
+}
+
+/* Contrôles hors habillage générique ([data-zoom-widget]) ; boutons icônes 40 px ronds radius-full —
+   même système que la tool-rail ({components.icon-button-rail}, DESIGN.md « les icônes sont un
+   système »). Les span enveloppes portent les infobulles (title fiable aussi sur bouton disabled). */
+.zoom-widget button[data-zoom-widget] {
+  display: grid;
+  place-items: center;
+  width: 40px;
+  height: 40px;
+  background: transparent;
+  border: none;
+  color: var(--color-ink);
+  border-radius: var(--radius-full); /* boutons icônes ronds ({rounded.full}) */
+}
+
+.zoom-widget button[data-zoom-widget]:hover:not(:disabled) {
+  background: var(--color-surface-sunken);
+}
+
+/* Entrées inactives (aucun élément / aucune sélection — matrice REQ-14) : grisées ink-muted, inertes —
+   même traitement que les entrées réservées S3/S4. */
+.zoom-widget button[data-zoom-widget]:disabled {
+  color: var(--color-ink-muted);
+  cursor: default;
+}
+
+/* Le pourcentage est un CONTRÔLE (DESIGN.md « Contrôles de zoom » — jamais une étiquette muette) :
+   largeur auto, typo chrome, chevron discret. */
+.zoom-widget button[data-zoom-widget].zoom-percent {
+  width: auto;
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-1);
+  padding: var(--spacing-2) var(--spacing-3); /* cible ≥ tactile confort en rayon md */
+  border-radius: var(--radius-md);
+  font-size: var(--font-size-ui);
+  font-weight: var(--font-weight-board-title);
+  white-space: nowrap;
+}
+
+.zoom-widget .zoom-percent svg {
+  width: 14px;
+  height: 14px; /* chevron d'ouverture du menu % — plus petit que les icônes 20 px */
+}
+
+/* Menu des presets (25/50/100/200/400) : popover ancré AU-DESSUS du widget, bord droit aligné sur
+   son bord droit ; rayon {rounded.lg} comme les popovers menus S3/S4. z-index dans la pile
+   .zoom-widget (45) : au-dessus du scrim, sous la couche drawer S2 (60+). */
+.zoom-menu {
+  position: absolute;
+  bottom: calc(100% + var(--spacing-2));
+  right: 0;
+  border-radius: var(--radius-lg);
+  z-index: 56; /* même sort que .board-menu S3 */
+  display: flex;
+  flex-direction: column;
+  gap: var(--spacing-1);
+  padding: var(--spacing-1);
+}
+
+.zoom-menu button[data-zoom-widget] {
+  width: auto;
+  height: auto;
+  display: block;
+  text-align: left;
+  white-space: nowrap;
+  border-radius: var(--radius-sm); /* entrées de popover en rayon sm, comme .board-menu S3 */
+  padding: var(--spacing-1) var(--spacing-2);
+}
+
+/* Couche clic-hors transparent — tout clic en dehors referme le menu % avec focus restitué. */
+.zoom-menu-scrim {
+  position: fixed;
+  inset: 0;
+  z-index: 55; /* sous le popover, au-dessus du reste (même sort que .board-menu-scrim S3) */
+}
+
 /* Zone canvas + panneau image côte à côte. */
 .canvas-area {
   flex: 1;
diff --git a/app/web/src/viewport.ts b/app/web/src/viewport.ts
index 16c13b4..2e7249c 100644
--- a/app/web/src/viewport.ts
+++ b/app/web/src/viewport.ts
@@ -66,4 +66,53 @@ export function toWorld(vp: Viewport, screenX: number, screenY: number): { x: nu
 /** Coordonnées monde → écran. */
 export function toScreen(vp: Viewport, worldX: number, worldY: number): { x: number; y: number } {
   return { x: worldX * vp.scale + vp.x, y: worldY * vp.scale + vp.y };
-}
\ No newline at end of file
+}
+
+/** Boîte monde d'un élément pour les cadrages du widget zoom S5 (ajuster-au-contenu,
+ *  zoom sur la sélection) — même forme que le `Rect` de selection.ts. */
+export interface WorldBox {
+  x: number;
+  y: number;
+  w: number;
+  h: number;
+}
+
+/** Marge de sécurité du cadrage (~8 % de chaque côté du viewport visible) — les éléments ne
+ *  touchent jamais le bord au cadrage (DESIGN.md « Contrôles zoom »). */
+export const FIT_MARGIN_RATIO = 0.08;
+
+/**
+ * S5 (REQ-13/REQ-14) — cadrage PUR d'un ensemble de boîtes monde dans le viewport visible :
+ * boîte englobante centrée avec marge de sécurité, scale borné par clampScale (25–400 %).
+ * N'inclut AUCUN état courant : se consomme comme `applyViewport(fitToBoxes(...))` à côté des
+ * fonctions moteur existantes, qui restent inchangées (INV-1 — molette gelée).
+ *
+ * Boîtes dégénérées ignorées ; liste vide ou aucune boîte exploitable → null (OQ-2 : le widget
+ * désactive l'entrée plutôt que de tenter un cadrage muet). S'applique même quand le contenu tient
+ * déjà dans le viewport — centrage + ajustement, jamais un simple recentrage muet.
+ */
+export function fitToBoxes(
+  view: { width: number; height: number },
+  boxes: ReadonlyArray<WorldBox>,
+): Viewport | null {
+  let minX = Number.POSITIVE_INFINITY;
+  let minY = Number.POSITIVE_INFINITY;
+  let maxX = Number.NEGATIVE_INFINITY;
+  let maxY = Number.NEGATIVE_INFINITY;
+  for (const box of boxes) {
+    if (!(box.w > 0) || !(box.h > 0)) continue; // boîte dégénérée (mesure DOM pas encore montée)
+    minX = Math.min(minX, box.x);
+    minY = Math.min(minY, box.y);
+    maxX = Math.max(maxX, box.x + box.w);
+    maxY = Math.max(maxY, box.y + box.h);
+  }
+  if (!(maxX > minX && maxY > minY)) return null; // liste vide / rien d'exploitable (OQ-2)
+  const usableWidth = view.width * (1 - 2 * FIT_MARGIN_RATIO);
+  const usableHeight = view.height * (1 - 2 * FIT_MARGIN_RATIO);
+  if (!(usableWidth > 0 && usableHeight > 0)) return null; // viewport dégénéré — pas de cadrage muet
+  // Miro-like : on cadre, quitte à zoomer au-delà de 100 % sur un petit contenu — borné par clampScale.
+  const scale = clampScale(Math.min(usableWidth / (maxX - minX), usableHeight / (maxY - minY)));
+  const centerX = (minX + maxX) / 2;
+  const centerY = (minY + maxY) / 2;
+  return { scale, x: view.width / 2 - centerX * scale, y: view.height / 2 - centerY * scale };
+}
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 80435bd..5700f3f 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -1,9 +1,10 @@
 import { useCallback, useEffect, useRef, useState } from 'react';
 import { ApiError, api, type BoardElement, type ImageHit } from '../api';
-import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
+import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
 import { NavDrawer } from '../components/NavDrawer';
 import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
+import { ZoomWidget } from '../components/ZoomWidget';
 import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';
 
 interface Props {
@@ -377,6 +378,51 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
   }
 
+  // ---------- S5 : cadrages du widget zoom bottom-right (REQ-13/REQ-14) — moteur intact (INV-1) ----------
+
+  /** Pas − / + du widget : ×/÷ ce facteur centré sur le centre du viewport visible via `zoomAt`
+   *  (bornes MIN/MAX_SCALE par clamp) — décision demandeur 2026-12-10, parité Miro ; les presets
+   *  vivent dans le menu %. Aucun calcul de cadrage hors des modules purs testés. */
+  const ZOOM_STEP_FACTOR = 1.25;
+
+  /** Centre du viewport visible en coordonnées écran relatives au conteneur (point d'ancrage
+   *  des ± et presets : le point monde sous le centre reste au centre — cadrage centré viewport). */
+  function viewportCenter(): { x: number; y: number } | null {
+    const container = containerRef.current;
+    if (!container) return null;
+    return { x: container.clientWidth / 2, y: container.clientHeight / 2 };
+  }
+
+  /** Preset du menu % (25/50/100/200/400 — REQ-13 gelé) : même cadrage centré sur le viewport. */
+  function applyZoomTarget(targetScale: number) {
+    const center = viewportCenter();
+    if (!center) return;
+    vpRef.current = zoomAt(vpRef.current, center, targetScale);
+    applyViewport(); // transformation GPU + grille — zoom fluide sans re-layout (REQ-13)
+  }
+
+  /** Applique un cadrage pur `fitToBoxes` à partir des boîtes monde données ; liste vide → aucune
+   *  action (les entrées du widget sont désactivées dans ce cas — jamais de geste muet, OQ-2). */
+  function applyFit(boxes: WorldBox[]) {
+    const container = containerRef.current;
+    if (!container || boxes.length === 0) return;
+    const fitted = fitToBoxes({ width: container.clientWidth, height: container.clientHeight }, boxes);
+    if (!fitted) return;
+    vpRef.current = fitted;
+    applyViewport();
+  }
+
+  /** Ajuster-au-contenu (REQ-14) : cadre la boîte englobante de TOUS les éléments, marge incluse. */
+  function fitToContent() {
+    applyFit(elements.map(elementWorldBox));
+  }
+
+  /** Zoom sur la sélection (REQ-14) : union des boîtes des N éléments sélectionnés ; l'entrée du
+   *  widget est désactivée sans sélection — la garde ici n'est qu'un ceinturon. */
+  function zoomToSelection() {
+    applyFit(elements.filter((el) => selectedIds.has(el.id)).map(elementWorldBox));
+  }
+
   /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan réservé au bouton central et
    *  à Espace maintenu ; le drag gauche sur le fond trace désormais le marquee REQ-01. */
   function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
@@ -795,8 +841,8 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
           )}
         </div>
 
-        {/* Label « Zoom % » conservé tel quel — le widget zoom bottom-right est la story S5 (REQ-13/14). */}
-        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
+        {/* S5 : le label muet « Zoom % » quitte le header — DESIGN.md L178 proscrit le texte non
+            contrôlable ; l'annonce aria-live du pourcentage vit désormais sur le widget bottom-right. */}
       </header>
 
       {/* S4 (REQ-09..REQ-12) : tool-rail gauche flottante segmentée — remplace la barre plate E02.
@@ -809,6 +855,19 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
         onNotify={(message) => showToast(message)}
       />
 
+      {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
+          (vpRef, selectedIds, éléments) ; aucun geste gelé n'est retouché (INV-1). */}
+      <ZoomWidget
+        zoomPercent={zoomPercent}
+        hasElements={elements.length > 0}
+        hasSelection={selectedIds.size > 0}
+        onZoomOut={() => applyZoomTarget(vpRef.current.scale / ZOOM_STEP_FACTOR)}
+        onZoomIn={() => applyZoomTarget(vpRef.current.scale * ZOOM_STEP_FACTOR)}
+        onPreset={applyZoomTarget}
+        onFitContent={fitToContent}
+        onZoomToSelection={zoomToSelection}
+      />
+
       {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
       {selected && (
         <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
diff --git a/app/web/tests/viewport.test.ts b/app/web/tests/viewport.test.ts
index 6f31243..98bbab7 100644
--- a/app/web/tests/viewport.test.ts
+++ b/app/web/tests/viewport.test.ts
@@ -1,6 +1,6 @@
 import assert from 'node:assert/strict';
 import { describe, it } from 'node:test';
-import { MAX_SCALE, MIN_SCALE, clampScale, pan, toScreen, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../src/viewport';
+import { FIT_MARGIN_RATIO, MAX_SCALE, MIN_SCALE, clampScale, fitToBoxes, pan, toScreen, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../src/viewport';
 
 /**
  * ZOM-1 / PAN-1 — calculs du viewport (le rendu navigateur est vérifié par le
@@ -79,4 +79,82 @@ describe('Viewport — zoom molette au pointeur et pan', () => {
       assert.deepEqual(toWorld(down, screen.x, screen.y), world);
     }
   });
-});
\ No newline at end of file
+});
+
+/** Widget zoom bottom-right S5 (REQ-13/REQ-14) — cadrage pur et pas ± ; le rendu DOM est vérifié
+ *  par les checks manuels ZOOM-1..ZOOM-6 de docs/manual-tests.md. */
+describe('Widget zoom (S5) — cadrages purs REQ-13/REQ-14', () => {
+  const VIEW = { width: 1280, height: 720 };
+
+  it('ZOOM-fit : cadre l\'union des boîtes, centrée avec marge de sécurité', () => {
+    // Deux boîtes disjoints — la boîte englobante porte le cadrage (cas « zoom sur sélection » N>1).
+    const boxes = [
+      { x: 0, y: 0, w: 200, h: 100 },
+      { x: 800, y: 500, w: 400, h: 300 }, // englobante : (0,0) → (1200,800)
+    ];
+    const vp = fitToBoxes(VIEW, boxes);
+    assert.ok(vp, 'un cadrage est rendu');
+    const fitted = vp!;
+    // Union centrée : le centre monde de la boîte englobante tombe au centre du viewport.
+    const centerOnScreen = toScreen(fitted, 600, 400);
+    assert.ok(Math.abs(centerOnScreen.x - VIEW.width / 2) < 1e-9 && Math.abs(centerOnScreen.y - VIEW.height / 2) < 1e-9);
+    // Marge de sécurité : l'union peinte tient dans la zone utilisable (viewport − marge 8 %/côté).
+    const paintedW = 1200 * fitted.scale;
+    const paintedH = 800 * fitted.scale;
+    assert.ok(paintedW <= VIEW.width * (1 - 2 * FIT_MARGIN_RATIO) + 1e-9);
+    assert.ok(paintedH <= VIEW.height * (1 - 2 * FIT_MARGIN_RATIO) + 1e-9);
+  });
+
+  it('ZOOM-fit : contenu unique centré, cadrage appliqué même s\'il tient déjà dans le viewport', () => {
+    // Petit contenu très zoomable : on cadre au-delà de 100 %, jamais muet ni simple recentrage.
+    const vp = fitToBoxes(VIEW, [{ x: -50, y: 30, w: 40, h: 20 }]);
+    assert.ok(vp);
+    const fitted = vp!;
+    assert.ok(fitted.scale > 1, 'un contenu minuscule est agrandi pour cadrer');
+    const centerOnScreen = toScreen(fitted, -50 + 20, 30 + 10); // centre du contenu unique
+    assert.ok(Math.abs(centerOnScreen.x - VIEW.width / 2) < 1e-9 && Math.abs(centerOnScreen.y - VIEW.height / 2) < 1e-9);
+  });
+
+  it('ZOOM-fit : scale borné aux deux clamps (bornes 25–400 %, REQ-13)', () => {
+    // Union démesurée → clamp bas ; union microscopique → clamp haut. Jamais d\'état hors bornes.
+    const huge = fitToBoxes(VIEW, [{ x: -1e6, y: 0, w: 2e6, h: 900 }])!;
+    assert.equal(huge.scale, MIN_SCALE);
+    const tiny = fitToBoxes(VIEW, [{ x: 42, y: -7, w: 0.5, h: 0.25 }])!;
+    assert.equal(tiny.scale, MAX_SCALE);
+    // Centrage conservé même après clamp.
+    const hugeCenter = toScreen(huge, 0, 450);
+    assert.ok(Math.abs(hugeCenter.x - VIEW.width / 2) < 1e-9 && Math.abs(hugeCenter.y - VIEW.height / 2) < 1e-9);
+  });
+
+  it('ZOOM-fit : liste vide ou boîtes dégénérées → null (OQ-2 — jamais de cadrage muet)', () => {
+    assert.equal(fitToBoxes(VIEW, []), null);
+    // Mesures DOM pas encore montées (w/h retombent à 0) : rien d'exploitable.
+    assert.equal(fitToBoxes(VIEW, [{ x: 10, y: 10, w: 0, h: 64 }]), null);
+    // Viewport dégénéré (chargement) : pas de cadrage non plus.
+    assert.equal(fitToBoxes({ width: 0, height: 720 }, [{ x: 0, y: 0, w: 10, h: 10 }]), null);
+  });
+
+  it('ZOOM-±/% : pas et presets centrés sur le viewport visible via zoomAt (REQ-13)', () => {
+    // Les contrôles − / + et le menu % passent par zoomAt(vp, centre du viewport, cible) —
+    // composition testée ici sans toucher au moteur (INV-1).
+    const center = { x: VIEW.width / 2, y: VIEW.height / 2 };
+    const vp: Viewport = { scale: 1.7, x: -300, y: 140 };
+    for (const preset of [0.25, 0.5, 1, 2, 4]) {
+      const afterPreset = zoomAt(vp, center, preset);
+      assert.equal(afterPreset.scale, clampScale(preset));
+      // Le point monde sous le centre reste au centre (cadrage centré viewport).
+      const beforeCenterWorld = toWorld(vp, center.x, center.y);
+      const onScreen = toScreen(afterPreset, beforeCenterWorld.x, beforeCenterWorld.y);
+      assert.ok(Math.abs(onScreen.x - center.x) < 1e-9 && Math.abs(onScreen.y - center.y) < 1e-9);
+    }
+    // Pas multiplicatif ×/÷ 1,25 — et une borne absorbe le clic sans état corrompu (matrice).
+    const zoomedIn = zoomAt(vp, center, vp.scale * 1.25);
+    assert.ok(Math.abs(zoomedIn.scale - clampScale(1.7 * 1.25)) < 1e-12);
+    const atMax = zoomAt({ scale: MAX_SCALE, x: 0, y: 0 }, center, MAX_SCALE * 1.25);
+    assert.equal(atMax.scale, MAX_SCALE); // clamp absorbe le clic à 400 %
+    assert.ok(Number.isFinite(atMax.x) && Number.isFinite(atMax.y));
+    const atMin = zoomAt({ scale: MIN_SCALE, x: 12, y: -34 }, center, MIN_SCALE / 1.25);
+    assert.equal(atMin.scale, MIN_SCALE); // clamp absorbe le clic à 25 %
+    assert.ok(Number.isFinite(atMin.x) && Number.isFinite(atMin.y));
+  });
+});
diff --git a/app/web/src/components/ZoomWidget.tsx b/app/web/src/components/ZoomWidget.tsx
new file mode 100644
index 0000000..5057bdd
--- /dev/null
+++ b/app/web/src/components/ZoomWidget.tsx
@@ -0,0 +1,146 @@
+import { useEffect, useRef, useState } from 'react';
+import type { SVGProps } from 'react';
+
+/**
+ * Widget zoom flottant bottom-right du board (S5, REQ-13/REQ-14) : ajuster-au-contenu · − ·
+ * pourcentage cliquable avec menu ▾ (25/50/100/200/400) · + · zoom sur la sélection.
+ * Le pourcentage est un CONTRÔLE, pas une étiquette grise muette (DESIGN.md « Contrôles de zoom » —
+ * le texte muet du header est proscrit). Les cadrages sont calculés côté board via les helpers purs
+ * de viewport.ts (`zoomAt` centré + `fitToBoxes`) ; ce composant n'émet que des intentions.
+ */
+
+interface Props {
+  /** Pourcentage affiché (arrondi) — mis à jour par le board après chaque cadrage. */
+  zoomPercent: number;
+  /** Au moins un élément chargé : l'ajustement-au-contenu n'a quoi cadrer qu'au-delà de cela. */
+  hasElements: boolean;
+  /** Sélection non vide (matrice REQ-14) : le zoom sur la sélection en dépend. */
+  hasSelection: boolean;
+  onZoomOut(): void;
+  onZoomIn(): void;
+  /** Preset du menu % — facteur de scale cible (0,25…4), borné côté board par clampScale. */
+  onPreset(scale: number): void;
+  /** Ajuster-au-contenu : cadre la boîte englobante de TOUS les éléments (REQ-14). */
+  onFitContent(): void;
+  /** Zoom sur la sélection : cadre l'union des boîtes de la sélection courante (REQ-14). */
+  onZoomToSelection(): void;
+}
+
+/** Presets du menu % — REQ-13 gelé : 25/50/100/200/400, bornes clamps MIN/MAX_SCALE comprises. */
+const PRESETS = [0.25, 0.5, 1, 2, 4];
+
+/** Libellés Voice and Tone des infobulles d'entrées inactives — état légitime, pas « bientôt » :
+ *  on nomme la condition qui les réactive (doctrine refus jamais muets, adapté au chrome). */
+const FIT_DISABLED_HINT = 'Ajuster au contenu — ajoute du contenu au tableau pour cadrer.';
+const SELECTION_DISABLED_HINT = 'Zoom sur la sélection — sélectionne des éléments d\'abord.';
+
+/** Icônes outline inline 20 px `stroke: currentColor` — même système que la tool-rail S4 (DESIGN.md :
+ *  « les icônes sont un système », aucun emoji ni glyphe bricolé). */
+function iconProps(): SVGProps<SVGSVGElement> {
+  return { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
+}
+const IconMinus = () => <svg {...iconProps()}><path d="M5 12 H19" /></svg>;
+const IconPlus = () => <svg {...iconProps()}><path d="M12 5 V19 M5 12 H19" /></svg>;
+/** Ajuster-au-contenu : quatre coins de cadre — geste « contenu plein écran ». */
+const IconFitContent = () => <svg {...iconProps()}><path d="M4 9 V4 h5" /><path d="M20 9 V4 h-5" /><path d="M4 15 v5 h5" /><path d="M20 15 v5 h-5" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></svg>;
+/** Zoom sur la sélection : équerres de cadre + contenu — le selection-frame Miro-like. */
+const IconZoomSelection = () => <svg {...iconProps()}><path d="M4 7 V4 h3 M20 7 V4 h-3 M4 17 v3 h3 M20 17 v3 h-3" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></svg>;
+const IconChevron = () => <svg {...iconProps()}><path d="M6 9.5 L12 15.5 L18 9.5" /></svg>;
+
+/**
+ * Pilule flottante ancrée bas-droite (miroir de l'ancrage .tool-rail S4 — z-index 45 comme le
+ * chrome). Le menu % suit le pattern reveal S3/S4 : scrim clic-hors + écouteur window EN CAPTURE,
+ * Échap ferme UNE couche avec restitution du focus au déclencheur %, pas de confinement Tab.
+ */
+export function ZoomWidget({ zoomPercent, hasElements, hasSelection, onZoomOut, onZoomIn, onPreset, onFitContent, onZoomToSelection }: Props) {
+  const [menuOpen, setMenuOpen] = useState(false);
+  const percentTriggerRef = useRef<HTMLButtonElement | null>(null);
+
+  function closeMenu(restoreFocus = false) {
+    if (restoreFocus && menuOpen) percentTriggerRef.current?.focus();
+    setMenuOpen(false);
+  }
+
+  /** Confinement clavier tant que le menu est ouvert — écouteur EN CAPTURE sur window (pattern
+   *  NavDrawer S2 / menu ⋮ S3 / popovers rail S4) : Échap referme UNE couche sans déclencher la
+   *  cascade canvas, les autres touches ne traversent pas vers le board derrière. */
+  useEffect(() => {
+    if (!menuOpen) return;
+    const onKey = (event: KeyboardEvent) => {
+      event.stopPropagation();
+      if (event.key === 'Escape') {
+        event.preventDefault();
+        closeMenu(true);
+      }
+      // Menu non modal volontairement : pas de confinement Tab (precedent menu ⋮ S3).
+    };
+    window.addEventListener('keydown', onKey, true);
+    return () => window.removeEventListener('keydown', onKey, true);
+  });
+
+  return (
+    <div className="pill-floating zoom-widget" role="toolbar" aria-label="Zoom du board" data-zoom-widget>
+      {/* Ajuster-au-contenu — désactivé sans élément (décision demandeur 2026-12-10 : jamais de
+          « reset » muet ; l'infobulle nomme la condition). Le span enveloppe porte le title : un
+          bouton disabled ne survole pas de tooltip fiablement seul (precedent entrées S4). */}
+      <span title={hasElements ? 'Ajuster au contenu' : FIT_DISABLED_HINT}>
+        <button type="button" data-zoom-widget aria-label="Ajuster au contenu" disabled={!hasElements} onClick={onFitContent}>
+          <IconFitContent />
+        </button>
+      </span>
+
+      {/* Pas − / + — ×/÷ 1,25 centré sur le viewport visible, borné 25–400 % côté board (REQ-13). */}
+      <span title="Dézoomer">
+        <button type="button" data-zoom-widget aria-label="Dézoomer" onClick={onZoomOut}>
+          <IconMinus />
+        </button>
+      </span>
+
+      {/* Pourcentage = contrôle (pas une étiquette) : clic ouvre le menu des presets 25…400 %. */}
+      <button
+        type="button"
+        data-zoom-widget
+        className="zoom-percent"
+        ref={percentTriggerRef}
+        title="Niveau de zoom"
+        aria-label={`Zoom ${zoomPercent} % — ouvrir le menu des niveaux`}
+        aria-expanded={menuOpen}
+        // focus() explicite : restitution fiable du déclencheur au clic souris Safari/Firefox mac
+        // (même sort que le menu ⋮ S3 et les popovers rail S4).
+        onClick={(e) => { e.currentTarget.focus(); setMenuOpen((open) => !open); }}
+      >
+        {zoomPercent} % <IconChevron />
+      </button>
+
+      <span title="Zoomer">
+        <button type="button" data-zoom-widget aria-label="Zoomer" onClick={onZoomIn}>
+          <IconPlus />
+        </button>
+      </span>
+
+      {/* Zoom sur la sélection — jamais muet : désactivé sans sélection (matrice REQ-14). */}
+      <span title={hasSelection ? 'Zoom sur la sélection' : SELECTION_DISABLED_HINT}>
+        <button type="button" data-zoom-widget aria-label="Zoom sur la sélection" disabled={!hasSelection} onClick={onZoomToSelection}>
+          <IconZoomSelection />
+        </button>
+      </span>
+
+      {/* Annonce du pourcentage aux lecteurs d'écran — le span aria-live du header E02 est transporté
+          ici (Accessibility Floor EXPERIENCE.md) : chaque cadrage est annoncé poliment. */}
+      <span className="sr-only" role="status" aria-live="polite">Zoom {zoomPercent} %</span>
+
+      {/* Menu des presets — même mécanique que le menu ⋮ S3 / popovers rail S4 : scrim clic-hors,
+          Échap rend le focus au déclencheur %. */}
+      {menuOpen && <div className="zoom-menu-scrim" aria-hidden="true" onClick={() => closeMenu(true)} />}
+      {menuOpen && (
+        <div className="pill-floating zoom-menu" role="group" aria-label="Niveaux de zoom">
+          {PRESETS.map((preset) => (
+            <button key={preset} type="button" data-zoom-widget onClick={() => { onPreset(preset); closeMenu(); }}>
+              {Math.round(preset * 100)} %
+            </button>
+          ))}
+        </div>
+      )}
+    </div>
+  );
+}
```
