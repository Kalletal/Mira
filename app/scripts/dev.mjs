/**
 * Mode développement Mira — un seul commande pour travailler dans le navigateur :
 *   npm run dev
 * Lance EN PARALLÈLE :
 *  - esbuild en watch (bundle web recompilé à chaque sauvegarde de app/web/src/**),
 *  - tsx --watch sur server/index.ts (le serveur redémarre si son propre code change).
 * Le serveur sert dist/web avec Cache-Control: no-cache + ETag (app.ts) — un simple F5
 * suffit donc après une sauvegarde, pas besoin de Ctrl+Maj+R ni de rebuild manuel.
 * La production reste `npm run build && npm start` (bundle minifié, comme livré).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { context as esbuildContext } from 'esbuild';

const root = process.cwd();

// ---------- Serveur (tsx --watch) : redémarre si le code serveur change ----------

const server = spawn(path.join(root, 'node_modules', '.bin', 'tsx'), ['--watch', 'server/index.ts'], {
  cwd: root,
  stdio: ['inherit', 'pipe', 'pipe'],
});
// Préfixe lisible quand les deux flux s'entremêlent dans le même terminal.
const pump = (chunk) => process.stdout.write(`\x1b[36m[serve]\x1b[0m ${chunk}`);
server.stdout.on('data', pump);
server.stderr.on('data', pump);

// ---------- Bundle web (esbuild watch) : recompilé à chaque sauvegarde ----------

async function copyShell() {
  fs.mkdirSync(path.join(root, 'dist/web'), { recursive: true });
  await fs.promises.copyFile(path.join(root, 'web/index.html'), path.join(root, 'dist/web/index.html'));
}

const watcher = await esbuildContext({
  entryPoints: [path.join(root, 'web/src/main.tsx')],
  bundle: true,
  minify: false, // dev : lisible au débuggage — la prod minifie via build-web.mjs.
  sourcemap: true, // breakpoints réels dans web/src/** en dev.
  format: 'esm',
  target: ['es2022'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
  outfile: path.join(root, 'dist/web/app.js'),
  logLevel: 'info',
  // index.html recopié APRÈS chaque build (y compris quand l'édition porte sur lui-même).
  plugins: [{ name: 'copy-shell', setup(build) { build.onEnd(async () => { await copyShell(); }); } }],
});

await watcher.watch(); // démarre la surveillance ; le premier build remplit dist/web.

console.log('Mira dev : serveur + bundle en watch — http://localhost:3000 (F5 après sauvegarde).');

// ---------- Arrêt propre : Ctrl+C tue les deux enfants et libère le port ----------

async function shutdown(code = 0) {
  await watcher.dispose().catch(() => {});
  server.kill('SIGTERM');
  process.exit(code);
}
process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));
// Toute erreur de démarrage du bundle ne doit pas laisser le serveur enfant orphelin.
process.on('unhandledRejection', (err) => { console.error(err); void shutdown(1); });
server.on('exit', (c) => { if (c !== null && c !== 0) void shutdown(c ?? 1); });