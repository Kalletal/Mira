/**
 * E2E headless — entrée « Paramètres » dans le panneau latéral (décision demandeur 2026-12-12) :
 * sortie de l'en-tête d'accueil pour une entrée native du drawer ENTRE « Accueil » et
 * « Mes tableaux », visible SI administrateur uniquement. Clic → FENÊTRE POPUP (décision demandeur
 * 2026-12-12 : « pas dans une pleine page ») — plus de route #/settings ; l'URL reste celle de la
 * surface hôte et Échap referme la fenêtre sans quitter le board. Le fixture admin est posé
 * directement dans le SQLite e2e (installation éphémère dédiée — jamais data/app.db) : l'e2e ne peut
 * pas créer un second admin via l'UI sans déjà en connaître un.
 */
import { test, expect, type APIRequestContext } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

const E2E_DB = new URL('../../data/e2e-undo-redo.db', import.meta.url).pathname;

/** Promotion directe du pseudo fraîchement inscrit — le fixture admin de cette spec. */
function promoteInDb(pseudo: string): void {
  const db = new DatabaseSync(E2E_DB);
  try {
    const res = db.prepare('UPDATE users SET is_admin = 1 WHERE pseudo = ?').run(pseudo);
    if (res.changes !== 1) throw new Error(`pseudo introuvable pour promotion : ${pseudo}`);
  } finally {
    db.close();
  }
}

async function register(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-navregl-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

test.describe('Entrée « Paramètres » du panneau latéral (admin-seul)', () => {
  test("l'administrateur la voit entre Accueil et Mes tableaux ; le clic ouvre une fenêtre POPUP, Échap referme", async ({ context }) => {
    const pseudo = await register(context.request);
    promoteInDb(pseudo);

    // NOUVEAU contexte : la session portée par les cookies du jar vient de l'inscription + promotion.
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });

    // Ordre exact du bloc de navigation principal — l'entrée vit ENTRE les deux premières.
    const labels = await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item').allInnerTexts();
    expect(labels.map((t) => t.trim())).toEqual(['Accueil', 'Paramètres', 'Mes tableaux', 'Rechercher']);

    // L'ancienne entrée d'en-tête a disparu de l'accueil.
    await expect(page.locator('.settings-entry')).toHaveCount(0);

    // Clic → FENÊTRE POPUP centrée : l'URL ne change PAS (plus de route #/settings), la surface
    // hôte reste montée derrière le scrim.
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();
    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(page).not.toHaveURL(/#\/settings/);
    await expect(page.getByLabel('Rechercher un compte par pseudo')).toBeVisible();

    // Échap ferme la fenêtre — retour sur l'accueil, sans navigation ni démontage parasite.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.home-main')).toBeVisible();

    // Et l'entrée vit aussi dans le drawer du BOARD pour un admin.
    const created = await context.request.post('/api/boards', { data: { name: `Nav ${pseudo}` } });
    expect(created.ok()).toBeTruthy();
    const boardId = (await created.json()).board.id as string;
    await page.goto(`/#/board/${boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click();
    // L'animation de pliage (180 ms) monte le panneau — attendre son contenu avant de lire.
    const boardNavItems = page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item');
    await expect(boardNavItems.first()).toBeVisible({ timeout: 5_000 });
    const boardNav = await boardNavItems.allInnerTexts();
    expect(boardNav.map((t) => t.trim())).toContain('Paramètres');

    // Depuis le BOARD aussi, l'entrée ouvre la MÊME fenêtre POPUP — et le canvas reste monté derrière.
    await boardNavItems.filter({ hasText: 'Paramètres' }).click();
    const boardDialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(boardDialog).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('.canvas-container')).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(boardDialog).toHaveCount(0);
    await expect(page.locator('.canvas-container')).toBeVisible();
  });

  test("un compte NON administrateur ne voit aucune entrée « Paramètres » (accueil ni board)", async ({ context }) => {
    const pseudo = await register(context.request); // pas promouvé → non-admin.

    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' })).toHaveCount(0);

    const created = await context.request.post('/api/boards', { data: { name: `Nav ${pseudo}` } });
    expect(created.ok()).toBeTruthy();
    const boardId = (await created.json()).board.id as string;
    await page.goto(`/#/board/${boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click();
    // Le drawer s'ouvre pour ce compte (le panneau vit) — l'absence de Paramètres n'est alors pas un vide prématuré.
    await expect(page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' })).toHaveCount(0);

    // Garde DURE inchangée côté serveur : l'API gouvernance refuse nommé (INV-1) — la route hash
    // directe reste protégée par le roleGate, pas par ce masquage décoratif.
    const refused = await context.request.get('/api/admin/users');
    expect(refused.status()).toBe(403);
  });
});