import { defineConfig, devices } from '@playwright/test';

/**
 * E2E headless — epic-historique-restaurable story 1 (décision demandeur 2026-12-12 option B) :
 * UN SEUL projet chromium headless qui démarre le VRAI serveur via la seam existante — build du web
 * (`scripts/build-web.mjs`) puis `tsx server/index.ts` sur un port dédié, base SQLite éphémère sous
 * data/ (gitignorée). Aucune simulation : l'app réelle, l'API réelle et la room WS réelles servent
 * les specs de `web/tests-e2e`. Prérequis navigateur : `npx playwright install chromium`.
 */

const E2E_PORT = 4183;
const BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

export default defineConfig({
  testDir: 'web/tests-e2e',
  testMatch: '*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // Un seul SQLite + des rooms WS : sériation déterministe (pas de parallélisme entre specs).
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'off',
  },
  projects: [
    // Projet unique : chromium headless (décision option B de la story).
    { name: 'chromium-headless', use: { ...devices['Desktop Chrome'], headless: true } },
  ],
  webServer: {
    // Build du bundle puis serveur réel sur le port dédié — base dédiée aux e2e, jamais data/app.db.
    command: `mkdir -p data && node scripts/build-web.mjs && PORT=${E2E_PORT} DB_PATH=data/e2e-undo-redo.db npx tsx server/index.ts`,
    url: BASE_URL,
    // TOUJOURS un serveur neuf (rebuild + base e2e) : réutiliser un résiduel sur le port servirait
    // du code/base périmés et fausserait les specs.
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});