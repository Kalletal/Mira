import type { Request, Response } from 'express';
// Type-only : aucun cycle runtime avec app.ts (même sort que versions-routes / comments-routes).
import type { SessionUser } from './app';

/**
 * E01 story « Un administrateur gouverne les comptes » — AD-1 : UNE seule porte d'entrée serveur
 * pour la vérification de rôle. Toute route admin (cette story, epic-mises-a-jour-admin, story 2)
 * passe par cette garde ; aucune route ne fabrique son propre refus de rôle. Le masquage côté
 * client est décoratif — la preuve du contrôle reste ici, prouvée par les tests API (INV-1).
 */

/** Table des messages nommés par rôle — vocabulaire figé : admin / créateur / éditeur, aucune
 *  synonymie (« owner », « membre senior »…). Envelope d'erreur conservée : { error: "…" }. */
export const ROLE_DENIALS = {
  admin: 'Réservé aux administrateurs.',
} as const;

export type RoleName = keyof typeof ROLE_DENIALS;

/** Garde PURE roleGate(user, action) — message de refus nommé en français si le compte ne satisfait
 *  pas le rang exigé, null sinon. Seule « admin » est stockée (AD-2) ; créateur/éditeur resteront
 *  dérivés et s'ajouteront ici quand leurs stories arriveront. */
export function roleGate(user: SessionUser | null, action: RoleName): string | null {
  switch (action) {
    case 'admin':
      return user?.isAdmin ? null : ROLE_DENIALS.admin;
  }
}

export interface RoleGuardContext {
  /** Middleware de session existant — la convention 401 « Non authentifié. » vit déjà dans app.ts,
   *  ici on la compose sans inventer un second mécanisme d'authentification. */
  requireAuth(req: Request, res: Response): SessionUser | null;
}

/** Fabrique de middleware style `requireAuth` : la porte unique réutilisable par les futures routes
 *  admin (module autonome — epic-mises-a-jour-admin la consomme sans passer par app.ts). Retourne
 *  le SessionUser si le rôle est satisfait ; null = réponse déjà envoyée (401 ou 403 nommé). */
export function createRoleGuard(ctx: RoleGuardContext) {
  return function requireRole(action: RoleName): (req: Request, res: Response) => SessionUser | null {
    return function guard(req: Request, res: Response): SessionUser | null {
      const user = ctx.requireAuth(req, res); // E01-REQ-02 : sans session, 401 même convention que le reste de l'app.
      if (!user) return null;
      const denial = roleGate(user, action);
      if (denial !== null) {
        res.status(403).json({ error: denial }); // E01-REQ-06 : refus nommé via la porte unique uniquement.
        return null;
      }
      return user;
    };
  };
}