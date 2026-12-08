import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type Board } from '../api';
import { pan, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';

interface Props {
  boardId: string;
  onBack: () => void;
}

/**
 * Canvas strictement vierge (BRD-1) avec navigation (ZOM-1, PAN-1).
 * Le rendu passe par une transformation CSS GPU (`transform` sur .world,
 * `will-change: transform`) : zoom et pan ne déclenchent aucun re-layout.
 */
export function CanvasBoard({ boardId, onBack }: Props) {
  const [board, setBoard] = useState<Board | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then((res) => setBoard(res.board))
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

  // ZOM-1 — zoom molette centré sur la position du pointeur, bornes 25 %–400 %.
  // L'effet dépend de `board` : le conteneur n'existe qu'une fois le board chargé,
  // sans quoi le listener ne serait jamais rattaché (revue F1).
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

  // PAN-1 — déplacement du canvas par glisser-déposer (fond) ou trackpad.
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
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

  return (
    <div className="canvas-page">
      <header className="topbar">
        <button type="button" onClick={onBack}>← Mes boards</button>
        <strong>{board.name}</strong>
        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
      </header>

      {/* Canvas strictement vide : la surface + pan/zoom, aucun élément dessiné (E02 viendra). */}
      <div
        ref={containerRef}
        className={`canvas-container${dragging ? ' dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={worldRef} className="world" />
      </div>
    </div>
  );
}