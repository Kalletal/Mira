import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import WebSocket from 'ws';
import type { Client, TestServer } from './helpers';
import { newClient, startTestServer } from './helpers';
import {
  RESTART_BAD_BODY_MESSAGE,
  RESTART_FAILED_LOG_MESSAGE,
  RESTART_MANUAL_MESSAGE,
  RESTART_PASSED_TIME_MESSAGE,
  RESTART_SUPERSEDED_MESSAGE,
  RESTARTING_WARNING_MESSAGE,
  createRestartScheduler,
  immediateScheduledMessage,
  immediateWarningMessage,
  isUnitLoadedOutput,
  parseInstant,
  scheduledAtMessage,
  type RestartTimerHandle,
} from '../restart-scheduler';

/**
 * E02 story «Planifier le redémarrage averti» — matrice I/O complète (E02-REQ-07/-07b/-08/-09, INV-1) :
 *  - INV-1/AD-1 : anonyme et non-admin → 401/403 nommés via LA porte unique, AUCUN effet de bord —
 *    pas de détection d'unité, pas de timer armé, aucune annonce émise ;
 *  - E02-REQ-07 : mode immédiat → 202 nommé + `system.restart_warning` diffusé aux membres DES DEUX
 *    côtés du canal WS existant (même hub, sans exclusion d'expéditeur), restart déclenché UNIQUEMENT à
 *    l'échéance des 30 s (horloge factice) ; systemctl KO → échec journalisé nommé, serveur vivant ;
 *  - E02-REQ-07b : heure exacte future → timer armé au délai calculé à l'horloge injectée, annonce À
 *    L'ÉCHÉANCE puis restart (ordre prouvé au niveau module) ; passé/invalide → 400 nommé qui libère la
 *    réservation (un plan valide reste possible ensuite) ;
 *  - E02-REQ-09 : unité non chargée (dev) → réponse nommée « redémarrage manuel », AUCUN restart, aucune
 *    annonce de countdown trompeuse, serveur qui continue de servir et état repassable au repos ;
 *  - doctrine TOCTOU : réservation synchrone avant tout await — un POST concurrent laisse UN SEUL plan armé.
 * Tous les effects (horloge, timer, annonce, systemctl, journal) sont injectés : aucun appel réel, aucune
 * attente réelle. La réception membre est prouvée par de vraies sockets WS sur le harnais existant.
 */

const ADMIN_DENIAL = 'Réservé aux administrateurs.';
/** Horloge factice figée — tous les calculs d'instant sont déterministes (E02-REQ-07b). */
const BASE_NOW_MS = Date.UTC(2026, 11, 12, 10, 0, 0);

/* ---------- Seam horloge + timers factices (aucune attente réelle dans toute la suite) ---------- */

interface FakeTimer {
  callback: () => void;
  delayMs: number;
  cleared: boolean;
}

function makeTimers() {
  const timers: FakeTimer[] = [];
  return {
    timers,
    setTimer(callback: () => void, delayMs: number): RestartTimerHandle {
      const timer: FakeTimer = { callback, delayMs, cleared: false };
      timers.push(timer);
      // Poignée opaque : le scheduler ne la rend jamais que telle quelle ; les champs se lisent via `timers`.
      return timer as unknown as RestartTimerHandle;
    },
    clearTimer(handle: RestartTimerHandle): void {
      (handle as unknown as FakeTimer).cleared = true;
    },
    /** Timers armés NON désarmés — l'invariant « un seul plan à la fois » se prouve ici. */
    active(): FakeTimer[] {
      return timers.filter((timer) => !timer.cleared);
    },
  };
}

/** Détection d'unité injectable — compteur d'appels pour prouver « détection d'abord, jamais de blindage ». */
function makeDetect(unitLoaded: boolean) {
  const calls: number[] = [];
  return {
    calls,
    detectUnitLoaded: async (): Promise<boolean> => {
      calls.push(Date.now());
      return unitLoaded;
    },
  };
}

async function until(condition: () => boolean | Promise<boolean>, timeoutMs = 3000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Condition non atteinte dans le délai imparti.');
}

async function seedAdmin(server: TestServer): Promise<Client> {
  const alice = newClient(server.baseURL);
  await alice.register('alice', 'motdepassevalide'); // premier compte → admin (E01-REQ-01).
  return alice;
}

/* ---------- Client WS minimal : inbox de motifs pour la preuve E02-REQ-08 ---------- */

class WsPeer {
  readonly socket: WebSocket;
  readonly inbox: Array<Record<string, unknown>> = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (data) => {
      try { this.inbox.push(JSON.parse(String(data)) as Record<string, unknown>); } catch { /* ignoré */ }
    });
  }

  static async open(wsBaseURL: string, boardId: string, cookie?: string | null): Promise<WsPeer> {
    const socket = new WebSocket(`${wsBaseURL}/boards/${encodeURIComponent(boardId)}/ws`, cookie ? { headers: { Cookie: cookie } } : undefined);
    const peer = new WsPeer(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve());
      socket.once('error', (err) => reject(err));
    });
    return peer;
  }

  /** Motif du type demandé — consomme l'inbox comme realtime.test.ts. */
  async next(type: string): Promise<Record<string, unknown>> {
    const deadline = Date.now() + 3000;
    for (;;) {
      const index = this.inbox.findIndex((message) => message.type === type);
      if (index >= 0) return this.inbox.splice(index, 1)[0];
      if (Date.now() > deadline) throw new Error(`Timeout en attendant le motif ${type}.`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }

  countOf(type: string): number {
    return this.inbox.filter((message) => message.type === type).length;
  }

  close(): void {
    this.socket.close();
  }
}

/* ---------- Helpers purs exportés par le module ---------- */

describe('Redémarrage planifié averti — helpers et planification pure', () => {
  it('isUnitLoadedOutput : chargé seulement sur « LoadState=loaded » exact', () => {
    assert.equal(isUnitLoadedOutput('LoadState=loaded\n'), true);
    assert.equal(isUnitLoadedOutput('LoadState=not-found\n'), false);
    assert.equal(isUnitLoadedOutput('LoadState=error\nId=mira.service\n'), false);
    assert.equal(isUnitLoadedOutput(''), false); // systemctl muet ou binaire absent : jamais chargé.
  });

  it('parseInstant : ISO parseable sinon null (matrice « passé/invalide »)', () => {
    assert.equal(parseInstant(new Date(BASE_NOW_MS).toISOString()), BASE_NOW_MS);
    assert.equal(parseInstant('2026-12-13T02:00:00+01:00'), Date.parse('2026-12-13T02:00:00+01:00'));
    assert.equal(parseInstant('demain'), null);
    assert.equal(parseInstant(''), null);
    assert.equal(parseInstant(42), null);
  });

  it('mode immédiat (pur) : annonce à l\'armement, restart UNIQUEMENT à l\'échéance des 30 s', async () => {
    const timers = makeTimers();
    const detect = makeDetect(true);
    const events: string[] = [];
    const logs: string[] = [];
    const scheduler = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: (message) => { events.push(`announce:${String(message.type)}`); },
      restart: async () => { events.push('restart'); },
      detectUnitLoaded: detect.detectUnitLoaded,
      log: (message) => { logs.push(message); },
    });

    const outcome = await scheduler.schedule({ immediate: true });
    assert.equal(outcome.status, 'scheduled');
    if (outcome.status !== 'scheduled') return;
    // Instant de reprise nommé et cohérent : BASE + 30 s, ISO public conventionnel.
    assert.equal(outcome.restartsAtIso, new Date(BASE_NOW_MS + 30_000).toISOString());
    assert.equal(outcome.message, immediateScheduledMessage(30));
    // L'annonce part À L'ARMEMENT (c'est elle qui lance le compte à rebours client) — pas de restart ici.
    assert.deepEqual(events, ['announce:system.restart_warning']);

    const armed = timers.active();
    assert.equal(armed.length, 1);
    assert.equal(armed[0].delayMs, 30_000, 'échéance armée à RESTART_COUNTDOWN_MS (horloge injectée)');
    armed[0].callback(); // échéance déclenchée à la main — horloge factice.
    await until(() => events.includes('restart'));
    assert.deepEqual(events, ['announce:system.restart_warning', 'restart'], 'annonce AVANT restart, jamais l\'inverse');
    assert.equal(logs.length, 0);

    // systemctl KO à l'échéance → échec journalisé nommé ; le serveur reste vivant (pas de throw).
    const failing = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: () => undefined,
      restart: async () => { throw new Error('systemctl indisponible'); },
      detectUnitLoaded: async () => true,
      log: (message) => { logs.push(message); },
    });
    await failing.schedule({ immediate: true });
    const lastArmed = timers.active().at(-1);
    assert.ok(lastArmed);
    lastArmed.callback();
    await until(() => logs.length > 0);
    assert.equal(logs.at(-1), RESTART_FAILED_LOG_MESSAGE);
  });

  it('mode heure exacte (pur) : timer armé au délai calculé, annonce À L\'ÉCHÉANCE puis restart', async () => {
    const timers = makeTimers();
    const detect = makeDetect(true);
    const events: string[] = [];
    const scheduler = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: (message) => { events.push(`announce:${String(message.type)}:${String(message.message)}`); },
      restart: async () => { events.push('restart'); },
      detectUnitLoaded: detect.detectUnitLoaded,
    });

    const targetMs = BASE_NOW_MS + 3_600_000; // une heure plus tard à l'horloge factice.
    const outcome = await scheduler.schedule({ atIso: new Date(targetMs).toISOString() });
    assert.equal(outcome.status, 'scheduled');
    if (outcome.status !== 'scheduled') return;
    assert.equal(outcome.restartsAtIso, new Date(targetMs).toISOString());
    assert.equal(outcome.message, scheduledAtMessage(new Date(targetMs).toISOString()));
    const armed = timers.active();
    assert.equal(armed.length, 1);
    assert.equal(armed[0].delayMs, targetMs - BASE_NOW_MS, 'délai calculé depuis l\'horloge injectée');
    // Rien ne part avant l'échéance — aucune annonce prématurée.
    // (longueur plutôt que deepEqual(…, []) : ce dernier étroit `events` en never[] aux types stricts.)
    assert.equal(events.length, 0);

    armed[0].callback();
    await until(() => events.includes('restart'));
    // Matrice E02-REQ-07b : À L'ÉCHÉANCE, le motif part puis le restart s'enchaîne — dans cet ordre.
    assert.deepEqual(events, [
      `announce:system.restart_warning:${RESTARTING_WARNING_MESSAGE}`,
      'restart',
    ]);
  });

  it('TOCTOU : schedule() réserve SYNCHRONEMENT — un POST en vol est caduc (superseded), UN seul plan armé', async () => {
    const timers = makeTimers();
    let releaseDetect: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => { releaseDetect = resolve; });
    let detectCount = 0;
    const events: string[] = [];
    const scheduler = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: () => { events.push('announce'); },
      restart: async () => { events.push('restart'); },
      detectUnitLoaded: async () => {
        detectCount += 1;
        if (detectCount === 1) await gate; // la détection du plan A reste en vol…
        return true;                        // …pendant que le plan B se complète entièrement.
      },
    });

    const a = scheduler.schedule({ immediate: true }); // gen 1 — bloqué sur sa détection.
    const b = await scheduler.schedule({ atIso: new Date(BASE_NOW_MS + 60_000).toISOString() }); // gen 2 — aboutit.
    assert.equal(b.status, 'scheduled');

    releaseDetect?.();
    const aOutcome = await a;
    assert.deepEqual(aOutcome, { status: 'superseded', message: RESTART_SUPERSEDED_MESSAGE },
      'le plan A reprend après B : il se tait au lieu d\'armé un second timer');
    // Aucune annonce de plus pour le plan caduc ; UN SEUL timer armé — la réservation synchrone tient.
    assert.deepEqual(events, [], 'le geste caduc n\'a rien annoncé ni armé par-dessus B');
    assert.equal(timers.active().length, 1);
  });

  it('TOCTOU : un POST INVALIDE concurrent ne supersede PAS un plan valide en vol', async () => {
    const timers = makeTimers();
    let releaseDetect: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => { releaseDetect = resolve; });
    let detectCount = 0;
    const scheduler = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: () => undefined,
      restart: async () => undefined,
      detectUnitLoaded: async () => {
        detectCount += 1;
        if (detectCount === 1) await gate; // la détection du plan valide reste en vol…
        return true;
      },
    });

    const targetMs = BASE_NOW_MS + 60_000;
    const inFlight = scheduler.schedule({ atIso: new Date(targetMs).toISOString() }); // valide — bloqué sur sa détection.
    // Requête INVALIDE pendant la détection : refusé sans jamais incrémenter la génération — il ne
    // remplace rien, donc le plan valide en vol doit achever normalement (pas de « superseded » fantôme).
    const invalid = await scheduler.schedule({ atIso: new Date(BASE_NOW_MS - 1).toISOString() });
    assert.deepEqual(invalid, { status: 'refused-time', message: RESTART_PASSED_TIME_MESSAGE },
      'l\'heure passée est refusée nommée SANS toucher à la réservation');

    releaseDetect?.();
    const outcome = await inFlight;
    assert.equal(outcome.status, 'scheduled', 'le plan valide concurrent n\'est pas retombé sur « superseded »');
    if (outcome.status !== 'scheduled') return;
    const active = timers.active();
    assert.equal(active.length, 1);
    assert.equal(active[0].delayMs, targetMs - BASE_NOW_MS, 'délai toujours calculé depuis l\'horloge injectée');
  });

  it('heure exacte : si la détection d\'unité dépasse l\'instant choisi, refus nommé et RIEN n\'est armé', async () => {
    const timers = makeTimers();
    let currentNow = BASE_NOW_MS;
    const targetMs = BASE_NOW_MS + 50; // marge plus courte que la durée simulée de détection.
    const scheduler = createRestartScheduler({
      nowMs: () => currentNow,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: () => undefined,
      restart: async () => undefined,
      detectUnitLoaded: async () => {
        currentNow += 500; // la détection « prend du temps » et l'instant choisi passe dans le passé.
        return true;
      },
    });

    const outcome = await scheduler.schedule({ atIso: new Date(targetMs).toISOString() });
    assert.deepEqual(outcome, { status: 'refused-time', message: RESTART_PASSED_TIME_MESSAGE },
      'le recontrôle pré-armement refuse nommé plutôt qu\'armer un délai négatif derrière un 202 trompeur');
    assert.equal(timers.timers.length, 0, 'aucun timer armé pour un instant devenu passé pendant la détection');
  });

  it('remplacement : un nouveau plan désarme le précédent — un seul restart au programme', async () => {
    const timers = makeTimers();
    let detectCalls = 0;
    let restarts = 0;
    const scheduler = createRestartScheduler({
      nowMs: () => BASE_NOW_MS,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      announce: () => undefined,
      restart: async () => { restarts += 1; },
      detectUnitLoaded: async () => { detectCalls += 1; return true; },
    });

    await scheduler.schedule({ immediate: true }); // plan A armé.
    assert.equal(timers.active().length, 1);
    const targetMs = BASE_NOW_MS + 600_000;
    await scheduler.schedule({ atIso: new Date(targetMs).toISOString() }); // plan B remplace A sans annulation explicite.
    const active = timers.active();
    assert.equal(active.length, 1, 'le timer de A est désarmé par le POST qui remplace');
    assert.equal(active[0].delayMs, targetMs - BASE_NOW_MS);

    active[0].callback(); // échéance de B ; le plan A, désarmé, ne tirera jamais.
    await until(() => restarts === 1);
    assert.equal(restarts, 1);
    assert.ok(detectCalls >= 2, 'chaque POST détecte l\'unité AVANT d\'armer (« détection d\'abord »)');
  });
});

/* ---------- Route HTTP : la porte unique et les réponses nommées ---------- */

describe('Redémarrage planifié averti — POST /api/admin/update/restart', () => {
  it('INV-1 : anonyme et non-admin → 401/403 nommés, AUCUN effet de bord (pas de détection ni de timer)', async () => {
    const timers = makeTimers();
    const detect = makeDetect(true);
    let restarts = 0;
    const server = await startTestServer(60_000, {
      restartOverrides: {
        nowMs: () => BASE_NOW_MS,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        detectUnitLoaded: detect.detectUnitLoaded,
        restart: async () => { restarts += 1; },
      },
    });
    try {
      await newClient(server.baseURL).register('alice', 'motdepassevalide'); // bootstrap admin.
      const bob = newClient(server.baseURL);
      await bob.register('bob', 'motdepassevalide'); // second compte : non-admin.

      const anonymousPost = await newClient(server.baseURL).request('POST', '/admin/update/restart', { immediate: true });
      assert.equal(anonymousPost.status, 401);
      assert.deepEqual(anonymousPost.body, { error: 'Non authentifié.' });

      for (const body of [{ immediate: true }, { at: new Date(BASE_NOW_MS + 60_000).toISOString() }]) {
        const refused = await bob.request('POST', '/admin/update/restart', body);
        assert.equal(refused.status, 403);
        assert.deepEqual(refused.body, { error: ADMIN_DENIAL }, 'refus nommé via LA porte unique');
      }

      // Zéro effet de bord prouvé : ni détection d'unité, ni timer armé, ni restart — la garde passe avant tout.
      assert.equal(detect.calls.length, 0);
      assert.equal(timers.timers.length, 0);
      assert.equal(restarts, 0);
    } finally {
      await server.close();
    }
  });

  it('corps hors contrat → 400 nommé « Redémarrage invalide… », rien n\'est armé', async () => {
    const timers = makeTimers();
    const detect = makeDetect(true);
    let restarts = 0;
    const server = await startTestServer(60_000, {
      restartOverrides: { nowMs: () => BASE_NOW_MS, setTimer: timers.setTimer, clearTimer: timers.clearTimer, detectUnitLoaded: detect.detectUnitLoaded, restart: async () => { restarts += 1; } },
    });
    try {
      const alice = await seedAdmin(server);
      for (const body of [{}, { immediate: 'yes' }, { at: '' }, { mode: 'quelconque' }]) {
        const refused = await alice.request('POST', '/admin/update/restart', body);
        assert.equal(refused.status, 400);
        assert.deepEqual(refused.body, { error: RESTART_BAD_BODY_MESSAGE });
      }
      assert.equal(timers.timers.length, 0);
      assert.equal(restarts, 0);
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-07 : immédiat → 202 nommé, avertissement reçu sur DEUX boards (admin compris), restart à l\'échéance', async () => {
    const timers = makeTimers();
    let detectCalls = 0;
    let restarts = 0;
    const server = await startTestServer(60_000, {
      restartOverrides: {
        nowMs: () => BASE_NOW_MS,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        detectUnitLoaded: async () => { detectCalls += 1; return true; },
        restart: async () => { restarts += 1; },
      },
    });
    try {
      const alice = await seedAdmin(server);
      const bob = newClient(server.baseURL);
      await bob.register('bob', 'motdepassevalide');
      const boardA = (await alice.createBoard('Board averti')).body.board;
      const boardB = (await bob.createBoard('Autre board')).body.board;
      // E02-REQ-08 « à tous les membres » : une socket sur CHAQUE board — l'annonce vise tout le monde.
      const peerAdmin = await WsPeer.open(server.wsBaseURL, boardA.id as string, alice.cookieHeader);
      const peerMember = await WsPeer.open(server.wsBaseURL, boardB.id as string, bob.cookieHeader);

      const planned = await alice.request('POST', '/admin/update/restart', { immediate: true });
      assert.equal(planned.status, 202);
      assert.equal(planned.body.status, 'scheduled');
      assert.equal(planned.body.message, immediateScheduledMessage(30));
      assert.equal(planned.body.restartsAtIso, new Date(BASE_NOW_MS + 30_000).toISOString());

      // Le motif typé arrive AVANT tout restart (le serveur n'a pas encore de signal à donner) des deux côtés.
      const warningA = await peerAdmin.next('system.restart_warning');
      assert.equal(warningA.message, immediateWarningMessage(30));
      assert.equal(warningA.restartsInSeconds, 30);
      const warningB = await peerMember.next('system.restart_warning');
      assert.equal(warningB.type, 'system.restart_warning');
      assert.equal(restarts, 0, 'aucun restart avant l\'échéance des 30 s');

      // Échéance déclenchée à la main (horloge + timer injectés) : le restart part UNE FOIS.
      const armed = timers.active();
      assert.equal(armed.length, 1);
      armed[0].callback();
      await until(() => restarts === 1);

      // E02-REQ-07 « serveur reste vivant » tant que le signal n'est pas donné : l'app suit toujours.
      const me = await alice.me();
      assert.equal(me.status, 200);
      peerAdmin.close();
      peerMember.close();
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-07b : heure future exacte → timer armé au bon délai ; annonce À L\'ÉCHÉANCE puis restart', async () => {
    const timers = makeTimers();
    let restarts = 0;
    const server = await startTestServer(60_000, {
      restartOverrides: { nowMs: () => BASE_NOW_MS, setTimer: timers.setTimer, clearTimer: timers.clearTimer, detectUnitLoaded: async () => true, restart: async () => { restarts += 1; } },
    });
    try {
      const alice = await seedAdmin(server);
      const board = (await alice.createBoard('Heure exacte')).body.board;
      const peer = await WsPeer.open(server.wsBaseURL, board.id as string, alice.cookieHeader);

      const targetMs = BASE_NOW_MS + 7_200_000; // deux heures plus tard.
      const planned = await alice.request('POST', '/admin/update/restart', { at: new Date(targetMs).toISOString() });
      assert.equal(planned.status, 202);
      assert.deepEqual(planned.body, { status: 'scheduled', message: scheduledAtMessage(new Date(targetMs).toISOString()), restartsAtIso: new Date(targetMs).toISOString() });

      const armed = timers.active();
      assert.equal(armed.length, 1);
      assert.equal(armed[0].delayMs, targetMs - BASE_NOW_MS);
      await new Promise((resolve) => setTimeout(resolve, 75)); // marge : rien ne doit partir avant l'échéance.
      assert.equal(peer.countOf('system.restart_warning'), 0, 'aucune annonce prématurée à l\'échéance');

      armed[0].callback();
      const warning = await peer.next('system.restart_warning'); // motif d'échéance, message nommé serveur tel quel.
      assert.equal(warning.message, RESTARTING_WARNING_MESSAGE);
      await until(() => restarts === 1);
      assert.equal(restarts, 1);
      peer.close();
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-07b : heure passée ou invalide → 400 nommé ; la réservation est libérée', async () => {
    const timers = makeTimers();
    let detectCalls = 0;
    const server = await startTestServer(60_000, {
      restartOverrides: { nowMs: () => BASE_NOW_MS, setTimer: timers.setTimer, clearTimer: timers.clearTimer, detectUnitLoaded: async () => { detectCalls += 1; return true; }, restart: async () => undefined },
    });
    try {
      const alice = await seedAdmin(server);

      for (const at of [new Date(BASE_NOW_MS - 60_000).toISOString(), new Date(BASE_NOW_MS).toISOString(), 'pas une date']) {
        const refused = await alice.request('POST', '/admin/update/restart', { at });
        assert.equal(refused.status, 400);
        assert.deepEqual(refused.body, { error: RESTART_PASSED_TIME_MESSAGE }, `refus nommé pour « ${at} »`);
      }
      // Le refus d'heure est jugé AVANT la détection : aucun effet de bord n'a été produit.
      assert.equal(detectCalls, 0);
      assert.equal(timers.timers.length, 0);

      // Un plan valide reste possible ensuite — le refus a bien libéré la réservation.
      const planned = await alice.request('POST', '/admin/update/restart', { at: new Date(BASE_NOW_MS + 60_000).toISOString() });
      assert.equal(planned.status, 202);
      assert.equal(timers.active().length, 1);
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-09 : unité non chargée → « redémarrage manuel » nommé, AUCUN restart ni annonce, serveur vivant', async () => {
    const timers = makeTimers();
    let detectCalls = 0;
    let restarts = 0;
    let unitLoaded = false; // dev hors systemd : l'unité mira.service n'est pas chargée.
    const logs: string[] = [];
    const server = await startTestServer(60_000, {
      restartOverrides: {
        nowMs: () => BASE_NOW_MS,
        setTimer: timers.setTimer,
        clearTimer: timers.clearTimer,
        detectUnitLoaded: async () => { detectCalls += 1; return unitLoaded; },
        restart: async () => { restarts += 1; },
        log: (message) => { logs.push(message); },
      },
    });
    try {
      const alice = await seedAdmin(server);
      const board = (await alice.createBoard('Dev hors systemd')).body.board;
      const peer = await WsPeer.open(server.wsBaseURL, board.id as string, alice.cookieHeader);

      for (const body of [{ immediate: true }, { at: new Date(BASE_NOW_MS + 60_000).toISOString() }]) {
        const result = await alice.request('POST', '/admin/update/restart', body);
        // Réponse informative nommée : le geste manuel est DIT, jamais simulé avec un countdown trompeur.
        assert.equal(result.status, 200);
        assert.deepEqual(result.body, { status: 'manual', message: RESTART_MANUAL_MESSAGE });
      }

      // « détection d'abord » : chaque geste a interrogé l'état de l'unité… mais JAMAIS systemctl restart.
      assert.ok(detectCalls >= 2);
      assert.equal(restarts, 0, 'aucun appel de restart hors unité chargée (AD-5)');
      assert.equal(timers.timers.length, 0, 'aucun timer armé en mode manuel');
      await new Promise((resolve) => setTimeout(resolve, 75));
      assert.equal(peer.countOf('system.restart_warning'), 0, 'aucune annonce trompeuse de countdown');

      // Le serveur continue de servir et l'état est repassable au repos : unité chargée → plan effectif.
      const me = await alice.me();
      assert.equal(me.status, 200);
      unitLoaded = true;
      const planned = await alice.request('POST', '/admin/update/restart', { immediate: true });
      assert.equal(planned.status, 202);
      assert.equal(timers.active().length, 1);
      assert.deepEqual(logs, []);
      peer.close();
    } finally {
      await server.close();
    }
  });
});