import { execFile } from 'node:child_process';

/**
 * E02 story «Planifier le redémarrage averti» (E02-REQ-07/-07b/-09, AD-6) — module PUR de
 * planification du redémarrage : TOUTES ses effects sont injectés en options (horloge `nowMs`,
 * timer, annonce WS, exécution systemctl, détection d'unité, journal), comme `opts.nowMs` de
 * versions.ts et l'injection git d'update-routes.ts. La matrice I/O est prouvée à horloge factice,
 * sans aucune attente réelle ni commande système dans les tests.
 *
 * Doctrine reprise des mises à jour (story 2.1) :
 *  - UN SEUL plan de redémarrage en mémoire à la fois ; un POST remplace le plan existant — pas de
 *    bouton annuler, pas de replanification multiple (hors périmètre du ticket) ;
 *  - réservation SYNCHRONEMENTAVEC au début de `schedule()` pour les gestes VALIDES avant tout await :
 *    deux POST concurrents ne peuvent jamais armer DEUX timers (génération de plan — le plus récent
 *    gagne, doctrine TOCTOU F2) ; un geste INVALIDE (heure passée/invalide) est refusé AVANT toute
 *    réservation — il ne remplace rien et ne supersede aucun plan en vol ;
 *  - « jamais de restart via systemctl si l'unité n'est pas chargée — détection d'abord » (AD-5) : la détection est
 *    un appel `systemctl --user show mira.service --property=LoadState` (binaire absent, erreur ou
 *    LoadState ≠ loaded ⇒ mode manuel) ; le RESTART lui-même n'est JAMAIS déclenché hors unité chargée.
 *    En dev hors systemd : réponse nommée « redémarrage manuel », aucun timer armé, aucune annonce —
 *    un countdown annoncé sans restart derrière serait trompeur (E02-REQ-09) ;
 *  - pas de staging ni de persistance du plan en base : job mémoire unique, le repos d'après-
 *    redémarrage est naturel (le processus relancé par systemd repart sans aucun plan).
 */

/** Unité utilisateur de référence (AD-5 — `app/scripts/mira.service.example`) ; jamais supposée chargée. */
export const UNIT_NAME = 'mira.service';

/** Compte à rebours du mode « immédiat » (AD-6 : « immédiat lance un compte à rebours de 30 s »). */
export const RESTART_COUNTDOWN_MS = 30_000;

/* ---------- Messages nommés gelés par la matrice I/O du plan (convention { error: "…" } / message nommé) ---------- */

/** Corps hors contrat : ni `immediate` ni `at` exploitable. */
export const RESTART_BAD_BODY_MESSAGE = 'Redémarrage invalide — le mode « immédiat » ou une heure exacte est attendu.';
/** Heure choisie passée OU invalide (matrice E02-REQ-07b : un seul refus nommé pour les deux cas) ;
 *  le refus libère la réservation (aucun plan armé). */
export const RESTART_PASSED_TIME_MESSAGE = 'L\'heure choisie est déjà passée ou invalide — choisissez une date future valide.';
/** Réponse nommée hors unité systemd chargée (E02-REQ-09) : dit le geste MANUEL, sans timer ni annonce. */
export const RESTART_MANUAL_MESSAGE = `Hors unité ${UNIT_NAME} chargée : redémarrage manuel nécessaire — aucun redémarrage automatique n'a été planifié.`;
/** Plan volontairement caduc : un POST plus récent a pris la main pendant la détection d'unité. */
export const RESTART_SUPERSEDED_MESSAGE = 'Un plan de redémarrage plus récent a remplacé ce geste.';

/** Message nommé du plan immédiat (202) — dit le compte à rebours et l'activation du nouveau code (OQ2→a). */
export function immediateScheduledMessage(seconds: number): string {
  return `Redémarrage planifié : avertissement diffusé aux membres, redémarrage dans ${seconds} secondes pour mettre en service le nouveau code.`;
}

/** Message nommé du plan à heure exacte (202) — l'annonce partira À L'ÉCHÉANCE puis le restart. */
export function scheduledAtMessage(restartsAtIso: string): string {
  return `Redémarrage planifié pour ${restartsAtIso} : les membres seront avertis puis le serveur redémarrera, en service du nouveau code.`;
}

/** Motif diffusé sur le canal WS existant (AD-6 — pas de second bus) à l'armement immédiat :
 *  le compte à rebours part dès la réception côté client. */
export function immediateWarningMessage(seconds: number): string {
  return `Redémarrage du serveur dans ${seconds} secondes pour mettre en service le nouveau code.`;
}

/** Motif diffusé à l'échéance d'un plan « heure exacte », juste avant le restart (matrice E02-REQ-07b). */
export const RESTARTING_WARNING_MESSAGE = 'Redémarrage du serveur en cours — la connexion sera interrompue un instant.';

/** Échec journalisé quand le systemctl de restart échoue : message nommé, le serveur reste vivant. */
export const RESTART_FAILED_LOG_MESSAGE = `Le redémarrage via systemctl a échoué — le serveur continue de servir.`;

/* ---------- Requête et résultat ---------- */

/** Geste demandé par l'admin (corps validé côté routes) : immédiat ou heure exacte ISO. */
export type RestartPlanRequest = { immediate: true } | { atIso: string };

/** Sortie typée de `schedule()` — les routes la traduisent en réponse HTTP nommée :
 *  scheduled → 202, refused-time → 400 (matrice E02-REQ-07b), manual/superseded → 200 informatif. */
export type RestartScheduleOutcome =
  | { status: 'scheduled'; message: string; restartsAtIso: string }
  | { status: 'refused-time'; message: string }
  | { status: 'manual'; message: string }
  | { status: 'superseded'; message: string };

/** Poignée de timer du seam injectable (celle de setTimeout par défaut). */
export type RestartTimerHandle = ReturnType<typeof setTimeout>;

export interface RestartSchedulerOptions {
  /** Horloge serveur injectable (E02-REQ-07b — horloge factice en test) ; défaut Date.now. */
  nowMs?(): number;
  /** Armement de timer injectable pour un harnais déterministe ; défaut setTimeout unrefé. */
  setTimer?(callback: () => void, delayMs: number): RestartTimerHandle;
  /** Désarmement du seam ci-dessus (remplacement d'un plan) ; défaut clearTimeout. */
  clearTimer?(handle: RestartTimerHandle): void;
  /** Annonce WS ADDITIVE vers TOUTES les rooms via `announce` du hub realtime (AD-6/INV-4). */
  announce(message: Record<string, unknown>): void;
  /** Exécution réelle du redémarrage ; défaut `systemctl --user restart mira.service` (AD-5 — jamais sudo). */
  restart?(): Promise<void>;
  /** Détection de l'unité chargée (`systemctl --user show …`) ; défaut exec injectable. Résout false
   *  sur binaire absent, code ≠ 0 ou LoadState différent de loaded — « détection d'abord » (AD-5). */
  detectUnitLoaded?(): Promise<boolean>;
  /** Journal nommé des échecs terminaux (systemctl KO) ; défaut console.error. */
  log?(message: string): void;
}

export interface RestartScheduler {
  /** Planifie le redémarrage : remplace tout plan existant, détecte l'unité AVANT d'armer quoi que
   *  ce soit, puis arme (immédiat = annonce maintenant + restart dans RESTART_COUNTDOWN_MS ; heure
   *  exacte = timer seul, annonce À L'ÉCHÉANCE juste avant le restart). */
  schedule(request: RestartPlanRequest): Promise<RestartScheduleOutcome>;
}

/** Parse PURE d'un instant ISO → epoch ms, ou null si non parseable (matrice « passé/invalide »). */
export function parseInstant(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Parse PUR de la sortie `systemctl --user show mira.service --property=LoadState` : chargé seulement
 *  si une ligne porte exactement « LoadState=loaded ». Exporté pour test — aucun exec nécessaire. */
export function isUnitLoadedOutput(stdout: string): boolean {
  return stdout.split('\n').some((line) => line.trim() === 'LoadState=loaded');
}

/** exec systemctl réel par défaut (AD-5 : --user exclusivement, jamais sudo). Rejette sur code ≠ 0. */
function defaultExecSystemctl(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile('systemctl', args, { maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        // Binaire absent (dev hors systemd) comme les autres échecs : l'appelant résout false.
        reject(err);
        return;
      }
      resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

export function createRestartScheduler(opts: RestartSchedulerOptions): RestartScheduler {
  const now = opts.nowMs ?? (() => Date.now());
  const setTimer = opts.setTimer ?? ((callback, delayMs) => {
    // unrefé comme le scheduler de versions : un plan ne retient jamais le processus au shutdown.
    const timer = setTimeout(callback, delayMs);
    timer.unref?.();
    return timer;
  });
  const clearTimer = opts.clearTimer ?? ((handle: RestartTimerHandle) => clearTimeout(handle));
  const detectUnitLoaded = opts.detectUnitLoaded ?? (async () => {
    try {
      // Détection d'abord — le RESTART ne part jamais si l'unité n'est pas chargée (AD-5 / E02-REQ-09).
      const result = await defaultExecSystemctl(['--user', 'show', UNIT_NAME, '--property=LoadState']);
      return isUnitLoadedOutput(result.stdout);
    } catch {
      return false; // systemctl absent, unité inconnue ou session utilisateur morte : mode manuel.
    }
  });
  const restart = opts.restart ?? (() => defaultExecSystemctl(['--user', 'restart', UNIT_NAME]).then(() => undefined));
  const log = opts.log ?? ((message: string) => console.error(message));

  /** Plan armé courant — mémoire unique, jamais en base (doctrine staging/persistance refusés). */
  let armedTimer: RestartTimerHandle | null = null;
  /** Génération de plan incrémentée SYNCHRONEMENT au début de chaque schedule() : pendant l'await de
   *  détection d'unité, un POST plus récent incrémente la génération et désarme ; à sa reprise le plan
   *  caduc se tait — UN SEUL timer armé quoi qu'il arrive (doctrine TOCTOU F2 story 2.1). */
  let generation = 0;

  function disarm(): void {
    if (armedTimer !== null) {
      clearTimer(armedTimer);
      armedTimer = null;
    }
  }

  /** Callback armé : à l'échéance, annonce PUIS restart (matrice E02-REQ-07b). Un plan remplacé
   *  entre-temps ne doit plus rien déclencher ; un systemctl KO se limite au log nommé — le serveur
   *  reste vivant jusqu'au signal réel de systemd (E02-REQ-07 : « serveur reste vivant »). */
  function fireWarningAndRestart(message: string): void {
    opts.announce({ type: 'system.restart_warning', message });
    restart().catch(() => log(RESTART_FAILED_LOG_MESSAGE));
  }

  return {
    async schedule(request: RestartPlanRequest): Promise<RestartScheduleOutcome> {
      if (!('immediate' in request)) {
        // Contrôle de validité SYNCHRONE en PREMIER : un geste dont l'heure est passée/invalide ne
        // remplace RIEN — il ne doit donc JAMAIS incrémenter la génération, sinon il ferait retomber
        // sur « superseded » un plan valide concurrent en vol pendant sa détection d'unité.
        const targetMs = parseInstant(request.atIso);
        if (targetMs === null || targetMs <= now()) {
          return { status: 'refused-time', message: RESTART_PASSED_TIME_MESSAGE };
        }

        // Geste VALIDE : réservation synchrone AVANT tout await — la détection d'unité est asynchrone,
        // mais un plan concurrent doit toujours voir CE geste remplacé (ou l'avoir remplacé), jamais doublonné.
        const myGeneration = ++generation;
        const loaded = await detectUnitLoaded();
        if (myGeneration !== generation) return { status: 'superseded', message: RESTART_SUPERSEDED_MESSAGE };
        disarm(); // remplace le plan existant (un POST remplace — pas d'annulation explicite).
        if (!loaded) {
          // E02-REQ-09 : hors unité chargée → nomme le redémarrage manuel ; AUCUN timer, AUCUNE annonce.
          return { status: 'manual', message: RESTART_MANUAL_MESSAGE };
        }
        // Recontrôle JUSTE AVANT l'armement : si la détection d'unité (exec réel) a dépassé la marge
        // jusqu'à l'instant choisi, le délai serait négatif et setTimeout tirerait immédiatement après
        // un 202 « planifié pour <future> » — refus nommé existant à la place, rien n'est armé.
        if (targetMs <= now()) {
          return { status: 'refused-time', message: RESTART_PASSED_TIME_MESSAGE };
        }

        armedTimer = setTimer(() => fireWarningAndRestart(RESTARTING_WARNING_MESSAGE), targetMs - now());
        const restartsAtIso = new Date(targetMs).toISOString(); // convention publique ISO …T…Z.
        return { status: 'scheduled', message: scheduledAtMessage(restartsAtIso), restartsAtIso };
      }

      // Mode immédiat : geste toujours valide à l'entrée — réservation synchrone du plan AVANT tout await
      // (doctrine TOCTOU conservée pour les deux modes VALIDES).
      const myGeneration = ++generation;
      const loaded = await detectUnitLoaded();
      if (myGeneration !== generation) return { status: 'superseded', message: RESTART_SUPERSEDED_MESSAGE };
      disarm(); // remplace le plan existant.
      if (!loaded) {
        return { status: 'manual', message: RESTART_MANUAL_MESSAGE };
      }

      const targetMs = now() + RESTART_COUNTDOWN_MS;
      // Mode immédiat : l'avertissement part MAINTENANT (c'est lui qui lance le compte à rebours client),
      // le restart suit 30 s plus tard (matrice E02-REQ-07).
      opts.announce({
        type: 'system.restart_warning',
        message: immediateWarningMessage(RESTART_COUNTDOWN_MS / 1000),
        restartsInSeconds: RESTART_COUNTDOWN_MS / 1000,
      });
      armedTimer = setTimer(() => {
        // Le countdown étant déjà parti à l'armement, l'échéance enchaîne directement le restart.
        restart().catch(() => log(RESTART_FAILED_LOG_MESSAGE));
      }, RESTART_COUNTDOWN_MS);
      return { status: 'scheduled', message: immediateScheduledMessage(RESTART_COUNTDOWN_MS / 1000), restartsAtIso: new Date(targetMs).toISOString() };
    },
  };
}