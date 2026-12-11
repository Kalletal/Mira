import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 3000);

const app = createApp({
  dbPath: process.env.DB_PATH ?? path.join(root, 'data', 'app.db'),
  staticDir: path.join(root, 'dist', 'web'),
});

// E03/S1 (AD-1) : le WebSocket s'attache au MÊME http.Server que l'app — un seul port HTTP.
const server = http.createServer(app);
app.realtime.attach(server);

server.listen(PORT, () => {
  console.log(`Mira démarré sur http://localhost:${PORT}`);
  console.log('Dev avec recompilation auto : npm run dev — production : npm run build && npm start.');
});