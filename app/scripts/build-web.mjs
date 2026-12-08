import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

await build({
  entryPoints: [path.join(root, 'web/src/main.tsx')],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  target: ['es2022'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: path.join(root, 'dist/web/app.js'),
  logLevel: 'info',
});

fs.mkdirSync(path.join(root, 'dist/web'), { recursive: true });
fs.copyFileSync(path.join(root, 'web/index.html'), path.join(root, 'dist/web/index.html'));
console.log('Build web : dist/web prêt.');