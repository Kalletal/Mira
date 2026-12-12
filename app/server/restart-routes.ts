import type { Express, Request, Response } from 'express';
// Type-only : aucun cycle runtime avec app.ts (même sort que update-routes / governance-routes).
import type { SessionUser } from './app';
import { createRoleGuard } from './role-gate';
import {
  RESTART_BAD_BODY_MESSAGE,
  createRestartScheduler,
  type RestartScheduleOutcome,
  type RestartSchedulerOptions,
} from './restart-scheduler';

/**
 * E02 story «Planifier le redémarrage averti» — POST /api/admin/update/restart : LA route admin de
 * planification derrière LA porte unique role-gate (AD-1/INV-1). Non-admin/anonyme = 403/401 nommé
 * AVANT tout effet de bord — pas de détection d'unité, pas de timer armé, pas d'annonce émise.
 *
 * Corps accepté (un seul des deux) : { immediate: true } — compte à rebours de 30 s avec annonce
 * immédiate (AD-6/E02-REQ-07) ; { at: "<ISO>" } — heure exacte au fuseau du client, refusée par
 * erreur nommée si passée/invalide (E02-REQ-07b). L'orchestration vit dans le module PUR
 * restart-scheduler (horloge/timer/annonce/systemctl injectables) ; ce fichier ne fait que garder la
 * porte unique et traduire la sortie typée en réponse HTTP nommée : scheduled → 202, refused-time →
 * 400 « L'heure choisie est déjà passée ou invalide… » (libère la réservation), manual/superseded →
 * 200 informatif. Les messages serveur sont affichés TELS QUELS côté client (leçon F4 story 2.1).
 */

export interface RestartContext extends Partial<RestartSchedulerOptions> {
  requireAuth(req: Request, res: Response): SessionUser | null;
  /** Annonce WS du hub realtime — canal existant ADDITIF vers toutes les rooms (AD-6/INV-4). */
  announce(message: Record<string, unknown>): void;
}

/** Points d'injection pour le harnais de test (même sort que updateOverrides : horloge factice,
 *  timer capturé, systemctl détourné) — la production ne passe QUE par les défauts du module. */
export type RestartOverrides = Omit<Partial<RestartContext>, 'requireAuth'>;

export function registerRestartRoutes(app: Express, ctx: RestartContext): void {
  // LA porte unique AD-1 — session (401 « Non authentifié. ») puis rang admin (403 nommé). Le refus
  // part AVANT toute détection d'unité ou planification : zéro effet de bord pour un non-admin (INV-1).
  const requireAdmin = createRoleGuard({ requireAuth: ctx.requireAuth })('admin');

  // Scheduler pur : tous les effects viennent du contexte (défauts production pour now/timer/systemctl).
  const scheduler = createRestartScheduler(ctx);

  /** Traduction typée de la sortie du scheduler en réponse HTTP nommée. */
  function respond(app: Response, outcome: RestartScheduleOutcome): void {
    if (outcome.status === 'scheduled') {
      app.status(202).json(outcome); // plan armé — l'annonce WS accompagne le mode immédiat.
      return;
    }
    if (outcome.status === 'refused-time') {
      app.status(400).json({ error: outcome.message }); // heure passée/invalide : réservation libérée.
      return;
    }
    // manual (« redémarrage manuel » nommé, E02-REQ-09) ou superseded (plan remplacé en vol) : 200.
    app.status(200).json(outcome);
  }

  app.post('/api/admin/update/restart', async (req: Request, res: Response) => {
    const user = requireAdmin(req, res); // gate d'abord — aucun effet de bord avant (INV-1/AD-1).
    if (!user) return;

    const body = req.body as Record<string, unknown> | null | undefined;
    if (body && body.immediate === true) {
      respond(res, await scheduler.schedule({ immediate: true }));
      return;
    }
    // Chaîne vide ou blanche : champ présent mais non exploitable → hors contrat, pas « heure invalide ».
    if (body && typeof body.at === 'string' && body.at.trim() !== '') {
      // L'instant est porté en ISO avec offset local du client ; la validité (« future ») est jugée à
      // l'horloge SERVEUR dans le scheduler — refus nommé 400 sinon, jamais de repli « lendemain ».
      respond(res, await scheduler.schedule({ atIso: body.at }));
      return;
    }
    res.status(400).json({ error: RESTART_BAD_BODY_MESSAGE }); // corps hors contrat : ni immediate ni at.
  });
}