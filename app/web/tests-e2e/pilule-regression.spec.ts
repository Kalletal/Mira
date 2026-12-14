/**
 * E2E headless de RÉGRESSION bout-en-bout « cadre et multi-sélection sur la nouvelle pilule, sans
 * régression » (epic-toolbar-contextuel-element story 5 — REQ-10 / INV-T1 / INV-T2 / OKR-2).
 *
 * Suite-first : les variantes pilote (cadre mono avec le groupe ratio + squelette E02 ; mode groupe
 * swatches/verrous/créer un cadre/supprimer) DÈJÀ VIVENT sur la pilule — cette spec est LA PREUVE que
 * chaque cas des épopées livrées (E02 verrous, S6 multi-sélection, epic-cadre stories 3–5) survit à la
 * nouvelle pilule. Même infrastructure que les specs voisines : app RÉELLE buildée, API et room WS
 * réelles, fixtures posées via l'API REST (coordonnées monde déterministes), second membre via la
 * recette `otherApi` de copy-paste.spec.ts REQ-08. Les suites existantes (pilule-contextuelle,
 * copy-paste, selection/viewport unitaires, elements.test.ts matrice E02) sont REJOUÉES telles quelles
 * en Verification — cette spec n'ajoute que les angles non couverts : ratio persistant au reload (+
 * undo/redo), titre de cadre préservé (EPIC-CADRE REQ-08), marquee → pilule groupe avec refus E02
 * nommés, verrous/lever/suppression groupe, ⋮ mono qui redevient fonctionnel après un multi, gestes
 * clavier hors champ et pan/wheel autour de la pilule (INV-T1).
 */
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

/* ---------- helpers partagés — recettes copiées des specs voisines (pilule-contextuelle / copy-paste) ---------- */

/** User éphémère + board vierge via l'API réelle (cookie sid dans le jar du fixture `context`). */
async function registerUser(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-regression-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

async function seedBoard(api: APIRequestContext): Promise<string> {
  await registerUser(api);
  const created = await api.post('/api/boards', { data: { name: `Board régression ${Date.now()}` } });
  expect(created.ok()).toBeTruthy();
  return (await created.json()).board.id as string;
}

async function seedElement(api: APIRequestContext, boardId: string, body: Record<string, unknown>): Promise<Record<string, any>> {
  const res = await api.post(`/api/boards/${boardId}/elements`, { data: body });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).element as Record<string, any>;
}

async function listElements(api: APIRequestContext, boardId: string): Promise<Array<Record<string, any>>> {
  const res = await api.get(`/api/boards/${boardId}/elements`);
  expect(res.ok()).toBeTruthy();
  return (await res.json()).elements;
}

const gotoBoardGate = async (page: Page, boardId: string): Promise<void> => {
  await page.goto(`/#/board/${boardId}`);
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('[data-history-button="undo"]')).toBeAttached({ timeout: 10_000 }); // même porte de readiness que les specs existantes.
};

async function openBoard(context: BrowserContext, boardId: string): Promise<Page> {
  const page = await context.newPage();
  await gotoBoardGate(page, boardId);
  return page;
}

/** Rechargement complet du board avec la même porte de readiness — « survit au rechargement ». */
const reloadBoard = async (page: Page, boardId: string): Promise<void> => {
  await page.reload();
  await gotoBoardGate(page, boardId);
};

async function selectFirst(page: Page, elementLocator: string) {
  await page.locator(elementLocator).first().click();
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 });
}

/** Marquee façon Miro : clic gauche maintenu depuis le fond + glisse jusqu'au coin opposé — la box
 *  remplace la sélection au relâcher (geste existant, INV-T1). Paliers pour un geste « réel ». */
async function marqueeSelect(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 6;
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  }
  await page.mouse.up();
}

/** Drag refusé E02 (matrice gelée move × poseur/autrui) : presser + glisser + relâcher sur un élément
 *  verrouillé — le toast nommé du refus part au pointerdown (`onElementPointerDown`) et l'élément ne bouge pas. */
async function dragToRefuse(page: Page, elementId: string, expectedToast: string): Promise<void> {
  const box = (await page.locator(`[data-element-id="${elementId}"]`).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2 + 50, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('.toast')).toContainText(expectedToast, { timeout: 5_000 });
}

/** Pilule par régime : mono vs groupe — le rôle toolbar porte le nom accessible distinct des deux. */
const groupPill = (page: Page, count: number) =>
  page.getByRole('toolbar', { name: `Actions sur la sélection (${count} éléments)` });
const trigger = (page: Page) => page.getByRole('button', { name: 'Plus d’actions sur la sélection' });
const menuOf = (page: Page) => page.getByRole('group', { name: 'Plus d’actions sur la sélection' });
/** La pilule quel que soit le régime (mono ou groupe) — même nœud, nom accessible distinct. */
const groupOrMonoPill = (page: Page) => page.locator('.selection-pill').first();

/** Compteur + journal des MUTATIONS serveur (POST/PATCH/DELETE d'éléments) vues par la page — preuve
 *  « pas de geste muet » et « aucun appel émis » (recette trackElementMutations de copy-paste.spec,
 *  étendue au journal pour cibler un id). */
function trackElementRequests(page: Page): Array<{ method: string; url: string }> {
  const log: Array<{ method: string; url: string }> = [];
  page.on('request', (request) => {
    const method = request.method();
    if ((method === 'POST' || method === 'PATCH' || method === 'DELETE') && /\/api\/(elements|boards\/[^/]+\/elements)/.test(request.url())) {
      log.push({ method, url: request.url() });
    }
  });
  return log;
}

/** Hex → chaîne `rgb(...)` normalisée par le navigateur — comparaison du rendu réel (recette pilule-contextuelle). */
function expectedRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

/* ---------- REQ-10 cadre : variante cadre sur la pilule + ratio persistant au reload (+ undo/redo) ---------- */

test('REQ-10 cadre — groupe ratio affiché, « 16:9 » PATCH le w/h pur, survit au rechargement ; undo/redo du geste', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Cadre non conforme à un ratio : 960×300 — la largeur est CONSERVÉE par planFrameRatio.
  await seedElement(context.request, boardId, { type: 'frame', x: 200, y: 240, w: 960, h: 300 });

  const page = await openBoard(context, boardId);
  // Clic près du coin haut-gauche : le centre d'un cadre grand peut sortir du conteneur (recette pilule-contextuelle).
  await page.locator('.element-frame').first().click({ position: { x: 25, y: 25 } });
  const pill = groupOrMonoPill(page);
  await expect(pill).toBeVisible();

  // La variante cadre : groupe ratio avec LES TROIS ratios purs (labels FRAME_FORMATS), déverrouillés sur un
  // cadre frame déverrouillé — greffés devant le squelette E02 inchangé.
  const ratioGroup = page.locator('.selection-pill [role="group"][aria-label="Ratio du cadre"]');
  await expect(ratioGroup).toBeVisible();
  await expect(ratioGroup.getByRole('button')).toHaveCount(3); // FRAME_RATIO_IDS — les trois ratios purs.
  for (const label of ['16:9', '4:3', '1:1']) {
    await expect(ratioGroup.getByRole('button', { name: label, exact: true })).toBeEnabled();
  }

  // Geste ratio « 16:9 » : largeur conservée (960), hauteur dérivée round(w / (960/540)) = 540 — PATCH w/h persisté.
  await ratioGroup.getByRole('button', { name: '16:9', exact: true }).click();
  const frameOnServer = async (): Promise<Record<string, any>> => {
    const elements = await listElements(context.request, boardId);
    return (elements.find((el) => el.type === 'frame') ?? {}) as Record<string, any>;
  };
  await expect.poll(async () => (await frameOnServer()).h, { timeout: 5_000 }).toBe(540);
  expect((await frameOnServer()).w).toBe(960); // largeur CONSERVÉE — jamais redessinée.

  // Undo/redo du geste : le PATCH ratio est UN geste annulable comme les autres (pile personnelle E04).
  await page.locator('[data-history-button="undo"]').click();
  await expect.poll(async () => (await frameOnServer()).h, { timeout: 5_000 }).toBe(300); // avant⇄after rejoué.
  await page.waitForTimeout(200); // marge : l'entrée empilée après la dernière réponse serveur (recette copy-paste).
  await expect.poll(async () => (await frameOnServer()).w, { timeout: 5_000 }).toBe(960);
  await page.locator('[data-history-button="redo"]').click();
  await expect.poll(async () => (await frameOnServer()).h, { timeout: 5_000 }).toBe(540);

  // Rechargement complet : le geste quotidien survit — géométrie persistée ET la pilule repart sur le cadre réel.
  await reloadBoard(page, boardId);
  expect((await frameOnServer()).w).toBe(960);
  expect((await frameOnServer()).h).toBe(540);
  await page.locator('.element-frame').first().click({ position: { x: 25, y: 25 } });
  const reloadedGroup = page.locator('.selection-pill [role="group"][aria-label="Ratio du cadre"]');
  await expect(reloadedGroup).toBeVisible();
});

test('REQ-10 cadre verrouillé — ratios rendus mais DÉSACTIVÉS ; clic forcé sans aucun appel serveur', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const frame = await seedElement(context.request, boardId, { type: 'frame', x: 240, y: 260, w: 800, h: 400 });
  const patched = await context.request.patch(`/api/elements/${frame.id}`, { data: { lockLevel: 'simple' } });
  expect(patched.ok()).toBeTruthy();

  const page = await openBoard(context, boardId);
  await page.locator('.element-frame').first().click({ position: { x: 25, y: 25 } });
  // La sélection reste TOUJOURS autorisée (matrice E02) ; squelette intact : lever de verrou nommé visible.
  const pill = groupOrMonoPill(page);
  await expect(pill.getByRole('button', { name: 'Lever le verrou' })).toBeVisible();

  // Cadre verrouillé → les trois ratios sont désactivés (jamais de geste muet — même recette que les swatches).
  const ratioGroup = page.locator('.selection-pill [role="group"][aria-label="Ratio du cadre"]');
  for (const label of ['16:9', '4:3', '1:1']) {
    await expect(ratioGroup.getByRole('button', { name: label, exact: true })).toBeDisabled();
  }

  // Clic FORCÉ sur un ratio disabled : AUCUN PATCH émis et la géométrie serveur reste celle du seed.
  const requests = trackElementRequests(page);
  await ratioGroup.getByRole('button', { name: '16:9', exact: true }).click({ force: true });
  await page.waitForTimeout(300);
  expect(requests, 'aucune mutation serveur sur un ratio désactivé').toHaveLength(0);
  const live = (await listElements(context.request, boardId)).find((el) => el.id === frame.id)!;
  expect(live.w).toBe(800);
  expect(live.h).toBe(400);
});

/* ---------- REQ-10 titre : acquis epic-cadre REQ-08 préservé (édition strictement Entrée/blur, Échap annule) ---------- */

test('REQ-10 titre — survit au rechargement ; Entrée persiste le PATCH, Échap annule sans appel serveur', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Acquis epic-cadre : un cadre déjà titré (payload.title) rendu dès l'ouverture du board.
  await seedElement(context.request, boardId, { type: 'frame', x: 240, y: 260, w: 800, h: 420, payload: { title: 'Sprint courant' } });

  const page = await openBoard(context, boardId);
  // Le titre seedé est rendu tel quel — la pilule n'y touche pas (hors capture, hors Boundaries épopée).
  await expect(page.locator('.frame-title').first()).toHaveText('Sprint courant');

  const requests = trackElementRequests(page);

  // Échap annule STRICTEMENT : double-clic sur l'en-tête → édition ; saisie puis Échap = AUCUN appel serveur.
  await page.locator('.element-frame .frame-header').first().dblclick();
  const editor = page.locator('.frame-title-input');
  await expect(editor).toBeVisible();
  await editor.fill('Brouillon annulé');
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0, { timeout: 5_000 }); // l'édition se ferme sans écrire.
  await page.waitForTimeout(300);
  expect(requests, 'Échap : zéro mutation serveur').toHaveLength(0);
  const titleAfterEscape = (await listElements(context.request, boardId)).find((el) => el.type === 'frame')!;
  expect(titleAfterEscape.payload.title).toBe('Sprint courant'); // titre inchangé côté serveur.

  // Entrée valide : édition rouverte → saisie + Entrée = PATCH {payload:{title}} puis rendu mis à jour.
  // Marge de soldo AVANT la frappe : chaque clic du double-clic réserve l'élément en vol (drag-préparation
  // E03/S1) et la room n'admet qu'UNE réservation par foyer — une frappe instantanée pourrait croiser la
  // réponse grant encore en vol. Au-delà de cette fenêtre le contrat prouvé ici (Entrée = PATCH, Échap =
  // zéro appel) est déterministe ; un humain tape bien au-delà de ce délai.
  await page.locator('.element-frame .frame-header').first().dblclick();
  const secondEditor = page.locator('.frame-title-input');
  await expect(secondEditor).toBeVisible();
  await page.waitForTimeout(400);
  await secondEditor.fill('Sprint 42');
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await listElements(context.request, boardId)).find((el) => el.type === 'frame')!.payload?.title, { timeout: 5_000 })
    .toBe('Sprint 42');
  await expect(page.locator('.frame-title').first()).toHaveText('Sprint 42', { timeout: 5_000 }); // rendu suit le payload.

  // Rechargement : le renommage survit et se rend dès l'ouverture (acquis REQ-08 intact).
  await reloadBoard(page, boardId);
  await expect(page.locator('.frame-title').first()).toHaveText('Sprint 42');
});

/* ---------- REQ-10 multi : marquee → pilule groupe ; couleur bulk avec laissés protégés-autrui intacts + nommés ---------- */

test('REQ-10 multi — marquee post-it+forme(s) : swatches groupe, onColor repeint les cibles admissibles ; protégé autrui intact et nommé au toast ; survit au reload', async ({ context, browser }) => {
  const boardId = await seedBoard(context.request);

  // Recette `otherApi` de copy-paste.spec REQ-08 : second contexte navigateur → propre jar cookies ; B protège « theirs ».
  const otherContext = await browser.newContext();
  const otherApi = otherContext.request;
  const pseudoB = await registerUser(otherApi);

  try {
    // Marquee mixte de la matrice : post-it (hors cibles couleur, JAMAIS nommé) + forme déverrouillée (cible)
    // + forme protégée par AUTRUI dans le marquee (laissée intacte et NOMMÉE — INV-T2).
    const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 360, y: 280, payload: { color: '#fff7ad' } });
    const shapeMine = await seedElement(context.request, boardId, { type: 'shape', x: 650, y: 310, payload: { shape: 'rectangle', color: '#ffffff' } });
    const shapeTheirs = await seedElement(context.request, boardId, { type: 'shape', x: 940, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
    const lockRes = await otherApi.patch(`/api/elements/${shapeTheirs.id}`, { data: { lockLevel: 'protected' } });
    expect(lockRes.ok()).toBeTruthy(); // le serveur pose lockedBy = identité de la session B.

    const page = await openBoard(context, boardId);

    // Marquee depuis le fond (point bas-gauche libre) jusqu'à couvrir les trois éléments.
    await marqueeSelect(page, { x: 240, y: 680 }, { x: 1250, y: 230 });

    // La pilule groupe est montée sur la sélection complète (post-it compris — swatches visibles dès qu'un
    // texte/forme est présent) et AUCUN menu ⋮ n'existe en multi (décision S1 : ⋮ mono uniquement).
    await expect(groupPill(page, 3)).toBeVisible();
    const swatches = page.locator('.selection-pill .swatches button');
    await expect(swatches).toHaveCount(6); // PALETTE réutilisée telle quelle — six couleurs dont l'encre.

    // Couleur groupe « #e03131 » : onColor → runBulkAction('color') (planner pur + PATCH par cible admissible).
    const redSwatch = page.locator('.selection-pill .swatches button[aria-label="Couleur #e03131"]');
    await redSwatch.click();

    // Toast agrégé NOMMÉ des laissés (INV-T2) : poseur autrui cité, éléments laissés intacts — jamais muet.
    await expect(page.locator('.toast')).toContainText(`Élément(s) verrouillé(s) par ${pseudoB}`, { timeout: 5_000 });
    await expect(page.locator('.toast')).toContainText('laissé(s) intact(s).');

    // Persistance réelle : la cible admissible repeinte, le post-it et le protégé autrui INTACTS.
    const colorOf = async (id: string): Promise<unknown> =>
      (await listElements(context.request, boardId)).find((el) => el.id === id)?.payload?.color;
    await expect.poll(async () => colorOf(shapeMine.id), { timeout: 5_000 }).toBe('#e03131');
    expect(await colorOf(sticky.id)).toBe('#fff7ad'); // post-it hors cible couleur — silence par conception du planner.
    expect(await colorOf(shapeTheirs.id)).not.toBe('#e03131'); // protégé autrui jamais ciblé (refus serveur E02).

    // Rechargement complet : la peinture groupe survit au reload côté rendu ET côté serveur.
    await reloadBoard(page, boardId);
    const painted = page.locator('.element-shape-rectangle .shape-paint');
    let redPaints = 0;
    for (let i = 0; i < (await painted.count()); i += 1) {
      if ((await painted.nth(i).evaluate((node) => getComputedStyle(node).backgroundColor)) === expectedRgb('#e03131')) redPaints += 1;
    }
    expect(redPaints, 'une seule forme repeinte — la cible admissible').toBe(1);
    await expect(page.locator('.element-sticky')).toHaveCSS('background-color', expectedRgb('#fff7ad')); // post-it intact.
  } finally {
    await otherContext.close();
  }
});

/* ---------- REQ-10 multi verrous : Verrouiller / Lever le verrou / Créer un cadre depuis la pilule groupe ---------- */

test('REQ-10 multi verrous — lock puis unlock du groupe posés sur les cibles ; « Lever le verrou » visible dès qu’un élément est verrouillé ; Créer un cadre englobe et attache', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const shapeA = await seedElement(context.request, boardId, { type: 'shape', x: 430, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
  const shapeB = await seedElement(context.request, boardId, { type: 'shape', x: 760, y: 380, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  // Marquee des deux formes : zone libre sous/autour d'elles, pas de chrome au passage.
  await marqueeSelect(page, { x: 260, y: 700 }, { x: 1240, y: 250 });
  const pill = groupPill(page, 2);
  await expect(pill).toBeVisible();

  // Verrouiller le groupe : lock simple posé sur les DEUX cibles (aucun verrou dans la sélection au départ).
  await pill.getByRole('button', { name: /Verrouiller/ }).click();
  const locksOf = async (): Promise<Array<string>> => {
    const elements = await listElements(context.request, boardId);
    return [shapeA.id, shapeB.id].map((id) => String(elements.find((el) => el.id === id)?.lockLevel ?? 'none'));
  };
  await expect.poll(locksOf, { timeout: 5_000 }).toEqual(['simple', 'simple']);
  await expect(page.locator('.element.locked')).toHaveCount(2); // anneau verrou rendu côté A.

  // « Lever le verrou » est VISIBLE dès qu'un élément de la sélection est verrouillé (anyLocked).
  const liftButton = pill.getByRole('button', { name: 'Lever le verrou' });
  await expect(liftButton).toBeVisible();
  await liftButton.click(); // levée groupe : tout sauf protégé autrui (planner pur) — ici les deux.
  await expect.poll(locksOf, { timeout: 5_000 }).toEqual(['none', 'none']);

  // « Créer un cadre » sur la sélection encore en place : bounding box + marge ; membres déverrouillés attachés.
  await pill.getByRole('button', { name: 'Créer un cadre' }).click();
  let frameId = '';
  await expect
    .poll(async () => {
      const elements = await listElements(context.request, boardId);
      const frame = elements.find((el) => el.type === 'frame');
      if (!frame) return false;
      frameId = String(frame.id);
      // Les DEUX membres déverrouillés sont entièrement couverts par la bounding box + marge → attachés.
      return [shapeA.id, shapeB.id].every((id) => elements.find((el) => el.id === id)?.payload?.frameId === frameId);
    }, { timeout: 10_000 })
    .toBeTruthy();
});

/* ---------- REQ-10 régression ⋮ : après un multi, la sélection mono retrouve une pilule pleine et câblée ---------- */

test('REQ-10 régression ⋮ — après un multi, clic sur UN seul élément : pilule mono pleine, ⋮ fonctionnel, aucune trace du mode groupe au DOM', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 430, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
  await seedElement(context.request, boardId, { type: 'shape', x: 760, y: 380, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);

  // Multi d'abord : le mode groupe monte ses swatches et NE PORTE PAS le ⋮ (mono uniquement — décision S1).
  await marqueeSelect(page, { x: 260, y: 700 }, { x: 1240, y: 250 });
  await expect(groupPill(page, 2)).toBeVisible();
  await expect(page.locator('.selection-pill .swatches')).toHaveCount(1);
  await expect(trigger(page)).toHaveCount(0); // aucune trace du ⋮ en multi.

  // Sélection suivante UNIQUE — sémantique livrée inchangée : clic sur le fond libre qui vide la sélection
  // (geste existant), puis clic SUR UN seul élément qui remplace la sélection. La pilule MONO redevient pleine.
  await page.mouse.click(150, 640); // point du canvas libre — déselectionne (recette pilule-contextuelle).
  await expect(page.locator('.selection-pill')).toHaveCount(0);
  await selectFirst(page, '.element-shape-rectangle');
  const monoPill = groupOrMonoPill(page);
  await expect(monoPill).toHaveAttribute('aria-label', 'Actions sur l’élément'); // label mono exact (E02 inchangé).
  await expect(page.locator('.selection-pill .swatches')).toHaveCount(0); // aucune trace du mode groupe au DOM.

  // Le ⋮ est de retour ET fonctionnel : « Dupliquer » dispatche sur performDuplicate comme avant la pilule Miro.
  await trigger(page).click();
  await menuOf(page).getByRole('button', { name: 'Dupliquer' }).click();
  await expect.poll(async () => (await listElements(context.request, boardId)).length, { timeout: 5_000 }).toBe(3); // copie POSTée côté serveur réel.
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(3, { timeout: 5_000 }); // rendu DOM observable.
});

/* ---------- REQ-10 clavier : Ctrl+C/V/X/D + Supprimer mono/multi hors champ ; copies déverrouillées ---------- */

test('REQ-10 clavier — Ctrl+D/C/V/X et Supprimer mono puis multi hors champ ; les copies naissent déverrouillées', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 430, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
  await seedElement(context.request, boardId, { type: 'shape', x: 760, y: 380, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId); // focus board — aucun champ éditable (garde « hors champ » de la matrice).
  const countOnServer = async (): Promise<number> => (await listElements(context.request, boardId)).length;

  // Ctrl+D : duplication au clavier du mono sélectionné — copie décalée créée côté serveur réel.
  await selectFirst(page, '.element-shape-rectangle');
  await page.keyboard.press('Control+d');
  await expect.poll(countOnServer, { timeout: 5_000 }).toBe(3);

  // Ctrl+C puis Ctrl+V : copie presse-papiers collée sous le pointeur — la sélection porte sur les copies.
  await page.mouse.move(980, 470); // ancre du collage (dernière position pointeur).
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect.poll(countOnServer, { timeout: 5_000 }).toBe(4);
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(4, { timeout: 5_000 });

  // Les copies naissent DÉVERROUILLÉES (REQ matrice clavier — « comme avant la pilule Miro »).
  for (const el of await listElements(context.request, boardId)) {
    expect(el.lockLevel ?? 'none').toBe('none');
  }

  // Ctrl+X : coupe la sélection courante (les copies collées) — le presse-papiers garde la copie pour Ctrl+V suivant.
  await page.keyboard.press('Control+x');
  await expect.poll(countOnServer, { timeout: 5_000 }).toBe(3);

  // Supprimer MULTI au clavier : Ctrl+A sélectionne les trois survivants — Delete part sur le pipeline groupe.
  await page.keyboard.press('Control+a');
  await expect(groupPill(page, 3)).toBeVisible();
  await page.keyboard.press('Delete');
  await expect.poll(countOnServer, { timeout: 5_000 }).toBe(0); // tout est parti — DOM ET serveur.
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(0, { timeout: 5_000 });

  // Supprimer MONO depuis le menu ⋮ : poser une forme via R + clic (recette copy-paste), fermer l'édition,
  // puis « Supprimer » du popover — disparition DOM ET serveur. Retouche demandeur 2026-12-13 : la pilule mono
  // d'une FORME ne porte plus le bouton ; l'action vit dans le menu ⋮ câblé. Board vidé ci-dessus.
  await page.keyboard.press('r');
  await page.locator('.canvas-container').click({ position: { x: 560, y: 400 } });
  const shapeEditor = page.locator('.shape-content-input');
  await expect(shapeEditor).toBeVisible({ timeout: 5_000 }); // pose par clic : édition auto ouverte.
  await page.keyboard.press('Escape');
  await expect(shapeEditor).toHaveCount(0, { timeout: 5_000 });
  const pill = groupOrMonoPill(page);
  if (!(await pill.isVisible())) {
    await page.locator('.element-shape-rectangle').first().click(); // filet : re-sélection si la pose n'a pas porté l'anneau.
  }
  await expect(pill).toBeVisible();
  await trigger(page).click(); // le bouton pilule « Supprimer » a disparu des formes — passage par le ⋮.
  await menuOf(page).getByRole('button', { name: 'Supprimer' }).click();
  await expect.poll(countOnServer, { timeout: 5_000 }).toBe(0);
});

/* ---------- INV-T2 matrice UI : E02 miroir côté pilule (groupe delete nommé + mono refus protégé autrui + lever simple) ---------- */

test('INV-T2 matrice UI — groupe : Supprimer laisse le protégé autrui intact et nommé ; mono : refus affiché et Supprimer désactivé ; lever de verrou simple par tous', async ({ context, browser }) => {
  const boardId = await seedBoard(context.request);
  // Recette `otherApi` (copy-paste.spec REQ-08) : B protège « theirs » via son propre jar cookies.
  const otherContext = await browser.newContext();
  const pseudoB = await registerUser(otherContext.request);

  try {
    const shapeA = await seedElement(context.request, boardId, { type: 'shape', x: 430, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
    const shapeTheirs = await seedElement(context.request, boardId, { type: 'shape', x: 960, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
    // Verrou SIMPLE propre, posé BAS sous le marquee (y=560 > bornes inf. 545) — levable par tous (« réversible
    // par tous », partition E02 préservée).
    const shapeMineLocked = await seedElement(context.request, boardId, { type: 'shape', x: 640, y: 560, payload: { shape: 'rectangle', color: '#ffffff' } });
    await context.request.patch(`/api/elements/${shapeMineLocked.id}`, { data: { lockLevel: 'simple' } });

    const lockRes = await otherContext.request.patch(`/api/elements/${shapeTheirs.id}`, { data: { lockLevel: 'protected' } });
    expect(lockRes.ok()).toBeTruthy();

    const page = await openBoard(context, boardId);
    // Marquee HAUT du cadre : couvre shapeA + shapeTheirs (y≈320–490) mais PAS le verrou simple posé plus bas.
    await marqueeSelect(page, { x: 260, y: 545 }, { x: 1240, y: 250 });

    // ---- Suppression GROUPE depuis la pilule : protégé autrui laissé intact et nommé (INV-T2), jamais muet.
    const deletes: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE' && /\/api\/elements\//.test(request.url())) deletes.push(request.url());
    });
    await groupPill(page, 2).getByRole('button', { name: 'Supprimer' }).click();

    await expect(page.locator('.toast')).toContainText(`Élément(s) verrouillé(s) par ${pseudoB}`, { timeout: 5_000 });
    await expect(page.locator('.toast')).toContainText('laissé(s) intact(s).');
    // Observables INV-T2 : AUCUN DELETE contre le protégé autrui ; l'admissible est réellement parti.
    expect(deletes.some((url) => url.includes(String(shapeTheirs.id)))).toBeFalsy();
    expect(deletes.some((url) => url.includes(String(shapeA.id)))).toBeTruthy();
    await expect.poll(async () => (await listElements(context.request, boardId)).some((el) => el.id === shapeA.id), { timeout: 5_000 }).toBe(false);

    // ---- Mono sur le protégé autrui : refus NOMMÉ affiché dans la pilule (inchangé, jamais retiré) et
    // « Supprimer » du menu ⋮ désactivé — miroir exact de l'ancien bouton pilule (retouche 2026-12-13 :
    // l'action vit désormais uniquement dans le ⋮). Pas de geste muet.
    // Locator déterministe par l'id serveur — plus aucune ambiguïté avec les autres éléments du board.
    await page.locator(`[data-element-id="${shapeTheirs.id}"]`).click();
    const monoPill = groupOrMonoPill(page);
    await expect(monoPill).toContainText(`verrou protégé par ${pseudoB}`);
    await expect(monoPill).toContainText('modification refusée');
    await trigger(page).click(); // le bouton pilule « Supprimer » a disparu des formes — contrôle porté sur le ⋮.
    const deleteButton = menuOf(page).getByRole('button', { name: 'Supprimer' });
    await expect(deleteButton).toBeDisabled();
    await deleteButton.click({ force: true }); // clic forcé : bouton natif disabled — le handler ne part jamais.
    await page.waitForTimeout(300);
    expect(deletes.some((url) => url.includes(String(shapeTheirs.id)))).toBeFalsy();

    // ---- Move refusés E02 nommément (matrice gelée move × poseur/autrui, `onElementPointerDown`) : drag d'un
    // protégé autrui ET d'un verrou simple — toast nommé au pointerdown, AUCUN déplacement persisté côté serveur.
    const ownerOfSimpleLock = String((await listElements(context.request, boardId)).find((el) => el.id === shapeMineLocked.id)?.lockedBy ?? '—');
    await dragToRefuse(page, String(shapeTheirs.id), `Élément verrouillé (protégé) par ${pseudoB}`);
    await dragToRefuse(page, String(shapeMineLocked.id), `Verrou simple posé par ${ownerOfSimpleLock}`);
    const positionOf = async (id: string): Promise<[number, number]> => {
      const el = (await listElements(context.request, boardId)).find((candidate) => candidate.id === id)!;
      return [el.x, el.y];
    };
    expect(await positionOf(shapeTheirs.id), 'protégé autrui laissé sur place').toEqual([960, 320]); // coordonnées seed exactes.
    expect(await positionOf(shapeMineLocked.id), 'verrou simple laissé sur place').toEqual([640, 560]);

    // ---- Lever de verrou SIMPLE depuis la pilule mono : levable par tous (partition E02 « réversible »).
    // Parité Miro 2026-12-14 : la chip « Lever le verrou » a quitté les barres post-it/texte/FORME — l'état vit sur le
    // badge de l'élément et le déverrouillage passe par ⋮ (« Verrouiller », bascule câblée WIRED_ENTRIES).
    await page.locator(`[data-element-id="${shapeMineLocked.id}"]`).click();
    const lockedPill = groupOrMonoPill(page);
    await expect(lockedPill).toBeVisible(); // pilule toujours là ; l'état vit sur le badge de la forme.
    await trigger(page).click();
    const lockEntry = menuOf(page).getByRole('button', { name: 'Verrouiller' });
    await expect(lockEntry).toBeEnabled();
    await lockEntry.click();
    await expect
      .poll(async () => (await listElements(context.request, boardId)).find((el) => el.id === shapeMineLocked.id)?.lockLevel ?? 'none', { timeout: 5_000 })
      .toBe('none');

    // ---- Levée d'un protégé AUTRUI — cas « lock-lift × autrui » de la matrice gelée. Surface UI existante la plus
    // proche (conservée par d91d8d0) : le squelette mono CADRE affiche l'état nommé « modification refusée ».
    // AUCUN contrôle n'émet une tentative de levée sur un protégé autrui — pas de « Lever le verrou » en régime
    // foreignProtected et le planner groupe exclut la cible (planBulkAction) : on prouve donc le refus nommé VISIBLE,
    // l'absence totale de PATCH émis pendant l'interaction (aucune surface n'a tenté de lever — pas de geste muet
    // possible côté UI) ET le verrou toujours posé par l'autre membre côté serveur. Aucune surface inventée.
    const frameTheirs = await seedElement(context.request, boardId, { type: 'frame', x: 90, y: 170, w: 280, h: 150 });
    const protectFrameRes = await otherContext.request.patch(`/api/elements/${frameTheirs.id}`, { data: { lockLevel: 'protected' } });
    expect(protectFrameRes.ok()).toBeTruthy(); // poseur = session B ; le serveur garde lockedBy = identité de B.
    await reloadBoard(page, boardId);

    const elementPatches: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'PATCH' && /\/api\/(elements|boards\/[^/]+\/elements)/.test(request.url())) elementPatches.push((request.postData() ?? '').toString());
    });
    await page.locator(`[data-element-id="${frameTheirs.id}"]`).click({ position: { x: 25, y: 25 } });
    const framePill = groupOrMonoPill(page);
    await expect(framePill).toContainText(`verrou protégé par ${pseudoB}`); // refus nommé VISIBLE — squelette cadre conservé.
    await expect(framePill).toContainText('modification refusée');
    await page.waitForTimeout(300);
    expect(elementPatches, `aucun PATCH émis — aucune surface UI n'a tenté de lever le verrou autrui`).toHaveLength(0);
    const frameState = (await listElements(context.request, boardId)).find((el) => el.id === frameTheirs.id)!;
    expect(frameState.lockLevel).toBe('protected'); // toujours posé côté serveur...
    expect(String(frameState.lockedBy)).toBe(pseudoB); // ...et toujours nommément par l'AUTRE membre — jamais levé, jamais muet.
  } finally {
    await otherContext.close();
  }
});

/* ---------- INV-T1 gestes : pan drag + wheel zoom autour de la pilule montée ; off-cadre reste cachée ---------- */

test('INV-T1 — wheel zoom repositionne la pilule en peinture directe ; pan glissé la masque puis elle RESTE cachée hors cadre', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 560, y: 340, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle'); // pilule montée sur la sélection.
  const containerBox = (await page.locator('.canvas-container').boundingBox())!;
  const worldBefore = await page.locator('.world').evaluate((node) => node.style.transform);

  // Wheel zoom au pointeur : transformation GPU du monde changée, pilule TOUJOURS visible et ENTIÈREMENT
  // dans le cadre (repositionnée en mutation directe sous applyViewport — aucune state au geste).
  await page.mouse.move(640, 380);
  await page.mouse.wheel(0, -240);
  await page.mouse.wheel(0, -240);
  const worldAfter = await page.locator('.world').evaluate((node) => node.style.transform);
  expect(worldAfter, 'le zoom molette modifie la transformation .world').not.toBe(worldBefore);

  const pill = groupOrMonoPill(page);
  await expect(pill).toBeVisible(); // zoomé, la sélection intersecte toujours le cadre → chrome visible.
  const pillBox = (await pill.boundingBox())!;
  expect(
    pillBox.x >= containerBox.x - 0.5 &&
    pillBox.y >= containerBox.y - 0.5 &&
    pillBox.x + pillBox.width <= containerBox.x + containerBox.width + 0.5 &&
    pillBox.y + pillBox.height <= containerBox.y + containerBox.height + 0.5,
    `pilule ${JSON.stringify(pillBox)} contenue dans ${JSON.stringify(containerBox)}`,
  ).toBe(true);

  // Pan au clic droit glissé (même geste que les variantes Espace/middle/Hand — un cas suffit) : la pilule se
  // masque PENDANT le geste (recette hiddenByPan), sans toucher à la sélection.
  await page.mouse.move(200, 640);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 5; i += 1) {
    await page.mouse.move(200 + (1070 * i) / 5, 640); // caméra poussée à droite — sujet projeté hors cadre.
  }
  await expect(pill).toBeHidden(); // masquée pendant le pan glissé.
  await page.mouse.up({ button: 'right' });

  // Le latch persiste au relâchement ET la sélection est désormais HORS CADRE : la pilule reste cachée (INV-T3 via INV-T1).
  await expect(pill).toBeHidden();
  const worldPanned = await page.locator('.world').evaluate((node) => node.style.transform);
  expect(worldPanned, 'le pan a bien déplacé le monde').not.toBe(worldAfter);

  // Aucun geste n'a touché les éléments : la vérité serveur est intacte (pan/zoom sont locaux).
  expect(await listElements(context.request, boardId)).toHaveLength(1);
});
