import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 3000);

const app = createApp({
  dbPath: process.env.DB_PATH ?? path.join(root, 'data', 'app.db'),
  staticDir: path.join(root, 'dist', 'web'),
});

app.listen(PORT, () => {
  console.log(`Whiteboard planning démarré sur http://localhost:${PORT}`);
  console.log('Construire la SPA au préalable : npm run build');
});