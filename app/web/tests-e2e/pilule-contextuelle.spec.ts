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
// Renégociation 2026-12-13 (« tout implémenté ») — miroirs LITTÉRAUX des rangées Miro (PAS d'import depuis
// src/selection.ts : les modules JSON de l'app cassent le transformateur Playwright). Ces séquences sont la
// double du registre pur + des filets ; toute réordonination UI se répercute ICI avec ses assertions.
const STICKY_ROW_MIRROR = [
  'element-type', 'sep', 'font-family', 'font-size', 'sep',
  'text-style', 'align', 'bullets', 'link', 'sep',
  'sticky-size', 'color', 'sep',
  'author', 'tag', 'emoji', 'sep',
  'comment', 'sep', 'lock', 'sep',
] as const;
const TEXT_ROW_MIRROR = [
  'element-type', 'font-family', 'font-size', 'sep',
  'bold', 'align', 'bullets', 'line-height', 'sep',
  'link', 'sep',
  'color', 'highlight',
  'comment', 'lock',
] as const;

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

/** Sélecteurs partagés du menu ⋮ — scopes explicites : sur d AUTRES types (cadre, multi-sélection) la pilule
 *  porte encore un bouton « Supprimer » visible ; les assertions ciblent le POPOVER par sécurité. */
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

/** Retouche demandeur 2026-12-13 — « Verrouiller · Protéger · Créer un cadre · Supprimer » retirés de la
 *  pilule MONO sur post-it, texte et forme (seuls les boutons de la capture visée) ; le menu ⋮ porte les
 *  actions câblées. Non-régression : le CADRE conserve son squelette complet — retouche strictement bornée
 *  aux trois types. L'état verrouillé (« Lever le verrou ») n'est PAS concerné (INV-T2, testé plus bas). */
for (const [label, body, elementClass] of [
  ['post-it', { type: 'sticky', x: 140, y: 260 }, '.element-sticky'],
  ['texte', { type: 'text', x: 500, y: 300, payload: { content: 'Squelette épuré' } }, '.element-text'],
  ['forme', { type: 'shape', x: 860, y: 260, payload: { shape: 'rectangle', color: '#ffffff' } }, '.element-shape-rectangle'],
] as const) {
  test(`Retouche 2026-12-13 — pilule ${label} sans Verrouiller/Protéger/Créer un cadre/Supprimer, menu ⋮ intact`, async ({ context }) => {
    const boardId = await seedBoard(context.request);
    await seedElement(context.request, boardId, body);

    const page = await openBoard(context, boardId);
    await selectFirst(page, elementClass);
    const pill = page.locator('.selection-pill');

    // Scopes d'exclusion : (1) MENU FERMÉ — le popover ⋮ est un enfant du DOM de la pilule et porte
    // « Supprimer » / « Verrouiller » ; (2) LA RANGÉE MIRO elle-même garde son contrôle « lock »
    // (`sticky-ctl` verbatim des captures Miro — ce n'est PAS le bouton plat visé par la retouche).
    const skeletonButton = (name: string) =>
      pill.locator('button:not(.ctx-menu button):not(.sticky-bar button)').filter({ hasText: name });
    for (const name of ['Verrouiller', 'Protéger', 'Créer un cadre', 'Supprimer']) {
      await expect(skeletonButton(name)).toHaveCount(0);
    }

    // Les actions vivent dans le menu ⋮ — « Créer un cadre » y est présent et actif.
    await trigger(page).click();
    await expect(menuOf(page).getByRole('button', { name: /Créer un cadre/ })).toBeEnabled();

    // AC#3 : l'effet part RÉELLEMENT du menu — « Verrouiller » ⋮ applique le verrou simple côté serveur.
    await menuOf(page).getByRole('button', { name: 'Verrouiller' }).click();
    await expect
      .poll(async () => {
        const elements = await listElements(context.request, boardId); // board à un SEUL élément posé ici.
        return (elements[0]?.lockLevel ?? 'none') as string;
      }, { timeout: 5_000 })
      .toBe('simple');

  });
}

/** Non-régression — le CADRE n'est pas dans les trois types visés : son squelette garde ses boutons. */
test('Retouche 2026-12-13 — non-régression : la pilule cadre CONSERVE Verrouiller/Protéger/Créer un cadre/Supprimer', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'frame', x: 400, y: 260, w: 300, h: 180 });

  const page = await openBoard(context, boardId);
  await page.locator('.element-frame').first().click({ position: { x: 25, y: 25 } });
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 });

  const pill = page.locator('.selection-pill');
  for (const name of ['Verrouiller', 'Protéger', 'Créer un cadre', 'Supprimer']) {
    await expect(pill.getByRole('button', { name })).toBeVisible();
  }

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
  // L'assertion vise le POPOVER par discipline de scope (d autres types portent encore un « Supprimer » pilule).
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
  // (Relevé live Miro 2026-12-14 : « Ajouter un commentaire » est câblé — remplacé ici par « Coller le style ».)
  const exportRow = menu.getByRole('button', { name: /Exporter au format/ });
  await expect(exportRow).toBeDisabled();
  await expect(menu.locator('.ctx-soon').first()).toBeVisible(); // marqueur « bientôt » rendu dans la rangée.
  const styleRow = menu.getByRole('button', { name: 'Coller le style — bientôt' });
  await expect(styleRow).toBeDisabled();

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
  // Cadre assez LARGE pour que la pose à droite tienne (la rangée forme S4 élargit la pilule mono-forme —
  // ≈ 1000 px : le côté droit n'est légitime qu'avec une marge) ET assez haut pour que l'alignement haute
  // tienne ENTIÈREMENT (menu ≈ 652 px de haut) : dans un cadre plus étroit ou plus bas c'est le BORNAGE /
  // le CLAMP horizontal qui reprennent la main — prouvé par les cas « bord bas-droit » ci-dessus.
  await page.setViewportSize({ width: 1700, height: 1000 });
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

test('REQ-06/REQ-08 — routage par type : le post-it affiche sa variante Miro ; un texte ensuite affiche SA variante S3 (swatches inline disparus)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'sticky', x: 380, y: 260, payload: { color: '#fcf4a1' } });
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
  await expect(dot).toHaveCSS('background-color', expectedRgb('#fcf4a1'));

  // Retouche demandeur 2026-12-13 : le squelette S1 ne porte plus Créer un cadre / Supprimer /
  // Verrouiller / Protéger sur les trois types à barre Miro — actions via le menu ⋮ câblé ; menu ⋮ présent.
  await expect(pill.getByRole('button', { name: 'Créer un cadre' })).toHaveCount(0);
  await expect(trigger(page)).toBeVisible();

  // Séquence DOM DÉRIVÉE du registre pur (renégociation 2026-12-13 « tout implémenté ») : chaque contrôle de
  // STICKY_BAR_ENTRIES dans l'ordre, filet après chaque id de STICKY_BAR_SEPARATORS_AFTER — plus aucune entrée
  // grisée : TOUS les contrôles post-it sont câblés et ACTIFS (directive demandeur).
  await expect(pill.locator('.sticky-bar-sep')).toHaveCount(STICKY_ROW_MIRROR.filter((entry) => entry === 'sep').length);
  const rowSequence = await pill.locator('.sticky-bar').evaluate((row) =>
    // Enfant direct → id de contrôle (data-control), filet, ou stepper taille (seul enfant sans data-control).
    Array.from(row.children, (child) => {
      if (child.classList.contains('sticky-bar-sep')) return 'sep';
      const control = child instanceof HTMLElement ? child.dataset.control : undefined;
      if (control !== undefined) return control;
      return child.className.includes('sticky-stepper') ? 'font-size' : '?';
    }));
  expect(rowSequence, 'ordre DOM complet de la rangée — miroir de STICKY_BAR_ENTRIES + filets').toEqual([...STICKY_ROW_MIRROR]);

  // La pastille ouvre le popover des 16 couleurs figées, l'actif reflétant le fill réellement affiché.
  await dot.click();
  const popover = page.locator('.sticky-color-popover');
  await expect(popover).toBeVisible();
  await expect(popover.getByRole('button')).toHaveCount(16); // STICKY_COLORS — palette figée, jamais recopiée.
  await expect(popover.getByRole('button', { name: 'Pense-bête #fcf4a1' })).toHaveClass(/active/);

  // Sélection d'un TEXTE ensuite : c'est SA variante S3 qui s'affiche — le popover couleur post-it meurt avec
  // la sélection ; les swatches inline du texte ont DISPARU du DOM de la pilule (remplacés par la rangée Miro).
  await page.locator('.element-text').first().click();
  await expect(pill).toBeVisible({ timeout: 5_000 });
  await expect(popover).toHaveCount(0);
  // La rangée texte remplace la rangée post-it : classe .sticky-bar partagée (recette S2 réutilisée) au contenu
  // propre — miroir de TEXT_BAR_ENTRIES + filets.
  await expect(pill.locator('.sticky-bar')).toHaveCount(1); // la rangée post-it a cédé sa place à la variante texte.
  await expect(pill.getByRole('button', { name: 'Pense-bête #fcf4a1' })).toHaveCount(0); // contenu post-it mort avec la sélection.
  const textRowSequence = await pill.locator('.sticky-bar').evaluate((row) =>
    Array.from(row.children, (child) => {
      if (child.classList.contains('sticky-bar-sep')) return 'sep';
      const control = child instanceof HTMLElement ? child.dataset.control : undefined;
      if (control !== undefined) return control;
      return child.className.includes('sticky-stepper') ? 'font-size' : '?';
    }));
  expect(textRowSequence, 'ordre DOM de la rangée texte — miroir de TEXT_BAR_ENTRIES + filets').toEqual([...TEXT_ROW_MIRROR]);
  await expect(pill.locator('[data-control="font-size"] .text-fontsize-value')).toHaveText('16');
  await expect(pill.locator('.swatches')).toHaveCount(0); // S3 : les swatches inline ne sont plus au DOM pour le texte.

});

test('REQ-04 / OKR-2 — repeindre depuis la pastille : PATCH {payload:{color}} puis persistance au rechargement du board', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fcf4a1' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  await colorDot(page).click();
  // Swatch de la grille figée → onColor → barColor (mutateReserved + PATCH {payload:{color}} — pipeline E03/E02 inchangé).
  await page.locator('.sticky-color-popover').getByRole('button', { name: 'Pense-bête #7cc4fb' }).click();

  // Persistance serveur réelle : le payload porte la nouvelle couleur.
  await expect.poll(
    async () => (await listElements(context.request, boardId)).find((el) => el.id === sticky.id)?.payload?.color,
    { timeout: 5_000 },
  ).toBe('#7cc4fb');
  // Rendu repeint : le fond du post-it porte la couleur (le fill est lu depuis payload.color).
  await expect(page.locator('.element-sticky').first()).toHaveCSS('background-color', expectedRgb('#7cc4fb'), { timeout: 5_000 });

  // Rechargement complet du board : le geste quotidien survit — couleur persistée ET dot réaligné sur le fill réel.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await selectFirst(page, '.element-sticky');
  await colorDot(page).click();
  const popover = page.locator('.sticky-color-popover');
  await expect(popover.getByRole('button', { name: 'Pense-bête #7cc4fb' })).toHaveClass(/active/);

});

test('Renégociation 2026-12-13 « tout implémenté » / P-1 : variante post-it — AUCUN contrôle grisé, badge « bientôt » absent et clic fonctionnel réel', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fcf4a1' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  const pill = page.locator('.selection-pill');

  // Directive demandeur : « je ne veux plus d’icône grisée, plus de Bientôt » — TOUS les contrôles déverrouillés
  // sont ACTIFS et le badge « bientôt » a disparu du DOM de la pilule.
  const controls = pill.locator('.sticky-bar [data-control]');
  const count = await controls.count();
  expect(count, 'la rangée porte bien ses contrôles').toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    await expect(controls.nth(index)).toBeEnabled();
  }
  await expect(pill.getByText('bientôt')).toHaveCount(0);

  // Clic FONCTIONNEL prouvé côté serveur : Type de texte → Gras pose payload.bold (rendu immédiat + persisté).
  await pill.locator('.sticky-bar [data-control="text-style"]').click();
  const stylePopover = page.getByRole('group', { name: 'Style de la police' });
  await expect(stylePopover).toBeVisible({ timeout: 3_000 });
  await stylePopover.locator('[data-format-flag="bold"]').click();
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === sticky.id);
    return row?.payload?.bold;
  }, { timeout: 5_000 }).toBe(true);

});

test('INV-T2 — post-it verrouillé : contrôles de modification désactivés (pastille couleur comprise), squelette E02 intact', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 280, payload: { color: '#fcf4a1' } });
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

  // Lever/retrait nommés vivent dans l'affichage d'état du squelette S1 (jamais retiré — retouche 2026-12-13).
  const pill = page.locator('.selection-pill');
  await expect(page.locator('.lock-badge').first()).toBeVisible(); // Parité Miro 2026-12-14 : état prouvé par le badge, la chip « Lever le verrou » a quitté la barre.
  expect(await listElements(context.request, boardId)).toHaveLength(1);

});

// ---------- Variante texte (« La barre texte porte taille et encre câblées comme Miro » — epic-toolbar-contextuel-element S3) ----------

/** Pastille ENCRE « Couleur du texte » (aria-label du registre pur TEXT_BAR_ENTRIES). `exact: true` : sans cela
 *  le sous-chaîne matcherait aussi les swatches du popover (« Couleur du texte #xxxxxx », enfants de la pilule).
 *  Une seule copie de PALETTE côté composant — réutilisée telle quelle, jamais recopiée. */
const textInkDot = (page: Page) => page.locator('.selection-pill').getByRole('button', { name: 'Couleur du texte', exact: true });
/** Stepper taille WIRÉ ▴/▾ — nom accessible construit depuis le label du registre. */
const sizeButton = (page: Page, direction: 'augmenter' | 'diminuer') => page.locator('.selection-pill').getByRole('button', { name: `Taille de police (${direction})`, exact: true });
/** Affichage de la taille RÉELLEMENT rendue — miroir de planTextBar.currentFontSize (jamais une valeur inventée). */
const fontSizeValue = (page: Page) => page.locator('.selection-pill .text-fontsize-value');

const fontSizeOnServer = async (api: APIRequestContext, boardId: string, elementId: string): Promise<unknown> =>
  (await listElements(api, boardId)).find((el) => el.id === elementId)?.payload?.fontSize;

/** Matrice REQ-08/REQ-09 routage : chaque type affiche SA variante — le texte porte la rangée S3 et la forme sa
 *  variante S4, toutes deux SANS swatches inline ; seul le mode groupe (S5) garde encore la palette plate. */
test('REQ-08/REQ-09 routage — texte : variante Miro sans swatches ; forme : variante S4 sans swatches', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'text', x: 420, y: 300, payload: { content: 'Texte variante' } });
  await seedElement(context.request, boardId, { type: 'shape', x: 760, y: 380, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  const pill = page.locator('.selection-pill');

  // TEXTE : sa variante propre — stepper taille WIRÉ, pastille encre « Couleur du texte », AUCUN .swatches.
  await selectFirst(page, '.element-text');
  await expect(fontSizeValue(page)).toHaveText('16', { timeout: 5_000 }); // EDGE défaut : LA taille rendue stockée par le serveur.
  await expect(textInkDot(page)).toBeVisible();
  await expect(pill.locator('.sticky-bar-sep')).toHaveCount(3); // après font-size · line-height · lien — le filet « fill » est mort avec l'entrée.
  await expect(pill.locator('.swatches')).toHaveCount(0); // S3 : swatches inline disparus du DOM de la pilule texte.

  // FORME : c'est SA variante S4 qui s'affiche — rangée avec l'icône unique « Autres formes » en tête (sans doublon
  // [data-control="shape"]), DEUX pastilles couleur et cinq filets ; les swatches inline ont DISPARU du DOM.
  await page.locator('.element-shape-rectangle').first().click();
  await expect(pill).toBeVisible({ timeout: 5_000 });
  await expect(pill.locator('[data-control="element-type"]')).toBeVisible(); // icône unique « Autres formes » de la rangée forme.
  await expect(pill.locator('[data-control="shape"]')).toHaveCount(0); // doublon ▢ supprimé.
  await expect(pill.getByRole('button', { name: 'Remplissage, couleur et opacité' })).toBeVisible();
  await expect(pill.locator('.swatches')).toHaveCount(0); // S4 : swatches inline disparus du DOM de la pilule forme.
});

/** REQ-04 / OKR-2 — le geste quotidien taille : ▴ émet le PATCH {payload:{fontSize}}, le rendu suit, le board
 *  rechargé repart de la taille réellement rendue. */
test('REQ-04 / OKR-2 — stepper WIRÉ ▴/▾ : PATCH {payload:{fontSize}} puis persistance au rechargement', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const text = await seedElement(context.request, boardId, { type: 'text', x: 500, y: 340, payload: { content: 'Taille pilote' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-text');
  // EDGE défaut : texte semé SANS fontSize — le serveur stocke la taille réellement rendue (16) ; le stepper part de là.
  await expect(fontSizeValue(page)).toHaveText('16');

  await sizeButton(page, 'augmenter').click();
  await expect.poll(async () => fontSizeOnServer(context.request, boardId, text.id), { timeout: 5_000 }).toBe(17);
  // Le rendu réel suit le payload — le DOM porte la taille stockée (miroir `fontSize ?? 16` côté CanvasBoard).
  await expect(page.locator('.element-text').first()).toHaveCSS('font-size', '17px', { timeout: 5_000 });

  // Second geste APRÈS confirmation serveur — continue depuis la taille réellement rendue (jamais une valeur inventée).
  await sizeButton(page, 'augmenter').click();
  await expect.poll(async () => fontSizeOnServer(context.request, boardId, text.id), { timeout: 5_000 }).toBe(18);

  // Rechargement complet du board : le geste quotidien survit ET le stepper repart de la taille persistée.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await selectFirst(page, '.element-text');
  await expect(fontSizeValue(page)).toHaveText('18');
});

/** REQ-04 / OKR-2 — encre : la pastille ouvre la palette PALETTE (six couleurs dont l'encre), repeint via onColor/barColor
 *  existants, l'actif et le dot suivent le rendu réel, persistance au rechargement. */
test('REQ-04 / OKR-2 — pastille encre : palette encre+six, repeint puis survit au reload', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const text = await seedElement(context.request, boardId, { type: 'text', x: 500, y: 340, payload: { content: 'Encre pilote' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-text');
  const dot = textInkDot(page);
  await expect(dot).toBeEnabled();
  // Le dot affiche l'encre RÉELLEMENT rendue (EDGE défaut #1f2328 — jamais une couleur inventée).
  await expect(dot).toHaveCSS('background-color', expectedRgb('#1f2328'));

  await dot.click();
  const popover = page.locator('.sticky-color-popover.text-palette');
  await expect(popover).toBeVisible();
  await expect(popover.getByRole('button')).toHaveCount(6); // PALETTE réutilisée TELLE QUELLE — six couleurs dont l'encre, jamais recopiée.
  await expect(popover.getByRole('button', { name: 'Couleur du texte #1f2328' })).toHaveClass(/active/);

  await popover.getByRole('button', { name: 'Couleur du texte #e03131' }).click();
  // Persistance serveur réelle (même pipeline barColor que les swatches inline : PATCH {payload:{color}}).
  await expect.poll(
    async () => (await listElements(context.request, boardId)).find((el) => el.id === text.id)?.payload?.color,
    { timeout: 5_000 },
  ).toBe('#e03131');
  // Rendu repeint : le texte porte la couleur ; le choix consomme le popover comme le menu rail.
  await expect(page.locator('.element-text').first()).toHaveCSS('color', expectedRgb('#e03131'), { timeout: 5_000 });
  await expect(popover).toHaveCount(0);

  // Rechargement complet : couleur persistée, dot ET actif réalignés sur la couleur réellement rendue.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await selectFirst(page, '.element-text');
  await textInkDot(page).click();
  const reloaded = page.locator('.sticky-color-popover.text-palette');
  await expect(reloaded.getByRole('button', { name: 'Couleur du texte #e03131' })).toHaveClass(/active/);
});

/** Renégociation demandeur 2026-12-13 (« plus d'icône grisée, plus de bientôt ») : la rangée texte est TOUTE active. */
test('Renégociation 2026-12-13 « tout implémenté » / P-7 : variante texte — AUCUN contrôle grisé et clic fonctionnel réel', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const text = await seedElement(context.request, boardId, { type: 'text', x: 500, y: 340, payload: { content: 'Inertie pilote' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-text');
  const pill = page.locator('.selection-pill');

  // Directive demandeur : « je ne veux plus d’icône grisée, plus de Bientôt » — TOUS les contrôles déverrouillés
  // sont ACTIFS, le badge « bientôt » a disparu du DOM et l'entrée fill fantôme n'existe pas.
  const controls = pill.locator('.sticky-bar [data-control]');
  const count = await controls.count();
  expect(count, 'la rangée porte bien ses contrôles').toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    await expect(controls.nth(index)).toBeEnabled();
  }
  await expect(pill.getByText('bientôt')).toHaveCount(0);
  await expect(page.locator('.sticky-bar [data-control="fill"]')).toHaveCount(0); // pas de remplissage sur une boîte texte (Miro).

  // Clic FONCTIONNEL prouvé côté serveur : Gras → popover Type de texte → payload.bold posé et persisté.
  await pill.locator('.sticky-bar [data-control="bold"]').click();
  const stylePopover = page.getByRole('group', { name: 'Style de la police' });
  await expect(stylePopover).toBeVisible({ timeout: 3_000 });
  await stylePopover.locator('[data-format-flag="bold"]').click();
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === text.id);
    return row?.payload?.bold;
  }, { timeout: 5_000 }).toBe(true);
});

/** REQ-07 / INV-T2 — texte verrouillé : stepper et pastille coupés (impossible d'ouvrir la pastille) ; le
 *  squelette S1 garde le lever de verrou nommé — jamais muet. */
test('INV-T2 / REQ-07 — texte verrouillé : stepper et pastille désactivés, squelette E02 intact', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const text = await seedElement(context.request, boardId, { type: 'text', x: 500, y: 340, payload: { content: 'Verrou pilote' } });
  // Verrou posé via l'API réelle (même PATCH que le pipeline E02) avant l'ouverture du board.
  const patched = await context.request.patch(`/api/elements/${text.id}`, { data: { lockLevel: 'simple' } });
  expect(patched.ok()).toBeTruthy();

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-text'); // la sélection reste TOUJOURS autorisée (matrice E02).
  const pill = page.locator('.selection-pill');

  await expect(sizeButton(page, 'augmenter')).toBeDisabled();
  await expect(sizeButton(page, 'diminuer')).toBeDisabled();
  const dot = textInkDot(page);
  await expect(dot).toBeDisabled();
  // Clic forcé : impossible d'ouvrir le popover — pas de geste muet possible (bouton nativement disabled).
  await dot.click({ force: true });
  await page.waitForTimeout(150); // laisse passer le délai d'un éventuel handler avant de conclure à l'inertie.
  await expect(page.locator('.sticky-color-popover.text-palette')).toHaveCount(0);

  // Lever le verrou nommé vit dans le squelette S1 inchangé — pipeline E02 intact (INV-T1).
  await expect(page.locator('.lock-badge').first()).toBeVisible(); // Parité Miro 2026-12-14 : badge d'état, plus de chip dans la barre.
  expect(await listElements(context.request, boardId)).toHaveLength(1);
});

/** INV-T1 / E02 — la variante S3 est du chrome : l'édition par double-clic (champ → commit blur/Échap) reste
 *  exactement celle d'E02 ; les raccourcis clavier de l'édition ne sont pas avalés par la pilule. */
test('E02 intact — double-clic édite le texte malgré la variante S3, commit Échap inchangé', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const text = await seedElement(context.request, boardId, { type: 'text', x: 500, y: 340, payload: { content: 'Édition pilote' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-text');
  await expect(fontSizeValue(page)).toHaveText('16'); // la variante est bien montée (chrome S3 présent).

  const element = page.locator('.element-text').first();
  await element.dblclick({ delay: 50 });
  const editor = page.locator('.text-input');
  await expect(editor).toBeVisible(); // E02 : double-clic → champ, refus LCK-1 non concerné ici (verrou none).

  // Saisie puis Échap valide via blur — raccourcis d'édition E02 inchangés par la variante. fill() remplace le
  // contenu sans geste pointeur (le autofocus + frappe native du champ suffiraient ; pas de clic parasite).
  await editor.fill('Édition pilote !');
  await page.keyboard.press('Escape');
  await expect.poll(
    async () => (await listElements(context.request, boardId)).find((el) => el.id === text.id)?.payload?.content,
    { timeout: 5_000 },
  ).toBe('Édition pilote !'); // commit E02 intact.

  expect(await listElements(context.request, boardId)).toHaveLength(1); // aucun élément parasite créé.
});

// ---------- Variante forme (« La barre forme choisit sa forme et ses couleurs comme Miro » — epic-toolbar-contextuel-element S4) ----------

/** Icône unique « Autres formes » de la rangée forme (data-control du registre pur SHAPE_BAR_ENTRIES). */
const shapeSelectorBtn = (page: Page) => page.locator('.selection-pill [data-control="element-type"]');
/** Les DEUX pastilles couleur de la rangée forme (aria-labels du registre — champ unique payload.color). `exact`
 *  évite que le sous-chaîne « Couleur du texte » ne matche aussi les swatches « Couleur du texte #xxxxxx ». */
const shapeTextDot = (page: Page) => page.locator('.selection-pill').getByRole('button', { name: 'Couleur du texte', exact: true });
const shapeFillDot = (page: Page) => page.locator('.selection-pill').getByRole('button', { name: 'Remplissage, couleur et opacité' });
/** Popover grille « Autres formes » : 12 formes pliées + « Plus de formes » → 27 formes de SHAPE_OPTIONS. */
const shapeSelectorPopover = (page: Page) => page.locator('.shape-grid-popover');

const UNDO = '[data-history-button="undo"]';
const REDO = '[data-history-button="redo"]';

const shapePayloadOnServer = async (api: APIRequestContext, boardId: string, elementId: string): Promise<Record<string, any>> =>
  ((await listElements(api, boardId)).find((el) => el.id === elementId)?.payload ?? {}) as Record<string, any>;

/** REQ-09 / REQ-04·OKR-2 — le geste quotidien forme : l'icône unique « Autres formes » ouvre la grille Miro
 *  (12 formes + « Plus de formes » → 27) avec la forme réelle marquée active ; choisir « Ellipse » émet le PATCH
 *  {payload:{shape}}, le rendu suit, l'état survit au rechargement — et undo/redo rejouent le geste avant/après. */
test('REQ-09 icône « Autres formes » : conversions ellipse puis triangle persistantes via listElements après rechargement + undo/redo du geste', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const shape = await seedElement(context.request, boardId, { type: 'shape', x: 500, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');

  // « Convertir en » et le doublon [data-control="shape"] sont ABSENTS du DOM ; seule l'icône « Autres formes » est présente.
  await expect(page.getByText('Convertir en')).toHaveCount(0);
  await expect(page.locator('.selection-pill [data-control="shape"]')).toHaveCount(0);
  await expect(shapeSelectorBtn(page)).toBeEnabled();

  // La grille s'ouvre pliée sur les 12 PREMIÈRES entrées Miro (4 de vrais types + 8 formes) et déplie le set
  // COMPLET des 23 vraies formes — seules les cases SHAPE portent data-kind ; la forme RÉELLEMENT rendue est active.
  await shapeSelectorBtn(page).click();
  const selector = shapeSelectorPopover(page);
  await expect(selector).toBeVisible();
  await expect(selector.locator('button[data-kind]')).toHaveCount(8); // formes de la page initiale (les 4 entrées « vrais types » n'ont pas de data-kind).
  await expect(selector.getByRole('button', { name: 'Rectangle — forme actuelle' })).toHaveClass(/active/);
  await selector.locator('[data-shape-grid-toggle="expand"]').click();
  await expect(selector.locator('button[data-kind]')).toHaveCount(23); // TOUTES les vraies formes — aligné sur SWITCH_TYPE_OPTIONS (renégociation « vrais types »).

  // Conversion en ellipse : PATCH {payload:{shape:'ellipse'}} via barPickShape → barShapeChange (pipeline mutateReserved + recordPatchGesture).
  await selector.getByRole('button', { name: 'Ellipse', exact: true }).click();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('ellipse');
  // Rendu converti : le DOM porte la nouvelle silhouette — l'ancienne a disparu.
  await expect(page.locator('.element-shape-ellipse')).toHaveCount(1, { timeout: 5_000 });
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(0);
  await expect(selector).toHaveCount(0); // le choix consomme le popover comme un menu rail.

  // Undo/redo du geste forme DANS la session (la pile d'historique est personnelle ET en mémoire — doctrine E04)
  // : le before/after enregistré rejoue rectangle, puis l'ellipse revient. Rendu et serveur suivent les deux pas.
  await page.locator(UNDO).click();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('rectangle');
  await expect(page.locator('.element-shape-rectangle')).toHaveCount(1, { timeout: 5_000 }); // rendu rejoué aussi.
  await page.locator(REDO).click();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('ellipse');

  // Seconde conversion du même geste quotidien — « ellipse/triangle » : la grille convertit encore,
  // émet PATCH {payload:{shape:'triangle'}} via barPickShape → barShapeChange ; l'actif suit la forme réellement rendue.
  await shapeSelectorBtn(page).click();
  const secondPass = shapeSelectorPopover(page);
  await expect(secondPass.getByRole('button', { name: 'Ellipse — forme actuelle' })).toHaveClass(/active/);
  await secondPass.getByRole('button', { name: 'Triangle', exact: true }).click();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('triangle');
  // Rendu converti : le DOM porte la silhouette triangle — les deux précédentes ont disparu.
  await expect(page.locator('.element-shape-triangle')).toHaveCount(1, { timeout: 5_000 });

  // Raccourcis clavier Ctrl+Z / Ctrl+Y (S-2) : rétablissent ellipse puis rejouent triangle.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('ellipse');
  await page.keyboard.press('Control+y');
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('triangle');

  // Rechargement complet du board : la conversion survit via listElements ET la grille repart de la forme réellement rendue.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).shape, { timeout: 5_000 }).toBe('triangle'); // persistance lue après rechargement.
  await selectFirst(page, '.element-shape-triangle');
  await shapeSelectorBtn(page).click();
  await expect(shapeSelectorPopover(page).getByRole('button', { name: 'Triangle — forme actuelle' })).toHaveClass(/active/);
});

/** REQ-04/OKR-2 couleurs — les DEUX pastilles écrivent le champ UNIQUE payload.color : EDGE défaut (blanc réellement
 *  rendu, JAMAIS l'encre texte), repeint via barColor existant, survie au rechargement et actif réel de palette. */
test('REQ-04/OKR-2 — les DEUX pastilles forme repeignent payload.color ; blanc par défaut jamais l encre ; survie au reload', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Forme semée avec le BLANC PARITAIRE explicite : la couleur réellement rendue (`payload.color ?? '#ffffff'`) est
  // LA vérité des deux pastilles. Le repli pur `?? '#ffffff'` (JAMAIS l'encre #1f2328 du plan texte S3) est couvert
  // par les suites unitaires — via l'API réelle un POST de forme reçoit le DEFAULT_COLOR serveur si color omis.
  const shape = await seedElement(context.request, boardId, { type: 'shape', x: 500, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');

  // Parité Miro P-2 (renégociation + plan parité) : chacun des DEUX contrôles porte SA PROPRE vérité : la pastille
  // FILL affiche le fill réellement rendu ; A̲ porte l'ENCRE du texte sur sa barre interne (.shape-text-color-bar).
  const textDot = shapeTextDot(page);
  const fillDot = shapeFillDot(page);
  await expect(textDot).toBeEnabled();
  await expect(fillDot).toBeEnabled();
  await expect(fillDot).toHaveCSS('background-color', expectedRgb('#ffffff')); // le FILL réellement rendu (#ffffff par défaut).
  // Miroir A̲ : la barre de la pastille porte EXACTEMENT l'encre rendue du contenu — jamais une couleur inventée.
  const barColor = await textDot.locator('.shape-text-color-bar').evaluate((node) => getComputedStyle(node).backgroundColor);
  const inkRendered = await page.locator('.element-shape-rectangle .shape-content').first().evaluate((node) => getComputedStyle(node).color);
  expect(barColor, 'A̲ : la barre porte l encre réellement rendue du contenu').toBe(inkRendered);

  // Pastille « Remplissage » — palette MIRO des 24 couleurs (dont transparent) ; #ff6464 ∈ palette Miro réelle.
  await fillDot.click();
  const fillPalette = page.getByRole('group', { name: 'Remplissage, couleur et opacité de la forme' });
  await expect(fillPalette).toBeVisible();
  await fillPalette.locator('[data-color="#ff6464"]').click();

  // Persistance serveur réelle (PATCH {payload:{color}}) + calque de peinture repeint.
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).color, { timeout: 5_000 }).toBe('#ff6464');
  await expect(page.locator('.element-shape-rectangle .shape-paint').first()).toHaveCSS('background-color', expectedRgb('#ff6464'), { timeout: 5_000 });

  // A̲ — couleur du texte INDÉPENDANTE (payload.textColor, champ séparé du fill) : palette MIRO des 23 couleurs.
  await textDot.click();
  const inkPalette = page.getByRole('group', { name: 'Couleur du texte de la forme' });
  await expect(inkPalette).toBeVisible();
  await inkPalette.locator('[data-color="#305bab"]').click();
  await expect.poll(async () => (await shapePayloadOnServer(context.request, boardId, shape.id)).textColor, { timeout: 5_000 }).toBe('#305bab');

  // Rechargement complet : les DEUX gestes survivent ; contrôles réalignés sur la vérité réellement rendue.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await selectFirst(page, '.element-shape-rectangle');
  await expect(shapeFillDot(page)).toHaveCSS('background-color', expectedRgb('#ff6464'));
  const reloadedBar = await shapeTextDot(page).locator('.shape-text-color-bar').evaluate((node) => getComputedStyle(node).backgroundColor);
  const reloadedInk = await page.locator('.element-shape-rectangle .shape-content').first().evaluate((node) => getComputedStyle(node).color);
  expect(reloadedBar, 'A̲ post-rechargement : miroir de l encre #305bab réellement rendue').toBe(reloadedInk);
});

/** REQ-05 — inertie des grisées « bientôt » de la rangée forme : B/I/U/S, alignements, liste, lien, surligneur
 *  et trait sortent boutons NATIVEMENT disabled ; clic forcé sans AUCUN effet. Police + taille ne sont PLUS grisées
 *  depuis la story lettrage (câblées actives déverrouillées — asserté ici aussi). */
test('Renégociation 2026-12-13 « tout implémenté » / P-2 : variante forme — AUCUN contrôle grisé, badge « bientôt » absent et clic fonctionnel réel (REMPLACE l’ancien contrat REQ-05 S7/S8/S9)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const shape = await seedElement(context.request, boardId, { type: 'shape', x: 500, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle');
  const pill = page.locator('.selection-pill');

  // Directive demandeur : zéro grisé — TOUS les contrôles de la rangée forme sont ACTIFS déverrouillés et le
  // badge « bientôt » a disparu du DOM (surligneur, bordure ◌ et commentaires désormais câblés).
  const controls = pill.locator('.sticky-bar [data-control]');
  const count = await controls.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    await expect(controls.nth(index)).toBeEnabled();
  }
  await expect(pill.getByText('bientôt')).toHaveCount(0);

  // Clic FONCTIONNEL prouvé côté serveur : Type de texte → Italique pose payload.italic sur la forme.
  await pill.locator('.sticky-bar [data-control="text-style"]').click();
  const stylePopover = page.getByRole('group', { name: 'Style de la police' });
  await expect(stylePopover).toBeVisible({ timeout: 3_000 });
  await stylePopover.locator('[data-format-flag="italic"]').click();
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === shape.id);
    return row?.payload?.italic;
  }, { timeout: 5_000 }).toBe(true);
});

/** REQ-07 / INV-T2 — forme verrouillée : icône « Autres formes » ET les DEUX pastilles désactivés (impossible
 *  d'ouvrir un popover) ; lever de verrou nommé vit dans le squelette S1 inchangé — jamais muet. */
test('INV-T2 / REQ-07 — forme verrouillée : icône « Autres formes » et pastilles désactivées, squelette E02 intact', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const shape = await seedElement(context.request, boardId, { type: 'shape', x: 500, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });
  // Verrou posé via l'API réelle (même PATCH que le pipeline E02) avant l'ouverture du board.
  const patched = await context.request.patch(`/api/elements/${shape.id}`, { data: { lockLevel: 'simple' } });
  expect(patched.ok()).toBeTruthy();

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-shape-rectangle'); // la sélection reste TOUJOURS autorisée (matrice E02).
  const pill = page.locator('.selection-pill');

  await expect(shapeSelectorBtn(page)).toBeDisabled();
  await expect(shapeTextDot(page)).toBeDisabled();
  await expect(shapeFillDot(page)).toBeDisabled();

  // Clics FORCÉS : impossible d'ouvrir un popover — pas de geste muet possible (boutons nativement disabled).
  await shapeSelectorBtn(page).click({ force: true });
  await shapeFillDot(page).click({ force: true });
  await page.waitForTimeout(150); // laisse passer le délai d'un éventuel handler avant de conclure à l'inertie.
  await expect(shapeSelectorPopover(page)).toHaveCount(0);
  await expect(page.locator('.sticky-color-popover.text-palette')).toHaveCount(0);

  // Lever le verrou nommé vit dans l'affichage d'état du squelette S1 (jamais retiré) — pipeline E02 intact.
  await expect(page.locator('.lock-badge').first()).toBeVisible(); // Parité Miro 2026-12-14 : badge d'état, plus de chip dans la barre.
  expect(await listElements(context.request, boardId)).toHaveLength(1);
});

/** INV-T1 / acceptance critères — la variante S4 est du chrome : tracer une forme au drag reste EXACTEMENT le geste
 *  livré (outil armé O → clic-glissé trace la taille) ; silhouette et rendu inchangés par rapport à avant. */
test('INV-T1 — tracé au drag inchangé avec la pilule S4 : ellipse tracée, silhouette identique', async ({ context }) => {
  const boardId = await seedBoard(context.request); // board vierge : le geste crée le SEUL élément.

  const page = await openBoard(context, boardId);
  await page.keyboard.press('o'); // arme l'ellipse depuis les raccourcis existants — moteur gestures intact.
  // Geste tracé par paliers sur une zone libre (parité undo-redo.spec dragMouse) : la taille vient du geste, pas du défaut posé au clic.
  await page.mouse.move(340, 470);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) {
    await page.mouse.move(340 + (130 * i) / 6, 470 + (95 * i) / 6);
  }
  await page.mouse.up();

  // L'ellipse tracée est rendue avec la silhouette livrée (.shape-g-ellipse) et persistée telle quelle côté serveur.
  const ellipse = page.locator('.element-shape-ellipse');
  await expect(ellipse).toHaveCount(1, { timeout: 5_000 });
  await expect(page.locator('.shape-frame.shape-g-ellipse')).toHaveCount(1); // silhouette tracée au drag inchangée.
  const elements = await listElements(context.request, boardId);
  expect(elements).toHaveLength(1);
  expect((elements[0]?.payload as Record<string, any> | undefined)?.shape).toBe('ellipse');
  // La taille vient bien du GESTE (largement au-delà de la pose par défaut) — le tracé n'est pas retombé en clic seul.
  const box = (await ellipse.boundingBox())!;
  expect(box.width, `largeur tracée ${box.width}`).toBeGreaterThan(80);
});

// ---------- Story « Le lettrage » (REQ-11/REQ-12/REQ-13) — police en sous-menu + taille actifs sur les trois barres ----------

/** Bouton Police des trois rangées (data-control du registre pur). */
const fontButton = (page: Page) => page.locator('.selection-pill .sticky-bar [data-control="font-family"]');
/** Sous-menu Police PARTAGÉ — liste verticale du catalogue embarqué, une ligne rendue dans SA propre police. */
const fontPopover = (page: Page) => page.locator('.sticky-font-popover');

/** Payload serveur d'un élément par id — persistance réelle du lettrage. */
const elementPayloadOnServer = async (api: APIRequestContext, boardId: string, elementId: string): Promise<Record<string, any>> =>
  ((await listElements(api, boardId)).find((el) => el.id === elementId)?.payload ?? {}) as Record<string, any>;

/** REQ-12/REQ-13 (renégocié relevé live Miro + décision demandeur 2026-12-14) — le geste quotidien lettrage sur
 *  CHAQUE barre : sous-menu Police restreint au CONTENU exact de Miro (2 entrées « Aa » rendues dans leur famille,
 *  FONT_BAR_MENU_IDS = noto-sans + caveat), choix Caveat + taille au stepper → PATCH {payload:{fontFamily}} /
 *  {fontSize}, rendu immédiat et persistance au rechargement ; fermeture Échap comme les popovers existants. */
test('REQ-12/REQ-13 — lettrage des trois barres : sous-menu Police façon Miro (2 échantillons), Caveat + taille persistés au reload', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Les trois types semés AVEC fontSize 31 (dans les bornes [8,96] — accepté sur les trois depuis le recâblage) :
  // un geste ▴ doit amener exactement 32 via planFontSizeStep (miroir serveur). Éloignés du tool-rail gauche
  // (la pilule clampée sous le rail ferait intercepter ses clics) et entre eux (pas de recouvrement au clic).
  const stickyEl = await seedElement(context.request, boardId, { type: 'sticky', x: 380, y: 470, payload: { color: '#fff7ad', fontSize: 31 } });
  const textEl = await seedElement(context.request, boardId, { type: 'text', x: 820, y: 500, payload: { content: 'Texte lettrage', fontSize: 31 } });
  const shapeEl = await seedElement(context.request, boardId, { type: 'shape', x: 950, y: 280, payload: { shape: 'rectangle', color: '#ffffff', fontSize: 31 } });

  const page = await openBoard(context, boardId);

  for (const [el, selectSelector, contentSelector] of [
    // Le clic vise la RACINE de l'élément ; le rendu est vérifié sur le nœud qui porte le lettrage
    // (.shape-content est pointer-events:none — un clic dessus ne ciblerait jamais l'actionnabilité).
    [stickyEl, '.element-sticky', '.element-sticky .sticky-content'],
    [textEl, '.element-text', '.element-text'],
    [shapeEl, '.element-shape-rectangle', '.element-shape-rectangle .shape-content'],
  ] as const) {
    await selectFirst(page, selectSelector);

    // EDGE défaut : élément SANS fontFamily stockée — le déclencheur porte « Aa » en mode compact sur Post-it
    // et Forme ; LA vérité du rendu se prouve par la ligne ACTIVE UNIQUE du sous-menu (doctrine miroirs S2/S3).
    await expect(fontButton(page)).toBeEnabled();
    await expect(fontButton(page)).toBeVisible();

    // REQ-13 : sous-menu OUVERT DANS la barre — ≥ 41 familles nommées, CHAQUE ligne rendue dans SA propre police
    // (feuille @font-face /fonts/font-faces.css) ; le défaut réellement rendu y est marqué active.
    await fontButton(page).click();
    const popover = fontPopover(page);
    await expect(popover).toBeVisible();
    // Exactement UNE ligne active : la famille RÉELLEMENT rendue (défaut du catalogue si non stockée).
    // (message : le défaut réellement rendu est UNIQUEMENT marqué actif)
    await expect(popover.locator('button.active')).toHaveCount(1);
    const rows = popover.locator('button[data-font-id]');
    // Reversé le 2026-12-14 : contenu Miro exact = DEUX entrées « Aa » dans le menu (catalogue ≥ 41 inchangé côté données).
    expect(await rows.count(), 'le sous-menu Police liste exactement les 2 échantillons Miro').toBe(2);
    const renderedInOwnFamily = await popover.evaluate((pop) => {
      const failures: string[] = [];
      for (const row of Array.from(pop.querySelectorAll<HTMLButtonElement>('button[data-font-id]'))) {
        const id = row.dataset.fontId ?? '';
        // La ligne doit déclarer SA famille EN PREMIER — @font-face consommé, pas de chute au système.
        if (!getComputedStyle(row).fontFamily.replace(/"/g, '').startsWith(id)) failures.push(`${id} → ${getComputedStyle(row).fontFamily}`);
      }
      return failures;
    });
    expect(renderedInOwnFamily, `lignes rendues dans leur police — ${renderedInOwnFamily.join(' ; ')}`).toEqual([]);
    await expect(popover.locator('button[data-font-id="noto-sans"]')).toHaveClass(/active/);

    // Fermeture Échap (REQ-12 : comme les popovers existants) — le focus était sur le déclencheur clic.
    await page.keyboard.press('Escape');
    await expect(popover).toHaveCount(0);

    // Choix Roboto → PATCH {payload:{fontFamily:'roboto'}} via barFontChange ; rendu immédiat + popover consommé.
    await fontButton(page).click();
    // Contrat Miro : exactement DEUX entrées sample « Aa » (sans-serif défaut + manuscrite Caveat).
    await expect(fontPopover(page).locator('button[data-font-id]')).toHaveCount(2);
    await fontPopover(page).locator('button[data-font-id="caveat"]').click();
    await expect.poll(async () => (await elementPayloadOnServer(context.request, boardId, el.id)).fontFamily, { timeout: 5_000 }).toBe('caveat');
    await expect(fontPopover(page)).toHaveCount(0);
    await expect
      .poll(async () => page.locator(contentSelector).first().evaluate((node) => getComputedStyle(node).fontFamily.replace(/"/g, '')), { timeout: 5_000 })
      .toBe('caveat'); // le CONTENU est rendu dans la famille choisie — miroir du payload.

    // Taille au stepper ▴ : 31 → 32 par le geste (miroir planFontSizeStep [8,96]) — PATCH {payload:{fontSize}}.
    await expect(fontSizeValue(page)).toHaveText('31');
    await sizeButton(page, 'augmenter').click();
    await expect.poll(async () => (await elementPayloadOnServer(context.request, boardId, el.id)).fontSize, { timeout: 5_000 }).toBe(32);
    await expect(fontSizeValue(page)).toHaveText('32'); // le stepper repart de LA taille réellement rendue.

    // Rechargement complet : police + taille survivent ; la pilule redémarre sur les familles RENDUES (jamais inventées).
    await page.reload();
    await expect(page.locator('.canvas-container')).toBeVisible();
    await selectFirst(page, selectSelector);
    // La vérité post-rechargement se prouve sur l'ACTIF du sous-menu (le trigger compact « Aa » ne porte pas le nom).
    await fontButton(page).click();
    await expect(fontPopover(page).locator('button.active')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(fontSizeValue(page)).toHaveText('32');
    await fontButton(page).click();
    await expect(fontPopover(page).locator('button[data-font-id="caveat"]')).toHaveClass(/active/);
    await page.keyboard.press('Escape');
  }

  // Aucun élément parasite créé par les gestes lettrage (les trois semis + rien d'autre).
  expect(await listElements(context.request, boardId)).toHaveLength(3);
});

/** INV-T2 / REQ-12 — post-it/texte/forme verrouillés : Police et taille désactivés dans la pilule, aucun PATCH émis ;
 *  clics forcés inertes (boutons nativement disabled), refus serveur E02 nommés inchangés côté elements.test.ts. */
test('INV-T2 — lettrage sous verrou : Police et taille désactivés sur les trois types, aucun PATCH émis', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Mêmes coordonnées que le cas lettrage ci-dessus — hors du tool-rail gauche et sans recouvrement mutuel.
  const stickyEl = await seedElement(context.request, boardId, { type: 'sticky', x: 380, y: 470, payload: { color: '#fff7ad' } });
  const textEl = await seedElement(context.request, boardId, { type: 'text', x: 820, y: 500, payload: { content: 'Verrou lettrage' } });
  const shapeEl = await seedElement(context.request, boardId, { type: 'shape', x: 950, y: 280, payload: { shape: 'rectangle', color: '#ffffff' } });

  // Verrous posés via l'API réelle (même PATCH que le pipeline E02) avant l'ouverture du board.
  for (const el of [stickyEl, textEl, shapeEl]) {
    const patched = await context.request.patch(`/api/elements/${el.id}`, { data: { lockLevel: 'simple' } });
    expect(patched.ok()).toBeTruthy();
  }

  // Baseline serveur prise après semis+verrous : le cas force AUSSI un clic sur le chevron du stepper taille —
  // l'inertie se prouve par payload STRICTEMENT IDENTIQUE à cette base pour les TROIS contrôles (police,
  // taille et tout le reste). NOTE : un texte porte déjà `fontSize: 16` stocké dès sa création (défaut E02
  // du serveur) — d'où la comparaison de baseline plutôt qu'une absence brute de fontSize sur les trois.
  const lockedPayloads = new Map<string, Record<string, any>>();
  for (const el of [stickyEl, textEl, shapeEl]) {
    lockedPayloads.set(el.id, await elementPayloadOnServer(context.request, boardId, el.id));
  }

  const page = await openBoard(context, boardId);
  for (const [selectSelector] of [
    ['.element-sticky'],
    ['.element-text'],
    ['.element-shape-rectangle'],
  ] as const) {
    await selectFirst(page, selectSelector); // la sélection reste TOUJOURS autorisée (matrice E02).

    // Police ET taille désactivés — pas de geste muet possible depuis la pilule.
    await expect(fontButton(page)).toBeDisabled();
    for (const direction of ['augmenter', 'diminuer'] as const) {
      await expect(sizeButton(page, direction)).toBeDisabled();
    }

    // Clics FORCÉS : le sous-menu ne s'ouvre jamais ; aucun PATCH émis côté serveur.
    await fontButton(page).click({ force: true });
    await sizeButton(page, 'augmenter').click({ force: true });
    await page.waitForTimeout(150); // laisse passer le délai d'un éventuel handler avant de conclure à l'inertie.
    await expect(fontPopover(page)).toHaveCount(0);
  }

  for (const el of [stickyEl, textEl, shapeEl]) {
    const payload = await elementPayloadOnServer(context.request, boardId, el.id);
    assertNoFontMutation(payload, lockedPayloads.get(el.id)!);
    // Absence brute du champ POLICE sur les trois types ; côté TAILLE l'équivalent strict est la baseline
    // (un texte semé porte déjà le défaut 16 stocké par le serveur dès sa création — contrat E02).
    expect('fontFamily' in payload, `police jamais écrite sur ${el.type}`).toBe(false);
  }
  expect(await listElements(context.request, boardId)).toHaveLength(3);
});

/** AUCUN champ lettrage écrit (POLICE ET TAILLE — le cas force un clic sur les DEUX contrôles) : payload
 *  strictement identique à la baseline prise après semis+verrous — ni fontFamily, ni fontSize mutés. */
function assertNoFontMutation(payload: Record<string, any>, baseline: Record<string, unknown>): void {
  expect(payload).toEqual(baseline);
}

// ---------- Retours demandeur 2026-12-13 — parité Miro des trois barres (icône type post-it, ancrage ▢) ----------

/** L'icône « Type d'élément » OCCUPPE LA TÊTE de la rangée post-it comme sur les trois barres — depuis la
 *  décision demandeur 2026-12-13 elle est CÂBLÉE (aucun marqueur « bientôt »), et en fenêtre ÉTROITE avec
 *  l'élément près du bord gauche, le click des contrôles câblés atteint VRAIMENT la pilule (le tool-rail
 *  n'intercepte plus : garde anti-rail du planner). */
test('Retours 2026-12-13 — icône Type d’élément en tête de la barre post-it ; clics non avalés par le rail (fenêtre étroite)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  // Élément près du bord gauche : c'est EXACTEMENT la zone où la pilule chevauchait le tool-rail.
  const stickyEl = await seedElement(context.request, boardId, { type: 'sticky', x: 140, y: 380, payload: { color: '#fff7ad' } });

  const page = await context.newPage();
  await page.setViewportSize({ width: 720, height: 560 });
  await page.goto(`/#/board/${boardId}`);
  await expect(page.locator('.canvas-container')).toBeVisible();

  await page.locator('.element-sticky').first().click();
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 });

  // 1) L'icône type est en TÊTE du registre rendu et DÉSORMAIS ACTIVE (câblée le même jour : conversion réelle
  // « Convertir en » — plus aucun marqueur « bientôt », survol identique aux contrôles câblés).
  const firstControl = page.locator('.selection-pill .sticky-bar [data-control]').first();
  expect(await firstControl.getAttribute('data-control'), 'premier contrôle de la rangée post-it').toBe('element-type');
  await expect(page.getByRole('button', { name: 'Autres formes', exact: true })).toBeEnabled();

  // 2) La pilule naît à DROITE de la zone rail (l≈12–70 mesuré) : plus de clic intercepté par .rail-btn.
  const pillBox = (await page.locator('.selection-pill').boundingBox())!;
  expect(pillBox.x, 'la pilule dégage le tool-rail en fenêtre étroite').toBeGreaterThanOrEqual(72);

  // 3) Preuve fonctionnelle : le stepper câblé reçoit VRAIMENT le clic — PATCH fontSize 16→17 persisté.
  await sizeButton(page, 'augmenter').click();
  await expect.poll(async () => (await elementPayloadOnServer(context.request, boardId, stickyEl.id)).fontSize, { timeout: 5_000 }).toBe(17);
});

/** Parité capture miro-barre-contextuelle-forme : la grille « Autres formes » s'ouvre SOUS L'ICÔNE déclencheur
 *  (ancrage gauche, pas centré sous la pilule) en GRILLE D'ICÔNES — les noms restent portés par aria-label/title ;
 *  Échap referme la grille et restitue le focus au déclencheur sans désélectionner la forme. */
test('Retours 2026-12-13 — grille « Autres formes » ancrée sous l’icône et rendue en grille d’icônes (parité capture Miro)', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'shape', x: 500, y: 320, payload: { shape: 'rectangle', color: '#ffffff' } });

  const page = await context.newPage();
  await page.goto(`/#/board/${boardId}`);
  await expect(page.locator('.canvas-container')).toBeVisible();

  await page.locator('.element-shape-rectangle').first().click();
  await expect(page.locator('.selection-pill')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('.selection-pill [data-control="shape"]')).toHaveCount(0); // aucun doublon ▢.
  const trigger = page.locator('.selection-pill .sticky-bar [data-control="element-type"]');
  await trigger.click();
  const popover = shapeSelectorPopover(page);
  await expect(popover).toBeVisible({ timeout: 3_000 });
  await expect(page.locator('.shape-shape-popover')).toHaveCount(0);

  // Ancrage SOUS l'icône : bord gauche du menu proche de celui du déclencheur (marge ≤ 24 px), dessous de lui.
  const geom = await page.evaluate(() => {
    const t = document.querySelector('.selection-pill .sticky-bar [data-control="element-type"]')!.getBoundingClientRect();
    const p = document.querySelector('.shape-grid-popover')!.getBoundingClientRect();
    return { triggerLeft: t.left, triggerBottom: t.bottom, popLeft: p.left, popTop: p.top };
  });
  expect(Math.abs(geom.popLeft - geom.triggerLeft), 'menu ancré sous l’icône (bord gauche aligné)').toBeLessThanOrEqual(24);
  expect(geom.popTop, 'le menu s’ouvre EN DESSOUS du déclencheur').toBeGreaterThanOrEqual(geom.triggerBottom);

  // Grille d'icônes : 12 formes pliées puis TOUTES les 27 entrées du set Miro après « Plus de formes » portent un
  // SVG (glyphe du rail) et AUCUN libellé visible — le nom reste dans l'arbre accessible (aria-label).
  const cells = popover.locator('button[data-kind]');
  // Renégociation « vrais types » : la page initiale des 12 premières entrées porte 8 cases SHAPE (data-kind) —
  // les 4 entrées de vrais types (Carte, Texte, Pense-bête carré/large) n'ont pas de data-kind.
  expect(await cells.count(), 'formes dans la grille initiale').toBe(8);
  await popover.locator('[data-shape-grid-toggle="expand"]').click();
  expect(await cells.count(), 'toutes les VRAIES formes dépliées').toBe(23); // renégociation « vrais types » — 4 entrées non-SHAPE hors data-kind.
  for (const cell of await cells.all()) {
    expect(await cell.locator('svg').count(), `glyphe présent — ${await cell.getAttribute('data-kind')}`).toBe(1);
    expect((await cell.innerText()).trim(), 'icône seule, libellé masqué à la vue').toBe('');
  }

  // Fermeture Échap + restitution du focus au déclencheur (la sélection reste active).
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0);
  await expect(page.locator('.selection-pill')).toBeVisible();
  await expect(trigger).toBeFocused();

  // Réouverture puis sélection par rôle+nom toujours efficace malgré l'absence de texte visible (accessibilité préservée).
  await trigger.click();
  await expect(popover).toBeVisible({ timeout: 3_000 });
  await popover.getByRole('button', { name: 'Ellipse — forme actuelle' }).or(popover.getByRole('button', { name: 'Ellipse' })).first().click();
  await expect(page.locator('.element-shape-ellipse')).toHaveCount(1, { timeout: 5_000 });
});

// ---------- Retours demandeur 2026-12-13 (« Icône Type = grille de formes identique à Miro ») — PICKER « Autres formes » ----------
// Remplace les tests convert 2029319 : la surface UI « Convertir en » a été ANNULÉE le même jour (décision
// définitive « ce bouton n'y sera jamais »). Le déclencheur element-type ouvre désormais la GRILLE DE FORMES des
// captures miro-menu-formes-{initiale,etendue}-2026-12-13.png — SANS TEXTE, 3 colonnes, footer « Plus de formes »,
// et chaque entrée POSE RÉELLEMENT sa forme (barPickShape côté board).

/** Bouton d'icône TYPE des trois rangées (data-control du registre pur) — tooltip « Autres formes ». */
const gridTrigger = (page: Page) => page.locator('.selection-pill .sticky-bar [data-control="element-type"]');
/** Popover GRILLE « Autres formes » partagé par les trois barres. */
const shapeGridPopover = (page: Page) => page.getByRole('group', { name: 'Autres formes' });

/** HAPPY_PATH bout-en-bout sticky→forme : l'icône type ACTIVE ouvre la grille SANS TEXTE ancrée sous elle ; un kind
 *  choisi CONVERTIT et POSE l'élément en cette silhouette (UN seul PATCH {type:'shape', payload} — atomique serveur) ;
 *  id/position/portée du contenu ET LA COULEUR STOCKÉE de la source prouvés côté SERVEUR (« au changement des formes,
 *  la couleur n'est pas transmise » — retours demandeur 2026-12-13), rendu immédiat puis PERSISTÉ au rechargement. */
test('Retours 2026-12-13 — picker « Autres formes » : sticky→forme porte contenu/id/position/couleur et la silhouette choisie, persistée au reload', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  const CONVERTED_CONTENT = 'Bonjour forme';
  const sticky = await seedElement(context.request, boardId, { type: 'sticky', x: 480, y: 320, payload: { content: CONVERTED_CONTENT, color: '#fff7ad' } });

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  const pill = page.locator('.selection-pill');

  // L'icône type est en TÊTE de la rangée et ACTIVE ; « Convertir en » n'existe PLUS NULLE PART du DOM.
  await expect(pill.locator('.sticky-bar [data-control]').first()).toHaveAttribute('data-control', 'element-type');
  await expect(gridTrigger(page)).toBeEnabled();

  // Clic ⇒ GRILLE ancrée sous l'icône (recette anchorPopoverLeftToTrigger exigée par le plan) : bord gauche aligné
  // sur le déclencheur, popover EN DESSOUS de lui.
  await gridTrigger(page).click();
  const popover = shapeGridPopover(page);
  await expect(popover).toBeVisible({ timeout: 3_000 });
  const geom = await page.evaluate(() => {
    const t = document.querySelector('.selection-pill .sticky-bar [data-control="element-type"]')!.getBoundingClientRect();
    const p = document.querySelector('.shape-grid-popover')!.getBoundingClientRect();
    return { triggerLeft: t.left, triggerBottom: t.bottom, popLeft: p.left, popTop: p.top };
  });
  expect(Math.abs(geom.popLeft - geom.triggerLeft), 'grille ancrée sous l’icône (bord gauche aligné)').toBeLessThanOrEqual(24);
  expect(geom.popTop, 'la grille s’ouvre EN DESSOUS du déclencheur').toBeGreaterThanOrEqual(geom.triggerBottom);

  // Verbatim de la capture initiale : douze formes SANS TEXTE (glyphe seul) + footer « Plus de formes ».
  const cells = popover.locator('button[data-kind]');
  await expect(cells).toHaveCount(8, { timeout: 3_000 }); // 8 formes de la page initiale — voir note « vrais types ».
  for (const cell of await cells.all()) {
    expect(await cell.locator('svg').count(), `glyphe présent — ${await cell.getAttribute('data-kind')}`).toBe(1);
    expect((await cell.innerText()).trim(), 'icône seule, AUCUN libellé visible').toBe('');
  }
  const expandFooter = popover.locator('[data-shape-grid-toggle="expand"]');
  await expect(expandFooter).toHaveText('Plus de formes');
  await expect(page.getByText('Convertir en')).toHaveCount(0);

  // Choix « Parallélogramme » (déplié ? NON — présent dans la grille initiale) → onPickShape → barPickShape :
  // UN seul PATCH {type:'shape', payload:{shape,color}} via mutateReserved/replaceElement.
  await popover.getByRole('button', { name: 'Parallélogramme', exact: true }).click();

  // Rendu immédiat : le post-it a LAISSÉ place à la forme choisie — MÊME élément, contenu identique.
  await expect(page.locator('.element-sticky')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('.element-shape-parallelogram')).toContainText(CONVERTED_CONTENT, { timeout: 5_000 });
  // S-1 : un post-it converti en forme affiche la barre forme avec UNE seule icône « Autres formes » suivie de « Police ».
  const convertedControls = pill.locator('.sticky-bar [data-control]');
  await expect(convertedControls.nth(0)).toHaveAttribute('data-control', 'element-type');
  await expect(convertedControls.nth(1)).toHaveAttribute('data-control', 'font-family');
  await expect(pill.locator('[data-control="shape"]')).toHaveCount(0);
  await expect(page.locator('.shape-shape-popover')).toHaveCount(0);

  // Serveur réel : MÊME id, position ET contenu portés — UPDATE polymorphe (jamais delete+create), silhouette posée.
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === sticky.id);
    return row ? { type: row.type, x: row.x, y: row.y, shape: row.payload?.shape, content: row.payload?.content, color: row.payload?.color } : null;
  }, { timeout: 5_000 }).toEqual({ type: 'shape', x: sticky.x, y: sticky.y, shape: 'parallelogram', content: CONVERTED_CONTENT, color: '#fff7ad' }); // couleur STOCKÉE du post-it transmise à la forme posée — retours demandeur 2026-12-13.

  // Persistance au rechargement complet : la forme convertie et sa charge survivent (S6).
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('.element-sticky')).toHaveCount(0);
  await expect(page.locator('.element-shape-parallelogram')).toContainText(CONVERTED_CONTENT, { timeout: 5_000 });
});

/** Parité trois barres + EXTENDUE dépliée : l'icône type câblée existe AUSSI sur la barre texte ET sur la barre forme ;
 *  le footer « Plus de formes » déplie le set COMPLET avec son contrôle bas (« Afficher toutes les formes… », capture
 *  miro-menu-formes-etendue) et un kind de l'étendue pose sa silhouette depuis la barre TEXTE. */
test('Retours 2026-12-13 — picker déplié « Plus de formes » : set complet + contrôle bas, kind de l’étendu posé depuis la barre texte', async ({ context }) => {
  const boardId = await seedBoard(context.request);
  await seedElement(context.request, boardId, { type: 'text', x: 420, y: 300, payload: { content: 'Vers forme' } });
  // Couleur DISTINCTE du blanc de posage : permet de pincer plus bas la fusion serveur au changement de kind.
  const rectEl = await seedElement(context.request, boardId, { type: 'shape', x: 760, y: 380, payload: { shape: 'rectangle', color: '#d8b4fe' } });

  const page = await openBoard(context, boardId);
  const pill = page.locator('.selection-pill');

  // TEXTE : icône type en tête et ACTIVE — la grille déplie l'étendue et pose un kind des lignes supplémentaires.
  await selectFirst(page, '.element-text');
  await expect(pill.locator('.sticky-bar [data-control]').first()).toHaveAttribute('data-control', 'element-type');
  const textEl = (await listElements(context.request, boardId)).find((el) => el.type === 'text')!;

  await gridTrigger(page).click();
  const popoverText = shapeGridPopover(page);
  await popoverText.locator('[data-shape-grid-toggle="expand"]').click();

  // Dépliée : TOUTES les formes des captures + le contrôle bas « Afficher toutes les formes… » (tronqué par le CSS).
  await expect(popoverText.locator('button[data-kind]')).toHaveCount(23, { timeout: 3_000 }); // toutes les VRAIES formes dépliées.
  const collapseFooter = popoverText.locator('[data-shape-grid-toggle="collapse"]');
  await expect(collapseFooter).toHaveText('Afficher toutes les formes…');

  // Kind de l'étendue : « Cylindre » → l'élément texte est POSÉ en cette silhouette (même id/position portés serveur).
  await popoverText.getByRole('button', { name: 'Cylindre', exact: true }).click();
  await expect(page.locator('.element-text')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('.element-shape-cylinder')).toContainText('Vers forme', { timeout: 5_000 });
  // Le texte ne porte que son ENCRE — jamais transmise comme fill (« une forme n'affiche JAMAIS l'encre comme fill »,
  // retours demandeur 2026-12-13 + doctrine « jamais noir ») → la forme convertie naît du BLANC paritaire de posage.
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === textEl.id);
    return row ? { type: row.type, x: row.x, y: row.y, shape: row.payload?.shape, color: row.payload?.color } : null;
  }, { timeout: 5_000 }).toEqual({ type: 'shape', x: textEl.x, y: textEl.y, shape: 'cylinder', color: '#ffffff' });

  // Persistance au rechargement complet (S6) : la silhouette de l'étendue survit.
  await page.reload();
  await expect(page.locator('.canvas-container')).toBeVisible();
  await expect(page.locator('.element-shape-cylinder').first()).toContainText('Vers forme', { timeout: 5_000 });

  // FORME : une seule icône « Autres formes » EN TÊTE suivie directement par « Police » (aucun doublon ▢) — elle est
  // ACTIVE aussi, et un kind choisi depuis SA barre PATCH payload.shape direct (barPickShape délègue à barShapeChange).
  await page.locator('.element-shape-cylinder').first().click();
  await expect(pill).toBeVisible({ timeout: 5_000 });
  const shapeRowControls = pill.locator('.sticky-bar [data-control]');
  await expect(shapeRowControls.nth(0)).toHaveAttribute('data-control', 'element-type');
  await expect(gridTrigger(page)).toBeEnabled();
  // « Police » suit directement « Autres formes » ; le doublon [data-control="shape"] est absent.
  await expect(shapeRowControls.nth(1)).toHaveAttribute('data-control', 'font-family');
  await expect(pill.locator('[data-control="shape"]')).toHaveCount(0);

  await gridTrigger(page).click();
  // Actif = la forme RÉELLEMENT rendue : le cylindre porte l'anneau Miro dans la grille (kind de l'étendue — dépliage requis).
  await shapeGridPopover(page).locator('[data-shape-grid-toggle="expand"]').click();
  await expect(shapeGridPopover(page).getByRole('button', { name: 'Cylindre — forme actuelle' })).toHaveClass(/active/);
  await shapeGridPopover(page).getByRole('button', { name: 'Étape', exact: true }).click();
  await expect.poll(async () => (await listElements(context.request, boardId)).find((el) => el.id === textEl.id)?.payload?.shape, { timeout: 5_000 }).toBe('step');

  // NON-RÉGRESSION fusion serveur (« au changement des formes, la couleur n'est pas transmise » — retours demandeur
  // 2026-12-13) : changer le kind d'une forme EXISTANTE COLORÉE via la grille change la silhouette et CONSERVE sa
  // couleur (validatePayload serveur fusionne {...existing} — chemin barShapeChange, jamais régressé).
  await selectFirst(page, '.element-shape-rectangle');
  await gridTrigger(page).click();
  await shapeGridPopover(page).getByRole('button', { name: 'Parallélogramme', exact: true }).click();
  await expect.poll(async () => {
    const row = (await listElements(context.request, boardId)).find((el) => el.id === rectEl.id);
    return row ? { shape: row.payload?.shape, color: row.payload?.color } : null;
  }, { timeout: 5_000 }).toEqual({ shape: 'parallelogram', color: '#d8b4fe' }); // silhouette changée, couleur CONSERVÉE.
});

/** ERROR_CASE INV-T2 : élément PROTÉGÉ par un AUTRE membre — l'icône type est coupée à tout verrou côté pilule, la
 *  GRILLE ne s'ouvre JAMAIS (clic forcé inerte), et la conversion-posage tentée hors UI par le second compte essuie
 *  le REFUS NAMMÉ existant du PATCH E02, élément intact. */
test('Retours 2026-12-13 — grille « Autres formes » sous verrou protégé autrui : contrôle coupé, grille jamais ouverte, refus nommé', async ({ context }) => {
  const boardId = await seedBoard(context.request); // session du fixture — l'élément sera PROTÉGÉ PAR ELLE.
  const seeded = await seedElement(context.request, boardId, { type: 'sticky', x: 560, y: 380, payload: { content: 'Protégé' } });
  const protectedRes = await context.request.patch(`/api/elements/${seeded.id}`, { data: { lockLevel: 'protected' } });
  expect(protectedRes.ok()).toBeTruthy(); // verrou protégé posé via le pipeline E02 réel, avant ouverture du board.

  const page = await openBoard(context, boardId);
  await selectFirst(page, '.element-sticky');
  // Côté pilule : TOUT verrou posé coupe la grille (INV-T2) — pas de geste muet possible, grille jamais ouverte.
  await expect(gridTrigger(page)).toBeDisabled();
  await gridTrigger(page).click({ force: true });
  await expect(shapeGridPopover(page)).toHaveCount(0);

  // Second compte via l'API réelle (le jar bascule sur bob — tous les gestes UI ci-dessus sont déjà joués).
  const bob = `e2e-intrus-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const registered = await context.request.post('/api/register', { data: { pseudo: bob, password: 'E2e-pass-2026!' } });
  expect(registered.ok()).toBeTruthy();

  // Conversion-posage tentée hors UI par un AUTRE membre : refus serveur NAMMÉ du pipeline E02 existant.
  const refused = await context.request.patch(`/api/elements/${seeded.id}`, { data: { type: 'shape', payload: { shape: 'pentagon' } } });
  expect(refused.status(), 'verrou protégé autrui coupe la conversion-posage (403 nommé)').toBe(403);
  const body = (await refused.json()) as { error?: string };
  expect(String(body.error)).toMatch(/Élément verrouillé \(protégé\)/);

  // Élément INTACT : toujours un post-it, contenu porté intact — aucune mutation partielle.
  const row = (await listElements(context.request, boardId)).find((el) => el.id === seeded.id)!;
  expect(row.type).toBe('sticky');
  expect(row.payload?.content).toBe('Protégé');
});
