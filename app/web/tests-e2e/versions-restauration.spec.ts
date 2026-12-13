/**
 * E2E headless du filet de sécurité (epic-historique-restaurable story 2 — UJ-C) : l'utilisateur pose
 * des éléments, une fermeture de page déclenche la capture « session-end » côté serveur (hook realtime
 * existant), une suppression maladroite vide le board ; l'Historique du PROPRIÉTAIRE liste la version
 * datée et la restauration crée un NOUVEAU board daté reprenant l'état d'avant — original inchangé.
 * Second cas : l'entrée Historique est OMISE pour un membre ≠ propriétaire (matrice ACCESS_REFUSED).
 *
 * Gestes reproduits comme un utilisateur réel (« R » arme le rectangle, clic fond = posage ; sélection +
 * Suppr = suppression maladroite) — mêmes helpers que undo-redo.spec.ts.
 */
import { test, expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

interface SeededBoard {
  boardId: string;
  name: string;
}

/** User éphémère + board via l'API réelle ; pseudo unique par run (base e2e conservée entre lancements). */
async function registerUser(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-vers-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

async function seedBoard(api: APIRequestContext): Promise<SeededBoard> {
  const registered = await registerUser(api);
  const name = `UJ-C filet ${registered}`;
  const created = await api.post('/api/boards', { data: { name } });
  expect(created.ok()).toBeTruthy();
  return { boardId: (await created.json()).board.id, name };
}

/** Pose un rectangle via raccourci R + clic au fond ; ferme l'édition automatique par Échap (blur). */
async function armAndPlaceRectangle(page: Page, x: number, y: number): Promise<void> {
  await page.keyboard.press('r');
  await page.locator('.canvas-container').click({ position: { x, y } });
  const editor = page.locator('.shape-content-input');
  await expect(editor).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0, { timeout: 5_000 });
}

/** Ouvre le menu ⋮ du chrome du board. */
async function openBoardMenu(page: Page): Promise<void> {
  await page.locator('[aria-label="Options du tableau"]').click();
}

test.describe('Versions façon Miro restaurables (UJ-C)', () => {
  test('suppression maladroite rattrapée : restauration dans un nouveau board daté, original intact', async ({ context }) => {
    const seeded = await seedBoard(context.request);

    // 1. Poser des éléments sur le board ouvert — la page monte sa room WS (session-end possible).
    let page = await context.newPage();
    await page.goto(`/#/board/${seeded.boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible();
    await armAndPlaceRectangle(page, 520, 360);
    let element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);

    // 2. Fermer la page = déconnexion du DERNIER membre → capture « session-end » côté serveur.
    await page.close();
    let versions: Array<{ id: string }> = [];
    await expect
      .poll(async () => {
        const res = await context.request.get(`/api/boards/${seeded.boardId}/versions`);
        expect(res.ok()).toBeTruthy();
        versions = (await res.json()).versions;
        return versions.length;
      }, { timeout: 5_000 })
      .toBe(1); // exactement une version datée couvre l'état posé.

    // 3. Manipulation maladroite : rouvrir le board, sélectionner le rectangle, Suppr.
    page = await context.newPage();
    await page.goto(`/#/board/${seeded.boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible();
    // Le locator vit sur sa PAGE : requisé sur la page rouverte (l'ancienne est fermée).
    element = page.locator('.element-shape-rectangle');
    await element.click(); // sélection simple → pilule mono monte.
    // Retouche demandeur 2026-12-13 : la pilule mono d'une forme ne porte plus « Supprimer » —
    // l'action vit dans le menu ⋮ (même surface que la suppression maladroite).
    await page.getByRole('button', { name: 'Plus d’actions sur la sélection' }).click();
    const supprButton = page.getByRole('group', { name: 'Plus d’actions sur la sélection' })
      .getByRole('button', { name: 'Supprimer' });
    await expect(supprButton).toBeVisible({ timeout: 5_000 });
    await supprButton.click(); // suppression maladroite par le menu contextuel de la pilule.
    await expect(element).toHaveCount(0, { timeout: 5_000 });
    const emptied = (await (await context.request.get(`/api/boards/${seeded.boardId}/elements`)).json()).elements;
    expect(emptied.length).toBe(0); // le board live est vide — plus rien à rattraper côté UI.

    // 4. Historique du PROPRIÉTAIRE : la version datée est listée (date ET heure) avec son action.
    await page.reload();
    await expect(page.locator('.canvas-container')).toBeVisible();
    await openBoardMenu(page);
    const historyButton = page.getByRole('group', { name: 'Options du tableau' }).getByRole('button', { name: 'Historique' });
    await expect(historyButton).toBeVisible();
    await historyButton.click();

    // La version CIBLE est toujours la PLUS ANCIENNE de ce test (état posé) : tri décroissant serveur,
    // donc la DERNIÈRE ligne — robuste qu'un reload ait déjà capturé ou non l'état vidé entre-temps.
    const row = page.locator('[data-versions-modal] .versions-list li').last();
    await expect(page.locator('[data-versions-modal]')).toBeVisible();
    // « <date> à <heure> » — jj/mm/aaaa ET hh:mm visibles dans la ligne.
    await expect(row.locator('.versions-row-text')).toContainText(/\d{2}\/\d{2}\/\d{4}/);
    await expect(row.locator('.versions-row-text')).toContainText(/\d{2}:\d{2}/);

    // 5. Restaurer — confirmation AVANT création, puis navigation vers le NOUVEAU board daté.
    await row.getByRole('button', { name: 'Restaurer' }).click();
    const confirmBar = page.locator('[data-versions-confirm-bar]');
    await expect(confirmBar).toBeVisible(); // aucune création sans ce second clic explicite.
    await page.locator('[data-versions-confirm]').click();

    // Retour navigable : on atterrit sur le board restauré, qui reprend l'état d'avant (UJ-C / OKR-1).
    await expect(page).toHaveURL(new RegExp(`/board/(?!${seeded.boardId})`), { timeout: 10_000 });
    await expect(page.locator('.element-shape-rectangle')).toHaveCount(1); // l'élément d'avant est là.
    await expect(page.locator('[data-board-pill][title="Renommer le board"]')).toContainText(/version restaurée du \d{2}\/\d{2}\/\d{4}/);

    // 6. L'original reste EXACTEMENT tel que laissé par la manipulation : toujours vide, jamais touché.
    const originalElements = (await (await context.request.get(`/api/boards/${seeded.boardId}/elements`)).json()).elements;
    expect(originalElements.length).toBe(0);

    // Le board daté figure dans les récents du propriétaire (Miro : « nouveau board dans les récents »).
    const recentBoards = ((await (await context.request.get('/api/boards')).json())).boards as Array<{ id: string; name: string }>;
    const restored = recentBoards.find((board) => /version restaurée du \d{2}\/\d{2}\/\d{4}/.test(board.name));
    expect(restored).toBeDefined();
    expect(restored!.id).not.toBe(seeded.boardId); // jamais l'original — un NOUVEAU board.
  });

  test('ACCESS_REFUSED (UI) : l\u2019entrée Historique est omise pour un membre ≠ propriétaire', async ({ context, browser }) => {
    const seeded = await seedBoard(context.request);

    // Le PROPRIÉTAIRE voit bien l'entrée (préambule du cas refus).
    let page = await context.newPage();
    await page.goto(`/#/board/${seeded.boardId}`);
    await expect(page.locator('.canvas-container')).toBeVisible();
    await openBoardMenu(page);
    await expect(
      page.getByRole('group', { name: 'Options du tableau' }).getByRole('button', { name: 'Historique' }),
    ).toBeVisible();
    await page.close();

    // AUTRE membre (contexte navigateur séparé = autre jar de cookies) : la ligne Historique s'omet,
    // le reste du menu ⋮ vit toujours. Garde dure côté serveur (403 nommé) couverte par versions.test.ts.
    const strangerContext: BrowserContext = await browser.newContext();
    try {
      await registerUser(strangerContext.request);
      const strangerPage = await strangerContext.newPage();
      await strangerPage.goto(`/#/board/${seeded.boardId}`);
      await expect(strangerPage.locator('.canvas-container')).toBeVisible();
      await openBoardMenu(strangerPage);
      const menu = strangerPage.getByRole('group', { name: 'Options du tableau' });
      // « Renommer » a quitté le menu (renommage au clic direct sur le nom, créateur-seul) : Préférences
      // sert d'ancre du menu intact.
      await expect(menu.getByRole('button', { name: 'Préférences' })).toBeVisible(); // menu intact…
      await expect(menu.getByRole('button', { name: 'Historique' })).toHaveCount(0); // …entrée Historique omise.

      // Le GET versions du membre refusé répond 403 nommé — aucune donnée d'historique divulguée.
      const refused = await strangerContext.request.get(`/api/boards/${seeded.boardId}/versions`);
      expect(refused.status()).toBe(403);
    } finally {
      await strangerContext.close();
    }
  });
});