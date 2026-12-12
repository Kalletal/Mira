import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { Client, TestServer } from './helpers';
import { newClient, startTestServer } from './helpers';
import {
  UPDATE_ALREADY_RUNNING_MESSAGE,
  UPDATE_BAD_TARGET_MESSAGE,
  UPDATE_FAILED_MESSAGE,
  updateInstalledMessage,
  isNewerVersion,
  latestTagOf,
} from '../update-routes';

/**
 * E02 «Détecter, télécharger et installer une mise à jour» — matrice I/O complète :
 *  - E02-REQ-01 state disponible comparé depuis git + ls-remote en échec → erreur nommée ;
 *  - E02-REQ-04 aucune version plus récente → available:false ; sans tag local ni checkout → repli
 *    package.json, jamais bloqué ;
 *  - E02-REQ-02 non-admin/anonyme : 403/401 nommés via LA porte unique, AUCUN effet de bord (pas
 *    d'appel git, pas de spawn) avant passage du gate ;
 *  - E02-REQ-05 POST lance update.sh UNE SEUL FOIS, second appel pendant le job → refus nommé sans
 *    second spawn ; progression lisible puis succès nommé ;
 *  - E02-REQ-06 update.sh exit ≠ 0 → état error nommé avec sortie conservée, le serveur CONTINUE de
 *    servir (requêtes suivantes intactes), et un nouveau run redevient possible.
 * Git injecté (execGit — Design Notes « remote git injectable ») et scripts/update.sh factices dans
 * un app/ temporaire : aucune commande git ni npm réel, aucun réseau.
 */

const ADMIN_DENIAL = 'Réservé aux administrateurs.';
const VERIFY_FAILED = 'Vérification impossible : le dépôt git distant n\'a pas répondu.';

/** Stub d'exécution git — chaque entrée est une réponse ({stdout}) ou un échec (Error). Compteur
 *  de appels conservé pour prouver « aucun appel avant le gate » (E02-REQ-02). */
interface GitStubOptions {
  describe?: string | Error;
  lsRemote?: string | Error;
}

function gitStub(options: GitStubOptions) {
  const calls: Array<{ args: string[] }> = [];
  const execGit = async (args: string[]): Promise<{ stdout: string; stderr: string }> => {
    calls.push({ args });
    if (args[0] === 'describe') {
      const r = options.describe ?? '';
      if (r instanceof Error) throw r;
      return { stdout: `${r}\n`, stderr: '' };
    }
    if (args[0] === 'ls-remote') {
      const r = options.lsRemote ?? '';
      if (r instanceof Error) throw r;
      return { stdout: r, stderr: '' };
    }
    throw new Error(`commande git inattendue : ${args.join(' ')}`);
  };
  return { execGit, calls };
}

/** Extraits `git ls-remote --tags` réalistes (dont pointeurs épluchés à écarter). */
function lsRemoteOutput(tags: string[]): string {
  return tags.map((tag) => `aaaa111\trefs/tags/${tag}\naaaa222\trefs/tags/${tag}^{}`).join('\n') + '\n';
}

/** Répertoire temporaire « app factice » : scripts/update.sh + package.json de repli. Le script
 *  journalise chaque lancement dans spawned.log (cwd = appDir) — preuve de spawn unique/nul. */
function makeFakeApp(packageVersion: string, scriptBody: string): { dir: string; logPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-test-app-'));
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'scripts', 'update.sh'), scriptBody);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'fake-app', version: packageVersion }));
  return { dir, logPath: path.join(dir, 'spawned.log') };
}

/** Dépôt factice : dossier avec marqueur .git (détecteur « hors checkout » du module). */
function makeFakeRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-test-repo-'));
  fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
  return dir;
}

/** update.sh factice lent mais réussi (~2 s) — laisse la fenêtre du « déjà en cours » testable. */
const SLOW_SUCCESS_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail
echo "spawn $1" >> spawned.log
echo "[fake] récupération des paquets…"
sleep 2
echo "[fake] build terminé"
`;

/** update.sh factice en échec (build cassé) — sortie sur stderr, exit ≠ 0. */
const FAILING_SCRIPT = `#!/usr/bin/env bash
set -euo pipefail
echo "spawn $1" >> spawned.log
echo "[fake] erreur de build factice : module introuvable" >&2
exit 3
`;

/** Attend qu'une condition devienne vraie (poll court) — borne les attentes des tests asynchrones. */
async function until(condition: () => boolean | Promise<boolean>, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Condition non atteinte dans le délai imparti.');
}

async function seedAdmin(server: TestServer): Promise<Client> {
  const alice = newClient(server.baseURL);
  await alice.register('alice', 'motdepassevalide'); // premier compte → admin (E01-REQ-01).
  return alice;
}

describe('Mises à jour admin — E02-REQ-01 à -06', () => {
  it('puretés sémantiques : latestTagOf ignore épluchés et trie au sens vX.Y.Z (pas lexique)', () => {
    const out = lsRemoteOutput(['v1.9.0', 'v1.10.0', 'v1.2.3']);
    assert.equal(latestTagOf(out), 'v1.10.0');
    assert.equal(isNewerVersion('v1.10.0', 'v1.9.0'), true);
    assert.equal(isNewerVersion('v1.9.0', 'v1.10.0'), false);
    // Comparaison impossible (tag absent / non comparable) → jamais « plus récente ».
    assert.equal(isNewerVersion(null, 'v1.0.0'), false);
    assert.equal(isNewerVersion('v2.0.0', 'inconnue'), false);
  });

  it('E02-REQ-02 : anonyme et non-admin → 403/401 nommés, AUCUN appel git ni spawn avant le gate', async () => {
    const repoDir = makeFakeRepo();
    const app = makeFakeApp('1.0.0', SLOW_SUCCESS_SCRIPT);
    const stub = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v1.1.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: app.dir, execGit: stub.execGit } });
    try {
      // Anonyme : la convention 401 existante, via la même porte unique (AD-1).
      const anonymous = newClient(server.baseURL);
      const getState = await anonymous.request('GET', '/admin/update/state');
      assert.equal(getState.status, 401);
      assert.deepEqual(getState.body, { error: 'Non authentifié.' });
      const run = await anonymous.request('POST', '/admin/update/run', {});
      assert.equal(run.status, 401);

      // Non-admin : refus nommé via roleGate SEUL — et zéro effet de bord (pas de git, pas de spawn).
      // alice s'inscrit d'abord pour que bob ne hérite PAS du bootstrap premier-compte-admin.
      await newClient(server.baseURL).register('alice', 'motdepassevalide');
      const bob = newClient(server.baseURL);
      await bob.register('bob', 'motdepassevalide');
      const bobState = await bob.request('GET', '/admin/update/state');
      assert.equal(bobState.status, 403);
      assert.deepEqual(bobState.body, { error: ADMIN_DENIAL });
      const bobRun = await bob.request('POST', '/admin/update/run', {});
      assert.equal(bobRun.status, 403);
      assert.deepEqual(bobRun.body, { error: ADMIN_DENIAL });

      assert.deepEqual(stub.calls, [], 'la garde refuse avant toute commande git');
      assert.equal(fs.existsSync(app.logPath), false, 'aucun spawn sans passage du gate');
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-01/-04 : state comparé depuis git — disponible, à jour, repli package.json, échec nommé', async () => {
    // Disponible : installed v1.0.0 < dernier tag v1.1.0 (les épluchés ^{} sont ignorés).
    const repoDir = makeFakeRepo();
    const appOk = makeFakeApp('9.9.9', SLOW_SUCCESS_SCRIPT); // package.json volontairement hors jeu ici.
    const stubOk = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v1.0.0', 'v1.1.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: appOk.dir, execGit: stubOk.execGit } });
    try {
      const alice = await seedAdmin(server);
      const state = await alice.request('GET', '/admin/update/state');
      assert.equal(state.status, 200);
      assert.deepEqual(state.body.installed, 'v1.0.0');
      assert.deepEqual(state.body.latest, 'v1.1.0');
      assert.deepEqual(state.body.available, true);
      assert.deepEqual(state.body.job, { status: 'idle', tag: null, message: null, output: '' });

      // À jour (E02-REQ-04) : aucune version plus récente côté origin → available:false + versions affichées.
      const appUp = makeFakeApp('1.1.0', SLOW_SUCCESS_SCRIPT);
      const stubUp = gitStub({ describe: 'v1.1.0', lsRemote: lsRemoteOutput(['v1.1.0']) });
      const server2 = await startTestServer(60_000, { updateOverrides: { repoDir: makeFakeRepo(), appDir: appUp.dir, execGit: stubUp.execGit } });
      try {
        const up = await (await seedAdmin(server2)).request('GET', '/admin/update/state');
        assert.equal(up.status, 200);
        assert.deepEqual(up.body, { installed: 'v1.1.0', latest: 'v1.1.0', available: false, job: { status: 'idle', tag: null, message: null, output: '' } });
      } finally {
        await server2.close();
      }

      // Sans tag local (describe échoue — cas du dépôt actuel) → repli package.json non bloquant.
      const appNoTag = makeFakeApp('3.0.1', SLOW_SUCCESS_SCRIPT);
      const stubNoTag = gitStub({ describe: new Error('fatal: Aucun nom trouvé'), lsRemote: lsRemoteOutput(['v3.0.2']) });
      const server3 = await startTestServer(60_000, { updateOverrides: { repoDir: makeFakeRepo(), appDir: appNoTag.dir, execGit: stubNoTag.execGit } });
      try {
        const noTag = await (await seedAdmin(server3)).request('GET', '/admin/update/state');
        assert.equal(noTag.status, 200);
        assert.deepEqual(noTag.body.installed, '3.0.1', 'repli package.json utilisé sans tag local');
        assert.deepEqual(noTag.body.available, true);
      } finally {
        await server3.close();
      }

      // Hors checkout (pas de .git) → repli package.json SEUL, aucun appel git, jamais bloqué.
      const bareDir = fs.mkdtempSync(path.join(os.tmpdir(), 'update-test-bare-'));
      const appBare = makeFakeApp('2.5.0', SLOW_SUCCESS_SCRIPT);
      const stubBare = gitStub({});
      const server4 = await startTestServer(60_000, { updateOverrides: { repoDir: bareDir, appDir: appBare.dir, execGit: stubBare.execGit } });
      try {
        const bare = await (await seedAdmin(server4)).request('GET', '/admin/update/state');
        assert.equal(bare.status, 200);
        assert.deepEqual(bare.body, { installed: '2.5.0', latest: null, available: false, job: { status: 'idle', tag: null, message: null, output: '' } });
        assert.deepEqual(stubBare.calls, [], 'hors checkout aucune commande git ne tourne');
      } finally {
        await server4.close();
      }
    } finally {
      await server.close();
    }

    // ls-remote en échec (réseau/dépôt) → état en erreur nommée — jamais de crash ni fausse version.
    const stubBroken = gitStub({ describe: 'v1.0.0', lsRemote: new Error('fatal: unable to access') });
    const server5 = await startTestServer(60_000, { updateOverrides: { repoDir: makeFakeRepo(), appDir: makeFakeApp('1.0.0', SLOW_SUCCESS_SCRIPT).dir, execGit: stubBroken.execGit } });
    try {
      const broken = await (await seedAdmin(server5)).request('GET', '/admin/update/state');
      assert.equal(broken.status, 503);
      assert.deepEqual(broken.body, { error: VERIFY_FAILED });
    } finally {
      await server5.close();
    }
  });

  it('E02-REQ-05 : run UNIQUE en mémoire — second appel refusé nommé, puis succès nommé avec progression', async () => {
    const repoDir = makeFakeRepo();
    const app = makeFakeApp('1.0.0', SLOW_SUCCESS_SCRIPT);
    const stub = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v2.0.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: app.dir, execGit: stub.execGit } });
    try {
      const alice = await seedAdmin(server);

      // POST → spawn immédiat du script factice ; le job répond « running » avec sa cible résolue.
      const run = await alice.request('POST', '/admin/update/run', {});
      assert.equal(run.status, 202);
      assert.deepEqual(run.body.job, { status: 'running', tag: 'v2.0.0', message: null, output: '' });

      // Second appel pendant le job → refus nommé, PAS de second spawn (le log garde une seule ligne).
      const second = await alice.request('POST', '/admin/update/run', {});
      assert.equal(second.status, 409);
      assert.deepEqual(second.body, { error: UPDATE_ALREADY_RUNNING_MESSAGE });

      // Progression lisible pendant le run : la sortie remonte dans l'état (poll du state).
      await until(() => fs.existsSync(app.logPath));
      const midState = await alice.request('GET', '/admin/update/state');
      assert.equal(midState.body.job.status, 'running');

      // Fin de job → succès nommé ; le serveur a servi pendant tout le run (state toujours répondu).
      await until(async () => (await alice.request('GET', '/admin/update/state')).body.job.status === 'done');
      const done = await alice.request('GET', '/admin/update/state');
      assert.equal(done.body.job.message, updateInstalledMessage('v2.0.0'));

      const spawnedLog = fs.readFileSync(app.logPath, 'utf8').trim();
      assert.equal(spawnedLog, 'spawn v2.0.0', 'update.sh lancé UNE SEULE fois malgré deux POST');

      // Un nouveau run redevient possible après état terminal (job « repassable au repos »).
      const again = await alice.request('POST', '/admin/update/run', {});
      assert.equal(again.status, 202);
    } finally {
      await server.close();
    }
  });

  it('TOCTOU : deux POST concurrents → UN seul spawn ; le second reçoit le refus nommé', async () => {
    const repoDir = makeFakeRepo();
    const app = makeFakeApp('1.0.0', SLOW_SUCCESS_SCRIPT);
    const stub = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v2.0.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: app.dir, execGit: stub.execGit } });
    try {
      const alice = await seedAdmin(server);

      // Les deux POST partent sans attendre la réponse de l'autre : la résolution de cible est
      // asynchrone — la réservation synchrone du job doit quand même bloquer le second AVANT tout spawn.
      const both = await Promise.all([
        alice.request('POST', '/admin/update/run', {}),
        alice.request('POST', '/admin/update/run', {}),
      ]);
      assert.deepEqual([both[0].status, both[1].status].sort(), [202, 409]);
      const rejected = (both[0].status === 409 ? both[0] : both[1]) as { status: number; body: unknown };
      assert.deepEqual(rejected.body, { error: UPDATE_ALREADY_RUNNING_MESSAGE });

      // Un seul processus spawné malgré les deux appels concurrents — et le job se termine proprement.
      await until(async () => (await alice.request('GET', '/admin/update/state')).body.job.status === 'done');
      const spawnedLog = fs.readFileSync(app.logPath, 'utf8').trim();
      assert.equal(spawnedLog, 'spawn v2.0.0');
    } finally {
      await server.close();
    }
  });

  it('AD-3 : { tag } explicite hors format vX.Y.Z → refus nommé 400, AUCUN spawn', async () => {
    const repoDir = makeFakeRepo();
    const app = makeFakeApp('1.0.0', SLOW_SUCCESS_SCRIPT);
    const stub = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v2.0.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: app.dir, execGit: stub.execGit } });
    try {
      const alice = await seedAdmin(server);

      // HEAD~1 / branche / option « -… » / ternaire incomplète : aucune n'est une cible de checkout acceptable.
      for (const bad of ['HEAD~1', 'master', '-f', 'v2.0']) {
        const refused = await alice.request('POST', '/admin/update/run', { tag: bad });
        assert.equal(refused.status, 400);
        assert.deepEqual(refused.body, { error: UPDATE_BAD_TARGET_MESSAGE }, `refus nommé pour « ${bad} »`);
      }

      // Chaque refus libère la réservation : job au repos, aucun spawn, l'état reste consultable.
      const state = await alice.request('GET', '/admin/update/state');
      assert.equal(state.body.job.status, 'idle');
      assert.equal(fs.existsSync(app.logPath), false);
    } finally {
      await server.close();
    }
  });

  it('E02-REQ-06 : update.sh exit ≠ 0 → erreur nommée + sortie conservée, serveur vivant (ancienne version)', async () => {
    const repoDir = makeFakeRepo();
    const app = makeFakeApp('1.0.0', FAILING_SCRIPT);
    const stub = gitStub({ describe: 'v1.0.0', lsRemote: lsRemoteOutput(['v2.0.0']) });
    const server = await startTestServer(60_000, { updateOverrides: { repoDir, appDir: app.dir, execGit: stub.execGit } });
    try {
      const alice = await seedAdmin(server);

      // Le serveur répond AVANT le run — preuve que c'est bien lui qui servira pendant l'échec.
      const before = await alice.me();
      assert.equal(before.status, 200);

      const run = await alice.request('POST', '/admin/update/run', {});
      assert.equal(run.status, 202);

      await until(async () => (await alice.request('GET', '/admin/update/state')).body.job.status === 'error');
      const failed = await alice.request('GET', '/admin/update/state');
      assert.equal(failed.body.job.message, UPDATE_FAILED_MESSAGE, 'erreur nommée — installation précédente intacte');
      assert.ok(failed.body.job.output.includes('erreur de build factice'), 'sortie du script conservée pour diagnostic');

      // E02-REQ-06 acceptance : les requêtes SUIVANTES servent toujours l'application (processus vivant).
      const meAfter = await alice.me();
      assert.equal(meAfter.status, 200);
      const boards = await alice.boards();
      assert.deepEqual(boards.body, { boards: [] });

      // État terminal → un nouveau run est de nouveau accepté (pas de job fantôme bloquant).
      const again = await alice.request('POST', '/admin/update/run', {});
      assert.equal(again.status, 202);
    } finally {
      await server.close();
    }
  });
});