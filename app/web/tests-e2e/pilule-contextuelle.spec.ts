/**
 * E2E headless « pilule contextuelle ancrée + menu ⋮ » (epic-toolbar-contextuel-element S1 —
 * REQ-01 / REQ-04 / REQ-05) : même infrastructure que copy-paste.spec.ts / versions-restauration.spec.ts —
 * app RÉELLE buildée, API et room WS réelles, fixtures posées via l'API REST (déterminisme coordonnées
 * monde exact). Le planner PUR du menu est couvert par web/tests/selection.test.ts ; cette spec prouve le
 * DOM réel :
 *  - REQ-01 : pilule ancrée affichée pour post-it / texte / forme / cadre et plus AUCUN
 *    `.element-actionbar` au DOM ni dans les feuilles de style chargées ;
 *  - REQ-04 : dispatch réel des entrées câblées du menu ⋮ — Copier (observé par un collage Ctrl+V qui ne
 *    peut naître que d'une copie presse-papiers), Dupliquer, Supprimer et Créer un cadre produisent
 *    l'effet observable attendu côté serveur ET DOM ;
 *  - REQ-05 : entrée sans engine grisée « bientôt » et inerte au clic FORCÉ (bouton disabled natif —
 *    jamais focusable ; l'inertie par flag pure est prouvée dans les suites unitaires).
 */
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';

/* User éphémère + board vierge via l'API réelle (cookie sid dans le jar du fixture `context`) — sort
 * l'id du board. Sorts et helpers typés comme copy-paste.spec.ts ; tous les tests ci-dessous passent
 * par le FIXTURE context de Playwright (baseURL de la config + jar partagé page/API). */
async function seedBoard(api: APIRequestContext): Promise<string> {
  const pseudo = `e2e-pilule-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await api.post('/api/register', { data: { pseudo, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();
  const created = await api.post('/api/boards', { data: { name: `Board pilule ${Date.now()}` } });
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

/** Page ouverte sur le board depuis le fixture `context` — la même porte d'attente que les specs existantes. */
async function openBoard(context: BrowserContext, boardId: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`/#/board/${boardId}`);
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('[data-history-button="undo"]')).toBeAttached({ timeout: 10_000 });
  return page;
}

/** Sélecteurs partagés du menu ⋮ — scopes explicites : la pilule porte elle-même un bouton « Supprimer »
 *  visible ; les assertions ciblent le POPOVER pour ne jamais tomber sur l'autre homonyme. */
const trigger = (page: Page) => page.getByRole('button', { name: 'Plus d’actions sur la sélection' });
const menuOf = (page: Page) => page.getByRole('group', { name: 'Plus d’actions sur la sélection' });

/** Sélectionne le premier élément donné et attend la pilule ancrée — brique commune des six cas. */
async function selectFirst(page: Page, elementLocator: string) {
  await page.locator(elementLocator).first().click();
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 }); // REQ-01 : la pilule monte.
}

// ---------- REQ-01 — pilule par type d'élément + classe plate disparue du DOM ET de la feuille ----------

/** Les quatre types de la ligne REQ-01, chacun sur son board vierge (aucune interférence possible) ;
 *  coordonnées monde sous le chrome titre (>250 px), cadre cliqué près de son coin haut-gauche pour que
 *  le point de clic reste toujours dans le conteneur quelle que soit l'emprise. */
for (const [label, body, elementClass] of [
  ['post-it', { type: 'sticky', x: 140, y: 260 }, '.element-sticky'],
  // Contenu saisi : une boîte texte VIDE serait une zone de clic dégénérée — la fixture porte du texte.
  ['texte', { type: 'text', x: 430, y: 260, payload: { content: 'Texte pilule' } }, '.element-text'],
  ['forme', { type: 'shape', x: 700, y: 260, payload: { shape: 'rectangle', color: '#ffffff' } }, '.element-shape-rectangle'],
] as const) {
  test(`REQ-01 — pilule ancrée sur un ${label} ; aucune .element-actionbar au DOM ni en CSS`, async ({ context }) => {
    const boardId = await seedBoard(context.request);
    await seedElement(context.request, boardId, body);

    const page = await openBoard(context, boardId);

    await selectFirst(page, elementClass);
    expect(await page.locator('.element-actionbar').count()).toBe(0); // REQ-01 — DOM propre.
    // La feuille chargée elle-même ne contient plus LA classe plate (aucun sélecteur ne la survole).
    const inStylesheets = await page.evaluate(() => {
      let found = false;
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) {
            // CSSStyleRule uniquement : les @media/@supports n'ont pas de selectorText propre.
            const selectorText = 'selectorText' in rule ? String((rule as CSSStyleRule).selectorText ?? '') : '';
            if (selectorText.includes('element-actionbar')) found = true;
          }
        } catch { /* feuille opaque improbable ici — ignorée sans fausse cause */ }
      }
      return found;
    });
    expect(inStylesheets, 'styles.css ne contient plus .element-actionbar').toBe(false);

  });
}

test('REQ-01 — pilule ancrée sur un cadre ; aucune .element-actionbar au DOM', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'frame', x: 940, y: 520, w: 300, h: 180 });

  const page = await openBoard(context, boardId);
  // Clic près du coin haut-gauche : le centre d'un cadre de 300×180 posé à ce bord peut sortir du conteneur.
  await page.locator('.element-frame').first().click({ position: { x: 25, y: 25 } });
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 }); // ratios cadre inclus dans la pilule.
  expect(await page.locator('.element-actionbar').count()).toBe(0);

});

// ---------- REQ-04 — dispatch réel des entrées câblées du menu ⋮ ----------

test('REQ-04 — « Dupliquer » du menu ⋮ crée la copie décalée (serveur + DOM)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 400, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  await menuOf(page).getByRole('button', { name: 'Dupliquer' }).click(); // entrée câblée sur performDuplicate.

  expect(await listElements(context.request, boardId)).toHaveLength(2); // copie POSTée côté serveur réel.
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(2, { timeout: 5_000 });
  await expect(menuOf(page)).toHaveCount(0); // le menu se referme après un choix câblé.

});

test('REQ-04 — « Copier » du menu ⋮ alimente le presse-papiers : Ctrl+V colle ensuite la copie', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 400, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  // Nom complet accessible (« Copier Ctrl + C ») : le sous-chaîne « Copier » matcherait aussi les
  // entrées grises « Copier le lien / en tant qu'image / le style » du même menu.
  await menuOf(page).getByRole('button', { name: 'Copier Ctrl + C' }).click(); // presse-papiers de session — zéro appel serveur.

  // Effacer le focus/clic hors élément puis Coller : la copie ne peut naître QUE du dispatch « Copier »
  // (le presse-papiers est vide après registration/seed — aucun Ctrl+C clavier n'a eu lieu).
  await page.mouse.click(120, 640); // point du canvas libre — déselectionne et ancre le collage.
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(1);
  await page.keyboard.press('Control+v');

  await expect.poll(async () => (await listElements(context.request, boardId)).length, { timeout: 5_000 }).toBe(2);
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(2, { timeout: 5_000 });

});

test('REQ-04 — « Supprimer » du menu ⋮ supprime l élément (DOM + serveur), scoped hors bouton pilule', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 400, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  // Ambiguïté assumée : la pilule ET le menu portent un « Supprimer » — l'assertion vise le POPOVER.
  await menuOf(page).getByRole('button', { name: 'Supprimer' }).click();

  await expect(page.locator('.element-shape-rectangle')).toHaveCount(0, { timeout: 5_000 }); // deleteAndRemove retire du rendu.
  expect(await listElements(context.request, boardId)).toHaveLength(0); // suppression réellement persistée.

});

test('REQ-04 — « Créer un cadre » du menu ⋮ pose le cadre englobant et attache la forme', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const shape = await seedElement(context.request, boardId, { type: 'shape', x: 400, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  await menuOf(page).getByRole('button', { name: 'Créer un cadre' }).click(); // barCreateFrame : bounding box + marge.

  await expect.poll(async () => (await listElements(context.request, boardId)).length, { timeout: 5_000 }).toBe(2);
  // ATTACHEMENT : la forme déverrouillée entièrement couverte rejoint le cadre via un PATCH séquentiel
  // APRÈS le POST du cadre — rejoué en boucle jusqu'à confirmation (pas de lecture figée intermédiaire).
  await expect.poll(
    async () => {
      const elements = await listElements(context.request, boardId);
      return (elements.find((el) => el.id === shape.id)?.payload?.frameId ?? null) as string | null;
    },
    { timeout: 5_000 },
  ).not.toBeNull(); // la forme porte un cadre parent.
  const elements = await listElements(context.request, boardId);
  expect(elements.find((el) => el.type === 'frame'), 'le cadre naît côté serveur (POST englobant)').toBeTruthy();
  await expect(page.locator('.element-frame')).toHaveCount(1, { timeout: 5_000 }); // rendu DOM observable.

});

// ---------- REQ-05 — inertie des entrées sans engine ----------

test('REQ-05 — entrée grisée « bientôt » : disabled visible et clic forcé inerte', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 400, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  const menu = menuOf(page);

  // État désactivé VISIBLE avec « bientôt » (REQ-05) sur deux entrées sans engine représentatives.
  const exportRow = menu.getByRole('button', { name: /Exporter au format/ });
  await expect(exportRow).toBeDisabled();
  await expect(menu.locator('.ctx-soon').first()).toBeVisible(); // marqueur « bientôt » rendu dans la rangée.
  const commentRow = menu.getByRole('button', { name: 'Ajouter un commentaire — bientôt' });
  await expect(commentRow).toBeDisabled();

  // Clic FORCÉ sur l'entrée désactivée : AUCUN effet (bouton disabled natif — le handler ne part jamais),
  // ni création serveur, ni fermeture du menu.
  await exportRow.click({ force: true });
  expect(await listElements(context.request, boardId)).toHaveLength(1);
  await expect(menu).toBeVisible();

});

// ---------- Placement toujours contenu (recette demandeur : parité Miro — le popover tient ENTIÈREMENT dans le cadre) ----------

/** Boîte entièrement à l'intérieur d'une autre (tolérance de flottants sub-pixel). */
function boxInside(inner: { x: number; y: number; width: number; height: number }, outer: { x: number; y: number; width: number; height: number }): boolean {
  return (
    inner.x >= outer.x - 0.5 &&
    inner.y >= outer.y - 0.5 &&
    inner.x + inner.width <= outer.x + outer.width + 0.5 &&
    inner.y + inner.height <= outer.y + outer.height + 0.5
  );
}

test('Menu ⋮ — ouvert près du bord bas-droit : entièrement dans le .canvas-container, puis remeublé au resize', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Forme basse et à droite (monde ≈ écran, viewport initial 1280×720) : la pilule s'ouvre près du bas
  // du cadre — ni « below » ni « above » ne tiennent pour un menu complet → c'est le BORAGE qui doit parler.
  await seedElement(context.request, boardId, { type: 'shape', x: 1060, y: 430, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  const menuBoxLocator = page.locator('.ctx-menu');
  await expect(menuBoxLocator).toBeVisible();

  // (1) Le menu ouvert depuis le bord bas-droit tient ENTIÈREMENT dans le conteneur overflow:hidden.
  let containerBox = (await page.locator('.canvas-container').boundingBox())!;
  let box = (await menuBoxLocator.boundingBox())!;
  expect(boxInside(box, containerBox), `menu ${JSON.stringify(box)} contenu dans ${JSON.stringify(containerBox)}`).toBe(true);

  // (2) Redimensionnement fenêtre avec le menu OUVERT : place() re-passe (listener resize → mutation directe)
  // et le menu est remeublé — il tient toujours dans un cadre plus bas qu'avant.
  await page.setViewportSize({ width: 1150, height: 620 });
  await expect
    .poll(async () => {
      const cb = (await page.locator('.canvas-container').boundingBox())!;
      const mb = (await menuBoxLocator.boundingBox())!;
      return boxInside(mb, cb);
    }, { timeout: 5_000 })
    .toBe(true); // sans re-placement live le popover resterait où il était — hors du cadre réduit.

});

test('Menu ⋮ — pose par défaut À DROITE de la pilule, bord haut aligné (parité capture Miro)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Forme centrale : le côté droit du cadre tient largement → AUCUNE bascule n'est légitime ici.
  await seedElement(context.request, boardId, { type: 'shape', x: 450, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  // Cadre assez haut pour que la pose alignée tienne ENTIÈREMENT (menu ≈ 652 px de haut) : dans un cadre
  // plus bas c'est le BORNAGE qui reprend la main — prouvé par les cas « bord bas-droit » ci-dessus.
  await page.setViewportSize({ width: 1400, height: 1000 });
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  const menuLocator = page.locator('.ctx-menu');
  await expect(menuLocator).toBeVisible();

  const pillBox = (await page.locator('.selection-pill').boundingBox())!;
  const menuBox = (await menuLocator.boundingBox())!;
  // Le menu pend À DROITE de la pilule (commence après son bord droit, écart positif).
  expect(menuBox.x, `menu ${JSON.stringify(menuBox)} à droite de la pilule ${JSON.stringify(pillBox)}`).toBeGreaterThanOrEqual(pillBox.x + pillBox.width);
  // Bord haut approximativement aligné sur la pilule (top:0 ancré — pas sous la barre).
  expect(Math.abs(menuBox.y - pillBox.y)).toBeLessThanOrEqual(24);

});

test('Pilule et menu se cachent au pan glissé ET RESTENT cachés après relâchement — le clic sur l’élément les fait revenir', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 450, y: 300, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  await trigger(page).click();
  await expect(page.locator('.ctx-menu')).toBeVisible();

  // Pan au clic droit glissé depuis le fond (parité Miro) — les variantes Espace+drag / milieu / Hand
  // passent par LE MÊME geste drag côté board : un cas suffit ici.
  await page.mouse.move(200, 600);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(320, 560, { steps: 4 }); // le geste de pan est ACTIF — caméra en mouvement.

  // Pendant le geste : pilule ET menu cachés immédiatement (parité Miro), sans toucher à la sélection.
  await expect(page.locator('.selection-pill')).toBeHidden();
  await expect(page.locator('.ctx-menu')).toBeHidden();

  await page.mouse.up({ button: 'right' });

  // Renégociation demandeur 2026-12-13 : le masquage posé par le pan GLISSÉ persiste au relâchement —
  // ils restent DISPARUS tant qu'aucun geste de sélection n'a eu lieu.
  await expect(page.locator('.selection-pill')).toBeHidden();
  await expect(page.locator('.ctx-menu')).toBeHidden();

  // C'est LE clic sur l'élément (geste de sélection canvas) qui fait revenir la pilule, comme Miro.
  await page.locator('.element-shape-rectangle').first().click();
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 });

  expect(await listElements(context.request, boardId)).toHaveLength(1); // pan + re-clic = aucun élément touché.

});

// ---------- Variante post-it (« La barre post-it affiche ses contrôles à la Miro » — epic-toolbar-contextuel-element) ----------

/** Pastille couleur de la rangée post-it (aria-label du registre pur STICKY_BAR_ENTRIES). */
const colorDot = (page: Page) => page.locator('.selection-pill').getByRole('button', { name: 'Couleur de remplissage' });

/** Hex → chaîne `rgb(...)` normalisée par le navigateur — comparaison du rendu réel. */
function expectedRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

test('REQ-06 — routage par type : le post-it affiche sa variante Miro ; un texte ensuite n affiche pas ses contrôles', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'sticky', x: 380, y: 260, payload: { color: '#fff7ad' } });
  // Texte décalé à droite : sticky par défaut 200×200 (380–580), texte auto-largeur à x=980 — les deux
  // variantes restent distinctes et cliquables dans le viewport 1280×720 sans chevauchement.
  await seedElement(context.request, boardId, { type: 'text', x: 980, y: 300, payload: { content: 'Texte autre variante' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  const pill = page.locator('.selection-pill');

  // La rangée post-it est là : police « Aa Auto » verbatim (« Convertir en » retirée à la demande du
  // demandeur 2026-12-13) + pastille couleur ACTIVE sur le fill stocké.
  await expect(pill.locator('.sticky-bar [data-control="font-family"]')).toBeVisible();
  const dot = colorDot(page);
  await expect(dot).toBeEnabled();
  await expect(dot).toHaveCSS('background-color', expectedRgb('#fff7ad'));

  // Décision Q1=B : squelette S1 inchangé — verrous nommés, Créer un cadre et menu ⋮ restent en surface.
  await expect(pill.getByRole('button', { name: 'Créer un cadre' })).toBeVisible();
  await expect(trigger(page)).toBeVisible();

  // Filets verticaux EXACTEMENT deux, aux positions du ticket : ENTRE line-height et la pastille couleur,
  // puis ENTRE la pastille et le commentaire (« interligne ‖ pastille couleur ‖ commentaire »). Séquence DOM
  // des enfants directs = ordre visuel de la rangée horizontale (le stepper taille porte .sticky-stepper).
  await expect(pill.locator('.sticky-bar-sep')).toHaveCount(2);
  const rowSequence = await pill.locator('.sticky-bar').evaluate((row) =>
    // Enfant direct → id de contrôle (data-control), filet, ou stepper taille (seul enfant sans data-control).
    Array.from(row.children, (child) => {
      if (child.classList.contains('sticky-bar-sep')) return 'sep';
      const control = child instanceof HTMLElement ? child.dataset.control : undefined;
      if (control !== undefined) return control;
      return child.className.includes('sticky-stepper') ? 'font-size' : '?';
    }));
  expect(rowSequence, 'ordre DOM complet de la rangée — filets aux seules positions du ticket').toEqual([
    'font-family', 'font-size',
    'bold', 'italic', 'underline',
    'align', 'bullets', 'link', 'line-height',
    'sep', 'color', 'sep', 'comment', 'lock',
  ]);

  // La pastille ouvre le popover des 16 couleurs figées, l'actif reflétant le fill réellement affiché.
  await dot.click();
  const popover = page.locator('.sticky-color-popover');
  await expect(popover).toBeVisible();
  await expect(popover.getByRole('button')).toHaveCount(16); // STICKY_COLORS — palette figée, jamais recopiée.
  await expect(popover.getByRole('button', { name: 'Pense-bête #fff7ad' })).toHaveClass(/active/);

  // Sélection d'un TEXTE ensuite : ses propres contrôles s'affichent, PAS ceux du post-it — le popover
  // couleur meurt avec la sélection et la palette encre texte/forme reprend la main sur la rangée.
  await page.locator('.element-text').first().click();
  await expect(pill).toBeVisible({ timeout: 5_000 });
  await expect(popover).toHaveCount(0);
  await expect(pill.locator('.sticky-bar [data-control="font-family"]')).toHaveCount(0); // variante post-it absente.
  await expect(pill.locator('.sticky-bar')).toHaveCount(0);
  await expect(pill.locator('.swatches button').first()).toBeVisible(); // palette texte inchangée (PALETTE).

});

test('REQ-04 / OKR-2 — repeindre depuis la pastille : PATCH {payload:{color}} puis persistance au rechargement du board', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fff7ad' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  await colorDot(page).click();
  // Swatch de la grille figée → onColor → barColor (mutateReserved + PATCH {payload:{color}} — pipeline E03/E02 inchangé).
  await page.locator('.sticky-color-popover').getByRole('button', { name: 'Pense-bête #6ea8fe' }).click();

  // Persistance serveur réelle : le payload porte la nouvelle couleur.
  await expect.poll(
    async () => (await listElements(context.request, boardId)).find((el) => el.id === sticky.id)?.payload?.color,
    { timeout: 5_000 },
  ).toBe('#6ea8fe');
  // Rendu repeint : le fond du post-it porte la couleur (le fill est lu depuis payload.color).
  await expect(page.locator('.element-sticky').first()).toHaveCSS('background-color', expectedRgb('#6ea8fe'), { timeout: 5_000 });

  // Rechargement complet du board : le geste quotidien survit — couleur persistée ET dot réaligné sur le fill réel.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await selectFirst(page, '.element-sticky');
  await colorDot(page).click();
  const popover = page.locator('.sticky-color-popover');
  await expect(popover.getByRole('button', { name: 'Pense-bête #6ea8fe' })).toHaveClass(/active/);

});

test('REQ-05 — variante post-it : contrôles grisés « bientôt » disabled, clic forcé inerte et popover jamais ouvert', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fff7ad' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  const pill = page.locator('.selection-pill');

  // Deux grisés représentatifs de la rangée : « Gras » (glyphe typographique) et « Alignement » (icône fine).
  for (const control of ['bold', 'align']) {
    await expect(pill.locator(`.sticky-bar [data-control="${control}"]`)).toBeDisabled();
  }

  // Clic FORCÉ sur le disabled : aucun effet — ni serveur, ni popover, ni fermeture de pilule (bouton natif).
  await pill.getByRole('button', { name: 'Gras' }).click({ force: true });
  expect(await listElements(context.request, boardId)).toHaveLength(1);
  await expect(page.locator('.sticky-color-popover')).toHaveCount(0);
  await expect(pill).toBeVisible();

});

test('INV-T2 — post-it verrouillé : contrôles de modification désactivés (pastille couleur comprise), squelette E02 intact', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fff7ad' } });
  // Verrou posé via l'API réelle (même PATCH que le pipeline E02 : /api/elements/:id, le board vient de la ligne)
  // avant l'ouverture du board.
  const patched = await context.request.patch(`/api/elements/${sticky.id}`, { data: { lockLevel: 'simple' } });
  expect(patched.ok()).toBeTruthy();

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky'); // la sélection reste TOUJOURS autorisée (matrice E02).

  // La pastille couleur est désactivée : impossible d ouvrir le popover — pas de geste muet possible.
  const dot = colorDot(page);
  await expect(dot).toBeDisabled();
  await dot.click({ force: true });
  await expect(page.locator('.sticky-color-popover')).toHaveCount(0);

  // Le « Verrouiller » de la rangée est également coupé ; lever/retrait nommés vivent dans le squelette S1.
  const pill = page.locator('.selection-pill');
  await expect(pill.getByRole('button', { name: 'Lever le verrou' })).toBeVisible(); // pipeline E02 intact (INV-T1).
  expect(await listElements(context.request, boardId)).toHaveLength(1);

});
