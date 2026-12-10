import { useEffect, useState } from 'react';

/**
 * S9 (REQ-23) — bandeau « Hors connexion » global.
 * Détection PUREMENT navigateur (`navigator.onLine` + événements window online/offline), aucun
 * travail serveur (décision épopée 2026-12-09). Pilule ambre haut-centre `{colors.badge-soft-bg}` ;
 * le canvas reste navigable pendant la coupure (pan/zoom sont locaux) — le bandeau n'intercepte
 * aucun geste (pointer-events: none, habillage .offline-banner).
 */
export function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Région aria-live montée en PERMANENCE, doctrine ADV-11 du dépôt (CanvasBoard, multi-sélection) :
  // les lecteurs d'écran annoncent fiablement le CHANGEMENT d'une live region déjà présente dans le
  // DOM — pas son insertion brutale au moment où la bascule offline survient. En ligne : nœud vide
  // masqué (sr-only) ; hors ligne : même nœud qui devient la pilule ambre et reçoit le texte exact
  // de la spine State Patterns (EXPERIENCE.md « Hors-ligne / réseau coupé »).
  return (
    <div className={online ? 'sr-only' : 'pill-floating offline-banner'} role="status">
      {online ? '' : 'Hors connexion — vos actions reprendront au retour'}
    </div>
  );
}
