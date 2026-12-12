/**
 * E2E headless Copier/Coller/Couper/Dupliquer (story copier-coller-elements — REQ-01..REQ-10, INV-2) :
 * même infrastructure que undo-redo.spec.ts — l'app RÉELLE (build + `tsx server/index.ts`, base dédiée),
 * gestes utilisateur fidèles (raccourcis clavier au pressée près), assertions DOM sur les classes de
 * sélection et vérifications serveur via l'API REST quand la vérité payload compte (liens cadres REQ-07,
 * coupe refusée INV-2). Les 6 cas couvrent la matrice I/O de la story : collage au curseur + sélection
 * immédiate (REQ-02/REQ-05), empilement au pas fixe (décision 2026-12-12), presse-papiers de session vidé
 * au reload (REQ-03/REQ-04) + no-op muet réseau (REQ-10), UN geste undo pour n copies (REQ-06), cadre +
 * membres re-rattachés aux NOUVEAUX ids (REQ-07) et coupe protégée nommément refusée (REQ-08/REQ-08b,
 * INV-2).
 */
import { test, expect, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

/** User éphémère + board vierge via l'API réelle ; session (cookie sid) dans le jar du contexte. */
async function registerUser(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-cp-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  return pseudo;
}

async function seedBoard(api: APIRequestContext): Promise<string> {
  await registerUser(api);
  const created = await api.post('/api/boards', { data: { name: `Board copier ${Date.now()}` } });
  expect(created.ok()).toBeTruthy();
  return (await created.json()).board.id;
}

/** Pose un élément serveur DIRECTEMENT via l'API (fixtures déterministes — coordonnées monde exactes,
 *  zéro dépendance viewport) puis retourne son id. */
async function seedElement(api: APIRequestContext, boardId: string, body: Record<string, unknown>): Promise<Record<string, any>> {
  const created = await api.post(`/api/boards/${boardId}/elements`, { data: body });
  expect(created.ok()).toBeTruthy();
  return (await created.json()).element;
}

/** Rectangle fixture — le serveur exige payload.shape (« Forme requise ») ; couleur paritaire blanc. */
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

/** Ouverture ATTENDUE du board : conteneur canvas monté ET rail undo/redo rendu — la même porte que
 *  openBoard de undo-redo.spec.ts. Sans elle, un premier appui clavier peut partir avant que React n'ait
 *  monté l'effet keydown (chargement async du board) et se perde silencieusement. */
async function gotoBoard(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('[data-history-button="undo"]')).toBeAttached({ timeout: 10_000 });
}

/** Pose un rectangle via raccourci R + clic au fond et referme l'édition automatique (même aide que
 *  undo-redo.spec.ts : le focus revient au board, Ctrl+… atteint la mappe pure hors champ éditable). */
async function armAndPlaceRectangle(page: Page, x: number, y: number): Promise<void> {
  await page.keyboard.press('r');
  await page.locator('.canvas-container').click({ position: { x, y } });
  const editor = page.locator('.shape-content-input');
  await expect(editor).toBeVisible({ timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0, { timeout: 5_000 });
}

/** Compteur des MUTATIONS serveur (POST/PATCH/DELETE d'éléments) vues par la page — preuve réseau de
 *  REQ-10 « aucune émission » quand presse-papiers/sélection sont vides. */
function trackElementMutations(page: Page): { count: () => number } {
  let n = 0;
  page.on('request', (request) => {
    const method = request.method();
    if ((method === 'POST' || method === 'PATCH' || method === 'DELETE') && /\/api\/(elements|boards\/[^/]+\/elements)/.test(request.url())) n += 1;
  });
  return { count: () => n };
}

const RECTANGLES = '.element-shape-rectangle';

test.describe('Copier/coller/couper/dupliquer (REQ-01..REQ-10)', () => {
  test('REQ-02/REQ-05 : collage sous le pointeur, copies sélectionnées immédiatement — et REQ-10 muet à vide', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // REQ-10 (phase 1) : RIEN n'est sélectionné ni dans le presse-papiers → les quatre combos sont des
    // no-ops silencieux — AUCUNE mutation serveur émise.
    const mutations = trackElementMutations(page);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+x');
    await page.keyboard.press('Control+d');
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(400);
    expect(mutations.count()).toBe(0);

    // Un rectangle posé au clavier+souris, tout sélectionné (Ctrl+A), puis copié et collé sous le pointeur.
    await armAndPlaceRectangle(page, 520, 360);
    await page.keyboard.press('Control+a');
    await page.mouse.move(780, 470); // dernière position pointeur = ancre du collage (REQ-02).
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');

    const shapes = page.locator(RECTANGLES);
    await expect(shapes).toHaveCount(2, { timeout: 5_000 }); // l'original + sa copie.
    // REQ-05 — sélection IMMÉDIATE des copies : exactement LA copie porte le anneau de sélection,
    // déplaçable/suppressible au geste suivant sans re-sélection.
    await expect(page.locator(`${RECTANGLES}.selected`)).toHaveCount(1);
    const copyBox = (await page.locator(`${RECTANGLES}.selected`).boundingBox())!;
    // L'ancre est la position monde du pointeur : la copie atterrit autour de (780, 470) écran.
    expect(Math.abs(copyBox.x - 780)).toBeLessThanOrEqual(8);
    expect(Math.abs(copyBox.y - 470)).toBeLessThanOrEqual(8);

    // La copie sélectionnée se supprime au geste suivant — l'ORIGINAL survit (preuve que la sélection
    // porte bien sur les copies seules).
    await page.keyboard.press('Delete');
    await expect(shapes).toHaveCount(1, { timeout: 5_000 });
    const board = await listElements(context.request, boardId);
    expect(board.length).toBe(1); // serveur : l'original intact, la copie supprimée.
  });

  test('REQ-02 (décision 2026-12-12) : Ctrl+V successifs empilent au même pas diagonal fixe', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    await armAndPlaceRectangle(page, 400, 300);
    await page.keyboard.press('Control+a');
    await page.mouse.move(650, 420); // une seule position d'ancre pour tous les collages.
    await page.keyboard.press('Control+c');

    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('Control+v');
      await expect(page.locator(RECTANGLES)).toHaveCount(2 + i, { timeout: 5_000 });
      await page.waitForTimeout(250); // marge : le compteur d'empilement progresse à la fin du collage.
    }

    // Ordre DOM = ordre de pose : [original, c1, c2, c3] — les ÉCARTS CONSECUTIFS entre copies sont tous
    // égaux (pas fixe) et diagonaux (Δx ≈ Δy > 0 ; px écran = monde × zoom).
    const boxes: Array<{ x: number; y: number }> = [];
    for (let i = 1; i <= 3; i += 1) boxes.push((await page.locator(RECTANGLES).nth(i).boundingBox())!);
    let stepX = -1;
    let stepY = -1;
    for (let i = 1; i < boxes.length; i += 1) {
      const dx = Math.round(boxes[i].x - boxes[i - 1].x);
      const dy = Math.round(boxes[i].y - boxes[i - 1].y);
      expect(Math.abs(dx)).toBeGreaterThan(0); // réellement décalé à chaque Ctrl+V.
      expect(Math.abs(dx - dy)).toBeLessThanOrEqual(3); // diagonal — les deux axes advances ensemble.
      if (stepX < 0) { stepX = dx; stepY = dy; }
      else { expect(Math.abs(dx - stepX)).toBeLessThanOrEqual(2); expect(Math.abs(dy - stepY)).toBeLessThanOrEqual(2); } // PAS FIXE.
    }
  });

  test('REQ-03/REQ-04 : presse-papiers de session — survit aux collages, vidé au reload (Ctrl+V muet)', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    await armAndPlaceRectangle(page, 500, 320);
    await page.keyboard.press('Control+a');
    await page.mouse.move(760, 480);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect(page.locator(RECTANGLES)).toHaveCount(2, { timeout: 5_000 });

    // Rechargement du board : presse-papiers mémoire de session vidé (REQ-04) — la pile undo aussi.
    await page.reload();
    await gotoBoard(page, `/#/board/${boardId}`); // même porte de readiness qu'à l'ouverture initiale.
    await expect(page.locator(RECTANGLES)).toHaveCount(2, { timeout: 5_000 }); // vérité serveur intacte.

    const mutations = trackElementMutations(page);
    await page.mouse.move(760, 480);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(500);
    expect(mutations.count()).toBe(0); // REQ-10 — collage vide : AUCUN appel émis.
    await expect(page.locator(RECTANGLES)).toHaveCount(2); // toujours que la pose d'origine + sa copie persistée.

    // Et le presse-papiers se repeuple APRÈS reload (session nouvelle) — le cycle repart proprement.
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await expect(page.locator(RECTANGLES)).toHaveCount(4, { timeout: 5_000 }); // tout re-copié, re-collé.
  });

  test('REQ-06 : n copies d\'UN collage = UNE seule entrée undo ; redo recrée à des ids remappés', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // Deux éléments distincts posés — UN seul collage de la sélection crée DEUX copies.
    await armAndPlaceRectangle(page, 430, 280);
    await armAndPlaceRectangle(page, 620, 400);
    await page.keyboard.press('Control+a');
    await page.mouse.move(760, 520);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    const shapes = page.locator(RECTANGLES);
    await expect(shapes).toHaveCount(4, { timeout: 5_000 });

    const idsBefore = async (): Promise<string[]> => (await listElements(context.request, boardId)).map((el) => String(el.id));
    const beforeIds = await idsBefore();

    // UN seul Ctrl+Z : TOUTES les copies disparaissent d'un geste — l'entrée est UNE pour le collage entier.
    await page.keyboard.press('Control+z');
    await expect(shapes).toHaveCount(2, { timeout: 5_000 });
    const afterUndoIds = await idsBefore();
    expect(afterUndoIds.length).toBe(2); // seuls les originaux restent — un SEUL Ctrl+Z a suffi.
    for (const id of afterUndoIds) expect(beforeIds).toContain(id); // ce sont bien les originaux survivants.

    // Ctrl+Y recrée les DEUX copies — à de NOUVEAUX ids serveurs (remapping « comme chez Miro »).
    await page.keyboard.press('Control+y');
    await expect(shapes).toHaveCount(4, { timeout: 5_000 });
    const afterRedoIds = await idsBefore();
    const recreated = afterRedoIds.filter((id) => !beforeIds.includes(id));
    expect(recreated.length).toBe(2); // exactement deux recréations.
    for (const id of recreated) {
      expect(beforeIds).not.toContain(id); // jamais l'ancien id de la copie annulée.
    }
  });

  test('REQ-09 : Ctrl+D ×2 empile deux doublons décalés et sélectionnés — presse-papiers INCHANGÉ (Ctrl+V re-colle la copie de l\'étape 1)', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    const page = await openBoard(context, boardId);

    // Étape 1 : poser R, tout sélectionner, COPIER — le presse-papiers ne contient QUE R. Le pointeur
    // reste sur le clic de pose : la première duplicate partira décalée d'un pas, jamais superposée.
    await armAndPlaceRectangle(page, 520, 360);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+c');

    // Étape 2 : Ctrl+D DEUX FOIS — exactement deux doublons décalés EMPILÉS.
    const shapes = page.locator(RECTANGLES);
    for (let i = 1; i <= 2; i += 1) {
      await page.keyboard.press('Control+d');
      await expect(shapes).toHaveCount(i + 1, { timeout: 5_000 }); // un seul doublon par appui.
      await page.waitForTimeout(300); // marge : le compteur dup progresse à la fin de chaque duplicate aboutie.
    }

    // Ordre DOM = ordre de pose : [R, d1, d2] — chaque doublon est RÉELLEMENT décalé de son ancêtre
    // (jamais superposé exactement) et les DEUX décalages sont diagonaux et ÉGAUX entre eux.
    const originalBox = (await shapes.nth(0).boundingBox())!;
    const firstBox = (await shapes.nth(1).boundingBox())!;
    const secondBox = (await shapes.nth(2).boundingBox())!;
    for (const [from, to] of [[originalBox, firstBox], [firstBox, secondBox]] as const) {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      expect(Math.abs(dx)).toBeGreaterThan(4); // réellement décalé — jamais superposé à l'ancêtre.
      expect(Math.abs(dy)).toBeGreaterThan(4);
      expect(Math.abs(dx - dy)).toBeLessThanOrEqual(3); // diagonal — les deux axes avancent ensemble.
    }
    const step1x = firstBox.x - originalBox.x;
    const step1y = firstBox.y - originalBox.y;
    const step2x = secondBox.x - firstBox.x;
    const step2y = secondBox.y - firstBox.y;
    expect(Math.abs(step1x - step2x)).toBeLessThanOrEqual(3); // empilement au MÊME pas entre les deux doublons.
    expect(Math.abs(step1y - step2y)).toBeLessThanOrEqual(3);

    // Les doublons sont sélectionnés après le DERNIER Ctrl+D — exactement LE plus récent porte l'anneau
    // (duplicates naissent sélectionnés, la sélection porte sur les copies créées).
    await expect(page.locator(`${RECTANGLES}.selected`)).toHaveCount(1);
    const selectedBox = (await page.locator(`${RECTANGLES}.selected`).boundingBox())!;
    expect(Math.abs(selectedBox.x - secondBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(selectedBox.y - secondBox.y)).toBeLessThanOrEqual(2);

    // Étape 3 — PREUVE « presse-papiers INCHANGÉ » : Ctrl+V ailleurs n'émet QU'UNE SEULE mutation serveur
    // (le POST de la copie, pas deux) et l'élément collé correspond au contenu copié à l'étape 1 :
    // mêmes dimensions que R, posé exactement sous le NOUVEAU pointeur — ancrage « premier collage » du
    // presse-papiers d'origine, preuve que les Ctrl+D n'ont ni lu ni écrit le presse-papiers (et son
    // compteur d'empilement toujours à zéro).
    const mutations = trackElementMutations(page);
    await page.mouse.move(820, 540);
    await page.keyboard.press('Control+v');
    await expect(shapes).toHaveCount(4, { timeout: 5_000 });
    expect(mutations.count()).toBe(1); // UN seul nouvel élément créé — pas deux.

    const pasted = page.locator(`${RECTANGLES}.selected`);
    await expect(pasted).toHaveCount(1); // la copie collée est sélectionnée immédiatement (REQ-05).
    const pasteBox = (await pasted.boundingBox())!;
    expect(Math.abs(pasteBox.width - originalBox.width)).toBeLessThanOrEqual(3); // contenu de l'étape 1 : dimensions de R.
    expect(Math.abs(pasteBox.height - originalBox.height)).toBeLessThanOrEqual(3);
    expect(Math.abs(pasteBox.x - 820)).toBeLessThanOrEqual(8); // posé sous le nouveau pointeur, ancrage premier collage.
    expect(Math.abs(pasteBox.y - 540)).toBeLessThanOrEqual(8);
  });

  test('REQ-07 : cadre + membres copiés ensemble — les copies-membres se rattachent au NOUVEAU cadre, originaux intacts', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    // Fixture serveur déterministe : un cadre 960×540 à l'origine + 3 membres entièrement couverts.
    const frame = await seedElement(context.request, boardId, { type: 'frame', x: 100, y: 100, w: 960, h: 540 });
    const members = [
      await seedShape(context.request, boardId, 200, 200),
      await seedShape(context.request, boardId, 500, 350),
      await seedShape(context.request, boardId, 800, 260),
    ];
    for (const member of members) {
      const patched = await context.request.patch(`/api/elements/${member.id}`, { data: { payload: { frameId: frame.id } } });
      expect(patched.ok()).toBeTruthy(); // rattachement fixture — le SERVEUR valide la cible comme au PATCH client.
    }

    const page = await openBoard(context, boardId);
    await page.keyboard.press('Control+a'); // tout : cadre + 3 membres (les pointeurs payload n'importent pas ici).
    await page.mouse.move(1050, 620);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');

    // Poll serveur : les 8 éléments présents ET chaque copie-membre rattachée par PATCH au NOUVEAU cadre.
    let after: Array<Record<string, any>> = [];
    await expect
      .poll(async () => {
        after = await listElements(context.request, boardId);
        const originals = new Set([String(frame.id), ...members.map((m) => String(m.id))]);
        const copies = after.filter((el) => !originals.has(String(el.id)));
        return copies.length === 4 && copies.every((el) => el.type === 'frame' || (el.payload?.frameId != null));
      }, { timeout: 10_000 })
      .toBeTruthy();

    const originals = new Set([String(frame.id), ...members.map((m) => String(m.id))]);
    const copyFrame = after.find((el) => !originals.has(String(el.id)) && el.type === 'frame');
    expect(copyFrame).toBeDefined(); // UNE copie de cadre — pas zéro, pas deux.
    const copyMembers = after.filter((el) => !originals.has(String(el.id)) && el.type !== 'frame');
    expect(copyMembers.length).toBe(3);

    // REQ-07 — chaque copie-membre pointe sur le NOUVEAU id du cadre copié (PATCH {payload:{frameId}},
    // jamais vers l'ancien cadre qui vit encore à sa place d'origine).
    for (const member of copyMembers) expect(String(member.payload.frameId)).toBe(String(copyFrame!.id));

    // Originaux INTACTS : le cadre source existe toujours et ses membres pointent TOUJOURS sur lui.
    const stillThere = after.find((el) => String(el.id) === String(frame.id));
    expect(stillThere).toBeDefined();
    for (const member of members) {
      const live = after.find((el) => String(el.id) === String(member.id))!;
      expect(String(live.payload.frameId)).toBe(String(frame.id));
      // Contenu/payload préservés : la copie n'a rien écrit sur l'original.
      expect(live.x).toBe(member.x);
    }

    // Disposition relative PRÉSERVÉE entre les copies : chaque vecteur copie→cadre recopie un vecteur
    // original→cadre (± 1 px — arrondis indépendants de spec.x/y, doctrine « coordonnées entières »).
    for (const member of copyMembers) {
      const dx = member.x - copyFrame!.x;
      const dy = member.y - copyFrame!.y;
      const matched = members.some((m) => Math.abs(m.x - frame.x - dx) <= 1 && Math.abs(m.y - frame.y - dy) <= 1);
      expect(matched).toBeTruthy(); // un original porte exactement ce décalage relatif.
    }
  });

  test('REQ-07 (cycle COMPLET) : après Ctrl+Z puis Ctrl+Y, les copies-membres se rattachent au NOUVEAU cadre recréé — frameLink rejoué à chaque cycle', async ({ context }) => {
    const boardId = await seedBoard(context.request);
    // Même fixture que le cas REQ-07 : un cadre 960×540 + 3 membres entièrement couverts.
    const frame = await seedElement(context.request, boardId, { type: 'frame', x: 100, y: 100, w: 960, h: 540 });
    const members = [
      await seedShape(context.request, boardId, 200, 200),
      await seedShape(context.request, boardId, 500, 350),
      await seedShape(context.request, boardId, 800, 260),
    ];
    for (const member of members) {
      const patched = await context.request.patch(`/api/elements/${member.id}`, { data: { payload: { frameId: frame.id } } });
      expect(patched.ok()).toBeTruthy();
    }

    const page = await openBoard(context, boardId);
    const originals = new Set([String(frame.id), ...members.map((m) => String(m.id))]);
    const isOriginal = (el: Record<string, any>): boolean => originals.has(String(el.id));

    // Collage initial : Ctrl+A + Ctrl+C + Ctrl+V sous le pointeur — 4 copies rattachées au cadre copié.
    await page.keyboard.press('Control+a');
    await page.mouse.move(1050, 620);
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    let firstCycle: Array<Record<string, any>> = [];
    await expect
      .poll(async () => {
        firstCycle = await listElements(context.request, boardId);
        const copies = firstCycle.filter((el) => !isOriginal(el));
        return copies.length === 4 && copies.every((el) => el.type === 'frame' || el.payload?.frameId != null);
      }, { timeout: 10_000 })
      .toBeTruthy();
    const copyFrameFirst = firstCycle.find((el) => !isOriginal(el) && el.type === 'frame')!;
    expect(copyFrameFirst).toBeDefined(); // UNE copie de cadre au premier cycle.
    await page.waitForTimeout(300); // marge : l'entrée d'historique est empilée pile après la dernière réponse serveur.

    // Ctrl+Z — les QUATRE copies disparaissent d'un geste (UNE entrée) ; seuls les originaux restent.
    await page.keyboard.press('Control+z');
    let afterUndo: Array<Record<string, any>> = [];
    await expect
      .poll(async () => {
        afterUndo = await listElements(context.request, boardId);
        return afterUndo.length === 4 && afterUndo.every(isOriginal);
      }, { timeout: 10_000 })
      .toBeTruthy();
    await page.waitForTimeout(300); // marge : l'annulée est rendue à la pile REDO juste après le dernier DELETE rejoué.

    // Ctrl+Y — le cadre ET ses membres sont recréés ; chaque copie-membre se rattache au NOUVEAU id du
    // cadre recréé (frameLink résolu via la map in-flight à CE rejeu) — jamais l'ancien id de copie.
    await page.keyboard.press('Control+y');
    let afterRedo: Array<Record<string, any>> = [];
    await expect
      .poll(async () => {
        afterRedo = await listElements(context.request, boardId);
        const copies = afterRedo.filter((el) => !isOriginal(el));
        return copies.length === 4 && copies.every((el) => el.type === 'frame' || el.payload?.frameId != null);
      }, { timeout: 10_000 })
      .toBeTruthy();

    const copyFrameRedo = afterRedo.find((el) => !isOriginal(el) && el.type === 'frame')!;
    expect(copyFrameRedo).toBeDefined(); // UN seul cadre recréé au rejeu.
    // Remapping : le nouveau cadre porte un id NEUF — jamais celui des copies du premier cycle.
    expect(String(copyFrameRedo.id)).not.toBe(String(copyFrameFirst.id));
    const firstCycleIds = new Set(firstCycle.filter((el) => !isOriginal(el)).map((el) => String(el.id)));
    for (const el of afterRedo.filter((candidate) => !isOriginal(candidate))) {
      expect(firstCycleIds.has(String(el.id))).toBeFalsy(); // toute recréation porte un id neuf.
    }
    // Le cœur du cas : chaque copie-membre du SECOND cycle pointe sur le NOUVEAU cadre — ni l'id de
    // l'ancien cadre copié (frameLink périmé), ni rien d'absent : preuve que le lien se rejoue intacte.
    const copyMembersRedo = afterRedo.filter((el) => !isOriginal(el) && el.type !== 'frame');
    expect(copyMembersRedo.length).toBe(3);
    for (const member of copyMembersRedo) {
      expect(String(member.payload.frameId)).toBe(String(copyFrameRedo.id));
      expect(String(member.payload.frameId)).not.toBe(String(copyFrameFirst.id));
    }
  });

  test('REQ-08/REQ-08b + INV-2 : couper un verrou autrui — refus nommé, élément sur place, le reste coupé et re-collable', async ({ context, browser }) => {
    const boardId = await seedBoard(context.request);
    const mine = await seedShape(context.request, boardId, 200, 200);
    const theirs = await seedShape(context.request, boardId, 500, 350);

    // Un SECOND membre (contexte navigateur séparé → propre jar cookies) protège « theirs ».
    const otherContext = await browser.newContext();
    const otherApi = otherContext.request;
    const pseudoB = await registerUser(otherApi);
    const lockRes = await otherApi.patch(`/api/elements/${theirs.id}`, { data: { lockLevel: 'protected' } });
    expect(lockRes.ok()).toBeTruthy(); // le serveur pose lockedBy = identité de la session B.

    try {
      const page = await openBoard(context, boardId);
      await expect(page.locator('.element.locked')).toHaveCount(1, { timeout: 5_000 }); // l'anneau verrou visible côté A.

      // Couper TOUTE la sélection (Ctrl+A) : le presse-papiers reçoit les DEUX éléments, puis le pipeline
      // gardé delete laisse « theirs » intacts avec son toast nommé — aucun DELETE émis contre lui.
      const deletes: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'DELETE' && /\/api\/elements\//.test(request.url())) deletes.push(request.url());
      });
      await page.keyboard.press('Control+a');
      await page.mouse.move(900, 560);
      await page.keyboard.press('Control+x');

      // Toast nommé EXACT de la matrice : poseur cité, éléments laissés intacts.
      await expect(page.locator('.toast')).toContainText(`Élément(s) verrouillé(s) par ${pseudoB}`, { timeout: 5_000 });
      await expect(page.locator('.toast')).toContainText('laissé(s) intact(s).');

      // INV-2 observable : AUCUN DELETE contre l'élément protégé ; le reste de la sélection est parti.
      expect(deletes.some((url) => url.includes(String(theirs.id)))).toBeFalsy();
      expect(deletes.some((url) => url.includes(String(mine.id)))).toBeTruthy();
      await expect(page.locator(`${RECTANGLES}.locked`)).toHaveCount(1); // verrouillé toujours là.

      // REQ-08 — le presse-papiers a reçu la sélection ENTIÈRE (verrou compris : une copie est une CRÉATION,
      // jamais un contournement de verrou) : Ctrl+V recrée DEUX éléments, y compris celui verrouillé.
      await page.keyboard.press('Control+v');
      let after: Array<Record<string, any>> = [];
      await expect
        .poll(async () => {
          after = await listElements(context.request, boardId);
          return after.length === 3; // theirs (laissé) + deux copies de la sélection coupée.
        }, { timeout: 10_000 })
        .toBeTruthy();

      const copyTheirs = after.find((el) => el.type === 'shape' && String(el.id) !== String(theirs.id));
      expect(copyTheirs).toBeDefined(); // une copie existe en plus de l'original protégé.
      for (const el of after.filter((candidate) => candidate.type === 'shape')) {
        if (String(el.id) !== String(theirs.id)) expect(el.lockLevel ?? 'none').not.toBe('protected'); // les copies naissent déverrouillées.
      }
    } finally {
      await otherContext.close();
    }
  });
});