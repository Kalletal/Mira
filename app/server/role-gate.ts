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
  // E01 story 2 (décision option b, demandeur 2026-12-12) — renommage et préférences du board sont
  // créateur-seul ; l'ouverture en lecture et l'édition d'éléments restent ouvertes à tout membre.
  createur: 'Réservé au créateur du board.',
} as const;

export type RoleName = keyof typeof ROLE_DENIALS;

/** Garde PURE roleGate(user, action) — message de refus nommé en français si le compte ne satisfait
 *  pas le rang exigé, null sinon. « admin » est stockée (AD-2) ; « createur » n'a PAS de vérification
 *  au niveau du compte seul — le rang créateur est dérivé par board via deriveBoardRole ci-dessous,
 *  donc cette branche refuse par défaut (fail-closed, INV-1). */
export function roleGate(user: SessionUser | null, action: RoleName): string | null {
  switch (action) {
    case 'admin':
      return user?.isAdmin ? null : ROLE_DENIALS.admin;
    case 'createur':
      // Sans board en contexte aucun rang créateur n'est vérifiable : refus nommé par défaut.
      return ROLE_DENIALS.createur;
  }
}

/** Rang dérivé par board — vocabulaire figé : « createur » (= boards.user_id) ou « editeur »
 *  (membre authentifié quelconque). Jamais stockée (AD-2) : la SEULE source du rang créateur est
 *  la colonne boards.user_id, aucune table de membership ni colonne de rôle par board. */
export type BoardRole = 'createur' | 'editeur';

/** Forme minimale d'une ligne de board pour la dérivation — ne consomme que `user_id`. */
export interface BoardOwnership {
  user_id: number;
}

/** Dérivation PURE du rang par board (E01 story 2, AD-2) : créateur si la session porte le
 *  boards.user_id du board, éditeur sinon (tout membre authentifié = rang éditeur dérivé).
 *  Testable hors HTTP — réutilisée par le middleware de renommage et le DTO d'ouverture. */
export function deriveBoardRole(board: BoardOwnership, sessionUser: SessionUser | null): BoardRole {
  return board.user_id === sessionUser?.id ? 'createur' : 'editeur';
}

/** Garde PURE créateur-seul pour une action bornée à un board donné (E01-REQ-07b, option b) —
 *  message de déni nommé ROLE_DENIALS.createur si le rang n'est pas satisfait, null sinon. La session
 *  (401 « Non authentifié. ») et l'existence du board (404 BRD-2) restent appréciées AVANT cette garde,
 *  comme pour la porte admin — ici on ajoute le refus de RANG nommé, jamais un second mécanisme. */
export function boardCreatorGate(sessionUser: SessionUser | null, board: BoardOwnership): string | null {
  return deriveBoardRole(board, sessionUser) === 'createur' ? null : ROLE_DENIALS.createur;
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