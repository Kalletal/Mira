import { cursorColorFor, cursorLabelForeground, memberInitials, type RosterMemberRow } from '../presence';

/** Largeur de la pile rendue (px) — géométrie .presence-pastille : 28 px par pastille moins le
 *  chevauchement -8 px (sauf la première). Posée par CanvasBoard sur `--presence-dock-width` pour que
 *  l'icône de mise à jour s'écarte d'autant vers la gauche — les pastilles vivent À SA DROITE
 *  (demande demandeur 2026-12-12). Garder en phase avec styles.css (.presence-pastille, .update-fab). */
export function presenceDockWidth(memberCount: number): string {
  return memberCount > 0 ? `${String(memberCount * 20 + 8)}px` : '0px';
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
    <div className="presence-stack" role="group" aria-label={`Membres connectés (${String(members.length)})`}>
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