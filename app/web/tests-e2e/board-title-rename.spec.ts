/**
 * E2E headless — renommage au clic direct sur le nom (demande demandeur 2026-12-12) :
 *  - ENTRÉE valide + CLIC-HORS → le PATCH part immédiatement à la désolidarisation de l'input
 *    (parité Miro « un clic ailleurs valide »), nom persisté côté API ;
 *  - Échap pendant l'édition → annulation SANS appel serveur, même si l'input se déssaisit
 *    (drapeau titleCancelingRef — le blur de fermeture ne commite jamais une édition annulée).
 */
import { test, expect, type APIRequestContext } from '@playwright/test';

/** Utilisateur éphémère + board via l'API réelle ; pseudo unique par run. */
async function seedBoard(api: APIRequestContext): Promise<{ boardId: string; name: string }> {
  const pseudo = `e2e-title-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  const name = `Titre ${pseudo}`;
  const created = await api.post('/api/boards', { data: { name } });
  expect(created.ok()).toBeTruthy();
  return { boardId: (await created.json()).board.id, name };
}

async function serverName(api: APIRequestContext, boardId: string): Promise<string> {
  const res = await api.get(`/api/boards/${boardId}`);
  expect(res.ok()).toBeTruthy();
  return ((await res.json()) as { board: { name: string } }).board.name;
}

test.describe('Renommage du titre — validation au clic-hors (2026-12-12)', () => {
  test('un clic sur le canvas valide le renommage : nom persisté sans appuyer sur Entrée', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await context.newPage();
    await page.goto(`/#/board/${seeded.boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 10_000 });

    // Clic direct sur le nom → input prérempli (le bouton titre porte seul ce geste depuis le retrait du menu ⋮).
    const titleButton = page.locator('[data-board-pill][title="Renommer le board"]');
    await expect(titleButton).toContainText(seeded.name);
    await titleButton.click();
    const input = page.getByLabel('Nom du board');
    await expect(input).toBeVisible();

    // VRAIE frappe clavier (jamais fill()) : la première lettre remplace la sélection d'ouverture,
    // les suivantes S'AJOUTENT — régression « un seul digit s'affiche » = re-sélection à chaque
    // rendu du ref inline select() (constat demandeur 2026-12-12).
    const target = `Renommé au clic-hors ${seeded.boardId}`;
    await page.keyboard.type(target, { delay: 5 });
    expect(await input.inputValue()).toBe(target); // chaque frappe s'accumule dans l'input
    await page.locator('.canvas-container').click({ position: { x: 700, y: 500 } });

    // Le blur a validé : l'input se referme et le SERVEUR porte le nouveau nom.
    await expect(input).toHaveCount(0);
    await expect.poll(() => serverName(context.request, seeded.boardId)).toBe(target);
  });

  test('Échap annule sans appel serveur — même quand l\'input se déssaisit (le blur ne commite pas)', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await context.newPage();
    await page.goto(`/#/board/${seeded.boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 10_000 });

    await page.locator('[data-board-pill][title="Renommer le board"]').click();
    const input = page.getByLabel('Nom du board');
    await expect(input).toBeVisible();
    await page.keyboard.type('Ceci ne doit jamais être persisté', { delay: 5 });
    await page.keyboard.press('Escape');

    // L'édition se ferme sans sauvegarde : UI ET API conservent l'ancien nom.
    await expect(input).toHaveCount(0);
    await expect(page.locator('[data-board-pill][title="Renommer le board"]')).toContainText(seeded.name);
    expect(await serverName(context.request, seeded.boardId)).toBe(seeded.name);

    // Reprise immédiate : un nouveau clic relance l'édition avec le DRAFT réinitialisé (pas de résidu).
    await page.locator('[data-board-pill][title="Renommer le board"]').click();
    await expect(page.getByLabel('Nom du board')).toHaveValue(seeded.name);
  });
});