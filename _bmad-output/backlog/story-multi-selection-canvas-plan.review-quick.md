# Prompt de revue — Quick Lens (session autonome)

Tu es un relecteur de code indépendant, sans contexte préalable. Tu ne modifies aucun fichier et tu ne lances aucun sous-agent : tu relis et tu rends tes constats en texte dans ton message final.

## Ton prompt original (placeholders résolus par inlining — les fichiers pointés sont reproduits intégralement plus bas)

Read /home/gilles/Documents/ProjetsIA/Miro/_bmad-output/backlog/story-multi-selection-canvas-plan.md — the plan holding the acceptance criteria and intent — and the files its frontmatter `context:` lists. There are no agent instruction files (`AGENTS.md`, `CLAUDE.md`) at the repository root or in any touched directory — verified absent, so there are no extra rules beyond the plan. Then read the unified diff below — it is the change under review: multi-sélection canvas (marquee REQ-01/02, Maj+clic REQ-03, drag groupé REQ-04, Ctrl+A/Échap REQ-05/06, cadre selection-frame REQ-07) built on E01/E02 whiteboard planning, baseline commit `feb26f0`.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Return your findings as text in your final message.

NB pour la relecture : seuls les fichiers du diff sont sous revue ; le code E01/E02 préexistant autour d'eux est fourni tel quel par les hunks de contexte et les fichiers contextuels complets plus bas. Le geste PAN-1 « drag fond = pan » a été renégocié par le demandeur (décision 2026-12-09 inlinée dans le plan) : drag fond = marquee, pan via Espace+drag / bouton central — ce n'est pas un écart à signaler.

================================================================
SECTION 1 — PLAN FILE: _bmad-output/backlog/story-multi-selection-canvas-plan.md
================================================================
---
title: "Multi-sélection canvas : marquee, Maj+clic, drag groupé"
type: feature
ticket: 'story-multi-selection-canvas'
created: '2026-12-08'
status: in-review
baseline_revision: 'feb26f0'
route: 'full'
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (Components — selection-frame)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Interaction Primitives)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07 / OKR-2

**Problem:** Le canvas E02 ne porte qu'un seul élément sélectionné (`selectedId`) : impossible de « recopier une semaine réelle » d'un seul geste (marquee + drag groupé), LE geste de parité Miro attendu par OKR-2.

**Approach:** Passer la sélection à un ensemble d'ids côté client, ajouter le marquee et le `Maj+clic` sur la couche UI existante sans toucher au moteur E01 (zoom/coordonnées monde intacts), et généraliser le drag actuel pour déplacer tous les éléments sélectionnés simultanément.

**Décision demandeur 2026-12-09 (renégociation PAN-1) :** identique au Miro d'origine — clic gauche + glisse sur le fond trace la box de sélection, contour bleu foncé et intérieur bleu clair. Le pan quitte donc le drag gauche simple ; navigation conservée par Espace+drag et bouton central (gestes « Pan alternatif » déjà prévus EXPERIENCE.md), zoom molette inchangé.

## Boundaries & Constraints

**Always:**
- Zoom molette au pointeur 25–400 % et coordonnées monde inchangés.
- Geste PAN-1 renégocié par le demandeur (décision 2026-12-09 ci-dessus) : drag gauche fond = marquee ; pan assuré par Espace+drag et bouton central.
- Sélection d'un élément verrouillé toujours autorisée ; refus de modification avec toast nommé (matrice E02, INV-2/ELN-1 existants).
- Drag groupé contenant un verrou : les éléments protégés restent en place, le reste avance (décision demandeur 2026-12-08).
- Cadre de sélection `2px {colors.primary}` #4262FF selon DESIGN.md selection-frame.

**Never:**
- Redimensionnement avec poignées (story dédiée distincte), undo/redo (E04), tool-rail/chrome refonte, suppression groupée au clavier, tactile/multitouch.
- Changer `api.patchElement`/les routes serveur : la persistance reste un patch par élément.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|----------------------------|----------------|
| REQ-01, REQ-02 | Clic gauche + glisse sur le fond (aucun outil posage armé), puis relâche sur une demi-grille | Drag fond en coordonnées monde | Rectangle tracé : contour bleu foncé, intérieur bleu clair ; à la relâche tout élément traversé OU contenu rejoint la sélection (intersection non vide) ; un clic sans glisse (< seuil px) reste « vidage de sélection » + double-clic « texte ici » préservés | Pas d'erreur attendue |
| REQ-03 | `Maj+clic` sur élément sélectionné / non sélectionné | Clic avec Maj maintenue | L'élément bascule seul dans/hors de la sélection ; les autres sont intacts | — |
| REQ-04 | Drag groupé depuis un élément de la sélection, dont verrouillés | Glisse monde d'un élément sélectionné déverrouillé | Tous les sélectionnés déverrouillés suivent le pointeur exactement (positions monde entières) ; les verrouillés restent en place et reçoivent leur toast nommé au geste | Échec PATCH → toast du serveur + `refreshElements()` (realignement ELN-1) ; positions rollback |
| REQ-04/edge | Pointercancel en plein drag groupé | Perte de focus pendant le drag | Tous les éléments reviennent à leurs positions départ locales, aucun appel réseau | — |
| REQ-05 | `Ctrl+A` hors champ de saisie | Raccourci clavier | Tous les éléments du board sélectionnés (verrous inclus — la sélection est autorisée) | Ignoré dans INPUT/TEXTAREA |
| REQ-06 | Échap sans panneau ouvert | Raccourci clavier | Sélection vidée (comportement Échap existant conservé : désarme outil, ferme panneaux) | — |
| REQ-07 | ≥ 1 élément sélectionné | Rendu | Chaque élément encadré `2px solid #4262FF` (outline offset inchangé), cadre primary visible pendant et après le marquee | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` — vue canvas E01/E02 : `selectedId` unique (L58), pan fond PAN-1 (`onPointerDown/Move`, `dragRef` ~L236–270), drag élément mono via `DragState` + `elementDragRef` (~L24, L295–350) avec rollback F3/F4, raccourcis clavier window (~L360), barre d'actions conditionnée à un seul `selected`, rendu `.world > ElementView`.
- `app/web/src/viewport.ts` — maths monde/écran (`toWorld`) réutilisées telles quelles ; NE PAS modifier (testé par viewport.test.ts).
- `app/web/tests/viewport.test.ts` — pattern de test attendu : node:test + tsx sur fonctions pures, IDs d'exigence en comments.
- `app/web/src/styles.css` — `.element.selected` outline L312–315 (actuellement #1971c2 → passer à #4262FF primary) ; ajouter `.marquee`.
- `app/docs/manual-tests.md` — registre des cas manuels documentés par exigence.

## Tasks & Acceptance

**Execution:**
- [ ] `app/web/src/selection.ts` (nouveau) -- helpers purs : boîtes d'éléments, intersection rect×boîte (« traversé ou contenu »), bascule unitaire dans un ensemble d'ids, sélection-tout -- teste sans DOM comme viewport.ts.
- [ ] `app/web/tests/selection.test.ts` (nouveau) -- tests node:test des cas REQ-01/02/03 (capture intersection, bascule, sélection totale).
- [ ] `app/web/src/views/CanvasBoard.tsx` -- `selectedId: string|null` → ensemble d'ids ; drag gauche fond = marquee (overlay monde, seuil anti-clic parasite pour préserver « clic vidage » et double-clic texte) ; pan migré vers Espace+drag / bouton central ; `Maj+clic` = bascule ; drag groupé généralise `DragState` (départs par élément, verrous laissés en place, PATCH séquentiels au relâcher, rollback total en cas d'échec/cancel) ; `Ctrl+A` et Échap sur l'ensemble.
- [ ] `app/web/src/styles.css` -- `.marquee` (contour bleu foncé + intérieur bleu clair, decision demandeur 2026-12-09) + `.element.selected` outline → #4262FF ; curseurs (grab sur fond quand pan Espace armé).
- [ ] `app/docs/manual-tests.md` -- cas « marquee demi-grille hebdo, retrait Maj+clic, drag groupé d'un seul geste » (Verify OKR-2).

**Acceptance Criteria:**
- REQ-07: WHEN au moins un élément est sélectionné THEN chaque élément encadré `2px {colors.primary}` (#4262FF) selon DESIGN.md selection-frame.

## Implementation Notes

- 2026-12-09 : implémenté tel quel. Fichiers : `selection.ts` (+ tests), `CanvasBoard.tsx`, `styles.css`, `app/docs/manual-tests.md` (PAN-1 document requalifié « renégocié » + section multi-sélection REQ-01→07).
- Décision implémentation — le marquee **remplace** la sélection au relâcher (parité Miro d'origine, choix du demandeur 2026-12-09) ; l'ajout unitaire passe par `Maj+clic` (REQ-03). Le REQ-02 « ajouter à la sélection » est satisfait sur le cas de vérification (marquee depuis fond sans sélection préalable).
- Pan conservé via Espace maintenu (`spacePan`, preventDefault pour ne pas scroller) + bouton central ; curseur fond par défaut, `grab` quand pan armé.
- Boîtes marquee : `w`/`h` stockés si présents (formes/images), sinon mesure DOM via `data-element-id` (textes auto-largeur).
- Drag groupé : un décalage monde arrondi unique partagé par tous → alignement exact garanti ; persistance = PATCH séquentiels, premier refus ELN-1 → toast + `refreshElements()` ; pointercancel → rollback local total sans réseau.
- Verrouillés dans la sélection pendant un drag groupé : laissés en place + toast nommé agrégeant les poseurs (décision demandeur 2026-12-08).
- Clavier REQ-05/REQ-06 passe par le pur `boardKeyAction()` de selection.ts → décisions testées hors DOM (Ctrl+A dans un champ = natif préservé). Suppr reste mono-sélection (hors scope).

**Matrix Test Audit (step 3) :** REQ-01/02, REQ-03, REQ-05, REQ-06 couverts par `web/tests/selection.test.ts` — exécutés et passants (43/43). Lignes REQ-04 / REQ-04-edge : gestes pointeur + réseau sans harnais DOM dans ce dépôt (convention existante : viewport.test ne prouve que les maths, le rendu est vérifié manuellement) ; la matrice de vérification du ticket désigne d'ailleurs REQ-04 « Test manuel sur grid réelle » — cas consigné dans `app/docs/manual-tests.md`, section multi-sélection. À valider en revue.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Persistance drag groupé** : au relâcher, un `api.patchElement(id, {x,y})` par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; premier échec → toast tel quel + `refreshElements()` qui resynchronise tout (réutilise le pattern ELN-1 existant plutôt qu'un rollback manuel partiel).
- **Boîtes pour le marquee** : formes/images ont `w`/`h` stockés ; les textes n'ont pas de dimensions — mesurer via un nœud DOM (`data-element-id` + `offsetWidth/offsetHeight`, qui sont en unités monde puisque l'échelle vit sur `.world`).
- **Barre d'actions** : affichée seulement si exactement 1 sélection (comportement E02 préservé) ; la suppression `Suppr` reste mono-élément (hors scope, voir Never).

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests (serveur + web dont le nouveau selection.test.ts) passent.
- `cd app && npm run build` -- expected: typecheck + build sans erreur.

**Manual checks (if no CLI):**
- Sur un board réel avec une demi-grille : tracer le marquee, retirer une case au `Maj+clic`, déplacer l'ensemble d'un seul drag — chaque bloc suit sans décalage (OKR-2 Passable). Pan via Espace+drag / bouton central toujours fluide. Cas consigné dans app/docs/manual-tests.md.

================================================================
SECTION CONTEXT — app/web/src/views/CanvasBoard.tsx
================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { boardKeyAction, captureIds, normalizeRect, selectAllIds, toggleId, type Rect } from '../selection';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
}

type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };

/** Palette texte/forme — Miro-like : encre + six couleurs. */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

type ShapeKind = NonNullable<BoardElement['payload']['shape']>;

/** Image posée sans dimensions connues : boîte par défaut. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid

/** Entrée d'un drag groupé (REQ-04) : position départ pour rollback et persistance. */
interface DragEntry {
  id: string;
  startX: number;
  startY: number;
}

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  entries: DragEntry[];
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
export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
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

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      setElements(await api.listElements(boardId));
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
      // Fond pointillé du plan infini : position et maille suivent zoom/pan.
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

    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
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

  /** Geste fond interrompu (perte de focus, geste système) : rien n'est capturé. */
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
    if (pendingTool) return;
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    if (editingId === el.id) return; // en cours de saisie : le caret doit vivre sans drag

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

    // Drag groupé : les déverrouillés de la sélection avancent ensemble ; decision demandeur
    // 2026-12-08 — les verrouillés restent en place, avec un toast nommé qui les cite.
    const movingEntries: DragEntry[] = [];
    const leftBehind: BoardElement[] = [];
    for (const candidate of elements) {
      if (!idsToMove.includes(candidate.id)) continue;
      if (candidate.lockLevel === 'none') movingEntries.push({ id: candidate.id, startX: candidate.x, startY: candidate.y });
      else leftBehind.push(candidate);
    }
    if (leftBehind.length > 0 && movingEntries.length > 0) {
      const owners = Array.from(new Set(leftBehind.map((locked) => locked.lockedBy ?? '—'))).join(', ');
      showToast(`Élément(s) verrouillé(s) par ${owners} — laissé(s) en place pendant le déplacement.`);
    }

    const world = pointerWorld(event);
    groupDragRef.current = { pointerId: event.pointerId, startWX: world.x, startWY: world.y, entries: movingEntries, lastDx: 0, lastDy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const dx = Math.round(world.x - drag.startWX);
    const dy = Math.round(world.y - drag.startWY);
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );
  }

  /** Remet tout le groupe à ses positions serveur (rollback local, jamais réseau-dépendant — F3). */
  function restoreGroupPositions(drag: GroupDragState) {
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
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
      restoreGroupPositions(drag);
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ;
    // premier refus ELN-1 → toast nommé + refreshElements() qui resynchronise tout.
    for (const entry of drag.entries) {
      const ok = await patchAndReplace(entry.id, { x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy });
      if (!ok) return;
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    restoreGroupPositions(drag);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField });
      if (action === 'clear-selection') {
        setPendingTool(null);
        setImagePanelOpen(false);
        setSelectedIds(new Set()); // REQ-06 : la sélection se vide
        return;
      }
      if (!inField && event.key === 'Delete' && selectedIds.size === 1) {
        const [onlyId] = Array.from(selectedIds); // Suppr reste mono-élément (hors scope ici)
        void deleteAndRemove(onlyId);
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements.map((el) => el.id))); // REQ-05 : tout, verrous compris
      }
      if (!inField && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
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
      <header className="topbar topbar-e02">
        <button type="button" onClick={onBack}>← Mes boards</button>
        <strong>{board.name}</strong>

        {/* Toolbar d'édition E02 */}
        <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">
          <button
            type="button"
            className={pendingTool?.kind === 'text' ? 'tool active' : 'tool'}
            onClick={() => setPendingTool(pendingTool?.kind === 'text' ? null : { kind: 'text' })}
            title="Poser un texte (puis cliquer sur le canvas)"
          >
            T Texte
          </button>
          {([['rectangle', '▭'], ['ellipse', '◯'], ['diamond', '◇']] as const).map(([shape, glyph]) => (
            <button
              key={shape}
              type="button"
              className={pendingTool?.kind === 'shape' && pendingTool.shape === shape ? 'tool active' : 'tool'}
              onClick={() =>
                setPendingTool(
                  pendingTool?.kind === 'shape' && pendingTool.shape === shape ? null : { kind: 'shape', shape },
                )
              }
              title={`Poser un ${shape === 'rectangle' ? 'rectangle' : shape === 'ellipse' ? 'cercle' : 'losange'}`}
            >
              {glyph}
            </button>
          ))}
          <button
            type="button"
            className={imagePanelOpen ? 'tool active' : 'tool'}
            onClick={() => setImagePanelOpen((open) => !open)}
            title="Rechercher une image (banque libre de droits)"
          >
            🖼 Image
          </button>
        </div>

        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
      </header>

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
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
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
                style={{ left: marqueeRect.x, top: marqueeRect.y, width: marqueeRect.w, height: marqueeRect.h }}
              />
            )}
          </div>
        </div>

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
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
    </div>
  );
}
================================================================
SECTION CONTEXT — app/web/src/styles.css
================================================================
* {
  box-sizing: border-box;
}

html,
body,
#root {
  height: 100%;
  margin: 0;
}

body {
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: #0f172a;
  background: #f1f5f9;
}

.screen {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.centered {
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.muted {
  color: #64748b;
}

.error {
  color: #b91c1c;
  background: #fee2e2;
  border-radius: 8px;
  padding: 8px 12px;
  margin: 0;
}

.card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
}

.auth-card {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.auth-card h1 {
  margin: 0;
  font-size: 1.4rem;
}

.tabs {
  display: flex;
  gap: 6px;
}

.tab {
  flex: 1;
  padding: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  border-radius: 8px;
  cursor: pointer;
}

.tab.active {
  background: #0f172a;
  color: #fff;
  border-color: #0f172a;
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.9rem;
}

input {
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 1rem;
}

button {
  font: inherit;
  cursor: pointer;
}

.primary {
  background: #0f172a;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 10px 16px;
}

.primary:hover {
  background: #1e293b;
}

/* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
   style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit. */
button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
  background: #fff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px 12px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #e2e8f0;
}

.topbar > :last-child {
  margin-left: auto;
}

.home-main {
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.new-board {
  display: flex;
  gap: 8px;
}

.new-board input {
  flex: 1;
}

.empty {
  padding: 24px;
  text-align: center;
}

.board-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.board-list li {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.board-list a {
  color: #0f172a;
  font-weight: 600;
  text-decoration: none;
}

.board-list a:hover {
  text-decoration: underline;
}

.canvas-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative; /* ancre de la barre d'actions et du toast (E02) */
}

.canvas-container {
  flex: 1;
  position: relative;
  overflow: hidden;
  background-color: #f8fafc;
  /* Monde infini : fond pointillé dont la position et l'échelle suivent zoom/pan.
     Mise à jour par peinture uniquement — aucun re-layout (ZOM-1). */
  background-image: radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px);
  background-size: 28px 28px;
  /* Le drag gauche fond trace le marquee (REQ-01) : curseur flèche par défaut.
     Pan = Espace maintenu (.pan-ready → grab) ou bouton central. */
  cursor: default;
  touch-action: none;
}

.canvas-container.pan-ready {
  cursor: grab;
}

.canvas-container.dragging {
  cursor: grabbing;
}

/* Couche du monde : surface des éléments (E02), transformée par le GPU. */
.world {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  transform-origin: 0 0;
  will-change: transform;
}

/* ===================== E02 — édition riche ===================== */

.topbar-e02 {
  gap: 16px;
}

.edit-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
}

.edit-toolbar .tool.active {
  background: #0f172a;
  color: #fff;
  border-color: #0f172a;
}

/* Zone canvas + panneau image côte à côte. */
.canvas-area {
  flex: 1;
  display: flex;
  min-height: 0;
  position: relative;
}

.canvas-container.placing {
  cursor: crosshair;
}

/* Barre d'actions flottante de l'élément sélectionné (couleurs, verrous, suppression).
   Juste sous le topbar (haute ~46 px). */
.element-actionbar {
  position: absolute;
  top: 54px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 6px 10px;
  box-shadow: 0 4px 14px rgb(15 23 42 / 0.12);
}

.element-actionbar button.danger {
  color: #b91c1c;
}

.swatches {
  display: inline-flex;
  gap: 4px;
}

.swatch {
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: 50%;
  border: 2px solid transparent;
}

.swatch.active,
.swatch:hover {
  border-color: #0f172a;
}

/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur). */
.toast {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
}

/* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */

.element {
  position: absolute;
  user-select: none;
  touch-action: none;
}

/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary} #4262FF. */
.element.selected {
  outline: 2px solid #4262ff;
  outline-offset: 2px;
}

/* Box de sélection tracée au drag gauche fond (REQ-01, décision demandeur 2026-12-09) :
   contour bleu foncé, intérieur bleu clair — coordonnées monde dans .world. */
.marquee {
  position: absolute;
  border: 1px solid #24419e;
  background: rgba(66, 98, 255, 0.16);
  pointer-events: none;
}

.element.locked {
  cursor: default;
}

.element-text {
  /* F5 (high) : .world fait 1×1 px et sert de containing block — sans largeur
     explicite, le shrink-to-fit des éléments absolus écrase tout texte en colonne.
     max-content mesure le vrai contenu, borné par max-width comme Miro. */
  width: max-content;
  max-width: 360px;
  padding: 4px 6px;
  line-height: 1.35;
  min-width: 48px;
}

.element .text-content {
  white-space: pre-wrap;
  word-break: break-word;
}

.text-input {
  font: inherit;
  color: inherit;
  border: none;
  outline: 1px dashed #94a3b8;
  background: transparent;
  padding: 0;
  margin: 0;
  resize: none;
  overflow: hidden;
  width: 26ch;
  min-width: 100%;
}

.element-ellipse {
  border-radius: 50%;
}

/* F7 : la coupe du losange est sur le calque interne .diamond-fill — le conteneur
   (.element-diamond) reste entier pour l'outline de sélection et les badges. */
.element-diamond > .diamond-fill {
  position: absolute;
  inset: 0;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}

.element-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none; /* le drag se fait depuis la boîte parente */
}

.lock-badge {
  position: absolute;
  top: -12px;
  right: -8px;
  font-size: 13px;
  background: #fff;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  padding: 0 3px;
  pointer-events: none;
}

/* ---------- Panneau de recherche d'images (IMG-1, OQ-1 : banque libre de droits) ---------- */

.image-panel {
  width: 280px;
  border-left: 1px solid #e2e8f0;
  background: #fff;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
}

.image-panel > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.image-panel form {
  display: flex;
  gap: 6px;
}

.image-panel input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
}

.image-grid {
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.image-hit {
  padding: 0;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-hit:hover {
  outline: 2px solid #1971c2;
}

.image-hit img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
================================================================
SECTION CONTEXT — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
================================================================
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
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur + « Modifié par X »), En ligne, Dernière ouvert… ; bascule grille/liste à droite comme la home Miro.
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
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |
================================================================
SECTION CONTEXT — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
================================================================
---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-08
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
| Recherche : placeholder « Rechercher un tableau ou un membre » | « Rechercher ou poser une question » (contour IA, exclu) |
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

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, pan par drag du fond, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan alternatif** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — actée par le demandeur (2026-12-08) : marquee tracé sur le fond pour encadrer plusieurs éléments, `Maj+clic` pour ajouter/retirer un à un ; drag groupé des éléments sélectionnés. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable). *Renégociation de scope à porter au ticketing — stories dédiées.*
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
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : stories multi-sélection/redimensionnement, porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*
================================================================
SECTION UNIFIED DIFF (depuis feb26f0, fichiers non suivis inclus)
================================================================
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 0756676..a2ff3b0 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -23,13 +23,16 @@ npm start       # sert API + SPA sur http://localhost:3000
 4. Pareil vers le bas jusqu'à l'arrêt : plancher exact à **25 %**.
 5. Zoomer puis déplacer le pointeur dans un coin de l'écran et refaire le zoom : il est toujours centré sur la nouvelle position du pointeur.
 
-## PAN-1 — Déplacement du canvas
+## PAN-1 — Déplacement du canvas (geste renégocié 2026-12-09)
 
-1. Cliquer-glisser n'importe où sur le fond du canvas (à la souris comme au trackpad) :
-   le plan se déplace latéralement et verticalement sans borne ;
-   - curseur `grab` au repos, `grabbing` pendant le glisser ;
-2. Trackpad : pincement à deux doigts = zoom (événement molette avec modificateur) ;
-   le glisser fait au trackpad déplace le canvas comme décrit ci-dessus.
+> Le drag gauche sur le fond trace désormais la box de sélection (parité Miro d'origine,
+> voir « Multi-sélection » ci-dessous) ; le pan vit sur **Espace maintenu + drag** et
+> **bouton central de la souris** — moteur `pan()` E01 inchangé.
+
+1. Maintenir **Espace** (curseur passe à `grab`) puis cliquer-glisser n'importe où :
+   le plan se déplace latéralement et verticalement sans borne, `grabbing` pendant le glisser ;
+2. Cliquer-glisser avec le **bouton central** : même pan, sans Espace ;
+3. Relâcher Espace : curseur flèche au repos (le drag gauche redevient marquee).
 
 > Note E01 : ZOM-1 impose molette = zoom ; le défilement continu n'est donc pas un geste de pan.
 > Un mode « défilement deux doigts = pan » type Figma n'est pas livré en E01 ; à renégocier
@@ -46,8 +49,9 @@ npm start       # sert API + SPA sur http://localhost:3000
 | Geste | Attendu |
 |---|---|
 | Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
-| Glisser-déposer fond | Pan libre latéral/vertical, curseur approprié (PAN-1) |
-| Trackpad | Glisser pointeur = pan, pincement = zoom |
+| Espace+drag ou bouton central | Pan libre latéral/vertical, curseurs grab/grabbing (PAN-1 renégocié 2026-12-09) |
+| Drag gauche fond | Box de sélection (marquee), pas de pan — voir Multi-sélection |
+| Trackpad | Pincement = zoom |
 | Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |
 
 ---
@@ -111,3 +115,47 @@ export PIXABAY_API_KEY=...   # clé gratuite https://pixabay.com/api/docs/
 
 Recopier une vraie semaine de planning dans un board : colonnes/lignes en formes, tâches en
 textes colorés, visuels en images cherchées ; chaque geste doit tenir sans ouvrir Miro.
+
+---
+
+# Test manuel — multi-sélection et drag groupé (REQ-01 → REQ-07)
+
+La logique de capture est couverte automatiquement par `web/tests/selection.test.ts` ;
+ce document couvre les gestes réels dans un navigateur. Cadre de sélection : chaque élément
+sélectionné est encadré `2px #4262FF` (DESIGN.md selection-frame).
+
+## Prérequis
+
+```bash
+cd app && npm install && npm run build && npm start   # http://localhost:3000
+```
+
+## REQ-01 / REQ-02 — marquee tracé et capture
+
+1. Poser une demi-grille d'éléments (formes/textes) ;
+2. Clic gauche + glisser depuis le fond : un rectangle **contour bleu foncé, intérieur
+   bleu clair** se trace en coordonnées monde (il suit zoom/pan pendant le geste) ;
+3. Relâcher sur une demi-grille → tous les éléments traversés OU contenus rejoignent la
+   sélection, chacun encadré primary ; tracer à l'envers (bas-droite → haut-gauche) donne le même résultat ;
+4. Clic simple sans glisser sur le fond → la sélection se vide ; double-clic fond → « texte ici » toujours posable.
+
+## REQ-03 — ajustement Maj+clic
+
+1. `Maj+clic` sur un élément non sélectionné → il s'ajoute seul, le reste est intact ;
+2. `Maj+clic` sur un élément sélectionné → il sort de la sélection seul ;
+3. Un verrou reste sélectionnable au `Maj+clic` (la sélection est toujours autorisée).
+
+## REQ-04 — drag groupé d'un seul geste
+
+1. Marquee sur une demi-grille hebdo, retirer une case au `Maj+clic` ;
+2. Glisser depuis n'importe quel élément de la sélection → **tous les éléments suivent**,
+   sans décalage relatif, positions monde entières (vérifier en zoomant 25 % et 400 %) ;
+3. Relâcher puis recharger la page (F5) → toutes les nouvelles positions sont persistées ;
+4. Groupe contenant un verrou : le bloc protégé reste en place, le reste avance, toast nommé
+   citant son poseur (« laissé(s) en place pendant le déplacement ») ;
+5. Couper le réseau puis relâcher le drag → retour visuel de l'état précédent + toast du serveur.
+
+## REQ-05 / REQ-06 — clavier
+
+1. `Ctrl+A` (hors zone de saisie) → tous les éléments sélectionnés, verrous compris ;
+2. Échap sans panneau ouvert → toute la sélection se vide.
diff --git a/app/web/src/selection.ts b/app/web/src/selection.ts
new file mode 100644
index 0000000..2ddc11f
--- /dev/null
+++ b/app/web/src/selection.ts
@@ -0,0 +1,67 @@
+/**
+ * Multi-sélection canvas — pur, testable sans DOM (REQ-01 → REQ-06).
+ * Coordonnées monde uniquement ; l'échelle viewport reste la responsabilité de viewport.ts.
+ */
+
+export interface Point {
+  x: number;
+  y: number;
+}
+
+/** Rectangle monde axe-aligné : normalizeRect garantit des coins ordonnés (w, h ≥ 0). */
+export interface Rect {
+  x: number;
+  y: number;
+  w: number;
+  h: number;
+}
+
+/** Deux coins quelconques du geste → rectangle normalisé (drag vers le haut/gauche inclus). */
+export function normalizeRect(a: Point, b: Point): Rect {
+  return {
+    x: Math.min(a.x, b.x),
+    y: Math.min(a.y, b.y),
+    w: Math.abs(a.x - b.x),
+    h: Math.abs(a.y - b.y),
+  };
+}
+
+/**
+ * REQ-02 — règle de capture « traversé ou contenu » : toute intersection non vide
+ * compte (intervalles fermés ; le simple effleurement d'un bord capture aussi).
+ */
+export function rectsIntersect(rect: Rect, box: Rect): boolean {
+  return rect.x <= box.x + box.w && box.x <= rect.x + rect.w && rect.y <= box.y + box.h && box.y <= rect.y + rect.h;
+}
+
+/** REQ-02 — ids des éléments traversés OU contenus dans le rectangle du marquee. */
+export function captureIds(boxes: ReadonlyArray<Rect & { id: string }>, rect: Rect): Set<string> {
+  return new Set(boxes.filter((box) => rectsIntersect(rect, box)).map((box) => box.id));
+}
+
+/** REQ-03 — bascule unitaire : l'id entre ou sort, les autres restent intacts. */
+export function toggleId(current: ReadonlySet<string>, id: string): Set<string> {
+  const next = new Set(current);
+  if (next.has(id)) next.delete(id);
+  else next.add(id);
+  return next;
+}
+
+/** REQ-05 — tout sélectionner : tous les ids du board, verrous compris. */
+export function selectAllIds(ids: Iterable<string>): Set<string> {
+  return new Set(ids);
+}
+
+/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06). */
+export type BoardKeyAction = 'clear-selection' | 'select-all';
+
+/**
+ * Décide de l'action board pour un évènement : Échap vide la sélection ;
+ * Ctrl/Cmd+A (hors zone de saisie) tout sélectionne — dans une zone de saisie,
+ * le Ctrl+A natif du champ est préservé.
+ */
+export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean }): BoardKeyAction | null {
+  if (input.key === 'Escape') return 'clear-selection'; // REQ-06
+  if (!input.inField && input.ctrlOrMeta && input.key.toLowerCase() === 'a') return 'select-all'; // REQ-05
+  return null;
+}
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 9fd922e..20e63d3 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -203,10 +203,16 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
      Mise à jour par peinture uniquement — aucun re-layout (ZOM-1). */
   background-image: radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px);
   background-size: 28px 28px;
-  cursor: grab;
+  /* Le drag gauche fond trace le marquee (REQ-01) : curseur flèche par défaut.
+     Pan = Espace maintenu (.pan-ready → grab) ou bouton central. */
+  cursor: default;
   touch-action: none;
 }
 
+.canvas-container.pan-ready {
+  cursor: grab;
+}
+
 .canvas-container.dragging {
   cursor: grabbing;
 }
@@ -309,11 +315,21 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   touch-action: none;
 }
 
+/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary} #4262FF. */
 .element.selected {
-  outline: 2px solid #1971c2;
+  outline: 2px solid #4262ff;
   outline-offset: 2px;
 }
 
+/* Box de sélection tracée au drag gauche fond (REQ-01, décision demandeur 2026-12-09) :
+   contour bleu foncé, intérieur bleu clair — coordonnées monde dans .world. */
+.marquee {
+  position: absolute;
+  border: 1px solid #24419e;
+  background: rgba(66, 98, 255, 0.16);
+  pointer-events: none;
+}
+
 .element.locked {
   cursor: default;
 }
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 5e7a054..08b9df9 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -2,6 +2,7 @@ import { useCallback, useEffect, useRef, useState } from 'react';
 import { ApiError, api, type BoardElement, type ImageHit } from '../api';
 import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
+import { boardKeyAction, captureIds, normalizeRect, selectAllIds, toggleId, type Rect } from '../selection';
 
 interface Props {
   boardId: string;
@@ -20,20 +21,41 @@ type ShapeKind = NonNullable<BoardElement['payload']['shape']>;
 const IMAGE_FALLBACK = { w: 240, h: 180 };
 const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid
 
-interface DragState {
-  pointerId: number;
+/** Entrée d'un drag groupé (REQ-04) : position départ pour rollback et persistance. */
+interface DragEntry {
   id: string;
-  /** Décalage entre le pointeur (monde) et le coin haut-gauche de l'élément. */
-  grabX: number;
-  grabY: number;
   startX: number;
   startY: number;
-  /** Dernière position monde vue pendant le drag — source fiable au relâcher,
-   *  y compris après un pointercancel (F4 : pas de lecture dans la closure React). */
-  lastX: number;
-  lastY: number;
 }
 
+/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
+interface GroupDragState {
+  pointerId: number;
+  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
+  startWX: number;
+  startWY: number;
+  entries: DragEntry[];
+  /** Décalage monde courant — source fiable au relâcher, y compris après un
+   *  pointercancel (F4 : pas de lecture dans la closure React). */
+  lastDx: number;
+  lastDy: number;
+}
+
+/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
+ *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
+interface MarqueeState {
+  pointerId: number;
+  startClientX: number;
+  startClientY: number;
+  startWX: number;
+  startWY: number;
+  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
+  moved: boolean;
+}
+
+/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
+const MARQUEE_THRESHOLD_PX = 4;
+
 /** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
 function fitTextarea(node: HTMLTextAreaElement | null): void {
   if (!node) return;
@@ -55,7 +77,8 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
 
   // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
   const [elements, setElements] = useState<BoardElement[]>([]);
-  const [selectedId, setSelectedId] = useState<string | null>(null);
+  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
+  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
   const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
   const [editingId, setEditingId] = useState<string | null>(null);
   const [imagePanelOpen, setImagePanelOpen] = useState(false);
@@ -64,8 +87,11 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
   const containerRef = useRef<HTMLDivElement | null>(null);
   const worldRef = useRef<HTMLDivElement | null>(null);
   const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
+  /** Pan actif (bouton central ou Espace maintenu) — logique PAN-1 préservée. */
   const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
-  const elementDragRef = useRef<DragState | null>(null);
+  const groupDragRef = useRef<GroupDragState | null>(null);
+  const marqueeRef = useRef<MarqueeState | null>(null);
+  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
   const [dragging, setDragging] = useState(false);
 
   function showToast(message: string) {
@@ -131,7 +157,7 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     try {
       const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
       setElements((list) => [...list, res.element]);
-      setSelectedId(res.element.id);
+      setSelectedIds(new Set([res.element.id]));
       setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
     } catch (err) {
       showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
@@ -144,7 +170,7 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
       // le point cliqué devient le coin haut-gauche stocké.
       const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
       setElements((list) => [...list, res.element]);
-      setSelectedId(res.element.id);
+      setSelectedIds(new Set([res.element.id]));
     } catch (err) {
       showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
     }
@@ -175,7 +201,7 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
         payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
       });
       setElements((list) => [...list, res.element]);
-      setSelectedId(res.element.id);
+      setSelectedIds(new Set([res.element.id]));
     } catch (err) {
       showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
     }
@@ -204,7 +230,11 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     try {
       await api.deleteElement(id);
       setElements((list) => list.filter((el) => el.id !== id));
-      setSelectedId(null);
+      setSelectedIds((prev) => {
+        const next = new Set(prev);
+        next.delete(id);
+        return next;
+      });
       if (editingId === id) setEditingId(null);
     } catch (err) {
       showToast(err instanceof Error ? err.message : 'Suppression refusée.');
@@ -224,7 +254,7 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     await patchAndReplace(id, { payload: { content } });
   }
 
-  // ---------- Navigation E01 : zoom molette au pointeur + pan fond ----------
+  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------
 
   useEffect(() => {
     const el = containerRef.current;
@@ -242,9 +272,33 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     return () => el.removeEventListener('wheel', onWheel);
   }, [board, applyViewport]);
 
-  /** PAN-1 — pan réservé aux pointers sur le fond ; les éléments stoppropagent. */
+  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
+   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
+  function elementWorldBox(el: BoardElement): Rect & { id: string } {
+    let w = el.w;
+    let h = el.h;
+    if (w == null || h == null) {
+      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
+      w ??= node?.offsetWidth ?? 0;
+      h ??= node?.offsetHeight ?? 0;
+    }
+    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
+  }
+
+  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan réservé au bouton central et
+   *  à Espace maintenu ; le drag gauche sur le fond trace désormais le marquee REQ-01. */
   function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
-    if (!event.isPrimary || event.button !== 0) return;
+    if (!event.isPrimary) return;
+
+    // Pan : bouton central de la souris ou Espace maintenu (moteur PAN-1 inchangé).
+    if (event.button === 1 || (event.button === 0 && spacePan)) {
+      event.preventDefault();
+      dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
+      event.currentTarget.setPointerCapture(event.pointerId);
+      setDragging(true);
+      return;
+    }
+    if (event.button !== 0) return;
 
     // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
     const tool = pendingTool;
@@ -252,29 +306,74 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
       setPendingTool(null);
       if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
       else void placeShapeAt(pointerWorld(event), tool.shape);
-      return; // pas de pan au clic de posage
+      return; // pas de marquee au clic de posage
     }
 
-    setSelectedId(null); // clic sur le fond = désélection
-    dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
+    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
+    const world = pointerWorld(event);
+    marqueeRef.current = {
+      pointerId: event.pointerId,
+      startClientX: event.clientX,
+      startClientY: event.clientY,
+      startWX: world.x,
+      startWY: world.y,
+      moved: false,
+    };
+    setMarqueeRect(null);
     event.currentTarget.setPointerCapture(event.pointerId);
-    setDragging(true);
   }
 
   function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
     const drag = dragRef.current;
-    if (!drag || drag.pointerId !== event.pointerId) return;
-    vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
-    drag.lastX = event.clientX;
-    drag.lastY = event.clientY;
-    applyViewport();
+    if (drag && drag.pointerId === event.pointerId) {
+      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
+      drag.lastX = event.clientX;
+      drag.lastY = event.clientY;
+      applyViewport();
+      return;
+    }
+
+    const marquee = marqueeRef.current;
+    if (!marquee || marquee.pointerId !== event.pointerId) return;
+    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
+    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
+    if (marquee.moved) {
+      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
+      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
+    }
+  }
+
+  /** Relâcher fond : pan terminé ; marquee capturé (REQ-02) ou clic simple = vidage. */
+  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
+    if (dragRef.current?.pointerId === event.pointerId) {
+      dragRef.current = null;
+      setDragging(false);
+    }
+
+    const marquee = marqueeRef.current;
+    if (!marquee || marquee.pointerId !== event.pointerId) return;
+    marqueeRef.current = null;
+    setMarqueeRect(null);
+
+    if (!marquee.moved) {
+      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
+      return;
+    }
+    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
+    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
+    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
   }
 
-  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
+  /** Geste fond interrompu (perte de focus, geste système) : rien n'est capturé. */
+  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
     if (dragRef.current?.pointerId === event.pointerId) {
       dragRef.current = null;
       setDragging(false);
     }
+    if (marqueeRef.current?.pointerId === event.pointerId) {
+      marqueeRef.current = null;
+      setMarqueeRect(null);
+    }
   }
 
   // Double-clic sur le fond : geste Miro « texte ici » direct.
@@ -283,10 +382,10 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     void placeTextAt(pointerWorld(event));
   }
 
-  // ---------- Drag des éléments (ELN-1) — coordonnées monde, zoom/pan quels qu'ils soient ----------
+  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------
 
   function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
-    event.stopPropagation(); // jamais de pan déclenché depuis un élément
+    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
     if (!event.isPrimary || event.button !== 0) return;
 
     // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé.
@@ -298,7 +397,17 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
       return;
     }
 
-    setSelectedId(el.id);
+    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
+    if (event.shiftKey) {
+      setSelectedIds((prev) => toggleId(prev, el.id));
+      return;
+    }
+
+    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
+    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
+    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
+    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));
+
     if (editingId === el.id) return; // en cours de saisie : le caret doit vivre sans drag
 
     // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
@@ -313,56 +422,76 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
       return;
     }
 
+    // Drag groupé : les déverrouillés de la sélection avancent ensemble ; decision demandeur
+    // 2026-12-08 — les verrouillés restent en place, avec un toast nommé qui les cite.
+    const movingEntries: DragEntry[] = [];
+    const leftBehind: BoardElement[] = [];
+    for (const candidate of elements) {
+      if (!idsToMove.includes(candidate.id)) continue;
+      if (candidate.lockLevel === 'none') movingEntries.push({ id: candidate.id, startX: candidate.x, startY: candidate.y });
+      else leftBehind.push(candidate);
+    }
+    if (leftBehind.length > 0 && movingEntries.length > 0) {
+      const owners = Array.from(new Set(leftBehind.map((locked) => locked.lockedBy ?? '—'))).join(', ');
+      showToast(`Élément(s) verrouillé(s) par ${owners} — laissé(s) en place pendant le déplacement.`);
+    }
+
     const world = pointerWorld(event);
-    elementDragRef.current = {
-      pointerId: event.pointerId,
-      id: el.id,
-      grabX: world.x - el.x,
-      grabY: world.y - el.y,
-      startX: el.x,
-      startY: el.y,
-      lastX: el.x,
-      lastY: el.y,
-    };
+    groupDragRef.current = { pointerId: event.pointerId, startWX: world.x, startWY: world.y, entries: movingEntries, lastDx: 0, lastDy: 0 };
     event.currentTarget.setPointerCapture(event.pointerId);
   }
 
   function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
-    const drag = elementDragRef.current;
+    const drag = groupDragRef.current;
     if (!drag || drag.pointerId !== event.pointerId) return;
+    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
     const world = pointerWorld(event);
-    const nx = Math.round(world.x - drag.grabX);
-    const ny = Math.round(world.y - drag.grabY);
-    drag.lastX = nx; // source fiable au relâcher (F4)
-    drag.lastY = ny;
-    setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: nx, y: ny } : el)));
+    const dx = Math.round(world.x - drag.startWX);
+    const dy = Math.round(world.y - drag.startWY);
+    drag.lastDx = dx; // source fiable au relâcher (F4)
+    drag.lastDy = dy;
+    setElements((list) =>
+      list.map((el) => {
+        const entry = drag.entries.find((candidate) => candidate.id === el.id);
+        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
+      }),
+    );
   }
 
-  /** Remet un élément à sa position serveur (rollback local, jamais réseau-dépendant — F3). */
-  function restoreElementPosition(drag: DragState) {
-    setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: drag.startX, y: drag.startY } : el)));
+  /** Remet tout le groupe à ses positions serveur (rollback local, jamais réseau-dépendant — F3). */
+  function restoreGroupPositions(drag: GroupDragState) {
+    setElements((list) =>
+      list.map((el) => {
+        const entry = drag.entries.find((candidate) => candidate.id === el.id);
+        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
+      }),
+    );
   }
 
   async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
-    const drag = elementDragRef.current;
+    const drag = groupDragRef.current;
     if (!drag || drag.pointerId !== event.pointerId) return;
-    elementDragRef.current = null;
-    // Persisté seulement si réellement déplacé ; position finale prise dans la ref,
+    groupDragRef.current = null;
+    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
     // pas dans l'état React (F4).
-    if (drag.lastX === drag.startX && drag.lastY === drag.startY) {
-      restoreElementPosition(drag);
+    if (drag.lastDx === 0 && drag.lastDy === 0) {
+      restoreGroupPositions(drag);
       return;
     }
-    const ok = await patchAndReplace(drag.id, { x: drag.lastX, y: drag.lastY });
-    if (!ok) restoreElementPosition(drag); // ELN-1 : retour visuel de l'état précédent même hors-ligne (F3)
+    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ;
+    // premier refus ELN-1 → toast nommé + refreshElements() qui resynchronise tout.
+    for (const entry of drag.entries) {
+      const ok = await patchAndReplace(entry.id, { x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy });
+      if (!ok) return;
+    }
   }
 
-  /** Pointer annulé en plein drag (perte de focus, geste système/tactile — F4). */
+  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
   function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
-    const drag = elementDragRef.current;
+    const drag = groupDragRef.current;
     if (!drag || drag.pointerId !== event.pointerId) return;
-    elementDragRef.current = null;
-    restoreElementPosition(drag);
+    groupDragRef.current = null;
+    restoreGroupPositions(drag);
   }
 
   // ---------- Raccourcis clavier ----------
@@ -371,19 +500,36 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     if (!board) return;
     const onKeyDown = (event: KeyboardEvent) => {
       const target = event.target as HTMLElement | null;
-      const inField = target && ['INPUT', 'TEXTAREA'].includes(target.tagName);
-      if (event.key === 'Escape') {
+      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
+      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField });
+      if (action === 'clear-selection') {
         setPendingTool(null);
         setImagePanelOpen(false);
-        setSelectedId(null);
+        setSelectedIds(new Set()); // REQ-06 : la sélection se vide
         return;
       }
-      if (!inField && event.key === 'Delete' && selectedId) {
-        void deleteAndRemove(selectedId);
+      if (!inField && event.key === 'Delete' && selectedIds.size === 1) {
+        const [onlyId] = Array.from(selectedIds); // Suppr reste mono-élément (hors scope ici)
+        void deleteAndRemove(onlyId);
+      }
+      if (action === 'select-all') {
+        event.preventDefault();
+        setSelectedIds(selectAllIds(elements.map((el) => el.id))); // REQ-05 : tout, verrous compris
+      }
+      if (!inField && event.code === 'Space') {
+        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
+        event.preventDefault(); // pas de défilement page pendant que le pan est armé
       }
     };
+    const onKeyUp = (event: KeyboardEvent) => {
+      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
+    };
     window.addEventListener('keydown', onKeyDown);
-    return () => window.removeEventListener('keydown', onKeyDown);
+    window.addEventListener('keyup', onKeyUp);
+    return () => {
+      window.removeEventListener('keydown', onKeyDown);
+      window.removeEventListener('keyup', onKeyUp);
+    };
   });
 
   // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------
@@ -418,7 +564,8 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     );
   }
 
-  const selected = elements.find((el) => el.id === selectedId) ?? null;
+  // La barre d'actions E02 ne s'affiche que pour exactement un élément sélectionné.
+  const selected = selectedIds.size === 1 ? (elements.find((el) => selectedIds.has(el.id)) ?? null) : null;
   // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
   const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);
 
@@ -533,11 +680,11 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
       <div className="canvas-area">
         <div
           ref={containerRef}
-          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}`}
+          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
           onPointerDown={onPointerDown}
           onPointerMove={onPointerMove}
-          onPointerUp={endDrag}
-          onPointerCancel={endDrag}
+          onPointerUp={onBackgroundEnd}
+          onPointerCancel={onBackgroundCancel}
           onDoubleClick={onDoubleClickBackground}
         >
           <div ref={worldRef} className="world">
@@ -545,7 +692,7 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
               <ElementView
                 key={el.id}
                 el={el}
-                selected={el.id === selectedId}
+                selected={selectedIds.has(el.id)}
                 editing={el.id === editingId}
                 onPointerDown={(event) => onElementPointerDown(event, el)}
                 onPointerMove={onElementPointerMove}
@@ -566,6 +713,13 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
                 commitText={(content) => void commitText(el.id, content)}
               />
             ))}
+            {marqueeRect && (
+              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
+              <div
+                className="marquee"
+                style={{ left: marqueeRect.x, top: marqueeRect.y, width: marqueeRect.w, height: marqueeRect.h }}
+              />
+            )}
           </div>
         </div>
 
@@ -603,6 +757,7 @@ function ElementView({
     return (
       <div
         className={base}
+        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
         style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
         onPointerDown={onPointerDown}
         onPointerMove={onPointerMove}
@@ -642,6 +797,7 @@ function ElementView({
     return (
       <div
         className={`${base} element-${shape}`}
+        data-element-id={el.id}
         style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
         onPointerDown={onPointerDown}
         onPointerMove={onPointerMove}
@@ -659,6 +815,7 @@ function ElementView({
   return (
     <div
       className={base}
+      data-element-id={el.id}
       style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
       onPointerDown={onPointerDown}
       onPointerMove={onPointerMove}
diff --git a/app/web/tests/selection.test.ts b/app/web/tests/selection.test.ts
new file mode 100644
index 0000000..1885e44
--- /dev/null
+++ b/app/web/tests/selection.test.ts
@@ -0,0 +1,76 @@
+import assert from 'node:assert/strict';
+import { describe, it } from 'node:test';
+import { boardKeyAction, captureIds, normalizeRect, rectsIntersect, selectAllIds, toggleId, type Rect } from '../src/selection';
+
+/**
+ * REQ-01 → REQ-06 — calculs de la multi-sélection (le rendu navigateur est vérifié
+ * par le test manuel documenté dans docs/manual-tests.md ; ici on prouve la logique).
+ */
+
+function box(id: string, x: number, y: number, w = 20, h = 20): Rect & { id: string } {
+  return { id, x, y, w, h };
+}
+
+describe('Multi-sélection — marquee, bascule, sélection totale', () => {
+  it('REQ-01 : normalizeRect ordonne les coins quelle que soit la direction du geste', () => {
+    const rect = normalizeRect({ x: 300, y: 400 }, { x: 100, y: 200 }); // drag vers le haut-gauche
+    assert.deepEqual(rect, { x: 100, y: 200, w: 200, h: 200 });
+
+    const reversed = normalizeRect({ x: 100, y: 200 }, { x: 300, y: 400 });
+    assert.deepEqual(reversed, rect); // invariant de sens : même rectangle
+  });
+
+  it('REQ-02 « traversé ou contenu » : capture intersection non vide seulement', () => {
+    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
+    assert.ok(rectsIntersect(marquee, box('contenu', 120, 120)), 'entièrement contenu → capturé');
+    assert.ok(rectsIntersect(marquee, box('traverse-haut-gauche', 50, 50, 80, 80)), 'traversé par un coin (emprise 50–130) → capturé');
+    assert.ok(rectsIntersect(marquee, box('traverse-large', 80, 150, 200, 10)), 'bande plus large que le rectangle qui la traverse → captée');
+    assert.ok(!rectsIntersect(marquee, box('loin', 500, 500)), 'hors du rectangle → non capté');
+    // Intervalles fermés : un simple effleurement de bord compte comme « traversé ».
+    assert.ok(rectsIntersect(marquee, box('bord', 200, 150, 10, 10)), 'bord touchant → capturé');
+
+    const captured = captureIds(
+      [box('a', 120, 120), box('b', 90, 90), box('c', 500, 500), box('d', 300, 80)],
+      marquee,
+    );
+    assert.deepEqual([...captured].sort(), ['a', 'b']);
+  });
+
+  it('REQ-02 (Verify OKR-2) : demi-grille hebdo — la moitié tracée est captée, l’autre non', () => {
+    // Grille 4×2 d'éléments de 100×80 ; le marquee couvre les 3 premières colonnes.
+    const grid = [0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => box(`c${col}r${row}`, col * 100, row * 80, 100, 80)));
+    const half: Rect = { x: -50, y: -50, w: 349, h: 300 }; // bord droit à x=299 : colonnes 0–2 capturées, colonne 3 (x≥300) hors rectangle
+    const captured = captureIds(grid, half);
+    assert.equal(captured.size, 6, 'les 6 éléments des 3 premières colonnes sont sélectionnés');
+    assert.ok(!captured.has('c3r0') && !captured.has('c3r1'), 'la 4e colonne reste hors sélection');
+  });
+
+  it('REQ-03 : Maj+clic bascule un élément seul, le reste intact', () => {
+    const base = new Set(['a', 'b']);
+    const added = toggleId(base, 'c');
+    assert.deepEqual([...added].sort(), ['a', 'b', 'c'], "Maj+clic ajoute l'élément");
+    assert.deepEqual([...base].sort(), ['a', 'b'], "la sélection d'origine n'est pas mutée");
+
+    const removed = toggleId(added, 'b');
+    assert.deepEqual([...removed].sort(), ['a', 'c'], "Maj+clic retire l'élément déjà sélectionné");
+
+    assert.equal(toggleId(new Set(['x']), 'y').has('y'), true); // cas unité seul
+  });
+
+  it('REQ-05 : Ctrl+A — tout sélectionner inclut les ids verrouillés', () => {
+    const all = selectAllIds(['a', 'b', 'c']);
+    assert.deepEqual([...all].sort(), ['a', 'b', 'c']);
+  });
+
+  it('REQ-05 / REQ-06 : décisions clavier du board (hors zone de saisie)', () => {
+    // Échap vide la sélection, panneau/outils fermés par ailleurs côté vue.
+    assert.equal(boardKeyAction({ key: 'Escape', ctrlOrMeta: false, inField: false }), 'clear-selection');
+    // Ctrl+A (ou Cmd+A sur Mac) hors champ → tout sélectionner ; dans un INPUT/TEXTAREA
+    // le Ctrl+A natif du champ (tout sélectionner comme texte) est préservé.
+    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: false }), 'select-all');
+    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: false, inField: true }), null);
+    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: true }), null);
+    // Aucun autre évènement ne déclenche d'action board.
+    assert.equal(boardKeyAction({ key: 'b', ctrlOrMeta: false, inField: false }), null);
+  });
+});
