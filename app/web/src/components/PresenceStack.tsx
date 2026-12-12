import { cursorColorFor, cursorLabelForeground, memberInitials, type RosterMemberRow } from '../presence';

/** Largeur EXTERNE de la capsule de présence rendue (px, border-box) — géométrie .presence-pastille
 *  (28 px par pastille, chevauchement -8 à partir de la deuxième) + padding interne spacing-2×2.
 *  Posée sur `--presence-dock-width` ET en largeur inline : le FAB se cale exactement contre le bord
 *  gauche de la capsule — les deux forment UN SEUL rectangle groupé avec l'icône de mise à jour
 *  (demande demandeur 2026-12-12). Garder en phase avec styles.css (.presence-stack, .update-fab)
 *  et le padding du conteneur. */
export function presenceDockWidth(memberCount: number): string {
  if (memberCount <= 0) return '0px';
  const strip = memberCount === 1 ? 28 : memberCount * 20 + 8; // chevauchement -8 par pastille ajoutée
  return `${String(strip + 16)}px`; // + padding interne 2 × spacing-2 (8 px)
}

/**
 * Story « voir qui est connecté dans la barre » (E03-REQ-01/02) — pile d'avatars de membres présents :
 * une pastille ronde par membre UNIQUE, initiales sur fond `cursorColorFor(colorIndex)` avec premier plan
 * WCAG AA (`cursorLabelForeground`). La teinte vient du snapshot serveur `presence.roster` (calculée via
 * le `colorIndexFor` unique du realtime) — ce composant ne fait que CONSOMMER la donnée, il n'attribue
 * jamais de couleur ni de filtre par rôle (INV-4 : soi inclus, toutes catégories).
 *
 * Purement déclaratif : aucun état, aucune socket — CanvasBoard remplace la liste à chaque snapshot
 * complet (pas de merge), le rendu suit. Une room sans roster connu ne rend RIEN plutôt qu'une coquille vide.
 */
export function PresenceStack({ members }: { members: readonly RosterMemberRow[] }) {
  if (members.length === 0) return null; // pas encore de snapshot reçu : la pile reste absente.
  return (
    <div
      className="presence-stack"
      style={{ width: presenceDockWidth(members.length) }} /* largeur EXTERNE = celle que le FAB lit via --presence-dock-width : bord à bord, sans interstice ni chevauchement */
      role="group"
      aria-label={`Membres connectés (${String(members.length)})`}
    >
      {members.map((member) => {
        const background = cursorColorFor(member.colorIndex); // repli index 0 déterministe hors palette.
        return (
          <span
            key={member.userId}
            className="presence-pastille"
            title={member.pseudo} /* identité complète lève toute ambiguïté de collision d'initiales */
            style={{ background, color: cursorLabelForeground(background) }}
          >
            {memberInitials(member.pseudo)}
          </span>
        );
      })}
    </div>
  );
}