/**
 * E2E headless — mise en page de l'accueil : le panneau latéral FIXE occupe sa colonne in-flow et
 * le contenu s'installe À CÔTÉ, jamais dessous (directive 2026-12-10, régression « centrage sauté »
 * constatée puis corrigée le 2026-12-12). Le piège gardé : `.nav-drawer-panel { position: fixed }`
 * et `.nav-drawer--fixed { position: sticky }` ont la MÊME spécificité — l'ordre source tranche ;
 * un déplacement de bloc dans styles.css fait silencieusement retomber le contenu recentré pleine
 * largeur SOUS le volet flottant. Ces assertions lisent la géométrie réellement rendue.
 */
import { test, expect } from '@playwright/test';

test("l'accueil place le contenu à côté du panneau fixe, centré dans l'espace restant", async ({ context }) => {
  const pseudo = `e2e-homelay-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await context.request.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });

  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.home-greeting')).toBeVisible({ timeout: 10_000 });

  // Le panneau fixe est in-flow (sticky) — s'il redevient fixed, le reste tombe en cascade.
  const position = await page.locator('.nav-drawer--fixed').evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe('sticky');

  const drawerBox = (await page.locator('.nav-drawer-panel').boundingBox())!;
  const mainBox = (await page.locator('.home-main').boundingBox())!;
  const searchBox = (await page.getByPlaceholder(/recherch/i).first().boundingBox()) ?? null;

  // Contenu À CÔTÉ du panneau : son bord gauche commence après le bord droit du volet.
  expect(mainBox.x).toBeGreaterThanOrEqual(drawerBox.x + drawerBox.width - 1);

  // Et centré dans l'espace restant (pas plaqué à droite ni recentré pleine page) : marges équilibrées.
  const freeLeft = mainBox.x - (drawerBox.x + drawerBox.width);
  const freeRight = (await page.viewportSize())!.width - (mainBox.x + mainBox.width);
  expect(Math.abs(freeLeft - freeRight)).toBeLessThanOrEqual(2);

  // La recherche — élément signature de la colonne — n'est jamais sous le volet.
  if (searchBox) expect(searchBox.x).toBeGreaterThanOrEqual(drawerBox.x + drawerBox.width - 1);
});