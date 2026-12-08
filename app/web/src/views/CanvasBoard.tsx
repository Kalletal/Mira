import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';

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

interface DragState {
  pointerId: number;
  id: string;
  /** Décalage entre le pointeur (monde) et le coin haut-gauche de l'élément. */
  grabX: number;
  grabY: number;
  startX: number;
  startY: number;
  /** Dernière position monde vue pendant le drag — source fiable au relâcher,
   *  y compris après un pointercancel (F4 : pas de lecture dans la closure React). */
  lastX: number;
  lastY: number;
}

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const elementDragRef = useRef<DragState | null>(null);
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
      setSelectedId(res.element.id);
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
      setSelectedId(res.element.id);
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
      setSelectedId(res.element.id);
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
      setSelectedId(null);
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

  // ---------- Navigation E01 : zoom molette au pointeur + pan fond ----------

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

  /** PAN-1 — pan réservé aux pointers sur le fond ; les éléments stoppropagent. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;

    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return; // pas de pan au clic de posage
    }

    setSelectedId(null); // clic sur le fond = désélection
    dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    applyViewport();
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool) return;
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag des éléments (ELN-1) — coordonnées monde, zoom/pan quels qu'ils soient ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    event.stopPropagation(); // jamais de pan déclenché depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    setSelectedId(el.id);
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

    const world = pointerWorld(event);
    elementDragRef.current = {
      pointerId: event.pointerId,
      id: el.id,
      grabX: world.x - el.x,
      grabY: world.y - el.y,
      startX: el.x,
      startY: el.y,
      lastX: el.x,
      lastY: el.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = elementDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const world = pointerWorld(event);
    const nx = Math.round(world.x - drag.grabX);
    const ny = Math.round(world.y - drag.grabY);
    drag.lastX = nx; // source fiable au relâcher (F4)
    drag.lastY = ny;
    setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: nx, y: ny } : el)));
  }

  /** Remet un élément à sa position serveur (rollback local, jamais réseau-dépendant — F3). */
  function restoreElementPosition(drag: DragState) {
    setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: drag.startX, y: drag.startY } : el)));
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const drag = elementDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    elementDragRef.current = null;
    // Persisté seulement si réellement déplacé ; position finale prise dans la ref,
    // pas dans l'état React (F4).
    if (drag.lastX === drag.startX && drag.lastY === drag.startY) {
      restoreElementPosition(drag);
      return;
    }
    const ok = await patchAndReplace(drag.id, { x: drag.lastX, y: drag.lastY });
    if (!ok) restoreElementPosition(drag); // ELN-1 : retour visuel de l'état précédent même hors-ligne (F3)
  }

  /** Pointer annulé en plein drag (perte de focus, geste système/tactile — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = elementDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    elementDragRef.current = null;
    restoreElementPosition(drag);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = target && ['INPUT', 'TEXTAREA'].includes(target.tagName);
      if (event.key === 'Escape') {
        setPendingTool(null);
        setImagePanelOpen(false);
        setSelectedId(null);
        return;
      }
      if (!inField && event.key === 'Delete' && selectedId) {
        void deleteAndRemove(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  const selected = elements.find((el) => el.id === selectedId) ?? null;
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
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={onDoubleClickBackground}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={el.id === selectedId}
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