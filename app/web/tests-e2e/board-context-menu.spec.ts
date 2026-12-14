/**
 * E2E headless Menu clic droit du board (story-menu-clic-droit-parite-miro — REQ-01..REQ-09, REQ-13/INV-2,
 * REQ-14..REQ-16, REQ-21/REQ-22) : même infrastructure que copy-paste.spec.ts — l'app RÉELLE (base dédiée),
 * gestes utilisateur fidèles (clic droit via page.mouse), assertions DOM sur la coque `.board-ctx` et
 * vérifications serveur via l'API REST quand la vérité payload compte (« Déverrouiller tout » partiel INV-2).
 *
 * Couverture : ouverture au clic droit simple + structure paritaire 16 lignes/4 séparateurs (REQ-01/04),
 * fermeture Échap/extérieur (REQ-06), pan conservé sans menu (REQ-02), champ éditable protégé (REQ-03),
 * « Coller » grisée à vide puis câblée au pipeline session (REQ-08/09), les trois « Ajouter … » ancrés
 * (REQ-10..12), bascule quadrillage + persistance par tableau et coche fidèle (REQ-14/15), commentaires
 * masqués via Maj+C avec coche reflétant l'état réel (REQ-16), « Tout afficher » Alt+1 (REQ-21) et le
 * déverrouillage partiel entre deux comptes INV-2.
 */
import { test, expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

const MENU = '.board-ctx';
/** Libellés EXACTS du relevé Miro 2026-12-14 dans l'ordre (source : DOM live + capture demandeur).
 *  `null` = séparateur de groupe. Indices des lignes grisées : 6, 8, 9 et 18. */
const EXPECTED_LABELS: Array<string | null> = [
  'Coller', // 0 — grisée tant que le presse-papiers est vide (REQ-09), pas ici.
  'Déverrouiller tout', // 1
  null, // 2 — séparateur 1
  'Ajouter du texte', // 3
  'Ajouter un pense-bête', // 4
  'Ajouter un commentaire', // 5
  'Démarrer le chat du curseur', // 6 — GRISÉE (parité structurelle)
  null, // 7 — séparateur 2
  'Définir la vue de démarrage', // 8 — GRISÉE
  'Définir la vue actuelle comme vue de démarrage', // 9 — GRISÉE
  null, // 10 — séparateur 3
  'Afficher le quadrillage', // 11 — coche ✓ initiale (relevé)
  'Afficher les commentaires du tableau', // 12 — coche ✓ initiale
  'Aligner sur le quadrillage', // 13 — sans coche au relevé
  'Clipser les objets', // 14 — coche ✓
  'Afficher la taille de l’objet', // 15 — sans coche
  'Suggérer une taille d’objet', // 16 — coche ✓
  null, // 17 — séparateur 4
  'Souris ou pavé tactile', // 18 — GRISÉE
  'Tout afficher', // 19
];
const DISABLED_ROW_INDICES = [6, 8, 9, 18];

/** User éphémère + board vierge via l'API réelle ; session (cookie sid) dans le jar du contexte. */
async function registerUser(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-bcm-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

async function seedBoard(api: APIRequestContext): Promise<string> {
  await registerUser(api);
  const created = await api.post('/api/boards', { data: { name: `Menu droit ${Date.now()}` } });
  expect(created.ok()).toBeTruthy();
  return (await created.json()).board.id;
}

/** Pose un élément serveur DIRECTEMENT via l'API (fixtures déterministes — coordonnées monde exactes). */
async function seedElement(api: APIRequestContext, boardId: string, body: Record<string, unknown>): Promise<Record<string, any>> {
  const created = await api.post(`/api/boards/${boardId}/elements`, { data: body });
  expect(created.ok()).toBeTruthy();
  return (await created.json()).element;
}

function seedShape(api: APIRequestContext, boardId: string, x: number, y: number): Promise<Record<string, any>> {
  return seedElement(api, boardId, { type: 'shape', x, y, payload: { shape: 'rectangle', color: '#ffffff' } });
}

async function listElements(api: APIRequestContext, boardId: string): Promise<Array<Record<string, any>>> {
  const res = await api.get(`/api/boards/${boardId}/elements`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()).elements;
}

async function openBoard(context: BrowserContext, boardId: string): Promise<Page> {
  const page = await context.newPage();
  await gotoBoard(page, `/#/board/${boardId}`);
  return page;
}

/** Ouverture ATTENDUE du board — la même porte que copy-paste.spec.ts (canvas monté + rail undo). */
async function gotoBoard(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('[data-history-button="undo"]')).toBeAttached({ timeout: 10_000 });
}

/** Rechargement TRUE (un goto vers la même URL hash-serait une navigation same-document, sans re-fetch) —
 *  les seeds posés via API après le premier montage n'arrivent qu'après un vrai reload. */
async function reloadBoard(page: Page): Promise<void> {
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 10_000 });
}

/** Clic droit SIMPLE sur le fond (hors éléments) → menu de parité attendu. */
async function rightClickBackground(page: Page, x = 640, y = 380): Promise<void> {
  await page.mouse.click(x, y, { button: 'right' });
}

/** Drag souris du point A au point B par paliers — recette éprouvée de undo-redo.spec.ts. */
async function dragMouse(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= 6; step += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * step) / 6, from.y + ((to.y - from.y) * step) / 6);
  }
  await page.mouse.up();
}

/** Maille monde du quadrillage — miroir de CANVAS_GRID_STEP côté pur (spec e2e autonome). */
const GRID = 28;

test.describe('Menu clic droit du board (REQ-01..REQ-22)', () => {
  test('REQ-01/04/05 : ouverture ancrée, structure paritaire — ordre, libellés, raccourcis, séparateurs', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    await rightClickBackground(page);
    const menu = page.locator(MENU);
    await expect(menu).toBeVisible({ timeout: 5_000 });

    // Structure EXACTE du relevé : une ligne par entrée/séparateur dans l'ordre de la capture Miro.
    const rows = menu.locator('.board-ctx-scroll > *');
    await expect(rows).toHaveCount(EXPECTED_LABELS.length);
    for (let index = 0; index < EXPECTED_LABELS.length; index += 1) {
      const expected = EXPECTED_LABELS[index];
      if (expected === null) {
        await expect(rows.nth(index)).toHaveClass(/board-ctx-sep/);
        continue;
      }
      await expect(rows.nth(index).locator('.ctx-label')).toHaveText(expected);
    }

    // Raccourcis verbatim du relevé + lignes GRISÉES pour parité structurelle (décision demandeur 2026-12-14).
    await expect(menu.locator('[data-board-ctx-action="paste"] .ctx-shortcut')).toHaveText('Ctrl + V');
    await expect(rows.nth(19)).toContainText('Alt + 1');
    for (const index of DISABLED_ROW_INDICES) {
      await expect(rows.nth(index)).toBeDisabled();
    }

    // REQ-05 — coque clampée dans le viewport : près du bord droit puis du bas, menu ENTIÈREMENT contenu.
    const container = (await page.locator('.canvas-container').boundingBox())!;
    await rightClickBackground(page, Math.round(container.x + container.width - 24), Math.round(container.y + container.height / 2));
    let box = (await menu.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(container.x + container.width);

    await rightClickBackground(page, Math.round(container.x + container.width / 2), Math.round(container.y + container.height - 16));
    box = (await menu.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(container.y + container.height);
  });

  test('REQ-06/15 : fermeture Échap et clic extérieur ; coche du quadrillage fidèle à l’état réel', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // État initial conforme au relevé Miro : quadrillage ✓.
    await rightClickBackground(page);
    const gridToggle = page.locator('[data-board-ctx-toggle="grid"]');
    await expect(gridToggle).toBeVisible();
    await expect(gridToggle).toHaveAttribute('aria-checked', 'true');

    // Échap referme (capture : passe avant le dispatcher global — une seule couche par appui).
    await page.keyboard.press('Escape');
    await expect(page.locator(MENU)).toHaveCount(0);

    // Clic extérieur referme aussi.
    await rightClickBackground(page);
    await expect(page.locator(MENU)).toBeVisible();
    await page.mouse.click(1230, 690); // fond libre en bas-droite — hors menu.
    await expect(page.locator(MENU)).toHaveCount(0);

    // Raccourci paritaire G → coche relue au prochain affichage = état RÉEL (REQ-15, jamais figée).
    await page.keyboard.press('g');
    await rightClickBackground(page);
    await expect(page.locator('[data-board-ctx-toggle="grid"]')).toHaveAttribute('aria-checked', 'false');
  });

  test('REQ-02/03 : glissé droit = pan SANS menu ; clic droit dans un champ éditable = natif préservé', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // Pan au droit glissé — le viewport bouge et le menu de parité ne s'ouvre jamais (REQ-02).
    const worldBefore = await page.locator('.world').evaluate((node) => node.style.transform);
    await page.mouse.move(640, 380);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(760, 420, { steps: 5 });
    await page.mouse.up({ button: 'right' });
    const worldAfter = await page.locator('.world').evaluate((node) => node.style.transform);
    expect(worldAfter).not.toBe(worldBefore); // pan réel.
    await expect(page.locator(MENU)).toHaveCount(0);

    // Dans un <textarea> d'édition : menu natif navigateur préservé (contextmenu NON preventDefault) et
    // AUCUN menu Mira — exemption intacte du plan (Never).
    const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 900, y: 300, payload: { content: '', color: '#ffffff' } });
    expect(sticky.id).toBeTruthy();
    await reloadBoard(page);
    const card = page.locator(`.element-sticky[data-element-id="${sticky.id}"]`);
    await expect(card).toBeVisible({ timeout: 10_000 });
    await card.dblclick();
    const textarea = card.locator('textarea');
    await expect(textarea).toBeVisible({ timeout: 5_000 });
    const nativePreserved = await textarea.evaluate((el) => {
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
      el.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(nativePreserved).toBe(false);
    await expect(page.locator(MENU)).toHaveCount(0);
  });

  test('REQ-08/09 : « Coller » grisée sans presse-papiers puis collée sous le curseur via le pipeline session', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // Presse-papiers de session vide à l'ouverture → entrée GRISÉE (REQ-09 — jamais d'action silencieuse).
    await rightClickBackground(page);
    await expect(page.locator('[data-board-ctx-action="paste"]')).toBeDisabled();
    await page.keyboard.press('Escape');

    // Copie via le raccourci existant, puis menu → « Coller » activé et clique → copie posée sous le curseur.
    const original = await seedShape(context.request, boardId, 300, 250);
    expect(original.id).toBeTruthy();
    await reloadBoard(page);
    const RECTANGLE = '.element-shape-rectangle';
    await page.locator(`[data-element-id="${original.id}"]`).click({ button: 'left' }); // sélection du seul élément.
    await page.keyboard.press('Control+c');

    await expect(page.locator(RECTANGLE)).toHaveCount(1, { timeout: 5_000 });
    await rightClickBackground(page, 820, 470); // ancre curseur du collage (REQ-08).
    const pasteItem = page.locator('[data-board-ctx-action="paste"]');
    await expect(pasteItem).toBeEnabled();

    // Projection écran → monde de la ligne « Coller » AVANT le clic : c'est elle que le pointeur visite en
    // dernier, donc son centre EST l'ancre monde du collage (emitCursorPoint sur les moves bubblés du menu).
    const rect = (await page.locator('.canvas-container').boundingBox())!;
    const [vpX, vpY, vpScale] = await page.locator('.canvas-container').evaluate((el) => {
      // Matrice CALCULÉE (.world en 0,0 du conteneur, transform-origin 0 0) — le style inline peut
      // encore être vide tant qu'applyViewport n'a rien peint (vue identité non redessinée).
      const world = el.querySelector<HTMLElement>('.world')!;
      const t = getComputedStyle(world).transform;
      if (t === 'none') return [0, 0, 1];
      const m = /matrix\((-?[\d.]+), [-\d.e]+, [-\d.e]+, (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\)/.exec(t);
      if (!m) throw new Error(`transform .world inattendu pour la projection monde : « ${t} »`);
      return [Number(m[3]), Number(m[4]), Number(m[1])];
    });
    const itemBox = (await pasteItem.boundingBox())!;

    await pasteItem.click();
    await expect(page.locator(MENU)).toHaveCount(0);

    // L'original + la copie — granularité undo/redo inchangée (pipeline existant, UNE entrée de geste).
    await expect(page.locator(RECTANGLE)).toHaveCount(2, { timeout: 5_000 });

    // REQ-08 ASSERTION DE POSITION : planPasteSpecs pose l'origine bbox EXACTEMENT sous cette ancre —
    // tolérance ±4 px (arrondis monde de la spec + échantillonnage pointeur), très en-dessous du pas
    // d'empilement PASTE_STACK_STEP=24 : une copie posée ailleurs que près du curseur échoue ici.
    const anchorX = Math.round((itemBox.x + itemBox.width / 2 - rect.x - vpX) / vpScale);
    const anchorY = Math.round((itemBox.y + itemBox.height / 2 - rect.y - vpY) / vpScale);
    await expect
      .poll(async () => {
        const elements = await listElements(context.request, boardId);
        const copy = elements.find((el) => String(el.id) !== String(original.id));
        return Boolean(copy && Math.abs(Number(copy.x) - anchorX) <= 4 && Math.abs(Number(copy.y) - anchorY) <= 4);
      }, { timeout: 5_000 })
      .toBe(true);
    const elements = await listElements(context.request, boardId);
    expect(elements.length).toBe(2);
  });

  test('REQ-10..12 : les trois « Ajouter … » ancrés au point du clic droit', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // Pense-bête posé par le pipeline existant (couleur par défaut + saisie immédiate).
    await rightClickBackground(page, 500, 300);
    await page.getByRole('menuitem', { name: 'Ajouter un pense-bête' }).click();
    await expect(page.locator('.element-sticky')).toHaveCount(1, { timeout: 5_000 });

    // Texte ancré — le posage TXT-1 ouvre la saisie immédiate.
    await page.keyboard.press('Escape'); // referme l'édition ouverte par le sticky.
    await rightClickBackground(page, 820, 540);
    await page.getByRole('menuitem', { name: 'Ajouter du texte' }).click();
    await expect(page.locator('.element-text')).toHaveCount(1, { timeout: 5_000 });

    // Compositeur de commentaire ancré au point (E03/S3 existant).
    await page.keyboard.press('Escape'); // referme l'édition du texte (le brouillon vide ne publie rien).
    await rightClickBackground(page, 1050, 260);
    await page.getByRole('menuitem', { name: 'Ajouter un commentaire' }).click();
    await expect(page.locator('.comment-composer')).toBeVisible({ timeout: 5_000 });

    const elements = await listElements(context.request, boardId);
    // Sticky persisté (le texte en édition et le brouillon de commentaire ne sont PAS publiés côté serveur).
    expect(elements.filter((el) => el.type === 'sticky')).toHaveLength(1);
  });

  test('REQ-14/21/22 : quadrillage basculé par G + persistance par tableau ; Alt+1 recadre tout le contenu', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);
    await seedShape(context.request, boardId, 400, 300); // contenu à cadrer.

    // G (hors champ) masque la grille ; persistance PAR tableau sous mira.board.<id>.grid.
    await page.keyboard.press('g');
    await expect(page.locator('.canvas-container')).toHaveClass(/grid-off/);
    const stored = await page.evaluate((key) => window.localStorage.getItem(key), `mira.board.${boardId}.grid`);
    expect(stored).toBe('0');

    // Reload : le réglage survit (persistance par tableau — REQ-14, comportement paritaire du relevé Miro).
    await reloadBoard(page);
    await expect(page.locator('.canvas-container')).toHaveClass(/grid-off/);

    // G ré-affiche ; puis pan bouton central + Alt+1 → « Tout afficher » recadre tout le contenu (REQ-21).
    await page.keyboard.press('g');
    await expect(page.locator('.canvas-container')).not.toHaveClass(/grid-off/);
    const transformBefore = await page.locator('.world').evaluate((node) => node.style.transform);
    await page.mouse.move(640, 380);
    await page.mouse.down({ button: 'middle' }); // pan bouton central existant pour écarter le viewport.
    await page.mouse.move(920, 560, { steps: 4 });
    await page.mouse.up({ button: 'middle' });
    const panned = await page.locator('.world').evaluate((node) => node.style.transform);
    expect(panned).not.toBe(transformBefore);
    await page.keyboard.press('Alt+1');
    const transformAfter = await page.locator('.world').evaluate((node) => node.style.transform);
    expect(transformAfter).not.toBe(panned); // le cadrage a modifié la transformation.
  });

  test('REQ-15/16 : commentaires masqués via la bascule puis Maj+C ; coche fidèle à chaque ouverture', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const commentRes = await context.request.post(`/api/boards/${boardId}/comments`, { data: { body: 'épingle e2e', x: 600, y: 340 } });
    expect(commentRes.ok()).toBeTruthy();
    const page = await openBoard(context, boardId);

    await expect(page.locator('[data-comment-pin]')).toHaveCount(1, { timeout: 5_000 });
    // Coche initiale ✓ du relevé ; clic sur la bascule → masquage + fermeture (parité relevée : un clic referme).
    const commentsToggle = page.locator('[data-board-ctx-toggle="comments"]');
    await rightClickBackground(page);
    await expect(commentsToggle).toHaveAttribute('aria-checked', 'true');
    await commentsToggle.click();
    await expect(page.locator(MENU)).toHaveCount(0);
    await expect(page.locator('[data-comment-pin]')).toHaveCount(0);

    // Épingles masquées → « Ajouter un commentaire » GRISÉ : jamais de composeur publiant dans le vide.
    const addCommentRow = page.getByRole('menuitem', { name: 'Ajouter un commentaire' });
    await rightClickBackground(page);
    await expect(addCommentRow).toBeDisabled();

    // Maj+C ré-affiche — la coche relue reflète l'état réel (REQ-15, jamais figée) et l'entrée revient.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+c');
    await rightClickBackground(page);
    await expect(commentsToggle).toHaveAttribute('aria-checked', 'true');
    await expect(addCommentRow).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-comment-pin]')).toHaveCount(1, { timeout: 5_000 });
  });

  test('REQ-13/INV-2 : « Déverrouiller tout » libère les verrous du courant ; ceux d’autrui restent intacts', async ({ context, browser }) => {
    const boardId = await seedBoard(context.request);
    const mine = await seedShape(context.request, boardId, 300, 250);
    const theirs = await seedShape(context.request, boardId, 700, 400);

    // Un SECOND membre (contexte navigateur séparé → propre jar cookies) protège « theirs » : lockedBy = B.
    const otherContext = await browser.newContext();
    const otherApi = otherContext.request;
    const pseudoB = await registerUser(otherApi);
    const lockRes = await otherApi.patch(`/api/elements/${theirs.id}`, { data: { lockLevel: 'protected' } });
    expect(lockRes.ok()).toBeTruthy();

    // Le compte courant pose SON verrou simple sur « mine » (lockedBy = identité A côté serveur).
    const myLock = await context.request.patch(`/api/elements/${mine.id}`, { data: { lockLevel: 'simple' } });
    expect(myLock.ok()).toBeTruthy();

    try {
      const page = await openBoard(context, boardId);
      await expect(page.locator('.element.locked')).toHaveCount(2, { timeout: 5_000 }); // les deux anneaux visibles.

      await rightClickBackground(page);
      await page.getByRole('menuitem', { name: 'Déverrouiller tout' }).click();
      await expect(page.locator(MENU)).toHaveCount(0);

      // INV-2 observable : seuls MES verrous tombent ; celui d'autrui garde son niveau ET son badge.
      await expect
        .poll(async () => {
          const elements = await listElements(context.request, boardId);
          return [
            String(elements.find((el) => el.id === mine.id)?.lockLevel ?? 'none'),
            String(elements.find((el) => el.id === theirs.id)?.lockLevel ?? 'none'),
          ].join('/');
        }, { timeout: 10_000 })
        .toBe('none/protected');

      await expect(page.locator('.element.locked')).toHaveCount(1); // badge d'autrui seul subsiste.
      const remaining = await listElements(context.request, boardId);
      expect(remaining.find((el) => el.id === theirs.id)?.lockedBy).toBe(pseudoB);

      // Toast nommé des verrous laissés intacts (note du planner — jamais d'échec muet INV-2).
      await expect(page.locator('.toast')).toContainText(`Élément(s) verrouillé(s) par ${pseudoB}`, { timeout: 5_000 });
    } finally {
      await otherContext.close();
    }
  });

  test('REQ-17..20 : bascules du groupe réglages persistées + coches fidèles ; snap 28 px monde au drag réel', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    // Forme posée HORS maille (307, 193 non multiples de 28) — le drag.snap doit la ramener sur la grille.
    const shape = await seedShape(context.request, boardId, 307, 193);
    expect(shape.id).toBeTruthy();
    const page = await openBoard(context, boardId);

    // (a) Les QUATRE réglages du relevé basculés un à un via le menu : persistance par tableau sous les
    // clés nommées DU PLAN + coche relue fidèle à la prochaine ouverture pour chacun (REQ-18/20 conditionnelles).
    const SETTINGS: Array<{ toggle: string; storage: string }> = [
      { toggle: 'snap', storage: 'snap-to-grid' },
      { toggle: 'clip', storage: 'clip-objects' },
      { toggle: 'showSize', storage: 'show-size' },
      { toggle: 'suggestSize', storage: 'suggest-size' },
    ];
    for (const { toggle, storage } of SETTINGS) {
      await rightClickBackground(page);
      const row = page.locator(`[data-board-ctx-toggle="${toggle}"]`);
      await expect(row).toBeVisible({ timeout: 5_000 });
      const before = await row.getAttribute('aria-checked');
      await row.click(); // parité relevée : un clic sur une bascule referme le menu immédiatement.
      await expect(page.locator(MENU)).toHaveCount(0);

      // Persistance locale PAR tableau sous la clé exacte du plan (mira.board.<id>.<réglage>).
      const stored = await page.evaluate((key) => window.localStorage.getItem(key), `mira.board.${boardId}.${storage}`);
      expect(stored, `clé mira.board.<id>.${storage} écrite au basculement`).not.toBeNull();

      // Coche fidèle à la réouverture : valeur inversée de celle d'avant (jamais figée — REQ-15).
      await rightClickBackground(page);
      const after = await page.locator(`[data-board-ctx-toggle="${toggle}"]`).getAttribute('aria-checked');
      expect(after).not.toBe(before);
      expect(stored).toBe(after === 'true' ? '1' : '0');
    }

    // Les quatre réglages ont chacun basculé UNE fois depuis les défauts du relevé → l'état courant attendu :
    // snap ON (défaut ✗), clip OFF, showSize ON, suggestSize OFF.
    await rightClickBackground(page);
    for (const [toggle, checked] of [['snap', 'true'], ['clip', 'false'], ['showSize', 'true'], ['suggestSize', 'false']] as const) {
      await expect(page.locator(`[data-board-ctx-toggle="${toggle}"]`)).toHaveAttribute('aria-checked', checked);
    }

    // (b) REQ-17 — drag RÉEL avec snap actif : delta impair quel qu'il soit, la position finale du geste
    // tombe sur la maille monde 28 px EN ZONE DÉGAGÉE. La quantification (snapGroupDelta) précède l'
    // aimantation smart-guides : en présence d'autres éléments, ceux-ci peuvent dévier le delta final de
    // ±6 px par-dessus la grille (vérifié live — revue MCP). Ce board ne porte qu'UNE forme → aucune butée
    // possible et l'alignement strict est asserté ici ; c'est précisément ce cas dégagé que le test couvre.
    await page.keyboard.press('Escape'); // referme le menu laissé ouvert par la dernière relecture.
    let box = (await page.locator(`[data-element-id="${shape.id}"]`).boundingBox())!;
    expect(box).not.toBeNull();
    await dragMouse(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, { x: box.x + box.width / 2 + 137, y: box.y + box.height / 2 + 94 }); // delta impair (zoom 100 % par défaut).
    // Le seed est HORS maille : la poll n'est vraie QUE lorsque le geste snapé a été persisté aux
    // coordonnées alignées — un drag perdu échoue donc ici, jamais en faux positif.
    await expect
      .poll(async () => {
        const elements = await listElements(context.request, boardId);
        const el = elements.find((candidate) => String(candidate.id) === String(shape.id));
        return typeof el?.x === 'number' && typeof el?.y === 'number' && el.x % GRID === 0 && el.y % GRID === 0;
      }, { timeout: 10_000 })
      .toBe(true);
    const afterSnapDrag = (await listElements(context.request, boardId)).find((candidate) => String(candidate.id) === String(shape.id))!;

    // (c) Snap désactivé via le menu → re-drag au delta brut : la position ne tombe PLUS sur la maille.
    await rightClickBackground(page);
    await page.locator('[data-board-ctx-toggle="snap"]').click();
    await expect(page.locator(MENU)).toHaveCount(0);

    box = (await page.locator(`[data-element-id="${shape.id}"]`).boundingBox())!;
    const startWorld = { x: afterSnapDrag.x, y: afterSnapDrag.y };
    await dragMouse(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, { x: box.x + box.width / 2 + 83, y: box.y + box.height / 2 + 67 }); // impair vs 28.
    await expect
      .poll(async () => {
        const elements = await listElements(context.request, boardId);
        const el = elements.find((candidate) => String(candidate.id) === String(shape.id));
        return el !== undefined && (el.x !== startWorld.x || el.y !== startWorld.y);
      }, { timeout: 10_000 }) // « le geste a bien été persisté » sinon la poll time-out ici.
      .toBe(true);
    const afterRawDrag = (await listElements(context.request, boardId)).find((candidate) => String(candidate.id) === String(shape.id))!;
    expect(afterRawDrag.x % GRID !== 0 || afterRawDrag.y % GRID !== 0,
      `delta brut non quantifié (=${afterRawDrag.x - startWorld.x},${afterRawDrag.y - startWorld.y})`).toBe(true);
  });
});
