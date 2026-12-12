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
  // Pseudo COURT volontaire : avec un texte long, l'item flex se rétrécit et remplit la colonne
  // même avec le wrapper fautif (space-between à enfant unique) — le centrage cassé resterait masqué.
  const pseudo = `eh${Date.now() % 1e8}`;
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

  // La salutation occupe TOUTE la largeur utile de .home-main (enfant direct, étiré par la
  // colonne flex) — condition sine qua non de son text-align:center. Un wrapper flex à enfant
  // unique (space-between) la ramenait à sa largeur de contenu collée à gauche : régression
  // « centrage sauté », 2ᵉ passe du même symptôme constaté le 2026-12-12.
  const greetingBox = (await page.locator('.home-greeting').boundingBox())!;
  const gutterPadding = await page
    .locator('.home-main')
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft));
  expect(Math.abs(greetingBox.x - (mainBox.x + gutterPadding))).toBeLessThanOrEqual(2);
  expect(
    Math.abs(mainBox.width - 2 * gutterPadding - greetingBox.width),
  ).toBeLessThanOrEqual(2);

  // La recherche — élément signature de la colonne — n'est jamais sous le volet.
  if (searchBox) expect(searchBox.x).toBeGreaterThanOrEqual(drawerBox.x + drawerBox.width - 1);
});