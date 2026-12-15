/**
 * E2E headless — story « Onglets dans Paramètres et liste alphabétique compacte des comptes » :
 * coque à onglets ARIA (REQ-01), annuaire complet A→Z sans troncature dans la zone scrollable
 * bornée 240 px (REQ-02/-03), jokers du filtre échappés littéralement + anti-course serveur (REQ-04),
 * exclusion so-i-même et gardes HTTP verbatim 401/403 (REQ-05 / INV-1), bascule de rang unique
 * Promouvoir/Rétrograder (REQ-06), états vides distincts (REQ-20), onglet Redémarrage hébergé intact
 * (INV-8, REQ-21) et coutures AD-12 (focus initial dissocié, Tab confiné, Échap sans fuite).
 *
 * Fixture : l'admin E2E est inscrit via /api/register puis promu DIRECTEMENT en SQLite (recette de
 * nav-settings-entry.spec.ts) ; les 15 comptes du lot sont posés par INSERTION directe dans le même
 * SQLite — deux jokers LIKE ('_', '%') y compris — et TOUS les autres comptes de la base éphémère
 * (résidus de runs antérieurs, specs précédentes auto-contenues) sont supprimés au seed pour que
 * l'égalité stricte de la liste complète soit déterministe. Sérialisation obligatoire : le nettoyage
 * et l'état final « aucun autre compte » ne valent que dans un fichier exécuté en mode serial.
 */
import { expect, test } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

const E2E_DB = new URL('../../data/e2e-undo-redo.db', import.meta.url).pathname;
/** Même port que playwright.config.ts (webServer E2E) — appels HTTP bruts hors cookie jar Playwright. */
const BASE_URL = 'http://127.0.0.1:4183';

test.describe.configure({ mode: 'serial' });

/** Lot de 15 comptes tiers insérés DIRECTEMENT en base (hash non utilisable : personne ne se loggue).
 *  Initiales A→Z distinctly ordonnées et insertion volontairement INVERSÉE : l'affichage attendu est
 *  exactement le lot trié par pseudo NOCASE — ni l'ordre d'insertion ni un tri binaire ne colisent. */
const PEER_PSEUDOS = [
  'Zulu-13', 'Yankee-12', 'Xray-11', 'Whiskey-10', 'Victor-9', 'Ubuntu-8', 'Quebec-7',
  'Papa-6', 'Oscar-5', 'Mike-4', 'Lima-3', 'Kilo-2', 'Juliett-1',
];
/** Jokers LIKE échappés côté serveur (REQ-04) : '_' et '%' doivent rester littéraux dans le filtre. */
const JOKER_PSEUDOS = ['joker_underscore', 'pct%sign'];
const ALL_SEED_PSEUDOS = [...PEER_PSEUDOS, ...JOKER_PSEUDOS];

/** Ordre attendu du rendu : tri alphabétique insensible à la casse (contrat « pseudo COLLATE NOCASE ASC »).
 *  Comparaison par UNITÉS DE CODE après mise en minuscules — identique au repli binaire de SQLite
 *  pour des pseudos ASCII ; JAMAIS localeCompare, qui collationne la ponctuation autrement. */
function expectedDirectory(): string[] {
  return [...ALL_SEED_PSEUDOS].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0));
}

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

/** Connexion SQL de NETTOYAGE du seed — les FK sont désactivées VOLONTAIREMENT sur CETTE connexion
 *  uniquement (le runtime node:sqlite applique foreign_keys=1 par défaut) : la base éphémère porte
 *  des résidus inter-specs (sessions, boards) qui référencent users ; on retire les comptes et rien
 *  d'autre — le serveur live garde sa propre connexion avec ses FK intacts. */
function openCleanupDb(): DatabaseSync {
  const db = new DatabaseSync(E2E_DB);
  db.exec('PRAGMA foreign_keys = OFF');
  return db;
}

/** Pseudos affichés dans la liste des comptes, dans l'ordre du rendu. */
async function visiblePseudos(page: import('@playwright/test').Page): Promise<string[]> {
  return page.locator('.settings-user-row .settings-pseudo').allInnerTexts();
}

/** Mot de passe de LA fixture admin — chaque test UI se reconnecte : Playwright crée un contexte
 *  navigateur NEUF par test (même en mode serial), le jar du seed ne survit donc pas. */
const ADMIN_PASSWORD = 'E2e-pass-2026!';
let adminPseudo = '';

/** Ouvre la session admin dans le contexte du test courant (/api/login pose sid dans son jar). */
async function loginAsAdmin(context: import('@playwright/test').BrowserContext): Promise<void> {
  const res = await context.request.post('/api/login', { data: { pseudo: adminPseudo, password: ADMIN_PASSWORD } });
  expect(res.ok(), 'session admin rétablie dans le jar du test').toBeTruthy();
}

test.describe('Paramètres à onglets — annuaire A→Z compact (story S1)', () => {
  test('gardes serveur verbatim : sans session 401 « Non authentifié. », non-admin 403 nommé (INV-1 / REQ-05)', async () => {
    // Sans COOKIE de session (fetch brut, jar isolé du contexte Playwright).
    const anonymous = await fetch(`${BASE_URL}/api/admin/users`);
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ error: 'Non authentifié.' });

    // Session NON admin enregistrée hors jar (son cookie est capté puis le compte supprimé du lot).
    const guardPseudo = `sgc-Guard-${Date.now()}`;
    const registered = await fetch(`${BASE_URL}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pseudo: guardPseudo, password: 'E2e-pass-2026!' }),
    });
    expect(registered.status).toBe(201); // fetch natif : .ok est une PROPRIÉTÉ booléenne, pas un méthode.
    const setCookie = registered.headers.getSetCookie?.() ?? [];
    const sidPair = (setCookie.find((c) => c.startsWith('sid=')) ?? '').split(';')[0];
    expect(sidPair, 'session posée à l\'inscription').toMatch(/^sid=.+$/);

    const refused = await fetch(`${BASE_URL}/api/admin/users`, { headers: { Cookie: sidPair } });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'Réservé aux administrateurs.' });

    // Nettoyage : ce compte n'entre dans AUCUN lot — le seed ultérieur ne l'a pas en mémoire.
    const db = openCleanupDb();
    try {
      db.prepare('DELETE FROM users WHERE pseudo = ?').run(guardPseudo);
    } finally {
      db.close();
    }
  });

  test('seed : admin inscrit+promu, tous les autres comptes remplacés par le lot de 15', async ({ context }) => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    adminPseudo = `sgc-admin-${stamp}`;
    // Inscription + promotion ; chaque test UI ouvre SA session via loginAsAdmin() (contextes neufs).
    const registered = await context.request.post('/api/register', { data: { pseudo: adminPseudo, password: ADMIN_PASSWORD } });
    expect(registered.ok()).toBeTruthy();
    promoteInDb(adminPseudo);

    // Nettoyage des résidus (runs antérieurs + specs précédentes, toutes auto-contenues) puis pose du lot.
    const db = openCleanupDb();
    try {
      db.prepare('DELETE FROM users WHERE pseudo != ?').run(adminPseudo);
      const insert = db.prepare('INSERT INTO users (pseudo, password_hash) VALUES (?, ?)');
      for (const pseudo of ALL_SEED_PSEUDOS) insert.run(pseudo, 'seed-hash-not-usable-for-login');
      const count = (db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n;
      expect(count).toBe(ALL_SEED_PSEUDOS.length + 1); // le lot complet + l'admin appelant seul.
    } finally {
      db.close();
    }
  });

  test('ouverture : focus recherche (AD-12), skeleton 4 lignes puis annuaire COMPLET A→Z sans troncature (REQ-03/-02)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    // Retard ARTIFICIEL sur le premier appel liste : la fenêtre skeleton est observable en toutes
    // sécurité avant que la réponse ne peuplise l'annuaire (jamais d'état vide en vol — REQ-03).
    let delayFirstCall = true;
    await page.route('**/api/admin/users**', async (route) => {
      if (delayFirstCall) {
        delayFirstCall = false;
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
      await route.continue();
    });

    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();

    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    // AD-12 — focus initial sur la recherche, posé par l'effet de montage dédié.
    const search = page.getByLabel('Rechercher un compte par pseudo');
    await expect(search).toBeFocused();

    // REQ-03 — 4 lignes skeleton pendant TOUT le chargement initial (pas de flash d'état vide).
    await expect(page.locator('.settings-skeleton-row')).toHaveCount(4);
    await expect(page.locator('.settings-skeleton-list[aria-label="Chargement des comptes"]')).toHaveCount(1);

    // REQ-02 — annuaire complet, AUCUNE troncature : 15 lignes (au-delà de l'ancien plafond de 8).
    const rows = page.locator('.settings-user-row');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length, { timeout: 5_000 });
    await expect(page.locator('.settings-skeleton-row')).toHaveCount(0);

    // REQ-03 — liste complète A→Z insensible à la casse ; so-i-même EXCLU (REQ-05).
    const pseudos = await visiblePseudos(page);
    expect(pseudos.map((p) => p.trim())).toEqual(expectedDirectory());
    expect(pseudos.some((p) => p.includes(adminPseudo))).toBe(false);

    // REQ-02 — zone scrollable à hauteur fixe 240 px : défilement INTERNE, panneau stable.
    const box = page.locator('.settings-list-box');
    const bb = await box.boundingBox();
    expect(bb?.height).toBe(240);
    const scrollsInternally = await box.evaluate((el) => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto');
    expect(scrollsInternally, 'la liste de 15 lignes défile dans la boîte bornée').toBeTruthy();

    await page.keyboard.press('Escape'); // fermeture propre — pas de fuite vers l'accueil ouvert derrière.
    await expect(dialog).toHaveCount(0);
    await page.unroute('**/api/admin/users**');
  });

  test('onglets : bascule clic + flèches, saut vertical nul, états conservés, Redémarrage intact (REQ-01/-21, AD-12)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();

    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    // REQ-01 — barre d'onglets ARIA : Comptes actif par défaut (aria-selected), Redémarrage inactif.
    const tablist = dialog.getByRole('tablist', { name: 'Sections des paramètres' });
    await expect(tablist).toBeAttached();
    const comptesTab = dialog.getByRole('tab', { name: 'Comptes' });
    const redemarrageTab = dialog.getByRole('tab', { name: 'Redémarrage' });
    await expect(comptesTab).toHaveAttribute('aria-selected', 'true');
    await expect(redemarrageTab).toHaveAttribute('aria-selected', 'false');

    // Géométrie AVANT bascule — sert à prouver le saut vertical nul (REQ-02).
    const before = await dialog.boundingBox();

    // Bascule au clic vers Redémarrage : contenu hébergé INTACT (INV-8) et hauteur de panneau identique.
    await redemarrageTab.click();
    await expect(redemarrageTab).toHaveAttribute('aria-selected', 'true');
    await expect(dialog.getByRole('button', { name: 'Redémarrer maintenant (30 s)' })).toBeVisible();
    const restartInput = dialog.getByLabel('Heure exacte du redémarrage');
    await expect(restartInput).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Planifier' })).toBeDisabled(); // champ heure vide → verrouillé.

    const after = await dialog.boundingBox();
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0)), 'saut vertical nul entre les onglets').toBeLessThan(1);
    expect(Math.abs((after?.height ?? 0) - (before?.height ?? 0))).toBeLessThan(1);

    // Flèche ← depuis l'onglet actif : bascule VERS Comptes et déplace le focus sur l'onglet activé.
    await page.keyboard.press('ArrowLeft');
    await expect(comptesTab).toHaveAttribute('aria-selected', 'true');
    const focusedTabId = await page.evaluate(() => document.activeElement?.id ?? '');
    expect(focusedTabId).toBe('settings-tab-comptes');

    // États conservés à la bascule (REQ-01) : le filtre tapé survit au voyage Comptes → Redémarrage.
    const search = dialog.getByLabel('Rechercher un compte par pseudo');
    await expect(search).toHaveValue('');
    await page.keyboard.press('Tab'); // quitte l'onglet actif vers le panneau (confinement AD-12)
    await search.fill('memo-conservation');
    await redemarrageTab.click();
    await expect(restartInput).toBeVisible();
    await comptesTab.click();
    await expect(search).toHaveValue('memo-conservation');
    // Et l'état vide REQ-20 (recherche sans correspondance), SANS bannière d'erreur.
    await expect(dialog.getByText('Aucun compte ne correspond à « memo-conservation ».', { exact: true })).toBeVisible();
    await expect(dialog.locator('.error')).toHaveCount(0);

    // AD-12 — confinement Tab : le focus ne quitte jamais la fenêtre modale.
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-settings-dialog]')));
      expect(inside, `focus confiné à l'itération Tab ${i + 1}`).toBeTruthy();
    }

    // Échap referme la fenêtre sans fuite vers la surface hôte.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.home-main')).toBeVisible();
  });

  test('filtre : jokers % et _ échappés littéralement, fragment casse libre, vidage = rechargement complet (REQ-04/-03)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();

    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    const search = dialog.getByLabel('Rechercher un compte par pseudo');
    await expect(search).toBeFocused();
    const rows = page.locator('.settings-user-row .settings-pseudo');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length);

    // « % » littéral : seule la ligne qui CONTIENT vraiment un signe pourcent correspond.
    await search.fill('%');
    await expect(rows).toHaveCount(1, { timeout: 5_000 });
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(['pct%sign']);

    // « _ » littéral : aucune correspondance joker-générique sur les 15 lignes.
    // (Attendre la LIGNE joker, pas un simple compte à 1 : la réponse précédente '%' en affichait
    // elle aussi une — seul le texte prouve que la réponse « _ » est bien arrivée.)
    await search.fill('_');
    await expect(page.locator('.settings-user-row .settings-pseudo', { hasText: 'joker_underscore' })).toBeVisible({ timeout: 5_000 });
    await expect(rows).toHaveCount(1);
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(['joker_underscore']);

    // Fragment en casse libre (stocké « Zulu-13 », tapé « zULU ») — LIKE serveur insensible à la casse.
    await search.fill('zULU');
    await expect(page.locator('.settings-user-row .settings-pseudo', { hasText: 'Zulu-13' })).toBeVisible({ timeout: 5_000 });
    await expect(rows).toHaveCount(1);
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(['Zulu-13']);

    // Vidage du filtre → rechargement immédiat de TOUTE la liste A→Z (REQ-03).
    await search.fill('');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length, { timeout: 5_000 });
    const restored = (await visiblePseudos(page)).map((p) => p.trim());
    expect(restored).toEqual(expectedDirectory());

    // Deux frappes rapides : le debounce du composant ANNULE la requête de la première frappe,
    // qui n'est donc jamais émise — ce bloc prouve au mieux « la dernière frappe gagne » côté
    // client. L'ANTI-COURSE RÉELLE (garde searchSeqRef contre une réponse lente en vol) est
    // éprouvée par le test dédié piloté via page.route ci-dessous.
    await search.fill('o');   // matche Oscar-5, Lima-3, joker_underscore, pct%sign…
    await page.waitForTimeout(60);
    await search.fill('osc');  // la plus récente : seule Oscar-5 subsiste quand elle arrive.
    await expect(rows).toHaveCount(1, { timeout: 5_000 });
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(['Oscar-5']);

    await search.fill('');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test("anti-course : une réponse lente antérieure n'écrase JAMAIS la plus récente (garde searchSeqRef, REQ-04)", async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();

    // Retard ARTIFICIEL sélectif — même recette que le test « ouverture » pour le skeleton : la
    // PREMIÈRE requête vers q='%sign' est ralentie de 1,5 s côté transport ; toute autre (dont la
    // réponse rapide suivante) passe immédiatement. La lente termine donc APRÈS que la récente a
    // affiché son résultat : seule la garde searchSeqRef du composant peut l'en empêcher.
    let slowArmed = true;
    await page.route('**/api/admin/users**', async (route) => {
      const q = new URL(route.request().url()).searchParams.get('q');
      if (slowArmed && q === '%sign') {
        slowArmed = false; // une seule réponse piégée pour toute la durée du test.
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
      await route.continue();
    });

    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();

    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    const search = dialog.getByLabel('Rechercher un compte par pseudo');
    const rows = page.locator('.settings-user-row .settings-pseudo');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length); // annuaire complet chargé.

    // Requête A (LENTE) émise : « %sign » → { pct%sign }, ralenti 1,5 s dans le handler de route.
    await search.fill('%sign');
    await page.waitForTimeout(450); // > debounce 300 ms : la requête A est SÛREMENT en vol.

    // Requête B (RAPIDE) émise ensuite : « Kilo » → { Kilo-2 }, sans retard de route.
    await search.fill('Kilo');
    await expect(page.locator('.settings-user-row .settings-pseudo', { hasText: 'Kilo-2' })).toBeVisible({ timeout: 5_000 });

    // On laisse le temps à la réponse A PIÉGÉE d'arriver tardivement (1,5 s écoulées + marge).
    await page.waitForTimeout(2_000);

    // La réponse périmée a été DISCARDEE : le rendu reste CELUI de B — jamais { pct%sign }.
    await expect(rows).toHaveCount(1);
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(['Kilo-2']);

    // Et l'état repasse au normal pour la suite : un appel ultérieur n'est plus ralenti.
    await search.fill('');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length, { timeout: 5_000 });

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.unroute('**/api/admin/users**');
  });

  test('rang : bouton bascule unique Promouvoir/Rétrograder, pastille synchronisée sur le stock serveur (REQ-06)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();

    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    const rowAlpha = dialog.locator('.settings-user-row', { hasText: 'Kilo-2' });
    // epic-gestion-comptes-admin S2 : chaque ligne porte DEUX actions (rang + Supprimer) — le sélecteur
    // du basculement de rang est nommé pour rester sans ambiguïté depuis la story S1.
    const rankButtonOfAlpha = rowAlpha.getByRole('button', { name: /Promouvoir|Rétrograder/ });
    await expect(rowAlpha).toBeVisible({ timeout: 5_000 });
    await expect(rankButtonOfAlpha).toHaveText('Promouvoir');
    await expect(rowAlpha.locator('.settings-badge-admin')).toHaveCount(0);

    // Promotion de Kilo-2 (cible stable du lot) : le rang affiché après rafraîchissement est
    // CELUI QUE LE SERVEUR A STOCKÉ — jamais dérivé côté client.
    await rankButtonOfAlpha.click();
    await expect(rowAlpha).toContainText('Administrateur', { timeout: 5_000 });
    await expect(rankButtonOfAlpha).toHaveText('Rétrograder');

    // Rétrogradation : retour à l'état non-admin, même bouton bascule.
    await rankButtonOfAlpha.click();
    await expect(rowAlpha.locator('.settings-badge-admin')).toHaveCount(0, { timeout: 5_000 });
    await expect(rankButtonOfAlpha).toHaveText('Promouvoir');

    // Le refus nommé « dernier administrateur » est INATTEIGNABLE par l'UI (soi-même exclu de la
    // liste) : sa verbatimatilité HTTP est prouvée en fin de série, sur le compte appelant seul.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('thème sombre : coque à onglets et annuaire conformes — jetons inversés, boîte bornée intacte (REQ-01/-02)', async ({ context }) => {
    await loginAsAdmin(context);
    const page = await context.newPage();
    // Préférence mémorisée AVANT le script anti-flash du head (clé theme.ts « mira.theme »).
    await page.addInitScript(() => window.localStorage.setItem('mira.theme', 'dark'));
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });

    // Thème sombre appliqué au chargement (bloc [data-theme='dark'] de styles.css).
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();
    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    // Surfaces sombres : le panneau puise --color-surface-base-dark (#232427 → rgb(35,36,39)).
    const panelBg = await dialog.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(panelBg).toBe('rgb(35, 36, 39)');

    // Annuaire complet A→Z en sombre, zone bornée 240 px toujours scrollable en interne.
    const rows = page.locator('.settings-user-row .settings-pseudo');
    await expect(rows).toHaveCount(ALL_SEED_PSEUDOS.length);
    expect((await visiblePseudos(page)).map((p) => p.trim())).toEqual(expectedDirectory());
    const box = page.locator('.settings-list-box');
    const bb = await box.boundingBox();
    expect(bb?.height).toBe(240);

    // Bascule d'onglets en sombre : saut vertical nul également (REQ-01/-02).
    const before = await dialog.boundingBox();
    await dialog.getByRole('tab', { name: 'Redémarrage' }).click();
    await expect(dialog.getByRole('button', { name: 'Redémarrer maintenant (30 s)' })).toBeVisible();
    const after = await dialog.boundingBox();
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(1);

    // Skeleton sombre lui aussi : jeton {colors.surface-sunken} du thème, pas de blanc figé.
    const skeletonBg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-sunken').trim());
    expect(skeletonBg).toBe('#303134');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('états vides : liste complète vide puis refus HTTP verbatim « dernier administrateur » (REQ-20, INV-8 intact)', async ({ context }) => {
    // On retire tous les comptes tiers — l'admin appelant est le SEUL compte restant en base.
    let selfId = 0;
    const db = openCleanupDb();
    try {
      db.prepare('DELETE FROM users WHERE pseudo != ?').run(adminPseudo);
      const row = db.prepare('SELECT id FROM users WHERE pseudo = ? COLLATE NOCASE').get(adminPseudo) as { id: number };
      selfId = Number(row.id);
    } finally {
      db.close();
    }

    // REQ-20 — liste complète vide : message dédié, SANS bannière d'erreur.
    await loginAsAdmin(context);
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.nav-drawer-item', { hasText: 'Accueil' })).toBeVisible({ timeout: 10_000 });
    await page.locator('nav[aria-label="Navigation principale"] .nav-drawer-item', { hasText: 'Paramètres' }).click();
    const dialog = page.getByRole('dialog', { name: 'Paramètres' });
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('.settings-empty-state')).toHaveText('Aucun autre compte enregistré.', { timeout: 5_000 });
    await expect(dialog.locator('.error')).toHaveCount(0);

    // Refus nommé « au moins un administrateur » : l'UI ne peut pas le déclencher (soi-même est
    // EXCLU de la liste — aucune ligne ne permet de cibler l'unique admin), d'où la preuve HTTP
    // directe sur le compte appelant, message affiché TEL QUEL par la bannière côté client.
    const refused = await context.request.patch(`/api/admin/users/${selfId}`, { data: { isAdmin: false } });
    expect(refused.status()).toBe(409);
    expect(await refused.json()).toEqual({ error: 'Au moins un administrateur est requis.' });

    // INV-8 — l'onglet Redémarrage reste intact après tout le parcours : contrôles et libellés verbatim.
    await dialog.getByRole('tab', { name: 'Redémarrage' }).click();
    await expect(dialog.getByRole('button', { name: 'Redémarrer maintenant (30 s)' })).toBeVisible();
    await expect(dialog.getByLabel('Heure exacte du redémarrage')).toBeVisible();
    // Aucun POST n'est émis ici : le contrat /api/admin/update/restart est couvert côté serveur par
    // server/tests/restart.test.ts (aucune spec E2E de redémarrage existante — cf. Code Map du plan).

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });
});
