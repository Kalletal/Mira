import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Express, Request, Response } from 'express';
// Type-only : aucun cycle runtime avec app.ts (même sort que governance-routes).
import type { SessionUser } from './app';
import { createRoleGuard } from './role-gate';

/**
 * E02 «Détecter, télécharger et installer une mise à jour» — module serveur d'orchestration :
 *  - GET /api/admin/update/state : version installée (git describe --tags, repli package.json hors
 *    checkout ou sans tag — AD-3) comparée au dernier tag vX.Y.Z de origin (git ls-remote --tags).
 *  - POST /api/admin/update/run : lance scripts/update.sh en sous-processus (AD-4), UN SEUL job en
 *    mémoire ; progression = stdout tronqué remonté par le poll du state (~1 s côté client, Design
 *    Notes — pas de second bus temps réel ici ; le notifier WS reste réservé à la story 2.2).
 * Les DEUX routes passent par LA porte unique role-gate (AD-1) : non-admin = 403 nommé avant tout
 * effet de bord (INV-1/INV-2 — aucun spawn sans passage du gate, E02-REQ-02). Sortie ≠ 0 de
 * update.sh = ancienne version intacte, le processus continue de servir (E02-REQ-06) ; l'état du job
 * repasse au repos et la sortie est conservée pour diagnostic. Pas de planification de redémarrage
 * dans cette story — la fenêtre build→restart reste assumée sans staging (AD-4, story 2.2).
 */

/** Messages nommés gelés par la matrice I/O du plan (convention { error: "…" } / job.message). */
const VERIFY_FAILED_MESSAGE = 'Vérification impossible : le dépôt git distant n\'a pas répondu.';
export const UPDATE_ALREADY_RUNNING_MESSAGE = 'Une mise à jour est déjà en cours.';
export const UPDATE_FAILED_MESSAGE = 'La mise à jour a échoué — l\'installation précédente reste intacte.';
/** Cible explicite hors format de tag comparable (AD-3) : HEAD~1, branche ou option « -… » sont refusés. */
export const UPDATE_BAD_TARGET_MESSAGE = 'Version cible invalide — un tag vX.Y.Z est attendu.';
/** Succès nommé (E02-REQ-05) : le panneau ne propose AUCUN redémarrage ici — l'information est dite, pas proposée. */
export function updateInstalledMessage(tag: string): string {
  return `Mise à jour installée : ${tag} — le nouveau code sera actif après redémarrage du serveur.`;
}

/** Sortie conservée tronquée (Design Notes « remontée tronquée ») : on garde la queue, bornée. */
const OUTPUT_TAIL_LIMIT = 20_000;

export type UpdateJobStatus = 'idle' | 'running' | 'done' | 'error';

/** DTO du job unique en mémoire — Job persisté nulle part (Design Notes : git reste la source de
 *  vérité des versions ; après-redémarrage le job repart naturellement au repos). */
export interface UpdateJobDto {
  status: UpdateJobStatus;
  tag: string | null;
  /** Message nommé : succès (« Mise à jour installée… ») ou échec (« La mise à jour a échoué… »). */
  message: string | null;
  /** Sortie stdout/stderr du script, queue bornée — diagnostic E02-REQ-06. */
  output: string;
}

export interface UpdateStateDto {
  installed: string | null;
  latest: string | null;
  available: boolean;
  job: UpdateJobDto;
}

/** Exécution de commande git — signature injectable en test (Design Notes « Remote git injectable »). */
export type ExecGit = (args: string[], cwd: string) => Promise<{ stdout: string; stderr: string }>;

export interface UpdateContext {
  requireAuth(req: Request, res: Response): SessionUser | null;
  /** Racine du dépôt git où tournent les commandes (défaut : racine calculée depuis ce module). */
  repoDir?: string;
  /** Répertoire app/ — scripts/update.sh + repli package.json (défaut : calculé depuis ce module). */
  appDir?: string;
  /** Point d'injection des commandes git réelles ; absent = vrai execFile('git', …) (tests sinon). */
  execGit?: ExecGit;
}

/** Analyse pure d'un tag vX.Y.Z → [X, Y, Z] (préfixe v optionnel, suffixes ignorés après la ternaire).
 *  null = non comparable : dans ce cas aucune mise à jour n'est annoncée (jamais de fausse version
 *  ni de fausse « à jour » — E02-REQ-01). EXPORTÉ pour réutilisation/test. */
export function parseSemverTag(value: string | null | undefined): [number, number, number] | null {
  if (!value) return null;
  const match = value.replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Comparaison PURE : latest > installed au sens sémantique ternaire ; false si l'un des deux
 *  n'est pas comparable (décision documentée ci-dessus). EXPORTÉ pour réutilisation/test. */
export function isNewerVersion(latest: string | null, installed: string | null): boolean {
  const a = parseSemverTag(latest);
  const b = parseSemverTag(installed);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

/** Parse l'extrait de `git ls-remote --tags` : lignes « hash<TAB>refs/tags/… », en écartant les
 *  pointeurs épluchés « ^{}`. Ne retient que les tags comparables (parseSemverTag). */
function parseLsRemoteTags(stdout: string): string[] {
  const tags: string[] = [];
  for (const line of stdout.split('\n')) {
    const ref = line.split('\t')[1]?.trim() ?? '';
    if (!ref.startsWith('refs/tags/') || ref.endsWith('^{}')) continue;
    const tag = ref.slice('refs/tags/'.length);
    if (parseSemverTag(tag)) tags.push(tag);
  }
  return tags;
}

/** Dernier tag vX.Y.Z de l'extrait — maximum sémantique, jamais lexique (v1.10.0 > v1.9.0). */
export function latestTagOf(stdout: string): string | null {
  let best: string | null = null;
  for (const tag of parseLsRemoteTags(stdout)) {
    if (!best || isNewerVersion(tag, best)) best = tag;
  }
  return best;
}

/** execFile git réel — défaut de production ; reject sur code non nul avec stderr joint. */
function defaultExecGit(args: string[], cwd: string): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        (err as Error & { stderr?: string }).stderr = String(stderr);
        reject(err);
        return;
      }
      resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

/** Repli package.json (AD-3, validé demandeur 2026-12-12) — hors checkout ou sans tag local. */
function packageJsonVersion(appDir: string): string | null {
  try {
    const raw = fs.readFileSync(path.join(appDir, 'package.json'), 'utf8');
    const version = (JSON.parse(raw) as { version?: unknown }).version;
    return typeof version === 'string' ? version : null;
  } catch {
    return null;
  }
}

export function registerUpdateRoutes(app: Express, ctx: UpdateContext): void {
  // LA porte unique AD-1 — session (401 « Non authentifié. ») puis rang admin (403 nommé). Avant
  // toute commande git ou spawn : le refus non-admin n'a AUCUN effet de bord (E02-REQ-02).
  const requireAdmin = createRoleGuard({ requireAuth: ctx.requireAuth })('admin');

  const here = path.dirname(fileURLToPath(import.meta.url)); // …/app/server
  const appDir = ctx.appDir ?? path.resolve(here, '..');
  const repoDir = ctx.repoDir ?? path.resolve(appDir, '..');
  const scriptPath = path.join(appDir, 'scripts', 'update.sh');
  const execGit = ctx.execGit ?? ((args: string[], cwd: string) => defaultExecGit(args, cwd));

  /** État de version à chaud (AD-3). Trois issues : état complet ; hors checkout (pas de .git →
   *  repli package.json, jamais bloqué — « validation jamais bloquée par un dépôt absent ») ; ou
   *  échec ls-remote sur un vrai dépôt → l'appelant émet le refus nommé VERIFY_FAILED. */
  async function versionState(): Promise<{ installed: string | null; latest: string | null; available: boolean }> {
    const inCheckout = fs.existsSync(path.join(repoDir, '.git'));
    if (!inCheckout) {
      // Hors checkout git : identitaire package.json seul, pas d'appel git du tout (E02-REQ-04).
      return { installed: packageJsonVersion(appDir), latest: null, available: false };
    }
    let installed: string | null = null;
    try {
      const described = await execGit(['describe', '--tags'], repoDir);
      const value = described.stdout.trim();
      if (value) installed = value;
    } catch {
      // Repo SANS tag aujourd'hui (`git describe` échoue) → repli obligatoire package.json.
    }
    if (installed === null) installed = packageJsonVersion(appDir);

    const remote = await execGit(['ls-remote', '--tags', 'origin'], repoDir); // reject = réseau/dépôt : refus nommé.
    const latest = latestTagOf(remote.stdout);
    return { installed, latest, available: isNewerVersion(latest, installed) };
  }

  /** Job unique en mémoire (Design Notes « pas en base ») — un seul processus serveur, une seule
   *  mise à jour possible ; la sortie cumulée est bornée à sa queue. */
  let jobStatus: UpdateJobStatus = 'idle';
  let jobTag: string | null = null;
  let jobMessage: string | null = null;
  let outputBuffer = '';
  /** Réservation SYNCHRONE du job (fix TOCTOU) : posée AVANT tout await de résolution de cible dans
   *  POST /run — un second appel concurrent reçoit toujours le 409 nommé, sans jamais second spawn.
   *  Libérée sur chaque sortie d'échec et aux événements terminaux du processus enfant. */
  let runReserved = false;

  function appendOutput(chunk: string): void {
    outputBuffer += chunk;
    if (outputBuffer.length > OUTPUT_TAIL_LIMIT) outputBuffer = outputBuffer.slice(-OUTPUT_TAIL_LIMIT);
  }

  function jobDto(): UpdateJobDto {
    return { status: jobStatus, tag: jobTag, message: jobMessage, output: outputBuffer };
  }

  /** E02-REQ-01 / E02-REQ-04 — état des versions + job courant. ls-remote en échec → erreur nommée
   *  « Vérification impossible… » (jamais de crash ni de fausse version à jour). */
  app.get('/api/admin/update/state', async (req: Request, res: Response) => {
    const user = requireAdmin(req, res);
    if (!user) return;
    try {
      const state = await versionState();
      res.json({ ...state, job: jobDto() });
    } catch {
      res.status(503).json({ error: VERIFY_FAILED_MESSAGE });
    }
  });

  /** E02-REQ-05 — lancement de scripts/update.sh <tag> : UN SEUL job ; second appel pendant un run =
   *  refus nommé sans second spawn. Cible par défaut = dernier tag distant (source de vérité AD-3) ;
   *  { tag } explicite accepté (string non vide uniquement). */
  app.post('/api/admin/update/run', async (req: Request, res: Response) => {
    const user = requireAdmin(req, res); // gate d'abord — aucun effet de bord avant (E02-REQ-02).
    if (!user) return;
    if (jobStatus === 'running' || runReserved) {
      res.status(409).json({ error: UPDATE_ALREADY_RUNNING_MESSAGE });
      return;
    }

    // Réservation synchrone AVANT le premier await : la résolution de cible est asynchrone, mais la
    // fenêtre concurrente ne doit JAMAIS laisser passer un second POST (deux spawns pour un job).
    runReserved = true;

    let targetTag: string | null = null;
    const bodyTag = req.body?.tag;
    if (typeof bodyTag === 'string' && bodyTag.trim() !== '') {
      targetTag = bodyTag.trim(); // transmis en argv (tableau d'arguments), jamais interpolé dans un shell.
      // AD-3 : seules les étiquettes comparables vX.Y.Z sont des cibles de checkout acceptées —
      // HEAD~1, nom de branche ou option « -… » refusés par erreur nommé (dérive vers un ref arbitraire exclue).
      if (!/^v?\d+\.\d+\.\d+$/.test(targetTag)) {
        runReserved = false;
        res.status(400).json({ error: UPDATE_BAD_TARGET_MESSAGE });
        return;
      }
    } else {
      try {
        const state = await versionState();
        targetTag = state.latest;
      } catch {
        runReserved = false; // aucune cible résolue → pas de job à garder réservé.
        res.status(503).json({ error: VERIFY_FAILED_MESSAGE }); // cible résolvable seulement via le dépôt.
        return;
      }
    }
    if (!targetTag) {
      // Dépôt sans tag comparable : rien à installer — refus nommé, pas de spawn inutile.
      runReserved = false;
      res.status(409).json({ error: 'Aucune version plus récente détectée côté dépôt.' });
      return;
    }

    jobStatus = 'running';
    jobTag = targetTag;
    jobMessage = null;
    outputBuffer = '';
    // bash explicite : exécutable même si le bit +x a été perdu (copie/zip) — argv sans shell.
    const child = spawn('bash', [scriptPath, targetTag], { cwd: appDir });
    child.stdout?.on('data', (chunk: Buffer) => appendOutput(chunk.toString()));
    child.stderr?.on('data', (chunk: Buffer) => appendOutput(chunk.toString()));
    // Spawn impossible (script absent…) ou code ≠ 0 → job en erreur nommée ; sortie conservée. Le
    // serveur déjà chargé en mémoire continue de servir l'ancienne version intacte (E02-REQ-06).
    child.on('error', () => {
      runReserved = false; // job terminé (spawn impossible) : la réservation n'a plus de raison de bloquer.
      if (jobStatus !== 'running') return;
      jobStatus = 'error';
      jobMessage = UPDATE_FAILED_MESSAGE;
    });
    child.on('close', (code) => {
      runReserved = false; // état terminal atteint : la garde repasse entièrement sur jobStatus.
      if (jobStatus !== 'running') return; // spawn impossible : l'erreur nommée est déjà posée.
      if (code === 0) {
        jobStatus = 'done';
        jobMessage = updateInstalledMessage(targetTag ?? '');
      } else {
        jobStatus = 'error';
        jobMessage = UPDATE_FAILED_MESSAGE;
      }
    });

    res.status(202).json({ job: jobDto() }); // déjà « running » — la progression suit par poll de /state.
  });
}