/**
 * E2E headless Undo/Redo (epic-historique-restaurable, story 1 — REQ-06..REQ-10) : couvre la matrice
 * I/Oobservable du plan sur l'app RÉELLE (build + `tsx server/index.ts`, port dédié via
 * playwright.config.ts). Assertions DOM partout sur l'état des DEUX boutons ([data-history-button]),
 * comme exigé par REQ-10 ; le DELETE émis est capturé au réseau pour REQ-06.
 *
 * Gestes reproduits exactement comme un utilisateur : « R » arme le rectangle, clic fond = posage ;
 * drag souris = déplacement groupé ; poignée .resize-se = redimensionnement ; double-clic + frappe +
 * Échap (blur) = édition du contenu interne.
 */
import { test, expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';

const UNDO_BTN = '[data-history-button="undo"]';
const REDO_BTN = '[data-history-button="redo"]';

interface SeededBoard {
  boardId: string;
}

/** User éphémère + board vierge via l'API réelle ; la session (cookie sid) vit dans le contexte du
 *  navigateur — les pages ouvertes y arrivent déjà connectées. Pseudo unique par test : aucune
 *  collision avec un run précédent de la base e2e conservée entre deux lancements. */
async function seedBoard(api: APIRequestContext): Promise<SeededBoard> {
  const registered = await registerUser(api);
  const created = await api.post('/api/boards', { data: { name: `Board undo ${registered}` } });
  expect(created.ok()).toBeTruthy();
  return { boardId: (await created.json()).board.id };
}

/** Enregistre un user éphémère dans le jar de cookies du contexte appelant — pseudo unique. */
async function registerUser(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

async function openBoard(context: BrowserContext, seeded: SeededBoard): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`/#/board/${seeded.boardId}`);
  // Chrome prêt : conteneur canvas monté + rail undo/redo rendue.
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator(UNDO_BTN)).toBeAttached();
  return page;
}

/** Pose un rectangle via raccourci R + clic au fond ; ferme l'édition automatique (Échap = blur, le
 *  contenu vide n'écrit rien côté serveur). L'élément posé reste sélectionné et le focus clavier
 *  revient au board — indispensable pour que Ctrl+Z atteigne la mappe pure hors champ éditable. */
async function armAndPlaceRectangle(page: Page, x: number, y: number): Promise<void> {
  await page.keyboard.press('r');
  await page.locator('.canvas-container').click({ position: { x, y } });
  // L'auto-édition est OUVRE par le posage : on l'attend montée (race React évitée), puis Échap valide
  // son blur — la textarea démontée rend le focus au board.
  const editor = page.locator('.shape-content-input');
  await expect(editor).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0, { timeout: 5_000 });
}

/** Drag souris du point A au point B par paliers — même événementiel qu'un geste utilisateur réel. */
async function dragMouse(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6);
  }
  await page.mouse.up();
}

test.describe('Undo/Redo personnels (REQ-06..REQ-10)', () => {
  test.beforeEach(() => {
    // Chaque test repart d'un board vierge — la pile est personnelle et en mémoire, jamais partagée.
  });

  test('REQ-06 : poser puis Ctrl+Z émet le DELETE et retire l\'élément ; boutons fidèles à chaque étape', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    // REQ-10 état initial : RIEN à annuler ni rétablir dans la session courante.
    await expect(page.locator(UNDO_BTN)).toBeDisabled();
    await expect(page.locator(REDO_BTN)).toBeDisabled();

    const deletes: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE' && /\/api\/elements\//.test(request.url())) deletes.push(request.url());
    });

    await armAndPlaceRectangle(page, 520, 360);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);
    const placedId = await element.getAttribute('data-element-id');
    // Geste abouti → Annuler actif, Rétablir toujours grisée.
    await expect(page.locator(UNDO_BTN)).toBeEnabled();
    await expect(page.locator(REDO_BTN)).toBeDisabled();

    await page.keyboard.press('Control+z');
    await expect(element).toHaveCount(0); // l'élément disparaît du board affiché.
    expect(deletes.some((url) => url.includes(`/api/elements/${placedId}`))).toBeTruthy(); // DELETE émis contre l'élément posé.

    // La pile pointe sur l'entrée annulée : Redo disponible, Annuler retombée à gris (matrice REQ-06).
    await expect(page.locator(UNDO_BTN)).toBeDisabled();
    await expect(page.locator(REDO_BTN)).toBeEnabled();
  });

  test('REQ-07 : Ctrl+Y puis Ctrl+Maj+Z réappliquent exactement — à la même position, ids neufs remappés', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    await armAndPlaceRectangle(page, 480, 320);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);
    const originalId = await element.getAttribute('data-element-id');
    const originalBox = (await element.boundingBox())!;

    // Annulation puis rétablissement au clavier : Ctrl+Y.
    await page.keyboard.press('Control+z');
    await expect(element).toHaveCount(0);
    await page.keyboard.press('Control+y');
    await expect(element).toHaveCount(1); // réappliqué exactement, Undo redevient actif (REQ-07).
    const afterY = (await element.boundingBox())!;
    expect(Math.abs(afterY.x - originalBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterY.y - originalBox.y)).toBeLessThanOrEqual(2);
    await expect(page.locator(UNDO_BTN)).toBeEnabled();
    await expect(page.locator(REDO_BTN)).toBeDisabled();

    // Variante Miro : Ctrl+Maj+Z refait le même cycle d'annulation/rétablissement.
    await page.keyboard.press('Control+z');
    await expect(element).toHaveCount(0);
    await page.keyboard.press('Control+Shift+z');
    await expect(element).toHaveCount(1);
    const afterShift = (await element.boundingBox())!;
    expect(Math.abs(afterShift.x - originalBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(afterShift.y - originalBox.y)).toBeLessThanOrEqual(2);

    // Remapping d'id en action : la recréation porte un NOUVEL id serveur (jamais l'ancien).
    const remappedId = await element.getAttribute('data-element-id');
    expect(remappedId).not.toBeNull();
    if (originalId !== null) expect(remappedId).not.toBe(originalId);

    // Le re-suppression cible le bon id : sélectionner (pause — la réservation du clic doit s'être
    // terminée) puis Suppr retire l'élément recréé… et son undo le ramène.
    await element.click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Delete');
    await expect(element).toHaveCount(0);
    await page.keyboard.press('Control+z'); // undo de la suppression → recréation (id neuf).
    await expect(element).toHaveCount(1);
    const recreatedId = await element.getAttribute('data-element-id');
    expect(recreatedId).not.toEqual(originalId);
  });

  test('REQ-06/REQ-10 : déplacer s\'annule et se rétablit (boutons + pile)', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    await armAndPlaceRectangle(page, 520, 340);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);
    const startBox = (await element.boundingBox())!;

    // Drag groupé de +160/+110 écran → PATCH de position au relâcher. Le PATCH attendu est capturé
    // AVANT le relâcher : l'entrée de pile du drag n'existe qu'une fois ce commit terminé côté serveur.
    const dragPatch = page.waitForResponse((res) => res.request().method() === 'PATCH' && /\/api\/elements\//.test(res.url()));
    await dragMouse(page, { x: startBox.x + 40, y: startBox.y + 30 }, { x: startBox.x + 200, y: startBox.y + 140 });
    await expect
      .poll(async () => (await element.boundingBox())!.x - startBox.x, { timeout: 5_000 })
      .toBeGreaterThan(80); // réellement déplacé.
    await dragPatch;
    await page.waitForTimeout(300); // l'entrée est empilée pile après la réponse — marge déterministe avant Ctrl+Z.

    // Ctrl+Z rejoue la position de départ ; la pile pointe sur l'entrée annulée (REQ-06/REQ-10).
    // Annuler ENCORE reste possible : le geste de POSE précède sous le drag dans la pile.
    await page.keyboard.press('Control+z');
    await expect
      .poll(async () => Math.abs((await element.boundingBox())!.x - startBox.x), { timeout: 5_000 })
      .toBeLessThanOrEqual(2);
    await expect(page.locator(UNDO_BTN)).toBeEnabled(); // la pose reste annulable.
    await expect(page.locator(REDO_BTN)).toBeEnabled(); // le drag est rétabliable.

    // Le redo (bouton rail cette fois) re-déplace — état des deux boutons fidèle.
    await page.locator(REDO_BTN).click();
    await expect
      .poll(async () => (await element.boundingBox())!.x - startBox.x, { timeout: 5_000 })
      .toBeGreaterThan(80);
    await expect(page.locator(UNDO_BTN)).toBeEnabled(); // geste annulable à nouveau.
    await expect(page.locator(REDO_BTN)).toBeDisabled();
  });

  test('REQ-06/REQ-10 : redimensionner s\'annule et se rétablit', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    await armAndPlaceRectangle(page, 520, 340);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);
    const startBox = (await element.boundingBox())!;

    // Sélection simple (pause ensuite — le clic de sélection émet sa propre réservation WS, qui doit
    // être terminée avant la poignée) puis poignée SE : agrandissement de ~90×70 écran.
    await element.click();
    await page.waitForTimeout(300);
    const handle = page.locator('.resize-handle.resize-se');
    await expect(handle).toBeAttached();
    const handleBox = (await handle.boundingBox())!;
    // Même discipline que le drag : le PATCH du resize est capturé AVANT, l'entrée de pile n'existe
    // qu'une fois ce commit terminé côté serveur.
    const resizePatch = page.waitForResponse((res) => res.request().method() === 'PATCH' && /\/api\/elements\//.test(res.url()));
    await dragMouse(page, { x: handleBox.x + 4, y: handleBox.y + 4 }, { x: handleBox.x + 94, y: handleBox.y + 74 });
    await expect
      .poll(async () => (await element.boundingBox())!.width - startBox.width, { timeout: 5_000 })
      .toBeGreaterThan(30); // agrandi.
    await resizePatch;
    await page.waitForTimeout(300);

    // Annulation : géométrie d'origine rejouée ; Rétablir via bouton rail puis re-vérification.
    await page.keyboard.press('Control+z');
    await expect
      .poll(async () => Math.abs((await element.boundingBox())!.width - startBox.width), { timeout: 5_000 })
      .toBeLessThanOrEqual(2);
    await expect(page.locator(REDO_BTN)).toBeEnabled();
    await page.locator(REDO_BTN).click();
    await expect
      .poll(async () => (await element.boundingBox())!.width - startBox.width, { timeout: 5_000 })
      .toBeGreaterThan(30); // rétabli exactement via le BOUTON (REQ-10 fidèle des deux côtés).
  });

  test('REQ-06 : éditer le texte interne d\'une forme s\'annule et se rétablit', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    await armAndPlaceRectangle(page, 520, 340);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);

    // Pause puis double-clic avec `delay` : deux réservations WS dans la même milliseconde se
    // heurtent au garde client « une réservation à la fois » (comportement EXISTANT du board —
    // hors périmètre de cette story) ; on écarte les clics comme le ferait un utilisateur.
    await page.waitForTimeout(300);
    // Édition ; frappe ; Échap valide via blur (commit du contenu).
    await element.dblclick({ delay: 150 });
    const editor = page.locator('.shape-content-input');
    await expect(editor).toBeVisible();
    await editor.pressSequentially('Bonjour Mira');
    await page.keyboard.press('Escape');
    // Le PATCH de contenu est capturé pour ne pas presser Ctrl+Z avant son empilement.
    await expect(element.locator('.shape-content')).toHaveText('Bonjour Mira');

    // Annulation : le contenu d'avant (vide) est rejoué ; rétablissement au clavier ensuite.
    await page.keyboard.press('Control+z');
    await expect(element.locator('.shape-content')).toHaveText('', { timeout: 5_000 });
    await page.keyboard.press('Control+y');
    await expect(element.locator('.shape-content')).toHaveText('Bonjour Mira', { timeout: 5_000 });

    // REQ-10 : après le rétablissement, plus rien à rétablir dans ce cycle.
    await expect(page.locator(REDO_BTN)).toBeDisabled();
    await expect(page.locator(UNDO_BTN)).toBeEnabled();
  });

  test('REQ-06 autrui / onglets : le geste posé depuis A survit au Ctrl+Z déclenché dans B', async ({ browser }) => {
    // DEUX membres réels (deux contextes = deux sessions) : les broadcasts serveur excluent l'émetteur
    // par userId — c'est bien l'« autre membre » de la matrice qui reçoit la vérité. A crée le board ;
    // B s'ouvre le MÊME board (« pas de restriction d'accès par board », contrat existant).
    const contextA = await browser.newContext();
    const seeded = await seedBoard(contextA.request);
    const pageA = await openBoard(contextA, seeded);
    const contextB = await browser.newContext();
    await registerUser(contextB.request);
    const pageB = await openBoard(contextB, seeded);

    // A pose — B voit l'élément arriver par la vérité serveur (broadcast resource.changed).
    await armAndPlaceRectangle(pageA, 560, 380);
    const elementInB = pageB.locator('.element-shape-rectangle');
    await expect(elementInB).toHaveCount(1);

    // B n'a RIEN fait dans sa propre session : ses boutons restent grisés et son Ctrl+Z est un no-op —
    // le geste de A n'est jamais annulable depuis B (pile strictement personnelle, en mémoire).
    await expect(pageB.locator(UNDO_BTN)).toBeDisabled();
    await expect(pageB.locator(REDO_BTN)).toBeDisabled();
    const deletesFromB: string[] = [];
    pageB.on('request', (request) => {
      if (request.method() === 'DELETE' && /\/api\/elements\//.test(request.url())) deletesFromB.push(request.url());
    });
    await pageB.mouse.click(900, 620); // focus clavier hors champ éditable.
    await pageB.keyboard.press('Control+z');
    await expect(elementInB).toHaveCount(1); // survit — aucune opération émise depuis B.
    expect(deletesFromB).toHaveLength(0);

    // Symétriquement, DEPUIS A le même geste est annulable (c'est un sien) : Ctrl+Z de A retire l'élément…
    await pageA.mouse.click(900, 620); // focus au board avant le raccourci.
    await pageA.keyboard.press('Control+z');
    await expect(elementInB).toHaveCount(0); // …et la vérité serveur l'emporte aussi chez B.
  });

  test('REQ-09/REQ-10 : rechargement → pile vidée, boutons grisés même avec des éléments présents', async ({ context }) => {
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    await armAndPlaceRectangle(page, 520, 340);
    const element = page.locator('.element-shape-rectangle');
    await expect(element).toHaveCount(1);
    await expect(page.locator(UNDO_BTN)).toBeEnabled(); // geste de la session : Annuler actif.

    await page.reload();
    await expect(page.locator('.canvas-container')).toBeVisible();
    // L'élément persiste côté serveur, mais la pile est morte avec l'ancienne page.
    await expect(element).toHaveCount(1);
    await expect(page.locator(UNDO_BTN)).toBeDisabled();
    await expect(page.locator(REDO_BTN)).toBeDisabled();

    // Ctrl+Z après rechargement : no-op total (pile vide) — le board reste intact, boutons toujours grisés.
    await page.mouse.click(900, 620); // focus clavier hors champ éditable.
    await page.keyboard.press('Control+z');
    await expect(element).toHaveCount(1);
    await expect(page.locator(UNDO_BTN)).toBeDisabled();
  });

  test('cycles undo→redo ENCHAÎNÉS : plus jamais de delete périmé — aucun 404 « Élément introuvable » sur Z/Y alternés', async ({ context }) => {
    // Bug terrain 2026-12-12 : clés d'identité (`replaces`/`frameLink`) périmées après un premier cycle
    // complet → le delete côté undo visait un id mort, le serveur répondait 404 « Élément introuvable. »
    // toasté tel quel alors que des éléments étaient sur le board. Couvre pose ET collage (créations + liens cadre).
    const seeded = await seedBoard(context.request);
    const page = await openBoard(context, seeded);

    /** Preuve serveur exacte du bug : UN SEUL 404 sur un élément suffit à le reproduire. */
    const notFound: string[] = [];
    page.on('response', (res) => {
      if (res.status() === 404 && /\/api\/(elements|boards\/[^/]+\/elements)/.test(res.url())) notFound.push(res.url());
    });

    const element = page.locator('.element-shape-rectangle');
    await armAndPlaceRectangle(page, 520, 340);
    await expect(element).toHaveCount(1);

    // Phase 1 — pose : trois cycles complets Z/Y enchaînés rapidement (le bug partait dès le 2e).
    for (let cycle = 0; cycle < 3; cycle += 1) {
      await page.keyboard.press('Control+z');
      await expect(element).toHaveCount(0, { timeout: 5_000 });
      await expect(page.locator('.toast', { hasText: 'introuvable' })).toHaveCount(0);
      await page.keyboard.press('Control+y');
      await expect(element).toHaveCount(1, { timeout: 5_000 });
      expect(notFound, `cycle ${cycle + 1} — aucun DELETE sur un id mort`).toEqual([]);
    }

    // Phase 2 — collage (entrée à creates avec replaces+frameLink comme les copies) : même alternance rapide.
    await page.keyboard.press('Control+a');
    await page.mouse.move(760, 480);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect(element).toHaveCount(2, { timeout: 5_000 });

    for (let cycle = 0; cycle < 3; cycle += 1) {
      await page.keyboard.press('Control+z');
      await expect(element).toHaveCount(1, { timeout: 5_000 }); // la copie retirée d'un geste — l'ORIGINAL survit.
      await expect(page.locator('.toast', { hasText: 'introuvable' })).toHaveCount(0);
      await page.keyboard.press('Control+y');
      await expect(element).toHaveCount(2, { timeout: 5_000 });
      expect(notFound, `cycle collage ${cycle + 1} — aucun DELETE sur un id mort`).toEqual([]);
    }

    // Et la pile reste UTILISABLE après tous ces cycles : un dernier Z retire la copie proprement.
    await page.keyboard.press('Control+z');
    await expect(element).toHaveCount(1, { timeout: 5_000 }); // l'original intact sur le board.
    expect(notFound).toEqual([]);
  });
});
