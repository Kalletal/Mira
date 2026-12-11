import { useRef } from 'react';
import type { BoardThumbnail } from '../api';

/**
 * story-vignettes-personnalisees-miro — popover d'actions vignette, composant UNIQUE réutilisé
 * aux deux points d'entrée paritarité Miro (EXPERIENCE.md #points-dentree) : le menu ⋮ des tuiles
 * des récents et la puce icône de la barre du board ouvert. V1 socle : zone + upload (+ retour au
 * défaut conditionnel REQ-10) — l'écrin emoji/recherche FR appartient à story-vignette-emoji-recherche.
 */

/** Drapeau session un-déclenchement « ouvrir le mode recadrage sur ce board » posé par l'accueil
 *  (hash-routes gelées → sessionStorage, précédent FOCUS_SEARCH_SESSION_KEY de NavDrawer). */
export const THUMBNAIL_CROP_SESSION_KEY = 'mira:thumb-crop';

/** Garde CLIENT avant envoi (EXPERIENCE.md #flux-upload) : PNG/JPEG ≤ 5 Mo — plafond confirmé
 *  demandeur (story Decision 2026-12-11). Le serveur revalidé magic bytes + taille (REQ-07). */
export const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024;

/** Copy du contrat UX (#etats-microcopy) — refus local nommé, vignette précédente inchangée. */
export const THUMBNAIL_REJECT_MESSAGE = 'Image refusée — PNG ou JPEG, 5 Mo maximum.';

interface Props {
  /** Vignette courante — pilote l'affichage conditionnel de « Revenir à l'illustration par défaut ». */
  thumbnail: BoardThumbnail | null | undefined;
  /** Envoi en cours : actions désactivées et libellé d'état discret (spinner du contrat #flux-upload). */
  busy?: boolean;
  onChooseZone(): void;
  /** Fichier déjà validé client — l'appelant fait l'envoi réseau et ses toasts. */
  onUploadFile(file: File): void;
  /** Refus local nommé (format/taille) — l'appelant l'affiche tel quel (vignette inchangée). */
  onReject(message: string): void;
  onReset(): void;
}

export function ThumbnailPicker({ thumbnail, busy = false, onChooseZone, onUploadFile, onReject, onReset }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const hasThumbnail = Boolean(thumbnail);

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Remise à zéro AVANT validation : sélectionner deux fois le même fichier redéclenche le changement.
    event.target.value = '';
    if (!file) return;
    // MIME renseigné mais non conforme = refus nommé ; type vide/inconnu laissé passer — les magic
    // bytes SERVEUR tranchent (revue E5 : le client ne doit pas être plus strict que la règle métier).
    if (file.type && file.type !== 'image/png' && file.type !== 'image/jpeg') {
      onReject(THUMBNAIL_REJECT_MESSAGE);
      return;
    }
    if (file.size === 0 || file.size > THUMBNAIL_MAX_BYTES) {
      onReject(THUMBNAIL_REJECT_MESSAGE);
      return;
    }
    onUploadFile(file);
  }

  return (
    <div className="pill-floating thumb-menu" role="group" aria-label="Vignette du tableau" aria-busy={busy || undefined}>
      <button type="button" disabled={busy} onClick={onChooseZone}>
        Choisir une zone
      </button>
      <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
        {/* Envoi en vol : retour discret sans spinner dédié — libellé d'état (contrat #flux-upload). */}
        {busy ? 'Envoi…' : 'Uploader une image'}
      </button>
      {/* REQ-10 / #etats-microcopy : l'entrée ne vit que quand une vignette personnalisée est active. */}
      {hasThumbnail && (
        <>
          <div className="thumb-menu-sep" aria-hidden="true" />
          <button type="button" disabled={busy} onClick={onReset}>
            Revenir à l'illustration par défaut
          </button>
        </>
      )}
      {/* Sélecteur fichier natif caché (contrat #flux-upload) — le clic passe par l'action visible. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onFileChange}
      />
    </div>
  );
}