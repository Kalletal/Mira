# Prompt — revue quick · story S3 « pilule titre du board » (bmad-build step-04)

> Ce prompt est autonome : toutes les pièces référencées sont incluses en fin de fichier.
> Le coller tel quel dans une session de revue séparée (idéalement un autre LLM).
> Rapport attendu : la liste Markdown des findings en réponse finale (pas de sévérité, pas de tri — le triage se fait côté session build).

---

Read the plan file below (`## FICHIER: _bmad-output/epic-refonte-ux-mira/tickets/story-la-pilule-titre-du-board-porte-le-nom-editable-et-le-menu-sa-plan.md`) — the plan holding the acceptance criteria and intent — and the files its frontmatter `context:` lists (embedded below). There are no agent instruction files (`AGENTS.md`, `CLAUDE.md` or equivalents) at the repository root nor in any directory this diff touches. Then read the unified diff included below (`## FICHIER: s3-diff-review.diff`) — it is the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.

Contexte projet (utile au triage ultérieur) : React 19 sans framework CSS, Express + better-sqlite3 ; la revue quick de S2 a déjà traité les patterns « modal non confiné » et « restitution du déclencheur » — vérifie si ce change reproduit l'un de ces pièges ailleurs. Les écrans de garde (« Board introuvable », erreur de chargement) conservent volontairement « ← Retour à mes boards » jusqu'à S9 ; la toolbar E02 reste volontairement telle quelle (S4 la remplacera).

## FICHIER: s3-diff-review.diff (diff unifié depuis le baseline 7142b08, fichiers non suivis inclus)
```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 0fbb8a8..ec72a8e 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -266,3 +266,55 @@ ancré en bas — ni Favoris, ni Parcourir, ni Espaces, ni outil IA, ni Marketpl
 | Trois entrées v1 uniquement | Accueil · Mes tableaux · Rechercher ; Rechercher focuse la recherche (NAV-3) |
 | Compte en bas | Profil grisée « bientôt » · Se déconnecter → AuthView puis reconnexion OK (NAV-4) |
 | « + » charbon rond | Crée « Tableau sans titre » et ouvre le board ; échec = refus nommé, pas de navigation (NAV-5) |
+
+---
+
+# Story S3 — Pilule titre du board (REQ-05..REQ-08)
+
+Prérequis : un compte, au moins un board existant. Le chrome du board est désormais une **pilule
+flottante top-left** (☰ · nom · badge « Interne » · ⋮) posée au-dessus d'un canvas plein cadre — la
+toolbar d'édition E02 flotte à côté de la pilule, sans changement de comportement.
+
+## PILL-1 — Plus de flèche texte (REQ-05)
+
+1. Ouvrir un board depuis l'accueil ;
+2. Le chrome du board **ne contient plus « ← Mes boards »** : le seul retour arrière est ☰ → drawer ;
+3. Les écrans de garde (« Board introuvable », erreur de chargement) conservent leur bouton texte — inchangés jusqu'à S9.
+
+## PILL-2 — Renommage persisté via clic et ⋮ (REQ-06, REQ-08)
+
+1. **Clic sur le nom** dans la pilule → l'édition inline s'ouvre dans la pilule même (input prérempli) ;
+2. Saisir un nouveau nom puis **Entrée** → le nouveau nom s'affiche ; **recharger la page (F5)** : il est toujours là ;
+3. Ouvrir le menu **⋮** → choisir **« Renommer »** → l'édition inline s'ouvre comme au clic ; valider par Entrée, F5 : persisté ;
+4. Contrôle serveur : `PATCH /api/boards/<id>` en réseau renvoie 200 avec le board renommé (onglet réseau).
+
+## PILL-3 — Échap annule l'édition sans appel serveur (REQ-06)
+
+1. Clic sur le nom → saisir du texte → **Échap** ;
+2. L'édition se ferme, le nom affiché est le précédent, et **aucune requête PATCH n'est émise** (onglet réseau vide pour /boards/<id>) ;
+3. La sélection d'éléments éventuelle n'a pas été vidée par la frappe Échap dans l'input.
+
+## PILL-4 — Refus nommé du PATCH (REQ-07, INV-2)
+
+1. Clic sur le nom → saisir un nouveau nom ; **arrêter l'API** (`npm run dev` serveur) ;
+2. Valider par Entrée : un **toast nommé affiche le message serveur**, l'édition se referme et le nom affiché
+   est revenu au dernier persisté — jamais d'échec muet ;
+3. Redémarrer l'API, recharger : le nom affiché est bien le dernier réellement persisté.
+
+## PILL-5 — Menu ⋮ v1 (REQ-08)
+
+1. Ouvrir **⋮** depuis la pilule : uniquement **« Renommer »** est actif ;
+   **« Préférences bientôt »** et **« Historique bientôt »** sont grisées et inertes (clic sans effet) ;
+2. Clic en dehors du menu → il se ferme ;
+3. Rouvrir puis **Échap** → le menu se ferme et **le focus revient au bouton ⋮** d'ouverture ;
+4. Vide après trim : valider un nom réduit qu'à des espaces → toast « Le nom du board est requis », l'édition reste ouverte, aucune requête émise.
+
+## Résultat attendu récapitulatif (S3)
+
+| Case | Attendu |
+|---|---|
+| Chrome du board | Pilule flottante top-left ; plus de « ← Mes boards » (PILL-1) |
+| Renommage clic/⋮ + Entrée | Persisté et relhu après F5 (PILL-2) |
+| Échap édition | Nom restauré, zéro requête PATCH émise (PILL-3) |
+| API arrêtée pendant le PATCH | Toast nommé + nom restauré au dernier persisté (PILL-4) |
+| Menu ⋮ | Renommer actif ; Préférences/Historique grisées « bientôt » ; Échap ferme avec focus rendu (PILL-5) |
diff --git a/app/server/app.ts b/app/server/app.ts
index 37d24c6..86b7678 100644
--- a/app/server/app.ts
+++ b/app/server/app.ts
@@ -231,6 +231,33 @@ export function createApp(options: CreateAppOptions = {}) {
     res.status(201).json({ board: boardDto(row) });
   });
 
+  // S3 — premier endpoint de mutation d'un board : renommage inline depuis la pilule titre.
+  // Validations identiques au POST de création (BRD-1) ; pas de vérification de propriété
+  // (PRD : « pas de restriction d'accès par board », comme GET /api/boards/:id).
+  app.patch('/api/boards/:id', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
+    if (!name) {
+      res.status(400).json({ error: 'Le nom du board est requis.' });
+      return;
+    }
+    if (name.length > MAX_BOARD_NAME_LENGTH) {
+      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
+      return;
+    }
+    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
+    if (!existing) {
+      res.status(404).json({ error: 'Board introuvable.' });
+      return;
+    }
+    db.prepare('UPDATE boards SET name = ? WHERE id = ?').run(name, req.params.id);
+    const row = db
+      .prepare('SELECT * FROM boards WHERE id = ?')
+      .get(req.params.id) as unknown as Row<BoardRow>;
+    res.json({ board: boardDto(row) });
+  });
+
   app.get('/api/boards/:id', (req, res) => {
     const user = requireAuth(req, res);
     if (!user) return;
diff --git a/app/server/tests/boards.test.ts b/app/server/tests/boards.test.ts
index 5106652..5b3e460 100644
--- a/app/server/tests/boards.test.ts
+++ b/app/server/tests/boards.test.ts
@@ -90,4 +90,69 @@ describe('Boards — BRD-1 et BRD-2', () => {
     const list = await other.boards();
     assert.deepEqual(list.body.boards, []);
   });
-});
\ No newline at end of file
+});
+
+/**
+ * Cas de la matrice S3 (story pilule titre) : PATCH /api/boards/:id — REQ-06/REQ-07 côté serveur.
+ */
+describe('Boards — renommage inline (S3, PATCH)', () => {
+  let server: TestServer;
+
+  before(async () => {
+    server = await startTestServer();
+  });
+
+  after(async () => {
+    await server.close();
+  });
+
+  it('renommage persisté : le nouveau nom se relit par GET (trim appliqué)', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('noe', 'motdepassevalide');
+    const created = await client.createBoard('Grid v1');
+
+    const renamed = await client.renameBoard(created.body.board.id, '  Grid v2  ');
+    assert.equal(renamed.status, 200);
+    assert.equal(renamed.body.board.name, 'Grid v2', 'nom trimmé et retourné');
+
+    // Persistance réelle : une relecture GET (ce que fait un F5) renvoie le nouveau nom.
+    const fetched = await client.getBoard(created.body.board.id);
+    assert.equal(fetched.status, 200);
+    assert.equal(fetched.body.board.name, 'Grid v2');
+    assert.equal(fetched.body.board.createdAt, created.body.board.createdAt, "le reste du DTO est intact");
+  });
+
+  it('nom vide après trim refusé — message nommé identique à la création (BRD-1)', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('omar', 'motdepassevalide');
+    const created = await client.createBoard('Grid protégée');
+
+    for (const name of ['', '   ', '\t']) {
+      const res = await client.renameBoard(created.body.board.id, name);
+      assert.equal(res.status, 400);
+      assert.match(res.body.error, /nom du board est requis/i);
+    }
+
+    // Le refus n'a rien muté : l'original se relit.
+    const fetched = await client.getBoard(created.body.board.id);
+    assert.equal(fetched.body.board.name, 'Grid protégée');
+  });
+
+  it('nom trop long refusé — message nommé (mêmes bornes que la création)', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('petra', 'motdepassevalide');
+    const created = await client.createBoard('Courte');
+
+    const res = await client.renameBoard(created.body.board.id, 'a'.repeat(201));
+    assert.equal(res.status, 400);
+    assert.match(res.body.error, /ne doit pas dépasser 200 caractères/i);
+  });
+
+  it("board inexistant → « Board introuvable. » (BRD-2)", async () => {
+    const client = newClient(server.baseURL);
+    await client.register('quinn', 'motdepassevalide');
+    const res = await client.renameBoard('id-qui-n-existe-pas', 'Nouveau nom');
+    assert.equal(res.status, 404);
+    assert.match(res.body.error, /introuvable/i);
+  });
+});
diff --git a/app/server/tests/helpers.ts b/app/server/tests/helpers.ts
index 2622194..95e16ca 100644
--- a/app/server/tests/helpers.ts
+++ b/app/server/tests/helpers.ts
@@ -90,6 +90,11 @@ export class Client {
     return this.request('GET', `/boards/${id}`);
   }
 
+  /** S3 — renommage inline (PATCH /api/boards/:id). */
+  renameBoard(id: string, name: string) {
+    return this.request('PATCH', `/boards/${id}`, { name });
+  }
+
   // ---------- E02 : éléments et recherche d'images ----------
 
   listElements(boardId: string) {
diff --git a/app/web/src/api.ts b/app/web/src/api.ts
index e5cd026..24c9116 100644
--- a/app/web/src/api.ts
+++ b/app/web/src/api.ts
@@ -109,6 +109,14 @@ export const api = {
   getBoard(id: string) {
     return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
   },
+  /** S3 — renommage inline depuis la pilule titre : premier PATCH de mutation d'un board. */
+  async renameBoard(id: string, name: string): Promise<Board> {
+    const res = await request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`, {
+      method: 'PATCH',
+      body: JSON.stringify({ name }),
+    });
+    return res.board;
+  },
 
   // ---------- E02 : éléments et verrous ----------
 
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 248fcde..1bd2193 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -206,8 +206,8 @@ button {
 /* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
    style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit.
    S2 : même sort pour les boutons du drawer de navigation ([data-nav-drawer]) qui portent leur
-   propre habillage .nav-drawer-*. */
-button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]) {
+   propre habillage .nav-drawer-* ; S3 : même sort pour les boutons de la pilule titre ([data-board-pill]). */
+button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]) {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
   border-radius: var(--radius-md);    /* boutons standards : rayon md */
@@ -328,12 +328,107 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   will-change: transform;
 }
 
-/* ===================== E02 — édition riche ===================== */
+/* ===================== S3 — pilule titre du board (chrome flottant) ===================== */
 
-.topbar-e02 {
-  gap: 16px;
+/* Le header quitte le flux : ancre haut-gauche posée au-dessus du canvas plein cadre.
+   z-index 45 : au-dessus des overlays canvas (≤ 40), sous la couche drawer S2 (60+). */
+.board-chrome {
+  position: absolute;
+  top: var(--spacing-2);
+  left: var(--spacing-3);
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-3);
+  z-index: 45;
+}
+
+/* Pilule titre : ☰ · nom (édition inline au clic) · badge « Interne » · ⋮ — contenu spécifié par
+   DESIGN.md {components.pill-floating topbar board} ; ancre du popover ⋮. */
+.board-pill {
+  position: relative;
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-1);
+  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
+}
+
+/* Boutons icônes et titre hors habillage générique ([data-board-pill], sort du [data-nav-drawer] S2).
+   Discrets : fond transparent, survol en creux doux {colors.surface-sunken} (doctrine hover). */
+.board-chrome button[data-board-pill] {
+  background: transparent;
+  border: none;
+  color: var(--color-ink);
+  font-size: var(--font-size-ui);
+  padding: var(--spacing-1) var(--spacing-2);
+}
+
+.board-chrome button[data-board-pill]:hover:not(:disabled) {
+  background: var(--color-surface-sunken);
+}
+
+/* Nom affiché : graisse de titre board ({typography.board-title} 600), troncature si long. */
+.board-title {
+  font-weight: var(--font-weight-board-title);
+  max-width: 24ch;
+  overflow: hidden;
+  text-overflow: ellipsis;
+  white-space: nowrap;
+}
+
+/* Édition inline : input filet {colors.line} rayon sm, même typo que le chrome. */
+.board-title-input {
+  font-family: inherit;
+  font-size: var(--font-size-ui);
+  color: var(--color-ink);
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-sm);
+  padding: var(--spacing-1) var(--spacing-2);
+  width: 20ch;
+}
+
+/* Badge « Interne » : pastille radius-full sur jaune pâle {colors.badge-soft-bg}, typo ui-sm. */
+.board-badge {
+  background: var(--color-badge-soft-bg);
+  color: var(--color-ink);
+  font-size: var(--font-size-ui-sm);
+  border-radius: var(--radius-full);
+  padding: var(--spacing-1) var(--spacing-2);
+}
+
+/* Menu ⋮ : popover ancré sous la pilule (côté droit = côté du déclencheur).
+   z-index dans le contexte .board-chrome (45) : au-dessus du scrim, sous la couche drawer. */
+.board-menu {
+  position: absolute;
+  top: calc(100% + var(--spacing-2));
+  right: var(--spacing-3);
+  z-index: 56;
+  display: flex;
+  flex-direction: column;
+  gap: var(--spacing-1);
+  padding: var(--spacing-1);
+}
+
+.board-menu button[data-board-pill] {
+  text-align: left;
+  white-space: nowrap;
+  border-radius: var(--radius-sm);
+}
+
+/* Entrées réservées (Préférences/Historique) : grisées « bientôt », inertes (disabled natif). */
+.board-menu button[data-board-pill]:disabled {
+  cursor: default;
 }
 
+/* Couche clic-hors transparent couvrant le viewport — tout clic en dehors referme le menu. */
+.board-menu-scrim {
+  position: fixed;
+  inset: 0;
+  z-index: 55;
+}
+
+/* ===================== E02 — édition riche (toolbar conservée telle quelle ; S4 la remplacera) ===================== */
+
 .edit-toolbar {
   display: flex;
   align-items: center;
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index b81c3e9..6a48ff1 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -103,6 +103,56 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
   }
 
+  // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------
+
+  const [titleEditing, setTitleEditing] = useState(false);
+  const [titleDraft, setTitleDraft] = useState('');
+  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
+  const boardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
+
+  function startTitleEdit() {
+    if (!board) return;
+    setBoardMenuOpen(false); // « Renommer » choisi dans le menu : il se referme avant l'édition.
+    setTitleDraft(board.name);
+    setTitleEditing(true);
+  }
+
+  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
+   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
+  async function commitTitleEdit() {
+    if (!board) return;
+    const next = titleDraft.trim();
+    if (!next) {
+      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
+      // (comme la création E01 — « Le nom du board est requis »).
+      showToast('Le nom du board est requis.');
+      return;
+    }
+    try {
+      const renamed = await api.renameBoard(board.id, next);
+      setBoard(renamed);
+      setTitleEditing(false);
+    } catch (err) {
+      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
+      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
+    }
+  }
+
+  function closeBoardMenu(restoreFocus = false) {
+    setBoardMenuOpen(false);
+    if (restoreFocus) boardMenuTriggerRef.current?.focus();
+  }
+
+  /** Échap pendant l'édition ou le menu ⋮ : consommé ici AVANT la cascade canvas « clear-selection »
+   *  (boardKeyAction traite Échap même inField — capture en amont du listener window, pattern NavDrawer S2).
+   *  Annulation d'édition sans appel serveur ; menu fermé avec focus rendu au déclencheur (REQ-08). */
+  function onChromeKeyDownCapture(event: React.KeyboardEvent) {
+    if (event.key !== 'Escape' || (!titleEditing && !boardMenuOpen)) return;
+    event.stopPropagation();
+    if (titleEditing) setTitleEditing(false);
+    if (boardMenuOpen) closeBoardMenu(true);
+  }
+
   /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
   const refreshElements = useCallback(async () => {
     try {
@@ -628,19 +678,75 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
 
   return (
     <div className="canvas-page">
-      <header className="topbar topbar-e02">
-        {/* S2 : ☰ en tête de la topbar — navigation arrière Miro-like (REQ-03/REQ-04). */}
-        <button
-          type="button"
-          aria-label="Ouvrir la navigation"
-          aria-expanded={navDrawerOpen}
-          // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac.
-          onClick={(e) => { e.currentTarget.focus(); setNavDrawerOpen(true); }}
-        >
-          ☰
-        </button>
-        <button type="button" onClick={onBack}>← Mes boards</button>
-        <strong>{board.name}</strong>
+      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
+          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
+          S9) ; la toolbar E02 flotte à côté sans re-style ni changement de logique — S4 la remplacera. */}
+      <header className="board-chrome" onKeyDownCapture={onChromeKeyDownCapture}>
+        <div className="pill-floating board-pill">
+          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
+          <button
+            type="button"
+            data-board-pill
+            aria-label="Ouvrir la navigation"
+            aria-expanded={navDrawerOpen}
+            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac.
+            onClick={(e) => { e.currentTarget.focus(); setNavDrawerOpen(true); }}
+          >
+            ☰
+          </button>
+
+          {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
+              Échap annule sans appel réseau. */}
+          {titleEditing ? (
+            <input
+              className="board-title-input"
+              data-board-pill
+              value={titleDraft}
+              autoFocus
+              aria-label="Nom du board"
+              onChange={(event) => setTitleDraft(event.target.value)}
+              onKeyDown={(event) => {
+                if (event.key === 'Enter') {
+                  event.preventDefault();
+                  void commitTitleEdit();
+                }
+              }}
+            />
+          ) : (
+            <button type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
+              {board.name}
+            </button>
+          )}
+
+          {/* Badge décoratif non cliquable (DESIGN.md pill-floating) — statique en v1. */}
+          <span className="board-badge">Interne</span>
+
+          {/* Menu contexte tableau ⋮ (REQ-08) : Renommer actif ; Préférences/Historique grisées
+              « bientôt » jusqu'au thème sombre (backlog) et à E04 — inertes. */}
+          <button
+            type="button"
+            data-board-pill
+            ref={boardMenuTriggerRef}
+            aria-label="Options du tableau"
+            aria-haspopup="true"
+            aria-expanded={boardMenuOpen}
+            onClick={(e) => { e.currentTarget.focus(); setBoardMenuOpen((open) => !open); }}
+          >
+            ⋮
+          </button>
+
+          {boardMenuOpen && (
+            <>
+              {/* Couche clic-hors transparent : tout clic en dehors referme le menu. */}
+              <div className="board-menu-scrim" aria-hidden="true" onClick={() => closeBoardMenu()} />
+              <div className="pill-floating board-menu" role="group" aria-label="Options du tableau">
+                <button type="button" data-board-pill onClick={startTitleEdit}>Renommer</button>
+                <button type="button" data-board-pill disabled title="Bientôt — thème clair/sombre">Préférences <span className="muted">bientôt</span></button>
+                <button type="button" data-board-pill disabled title="Bientôt — undo/redo (E04)">Historique <span className="muted">bientôt</span></button>
+              </div>
+            </>
+          )}
+        </div>
 
         {/* Toolbar d'édition E02 */}
         <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">

=== NOUVEAU FICHIER (untracked) ===
--- _bmad-output/epic-refonte-ux-mira/tickets/story-la-pilule-titre-du-board-porte-le-nom-editable-et-le-menu-sa-plan.md ---
---
title: 'La pilule titre du board porte le nom éditable et le menu ⋮, sans flèche texte'
type: feature
ticket: '3'
created: '2026-12-09'
status: in-progress
baseline_revision: '7142b08'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/views/CanvasBoard.tsx, app/server/app.ts]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-05, REQ-06, REQ-07, REQ-08, INV-2

**Problem:** Le board s'ouvre sur un header plat E02 avec « ← Mes boards » et un nom non éditable : pas de navigation arrière Miro-like (☰/drawer seulement livré en S2 mais la flèche traîne), aucun renommage possible depuis le board, et le premier endpoint PATCH côté boards n'existe pas (`POST`/`GET /api/boards…`, app/server/app.ts).

**Approach:** Le header plat devient une pilule top-left flottante `pill-floating` (☰ + nom éditable inline persisté via un nouveau `PATCH /api/boards/:id` + badge « Interne » non cliquable + menu ⋮ Renommer · Préférences grisées · Historique grisée) ; la flèche texte disparaît du chrome du board. Échap annule l'édition sans appel serveur ; un PATCH en échec affiche le toast nommé et restaure le nom affiché (INV-2/ELN-1). Décisions demandeur 2026-12-09 : nouveau vide après trim refusé localement, édition maintenue (« Le nom du board est requis », comme la création E01) ; les écrans de garde conservent leur bouton texte jusqu'à S9.

## Boundaries & Constraints

**Always:** INV-2 — refus nommés préservés : le refus serveur du PATCH s'affiche nommé (toast existant, message serveur) et l'état affiché revient au dernier persisté ; toute couleur/typos puise dans les variables `:root` de S1 (REQ-01 épopée, zéro valeur hors jeton).

**Never:** Ne pas toucher le moteur canvas, viewport.ts ni les gestes (INV-1) ; ne pas changer la logique d'édition E02 ni sa toolbar (S4 la remplacera par la tool-rail) ; ne pas retirer le « ← Mes boards » des écrans de garde (« Board introuvable », erreur de chargement) — S9/REQ-24 les recharte ; ne pas câbler Préférences (story-theme-sombre) ni Historique (E04) — entrées grisées inertes ; ne pas toucher le drawer NavDrawer livré en S2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05 | Board ouvert, chrome affiché | Ouvrir un board depuis l'accueil | Plus de « ← Mes boards » dans le chrome ; ☰ du drawer reste le seul retour arrière | Aucun attendu |
| REQ-06 | Édition inline puis validation | Clic sur le nom (ou ⋮ → Renommer) → saisir → Entrée | Nom persisté via PATCH, réaffiché dans la pilule ; rechargement (F5) : nouveau nom toujours affiché | — |
| REQ-06 | Annulation Échap | Édition active, touche Échap | Édition annulée sans appel serveur (zéro requête réseau), nom affiché = précédent | — |
| REQ-07 | PATCH en échec | Renommage validé avec API arrêtée / serveur en erreur | Toast nommé affichant le message serveur + nom affiché restauré au dernier persisté ; jamais d'échec muet (ELN-1) | Le toast existant `showToast` porte le message `ApiError` |
| REQ-08 | Ouverture du menu ⋮ | Clic sur ⋮ dans la pilule | Uniquement Renommer actif ; Préférences et Historique grisées « bientôt », inertes (`disabled`) | Aucun attendu |
| REQ-08 | Renommer via le menu | Menu ouvert → choix Renommer | Édition inline ouverte, identique au clic sur le nom | — |
| REQ-08 | Fermeture Échap du menu | Menu ⋮ ouvert, touche Échap | Menu fermé, focus rendu au bouton ⋮ d'ouverture ; la cascade clavier canvas (désélection) n'est pas déclenchée | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L159 « Pill floating (topbar board) » : ancre haut-gauche `spacing.2 spacing.3`, ☰ → nom édition inline → badge « Interne » (`badge-soft-bg`) → ⋮ ; L69 rayons (`xl` 16 pilules, `full` badges)
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L35 menu ⋮ (calqué sur la capture Miro, élagué v1) ; L57 « Pilule titre board » : ☰ · nom inline (Entrée valide / Échap annule, PATCH serveur) · badge non cliquable · ⋮ ; plus de flèche texte
- `app/web/src/views/CanvasBoard.tsx` -- header `.topbar.topbar-e02` L631–645 : ☰ S2 + « ← Mes boards » (L642, à retirer du chrome) + `<strong>{board.name}</strong>` + toolbar E02 ; état `board/setBoard` L75, toast/`showToast` L89 (~L475), `.toast error role="status"` L741–743 ; écrans de garde L596–613 (boutons texte CONSERVÉS) ; keydown window L532– : `boardKeyAction` renvoie `clear-selection` pour Échap **même inField** (`selection.ts` L76) — le gating clavier de l'édition/menu est requis
- `app/server/app.ts` -- POST `/api/boards` L215–232 (validation nom : trim, vide → 400 « Le nom du board est requis. », > MAX_BOARD_NAME_LENGTH → 400 nommé) à répliquer ; GET `/api/boards/:id` L234–247 (aucune restriction de propriété — PRD) ; `boardDto`, requireAuth disponibles
- `app/web/src/api.ts` -- `request<T>` L52 lève `ApiError(status, message serveur)` ; ajouter `renameBoard(id, name)` à côté de `getBoard` L107
- `app/server/tests/boards.test.ts` + `helpers.ts` -- harnais node:test existant (createBoard/getBoard helpers L85–91) : ajouter un client `renameBoard` PATCH et la couverture du nouveau endpoint
- `app/web/src/styles.css` -- `:root` jetons S1, primitive `.pill-floating` L69+ ; `.topbar-e02` L333 (gap 16) ; pattern a11y/drawer de référence : `app/web/src/components/NavDrawer.tsx` (focus restitution + confinement clavier par stopPropagation en capture, revue quick S2 #2/#5/#6)
- `app/docs/manual-tests.md` -- sections de checks manuels existantes ; ajouter « Pilule titre board »

## Tasks & Acceptance

**Execution:**
- [x] `app/server/app.ts` -- nouvelle route `PATCH /api/boards/:id` : requireAuth, trim du nom, validations identiques au POST (vide → 400 « Le nom du board est requis. », trop long → même message nommé), board inexistant → 404 « Board introuvable. », sinon UPDATE + réponse `{ board: dto }` — premier endpoint de mutation d'un board ; PAS de vérification de propriété (PRD : pas de restriction d'accès par board, comme GET)
- [x] `app/web/src/api.ts` -- ajouter `renameBoard(id, name)` → `PATCH /boards/:id`, retour `{ board }` ; réutilise `request`/`ApiError` sans changement
- [x] `app/server/tests/helpers.ts` + `app/server/tests/boards.test.ts` -- helper client `renameBoard(id, name)` et cas serveur : renommage persisté (relecture GET), nom vide/blanc → 400 nommé, dépassement de longueur → 400 nommé, id inconnu → 404 introuvable
- [x] `app/web/src/views/CanvasBoard.tsx` -- transformer le header en pilule top-left flottante : ☰ conservé tel quel (S2), bouton « ← Mes boards » retiré du chrome (les écrans de garde gardent le leur), nom cliquable ouvrant une édition inline (`<input>` pré-rempli, Entrée valide → `api.renameBoard` puis `setBoard`, Échap annule sans réseau ; vide après trim refusé localement avec message « Le nom du board est requis », édition ouverte maintenue) ; badge « Interne » décoratif non cliquable ; menu ⋮ (Renommer · Préférences disabled « bientôt » · Historique disabled « bientôt »), Échap ferme et rend le focus au déclencheur, clic-hors ferme ; échec PATCH → `showToast(message serveur)` et affichage revenu à `board.name` ; gating clavier en capture sur la pilule (stopPropagation d'Échap pendant édition/menu — pattern NavDrawer #2) pour que la cascade `clear-selection` ne se déclenche pas ; toolbar E02 inchangée en comportement
- [x] `app/web/src/styles.css` -- `.board-pill*` : pilule `pill-floating` absolute top-left (`spacing.2/3`) au-dessus du canvas, nom/bouton icône discrets, badge radius-full sur `--color-badge-soft-bg`, popover ⋮ en surface base + filet + ombre pill, entrées disabled grisées ink-muted ; exclusivement des variables `:root` (REQ-01) — la toolbar E02 flotte désormais à côté de la pilule sans re-style
- [x] `app/docs/manual-tests.md` -- section « Pilule titre board » reprenant la table de vérification : renommage clic/⋮ persisté après F5, Échap édition sans requête réseau (onglet réseau), coupure API → toast nommé + restauration, menu v1 grisé, Échap menu avec focus rendu

**Acceptance Criteria:**
- REQ-05: WHILE un board est ouvert, le chrome du board shall ne contenir aucun bouton texte de retour — les écrans de garde (« Board introuvable », erreur de chargement) seuls conservent leur « ← Retour à mes boards » jusqu'à S9.

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session, comme S1/S2) ; contexte `EXPERIENCE.md`/`DESIGN.md`, CanvasBoard.tsx, app/server/app.ts chargés avant édition.
- Exclusion du habillage générique des boutons : pattern maison `[data-board-pill]` ajouté à la liste F8 (même sort que `[data-nav-drawer]` S2) — spécifique et cohérent avec l'historique de revue ; les boutons ☰/⋮/titre/menu portent l'attribut.
- Échap édition/menu : `onKeyDownCapture` sur le `<header>` consomme Échap par stopPropagation avant le listener window (boardKeyAction renvoie clear-selection même inField) — sélection d'éléments préservée pendant l'édition ; pas de modification de selection.ts (territoire S4).
- Échec PATCH : édition refermée + toast nommé, affichage laissé à `board.name` structurellement intact (jamais muté avant succès). Vide après trim : toast local « Le nom du board est requis », édition ouverte maintenue — aucun appel émis.
- La pastille couleur et le logo Mira de DESIGN.md L159 ne sont pas posés : aucun champ `Board` couleur, et le renommage app → Mira est une story backlog ; le badge « Interne » est statique en v1.
- `.topbar-e02` supprimée (classe morte) ; la toolbar E02 flotte désormais à côté de la pilule sans re-style — collision visuelle transitoire avec `.element-actionbar` tolérée jusqu'à S6 (notée au plan).
- Audit matrice : le serveur est couvert automatiquement (4 nouveaux cas `boards.test.ts`, exécutés et passants — 55/55) ; les lignes purement navigateur (REQ-05, focus menu, zéro requête Échap) suivent la doctrine du projet établie à S1/S2 : checks manuels PILL-1..PILL-5 ajoutés à `app/docs/manual-tests.md`, conformément à la colonne Check Method de la table de vérification de la story (« test navigateur manuel »).
- Vérifs : `npm test` 55/55 ✔ (dont les 4 cas PATCH et les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, diff relu ligne à ligne depuis le baseline.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Chrome flottant sans re-layout du canvas** : le `<header>` existant est rendu en overlay absolu (fond transparent, pas de bordure) ancré haut-gauche au-dessus d'un `.canvas-page` plein cadre ; la toolbar E02 reste telle quelle juste à droite de la pilule (S4 la remplacera). `.element-actionbar { top: 54px }` est mesuré depuis le haut du viewport : collision visuelle transitoire tolérée aux écrans étroits — S6 l'ancre près de la sélection.
- **Gating clavier** : `boardKeyAction` traite Échap comme `clear-selection` même dans un champ (`selection.ts` L76) ; plutôt que réordonner cette cascade (territoire S4), un onKeyDown **en capture** à la racine de la pilule consomme Échap pendant l'édition du nom ou l'ouverture du menu ⋮ — même pattern que NavDrawer (revue quick S2 finding 2, stopPropagation inconditionnel).
- **Édition inline dans la pilule même** : le `<strong>` devient un bouton à hover sunken ; l'édition remplace le texte par un input de largeur contenue (même filet/typo), sans dialog. Validation Entrée = PATCH optimiste affiché seulement après succès — en cas d'échec, `board.name` n'a jamais bougé : la restauration ELN-1 est structurelle.
- **Menu ⋮** : disclosure simple (aria-haspopup + panneau de boutons), pas de role="menu" — cohérent avec le retrait fait sur NavDrawer (revue S2 #4) ; `disabled` natif pour Préférences/Historique inertes. Fermeture Échap avec restitution explicite du focus au déclencheur (focus() avant ouverture, pattern S2 #6).
- **Badge « Interne »** : span décoratif statique (aucun champ Board nécessaire — tous les boards sont internes en v1) ; la pastille couleur de DESIGN.md L159 est écartée : aucun champ couleur n'existe sur `Board` et aucune REQ ne la couvre.

## Verification

**Commands:**
- `cd app && npm test` -- expected : suite existante + nouveaux cas PATCH boards verts (dont les 6 tests ZOM/PAN — INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur

**Manual checks (if no CLI):**
- Section « Pilule titre board » de `app/docs/manual-tests.md` jouée : renommage via clic et via ⋮ persisté après F5, Échap édition = zéro requête PATCH émise, API arrêtée → toast nommé + nom restauré, menu v1 (Renommer seul actif), Échap menu → focus au bouton ⋮, plus de « ← Mes boards » sur un board ouvert.```

## FICHIER: _bmad-output/epic-refonte-ux-mira/tickets/story-la-pilule-titre-du-board-porte-le-nom-editable-et-le-menu-sa-plan.md
```
---
title: 'La pilule titre du board porte le nom éditable et le menu ⋮, sans flèche texte'
type: feature
ticket: '3'
created: '2026-12-09'
status: in-review
baseline_revision: '7142b08'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/views/CanvasBoard.tsx, app/server/app.ts]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-05, REQ-06, REQ-07, REQ-08, INV-2

**Problem:** Le board s'ouvre sur un header plat E02 avec « ← Mes boards » et un nom non éditable : pas de navigation arrière Miro-like (☰/drawer seulement livré en S2 mais la flèche traîne), aucun renommage possible depuis le board, et le premier endpoint PATCH côté boards n'existe pas (`POST`/`GET /api/boards…`, app/server/app.ts).

**Approach:** Le header plat devient une pilule top-left flottante `pill-floating` (☰ + nom éditable inline persisté via un nouveau `PATCH /api/boards/:id` + badge « Interne » non cliquable + menu ⋮ Renommer · Préférences grisées · Historique grisée) ; la flèche texte disparaît du chrome du board. Échap annule l'édition sans appel serveur ; un PATCH en échec affiche le toast nommé et restaure le nom affiché (INV-2/ELN-1). Décisions demandeur 2026-12-09 : nouveau vide après trim refusé localement, édition maintenue (« Le nom du board est requis », comme la création E01) ; les écrans de garde conservent leur bouton texte jusqu'à S9.

## Boundaries & Constraints

**Always:** INV-2 — refus nommés préservés : le refus serveur du PATCH s'affiche nommé (toast existant, message serveur) et l'état affiché revient au dernier persisté ; toute couleur/typos puise dans les variables `:root` de S1 (REQ-01 épopée, zéro valeur hors jeton).

**Never:** Ne pas toucher le moteur canvas, viewport.ts ni les gestes (INV-1) ; ne pas changer la logique d'édition E02 ni sa toolbar (S4 la remplacera par la tool-rail) ; ne pas retirer le « ← Mes boards » des écrans de garde (« Board introuvable », erreur de chargement) — S9/REQ-24 les recharte ; ne pas câbler Préférences (story-theme-sombre) ni Historique (E04) — entrées grisées inertes ; ne pas toucher le drawer NavDrawer livré en S2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05 | Board ouvert, chrome affiché | Ouvrir un board depuis l'accueil | Plus de « ← Mes boards » dans le chrome ; ☰ du drawer reste le seul retour arrière | Aucun attendu |
| REQ-06 | Édition inline puis validation | Clic sur le nom (ou ⋮ → Renommer) → saisir → Entrée | Nom persisté via PATCH, réaffiché dans la pilule ; rechargement (F5) : nouveau nom toujours affiché | — |
| REQ-06 | Annulation Échap | Édition active, touche Échap | Édition annulée sans appel serveur (zéro requête réseau), nom affiché = précédent | — |
| REQ-07 | PATCH en échec | Renommage validé avec API arrêtée / serveur en erreur | Toast nommé affichant le message serveur + nom affiché restauré au dernier persisté ; jamais d'échec muet (ELN-1) | Le toast existant `showToast` porte le message `ApiError` |
| REQ-08 | Ouverture du menu ⋮ | Clic sur ⋮ dans la pilule | Uniquement Renommer actif ; Préférences et Historique grisées « bientôt », inertes (`disabled`) | Aucun attendu |
| REQ-08 | Renommer via le menu | Menu ouvert → choix Renommer | Édition inline ouverte, identique au clic sur le nom | — |
| REQ-08 | Fermeture Échap du menu | Menu ⋮ ouvert, touche Échap | Menu fermé, focus rendu au bouton ⋮ d'ouverture ; la cascade clavier canvas (désélection) n'est pas déclenchée | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L159 « Pill floating (topbar board) » : ancre haut-gauche `spacing.2 spacing.3`, ☰ → nom édition inline → badge « Interne » (`badge-soft-bg`) → ⋮ ; L69 rayons (`xl` 16 pilules, `full` badges)
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L35 menu ⋮ (calqué sur la capture Miro, élagué v1) ; L57 « Pilule titre board » : ☰ · nom inline (Entrée valide / Échap annule, PATCH serveur) · badge non cliquable · ⋮ ; plus de flèche texte
- `app/web/src/views/CanvasBoard.tsx` -- header `.topbar.topbar-e02` L631–645 : ☰ S2 + « ← Mes boards » (L642, à retirer du chrome) + `<strong>{board.name}</strong>` + toolbar E02 ; état `board/setBoard` L75, toast/`showToast` L89 (~L475), `.toast error role="status"` L741–743 ; écrans de garde L596–613 (boutons texte CONSERVÉS) ; keydown window L532– : `boardKeyAction` renvoie `clear-selection` pour Échap **même inField** (`selection.ts` L76) — le gating clavier de l'édition/menu est requis
- `app/server/app.ts` -- POST `/api/boards` L215–232 (validation nom : trim, vide → 400 « Le nom du board est requis. », > MAX_BOARD_NAME_LENGTH → 400 nommé) à répliquer ; GET `/api/boards/:id` L234–247 (aucune restriction de propriété — PRD) ; `boardDto`, requireAuth disponibles
- `app/web/src/api.ts` -- `request<T>` L52 lève `ApiError(status, message serveur)` ; ajouter `renameBoard(id, name)` à côté de `getBoard` L107
- `app/server/tests/boards.test.ts` + `helpers.ts` -- harnais node:test existant (createBoard/getBoard helpers L85–91) : ajouter un client `renameBoard` PATCH et la couverture du nouveau endpoint
- `app/web/src/styles.css` -- `:root` jetons S1, primitive `.pill-floating` L69+ ; `.topbar-e02` L333 (gap 16) ; pattern a11y/drawer de référence : `app/web/src/components/NavDrawer.tsx` (focus restitution + confinement clavier par stopPropagation en capture, revue quick S2 #2/#5/#6)
- `app/docs/manual-tests.md` -- sections de checks manuels existantes ; ajouter « Pilule titre board »

## Tasks & Acceptance

**Execution:**
- [x] `app/server/app.ts` -- nouvelle route `PATCH /api/boards/:id` : requireAuth, trim du nom, validations identiques au POST (vide → 400 « Le nom du board est requis. », trop long → même message nommé), board inexistant → 404 « Board introuvable. », sinon UPDATE + réponse `{ board: dto }` — premier endpoint de mutation d'un board ; PAS de vérification de propriété (PRD : pas de restriction d'accès par board, comme GET)
- [x] `app/web/src/api.ts` -- ajouter `renameBoard(id, name)` → `PATCH /boards/:id`, retour `{ board }` ; réutilise `request`/`ApiError` sans changement
- [x] `app/server/tests/helpers.ts` + `app/server/tests/boards.test.ts` -- helper client `renameBoard(id, name)` et cas serveur : renommage persisté (relecture GET), nom vide/blanc → 400 nommé, dépassement de longueur → 400 nommé, id inconnu → 404 introuvable
- [x] `app/web/src/views/CanvasBoard.tsx` -- transformer le header en pilule top-left flottante : ☰ conservé tel quel (S2), bouton « ← Mes boards » retiré du chrome (les écrans de garde gardent le leur), nom cliquable ouvrant une édition inline (`<input>` pré-rempli, Entrée valide → `api.renameBoard` puis `setBoard`, Échap annule sans réseau ; vide après trim refusé localement avec message « Le nom du board est requis », édition ouverte maintenue) ; badge « Interne » décoratif non cliquable ; menu ⋮ (Renommer · Préférences disabled « bientôt » · Historique disabled « bientôt »), Échap ferme et rend le focus au déclencheur, clic-hors ferme ; échec PATCH → `showToast(message serveur)` et affichage revenu à `board.name` ; gating clavier en capture sur la pilule (stopPropagation d'Échap pendant édition/menu — pattern NavDrawer #2) pour que la cascade `clear-selection` ne se déclenche pas ; toolbar E02 inchangée en comportement
- [x] `app/web/src/styles.css` -- `.board-pill*` : pilule `pill-floating` absolute top-left (`spacing.2/3`) au-dessus du canvas, nom/bouton icône discrets, badge radius-full sur `--color-badge-soft-bg`, popover ⋮ en surface base + filet + ombre pill, entrées disabled grisées ink-muted ; exclusivement des variables `:root` (REQ-01) — la toolbar E02 flotte désormais à côté de la pilule sans re-style
- [x] `app/docs/manual-tests.md` -- section « Pilule titre board » reprenant la table de vérification : renommage clic/⋮ persisté après F5, Échap édition sans requête réseau (onglet réseau), coupure API → toast nommé + restauration, menu v1 grisé, Échap menu avec focus rendu

**Acceptance Criteria:**
- REQ-05: WHILE un board est ouvert, le chrome du board shall ne contenir aucun bouton texte de retour — les écrans de garde (« Board introuvable », erreur de chargement) seuls conservent leur « ← Retour à mes boards » jusqu'à S9.

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session, comme S1/S2) ; contexte `EXPERIENCE.md`/`DESIGN.md`, CanvasBoard.tsx, app/server/app.ts chargés avant édition.
- Exclusion du habillage générique des boutons : pattern maison `[data-board-pill]` ajouté à la liste F8 (même sort que `[data-nav-drawer]` S2) — spécifique et cohérent avec l'historique de revue ; les boutons ☰/⋮/titre/menu portent l'attribut.
- Échap édition/menu : `onKeyDownCapture` sur le `<header>` consomme Échap par stopPropagation avant le listener window (boardKeyAction renvoie clear-selection même inField) — sélection d'éléments préservée pendant l'édition ; pas de modification de selection.ts (territoire S4).
- Échec PATCH : édition refermée + toast nommé, affichage laissé à `board.name` structurellement intact (jamais muté avant succès). Vide après trim : toast local « Le nom du board est requis », édition ouverte maintenue — aucun appel émis.
- La pastille couleur et le logo Mira de DESIGN.md L159 ne sont pas posés : aucun champ `Board` couleur, et le renommage app → Mira est une story backlog ; le badge « Interne » est statique en v1.
- `.topbar-e02` supprimée (classe morte) ; la toolbar E02 flotte désormais à côté de la pilule sans re-style — collision visuelle transitoire avec `.element-actionbar` tolérée jusqu'à S6 (notée au plan).
- Audit matrice : le serveur est couvert automatiquement (4 nouveaux cas `boards.test.ts`, exécutés et passants — 55/55) ; les lignes purement navigateur (REQ-05, focus menu, zéro requête Échap) suivent la doctrine du projet établie à S1/S2 : checks manuels PILL-1..PILL-5 ajoutés à `app/docs/manual-tests.md`, conformément à la colonne Check Method de la table de vérification de la story (« test navigateur manuel »).
- Vérifs : `npm test` 55/55 ✔ (dont les 4 cas PATCH et les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, diff relu ligne à ligne depuis le baseline.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Chrome flottant sans re-layout du canvas** : le `<header>` existant est rendu en overlay absolu (fond transparent, pas de bordure) ancré haut-gauche au-dessus d'un `.canvas-page` plein cadre ; la toolbar E02 reste telle quelle juste à droite de la pilule (S4 la remplacera). `.element-actionbar { top: 54px }` est mesuré depuis le haut du viewport : collision visuelle transitoire tolérée aux écrans étroits — S6 l'ancre près de la sélection.
- **Gating clavier** : `boardKeyAction` traite Échap comme `clear-selection` même dans un champ (`selection.ts` L76) ; plutôt que réordonner cette cascade (territoire S4), un onKeyDown **en capture** à la racine de la pilule consomme Échap pendant l'édition du nom ou l'ouverture du menu ⋮ — même pattern que NavDrawer (revue quick S2 finding 2, stopPropagation inconditionnel).
- **Édition inline dans la pilule même** : le `<strong>` devient un bouton à hover sunken ; l'édition remplace le texte par un input de largeur contenue (même filet/typo), sans dialog. Validation Entrée = PATCH optimiste affiché seulement après succès — en cas d'échec, `board.name` n'a jamais bougé : la restauration ELN-1 est structurelle.
- **Menu ⋮** : disclosure simple (aria-haspopup + panneau de boutons), pas de role="menu" — cohérent avec le retrait fait sur NavDrawer (revue S2 #4) ; `disabled` natif pour Préférences/Historique inertes. Fermeture Échap avec restitution explicite du focus au déclencheur (focus() avant ouverture, pattern S2 #6).
- **Badge « Interne »** : span décoratif statique (aucun champ Board nécessaire — tous les boards sont internes en v1) ; la pastille couleur de DESIGN.md L159 est écartée : aucun champ couleur n'existe sur `Board` et aucune REQ ne la couvre.

## Verification

**Commands:**
- `cd app && npm test` -- expected : suite existante + nouveaux cas PATCH boards verts (dont les 6 tests ZOM/PAN — INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur

**Manual checks (if no CLI):**
- Section « Pilule titre board » de `app/docs/manual-tests.md` jouée : renommage via clic et via ⋮ persisté après F5, Échap édition = zéro requête PATCH émise, API arrêtée → toast nommé + nom restauré, menu v1 (Renommer seul actif), Échap menu → focus au bouton ⋮, plus de « ← Mes boards » sur un board ouvert.```

## FICHIER: _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
```
---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-09
---

## Foundation

Web applicatif **desktop/laptop d'abord** (session unique par onglet, hash-routes existantes conservées : `#/`, `#/board/{id}`). L'identité visuelle vit dans [`DESIGN.md`](./DESIGN.md) — tokens `{colors.*}`, `{typography.*}`, pilules flottantes `pill-floating` ; cette spine ne redéfinit que le comportemental. Aucune système de composants externe aujourd'hui (CSS maison, React 19) : les spec visuelles de DESIGN.md.Components sont la cible à atteindre, l'existant E02 est la base à rechromer, pas à réécrire (le moteur canvas GPU — `.world` transformée, coordonnées monde, zoom molette au pointeur 25–400 % — est gelé et inchangé).

Exclusions produit assumées, héritées du PRD et confirmées par le demandeur : **aucun outil IA** (pas de « Par quoi on commence ? », pas de questions en langage naturel dans la recherche, pas de Sidekicks), **ni Marketplace/intégrations tiers**, ni médias vidéo/audios. Toute surface qui tenterait ces contours est hors contrat.

## Information Architecture

```
Auth (connexion / inscription — comptes maison pseudo+mot de passe)
  └─ Accueil  #/            ← titre d'accueil, recherche, « Commencer de zéro », tableaux récents
       ├─ [drawer] Panneau latéral   (Accueil · Favoris* · Rechercher* · compte → menu profil → déconnexion)
       └─ Board    #/board/{id}      ← canvas plein cadre + chrome flottant
```

| Surface | Atteinte depuis | Rôle |
|---|---|---|
| Auth — Connexion / Inscription | Ouverture sans session ; sortie du menu profil | Une carte centrée sur `{colors.surface-page}`, tab Connexion/Inscription, messages d'erreur explicites (ACC-3 : jamais détailler un échec de connexion) |
| Accueil | Après auth ; « Accueil » dans le drawer | Salutation serif `{typography.greeting}` (« Belle soirée, {pseudo} ») · recherche (voir Voice below — pas de question IA) · carrousel « Commencer de zéro » · tableau « Revenir aux éléments récents » avec bascule liste/tuiles, colonnes Nom (+ Modifié par), Dernière ouvert |
| Drawer panneau latéral | ☰ dans la pilule du board ; burger accueil | 280 px en drawer au-dessus du contenu (ferme Échap/clic-hors) : entrées nav + compte en bas → menu **Profil** · **Se déconnecter**. *Entrées « Favoris », « Parcourir », « Espaces » de la capture Miro écartées : v1 = Accueil / Mes tableaux / Rechercher (minimalisme confirmé par le demandeur, 2026-12-08) — l'équipe de 20 n'a pas besoin d'espaces imbriqués* |
| Board — canvas + chrome | Ligne du tableau récents ; lien direct | Voir la section dédiée ci-dessous |

Le menu « ⋮ » de la pilule du board ouvre le contexte tableau, calqué sur la capture `imports/menu-tableau-preferences-undo-reference.png` mais élagué au périmètre : **Renommer** (édition inline du nom), **Préférences** (thème **Clair / Sombre**, grille visible/cachée, densité) ; hors périmètre v1 : états, écrans interactifs, attribution de statut. Undo/Rétablir restent visibles ici ET en bas de tool-rail avec leurs raccourcis (`Ctrl+Z` / `Ctrl+Y`) — portés par E04 (voir Interaction Primitives).

Les **templates proposés** (carrousel « Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set) : première carte « Créer un tableau vierge », puis des templates internes dont **« Grille hebdomadaire »** en tête — pré-assemblés en éléments simples sur le canvas, sans aucun format structuré (maximum conforme au PRD). Le premier lot exact s'affine au ticketing.

## Voice and Tone

Microcopy française, verbes concrets, zéro exclamation decorative. Le ton Miro (« Par quoi on commence ? ») est séduisant mais glisse vers l'IA : Mira reste factual et chaleureux sobrement.

| À faire | À éviter |
|---|---|
| « Belle soirée, Gilles » (salutation serif, seule exception lyrique) | « Bien ouais, on retourne travailler ! 🚀 » |
| Refus verrou : « Élément protégé par Cédric — modification refusée » (INV-2 : le poseur est nommé, tel quel depuis E02) | « Action impossible » sans sujet ni auteur |
| « Tableau introuvable. ← Retour à mes tableaux » | Écran 404 technique / vue bloquée |
| Recherche : placeholder « Rechercher un tableau » — tableaux seuls en v1, comme le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959)) ; membres = @mentions E03 | « Rechercher ou poser une question » (contour IA, exclu) |
| Toast réseau : « Position restaurée — la modification n'a pas abouti. » | Silencieux par échec (ELN-1 l'interdit déjà côté code) |

## Component Patterns

Comportements ; le visuel vit dans `DESIGN.md.Components`. Inventaire du chrome, dérivé des captures du demandeur avec les exclusions notées :

| Composant | Emplacement | Règles de comportement |
|---|---|---|
| Pilule titre board | top-left flottante | ☰ ouvre le drawer · nom = édition inline au clic (Entrée valide, Échap annule ; PATCH serveur) · badge « Interne » non cliquable · ⋮ → menu contexte tableau ci-dessus. Le bouton « ← Mes boards » quitte la pilule : la navigation arrière passe par ☰/drawer et le logo (comme Miro), plus de flèche texte |
| Tool-rail gauche | flottante, bord gauche | Haut→bas, segments séparés par filet : **① Sélection** (V — outil par défaut permanent) · **② Modèles/templates** (popover léger ; v1 acté — « tableau vierge » en première carte puis templates internes dont « Grille hebdomadaire », voir Information Architecture) · **③ Texte** (T) · **④ Formes et lignes** (popover rectangle / ellipse / losange — périmètre E02 ; flèches et lignes = candidate ultérieure, hors v1) · **⑤ Cadre** — regroupe visuellement des éléments : cadre délimité + titre court, regroupement simple non imbriqué en v1 (profondeur d'implémentation à fixer au ticketing) · **⑥ Image (autocollant)** → panneau recherche images libres de droits · **⑦ Commentaire** (E03 — réservé grisé « bientôt » tant qu'E03 n'est pas livré). Segment bas séparé : **Undo / Redo** — visibles mais grisés « bientôt (E04) » jusqu'à la livraison de l'historique, puis actifs. *Exclus définitivement : Formats et flux IA, stylo/pen, emojis & gif, médias, intégrations.* |
| Outils persistants | global board | Contrairement à l'existant (outil consommé au 1er clic), un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le geste Miro. Clic suivant = poser un autre élément du même type |
| Barre d'actions contextuelle | ancrée près de l'élément sélectionné | Apparaît au-dessus de la sélection (sous si near-edge) : swatches palette encre+6, verrouiller / protéger (nom du poseur affiché), supprimer. Se replie sur une pastille « ⋯ » si écran étroit. Multi-sélection (actée) : mêmes actions appliquées au groupe — couleur, verrou, suppression |
| Contrôles zoom | bottom-right flottante | − · % cliquable (menu : 25/50/100/200/400) · + · ajuster-au-contenu et « zoom sur la sélection ». Molette = zoom au pointeur (gelé E01, inchangé) |
| Panneau recherche images | drawer droit 320 px | Comportement IMG-1 conservé (requête → grille Pixabay → clic posage) ; améliorations : posage **au clic dans le panneau** conservé mais l'image arrive au centre du viewport visible avec jitter (existant, OK) ; ajout depuis URL écarté (upload hors périmètre PRD) |
| Toasts refus/erreur | bas-canvas centré | Refus INV-2 et ELN-1 affichés tels quels, nommant le poseur ; variante danger `DESIGN.md`. Jamais d'échec muet (déjà garanti côté code E02 — conservé) |

## State Patterns

| État | Surface | Traitement |
|---|---|---|
| Chargement accueil / board | global | Skeletons sobres aux couleurs `{colors.surface-sunken}` (lignes du tableau, pilule+tool-rail en gris) — jamais de spinner centré seul ; le canvas charge vide puis peuplé |
| Accueil sans board | Accueil | Écran vide serif : « Rien pour l'instant. » + une seule action « Créer un tableau vierge ». Pas d'illustration bruyante |
| Board 404 / supprimé (BRD-2) | Board | Carte propre « Tableau introuvable » + retour accueil — conservé de l'existant, re-charté |
| Éléments en cours de chargement | Canvas | Le chrome (pilule, rail, zoom) est **immédiatement interactif** ; le canvas affiche la grille puis les éléments — aucun état bloqué |
| Refus serveur (INV-1b/INV-2, ELN-1) | Toast + rollback | Message nommé → l'élément revient visuellement à son état serveur (existant E02 : conservé tel quel, c'est un acquis de parité) |
| Hors-ligne / réseau coupé | global | Bandeau pilule haut-centre ambre `{colors.badge-soft-bg}` « Hors connexion — vos actions reprendront au retour » ; le canvas reste navigable (pan/zoom sont locaux) |
| Verrous | Élément + barre contexte | Badge cadenas `lock-simple` / bouclier `lock-protected` sur l'élément ; drag ou double-clic refusé → toast nommé ; la sélection reste toujours autorisée (matrice E02, inchangée) |
| Édition en cours (futur E03) | Élément | Anneau `{colors.primary}` + curseur/nom de l'éditeur (INV-1a/b) — la spine réserve le emplacement visuel dès maintenant pour que E03 se greffe sans refonte |

## Interaction Primitives

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Renégociation demandeur 2026-12-09 : le drag gauche sur le fond quitte le pan pour tracer la box de sélection — parité Miro d'origine. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris — gestes principaux de navigation depuis la renégociation 2026-12-09. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — livrée (story `backlog/story-multi-selection-canvas`, implémentée + testée, validation demandeur en attente) : clic gauche + glisse sur le fond trace une box de sélection contour bleu foncé / intérieur bleu clair qui capture tout élément traversé ou contenu dans le rectangle ; la box remplace la sélection au relâcher (parité Miro), `Maj+clic` ajoute/retire un à un ; drag groupé des éléments sélectionnés — les verrous restent en place avec toast nommé. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable).
- **Redimensionnement** — acté par le demandeur (2026-12-08) : poignées aux coins de la sélection ; texte auto-largeur conservé, formes/images redimensionnables par glisse de coin ; Alt = proportions verrouillées. *Même renégociation de scope au ticketing.*
- **Undo / Redo** — portage acté par le demandeur (2026-12-08) : c'est **E04, Historique & restauration**, qui porte l'implémentation. D'ici là, boutons rail/menu ⋮ et raccourcis `Ctrl+Z`/`Ctrl+Y` affichés grisés « bientôt » ; une fois E04 livré, le geste se comporte comme celui de Miro.
- **Raccourcis clavier board** : V sélection · T texte · R rectangle / O ellipse / D losange · Suppr suppression (existant) · Échap = désarme outil, ferme panneaux, désélectionne (ordre décroissant comme Miro) · `Ctrl+A` tout sélectionner.
- **Tactile/multitouch** : écarté — confirmé non nécessaire par le demandeur (2026-12-08) ; l'équipe travaille sur poste. Le code actuel ignore le multi-pointeur par design, on le laisse ainsi.

**Clavier global :** `/` focuse le champ de recherche de l'accueil, Entrée ouvre le premier résultat (pas de palette/commande en v1) ; Tab suit l'ordre de lecture partout.

## Accessibility Floor

Comportemental (contraste et tokens vivent dans DESIGN.md) : cible **WCAG 2.2 AA** sur chrome et contrôles — atteignable avec les tokens actuels `{colors.ink}`/`{colors.primary}` ; la grille canvas et le jaune badge restent sous contrôle de ratio car non porteurs d'information seule (le verrou protégé est aussi nommé textuellement dans sa barre/toast). Focus visible `{colors.primary}` partout, y compris sur éléments du canvas — le Tab-y focus un élément revient à le sélectionner (v1). Toasts et refus en `aria-live=polite` (déjà le cas zoom/lock en E02 — étendu aux confirmations). Rôles `toolbar` conservés ; menus ⋮ = popovers fermés par Échap avec restitution du focus.

## Responsive & Platform

| Breakpoint | Comportement chrome |
|---|---|
| ≥ 1280 px | Chrome complet : drawer accessible, tool-rail étiquetée au hover (tooltips), barre contextuelle complète |
| 1024–1279 px | Tool-rail icônes seules resserrées ; panneau image en overlay plein écran plutôt que colonne |
| < 1024 px | Non vise — Mira est un outil poste de travail (tactile écarté, décision demandeur) ; en dessous, simple dégradation consultative sans garantie |

## Inspiration & Anti-patterns

- **Lifté de Miro (références du demandeur) :** le chrome flottant plein cadre ; pilule titre top-left + tool-rail gauche + zoom bottom-right ; drawer latéral avec compte en bas ; accueil salutation-serif + carrousel templates + tableau des récents ; outils persistants jusqu'Échap ; undo/redo au bas du rail et via `Ctrl+Z/Y`.
- **Conservé de l'existant E01/E02 (acquis, ne pas régresser) :** zoom molette au pointeur 25–400 %, fond pointillé/grille qui suit le viewport, double-clic → texte ici, refus nommés INV-1/INV-2 avec rollback visuel ELN-1, jamais de vue bloquée.
- **Rejeté — IA sous quelque forme que ce soit** (question en langage naturel, generateurs, sidekick) : hors périmètre PRD et exclusion explicite du demandeur ; la recherche ne reste que tableaux/membres.
- **Rejeté — Marketplace, intégrations tierces, médias vidéo/audio** : idem (hors-périmètre PRD).
- **Rejeté — structures natives lourdes** (Tables, Timeline/Gantt gérés comme objets) : le PRD exclut les formats structurés ; la grille hebdo reste dessinée à main nue sur canvas libre `[NOTE]` un template « Grille hebdomadaire » pré-assemblé en éléments est le maximum autorisé sans renégociation.

## Key Flows

### Flow 1 — La semaine ordinaire (UJ-A du PRD, protagonistes : Cédric le manager puis l'équipe)

1. Cédric ouvre Mira ; accueil : « Belle soirée, Cédric », tableau « Revenir aux éléments récents » en tête avec *Daily DEP*.
2. Il clique la ligne — chrome flottant apparaît sur canvas vierge ; il arme Formes → rectangle et trace au clic-glissé les colonnes Lundi→Vendredi de sa grid (drag-to-size), puis ajuste un bloc d'un drag de poignée.
3. Il double-clique le fond : un curseur texte surgit, il tape « CÉDRIC », choisit sa couleur d'encre dans la barre contextuelle ancrée au-dessus du bloc, arme le bouclier → **protégé** sur les blocs figés.
4. Pendant ce temps, Sam arme Texte (T) et pose ses missions colorées sur sa ligne ; l'outil reste armé, elle enchaîne les posages sans re-cliquer l'icône — comme chez Miro.
5. **Climax :** la grid entière de la semaine est posée : Cédric zoome à 25 % avec la molette au pointeur pour lire tout le département d'un coup (zoom widget affichant « 25 % »), ajuste un bloc mal placé d'un drag, `Ctrl+Z` annule un mot mal frappé. Personne n'a ouvert Miro ; chaque geste quotidien est le geste attendu.

Défaillance : Sam tente de déplacer un bloc protégé → toast « Élément protégé par Cédric — modification refusée », le bloc reste intact (INV-2) ; réseau coupé pendant son drag → retour visuel à la position serveur + toast (ELN-1).

### Flow 2 — Le rattrapage (UJ-C du PRD, protagoniste : Sam après une fausse manœuvre) `[surface E04 — conçue maintenant, livrée plus tard]`

1. Sam sélectionne trop d'éléments et supprime par erreur plusieurs blocs.
2. Menu ⋮ de la pilule → **Historique** (emplacement réservé dès v1 du menu, entrée désactivée « bientôt »).
3. `[E04]` Il choisit la version d'avant dans le temps-ligne des versions, restaure ; les verrous protégés de Cédric reviennent intacts (INV-2), son propre travail d'heures est conservé tant que la version choisie le contient.
4. **Climax :** en quelques clics, le board redevient celui d'avant l'accident — c'est ce filet qui autorise « tout le monde peut supprimer » (PRD).

### Flow 3 — L'atelier d'équipe (UJ-B) `[surface E06/E03 — greffe réservée]`

Pendant un point, on arme Commentaire/vote depuis la tool-rail (entrées « bientôt » → actives en E03/E06) ; les curseurs et avatars des éditeurs apparaissent sur le canvas sans qu'aucune autre surface n'ait à être refondue — l'emplacement visuel est réservé dès maintenant dans State Patterns.

---
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*```

## FICHIER: _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
```
---
name: Mira
description: Système visuel du whiteboard collaboratif de planning interne (~20 personnes). Posture « même thème que Miro » : chrome flottant sur canvas plein cadre, thèmes clair et sombre (calqués sur Miro), icônes fines monochromes, bleu d'action unique et accent jaune. Références capturées dans imports/ (captures Miro réelles fournies par le demandeur, 2026-12-08).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - imports/accueil-miro-reference.png
  - imports/sidebar-navigation-menu-profil-reference.png
  - imports/board-canvas-chrome-reference.png
  - imports/topbar-pill-board-titre-reference.png
  - imports/menu-tableau-preferences-undo-reference.png
created: 2026-12-08
updated: 2026-12-08
colors:
  # Chrome et surfaces — blanc cassé Miro, jamais de gris pur en fond de page.
  surface-base: '#FFFFFF'      # pilules, cartes, panneaux flottants
  surface-canvas: '#FFFFFF'    # fond du board (le canvas est blanc)
  surface-page: '#FBFAF8'      # accueil/auth — blanc chaud très légèrement teinté
  surface-sunken: '#F4F3F0'    # sections en creux (bandeau « Commencer de zéro », hover doux)
  ink: '#1A1B1E'               # texte principal + boutons charbon (« Inviter des membres »)
  ink-muted: '#6B7280'         # texte secondaire, métadonnées, placeholders
  line: '#E5E4E0'              # filets et bordures chauds sur surfaces claires
  grid-canvas: '#EBEAE6'       # grille/pointillés du canvas infini — doit rester sous le seuil d'attention
  # Marque — deux couleurs, c'est tout.
  primary: '#4262FF'           # bleu Miro-like : CTA (« Partager »), sélection d'éléments, focus clavier
  brand-yellow: '#FFD302'      # jaune de marque (logo Mira) ; badges type « Interne » en déclinaison pâle
  badge-soft-bg: '#FFF6C9'     # fond des badges pastille (« Interne », états) sur texte ink
  danger: '#DE3541'            # suppression, erreurs — uniquement pour cela
  lock-simple: '#8A8F98'       # verrou simple (anti-accident), discret
  lock-protected: '#B08900'    # verrou protégé, relié au jaune de marque en version lisible
  # Thème sombre — calqué sur le thème dark de Miro : gris-noyeux, jamais noir pur ;
  # accents et couleurs d'encre des éléments inchangés.
  surface-base-dark: '#232427'      # pilules, popovers, panneaux flottants
  surface-canvas-dark: '#16171A'    # fond du board en thème sombre
  surface-page-dark: '#1B1C1E'      # accueil/auth sombre
  surface-sunken-dark: '#303134'    # sections creuses / hover / outil actif, sombre
  ink-on-dark: '#F2F2EF'            # texte/icônes sur surfaces sombres (équivalent de {colors.ink})
  line-dark: '#3A3B3E'              # filets et bordures sombres
  grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
  badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
typography:
  ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: 14px
    lineHeight: 1.45
  ui-sm: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 12px }
  greeting:                      # titre d'accueil « Belle soirée, Mira » — le moment éditorial
    fontFamily: "'Source Serif Pro', Georgia, serif"   # serif éditorial calqué sur la home Miro (substitut libre)
    fontSize: 44px
    fontWeight: '500'
    lineHeight: 1.1
    letterSpacing: '-0.01em'
  board-title: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14px, fontWeight: '600' }
rounded:
  sm: 4px          # inputs, petits contrôles
  md: 8px          # boutons, vignettes template
  lg: 12px         # cartes, popovers menus
  xl: 16px         # pilules flottantes (topbar board, barre zoom), panneaux latéraux
  full: 9999px     # boutons icônes ronds dans la tool-rail, swatches, badges
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  gutter-page: 40px    # marge latérale accueil/auth (plein écran large)
components:
  pill-floating:               # la pièce maîtresse du chrome : topbar board, barre zoom, tool-rail segmentée
    background: '{colors.surface-base}'
    radius: '{rounded.xl}'
    border: '1px solid {colors.line}'
    shadow: '0 2px 12px rgba(26,27,30,0.08)'   # ombre douce « pose sur le canvas », jamais dure
    padding: '{spacing.2} {spacing.3}'
  icon-button-rail:            # bouton icône de la tool-rail verticale
    size: 40px
    radius: '{rounded.full}'
    foreground: '{colors.ink}'
    background-active: '{colors.surface-sunken}'   # outil actif : fond en creux, PAS un remplissage noir
  button-primary-charcoal:     # « Inviter des membres », actions globales
    background: '{colors.ink}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '10px 20px'
  button-action-blue:          # « Partager » et CTA d'action sur contenu
    background: '{colors.primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '8px 16px'
  template-card:               # vignette du carrousel « Commencer de zéro »
    background: '{colors.surface-base}'
    border: '1px solid {colors.line}'
    radius: '{rounded.lg}'
    preview-height: 96px       # aperçu miniature du contenu, label sous la carte
  board-row:                   # ligne du tableau « Revenir aux éléments récents »
    background: transparent
    hover: '{colors.surface-sunken}'
    padding: '12px {spacing.4}'
    divider-bottom: '1px solid {colors.line}'
  swatch-palette:              # couleur d'encre/forme (barre de contexte)
    size: 20px
    radius: '{rounded.full}'
    ring-active: '2px solid {colors.primary} (offset 2px)'
  selection-frame:             # cadre de sélection sur élément du canvas
    stroke: '2px {colors.primary}'
    handles: 8px carrés blancs bordés primary aux coins
---

## Brand & Style

Mira est l'outil de planning hebdomadaire d'une équipe interne d'environ 20 personnes : grids dessinées à la main sur un canvas infini, blocs colorés, verrous, images. Le produit n'a pas de vocation marché — il doit surtout **disparaître derrière le travail** : quand quelqu'un ouvre Mira, ce qu'il voit c'est son tableau, pas l'outil.

La posture visuelle est celle que le demandeur a posée sans ambiguïté : « vraiment similaire à Miro ». Cela se traduit par trois discipline :

1. **Le canvas est le produit.** Toute la chrome (pilules de titre, tool-rail, contrôles de zoom) flotte au-dessus d'un fond blanc plein cadre avec sa grille discrète. Aucun bandeau applicatif massif, aucune barre système opaque : les panneaux flottants laissent voir le travail autour d'eux.
2. **Deux couleurs de marque, c'est tout.** Le bleu `{colors.primary}` signifie « action et sélection » ; le jaune `{colors.brand-yellow}` est la signature de la marque (logo). Tout le reste est une échelle neutre chaude — blanc cassé, encre charbon, filets gris-beige. Les couleurs vives n'appartiennent qu'aux **éléments du board** (palette d'encre des textes/formes), jamais au chrome.
3. **Les icônes sont un système, pas des décorations.** Trait fin 1,5–2 px, monochrome `{colors.ink}`, dessin géométrique sobre — l'équivalent visuel de la police d'icônes Miro. Zéro emoji dans le chrome (les emoji actuels ▭ ◯ ◇ 🔒 🛡 🖼 sont bannis du rendu cible).

Moment éditorial unique : le **titre d'accueil** (« Belle soirée, {pseudo} ») en serif `{typography.greeting}` — la seule place où Mira ose une voix d'éditorialiste. Partout ailleurs, la police UI neutre parle.

Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboard planning ») ; le renommage effectif dans l'app et la documentation est une tâche d'implémentation, pas un sujet de design.

## Colors

- **Encre `#1A1B1E`** — texte, icônes, boutons charbon globaux (« Inviter des membres », « + » nouveau board). Le charbon remplace le noir pur : plus doux sur blanc cassé.
- **Blanc surface `#FFFFFF` / page `#FBFAF8` / creux `#F4F3F0` (sunken)** — trois niveaux de blanc chaud qui hiérarchisent sans bordures : carte flottante > page > section creuse. Le « sunken » sert aussi au hover doux des lignes et à l'état actif des boutons-icônes.
- **Filet `#E5E4E0`** — la bordure par défaut ; tiède, presque invisible. Ne pas refroidir vers le gris bleuté (tromperait avec du Tailwind default).
- **Grille canvas `#EBEAE6`** — la grille du monde infini doit être perçue comme texture, jamais comme contenu : mêmes valeurs que les filets, densité fine (~28 px monde), suit zoom/pan. Grille de **fines lignes 1 px** (et non des points), comme le Miro actuel — elle donne la lecture « tableau blanc ».
- **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
- **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
- **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.

**Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.

## Typography

Une seule voix UI — `{typography.ui}` 14 px/1.45 (12 px en métadonnées) : menus, boutons, labels de colonnes, toasts. Le canvas rend le **contenu des éléments** dans la couleur et la taille choisies par l'auteur (palette d'encre), en police UI. Une variante « manuscrite » type post-it reste une candidate lointaine, hors du présent contrat.

Le serif du `{typography.greeting}` apparaît **uniquement** dans le titre d'accueil et l'écran vide « aucun board ». C'est la ponctuation, pas une voix — le serif ne descend jamais en dessous d'un usage-titre et ne quitte pas ces deux surfaces.

## Layout & Spacing

Échelle 4/8/12/16/24/32. Accueil et auth : contenu centré, `gutter-page` 40 px, sections empilées (salutation → recherche → carrousel templates → tableau des récents), largeur utile ~1200 px avec aération généreuse — l'accueil respire comme la home Miro, dense uniquement dans le tableau.

Board : composition **plein cadre** — `.canvas-container` occupe tout l'espace sous-jacent ; chaque élément de chrome est un overlay flottant ancré (top-left pilule titre, left-middle tool-rail, bottom-right zoom). Le panneau latéral de navigation remplace/chevauche le canvas quand il est ouvert (drawer 280 px : il chevauche le contenu, au lieu de réduire le canvas — comme Miro).

Breakpoints : la cible est **desktop/laptop** ; sous 1024 px la tool-rail devient icônes seules resserrée et le panneau latéral un drawer (détail comportemental → EXPERIENCE.md Responsive & Platform).

## Elevation & Depth

Une seule ombre de chrome : `0 2px 12px rgba(26,27,30,0.08)` sur toute pilule flottante — douce, diffuse, « posée sur le canvas ». Aucune élévation par dégradé ni bordure épaisse. Les cartes templates et lignes du tableau sont **aplaties** (bordure `{colors.line}` seule) : l'élévation est réservée à ce qui flotte au-dessus du travail — chrome, popovers, toasts.

## Shapes

Rayons en cascade : `sm` 4 (inputs), `md` 8 (boutons standards, vignettes), `lg` 12 (popovers, cartes), `xl` 16 (**pilules flottantes** — c'est le rayon signature du chrome Miro-like), `full` pour tout ce qui est bouton-icône rond ou pastille. Les pilules de chrome portent presque toujours le rayon `{rounded.xl}` : un coin à 8 px sur une barre flottante trahirait le prototype.

## Components

- **Pill floating (topbar board)** — ancre haut-gauche avec `{spacing.2} {spacing.3}`, contenu : ☰ ouverture du panneau latéral → logo Mira → pastille couleur du board + nom (édition inline au clic) → badge « Interne » (`{colors.badge-soft-bg}` sur `{typography.ui-sm}`) → ⋮ menu. Séparateurs verticaux `line` entre groupes, comme la capture de référence.
- **Tool-rail verticale** — carte blanche flottante ancrée à gauche (margin 12 px du bord), boutons-icônes `{components.icon-button-rail}` empilés, regroupements par filet : [sélection · modèles · texte · formes et lignes · cadre · image/autocollant · commentaire] puis segment séparé **undo/redo en bas**. Outil actif = fond `{colors.surface-sunken}`, jamais noir plein. Inventaire détaillé → EXPERIENCE.md Component Patterns ; exclusions IA/média/intégrations notées là aussi.
- **Contrôles de zoom (bottom-right)** — pilule flottante : ajuster-au-contenu, − , pourcentage cliquable (reset 100 % via chevron menu), + . Le pourcentage est un contrôle, pas une étiquette grise muette — c'est la correction n°1 de l'existant.
- **Barre d'actions contextuelle** — popover flottante ancrée **près de l'élément sélectionné** (au-dessus par défaut, repliée sous si near-edge) : palette `{components.swatch-palette}`, verrouiller 🔒→icône cadenas `lock-simple`, protéger → bouclier `lock-protected` avec nom du poseur, supprimer en `danger`. Fin de l'ancrage « collé au topbar » actuel.
- **Template-card** — vignette 16/9 `{components.template-card}`, aperçu miniature real-ish (miniaturisation du contenu réel ou illustration sobre aux couleurs du produit), label `{typography.ui-sm}` sous la carte ; première carte = « + Créer un tableau vierge », puis les templates internes dont **Grille hebdomadaire** (décision demandeur 2026-12-08 ; pré-assemblage en éléments simples, conforme au PRD — voir EXPERIENCE.md Information Architecture).
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas de colonne éditeur ni « En ligne » en v1 : le dashboard réel de Miro ne les affiche pas ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294)) et la donnée serveur n'existe pas ; bascule grille/liste à droite comme la home Miro.
- **Panneau latéral** — 280 px, fond `{colors.surface-page}`, logo + bouton « + » charbon rond en haut ; entrées Accueil / Mes tableaux / Rechercher avec icônes outline (minimalisme acté — Favoris/Parcourir/Espaces écartés) ; compte utilisateur ancré en bas → menu profil (Profil, Se déconnecter — sans IA ni Marketplace).
- **Toast** — pilule `lg` centrée bas-canvas, fond `{colors.ink}` texte blanc pour confirmations discrètes ; variante rouge `danger` réservée aux refus serveur (les messages INV-2 nommant le poseur passent par là).

## Do's and Don'ts

| À faire | À éviter |
|---|---|
| Faire flotter tout le chrome sur un canvas plein cadre (`xl`, ombre douce) | Bandeaux/topbars opaques pleine largeur ; chrome massif |
| Deux couleurs de marque (bleu action/sélection, jaune signature) + neutres chauds | Couleurs vives dans le chrome ; plus d'une CTA bleue par écran |
| Icônes fines monochromes en système cohérent | Emoji comme icônes ; glyphes Unicode bricolés |
| Réserver la couleur vive aux éléments du board (palette d'encre) | Colorer les textes/forms avec les couleurs de marque |
| Serif `{typography.greeting}` sur accueil + écran vide uniquement | Étendre le serif aux titres UI, menus ou boards |
| Barre d'actions ancrée près de l'élément sélectionné | Barre contextuelle ancrée à un bord quelconque déconnecté du sujet |
| Zoom = widget bottom-right avec −/%/+ cliquables | Zoom affiché en texte muet non contrôlable |
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |```

## FICHIER: app/web/src/views/CanvasBoard.tsx
```
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { NavDrawer } from '../components/NavDrawer';
import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
}

type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };

/** Palette texte/forme — Miro-like : encre + six couleurs. */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

type ShapeKind = NonNullable<BoardElement['payload']['shape']>;

/** Image posée sans dimensions connues : boîte par défaut. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid

/** Entrée d'un drag groupé : alias du type pur partagé avec la persistance testable (selection.ts). */
type DragEntry = CommitEntry;

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  entries: DragEntry[];
  /** Toast nommé des verrous laissés en place — différé au premier mouvement confirmé
   *  (revue ADV-1) : un clic sans déplacement ne doit produire aucun bruit. */
  lockNote: string | null;
  warned: boolean;
  /** Décalage monde courant — source fiable au relâcher, y compris après un
   *  pointercancel (F4 : pas de lecture dans la closure React). */
  lastDx: number;
  lastDy: number;
}

/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
 *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
interface MarqueeState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
  moved: boolean;
}

/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
const MARQUEE_THRESHOLD_PX = 4;

/** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
function fitTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = 'auto';
  node.style.height = `${node.scrollHeight}px`;
}

/**
 * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
 * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
 * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
 * une div absolue en coordonnées monde.
 */
export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  /** Pan actif (bouton central ou Espace maintenu) — logique PAN-1 préservée. */
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const groupDragRef = useRef<GroupDragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [dragging, setDragging] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
  }

  // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const boardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);

  function startTitleEdit() {
    if (!board) return;
    setBoardMenuOpen(false); // « Renommer » choisi dans le menu : il se referme avant l'édition.
    setTitleDraft(board.name);
    setTitleEditing(true);
  }

  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
  async function commitTitleEdit() {
    if (!board) return;
    const next = titleDraft.trim();
    if (!next) {
      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
      // (comme la création E01 — « Le nom du board est requis »).
      showToast('Le nom du board est requis.');
      return;
    }
    try {
      const renamed = await api.renameBoard(board.id, next);
      setBoard(renamed);
      setTitleEditing(false);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
    }
  }

  function closeBoardMenu(restoreFocus = false) {
    setBoardMenuOpen(false);
    if (restoreFocus) boardMenuTriggerRef.current?.focus();
  }

  /** Échap pendant l'édition ou le menu ⋮ : consommé ici AVANT la cascade canvas « clear-selection »
   *  (boardKeyAction traite Échap même inField — capture en amont du listener window, pattern NavDrawer S2).
   *  Annulation d'édition sans appel serveur ; menu fermé avec focus rendu au déclencheur (REQ-08). */
  function onChromeKeyDownCapture(event: React.KeyboardEvent) {
    if (event.key !== 'Escape' || (!titleEditing && !boardMenuOpen)) return;
    event.stopPropagation();
    if (titleEditing) setTitleEditing(false);
    if (boardMenuOpen) closeBoardMenu(true);
  }

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      const list = await api.listElements(boardId);
      setElements(list);
      // Réconciliation sélection ↔ ids réellement présents : un élément supprimé par un tiers ne
      // doit plus gonfler le compteur multi ni laisser la barre mono muette après resync (revue ADV-5/EDGE-3).
      const alive = new Set(list.map((element) => element.id));
      setSelectedIds((prev) => {
        let stale = false;
        for (const id of prev) if (!alive.has(id)) { stale = true; break; }
        return stale ? new Set(Array.from(prev).filter((id) => alive.has(id))) : prev;
      });
    } catch {
      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
    }
  }, [boardId]);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then(async (res) => {
        setBoard(res.board);
        try {
          setElements(await api.listElements(boardId));
        } catch {
          setLoadError('Éléments du board indisponibles.');
        }
      })
      .catch((err) => {
        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
        if (err instanceof ApiError && err.status === 404) {
          setMissing(true);
        } else {
          // Erreur non-404 (session expirée, réseau, serveur) : jamais de vue bloquée.
          setLoadError(err instanceof Error ? err.message : 'Erreur inattendue.');
        }
      });
  }, [boardId]);

  const applyViewport = useCallback(() => {
    const vp = vpRef.current;
    // Transformation GPU uniquement : pas de re-layout.
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
    }
    const container = containerRef.current;
    if (container) {
      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
    }
    setZoomPercent(Math.round(vp.scale * 100));
  }, []);

  /** Coordonnées monde du pointeur (relatif au conteneur). */
  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = containerRef.current!.getBoundingClientRect();
    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
  }

  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------

  async function placeTextAt(world: { x: number; y: number }) {
    try {
      const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
    }
  }

  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind) {
    try {
      // Taille par défaut laissée au serveur (source de vérité unique SHAPE_DEFAULTS) ;
      // le point cliqué devient le coin haut-gauche stocké.
      const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
    }
  }

  /** IMG-1 : clic sur un résultat → posage au centre du viewport (jitter anti-empilement). */
  async function placeImageHit(hit: ImageHit) {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
    let w: number | null = null;
    let h: number | null = null;
    if (hit.width && hit.height) {
      const factor = Math.min(1, IMAGE_MAX_SIDE / Math.max(hit.width, hit.height));
      w = Math.round(hit.width * factor);
      h = Math.round(hit.height * factor);
    } else {
      ({ w, h } = IMAGE_FALLBACK);
    }
    try {
      const res = await api.createElement(boardId, {
        type: 'image',
        x: center.x - (w ?? 0) / 2,
        y: center.y - (h ?? 0) / 2,
        w,
        h,
        payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
      });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
    }
  }

  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------

  function replaceElement(next: BoardElement) {
    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
  }

  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
    try {
      const res = await api.patchElement(id, patch);
      replaceElement(res.element);
      return true;
    } catch (err) {
      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
      showToast(err instanceof Error ? err.message : 'Modification refusée.');
      await refreshElements();
      return false;
    }
  }

  async function deleteAndRemove(id: string) {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
    }
  }

  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1). */
  async function commitText(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    if (!content.trim()) {
      await deleteAndRemove(id); // « saisie vide → rien de fantôme créé »
      return;
    }
    const el = elements.find((e) => e.id === id);
    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
    await patchAndReplace(id, { payload: { content } });
  }

  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !board) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      // deltaMode normalisé (pixels/lignes/pages selon le navigateur — revue F10).
      const pixels = wheelPixelDelta(event.deltaY, event.deltaMode, el.clientHeight || 800);
      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(pixels));
      applyViewport();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board, applyViewport]);

  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
  function elementWorldBox(el: BoardElement): Rect & { id: string } {
    let w = el.w;
    let h = el.h;
    if (w == null || h == null) {
      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
      w ??= node?.offsetWidth ?? 0;
      h ??= node?.offsetHeight ?? 0;
    }
    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
  }

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan réservé au bouton central et
   *  à Espace maintenu ; le drag gauche sur le fond trace désormais le marquee REQ-01. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;

    // Pan : bouton central de la souris ou Espace maintenu (moteur PAN-1 inchangé).
    if (event.button === 1 || (event.button === 0 && spacePan)) {
      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      return;
    }
    if (event.button !== 0) return;

    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return; // pas de marquee au clic de posage
    }

    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
    const world = pointerWorld(event);
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWX: world.x,
      startWY: world.y,
      moved: false,
    };
    setMarqueeRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyViewport();
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
    if (marquee.moved) {
      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
    }
  }

  /** Relâcher fond : pan terminé ; marquee capturé (REQ-02) ou clic simple = vidage. */
  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarqueeRect(null);

    if (!marquee.moved) {
      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
      return;
    }
    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
  }

  /** Geste fond interrompu (perte de focus, geste système, perte de capture pointeur — branché
   *  aussi sur lostpointercapture ; no-op après un relâcher normal) : rien n'est capturé ni pan négligé.
   *  Sans ce câblage un drag/marquee collait après une perte de capture sans pointercancel (menu
   *  contextuel…) — revue ADV-12/EDGE-8. */
  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
    if (marqueeRef.current?.pointerId === event.pointerId) {
      marqueeRef.current = null;
      setMarqueeRect(null);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool || spacePan) return; // Espace maintenu = pan, jamais un texte fantôme créé au double-clic (revue EDGE-6)
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (bouton central
    // ou Espace maintenu) — l'évènement doit remonter au conteneur sans être avalé
    // (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 1 || (event.button === 0 && spacePan)) return;
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé —
    // décision demandeur 2026-12-09 (Q3) : l'outil armé prime sur la bascule Maj+clic
    // (parité Miro « l'outil est consommé »), y compris avec Maj maintenue.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    // En cours de saisie : le caret doit vivre sans drag — et un Maj+clic dans la zone texte ne
    // doit pas retirer l'élément édité de la sélection (revue ADV-4/EDGE-2).
    if (editingId === el.id) return;

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
    // jamais un échec silencieux ; la sélection reste autorisée.
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour déplacer ou éditer.`,
      );
      return;
    }

    // Drag groupé : partition déverrouillés/verrous + toast nommé agrégé dans le pur planGroupDrag()
    // (décision demandeur 2026-12-08 ; testable hors DOM — revue VG-3). Positions de départ rondies
    // ici : « positions monde entières » tenue même après un posage à coordonnées flottantes
    // (REQ-04, revue ADV-7/EDGE-11).
    const plan = planGroupDrag(elements, new Set(idsToMove));
    if (plan.moving.length === 0) return;

    const world = pointerWorld(event);
    groupDragRef.current = { pointerId: event.pointerId, startWX: world.x, startWY: world.y, entries: plan.moving, lastDx: 0, lastDy: 0, lockNote: plan.lockNote, warned: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const dx = Math.round(world.x - drag.startWX);
    const dy = Math.round(world.y - drag.startWY);
    if (dx === drag.lastDx && dy === drag.lastDy) return; // delta arrondi inchangé : aucun re-render utile (revue ADV-12)
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    if (!drag.warned && drag.lockNote !== null && (dx !== 0 || dy !== 0)) {
      showToast(drag.lockNote); // premier mouvement confirmé : le toast nommé des verrous part ici
      drag.warned = true;
    }
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );
  }

  /** Remet les éléments donnés à leurs positions de départ (rollback local, jamais réseau-dépendant — F3).
   *  Reçoit également la queue d'entrées non persistées après un échec de commit (revue ADV-1). */
  function restoreElements(entries: ReadonlyArray<DragEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
      }),
    );
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
    // pas dans l'état React (F4).
    if (drag.lastDx === 0 && drag.lastDy === 0) {
      restoreElements(drag.entries);
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; politique
    // « premier refus → arrêt » testable hors DOM via le pur commitGroupDrag() (revue VG-2).
    // Persistance partielle assumée en cas d'échec intermédiaire — décision demandeur 2026-12-09 (Q1a) :
    // les éléments déjà patchés gardent leur nouvelle position, refreshElements() realigne l'affichage.
    const result = await commitGroupDrag(drag.entries, drag.lastDx, drag.lastDy, (id, position) => patchAndReplace(id, position));
    if (!result.ok) {
      // Repli ELN-1/F3 hors ligne : tout élément JAMAIS parvenu au serveur reprend visuellement sa
      // position de départ — refreshElements() ne peut pas realigner sans réseau ; sans ce repli local
      // l'écran afficherait des positions non persistées jusqu'au rechargement (revue ADV-1/EDGE-10/VG-5).
      restoreElements(drag.entries.slice(result.persisted));
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    restoreElements(drag.entries);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size });
      if (action === 'clear-selection') {
        // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
        // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
        if (groupDragRef.current) {
          restoreElements(groupDragRef.current.entries);
          groupDragRef.current = null;
          return;
        }
        if (marqueeRef.current) {
          marqueeRef.current = null;
          setMarqueeRect(null);
          return;
        }
        // 2) panneau image ou outil armé : Échap les referme SANS toucher à la sélection ;
        if (imagePanelOpen || pendingTool) {
          setImagePanelOpen(false);
          setPendingTool(null);
          return;
        }
        // 3) rien à annuler ni à fermer : la sélection se vide.
        setSelectedIds(new Set());
        return;
      }
      if (action === 'delete-selection') {
        // Never « pas de suppression groupée au clavier » (revue VG-1) : boardKeyAction ne renvoie
        // cette action que pour EXACTEMENT un élément — la garde vit dans le pur, plus inline ici.
        const [onlyId] = Array.from(selectedIds);
        void deleteAndRemove(onlyId);
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements)); // REQ-05 : tout, verrous compris (revue VG-4 — la pure reçoit les éléments)
      }
      // Pan Espace : jamais depuis un contrôle focusable — l'activation clavier native d'un bouton
      // (Tab → Espace) doit survivre (plancher accessibilité EXPERIENCE.md, revue ADV-6/EDGE-5) ;
      // ni avec Ctrl/Meta/Alt maintenus (raccourcis système type Ctrl+Space préservés).
      const onControl = Boolean(target?.closest('button, a[href], select, input, textarea, [contenteditable="true"], [role="button"]'));
      if (!onControl && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    const onBlurWindow = () => setSpacePan(false); // Alt+Tab / raccourci OS peuvent perdre le keyup Espace — l'arme de pan ne doit jamais rester collée (revue ADV-4/EDGE-1)
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
    };
  });

  // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------

  if (missing) {
    return (
      <div className="screen centered">
        <div className="card">
          <p>Board introuvable.</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="screen centered">
        <div className="card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="screen centered">
        <div className="card"><p>Chargement du board…</p></div>
      </div>
    );
  }

  // La barre d'actions E02 ne s'affiche que pour exactement un élément sélectionné.
  const selected = selectedIds.size === 1 ? (elements.find((el) => selectedIds.has(el.id)) ?? null) : null;
  // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
  const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);

  return (
    <div className="canvas-page">
      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
          S9) ; la toolbar E02 flotte à côté sans re-style ni changement de logique — S4 la remplacera. */}
      <header className="board-chrome" onKeyDownCapture={onChromeKeyDownCapture}>
        <div className="pill-floating board-pill">
          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
          <button
            type="button"
            data-board-pill
            aria-label="Ouvrir la navigation"
            aria-expanded={navDrawerOpen}
            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac.
            onClick={(e) => { e.currentTarget.focus(); setNavDrawerOpen(true); }}
          >
            ☰
          </button>

          {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
              Échap annule sans appel réseau. */}
          {titleEditing ? (
            <input
              className="board-title-input"
              data-board-pill
              value={titleDraft}
              autoFocus
              aria-label="Nom du board"
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void commitTitleEdit();
                }
              }}
            />
          ) : (
            <button type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
              {board.name}
            </button>
          )}

          {/* Badge décoratif non cliquable (DESIGN.md pill-floating) — statique en v1. */}
          <span className="board-badge">Interne</span>

          {/* Menu contexte tableau ⋮ (REQ-08) : Renommer actif ; Préférences/Historique grisées
              « bientôt » jusqu'au thème sombre (backlog) et à E04 — inertes. */}
          <button
            type="button"
            data-board-pill
            ref={boardMenuTriggerRef}
            aria-label="Options du tableau"
            aria-haspopup="true"
            aria-expanded={boardMenuOpen}
            onClick={(e) => { e.currentTarget.focus(); setBoardMenuOpen((open) => !open); }}
          >
            ⋮
          </button>

          {boardMenuOpen && (
            <>
              {/* Couche clic-hors transparent : tout clic en dehors referme le menu. */}
              <div className="board-menu-scrim" aria-hidden="true" onClick={() => closeBoardMenu()} />
              <div className="pill-floating board-menu" role="group" aria-label="Options du tableau">
                <button type="button" data-board-pill onClick={startTitleEdit}>Renommer</button>
                <button type="button" data-board-pill disabled title="Bientôt — thème clair/sombre">Préférences <span className="muted">bientôt</span></button>
                <button type="button" data-board-pill disabled title="Bientôt — undo/redo (E04)">Historique <span className="muted">bientôt</span></button>
              </div>
            </>
          )}
        </div>

        {/* Toolbar d'édition E02 */}
        <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">
          <button
            type="button"
            className={pendingTool?.kind === 'text' ? 'tool active' : 'tool'}
            onClick={() => setPendingTool(pendingTool?.kind === 'text' ? null : { kind: 'text' })}
            title="Poser un texte (puis cliquer sur le canvas)"
          >
            T Texte
          </button>
          {([['rectangle', '▭'], ['ellipse', '◯'], ['diamond', '◇']] as const).map(([shape, glyph]) => (
            <button
              key={shape}
              type="button"
              className={pendingTool?.kind === 'shape' && pendingTool.shape === shape ? 'tool active' : 'tool'}
              onClick={() =>
                setPendingTool(
                  pendingTool?.kind === 'shape' && pendingTool.shape === shape ? null : { kind: 'shape', shape },
                )
              }
              title={`Poser un ${shape === 'rectangle' ? 'rectangle' : shape === 'ellipse' ? 'cercle' : 'losange'}`}
            >
              {glyph}
            </button>
          ))}
          <button
            type="button"
            className={imagePanelOpen ? 'tool active' : 'tool'}
            onClick={() => setImagePanelOpen((open) => !open)}
            title="Rechercher une image (banque libre de droits)"
          >
            🖼 Image
          </button>
        </div>

        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
      </header>

      {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
      {selected && (
        <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
          {(selected.type === 'text' || selected.type === 'shape') && (
            <span className="swatches">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Couleur ${color}`}
                  className={selected.payload.color === color ? 'swatch active' : 'swatch'}
                  style={{ background: color }}
                  disabled={foreignProtected || selected.lockLevel !== 'none'}
                  onClick={() => void patchAndReplace(selected.id, { payload: { color } })}
                />
              ))}
            </span>
          )}

          {/* Verrous */}
          {selected.lockLevel === 'none' && (
            <>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'simple' })}>
                🔒 Verrouiller
              </button>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'protected' })}>
                🛡 Protéger
              </button>
            </>
          )}
          {selected.lockLevel === 'simple' && (
            <>
              <span className="muted">🔒 verrou posé par {selected.lockedBy ?? '—'}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Lever le verrou
              </button>
            </>
          )}
          {selected.lockLevel === 'protected' && !foreignProtected && (
            <>
              <span className="muted">🛡 protégé par {selected.lockedBy ?? pseudo}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Retirer la protection
              </button>
            </>
          )}
          {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement,
              pas d'échec muet ; les gestes de drag/double-clic déclenchent aussi le toast nommé. */}
          {selected.lockLevel === 'protected' && foreignProtected && (
            <span className="muted">🛡 verrou protégé par {selected.lockedBy ?? '—'} — modification refusée</span>
          )}

          <button type="button" className="danger" disabled={foreignProtected} onClick={() => void deleteAndRemove(selected.id)}>
            Supprimer
          </button>
        </div>
      )}

      {toast && (
        <div className="toast error" role="status">
          {toast}
        </div>
      )}

      <div className="canvas-area">
        {/* Retour utilisateur de l'état multi (revue ADV-2) : la barre d'actions reste mono-sélection,
            le compteur garantit que ≥ 2 éléments sélectionnés n'est jamais un état sans signal. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className={selectedIds.size >= 2 ? 'selection-count' : 'sr-only'} role="status" aria-live="polite">
          {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
        </div>
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
          onLostPointerCapture={onBackgroundCancel}
          onDoubleClick={onDoubleClickBackground}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                editing={el.id === editingId}
                onPointerDown={(event) => onElementPointerDown(event, el)}
                onPointerMove={onElementPointerMove}
                onPointerUp={onElementPointerUp}
                onPointerCancel={onElementPointerCancel}
                onLostPointerCapture={onElementPointerCancel}
                onStartEdit={() => {
                  // Saisie directe : double-clic sur un texte libre (LCK-1 bloque sinon — refus nommé).
                  if (el.lockLevel === 'none') setEditingId(el.id);
                  else {
                    const owner = el.lockedBy ?? '—';
                    showToast(
                      el.lockLevel === 'protected'
                        ? `Élément verrouillé (protégé) par ${owner}.`
                        : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
                    );
                  }
                }}
                commitText={(content) => void commitText(el.id, content)}
              />
            ))}
            {marqueeRect && (
              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
              <div
                className="marquee"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                  // Épaisseur d'écran ~constante malgré le scale du .world (revue ADV-10/ZOM-1 :
                  // 1px monde ≈ invisible à 25 %, gonflé à 4px à 400 %).
                  borderWidth: `${1.5 / vpRef.current.scale}px`,
                }}
              />
            )}
          </div>
        </div>

        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
        <NavDrawer
          open={navDrawerOpen}
          onClose={() => setNavDrawerOpen(false)}
          pseudo={pseudo}
          onLogout={onLogout}
        />

        {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
      </div>
    </div>
  );
}

/** Rendu d'un élément du board (texte enrichi, forme, image). */
function ElementView({
  el,
  selected,
  editing,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onStartEdit,
  commitText,
}: {
  el: BoardElement;
  selected: boolean;
  editing: boolean;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** Perte de capture pointeur sans pointercancel : même annulation propre (revue ADV-12/EDGE-8). */
  onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) => void;
  onStartEdit: () => void;
  commitText: (content: string) => void;
}) {
  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}`;

  if (el.type === 'text') {
    return (
      <div
        className={base}
        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {editing ? (
          <textarea
            className="text-input"
            defaultValue={String(el.payload.content ?? '')}
            autoFocus
            onBlur={(event) => commitText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
              event.stopPropagation();
            }}
            onInput={(event) => fitTextarea(event.currentTarget)} // F6c : le cadre grandit à chaque frappe
            ref={fitTextarea}
          />
        ) : (
          <span className="text-content">{String(el.payload.content ?? '')}</span>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? 'rectangle');
    // F7 : la coupe du losange vit sur un calque interne — le conteneur garde
    // contour de sélection et badge 🔒/🛡 visibles.
    const isDiamond = shape === 'diamond';
    return (
      <div
        className={`${base} element-${shape}`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => event.stopPropagation()} // F12a : jamais de texte fantôme derrière une forme
      >
        {isDiamond && <span className="diamond-fill" style={{ background: String(el.payload.color ?? '#1f2328') }} />}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  // image — payload.url est un chemin local servi par l'outil (stockage au posage, F9a)
  return (
    <div
      className={base}
      data-element-id={el.id}
      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
    </div>
  );
}```

## FICHIER: app/server/app.ts
```
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';
import { findByPseudo, openDb, type BoardRow } from './db';
import { registerElementRoutes } from './elements-routes';
import { createImageStore, createPixabayProvider, IMAGE_SEARCH_NOT_CONFIGURED, type ImageSearchProvider, type ImageStore } from './images';
import { LoginLockout } from './lockout';

/** node:sqlite renvoie des lignes faiblement typées ; centralisé ici. */
type Row<T> = Record<string, unknown> & T;

export interface CreateAppOptions {
  /** Chemin SQLite ; « :memory: » par défaut (tests). */
  dbPath?: string;
  /** Délai de base du verrou anti-force brute (ACC-3), en ms. */
  lockoutBaseMs?: number;
  /** Dossier servi en statique (SPA construite) s'il est fourni. */
  staticDir?: string;
  /** Fournisseur de recherche d'images (E02, décision OQ-1). Sans clé Pixabay,
   *  la route renvoie un message de configuration clair ; injectable en test. */
  imageSearch?: ImageSearchProvider | null;
  /** Répertoire des images posées servies en local (retravail F9a).
   *  Défaut : sous-jacent à DB_PATH, ou temporaire en mémoire pure (tests). */
  assetDir?: string;
  /** Store d'images injectable en test ; null = posage d'image désactivé proprement. */
  imageStore?: ImageStore | null;
}

export interface SessionUser {
  id: number;
  pseudo: string;
}

const COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const MIN_PASSWORD_LENGTH = 8; // ACC-1
const MAX_PSEUDO_LENGTH = 64;
const MAX_BOARD_NAME_LENGTH = 200;
const MAX_IMAGE_QUERY_LENGTH = 200;

/**
 * Hash factice comparé quand le pseudo est inconnu : parité de temps avec un
 * vrai utilisateur, pour qu'un canal temporel ne permette pas d'énumérer les
 * pseudos (ACC-3 « Pas de fuite d'information »).
 */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-timing-parity', 10);

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function publicUser(user: SessionUser) {
  return { pseudo: user.pseudo };
}

function boardDto(row: BoardRow) {
  return { id: row.id, name: row.name, createdAt: row.created_at.replace(' ', 'T') + 'Z' };
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const db: DatabaseSync = openDb(options.dbPath ?? ':memory:');
  const lockout = new LoginLockout({ baseMs: options.lockoutBaseMs });

  app.use(express.json());

  // ---------- Sessions (cookies httpOnly — pas de JWT en localStorage) ----------

  function createSessionCookie(res: Response, userId: number): void {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`,
    );
  }

  function getSessionUser(req: Request): SessionUser | null {
    const token = parseCookies(req)[COOKIE_NAME];
    if (!token) return null;
    const row = db
      .prepare(
        `SELECT u.id, u.pseudo FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > datetime('now')`,
      )
      .get(token) as SessionUser | undefined;
    return row ?? null;
  }

  function requireAuth(req: Request, res: Response): SessionUser | null {
    const user = getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Non authentifié.' });
      return null;
    }
    return user;
  }

  // ---------- Comptes (ACC-1 à ACC-4) ----------

  app.post('/api/register', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!pseudo) {
      res.status(400).json({ error: 'Le pseudo est requis.' });
      return;
    }
    if (pseudo.length > MAX_PSEUDO_LENGTH) {
      res.status(400).json({ error: `Le pseudo ne doit pas dépasser ${MAX_PSEUDO_LENGTH} caractères.` });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      // ACC-1 : refus explicite, aucun compte créé.
      res.status(400).json({ error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.` });
      return;
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    let userId: number;
    try {
      const result = db.prepare('INSERT INTO users (pseudo, password_hash) VALUES (?, ?)').run(pseudo, passwordHash);
      userId = Number(result.lastInsertRowid);
    } catch (err) {
      if (String(err).includes('UNIQUE')) {
        // ACC-1 : pseudo déjà pris → refus, aucun compte créé.
        res.status(409).json({ error: 'Ce pseudo est déjà pris.' });
        return;
      }
      throw err;
    }

    createSessionCookie(res, userId);
    res.status(201).json({ user: { pseudo } });
  });

  app.post('/api/login', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!pseudo || !password) {
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    // Clé pseudo+IP pour le délai anti-force brute croissant (ACC-3).
    const key = `${pseudo.toLowerCase()}|${req.ip ?? 'unknown'}`;
    if (lockout.isLocked(key)) {
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds(key)));
      res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
      return;
    }

    const user = findByPseudo(db, pseudo);
    // Comparaison toujours exécutée (hash factice si pseudo inconnu) — pas de court-circuit temporel.
    const valid = bcrypt.compareSync(password, user?.password_hash ?? DUMMY_PASSWORD_HASH) && user !== undefined;
    if (!valid) {
      // ACC-3 : message générique — n'indique pas lequel des deux identifiants est faux.
      lockout.recordFailure(key);
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    lockout.reset(key);
    createSessionCookie(res, user.id);
    res.json({ user: { pseudo: user.pseudo } });
  });

  app.post('/api/logout', (req, res) => {
    const token = parseCookies(req)[COOKIE_NAME];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.status(204).end();
  });

  app.get('/api/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json({ user: publicUser(user) });
  });

  // ---------- Boards (BRD-1, BRD-2) ----------

  app.get('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const rows = db
      .prepare(
        'SELECT * FROM boards WHERE user_id = ? ORDER BY datetime(created_at) DESC, id ASC',
      )
      .all(user.id) as unknown as Row<BoardRow>[];
    res.json({ boards: rows.map(boardDto) });
  });

  app.post('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    // BRD-1 : nom vide refusé ; noms non uniques autorisés (id interne distinct).
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO boards (id, user_id, name) VALUES (?, ?, ?)').run(id, user.id, name);
    const row = db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as unknown as Row<BoardRow>;
    res.status(201).json({ board: boardDto(row) });
  });

  // S3 — premier endpoint de mutation d'un board : renommage inline depuis la pilule titre.
  // Validations identiques au POST de création (BRD-1) ; pas de vérification de propriété
  // (PRD : « pas de restriction d'accès par board », comme GET /api/boards/:id).
  app.patch('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    db.prepare('UPDATE boards SET name = ? WHERE id = ?').run(name, req.params.id);
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow>;
    res.json({ board: boardDto(row) });
  });

  app.get('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    // PRD : « pas de restriction d'accès par board » — tout membre authentifié ouvre
    // n'importe quel board ; seul un board inexistant/supprimé donne « introuvable » (BRD-2).
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    res.json({ board: boardDto(row) });
  });

  // ---------- Éléments et verrous (E02 : matrice TXT/SHP/IMG/LCK/INV-2/ELN/BRD-3) ----------

  // Stockage local des images posées (F9a / décision Q2-A) : téléchargement au posage,
  // service en même origin sous /assets — le board survit aux URLs éphémères du fournisseur.
  const assetDir: string =
    options.assetDir ??
    (options.dbPath && options.dbPath !== ':memory:'
      ? path.join(path.dirname(options.dbPath), 'images')
      : fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-assets-')));
  const imageStore: ImageStore | null =
    options.imageStore !== undefined
      ? options.imageStore
      : createImageStore(assetDir);
  app.use('/assets', express.static(assetDir));

  registerElementRoutes(app, { db, requireAuth, imageStore });

  // ---------- Recherche d'images (E02 — couture isolée, décision OQ-1 : banques libres de droits) ----------

  const imageSearch: ImageSearchProvider | null =
    options.imageSearch !== undefined
      ? options.imageSearch
      : (() => {
          try {
            return createPixabayProvider(process.env.PIXABAY_API_KEY);
          } catch {
            // Pas de clé configurée → désactivation propre (message clair côté panneau).
            return null;
          }
        })();

  app.get('/api/images/search', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'La requête de recherche est vide.' });
      return;
    }
    if (query.length > MAX_IMAGE_QUERY_LENGTH) {
      res.status(400).json({ error: `La requête ne doit pas dépasser ${MAX_IMAGE_QUERY_LENGTH} caractères.` });
      return;
    }
    if (!imageSearch) {
      // IMG-1 : désactivation propre — board inchangé, message clair dans le panneau.
      res.status(503).json({ error: IMAGE_SEARCH_NOT_CONFIGURED });
      return;
    }
    imageSearch
      .search(query)
      .then((results) => res.json({ results }))
      .catch(() => {
        // Fournisseur en échec (réseau, quota, panne) : message clair, rien côté board.
        res.status(502).json({ error: "Recherche d'images indisponible pour le moment. Réessayez plus tard." });
      });
  });

  // ---------- SPA construite (servie par le même processus) ----------

  if (options.staticDir) {
    app.use(express.static(options.staticDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && req.path !== '/api') {
        const indexPath = `${options.staticDir}/index.html`;
        // Fallback de routage côté client ; renvoie 404 JSON si la SPA n'est pas construite.
        return res.sendFile(indexPath, (err) => {
          if (err) next();
        });
      }
      next();
    });
  }

  app.use((req, res) => {
    if (req.path.startsWith('/api')) {
      res.status(404).json({ error: 'Route API inconnue.' });
      return;
    }
    res.status(404).send('Introuvable.');
  });

  // Erreurs (parsing JSON, etc.) → réponse JSON propre.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const isParseError = Boolean(
      err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed',
    );
    // Corps JSON invalide = erreur du client → 400 ; le reste est une erreur serveur.
    res.status(isParseError ? 400 : 500).json({ error: isParseError ? 'Corps JSON invalide.' : 'Erreur serveur.' });
  });

  return app;
}```
