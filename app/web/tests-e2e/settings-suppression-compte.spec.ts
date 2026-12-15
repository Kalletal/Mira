/**
 * E2E headless — epic-gestion-comptes-admin story S2 « Suppression unitaire d'un compte, popup de
 * confirmation et purge transactionnelle » : bouton `Supprimer` discret par ligne (REQ-07), `Popup de
 * confirmation` empilé conforme maquette avec pseudo en gras + case collaborative RÉINITIALISÉE décochée
 * + sous-texte dynamique aux DEUX variantes (REQ-08/-09/INV-7), annulations sûres sans appel serveur —
 * bouton, ✕, Échap, clic voile avec focus rendu au bouton source (REQ-16), verrouillage en vol
 * (« Suppression… », contrôles désactivés, Échap et clic extérieur ignorés — REQ-19), retrait immédiat
 * de la ligne + anti-réinsertion + focus recherche sur 204 (REQ-22), suppression RÉELLE vérifiant la
 * déconnexion du compte cible et le rendu « Compte supprimé » sur un board tiers, en CLAIR ET SOMBRE.
 *
 * Fixture : même recette que settings-onglets-comptes.spec.ts — admin inscrit via /api/register puis
 * promu directement en SQLite ; résidus nettoyés au seed (FK OFF sur la connexion de fixture
 * uniquement). Sérialisation obligatoire comme le reste du harnais E2E.
 */
import { expect, test } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

const E2E_DB = new URL('../../data/e2e-undo-redo.db', import.meta.url).pathname;
/** Même port que playwright.config.ts (webServer E2E) — appels HTTP bruts hors cookie jar Playwright. */
const BASE_URL = 'http://127.0.0.1:4183';

test.describe.configure({ mode: 'serial' });

const ADMIN_PASSWORD = 'E2e-pass-2026!';
let adminPseudo = '';
/** Pseudos tiers posés directement en base pour la liste (hash inutilisable : personne ne se loggue). */
const PEER_PSEUDOS = ['ssc-alpha', 'ssc-beta'];

/** Promotion directe du pseudo fraîchement inscrit — fixture admin de cette spec (recette nav-spec). */
function promoteInDb(pseudo: string): void {
  const db = new DatabaseSync(E2E_DB);
  try {
    const res = db.prepare('UPDATE users SET is_admin = 1 WHERE pseudo = ?').run(pseudo);
    if (res.changes !== 1) throw new Error(`pseudo introuvable pour promotion : ${pseudo}`);
  } finally {
    db.close();
  }
}

/** Connexion SQL de NETTOYAGE du seed — FK désactivées VOLONTAIREMENT sur cette connexion uniquement. */
function openCleanupDb(): DatabaseSync {
  const db = new DatabaseSync(E2E_DB);
  db.exec('PRAGMA foreign_keys = OFF');
  return db;
}

/** Ouvre la session admin dans le contexte du test courant (/api/login pose sid dans son jar). */
async function loginAsAdmin(context: import('@playwright/test').BrowserContext): Promise<void> {
  const res = await context.request.post('/api/login', { data: { pseudo: adminPseudo, password: ADMIN_PASSWORD } });
  expect(res.ok(), 'session admin rétablie dans le jar du test').toBeTruthy();
}

/** Ouvre Paramètres depuis l'accueil (nav drawer) — gate commun de toutes les specs UI. */
async function openSettings(page: import('@playwright/test').Page) {
  await page.goto('/');
  await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
  await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();
  const dialog = page.getByRole('dialog', { name: 'Paramètres' });
  await expect(dialog).toBeVisible({ timeout: 5_000 });
  return dialog;
}

/** Le bouton `Supprimer` d'une ligne donnée (classe is-danger — REQ-07). */
function deleteButtonOf(page: import('@playwright/test').Page, pseudo: string) {
  return page.locator('.settings-user-row', { hasText: pseudo }).getByRole('button', { name: 'Supprimer' });
}

const CONFIRM_TITLE = 'Supprimer le compte ?';
const SUBTEXT_OFF = "Décochée : ses éléments et commentaires sur les tableaux d'autrui restent visibles sous « Compte supprimé ».";
const SUBTEXT_ON = "Cochée : ses éléments et commentaires sur les tableaux d'autrui seront supprimés. Les éléments et réponses d'autrui sont préservés.";

test.describe('Paramètres — suppression unitaire avec popup de confirmation (story S2)', () => {
  test('seed : admin inscrit+promu, résidus remplacés par le lot UI', async ({ context }) => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    adminPseudo = `ssc-admin-${stamp}`;
    const registered = await context.request.post('/api/register', { data: { pseudo: adminPseudo, password: ADMIN_PASSWORD } });
    expect(registered.ok()).toBeTruthy();
    promoteInDb(adminPseudo);

    // Nettoyage des résidus (runs antérieurs + specs précédentes) puis pose du lot UI.
    const db = openCleanupDb();
    try {
      db.prepare('DELETE FROM users WHERE pseudo != ?').run(adminPseudo);
      const insert = db.prepare('INSERT INTO users (pseudo, password_hash) VALUES (?, ?)');
      for (const pseudo of PEER_PSEUDOS) insert.run(pseudo, 'seed-hash-not-usable-for-login');
    } finally {
      db.close();
    }

    // Vérification de la fixture via l'API : les DEUX comptes tiers sont listés par l'admin.
    const listed = await context.request.get('/api/admin/users');
    expect(listed.ok()).toBeTruthy();
    const pseudos = ((await listed.json()) as { users: Array<{ pseudo: string }> }).users.map((user) => user.pseudo);
    for (const pseudo of PEER_PSEUDOS) expect(pseudos).toContain(pseudo);
  });

  test('REQ-07/-08/-09/-16 (clair) : bouton par ligne, popup conforme maquette, annulations sans appel serveur', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    // Espion réseau : AUCUNE requête DELETE avant validation dans le popup (INV-7).
    const deletes: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE' && request.url().includes('/api/admin/users/')) deletes.push(request.url());
    });

    await openSettings(page);
    await expect(page.locator('.settings-user-row')).toHaveCount(PEER_PSEUDOS.length, { timeout: 5_000 });

    // REQ-07 — bouton unitaire `Supprimer` par ligne (variante danger), AUCUNE case à cocher en liste.
    for (const pseudo of PEER_PSEUDOS) {
      await expect(deleteButtonOf(page, pseudo)).toHaveClass(/is-danger/);
    }
    expect(await page.locator('.settings-users input[type="checkbox"]').count()).toBe(0);

    // REQ-08 — ouverture : popup empilé en alertdialog, pseudo cible EN GRAS, case décochée.
    await deleteButtonOf(page, 'ssc-alpha').click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toHaveAttribute('aria-modal', 'true');
    await expect(confirm.locator('.settings-confirm-title')).toHaveText(CONFIRM_TITLE);
    await expect(confirm.locator('.settings-confirm-copy strong')).toHaveText('ssc-alpha');
    await expect(confirm.getByText('Cette action est irréversible.')).toBeVisible();

    // REQ-09 / INV-7 — case collaborative présente et RÉINITIALISÉE DÉCOCHÉE + sous-texte variante OFF.
    const purgeCheckbox = confirm.locator('.settings-confirm-check input[type="checkbox"]');
    await expect(purgeCheckbox).toBeChecked({ checked: false });
    await expect(confirm.locator('.settings-confirm-check-title')).toHaveText('Supprimer le contenu collaboratif');
    await expect(confirm.locator('.settings-confirm-check-desc')).toContainText(SUBTEXT_OFF);

    // EXPERIENCE K2 — focus initial sur « Annuler » à l'ouverture.
    await expect(confirm.getByRole('button', { name: 'Annuler' })).toBeFocused();

    // Sous-texte DYNAMIQUE : cocher commute vers la variante ON (maquette L1110–1119).
    await purgeCheckbox.check();
    await expect(confirm.locator('.settings-confirm-check-desc')).toContainText(SUBTEXT_ON);

    // REQ-16 — Annuler : SEUL le popup se ferme, Paramètres reste ouvert, focus au bouton source.
    await confirm.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Paramètres' })).toBeVisible();
    const focusedOnTrigger = await page.evaluate((pseudo) => {
      const rows = Array.from(document.querySelectorAll('.settings-user-row'));
      const row = rows.find((candidate) => (candidate.textContent ?? '').includes(pseudo));
      return Boolean(row?.contains(document.activeElement)) && (document.activeElement as HTMLElement)?.textContent === 'Supprimer';
    }, 'ssc-alpha');
    expect(focusedOnTrigger, 'focus rendu au bouton Supprimer source').toBeTruthy();

    // REQ-09 — réouverture APRÈS avoir coché puis annulé : case de nouveau DÉCOCHÉE.
    await deleteButtonOf(page, 'ssc-beta').click();
    const reopen = page.getByRole('alertdialog');
    await expect(reopen.locator('.settings-confirm-copy strong')).toHaveText('ssc-beta');
    await expect(reopen.locator('.settings-confirm-check input[type="checkbox"]')).toBeChecked({ checked: false });

    // REQ-16 — Échap ferme SEUL le popup (Paramètres survit).
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Paramètres' })).toBeVisible();

    // REQ-16 — clic voile : idem.
    await deleteButtonOf(page, 'ssc-alpha').click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.locator('.settings-confirm-scrim').click({ position: { x: 5, y: 5 } });
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // REQ-16 — bouton ✕ : idem.
    await deleteButtonOf(page, 'ssc-alpha').click();
    await page.getByRole('button', { name: 'Fermer la confirmation' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    // INV-7 — AUCUNE requête destructive pendant toute cette matrice d'annulation.
    expect(deletes, 'aucun DELETE émis sans validation').toEqual([]);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Paramètres' })).toHaveCount(0);
  });

  test('thème sombre : popup conforme — surfaces inversées, porteur danger contrasté (maquette)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    // Préférence mémorisée AVANT le script anti-flash du head (recette spec S1).
    await page.addInitScript(() => window.localStorage.setItem('mira.theme', 'dark'));
    await openSettings(page);

    await deleteButtonOf(page, 'ssc-alpha').click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();

    // Surfaces sombres : dialog sur --color-surface-base-dark (#232427 → rgb(35, 36, 39)).
    const dialogBg = await confirm.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(dialogBg).toBe('rgb(35, 36, 39)');

    // Porteur danger en sombre : fond {colors.danger} #de3541, texte ink-on-dark #f2f2ef (EXPERIENCE §Contraste).
    const dangerBtn = confirm.getByRole('button', { name: 'Supprimer définitivement' });
    await expect(dangerBtn).toBeVisible();
    const colors = await dangerBtn.evaluate((el) => {
      const style = getComputedStyle(el);
      return { background: style.backgroundColor, color: style.color };
    });
    expect(colors.background).toBe('rgb(222, 53, 65)');
    expect(colors.color).toBe('rgb(242, 242, 239)');

    await confirm.getByRole('button', { name: 'Annuler' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Paramètres' })).toHaveCount(0);
  });

  test('REQ-18 (échec) : refus nommé → popup fermé + bannière VERBATIM ; 404 → resync GET + bannière CONSERVÉE', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();

    // Espion réseau : DELETE émis puis GET sur /api/admin/users APRÈS le premier delete (resync 404).
    let deleteIssued = false;
    const getsAfterFirstDelete: string[] = [];
    page.on('request', (request) => {
      if (!request.url().includes('/api/admin/users')) return;
      if (request.method() === 'DELETE') deleteIssued = true;
      else if (deleteIssued) getsAfterFirstDelete.push(request.url());
    });

    // DELETE bouchonné : statut + message du refus pilotés par la variable `refusal`.
    let refusal: { status: number; message: string } = { status: 409, message: 'Impossible de supprimer votre propre compte.' };
    await page.route('**/api/admin/users/**', async (route) => {
      if (route.request().method() !== 'DELETE') {
        await route.continue();
        return;
      }
      deleteIssued = true; // filet — le handler passe toujours par ici sur un DELETE bouchonné.
      await route.fulfill({ status: refusal.status, contentType: 'application/json', body: JSON.stringify({ error: refusal.message }) });
    });

    const normalizedRows = async (): Promise<string[]> => {
      return (await page.locator('.settings-user-row').allTextContents()).map((row) => row.replace(/\s+/g, ' ').trim());
    };

    await openSettings(page);
    await expect(page.locator('.settings-user-row')).toHaveCount(PEER_PSEUDOS.length, { timeout: 5_000 }); // chargement asynchrone de la liste.
    const rowsBefore = await normalizedRows();
    expect(rowsBefore.length).toBeGreaterThan(0);

    // --- Cas (a) : refus nommé quelconque → popup fermé, bannière role=alert VERBATIM, liste inchangée. ---
    await deleteButtonOf(page, 'ssc-alpha').click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Supprimer définitivement' }).click();

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    const banner = page.locator('.error[role="alert"]');
    await expect(banner).toHaveText(refusal.message); // erreur serveur affichée TELLE QUELLE.
    // Liste inchangée : pas de retrait optimiste, pas de resync sur refus nommé (hors 404).
    expect(await normalizedRows()).toEqual(rowsBefore);

    // --- Cas (b) : 404 « Utilisateur introuvable. » → idem + GET émis APRÈS le DELETE et bannière
    // CONSERVÉE malgré le refresh (couture preserveError AD-12). ---
    refusal = { status: 404, message: 'Utilisateur introuvable.' };
    await deleteButtonOf(page, 'ssc-alpha').click();
    const secondConfirm = page.getByRole('alertdialog');
    await expect(secondConfirm).toBeVisible();
    await secondConfirm.getByRole('button', { name: 'Supprimer définitivement' }).click();

    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(banner).toHaveText(refusal.message); // bannière RESTE visible après le refresh.
    await expect.poll(() => getsAfterFirstDelete.length, { timeout: 5_000, message: 'un GET resync émis après le DELETE 404' }).toBeGreaterThan(0);
    expect(await normalizedRows()).toEqual(rowsBefore); // la liste resynchronisée reste identique.

    await page.unroute('**/api/admin/users/**');
  });

  test('suppression RÉELLE (conservation) : verrouillage en vol, retrait immédiat, déconnexion cible et rendu tiers (REQ-19/-22)', async ({ context, browser }) => {
    // --- Fixture de la suppression réelle : un compte VICTIME enregistré + son post-it posé par API. ---
    const victimPseudo = `ssc-victim-${Date.now()}`;
    const registered = await fetch(`${BASE_URL}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pseudo: victimPseudo, password: ADMIN_PASSWORD }),
    });
    expect(registered.status).toBe(201);
    const setCookie = registered.headers.getSetCookie?.() ?? [];
    const victimCookie = (setCookie.find((cookie) => cookie.startsWith('sid=')) ?? '').split(';')[0];
    // Id de la cible capté AVANT suppression — sert au contrôle ciblé « zéro Session résiduelle ».
    let victimId: number | null = null;
    {
      const idDb = openCleanupDb();
      try {
        victimId = Number((idDb.prepare('SELECT id FROM users WHERE pseudo = ?').get(victimPseudo) as { id: number }).id);
      } finally {
        idDb.close();
      }
    }
    expect(typeof victimId).toBe('number');

    // Le board « tiers » appartient à l'admin ; le victime y pose son post-it (auteur enregistré).
    await loginAsAdmin(context);
    const createdBoard = await context.request.post('/api/boards', { data: { name: 'Board tiers S2' } });
    expect(createdBoard.ok()).toBeTruthy();
    const boardId = ((await createdBoard.json()) as { board: { id: string } }).board.id;

    const postElement = await fetch(`${BASE_URL}/api/boards/${encodeURIComponent(boardId)}/elements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: victimCookie },
      body: JSON.stringify({ type: 'sticky', x: 100, y: 100, payload: { author: victimPseudo, content: 'note du victime' } }),
    });
    expect(postElement.status).toBe(201);

    // L'onglet du compte cible est OUVERT sur ce board — il sera déconnecté par la suppression.
    const victimContext = await browser.newContext();
    const loginVictim = await victimContext.request.post('/api/login', { data: { pseudo: victimPseudo, password: ADMIN_PASSWORD } });
    expect(loginVictim.ok()).toBeTruthy();
    const victimPage = await victimContext.newPage();
    await victimPage.goto(`/#/board/${encodeURIComponent(boardId)}`);

    // --- Suppression pilotée depuis l'UI admin avec DELETE RALENTI pour observer le vol (REQ-19). ---
    const page = await context.newPage();
    let releaseDelete: (() => void) | undefined;
    const deleteGate = new Promise<void>((resolve) => { releaseDelete = resolve; });
    const seenDeletes: string[] = [];
    await page.route('**/api/admin/users/**', async (route) => {
      if (route.request().method() !== 'DELETE') {
        await route.continue();
        return;
      }
      seenDeletes.push(route.request().url());
      await deleteGate; // on garde la requête EN VOL tant que le test n'a pas vérifié le verrouillage.
      await route.continue();
    });

    await openSettings(page);
    const victimRow = page.locator('.settings-user-row', { hasText: victimPseudo });
    await expect(victimRow).toBeVisible({ timeout: 5_000 });
    await deleteButtonOf(page, victimPseudo).click();
    // Case collaborative laissée DÉCOCHÉE (mode conservation) — la purge est couverte côté serveur.
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toBeVisible();

    // Requête réelle en vol : query purgeCollaborative=false explicite (contrat api.ts).
    await Promise.all([
      confirm.getByRole('button', { name: 'Supprimer définitivement' }).click(),
      new Promise((resolve) => setTimeout(resolve, 50)), // laisse le route handler entrer dans la gate.
    ]);
    expect(seenDeletes.some((url) => url.includes('/api/admin/users/') && url.includes('purgeCollaborative=false'))).toBeTruthy();

    // REQ-19 — verrouillage en vol : libellé « Suppression… », TOUTES les actions + la case désactivées.
    const busyButton = confirm.getByRole('button', { name: 'Suppression…' });
    await expect(busyButton).toBeVisible();
    await expect(busyButton).toBeDisabled();
    await expect(confirm.getByRole('button', { name: 'Annuler' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Fermer la confirmation' })).toBeDisabled();
    await expect(confirm.locator('.settings-confirm-check input[type="checkbox"]')).toBeDisabled();

    // REQ-19 — Échap et clic extérieur SANS EFFET pendant le vol.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.locator('.settings-confirm-scrim').click({ position: { x: 5, y: 5 }, force: true });
    await expect(page.getByRole('alertdialog')).toBeVisible();

    // Réponse du serveur : le popup se ferme, la ligne quitte la liste IMMÉDIATEMENT (REQ-22),
    // focus rendu à la recherche.
    releaseDelete?.();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.locator('.settings-user-row', { hasText: victimPseudo })).toHaveCount(0);
    await expect(page.getByLabel('Rechercher un compte par pseudo')).toBeFocused();

    // Anti-réinsertion (REQ-22) : même après le délai du filtre, la ligne ne revient jamais.
    await page.waitForTimeout(700);
    await expect(page.locator('.settings-user-row', { hasText: victimPseudo })).toHaveCount(0);

    // Rendu « Compte supprimé » sur le BOARD TIER : le post-it conservé affiche l'auteur système (maquette REQ-12).
    const adminBoardPage = await context.newPage();
    await adminBoardPage.goto(`/#/board/${encodeURIComponent(boardId)}`);
    await expect(adminBoardPage.locator('.sticky-author-chip', { hasText: 'Compte supprimé' })).toHaveCount(1, { timeout: 10_000 });

    // Et au niveau données : createdBy/updatedBy portent le libellé, payload.author réécrit.
    const elements = (await context.request.get(`/api/boards/${encodeURIComponent(boardId)}/elements`)).json() as Promise<{ elements: Array<Record<string, any>> }>;
    const victimSticky = ((await elements).elements as Array<{ id: string; payload?: { author?: string; content?: string }; createdBy?: string | null; updatedBy?: string | null }>).find(
      (element) => element.payload?.content === 'note du victime',
    );
    expect(victimSticky, "le post-it d'autrui est conservé").toBeTruthy();
    expect(victimSticky!.payload?.author).toBe('Compte supprimé');
    expect(victimSticky!.createdBy).toBe('Compte supprimé');

    // AC « éditable, copiable et annulable sans aucune requête 400 » : édition UI du post-it CONSERVÉ
    // puis Copier/Coller dans le même board et Ctrl+Z — espionnage des RÉPONSES /api/elements/**.
    const badElementResponses: string[] = [];
    adminBoardPage.on('response', (response) => {
      if (/\/api\/(elements|boards\/[^/]+\/elements)/.test(response.url()) && response.status() >= 400) {
        badElementResponses.push(`${response.request().method()} ${response.url()} → ${response.status()}`);
      }
    });

    // Édition via l'UI : double-clic → textarea, nouveau contenu PAYLOAD SANS la clé author (le client
    // ne rejoue pas d'auteur), blur/Échap valide — PATCH attendu 2xx.
    const victimElementId = String(victimSticky!.id);
    await adminBoardPage.locator('.element-sticky').dblclick();
    const stickyEditor = adminBoardPage.locator('.sticky-content-input');
    await expect(stickyEditor).toBeVisible({ timeout: 5_000 });
    // Le double-clic arme une réservation drag dont l'accord serveur revient en ~15 ms ; un humain
    // relit la note avant de frapper — cette respiration évite le commit avant « edit.granted ».
    await adminBoardPage.waitForTimeout(300);
    await stickyEditor.fill('note du victime éditée sans rejouer l\'auteur');
    await stickyEditor.press('Escape'); // blur = commit, même geste que Miro.
    await expect(stickyEditor).toHaveCount(0, { timeout: 5_000 });

    // Sélection (Ctrl+A — le board tiers ne porte QUE ce post-it), Copier, Coller sous le pointeur.
    await adminBoardPage.keyboard.press('Control+a');
    await adminBoardPage.keyboard.press('Control+c');
    await adminBoardPage.mouse.move(780, 470);
    await adminBoardPage.keyboard.press('Control+v');
    // La copie doit être RENDUE avant le Ctrl+Z — sinon l'undo porte sur le geste précédent (recette
    // copy-paste.spec.ts : attente DOM après collage, jamais de Z dans le vol du POST).
    await expect(adminBoardPage.locator('.element-sticky')).toHaveCount(2, { timeout: 5_000 });

    // Le POST collé porte bien un élément PRÉSENT côté serveur (pas de refus 400 silencieux).
    const elementsUrl = `/api/boards/${encodeURIComponent(boardId)}/elements`;
    const afterPasteList = (await (await context.request.get(elementsUrl)).json()) as { elements: Array<Record<string, any>> };
    expect(afterPasteList.elements.length).toBe(2);
    const pastedCopy = afterPasteList.elements.find((element) => element.id !== victimElementId);
    expect(pastedCopy, 'le POST collé a bien créé un élément présent côté serveur').toBeTruthy();

    // Ctrl+Z rejoué : la copie est retirée ; l'original édité survit avec son nouveau contenu.
    await adminBoardPage.keyboard.press('Control+z');
    await expect(adminBoardPage.locator('.element-sticky')).toHaveCount(1, { timeout: 5_000 }); // même attente DOM que copy-paste.spec.ts.
    let afterUndoList: { elements: Array<Record<string, any>> } = { elements: [] };
    await expect
      .poll(async () => {
        afterUndoList = (await (await context.request.get(elementsUrl)).json()) as { elements: Array<Record<string, any>> };
        return afterUndoList.elements.length === 1;
      }, { timeout: 5_000 })
      .toBeTruthy();
    expect(String((afterUndoList.elements[0] as { payload?: { content?: string } }).payload?.content ?? '')).toContain('note du victime éditée');

    // ZERO réponse 4xx/5xx sur /api/elements/** pendant TOUS ces gestes (édition, copie-collage, undo).
    expect(badElementResponses, 'aucun refus serveur (4xx/5xx) sur les requêtes éléments').toEqual([]);

    // Déconnexion du compte cible : sa session API est morte (401) — sessions purgées par la transaction.
    const victimMe = await victimContext.request.get('/api/me');
    expect(victimMe.status()).toBe(401);

    // Intégrité CIBLÉE sur la cible via une connexion directe à la base E2E : zéro Session pour l'id
    // du compte supprimé (l'intégrité FK GLOBALE d'une base propre est prouvée côté serveur par les
    // tests d'intégration user-deletion.test.ts ; cette base E2E partagée porte des résidus de seed FK OFF).
    const db = new DatabaseSync(E2E_DB);
    try {
      expect(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(victimId), 'zéro Session résiduelle pour la cible').toEqual({ n: 0 });
    } finally {
      db.close();
    }

    await victimPage.close();
    await victimContext.close();
    await page.unroute('**/api/admin/users/**');
  });
});