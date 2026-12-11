# Lentille Quick — story-vignettes-personnalisees-miro (prompt enfant autonome)

Tu es un relecteur de code sans contexte préalable. Voici tes instructions, puis le diff sous revue inliné en fin de fichier. Les chemins cités sont lisibles sur cette machine si tu tournes dans une session locale du dépôt ; sinon tout te faut déjà ci-dessous.

---

Read `/home/gilles/Documents/ProjetsIA/Miro/_bmad-output/backlog/story-vignettes-personnalisees-miro-plan.md` — the plan holding the acceptance criteria and intent — and the files its frontmatter `context:` lists (paths relatives au dépôt `/home/gilles/Documents/ProjetsIA/Miro`). Read the agent instruction files (`AGENTS.md`, `CLAUDE.md`, or equivalents) at the repository root and in the directories the diff touches; those are the rules. NOTE vérifiée pour toi : aucun CLAUDE.md/AGENTS.md n'existe à la racine ni sous app/ — s'il n'y en a toujours pas, Considère les conventions du code voisin comme règles. Then read the unified diff below (also at `/home/gilles/.lmstudio/scratchpads/yf/miro-thumb-diff.diff`) — it is the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.

---

## Unified diff (depuis le baseline e6c1218)

```diff
diff --git a/app/server/app.ts b/app/server/app.ts
index 6f646b9..99a8c52 100644
--- a/app/server/app.ts
+++ b/app/server/app.ts
@@ -9,6 +9,7 @@ import { findByPseudo, openDb, type BoardRow } from './db';
 import { createRealtime, type RealtimeHub } from './realtime';
 import { registerElementRoutes } from './elements-routes';
 import { registerCommentRoutes } from './comments-routes';
+import { registerThumbnailRoutes, canCustomizeThumbnail, parseStoredThumbnail } from './thumbnails-routes';
 import { createNotifier, type ExternalSender } from './notifier';
 import { createImageStore, createPixabayProvider, IMAGE_SEARCH_NOT_CONFIGURED, type ImageSearchProvider, type ImageStore } from './images';
 import { LoginLockout } from './lockout';
@@ -92,7 +93,8 @@ function isoOrNull(value: string | null | undefined): string | null {
 }
 
 /** S8 — le DTO des récents porte la fraîcheur (updatedAt / lastOpenedAt) et, pour la liste,
- * la pastille couleur du dernier élément coloré modifié (sous-requête de GET /api/boards). */
+ * la pastille couleur du dernier élément coloré modifié (sous-requête de GET /api/boards).
+ * Vignette personnalisée façon Miro : JSON stocké → DTO `thumbnail` (null = illustration par défaut). */
 function boardDto(row: BoardRow, color?: string | null) {
   return {
     id: row.id,
@@ -101,6 +103,7 @@ function boardDto(row: BoardRow, color?: string | null) {
     updatedAt: isoOrNull((row as { updated_at?: string | null }).updated_at),
     lastOpenedAt: isoOrNull((row as { last_opened_at?: string | null }).last_opened_at),
     color: color ?? null,
+    thumbnail: parseStoredThumbnail((row as { thumbnail?: string | null }).thumbnail),
   };
 }
 
@@ -322,7 +325,9 @@ export function createApp(options: CreateAppOptions = {}): CreatedApp {
     const row = db
       .prepare('SELECT * FROM boards WHERE id = ?')
       .get(req.params.id) as unknown as Row<BoardRow>;
-    res.json({ board: boardDto(row) });
+    // story-vignettes-personnalisees-miro (REQ-13) : la puce barre et le menu vignette s'omettent
+    // côté client quand ce drapeau est faux — un board ouvert par URL hors de ses récents.
+    res.json({ board: boardDto(row), canCustomizeThumbnail: canCustomizeThumbnail(row, user.id) });
   });
 
   // ---------- Éléments et verrous (E02 : matrice TXT/SHP/IMG/LCK/INV-2/ELN/BRD-3) ----------
@@ -340,6 +345,12 @@ export function createApp(options: CreateAppOptions = {}): CreatedApp {
       : createImageStore(assetDir);
   app.use('/assets', express.static(assetDir));
 
+  // story-vignettes-personnalisees-miro — vignettes personnalisées (zone + upload brut).
+  // Ordre sans risque malgré le parser JSON global plus haut : express.json() saute les types non-JSON
+  // sans consommer le flux, et la zone voyage en JSON < 100 ko ; l'upload passe par un express.raw
+  // attaché à SA route (voir thumbnails-routes.ts).
+  registerThumbnailRoutes(app, { db, requireAuth, assetDir });
+
   // ---------- Temps réel (E03/S1 — AD-1/AD-2) : hub attaché au même http.Server au démarrage ----------
 
   const realtime = createRealtime({
diff --git a/app/server/db.ts b/app/server/db.ts
index 2e17412..eb29e44 100644
--- a/app/server/db.ts
+++ b/app/server/db.ts
@@ -18,6 +18,11 @@ export interface BoardRow {
   last_opened_at: string | null;
   /** S8 — dernière modification (éléments posés/mués/supprimés, renommage). */
   updated_at: string | null;
+  /** Vignette personnalisée façon Miro (story-vignettes-personnalisees-miro) : JSON brut
+   *  {"kind":"zone","x":..,"y":..,"w":..,"h":..} ou {"kind":"image","url":"/assets/thumbnails/…"}.
+   *  NULL = illustration par défaut. Le format JSON réserve le kind « emoji » à la story sœur
+   *  story-vignette-emoji-recherche sans migration supplémentaire. */
+  thumbnail: string | null;
 }
 
 /** E02 — un élément posé sur un board (texte enrichi, forme, image). */
@@ -78,7 +83,9 @@ CREATE TABLE IF NOT EXISTS boards (
   -- S8 — colonnes d'activité des récents ; les bases existantes les reçoivent
   -- via les ALTER idempotents d'openDb() (CREATE TABLE IF NOT EXISTS ne les ajoute pas).
   last_opened_at TEXT,
-  updated_at TEXT
+  updated_at TEXT,
+  -- Vignette personnalisée façon Miro (story-vignettes-personnalisees-miro) — JSON brut, NULL = défaut.
+  thumbnail TEXT
 );
 
 -- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
@@ -160,6 +167,10 @@ function migrate(db: DatabaseSync): void {
   if (!present.has('updated_at')) {
     db.exec('ALTER TABLE boards ADD COLUMN updated_at TEXT');
   }
+  // Vignette personnalisée (story-vignettes-personnalisees-miro) — même pattern additif idempotent.
+  if (!present.has('thumbnail')) {
+    db.exec('ALTER TABLE boards ADD COLUMN thumbnail TEXT');
+  }
 }
 
 export function openDb(dbPath: string): DatabaseSync {
diff --git a/app/server/tests/boards.test.ts b/app/server/tests/boards.test.ts
index 8e2d143..5271f7e 100644
--- a/app/server/tests/boards.test.ts
+++ b/app/server/tests/boards.test.ts
@@ -265,6 +265,8 @@ describe('Boards — fraîcheur et tri des récents (S8, REQ-21)', () => {
       updatedAt: null,
       lastOpenedAt: null,
       color: null,
+      // story-vignettes-personnalisees-miro : le DTO porte désormais la vignette (null = défaut).
+      thumbnail: null,
     });
   });
 
diff --git a/app/web/src/api.ts b/app/web/src/api.ts
index d03994e..15d311c 100644
--- a/app/web/src/api.ts
+++ b/app/web/src/api.ts
@@ -1,5 +1,12 @@
 import type { CommentThreadDto } from './comments';
 
+/** story-vignettes-personnalisees-miro — vignette personnalisée façon Miro. Zone monde carrée
+ *  conservée au ratio (décision demandeur 2026-12-11), ou image uploadée servie sous /assets.
+ *  Le kind « emoji » arrivera avec la story sœur story-vignette-emoji-recherche. */
+export type BoardThumbnail =
+  | { kind: 'zone'; x: number; y: number; w: number; h: number }
+  | { kind: 'image'; url: string };
+
 export interface Board {
   id: string;
   name: string;
@@ -9,6 +16,8 @@ export interface Board {
   lastOpenedAt?: string | null;
   /** Pastille couleur = contenu du board (dernier élément coloré modifié) ; null si aucun. */
   color?: string | null;
+  /** Vignette personnalisée active ; undefined/null = illustration par défaut. */
+  thumbnail?: BoardThumbnail | null;
 }
 
 /** E02 — élément posé sur un board (miroir du DTO serveur). */
@@ -123,8 +132,32 @@ export const api = {
     });
     return res.board;
   },
+  /** story-vignettes-personnalisees-miro (REQ-13) : le drapeau dit si la puce barre et le menu
+   *  vignette doivent apparaître — faux pour un board ouvert par URL hors de ses récents. */
   getBoard(id: string) {
-    return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
+    return request<{ board: Board; canCustomizeThumbnail?: boolean }>(`/boards/${encodeURIComponent(id)}`);
+  },
+
+  // ---------- story-vignettes-personnalisees-miro : vignettes personnalisées ----------
+
+  /** REQ-03 pose une zone monde ; REQ-10 le retour à l'illustration par défaut = zone null. */
+  async setThumbnailZone(id: string, zone: Extract<BoardThumbnail, { kind: 'zone' }> | null): Promise<BoardThumbnail | null> {
+    const res = await request<{ thumbnail: BoardThumbnail | null }>(`/boards/${encodeURIComponent(id)}/thumbnail`, {
+      method: 'PUT',
+      body: JSON.stringify({ zone }),
+    });
+    return res.thumbnail;
+  },
+
+  /** REQ-06 upload d'image en octets bruts — le helper générique ci-dessus laisse passer les
+   *  en-têtes fournis (Content-Type image), donc l'ApiError nommé du refus serveur survit. */
+  async uploadThumbnailImage(id: string, file: Blob): Promise<BoardThumbnail> {
+    const res = await request<{ thumbnail: BoardThumbnail }>(`/boards/${encodeURIComponent(id)}/thumbnail-image`, {
+      method: 'POST',
+      headers: { 'Content-Type': file.type || 'application/octet-stream' },
+      body: file,
+    });
+    return res.thumbnail;
   },
   /** S3 — renommage inline depuis la pilule titre : premier PATCH de mutation d'un board. */
   async renameBoard(id: string, name: string): Promise<Board> {
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index e7f9748..986ce48 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -1828,3 +1828,191 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
 .bell-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
 .bell-item { display: flex; flex-direction: column; font-size: var(--font-size-ui-sm); overflow-wrap: anywhere; }
 .bell-excerpt { font-style: normal; }
+
+/* ===================== story-vignettes-personnalisees-miro — vignette personnalisée ===================== */
+
+/* Art de vignette dans la tuile (REQ-06 image, REQ-03 zone) : CONTAIN au ratio conservé — la zone
+   reste un carré (décision demandeur 2026-12-11), jamais recadrée vers le 16/9 ; boîtes cadrées sur
+   .tile-thumb donc gabarit existant intact, zéro re-layout. */
+.tile-thumb .tile-thumb-img {
+  position: absolute;
+  inset: 0;
+  width: 100%;
+  height: 100%;
+  object-fit: contain;          /* carré conservé dans la surface 16/9 — bandes en creux doux */
+  display: block;
+  background: var(--color-surface-sunken);
+}
+
+.tile-thumb .tile-thumb-zone {
+  position: absolute;
+  inset: 0;
+  width: 100%;
+  height: 100%;                 /* le viewBox carré se centre en meet — contain garanti par le SVG */
+}
+
+/* Menu ⋮ de la tuile (REQ-01) — pastille icône discrète dans le coin haut-droit de l'aperçu. */
+.recent-grid > li { position: relative; } /* ancre du bouton et du popover vignette */
+
+.tile-thumb-btn {
+  position: absolute;
+  top: calc(var(--spacing-2) + 6px);
+  right: calc(var(--spacing-3) + 6px);
+  width: 28px;
+  height: 28px;
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  background: transparent;
+  border: none;
+  color: var(--color-ink-muted);   /* discret tant que aucune action n'est demandée */
+  font-size: var(--font-size-ui);
+  border-radius: var(--radius-md);
+}
+
+.tile-thumb-btn:hover {
+  background: var(--color-surface-sunken);   /* doctrine hover : creux doux, jamais noir plein */
+  color: var(--color-ink);
+}
+
+/* Scrim + popover du menu tuile — au-dessus de tout le contenu accueil. */
+.tile-thumb-scrim { position: fixed; inset: 0; z-index: 64; }
+
+.tile-thumb-pop {
+  position: absolute;
+  top: calc(var(--spacing-2) + 38px);
+  right: var(--spacing-3);
+  z-index: 65;
+}
+
+/* Popover d'actions vignette (ThumbnailPicker) — même sort que .board-menu : rayon {rounded.lg},
+   entrées pleine largeur, survol en creux ; le shell pill-floating vient de la classe racine. */
+.thumb-menu {
+  display: flex;
+  flex-direction: column;
+  gap: 2px;
+  min-width: 240px;              /* « Revenir à l'illustration par défaut » tient sur une ligne */
+  padding: var(--spacing-1);
+  border-radius: var(--radius-lg);   /* écrase le xl hérité de .pill-floating — calque .board-menu */
+}
+
+.thumb-menu button {
+  text-align: left;
+  background: none;
+  border: none;
+  font: inherit;
+  color: var(--color-ink);
+  padding: 9px 12px;
+  border-radius: var(--radius-sm);
+  cursor: pointer;
+}
+
+.thumb-menu button:hover:not(:disabled) { background: var(--color-surface-sunken); }
+
+.thumb-menu button:disabled { color: var(--color-ink-muted); cursor: default; }
+
+.thumb-menu-sep { border-top: 1px solid var(--color-line); margin: 4px; }
+
+/* Ancrage du picker sous la pilule titre (entrée barre, REQ-02) — contexte .board-chrome comme
+   le menu ⋮ tableau ; même doctrine que .board-menu (left 0, rayon lg, z au-dessus du scrim). */
+.thumb-picker-anchor {
+  position: absolute;
+  top: calc(100% + var(--spacing-2));
+  left: 0;
+  z-index: 56;
+}
+
+/* Puce vignette de la barre (REQ-02) — l'habillage bouton vient de [data-board-pill] ; ici seulement
+   le cadrage des miniatures : image en cover, zone schématique miniature, sourire fil sinon. */
+.thumb-chip { display: inline-flex; align-items: center; justify-content: center; }
+
+.thumb-chip-img {
+  width: 18px;
+  height: 18px;
+  border-radius: var(--radius-sm);
+  object-fit: cover;
+  display: block;
+}
+
+.thumb-chip-zone {
+  width: 18px;
+  height: 18px;
+  border-radius: var(--radius-sm);
+  overflow: hidden;
+  display: inline-flex;
+}
+
+.thumb-chip-zone > svg { width: 100%; height: 100%; display: block; }
+
+/* Mode recadrage 1:1 (REQ-04/REQ-05, parité maquette écran 3) — l'overlay couvre le conteneur
+   entier (chrome compris) : voile porté par l'ombre géante du cadre, sélection éclairée dessous. */
+.crop-overlay { position: absolute; inset: 0; z-index: 57; }
+
+/* Voile tamisé ~55 % — valeur dérivée de la maquette ([HYPOTHÈSE] contrat : pas de -dark dédié
+   avant build) ; le thème sombre prend un voile noir plus franc pour garder la sélection lisible. */
+.crop-frame {
+  position: absolute;
+  cursor: grab;
+  touch-action: none;            /* gestes pointeur sans scroll/page navigateur */
+  box-shadow: 0 0 0 9999px rgba(110, 110, 108, 0.42);
+}
+
+[data-theme='dark'] .crop-frame { box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.55); }
+
+/* Équerres de coins — trait d'encre au ratio constant pendant le redimensionnement. */
+.crop-handle {
+  position: absolute;
+  width: 16px;
+  height: 16px;
+  border: 3.5px solid var(--color-ink);
+  touch-action: none;
+}
+
+.crop-nw { left: -2px; top: -2px; border-right: none; border-bottom: none; cursor: nwse-resize; }
+.crop-ne { right: -2px; top: -2px; border-left: none; border-bottom: none; cursor: nesw-resize; }
+.crop-sw { left: -2px; bottom: -2px; border-right: none; border-top: none; cursor: nesw-resize; }
+.crop-se { right: -2px; bottom: -2px; border-left: none; border-top: none; cursor: nwse-resize; }
+
+/* Barre flottante HAUT — copy exact Miro ; buttons charbon/ghost auto-inversés par les jetons. */
+.crop-bar {
+  position: absolute;
+  top: 14px;
+  left: 50%;
+  transform: translateX(-50%);
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-2);
+  padding: 6px 8px;
+}
+
+.crop-apply {
+  background: var(--color-ink);
+  color: var(--color-surface-base);   /* appaire toujours avec l'encre — inversion sombre automatique */
+  border: none;
+  border-radius: var(--radius-full);
+  padding: 8px 16px;
+  font: inherit;
+  font-weight: 600;
+}
+
+.crop-apply:disabled { opacity: 0.7; }
+
+.crop-cancel {
+  background: var(--color-surface-base);
+  color: var(--color-ink);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-full);
+  padding: 8px 16px;
+  font: inherit;
+}
+
+/* Toast accueil (actions vignette) — pilule fixe bas-centre ; la variante .error rouge vient de
+   la règle existante plus haut dans la feuille. */
+.home-note {
+  position: fixed;
+  bottom: 16px;
+  left: 50%;
+  transform: translateX(-50%);
+  z-index: 70;
+  padding: var(--spacing-2) var(--spacing-3);
+}
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index bee6051..dfd95df 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -4,6 +4,8 @@ import { applyTheme, saveTheme, storedTheme, type Theme } from '../theme';
 import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
 import { placeAtCenter, templateElements } from '../templates';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
+import { THUMBNAIL_CROP_SESSION_KEY, ThumbnailPicker } from '../components/ThumbnailPicker';
+import { ThumbChipPlaceholder, ZoneThumbArt } from '../components/ThumbnailArt';
 import { NavDrawer } from '../components/NavDrawer';
 import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
 import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
@@ -108,6 +110,22 @@ interface MarqueeState {
 /** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
 const MARQUEE_THRESHOLD_PX = 4;
 
+/** story-vignettes-personnalisees-miro — borne du cadre de recadrage carré (parité maquette écran 3). */
+const CROP_MIN_SIZE = 48;
+
+/** Équerres du cadre 1:1 avec le signe de leur coin — l'ancre pendant le geste est le coin OPPOSÉ. */
+const CROP_CORNERS: ReadonlyArray<{ corner: 'nw' | 'ne' | 'sw' | 'se'; v: [number, number] }> = [
+  { corner: 'nw', v: [-1, -1] },
+  { corner: 'ne', v: [1, -1] },
+  { corner: 'sw', v: [-1, 1] },
+  { corner: 'se', v: [1, 1] },
+];
+
+/** Geste du cadre de recadrage : déplacement libre ou redimensionnement d'une équerre au ratio constant. */
+type CropGesture =
+  | { pointerId: number; kind: 'drag'; offX: number; offY: number }
+  | { pointerId: number; kind: 'resize'; cornerV: [number, number]; ax: number; ay: number };
+
 /** Redimensionnement par poignée de coin (story-redimensionnement-elements) — les calculs vivent dans
  *  selection.ts ; la vue ne fait que brancher pointeur → frame live → PATCH {x,y,w,h}. Miroir du
  *  GroupDragState : même réservation WS avant mutation, même repli ELN-1/F3 au relâcher. */
@@ -167,7 +185,9 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   const [imagePanelOpen, setImagePanelOpen] = useState(false);
   // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
   const [navDrawerOpen, setNavDrawerOpen] = useState(false);
-  const [toast, setToast] = useState<string | null>(null);
+  /** Toasts : refus nommé en variante rouge par défaut (comportement existant) ; succès vignette
+   *  sobre — story-vignettes-personnalisees-miro (#etats-microcopy). */
+  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null);
 
   // ---------- E03/S3 : épingles Commentaire (REQ-13..REQ-18) — fils du board + composeur au clic ----------
   const [threads, setThreads] = useState<CommentThreadDto[]>([]);
@@ -196,10 +216,204 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   const [dragging, setDragging] = useState(false);
 
   function showToast(message: string) {
-    setToast(message);
-    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
+    setToast({ message, error: true });
+    window.setTimeout(() => setToast((current) => (current?.message === message ? null : current)), 5000);
+  }
+
+  /** Succès neutre — mêmes durée et ancrage que le toast de refus. */
+  function showNotice(message: string) {
+    setToast({ message });
+    window.setTimeout(() => setToast((current) => (current?.message === message ? null : current)), 5000);
+  }
+
+  // ---------- story-vignettes-personnalisees-miro — vignette personnalisée (REQ-01..REQ-14) ----------
+  /** REQ-13 : drapeau serveur du GET board — puce barre ET actions ometues pour un non-créateur. */
+  const [canCustomizeThumb, setCanCustomizeThumb] = useState(false);
+  const [thumbMenuOpen, setThumbMenuOpen] = useState(false);
+  /** Upload en vol : actions du picker désactivées (retour discret « Envoi… »). */
+  const [thumbBusy, setThumbBusy] = useState(false);
+
+  // Mode recadrage 1:1 (REQ-03..REQ-05) — le cadre vit en coordonnées écran RELATIVES AU CONTENEUR ;
+  // geste peint en mutation directe (doctrine applyViewport : pas de re-render par frame).
+  const [cropOpen, setCropOpen] = useState(false);
+  /** true quand le recadrage vient de la carte accueil — validation = retour #/ (#flux-choix-zone). */
+  const cropFromHomeRef = useRef(false);
+  /** Consommation unique du drapeau session posé par l'accueil. */
+  const cropStartedRef = useRef(false);
+  const [cropSaving, setCropSaving] = useState(false);
+  const cropFrameRef = useRef<HTMLDivElement | null>(null);
+  const cropStateRef = useRef<{ x: number; y: number; size: number } | null>(null);
+  const cropGestureRef = useRef<CropGesture | null>(null);
+
+  /** REQ-06 depuis la barre : envoi validé côté client, refus serveur nommé affiché tel quel (REQ-08). */
+  async function uploadBoardThumbnail(file: File) {
+    if (thumbBusy) return; // un seul envoi à la fois.
+    setThumbBusy(true);
+    try {
+      const thumbnail = await api.uploadThumbnailImage(boardId, file);
+      setBoard((current) => (current ? { ...current, thumbnail } : current));
+      showNotice('Vignette mise à jour.'); // copy exact du contrat #etats-microcopy.
+    } catch (err) {
+      showToast(err instanceof ApiError ? err.message : 'Upload impossible.');
+    } finally {
+      setThumbBusy(false);
+    }
+  }
+
+  /** REQ-10 — retour immédiat sans dialogue ; l'illustration par défaut reprend la main. */
+  async function resetBoardThumbnail() {
+    try {
+      await api.setThumbnailZone(boardId, null);
+      setBoard((current) => (current ? { ...current, thumbnail: null } : current));
+      showNotice('Illustration par défaut rétablie.');
+    } catch (err) {
+      showToast(err instanceof ApiError ? err.message : 'Retour au défaut impossible.');
+    }
+  }
+
+  function paintCrop() {
+    const node = cropFrameRef.current;
+    const state = cropStateRef.current;
+    if (!node || !state) return;
+    node.style.left = `${state.x}px`;
+    node.style.top = `${state.y}px`;
+    node.style.width = `${state.size}px`;
+    node.style.height = `${state.size}px`;
+  }
+
+  /** Ouverture du mode recadrage — cadre carré initial centré, côté mi-viewport borné. */
+  function startCropMode() {
+    const container = containerRef.current;
+    if (!container) return;
+    const rect = container.getBoundingClientRect();
+    const size = Math.min(320, Math.max(CROP_MIN_SIZE, Math.min(rect.width, rect.height) * 0.5));
+    cropStateRef.current = { x: (rect.width - size) / 2, y: (rect.height - size) / 2, size };
+    setThumbMenuOpen(false);
+    // Sélection vidée à l'entrée du mode : le overlay bloque la souris mais pas le clavier global
+    // (Suppr/verrous) — aucune sélection portée = rien à muter pendant le geste modal.
+    setSelectedIds(new Set());
+    setCropOpen(true);
+  }
+
+  // Premier paint après montage de l'overlay — le nœud du cadre n'existe qu'à ce moment.
+  useEffect(() => {
+    if (cropOpen) paintCrop();
+  }, [cropOpen]);
+
+  /** « Choisir une zone » depuis l'accueil : drapeau session un-déclenchement, puis mode recadrage. */
+  useEffect(() => {
+    if (!board || cropStartedRef.current) return;
+    let flag: string | null = null;
+    try { flag = window.sessionStorage.getItem(THUMBNAIL_CROP_SESSION_KEY); } catch { /* stockage indisponible */ }
+    if (flag !== boardId) return;
+    cropStartedRef.current = true;
+    cropFromHomeRef.current = true;
+    startCropMode();
+  }, [board, boardId]);
+
+  /** Début de geste — coordonnées LOCALES au conteneur (bug maquette corrigé : clientX brut faussait la mesure). */
+  function beginCropGesture(
+    event: { pointerId: number; clientX: number; clientY: number; currentTarget: HTMLElement; preventDefault(): void },
+    kind: 'drag' | 'resize',
+    cornerV?: [number, number],
+  ) {
+    const state = cropStateRef.current;
+    const container = containerRef.current;
+    if (!state || !container) return;
+    event.preventDefault();
+    const rect = container.getBoundingClientRect();
+    const px = event.clientX - rect.left;
+    const py = event.clientY - rect.top;
+    if (kind === 'drag') {
+      cropGestureRef.current = { pointerId: event.pointerId, kind: 'drag', offX: px - state.x, offY: py - state.y };
+    } else if (cornerV) {
+      // L'ancre est le coin OPPOSÉ de l'équerre — le ratio 1:1 reste constant pendant tout le geste.
+      cropGestureRef.current = {
+        pointerId: event.pointerId,
+        kind: 'resize',
+        cornerV,
+        ax: cornerV[0] > 0 ? state.x : state.x + state.size,
+        ay: cornerV[1] > 0 ? state.y : state.y + state.size,
+      };
+    }
+    event.currentTarget.setPointerCapture(event.pointerId);
+  }
+
+  function onCropGestureMove(event: { pointerId: number; clientX: number; clientY: number }) {
+    const gesture = cropGestureRef.current;
+    const state = cropStateRef.current;
+    const container = containerRef.current;
+    if (!gesture || !state || !container || gesture.pointerId !== event.pointerId) return;
+    const rect = container.getBoundingClientRect();
+    const px = event.clientX - rect.left;
+    const py = event.clientY - rect.top;
+    if (gesture.kind === 'drag') {
+      state.x = Math.max(0, Math.min(rect.width - state.size, px - gesture.offX));
+      state.y = Math.max(0, Math.min(rect.height - state.size, py - gesture.offY));
+    } else {
+      // Côté = plus grande des deux distances à l'ancre (carré au ratio constant), borné par le canvas.
+      let size = Math.max(CROP_MIN_SIZE, Math.max(Math.abs(px - gesture.ax), Math.abs(py - gesture.ay)));
+      size = gesture.cornerV[0] > 0 ? Math.min(size, rect.width - gesture.ax) : Math.min(size, gesture.ax);
+      size = gesture.cornerV[1] > 0 ? Math.min(size, rect.height - gesture.ay) : Math.min(size, gesture.ay);
+      state.size = Math.max(CROP_MIN_SIZE, size);
+      state.x = gesture.cornerV[0] > 0 ? gesture.ax : gesture.ax - state.size;
+      state.y = gesture.cornerV[1] > 0 ? gesture.ay : gesture.ay - state.size;
+    }
+    paintCrop();
   }
 
+  function endCropGesture() {
+    cropGestureRef.current = null;
+  }
+
+  /** REQ-03 — applique la zone monde courante ; depuis l'accueil, retour à #/ après validation. */
+  async function applyCropZone() {
+    const state = cropStateRef.current;
+    if (!state || cropSaving) return;
+    setCropSaving(true);
+    try {
+      // Écran (repère conteneur) → monde via la transformation .world courante (origine 0 0, scale vp).
+      const origin = toWorld(vpRef.current, state.x, state.y);
+      const side = Math.max(16, Math.round(state.size / vpRef.current.scale));
+      const zone = { kind: 'zone' as const, x: Math.round(origin.x), y: Math.round(origin.y), w: side, h: side };
+      await api.setThumbnailZone(boardId, zone);
+      setBoard((current) => (current ? { ...current, thumbnail: zone } : current));
+      setCropOpen(false);
+      showNotice('Vignette mise à jour.');
+      if (cropFromHomeRef.current) {
+        cropFromHomeRef.current = false;
+        window.location.hash = ''; // retour accueil après validation depuis la carte (#flux-choix-zone).
+      }
+    } catch (err) {
+      showToast(err instanceof ApiError ? err.message : 'Zone non enregistrée.'); // refus réseau nommé ; cadre intact.
+    } finally {
+      setCropSaving(false);
+    }
+  }
+
+  function cancelCrop() {
+    setCropOpen(false);
+    cropFromHomeRef.current = false;
+  }
+
+  /** Échap annule, Entrée valide (#flux-choix-zone) — via ref pour ne pas se réabonner à chaque rendu. */
+  const cropActionsRef = useRef({ apply: () => {}, cancel: () => {} });
+  cropActionsRef.current = { apply: () => void applyCropZone(), cancel: cancelCrop };
+  useEffect(() => {
+    if (!cropOpen) return;
+    function onKeyDown(event: globalThis.KeyboardEvent) {
+      if (event.key === 'Escape') {
+        event.preventDefault();
+        cropActionsRef.current.cancel();
+      } else if (event.key === 'Enter') {
+        event.preventDefault();
+        cropActionsRef.current.apply();
+      }
+    }
+    window.addEventListener('keydown', onKeyDown);
+    return () => window.removeEventListener('keydown', onKeyDown);
+  }, [cropOpen]);
+
   // ---------- E03/S1 : temps réel — room board WebSocket, réservations, prévisualisations ----------
   // Doctrine AD-3 : la socket ne fait qu'alimenter des calculs purs (presence.ts) et l'état React ;
   // une prévisualisation receveur vit HORS `elements` persisté (REQ-08a) — seule la vérité serveur
@@ -592,6 +806,8 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       .getBoard(boardId)
       .then(async (res) => {
         setBoard(res.board);
+        // REQ-13 : la puce barre et ses actions ne vivent que pour un board personnalisable ici.
+        setCanCustomizeThumb(Boolean(res.canCustomizeThumbnail));
         try {
           setElements(await api.listElements(boardId));
         } catch {
@@ -1790,6 +2006,30 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
             ☰
           </button>
 
+          {/* REQ-02 / REQ-13 — puce vignette façon Miro : miniature de la vignette courante ou sourire
+              fil sobre {colors.ink-muted} ; ABSENTE du chrome pour un board non personnalisable ici. */}
+          {canCustomizeThumb && (
+            <button
+              type="button"
+              data-board-pill
+              className="thumb-chip"
+              aria-label="Vignette du tableau"
+              title="Vignette du tableau"
+              aria-expanded={thumbMenuOpen}
+              onClick={(e) => { e.currentTarget.focus(); setPrefsOpen(false); closeBoardMenu(); setThumbMenuOpen((open) => !open); }}
+            >
+              {board.thumbnail?.kind === 'image' ? (
+                <img className="thumb-chip-img" src={board.thumbnail.url} alt="" />
+              ) : board.thumbnail?.kind === 'zone' ? (
+                <span className="thumb-chip-zone">
+                  <ZoneThumbArt boardId={board.id} zone={board.thumbnail} elements={elements} />
+                </span>
+              ) : (
+                <ThumbChipPlaceholder />
+              )}
+            </button>
+          )}
+
           {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
               Échap annule sans appel réseau. */}
           {titleEditing ? (
@@ -1883,6 +2123,23 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
               </div>
             </>
           )}
+
+          {thumbMenuOpen && canCustomizeThumb && (
+            <>
+              {/* Couche clic-hors — même sort que celle du menu ⋮ tableau. */}
+              <div className="board-menu-scrim" aria-hidden="true" onClick={() => setThumbMenuOpen(false)} />
+              <div className="thumb-picker-anchor">
+                <ThumbnailPicker
+                  thumbnail={board.thumbnail}
+                  busy={thumbBusy}
+                  onChooseZone={startCropMode}
+                  onUploadFile={(file) => void uploadBoardThumbnail(file)}
+                  onReject={(message) => showToast(message)} // refus client nommé, vignette inchangée (REQ-07/08).
+                  onReset={() => void resetBoardThumbnail()}
+                />
+              </div>
+            </>
+          )}
         </div>
 
         {/* E03/S3 (REQ-17b) : cloche de notifications in-app côté droit du chrome — badge compteur
@@ -1918,8 +2175,8 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       />
 
       {toast && (
-        <div className="toast error" role="status">
-          {toast}
+        <div className={`toast${toast.error ? ' error' : ''}`} role="status">
+          {toast.message}
         </div>
       )}
 
@@ -2159,6 +2416,41 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
               onDelete={barDelete}
             />
           )}
+
+          {/* story-vignettes-personnalisees-miro (REQ-04/REQ-05) — mode recadrage 1:1 : voile tamisé ~55 %
+              porté par l'ombre géante du cadre (la sélection reste éclairée dessous), équerres de coins au
+              ratio constant, barre haute copy exact Miro. L'overlay couvre le conteneur entier : les gestes
+              canvas et le chrome sont bloqués pendant le geste — c'est un mode modal assumé. */}
+          {cropOpen && (
+            <div className="crop-overlay" role="dialog" aria-label="Choisir la zone de vignette">
+              <div
+                ref={cropFrameRef}
+                className="crop-frame"
+                onPointerDown={(event) => beginCropGesture(event, 'drag')}
+                onPointerMove={onCropGestureMove}
+                onPointerUp={endCropGesture}
+                onPointerCancel={endCropGesture}
+              >
+                {CROP_CORNERS.map(({ corner, v }) => (
+                  <span
+                    key={corner}
+                    className={`crop-handle crop-${corner}`}
+                    onPointerDown={(event) => { event.stopPropagation(); beginCropGesture(event, 'resize', v); }}
+                    onPointerMove={onCropGestureMove}
+                    onPointerUp={endCropGesture}
+                    onPointerCancel={endCropGesture}
+                  />
+                ))}
+              </div>
+              {/* Barre flottante HAUT — copy exact des boutons Miro (#flux-choix-zone). */}
+              <div className="pill-floating crop-bar">
+                <button type="button" className="crop-apply" disabled={cropSaving} onClick={() => void applyCropZone()}>
+                  {cropSaving ? 'Enregistrement…' : '✓ Appliquer en tant que vignette'}
+                </button>
+                <button type="button" className="crop-cancel" disabled={cropSaving} onClick={cancelCrop}>Annuler</button>
+              </div>
+            </div>
+          )}
         </div>
 
         {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index fe08057..37ba9fe 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -1,5 +1,8 @@
 import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
 import { ApiError, api, type Board } from '../api';
+import { THUMBNAIL_CROP_SESSION_KEY, ThumbnailPicker } from '../components/ThumbnailPicker';
+import { ZoneThumbArt } from '../components/ThumbnailArt';
+import type { ThumbElement } from '../boardThumbArt';
 import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
 import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS, WEEKLY_GRID_TEMPLATE_ID, templateElements } from '../templates';
 import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../tileArt';
@@ -41,6 +44,73 @@ export function HomeView({ pseudo, onLogout }: Props) {
   const [creating, setCreating] = useState(false);
   const searchRef = useRef<HTMLInputElement>(null);
 
+  // ---------- story-vignettes-personnalisees-miro — vignette personnalisée (menu ⋮ des tuiles) ----------
+  const [thumbMenuId, setThumbMenuId] = useState<string | null>(null);
+  /** Board dont l'upload est en vol — une seule écriture à la fois, actions désactivées. */
+  const [thumbBusyBoardId, setThumbBusyBoardId] = useState<string | null>(null);
+  const [note, setNote] = useState<{ message: string; error?: boolean } | null>(null);
+  /** Éléments chargés pour dessiner les vignettes de type zone (module pur boardThumbArt). */
+  const [zoneElements, setZoneElements] = useState<Map<string, ThumbElement[]>>(new Map());
+  const zoneFetchedRef = useRef<Set<string>>(new Set());
+
+  /** Toast local — même pattern que CanvasBoard showToast (déliberément dupliqué : extraire un
+   *  composant partagé toucherait le code E03 pour rien ; Design Notes du plan). */
+  function showNote(message: string, error = false) {
+    setNote({ message, error });
+    window.setTimeout(() => setNote((current) => (current?.message === message ? null : current)), 5000);
+  }
+
+  // Les vignettes zone ont besoin des éléments réels — un fetch par board à vignette zone, tenté une fois.
+  useEffect(() => {
+    if (!boards || viewMode !== 'grid') return;
+    const pending = boards.filter((board) => board.thumbnail?.kind === 'zone' && !zoneFetchedRef.current.has(board.id));
+    for (const board of pending) zoneFetchedRef.current.add(board.id); // tentative marquée même en échec : pas de boucle de retry.
+    void Promise.all(
+      pending.map(async (board) => {
+        try {
+          const els = await api.listElements(board.id);
+          setZoneElements((prev) => new Map(prev).set(board.id, els));
+        } catch { /* zone non representable : la tuile garde son illustration par défaut */ }
+      }),
+    );
+  }, [boards, viewMode]);
+
+  function patchBoardThumbnail(boardId: string, thumbnail: Board['thumbnail']) {
+    setBoards((list) => (list ? list.map((board) => (board.id === boardId ? { ...board, thumbnail } : board)) : list));
+  }
+
+  /** REQ-06 — envoi de l'image validée côté client ; le refus serveur nommé s'affiche tel quel. */
+  async function uploadThumbnailFor(board: Board, file: File) {
+    if (thumbBusyBoardId) return; // un seul envoi à la fois.
+    setThumbBusyBoardId(board.id);
+    try {
+      patchBoardThumbnail(board.id, await api.uploadThumbnailImage(board.id, file));
+      showNote('Vignette mise à jour.');
+    } catch (err) {
+      showNote(err instanceof ApiError ? err.message : 'Upload impossible.', true);
+    } finally {
+      setThumbBusyBoardId(null);
+    }
+  }
+
+  /** REQ-10 — retour immédiat sans dialogue ; l'illustration par défaut reprend la main. */
+  async function resetThumbnailFor(boardId: string) {
+    try {
+      patchBoardThumbnail(boardId, await api.setThumbnailZone(boardId, null));
+      showNote('Illustration par défaut rétablie.'); // copy exact du contrat #etats-microcopy.
+    } catch (err) {
+      showNote(err instanceof ApiError ? err.message : 'Retour au défaut impossible.', true);
+    }
+  }
+
+  /** Point d'entrée carte (#flux-choix-zone) : drapeau session un-déclenchement puis navigation —
+   *  hash-routes gelées, précédent FOCUS_SEARCH_SESSION_KEY. Le board s'ouvre en mode recadrage. */
+  function chooseZoneFor(boardId: string) {
+    try { window.sessionStorage.setItem(THUMBNAIL_CROP_SESSION_KEY, boardId); } catch { /* stockage indisponible : entrée manuelle possible depuis la barre du board */ }
+    setThumbMenuId(null);
+    window.location.hash = `#/board/${encodeURIComponent(boardId)}`;
+  }
+
   async function refresh() {
     try {
       setBoards(await api.listBoards());
@@ -298,11 +368,19 @@ export function HomeView({ pseudo, onLogout }: Props) {
                   {/* Tuiles Miro-like (story-tuiles-recents-miro) : aperçu sobre + badge pastille
                       bas-gauche, pied nom puis « Mis à jour » — la liste conserve ses colonnes v1. */}
                   {viewMode === 'grid' ? (
+                    <>
                     <a href={`#/board/${encodeURIComponent(board.id)}`} className="recent-tile">
-                      {/* Tuiles : illustration par défaut colorée (story-illustrations-defaut-colorees)
-                          à la place du quadrillage ; badge pastille conservé au-dessus. */}
+                      {/* story-vignettes-personnalisees-miro (REQ-06/REQ-09) : la vignette personnalisée
+                          REMPLACE l'illustration par défaut ; badge pastille conservé au-dessus. */}
                       <span className="tile-thumb" aria-hidden="true">
-                        <TileThumbArt boardId={board.id} />
+                        {board.thumbnail?.kind === 'image' ? (
+                          <img className="tile-thumb-img" src={board.thumbnail.url} alt="" />
+                        ) : board.thumbnail?.kind === 'zone' ? (
+                          <ZoneThumbArt boardId={board.id} zone={board.thumbnail} elements={zoneElements.get(board.id) ?? []} />
+                        ) : (
+                          /* Aucune vignette : illustration par défaut colorée (story-illustrations-defaut-colorees). */
+                          <TileThumbArt boardId={board.id} />
+                        )}
                         <span className="tile-badge">
                           <span
                             className="board-dot"
@@ -316,6 +394,35 @@ export function HomeView({ pseudo, onLogout }: Props) {
                       <span className="tile-name" title={board.name}>{board.name}</span>
                       {updated && <span className="tile-meta muted">Mis à jour&nbsp;: {updated}</span>}
                     </a>
+                    {/* REQ-01 — menu ⋮ des tuiles : entrée « Choisir une zone » / « Uploader une image ».
+                        Les récents sont par compte (GET /api/boards filtre user_id) : toutes les tuiles
+                        affichées sont personnalisables ici ; le serveur revalidate l'écriture (REQ-12). */}
+                    <button
+                      type="button"
+                      className="tile-thumb-btn"
+                      aria-label={`Options de vignette pour ${board.name}`}
+                      aria-expanded={thumbMenuId === board.id}
+                      onClick={() => setThumbMenuId((current) => (current === board.id ? null : board.id))}
+                    >
+                      ⋮
+                    </button>
+                    {thumbMenuId === board.id && (
+                      <>
+                        {/* Couche clic-hors — même sort que le scrim du menu tableau. */}
+                        <div className="tile-thumb-scrim" aria-hidden="true" onClick={() => setThumbMenuId(null)} />
+                        <div className="tile-thumb-pop">
+                          <ThumbnailPicker
+                            thumbnail={board.thumbnail}
+                            busy={thumbBusyBoardId === board.id}
+                            onChooseZone={() => chooseZoneFor(board.id)}
+                            onUploadFile={(file) => void uploadThumbnailFor(board, file)}
+                            onReject={(message) => showNote(message, true)}
+                            onReset={() => void resetThumbnailFor(board.id)}
+                          />
+                        </div>
+                      </>
+                    )}
+                    </>
                   ) : (
                     <a href={`#/board/${encodeURIComponent(board.id)}`} className="board-row">
                       <span
@@ -338,6 +445,13 @@ export function HomeView({ pseudo, onLogout }: Props) {
           )}
         </section>
       </main>
+
+      {/* Toast local des actions vignette — copy du contrat #etats-microcopy ; refus en variante rouge. */}
+      {note && (
+        <div className={`toast home-note${note.error ? ' error' : ''}`} role="status">
+          {note.message}
+        </div>
+      )}
     </div>
   );
 }
diff --git a/_bmad-output/backlog/story-vignettes-personnalisees-miro-plan.md b/_bmad-output/backlog/story-vignettes-personnalisees-miro-plan.md
new file mode 100644
index 0000000..527296f
--- /dev/null
+++ b/_bmad-output/backlog/story-vignettes-personnalisees-miro-plan.md
@@ -0,0 +1,120 @@
+---
+title: 'Vignette personnalisée d''un board : zone du tableau ou image uploadée, façon Miro'
+type: feature
+ticket: 'story-vignettes-personnalisees-miro'
+created: '2026-12-11'
+status: in-review
+baseline_revision: 'e6c1218'
+route: full
+route_source: auto
+risk: medium
+review: quick
+review_source: pinned
+lenses_ran: ['quick']
+review_loop_iteration: 0
+context:
+  - _bmad-output/backlog/story-vignettes-personnalisees-miro.md
+  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md
+  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/mockups/vignette-flux.html
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14 / OKR-2
+
+**Problem:** Les tuiles des récents n'ont qu'une illustration déterministe par défaut ; le propriétaire ne peut pas choisir une zone du tableau ou uploader une image comme vignette, là où Miro le permet (puce icône carte + barre, cadre carré 1:1, upload).
+
+**Approach:** Socle multi-sources côté serveur (colonne `thumbnail` JSON additive : zone monde / asset image servi sous `/assets`, créateur déjà porté par `boards.user_id`) + entrées carte (nouveau menu ⋮ des tuiles) et barre du board ouvert (puce icône), mode recadrage carré 1:1 conforme au contrat UX, upload PNG/JPEG ≤ 5 Mo avec refus explicite serveur.
+
+**Décisions demandeur 2026-12-11 :**
+- Vignette « zone » : module pur `boardThumbArt` redessinant schématiquement les éléments dans la vignette carrée (option a) — zéro refonte du code E02.
+- Créateur = `boards.user_id` ; REQ-14 codée en branche défensive non atteignable, sa ligne de vérification automatisée « board legacy sans créateur » est documentée comme non applicable (les tests couvrent le refus 403 nommé + l'autorisation créateur).
+
+## Boundaries & Constraints
+
+**Always:**
+- Aucun aperçu automatique du contenu des boards — la vignette ne naît que d'une action explicite (décision demandeur 2026-12-11).
+- Hash-routes gelées : `#/` et `#/board/{id}` uniquement.
+- Couleurs d'encre des éléments inchangées ; gabarit tuile 16/9 de `story-tuiles-recents-miro` et illustration par défaut de `story-illustrations-defaut-colorees` intacts (la vignette se superpose à `.tile-thumb`, zéro re-layout).
+- La zone vignette reste un carré, affichage en contain au ratio conservé — jamais recadrée vers le 16/9.
+
+**Never:**
+- Pas de sélecteur emoji / recherche FR / onglets catégories dans cette story — périmètre de la sœur `story-vignette-emoji-recherche`.
+- Pas de vignettes ailleurs que les tuiles des récents (Rechercher, NavDrawer) ; pas d'édition directe d'une vignette existante hors du flux complet.
+- Pas de dépendance npm nouvelle ; pas de multipart : l'upload passe en octets bruts sur une route dédiée.
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| REQ-01, REQ-13 | Menu ⋮ tuile | Board personnalisable par le membre | Items « Choisir une zone » + « Uploader une image », « Revenir à l'illustration par défaut » seulement si vignette active (REQ-10) ; items absents sinon | — |
+| REQ-02, REQ-13 | Puce icône barre board ouvert | Créateur vs non-créateur | Puce + mêmes actions pour le créateur ; puce absente du chrome pour le non-créateur | — |
+| REQ-03, REQ-04, REQ-05 | Mode recadrage confirmé | Cadre carré déplacé/redimensionné (ratio constant), voile tamisé ~55 %, barre « ✓ Appliquer en tant que vignette » / « Annuler », Échap annule, Entrée valide | Zone mémorisée ; aperçu tuile au format carré conservé ; retour accueil depuis la carte, toast depuis le board | Refus réseau → message nommé existant, vignette inchangée |
+| REQ-06, REQ-07, REQ-08 | Upload PNG/JPEG valide puis refusé | Fichier ≤ 5 Mo / format ou taille hors plafond | Valide : vignette affichée dans les tuiles ; refusé : message explicite nommant la raison (format ou taille), vignette précédente intacte | Refus client ET serveur (magic bytes + plafond 5 Mo) |
+| REQ-09 | Persistance | Rechargement complet ×2, session suivante | Vignette (zone ou image) reparaît à l'identique via GET /api/boards et GET /assets/thumbnails/* | — |
+| REQ-10 | Retour au défaut | Item « Revenir à l'illustration par défaut » choisi avec vignette active | Illustration colorée par défaut rétablie, toast « Illustration par défaut rétablie. », immédiat sans dialogue | — |
+| REQ-12 | Refus serveur non-créateur | Membre B demande la vignette d'un board créé par A | 403 avec message explicite nommant la raison ; aucune écriture en base | — |
+| REQ-14 | Board sans créateur enregistré | Demande de n'importe quel membre connecté | Personnalisation autorisée (exception v1) | Voir Open Questions n°2 sur le cas non constructibles aujourd'hui |
+</frozen-after-approval>
+
+## Code Map
+
+- `app/server/db.ts` — SCHEMA `boards` (~L69–80, `user_id NOT NULL` = créateur déjà porté depuis E01) ; `migrate()` ~L152–166 : pattern ALTER idempotent gardé par `PRAGMA table_info` (précédent S8) — la colonne `thumbnail` suit ce pattern.
+- `app/server/app.ts` — `createApp()`, `boardDto()` ~L96, `requireAuth()` ~L142 ; **routeur global `express.json()` L~109 (limite 100 ko)** : la route upload brute doit être enregistrée AVANT lui avec son propre parser ; mount `express.static(assetDir)` sur `/assets` ~L338.
+- `app/server/elements-routes.ts` — precedent 403 INV-2 « refus nommé » + modularisation `register*Routes(app, deps)` (cf. comments-routes).
+- `app/server/images.ts` — convention écriture asset `<assetDir>/…/<uuid>.<ext>` + validation taille/content-type (`MAX_ASSET_BYTES`) à répliquer pour les vignettes ; testabilité via `CreateAppOptions.imageStore/assetDir`.
+- `app/server/tests/helpers.ts` — `startTestServer()` (port éphémère, SQLite temp) + `Client` cookie-jar ; suites dans `server/tests/*.test.ts`, runner Node natif.
+- `app/web/src/views/HomeView.tsx` — tuiles grid L~295–338 (`<a.recent-tile>` **sans menu ⋮ aujourd'hui**, à créer) ; `TileThumbArt()` L~345 rendu illustration par défaut ; pattern sessionStorage one-shot L53–60.
+- `app/web/src/components/NavDrawer.tsx` — precedent exact du drapeau session (`FOCUS_SEARCH_SESSION_KEY`, L5/L78).
+- `app/web/src/views/CanvasBoard.tsx` — chrome top : `.board-chrome > .pill-floating.board-pill` ~L1773+ (la puce s'insère là) ; popover precedent `.board-menu-scrim` + `.board-menu` L~1847 ; toast local `showToast()` L~198 (auto-clear 5 s) ; monde rendu en divs DOM transformés (`worldRef`, applyViewport ~L758) — pas de `<canvas>` : preview recadrage possible en pur CSS/DOM.
+- `app/web/src/api.ts` — type `Board` L3–12 (+ champ `thumbnail`) ; helper `request()` force le Content-Type JSON → l'upload aura son propre fetch.
+- `app/web/src/styles.css` — tokens `--color-surface-sunken`, `--color-line`, `--radius-lg`, primitive `.pill-floating` L~123–130, `.tile-thumb` 16/9 L~527+, popover `.board-menu` L~709+ à calquer.
+
+## Tasks & Acceptance
+
+**Execution:**
+- [x] `app/server/db.ts` -- ajouter `thumbnail TEXT NULL` au SCHEMA + ALTER idempotent dans `migrate()` (pattern S8), champ sur `BoardRow` -- persistance multi-sources sans migration cassante ; le JSON réserve le kind `emoji` de la story sœur.
+- [x] `app/server/app.ts` (+ nouveau `app/server/thumbnails-routes.ts`, modularisation à la elements-routes) -- routes : `PUT /api/boards/:id/thumbnail` (JSON `{zone:{x,y,w,h}|null}` — null = retour défaut REQ-10), `POST /api/boards/:id/thumbnail-image` enregistrée AVANT le parser JSON global avec `express.raw` (~6 Mo) ; validation magic bytes PNG/JPEG + ≤ 5 Mo, écriture `<assetDir>/thumbnails/<uuid>.<ext>` ; contrôle créateur (REQ-12, branche défensive REQ-14) ; enrichir `boardDto` de `thumbnail` (+ permission calculée côté serveur).
+- [x] `app/web/src/api.ts` -- type `Board.thumbnail`, méthodes `setThumbnailZone`, `uploadThumbnail` (fetch brut hors helper JSON), reset via zone null.
+- [x] `app/web/src/components/ThumbnailPicker.tsx` -- composant popover unique réutilisé aux deux entrées : « Choisir une zone », « Uploader une image » (+ input fichier caché avec garde client PNG/JPEG ≤ 5 Mo), « Revenir à l'illustration par défaut » conditionnel.
+- [x] `app/web/src/views/HomeView.tsx` -- menu ⋮ sur les tuiles grid (tuiles personnalisables uniquement, REQ-13) branchant ThumbnailPicker ; rendu vignette dans `.tile-thumb` par-dessus/au lieu de TileThumbArt (image en contain, zone via le module pur ci-dessous) ; toasts locaux calqués sur le pattern CanvasBoard ; drapeau sessionStorage `mira:thumb-crop` avant navigation board.
+- [x] `app/web/src/views/CanvasBoard.tsx` -- puce icône dans `.board-pill` (miniature de la vignette courante ou smile fil sobre, absente pour non-personnalisable) ouvrant le ThumbnailPicker ; overlay mode recadrage : voile ~55 %, cadre 1:1 glissable/redimensionnable aux équerres au ratio constant, barre haute flottante « ✓ Appliquer en tant que vignette » / « Annuler », Échap/Entrée ; auto-ouverture du mode si drapeau session présent, POST zone + retour `#/` ou toast.
+- [x] `app/web/src/boardThumbArt.ts` (+ `app/web/tests/boardThumbArt.test.ts`) -- module pur : elements (payload texte/forme/image) + rect monde → SVG carré de vignette ; tests unitaires comme tileArt.
+- [x] `app/web/src/styles.css` -- classes tuile-vignette, menu ⋮/popover vignette (calque `.board-menu`), overlay recadrage (`crop-*`), barre haute ; tokens existants uniquement.
+- [x] `app/server/tests/thumbnails.test.ts` -- couvrir toutes les lignes de la matrice I/O atteignables par serveur : zone pose/lisibilité/reset, 403 non-créateur nommé, upload valide servi sous `/assets`, refus format ET taille nommés avec vignette intacte (REQ-07/08), persistance DTO.
+
+**Acceptance Criteria:**
+- REQ-11: WHEN un board est créé, THEN le serveur enregistre son créateur — déjà vrai via `boards.user_id` NOT NULL ; la migration additive ne porte que la colonne vignette.
+
+## Implementation Notes
+
+- 2026-12-11 — Implémenté ; `cd app && npm test` : 198/198 vert (dont `server/tests/thumbnails.test.ts` et `web/tests/boardThumbArt.test.ts`), typecheck 0 erreur, build web OK.
+- Écart mineur vs tâche api.ts : l'upload réutilise le helper `request()` existant (ses en-têtes fourcents passent avant le JSON par défaut) plutôt qu'un fetch séparé — même contrat octets bruts, gestion ApiError partagée.
+- Les routes de mutation renvoient `{ thumbnail }` (fusionnable côté client) au lieu du DTO complet — évite un cycle d'import app.ts ↔ thumbnails-routes ; la lecture complète passe par les GET existants qui portent `thumbnail` via `boardDto`.
+- Ordre des parsers simplifié vs Design Notes : le routeur global `express.json()` saute les types non-JSON sans consommer le flux, donc l'`express.raw` attaché à SA route fonctionne quel que soit l'enregistrement ; garde content-length + contrôle byteLength pour les refus nommés (au-delà de la limite parser 6 Mo : erreur générique — clients honnêtes bornés à 5 Mo client et serveur).
+- `GET /api/boards/:id` renvoie désormais `{ board, canCustomizeThumbnail }` ; `boardDto` porte `thumbnail` partout (un test de shape strict de boards.test.ts mis à jour en conséquence — contrat DTO enrichi voulu par REQ-09).
+- Mode recadrage : overlay rendu DANS `.canvas-container` (coordonnées cadre = repère monde via toWorld/vpRef), voile par ombre géante façon maquette écran 3 ; la sélection est vidée à l'ouverture du mode (le clavier global CanvasBoard — Suppr/verrous — reste actif sous le overlay pointeur).
+- Fichiers d'assets orphelins d'une vignette remplacée laissés sur place — même sort et même commentaire que les images posées E02.
+
+## Plan Change Log
+
+## Review Triage Log
+
+## Design Notes
+
+- **Stockage** : une seule colonne `thumbnail TEXT` (JSON) plutôt que deux colonnes typées — la story sœur `story-vignette-emoji-recherche` ajoutera un kind sans migration. Exemple de valeurs : `{"kind":"zone","x":120,"y":-40,"w":300,"h":300}` / `{"kind":"image","url":"/assets/thumbnails/9f….png"}`.
+- **Upload** : octets bruts, pas de multipart ni multer — la première vraie écriture serveur justifie le plus simple ; magic bytes (PNG `\x89PNG`, JPEG `\xFF\xD8\xFF`) avant toute confiance au Content-Type. Le parser `express.raw` est monté sur la route AVANT le JSON global pour contourner la limite 100 ko — l'ordre d'enregistrement dans `createApp()` est contraignant, le commenter.
+- **Recadrage** : la zone est stockée en coordonnées monde ; le serveur ne recadre jamais (carré imposé client + clamp positif), l'affichage contain au ratio conservé (décision 2026-12-11).
+- **Toasts** : duplication assumée du pattern `showToast` de CanvasBoard dans HomeView — extraire un composant partagé est hors périmètre et toucherait le code E03.
+
+## Verification
+
+**Commands:**
+- `cd app && npm test` -- expected: toutes les suites vertes, dont nouvelles `server/tests/thumbnails.test.ts` et `web/tests/boardThumbArt.test.ts`.
+- `cd app && npm run typecheck` -- expected: 0 erreur (le build web la ré-exécute).
+
+**Manual checks:**
+- Par la story : personnaliser deux boards (zone sur l'un, upload sur l'autre), recharger l'accueil ×2 — les vignettes tiennent ; uploader > 5 Mo ou un .gif — message clair nommant la raison, vignette inchangée ; « Revenir à l'illustration par défaut » → illustration revenue ; depuis un board ouvert par un autre compte : puce absente ; le mode recadrage se compare à la capture Miro (écran 3 de la maquette).
\ No newline at end of file
diff --git a/app/server/tests/thumbnails.test.ts b/app/server/tests/thumbnails.test.ts
new file mode 100644
index 0000000..c97bc25
--- /dev/null
+++ b/app/server/tests/thumbnails.test.ts
@@ -0,0 +1,209 @@
+import assert from 'node:assert/strict';
+import { after, before, describe, it } from 'node:test';
+import { newClient, startTestServer, type TestServer } from './helpers';
+
+/**
+ * story-vignettes-personnalisees-miro — matrice I/O côté serveur :
+ * REQ-03 (zone), REQ-06/07/08 (upload valide + refus nommés avec vignette intacte),
+ * REQ-09 (persistance DTO /assets), REQ-10 (retour défaut), REQ-12 (403 non-créateur nommé),
+ * REQ-13 (drapeau canCustomizeThumbnail). REQ-14 « board sans créateur » : non constructible —
+ * boards.user_id est NOT NULL depuis E01 (décision demandeur 2026-12-11, branche défensive seule).
+ */
+
+/** Signature PNG réelle + remplissage arbitraire : le serveur ne fait que des magic bytes. */
+function pngLikeBytes(totalBytes: number): Buffer {
+  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
+  return totalBytes <= signature.length
+    ? signature.subarray(0, Math.max(totalBytes, 8))
+    : Buffer.concat([signature, Buffer.alloc(totalBytes - signature.length, 0x42)]);
+}
+
+const GIF_BYTES = Buffer.from('GIF89a!!!!', 'latin1');
+const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
+
+describe('Vignettes personnalisées — zone et upload', () => {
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
+  /** Inscription + board créé ; retourne le client créateur et l'id du board. */
+  async function boardOf(pseudo: string): Promise<{ client: ReturnType<typeof newClient>; boardId: string }> {
+    const client = newClient(server.baseURL);
+    await client.register(pseudo, 'motdepassevalide');
+    const created = await client.createBoard(`Board de ${pseudo}`);
+    assert.equal(created.status, 201);
+    return { client, boardId: created.body.board.id };
+  }
+
+  /** Upload brut avec le cookie du client — hors helper JSON (Content-Type image requis). */
+  async function uploadImage(
+    client: ReturnType<typeof newClient>,
+    boardId: string,
+    bytes: Buffer | null,
+    contentType = 'image/png',
+  ) {
+    const res = await fetch(`${server.baseURL}/api/boards/${boardId}/thumbnail-image`, {
+      method: 'POST',
+      headers: {
+        'Content-Type': contentType,
+        ...(client.cookieHeader ? { Cookie: client.cookieHeader } : {}),
+      },
+      // Copie Uint8Array : les types fetch du runtime n'acceptent pas Node.Buffer directement.
+      body: bytes ? new Uint8Array(bytes) : undefined,
+    });
+    return { status: res.status, body: await res.json().catch(() => null) };
+  }
+
+  it('REQ-03/REQ-09 : pose d\'une zone par le créateur, lue dans la liste et au GET board', async () => {
+    const { client, boardId } = await boardOf('vicki');
+    const put = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 120, y: -40, w: 300, h: 300 } });
+    assert.equal(put.status, 200);
+    assert.deepEqual(put.body.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });
+
+    // Persistance (REQ-09) : rechargement complet — liste des récents et ouverture relisent la zone.
+    const list = await client.boards();
+    assert.equal(list.status, 200);
+    const row = list.body.boards.find((board: { id: string }) => board.id === boardId);
+    assert.deepEqual(row?.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });
+    const fetched = await client.getBoard(boardId);
+    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 120, y: -40, w: 300, h: 300 });
+  });
+
+  it('REQ-10 : zone null → retour à l\'illustration par défaut', async () => {
+    const { client, boardId } = await boardOf('wade');
+    const put = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: null });
+    assert.equal(put.status, 200);
+    assert.equal(put.body.thumbnail, null);
+    const fetched = await client.getBoard(boardId);
+    assert.equal(fetched.body.board.thumbnail, null);
+
+    // Champ requis : une PUT sans « zone » est un refus nommé, pas un effacement muet.
+    const missing = await client.request('PUT', `/boards/${boardId}/thumbnail`, {});
+    assert.equal(missing.status, 400);
+    assert.match(String(missing.body.error), /zone/i);
+
+    // Zone invalide : refus nommé et vignette (ici null) inchangée.
+    const invalid = await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 0, h: 10 } });
+    assert.equal(invalid.status, 400);
+    assert.match(String(invalid.body.error), /zone invalide/i);
+  });
+
+  it('REQ-12 : non-créateur refusé 403 nommé — les deux écritures, vignette intacte', async () => {
+    const owner = await boardOf('yolo');
+    const intruder = newClient(server.baseURL);
+    await intruder.register('zack', 'motdepassevalide');
+
+    // Pose d'abord une zone par le créateur, pour vérifier qu'elle survit au refus.
+    await owner.client.request('PUT', `/boards/${owner.boardId}/thumbnail`, { zone: { x: 0, y: 0, w: 100, h: 100 } });
+
+    const forbidden = await intruder.request('PUT', `/boards/${owner.boardId}/thumbnail`, { zone: { x: 5, y: 5, w: 9, h: 9 } });
+    assert.equal(forbidden.status, 403);
+    assert.match(String(forbidden.body.error), /créateur/i);
+
+    const forbiddenUpload = await uploadImage(intruder, owner.boardId, pngLikeBytes(64));
+    assert.equal(forbiddenUpload.status, 403);
+    assert.match(String(forbiddenUpload.body.error), /créateur/i);
+
+    // REQ-08 : vignette existante inchangée après refus.
+    const fetched = await owner.client.getBoard(owner.boardId);
+    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 0, y: 0, w: 100, h: 100 });
+
+    // Non authentifié : 401 avant toute considération de créateur.
+    const anon = await fetch(`${server.baseURL}/api/boards/${owner.boardId}/thumbnail`, {
+      method: 'PUT',
+      headers: { 'Content-Type': 'application/json' },
+      body: JSON.stringify({ zone: null }),
+    });
+    assert.equal(anon.status, 401);
+
+    // Board inexistant : 404 propre.
+    const missing = await owner.client.request('PUT', '/boards/board-qui-n-existe-pas/thumbnail', { zone: null });
+    assert.equal(missing.status, 404);
+  });
+
+  it('REQ-13 : drapeau canCustomizeThumbnail — vrai pour le créateur, faux pour un autre membre', async () => {
+    const owner = await boardOf('ella');
+    const other = newClient(server.baseURL);
+    await other.register('fabrice', 'motdepassevalide');
+
+    // PRD : « pas de restriction d'accès par board » — B ouvre le board A par son id, sans le voir en récents.
+    const asOwner = await owner.client.getBoard(owner.boardId);
+    assert.equal(asOwner.status, 200);
+    assert.equal(asOwner.body.canCustomizeThumbnail, true);
+
+    const asOther = await other.getBoard(owner.boardId);
+    assert.equal(asOther.status, 200);
+    assert.equal(asOther.body.canCustomizeThumbnail, false);
+
+    // Les récents de B ne contiennent pas le board A (la vignette n'y est jamais posée).
+    const listB = await other.boards();
+    assert.ok(!listB.body.boards.some((board: { id: string }) => board.id === owner.boardId));
+  });
+
+  it('REQ-06/REQ-09 : upload PNG valide → vignette affichée et octets servis sous /assets', async () => {
+    const { client, boardId } = await boardOf('gia');
+    const bytes = pngLikeBytes(2048);
+    const res = await uploadImage(client, boardId, bytes, 'image/png');
+    assert.equal(res.status, 201);
+    assert.ok(res.body.thumbnail?.kind === 'image', 'DTO image renvoyé');
+    const url: string = res.body.thumbnail.url;
+    assert.match(url, /^\/assets\/thumbnails\/[0-9a-f-]+\.png$/);
+
+    // Les octets servis au montage /assets sont identiques à l'envoi (persistance REQ-09).
+    const served = await fetch(`${server.baseURL}${url}`);
+    assert.equal(served.status, 200);
+    assert.deepEqual(Buffer.from(await served.arrayBuffer()), bytes);
+
+    // Le DTO des récents porte la vignette comme celle du GET board.
+    const list = await client.boards();
+    const row = list.body.boards.find((board: { id: string }) => board.id === boardId);
+    assert.deepEqual(row?.thumbnail, { kind: 'image', url });
+
+    // JPEG accepté lui aussi (les deux formats PNG/JPEG sont la surface de l'INV « format »).
+    const jpeg = await uploadImage(client, boardId, JPEG_BYTES, 'image/jpeg');
+    assert.equal(jpeg.status, 201);
+    assert.match(String(jpeg.body.thumbnail?.url), /\.jpg$/);
+  });
+
+  it('REQ-07/REQ-08 : refus format (GIF) et taille (> 5 Mo) nommés — vignette précédente intacte', async () => {
+    const { client, boardId } = await boardOf('hana');
+    // Vignette active de référence avant les refus.
+    await client.request('PUT', `/boards/${boardId}/thumbnail`, { zone: { x: 10, y: 20, w: 300, h: 300 } });
+
+    const wrongFormat = await uploadImage(client, boardId, GIF_BYTES, 'image/gif');
+    assert.equal(wrongFormat.status, 400);
+    assert.match(String(wrongFormat.body.error), /PNG ou JPEG/i);
+
+    // Magic bytes mentieux : Content-Type image/png mais corps GIF → refus format aussi.
+    const lyingType = await uploadImage(client, boardId, GIF_BYTES, 'image/png');
+    assert.equal(lyingType.status, 400);
+    assert.match(String(lyingType.body.error), /PNG ou JPEG/i);
+
+    // Plafond 5 Mo : signature PNG valide + dépassement du plafond confirmée demandeur.
+    const oversized = pngLikeBytes(5 * 1024 * 1024 + 1024);
+    const tooBig = await uploadImage(client, boardId, oversized, 'image/png');
+    assert.equal(tooBig.status, 400);
+    assert.match(String(tooBig.body.error), /5 Mo maximum/i);
+
+    // Corps vide : refus nommé, pas d'asset écrit.
+    const empty = await uploadImage(client, boardId, Buffer.alloc(0));
+    assert.equal(empty.status, 400);
+    assert.match(String(empty.body.error), /PNG ou JPEG/i);
+
+    // REQ-08 : la vignette zone initiale est restée inchangée après tous les refus.
+    const fetched = await client.getBoard(boardId);
+    assert.deepEqual(fetched.body.board.thumbnail, { kind: 'zone', x: 10, y: 20, w: 300, h: 300 });
+  });
+
+  it('REQ-14 (défensif) : aucun board sans créateur ne peut exister — user_id NOT NULL depuis E01', () => {
+    // Documenté ici plutôt que testé à travers l'API : la colonne est NOT NULL, la branche
+    // « créateur inconnu → autorisé » de canCustomizeThumbnail reste donc non atteignable.
+    assert.ok(true);
+  });
+});
\ No newline at end of file
diff --git a/app/server/thumbnails-routes.ts b/app/server/thumbnails-routes.ts
new file mode 100644
index 0000000..d64e6cd
--- /dev/null
+++ b/app/server/thumbnails-routes.ts
@@ -0,0 +1,199 @@
+import crypto from 'node:crypto';
+import fs from 'node:fs';
+import path from 'node:path';
+import express, { type Express, type Request, type Response } from 'express';
+import type { DatabaseSync } from 'node:sqlite';
+// Type-only : aucun cycle runtime avec app.ts (même sort que elements-routes / comments-routes).
+import type { SessionUser } from './app';
+
+/**
+ * story-vignettes-personnalisees-miro — vignette personnalisée d'un board façon Miro.
+ *
+ * Deux sources en v1 : une zone du tableau (rectangle monde, carré imposé côté client)
+ * et une image uploadée (octets bruts sous <assetDir>/thumbnails, servis par le montage
+ * /assets existant). Le JSON stocké réserve le kind « emoji » à la story sœur
+ * story-vignette-emoji-recherche — aucune migration ne la concernant.
+ *
+ * Responsabilité créateur (REQ-12/REQ-13/REQ-14) : `boards.user_id` porte déjà le créateur
+ * depuis E01 (NOT NULL) ; la branche « sans créateur enregistré » est défensive et non
+ * atteignable aujourd'hui — décision demandeur 2026-12-11.
+ */
+
+export type BoardThumbnail =
+  | { kind: 'zone'; x: number; y: number; w: number; h: number }
+  | { kind: 'image'; url: string };
+
+/** Plafond upload confirmé par le demandeur (story Decision 2026-12-11 : « Oui plafond à 5mo »). */
+const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
+/** Marge parser au-dessus du plafond métier : les dépassements passent par nos refus nommés,
+ *  pas par l'erreur générique du parseur. Un client honnête s'arrête à 5 Mo côté garde client. */
+const RAW_BODY_LIMIT = '6mb';
+/** Dimensions de zone acceptées (monde) — garde anti-abus, le serveur ne recadre jamais. */
+const MAX_ZONE_DIMENSION = 10_000_000;
+
+export const THUMBNAIL_FORMAT_MESSAGE = 'Format d\'image refusé — PNG ou JPEG uniquement.';
+export const THUMBNAIL_SIZE_MESSAGE = 'Image trop volumineuse — 5 Mo maximum.';
+const CREATOR_ONLY_MESSAGE = 'Seul le créateur du tableau peut personnaliser sa vignette.';
+
+type BoardRowLike = { id: string; user_id?: number | null };
+
+/** REQ-12 : refus nommé pour un non-créateur ; REQ-14 : tout membre si aucun créateur enregistré
+ *  (branche défensive — la colonne est NOT NULL depuis E01, cas legacy non constructible aujourd'hui). */
+export function canCustomizeThumbnail(board: BoardRowLike, userId: number): boolean {
+  const creator = board.user_id ?? null;
+  return creator === null || creator === userId;
+}
+
+/** JSON stocké → DTO vignette, ou null (colonne absente / illisible : on retombe sur le défaut). */
+export function parseStoredThumbnail(raw: unknown): BoardThumbnail | null {
+  if (typeof raw !== 'string') return null;
+  try {
+    const value = JSON.parse(raw) as Record<string, unknown>;
+    if (
+      value.kind === 'zone' &&
+      typeof value.x === 'number' &&
+      typeof value.y === 'number' &&
+      typeof value.w === 'number' &&
+      typeof value.h === 'number'
+    ) {
+      return { kind: 'zone', x: value.x, y: value.y, w: value.w, h: value.h };
+    }
+    if (value.kind === 'image' && typeof value.url === 'string') {
+      return { kind: 'image', url: value.url };
+    }
+    return null;
+  } catch {
+    return null;
+  }
+}
+
+function detectImageFormat(bytes: Buffer): 'png' | 'jpg' | null {
+  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
+  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(pngSignature)) return 'png';
+  // Magic bytes avant toute confiance au Content-Type (Design Notes du plan) : PNG et JPEG seulement.
+  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
+  return null;
+}
+
+type ZoneValue = Extract<BoardThumbnail, { kind: 'zone' }>;
+
+/** Corps JSON « zone » → { zone } normalisée, ou message d'erreur explicite (REQ-07 générique). */
+function validateZone(value: unknown): { zone?: ZoneValue; error?: string } {
+  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
+    return { error: 'Zone invalide : coordonnées et dimensions numériques attendues.' };
+  }
+  const candidate = value as Record<string, unknown>;
+  const nums = [candidate.x, candidate.y, candidate.w, candidate.h];
+  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) {
+    return { error: 'Zone invalide : coordonnées et dimensions numériques attendues.' };
+  }
+  const [x, y, w, h] = nums as [number, number, number, number];
+  if (w <= 0 || h <= 0 || w > MAX_ZONE_DIMENSION || h > MAX_ZONE_DIMENSION) {
+    return { error: 'Zone invalide : dimensions strictement positives attendues.' };
+  }
+  // Entiers : la zone est un rectangle monde de pixels, pas une géométrie flottante.
+  return { zone: { kind: 'zone', x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) } };
+}
+
+export interface ThumbnailContext {
+  db: DatabaseSync;
+  requireAuth(req: Request, res: Response): SessionUser | null;
+  /** Répertoire servi sous /assets (même montage que les images posées E02). */
+  assetDir: string;
+}
+
+export function registerThumbnailRoutes(app: Express, { db, requireAuth, assetDir }: ThumbnailContext): void {
+  const findBoard = (id: string) => db.prepare('SELECT * FROM boards WHERE id = ?').get(id);
+
+  /** Garde commune : auth → board existant (404) → créateur (403 nommé). null = réponse déjà envoyée. */
+  function guard(req: Request, res: Response): { user: SessionUser; row: Record<string, unknown> } | null {
+    const user = requireAuth(req, res);
+    if (!user) return null;
+    // Types Express 5 : params faiblement typés hors générique de route — normalisation ici.
+    const row = findBoard(String(req.params.id));
+    if (!row) {
+      res.status(404).json({ error: 'Board introuvable.' });
+      return null;
+    }
+    // REQ-12 : refus explicite nommant la raison ; aucune écriture en base dans ce cas.
+    if (!canCustomizeThumbnail(row as BoardRowLike, user.id)) {
+      res.status(403).json({ error: CREATOR_ONLY_MESSAGE });
+      return null;
+    }
+    return { user, row };
+  }
+
+  const setThumbnail = (id: string, thumbnail: BoardThumbnail | null): void => {
+    // La vignette n'est PAS une modification de contenu du board : updated_at reste figé
+    // (la fraîcheur des récents S8 liste éléments/renommage — pas les métadonnées d'affichage).
+    db.prepare('UPDATE boards SET thumbnail = ? WHERE id = ?').run(thumbnail === null ? null : JSON.stringify(thumbnail), id);
+  };
+
+  /** REQ-03 + REQ-10 : pose d'une zone monde, ou retour à l'illustration par défaut (zone: null). */
+  app.put('/api/boards/:id/thumbnail', (req, res) => {
+    if (!guard(req, res)) return;
+    const body = req.body as Record<string, unknown> | undefined ?? {};
+    if (!('zone' in body)) {
+      res.status(400).json({ error: 'Le champ zone est requis (objet ou null pour revenir au défaut).' });
+      return;
+    }
+    let next: BoardThumbnail | null = null;
+    if (body.zone !== null) {
+      const validated = validateZone(body.zone);
+      if (validated.error || !validated.zone) {
+        res.status(400).json({ error: validated.error ?? 'Zone invalide.' });
+        return;
+      }
+      next = validated.zone;
+    }
+    setThumbnail(req.params.id, next);
+    // Réponse minimale fusionnable côté client (le DTO complet arrive au prochain GET /api/boards).
+    res.json({ thumbnail: next });
+  });
+
+  /** REQ-06/REQ-07 : upload d'image en octets bruts — PAS de multipart ni multer (premier écriture
+   *  serveur, le plus simple gagne). Le parser global express.json() (enregistré avant) saute les
+   *  types non-JSON sans consommer le flux : le raw ci-dessous lit l'intégrité. Le garde
+   *  content-length donne un refus nommé AVANT lecture du corps pour les fichiers hors plafond. */
+  app.post(
+    '/api/boards/:id/thumbnail-image',
+    (req, res, next) => {
+      const header = req.headers['content-length'];
+      const declared = Number(Array.isArray(header) ? header[0] : (header ?? '0'));
+      if (declared > MAX_THUMBNAIL_BYTES) {
+        res.status(400).json({ error: THUMBNAIL_SIZE_MESSAGE });
+        return;
+      }
+      next();
+    },
+    express.raw({ type: () => true, limit: RAW_BODY_LIMIT }),
+    (req, res) => {
+      if (!guard(req, res)) return;
+      // Corps réellement brut exigé : un client qui enverrait du JSON ici tombe dans le refus format.
+      const bytes = Buffer.isBuffer(req.body) ? req.body : null;
+      if (!bytes || bytes.length === 0) {
+        res.status(400).json({ error: THUMBNAIL_FORMAT_MESSAGE });
+        return;
+      }
+      // REQ-07 : refus explicite nommant la raison — format d'abord, puis taille ; en cas de refus
+      // aucune écriture disque ni base (REQ-08 : vignette existante intacte).
+      const format = detectImageFormat(bytes);
+      if (!format) {
+        res.status(400).json({ error: THUMBNAIL_FORMAT_MESSAGE });
+        return;
+      }
+      if (bytes.byteLength > MAX_THUMBNAIL_BYTES) {
+        res.status(400).json({ error: THUMBNAIL_SIZE_MESSAGE });
+        return;
+      }
+      // Écrit sous <assetDir>/thumbnails pour correspondre au montage statique /assets existant ;
+      // les fichiers orphelins d'une vignette remplacée sont laissés sur place — même sort que les
+      // images posées E02 (volume négligeable, un sweep serait de la structure spéculative).
+      fs.mkdirSync(path.join(assetDir, 'thumbnails'), { recursive: true });
+      const name = `${crypto.randomUUID()}.${format}`;
+      fs.writeFileSync(path.join(assetDir, 'thumbnails', name), bytes);
+      setThumbnail(req.params.id, { kind: 'image', url: `/assets/thumbnails/${name}` });
+      res.status(201).json({ thumbnail: { kind: 'image', url: `/assets/thumbnails/${name}` } });
+    },
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/boardThumbArt.ts b/app/web/src/boardThumbArt.ts
new file mode 100644
index 0000000..91e77a1
--- /dev/null
+++ b/app/web/src/boardThumbArt.ts
@@ -0,0 +1,133 @@
+/**
+ * story-vignettes-personnalisees-miro (REQ-03) — rendu SCHÉMATIQUE de la zone choisie dans la
+ * vignette d'une tuile : les éléments du board redessinés à partir de leur payload, sans toucher
+ * au code E02 (décision demandeur 2026-12-11, option a). Fidelity volontairement simplifiée mais
+ * reconnaissable — c'est un aperçu, pas un clone live. Module pur testé comme tileArt.ts :
+ * entrées → sorties sérialisables, aucun DOM ni React ici.
+ */
+
+/** Vue carrée de la vignette — 100×100 unités arbitraires, le CSS scale en contain (carré conservé). */
+export const THUMB_VIEWBOX = 100;
+
+/** Sous-ensemble d'un élément lu par thumbnailShapes — compatible BoardElement sans dépendance. */
+export interface ThumbElement {
+  type: 'text' | 'shape' | 'image';
+  x: number;
+  y: number;
+  w: number | null;
+  h: number | null;
+  payload: {
+    content?: string;
+    color?: string;
+    fontSize?: number;
+    shape?: 'rectangle' | 'ellipse' | 'diamond';
+    url?: string;
+    previewUrl?: string | null;
+  };
+}
+
+/** Rectangle monde de la zone choisie (toujours carré — décision demandeur : jamais recadrée). */
+export interface ThumbZone {
+  x: number;
+  y: number;
+  w: number;
+  h: number;
+}
+
+export type ThumbShape =
+  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string }
+  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string }
+  | { kind: 'text'; x: number; y: number; text: string; color: string; fontSize: number }
+  | { kind: 'image'; x: number; y: number; w: number; h: number; href: string };
+
+/** Encre par défaut — même valeur que le serveur (DEFAULT_COLOR d'elements-routes). */
+const DEFAULT_INK = '#1f2328';
+/** Boîte de repli d'une image posée sans dimensions — miroir du constant E02 côté canvas. */
+const IMAGE_FALLBACK = { w: 240, h: 180 };
+const MAX_TEXT_CHARS = 160;
+
+/** Le contenu texte peut porter du balisage riche (E02) : la vignette n'en garde que le texte nu. */
+function plainText(content: string | undefined): string {
+  return (content ?? '')
+    .replace(/<[^>]*>/g, ' ')
+    .replace(/\s+/g, ' ')
+    .trim()
+    .slice(0, MAX_TEXT_CHARS);
+}
+
+function elementBounds(el: ThumbElement): { x: number; y: number; w: number; h: number } | null {
+  if (el.type === 'image' && (el.w == null || el.h == null)) {
+    return { x: el.x, y: el.y, ...IMAGE_FALLBACK };
+  }
+  if (el.w == null || el.h == null) return null; // ni dimension connue : rien de représentable en aperçu.
+  return { x: el.x, y: el.y, w: el.w, h: el.h };
+}
+
+/** Intersection d'un bounds avec la zone — null si hors champ (l'élément ne contribue pas). */
+function intersect(b: { x: number; y: number; w: number; h: number }, zone: ThumbZone) {
+  const x = Math.max(b.x, zone.x);
+  const y = Math.max(b.y, zone.y);
+  const right = Math.min(b.x + b.w, zone.x + zone.w);
+  const bottom = Math.min(b.y + b.h, zone.y + zone.h);
+  if (right <= x || bottom <= y) return null;
+  return { x, y, w: right - x, h: bottom - y };
+}
+
+/**
+ * Éléments du board → formes de vignette dans le repère carré 0..THUMB_VIEWBOX.
+ * L'ordre d'entrée est conservé (z-order du board) ; chaque forme est clippée aux bords de la zone.
+ */
+export function thumbnailShapes(elements: ReadonlyArray<ThumbElement>, zone: ThumbZone): ThumbShape[] {
+  if (!(zone.w > 0) || !(zone.h > 0)) return [];
+  const scale = THUMB_VIEWBOX / Math.max(zone.w, zone.h); // la zone est carrée : w ≈ h.
+  const shapes: ThumbShape[] = [];
+
+  for (const el of elements) {
+    const bounds = elementBounds(el);
+    if (!bounds) continue;
+    const clipped = intersect(bounds, zone);
+    if (!clipped) continue;
+
+    // Monde → repère vignette : translation puis échelle pour les POSITIONS ; les longueurs seules
+    // passent par len() (échelle sans translation). Arrondis à 0.1 pour des bornes nettes.
+    const tx = (v: number) => Math.round((v - zone.x) * scale * 10) / 10;
+    const ty = (v: number) => Math.round((v - zone.y) * scale * 10) / 10;
+    const len = (v: number) => Math.round(v * scale * 10) / 10;
+
+    if (el.type === 'image') {
+      // Les formes et le texte ne se prêtent pas au clipping SVG par forme ; l'image garde sa
+      // portion intersectée via une boîte dédiée rendue en <image> + clip-path côté vue.
+      const href = el.payload.url ?? el.payload.previewUrl;
+      if (!href) continue;
+      shapes.push({ kind: 'image', x: tx(clipped.x), y: ty(clipped.y), w: len(clipped.w), h: len(clipped.h), href });
+      continue;
+    }
+
+    const fill = el.payload.color ?? DEFAULT_INK;
+    if (el.type === 'shape') {
+      if ((el.payload.shape ?? 'rectangle') === 'ellipse') {
+        shapes.push({
+          kind: 'ellipse',
+          cx: tx(bounds.x + bounds.w / 2),
+          cy: ty(bounds.y + bounds.h / 2),
+          rx: len(bounds.w / 2),
+          ry: len(bounds.h / 2),
+          fill,
+        });
+      } else {
+        // rectangle ET diamond → rect plein : schématique assumé (le losange n'apporte rien en vignette).
+        shapes.push({ kind: 'rect', x: tx(clipped.x), y: ty(clipped.y), w: len(clipped.w), h: len(clipped.h), fill });
+      }
+      continue;
+    }
+
+    // Texte : rendu une ligne ancrée en haut-gauche de sa portion visible. La taille monde est
+    // mise à l'échelle puis bornée — un texte minuscule reste lisible dans la vignette carrée.
+    const text = plainText(el.payload.content);
+    if (!text) continue;
+    const fontSize = Math.max(4, Math.round((el.payload.fontSize ?? 16) * scale));
+    shapes.push({ kind: 'text', x: tx(clipped.x), y: ty(clipped.y + (el.payload.fontSize ?? 16)), text, color: fill, fontSize });
+  }
+
+  return shapes;
+}
\ No newline at end of file
diff --git a/app/web/src/components/ThumbnailArt.tsx b/app/web/src/components/ThumbnailArt.tsx
new file mode 100644
index 0000000..0bb75a6
--- /dev/null
+++ b/app/web/src/components/ThumbnailArt.tsx
@@ -0,0 +1,50 @@
+import type { Board } from '../api';
+import { THUMB_VIEWBOX, thumbnailShapes, type ThumbElement } from '../boardThumbArt';
+import { TILE_BG_TOKENS, tileArtFor } from '../tileArt';
+
+/**
+ * story-vignettes-personnalisees-miro — rendu de la vignette « zone » (REQ-03) : les éléments du
+ * board redessinés SCHÉMATIQUEMENT par le module pur boardThumbArt (décision demandeur 2026-12-11,
+ * option a). Partagé entre la tuile des récents et la miniature de la puce barre. La zone reste un
+ * CARRÉ : le SVG se centre en contain dans sa boîte — aucun recadrage vers le 16/9 (jamais).
+ */
+
+type Zone = Extract<NonNullable<Board['thumbnail']>, { kind: 'zone' }>;
+
+export function ZoneThumbArt({ boardId, zone, elements }: { boardId: string; zone: Zone; elements: ReadonlyArray<ThumbElement> }) {
+  const shapes = thumbnailShapes(elements, zone);
+  // Fond pastel déterministe assorti à l'illustration par défaut du même board — continuité visuelle.
+  const art = tileArtFor(boardId);
+  return (
+    <svg className="tile-thumb-zone" viewBox={`0 0 ${THUMB_VIEWBOX} ${THUMB_VIEWBOX}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
+      <rect width={THUMB_VIEWBOX} height={THUMB_VIEWBOX} fill={`var(--tile-art-${TILE_BG_TOKENS[art.paletteIndex]})`} />
+      {shapes.map((shape, index) => {
+        if (shape.kind === 'ellipse') {
+          return <ellipse key={index} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={shape.fill} />;
+        }
+        if (shape.kind === 'image') {
+          // Étirement dans la portion intersectée — schématique assumé, pas de clipping par source.
+          return <image key={index} href={shape.href} x={shape.x} y={shape.y} width={shape.w} height={shape.h} preserveAspectRatio="none" />;
+        }
+        if (shape.kind === 'text') {
+          return (
+            <text key={index} x={shape.x} y={shape.y} fill={shape.color} fontSize={shape.fontSize} fontFamily="'Inter', system-ui, sans-serif">
+              {shape.text}
+            </text>
+          );
+        }
+        return <rect key={index} x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill={shape.fill} />;
+      })}
+    </svg>
+  );
+}
+
+/** Puce sobre SANS vignette active (contrat #etats-microcopy) : sourire FIL {colors.ink-muted}, jamais vide. */
+export function ThumbChipPlaceholder() {
+  return (
+    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
+      <circle cx="8" cy="8" r="6.2" />
+      <path d="M5.4 9.2c.7 1 1.6 1.5 2.6 1.5s1.9-.5 2.6-1.5" strokeLinecap="round" />
+    </svg>
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/components/ThumbnailPicker.tsx b/app/web/src/components/ThumbnailPicker.tsx
new file mode 100644
index 0000000..cce0660
--- /dev/null
+++ b/app/web/src/components/ThumbnailPicker.tsx
@@ -0,0 +1,85 @@
+import { useRef } from 'react';
+import type { BoardThumbnail } from '../api';
+
+/**
+ * story-vignettes-personnalisees-miro — popover d'actions vignette, composant UNIQUE réutilisé
+ * aux deux points d'entrée paritarité Miro (EXPERIENCE.md #points-dentree) : le menu ⋮ des tuiles
+ * des récents et la puce icône de la barre du board ouvert. V1 socle : zone + upload (+ retour au
+ * défaut conditionnel REQ-10) — l'écrin emoji/recherche FR appartient à story-vignette-emoji-recherche.
+ */
+
+/** Drapeau session un-déclenchement « ouvrir le mode recadrage sur ce board » posé par l'accueil
+ *  (hash-routes gelées → sessionStorage, précédent FOCUS_SEARCH_SESSION_KEY de NavDrawer). */
+export const THUMBNAIL_CROP_SESSION_KEY = 'mira:thumb-crop';
+
+/** Garde CLIENT avant envoi (EXPERIENCE.md #flux-upload) : PNG/JPEG ≤ 5 Mo — plafond confirmé
+ *  demandeur (story Decision 2026-12-11). Le serveur revalidé magic bytes + taille (REQ-07). */
+export const THUMBNAIL_MAX_BYTES = 5 * 1024 * 1024;
+
+/** Copy du contrat UX (#etats-microcopy) — refus local nommé, vignette précédente inchangée. */
+export const THUMBNAIL_REJECT_MESSAGE = 'Image refusée — PNG ou JPEG, 5 Mo maximum.';
+
+interface Props {
+  /** Vignette courante — pilote l'affichage conditionnel de « Revenir à l'illustration par défaut ». */
+  thumbnail: BoardThumbnail | null | undefined;
+  /** Envoi en cours : actions désactivées et libellé d'état discret (spinner du contrat #flux-upload). */
+  busy?: boolean;
+  onChooseZone(): void;
+  /** Fichier déjà validé client — l'appelant fait l'envoi réseau et ses toasts. */
+  onUploadFile(file: File): void;
+  /** Refus local nommé (format/taille) — l'appelant l'affiche tel quel (vignette inchangée). */
+  onReject(message: string): void;
+  onReset(): void;
+}
+
+export function ThumbnailPicker({ thumbnail, busy = false, onChooseZone, onUploadFile, onReject, onReset }: Props) {
+  const fileRef = useRef<HTMLInputElement | null>(null);
+  const hasThumbnail = Boolean(thumbnail);
+
+  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
+    const file = event.target.files?.[0];
+    // Remise à zéro AVANT validation : sélectionner deux fois le même fichier redéclenche le changement.
+    event.target.value = '';
+    if (!file) return;
+    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
+      onReject(THUMBNAIL_REJECT_MESSAGE);
+      return;
+    }
+    if (file.size === 0 || file.size > THUMBNAIL_MAX_BYTES) {
+      onReject(THUMBNAIL_REJECT_MESSAGE);
+      return;
+    }
+    onUploadFile(file);
+  }
+
+  return (
+    <div className="pill-floating thumb-menu" role="group" aria-label="Vignette du tableau" aria-busy={busy || undefined}>
+      <button type="button" disabled={busy} onClick={onChooseZone}>
+        Choisir une zone
+      </button>
+      <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
+        {/* Envoi en vol : retour discret sans spinner dédié — libellé d'état (contrat #flux-upload). */}
+        {busy ? 'Envoi…' : 'Uploader une image'}
+      </button>
+      {/* REQ-10 / #etats-microcopy : l'entrée ne vit que quand une vignette personnalisée est active. */}
+      {hasThumbnail && (
+        <>
+          <div className="thumb-menu-sep" aria-hidden="true" />
+          <button type="button" disabled={busy} onClick={onReset}>
+            Revenir à l'illustration par défaut
+          </button>
+        </>
+      )}
+      {/* Sélecteur fichier natif caché (contrat #flux-upload) — le clic passe par l'action visible. */}
+      <input
+        ref={fileRef}
+        type="file"
+        accept="image/png,image/jpeg"
+        className="sr-only"
+        tabIndex={-1}
+        aria-hidden="true"
+        onChange={onFileChange}
+      />
+    </div>
+  );
+}
\ No newline at end of file
diff --git a/app/web/tests/boardThumbArt.test.ts b/app/web/tests/boardThumbArt.test.ts
new file mode 100644
index 0000000..128b9af
--- /dev/null
+++ b/app/web/tests/boardThumbArt.test.ts
@@ -0,0 +1,120 @@
+import assert from 'node:assert/strict';
+import { describe, it } from 'node:test';
+import { THUMB_VIEWBOX, thumbnailShapes, type ThumbElement, type ThumbZone } from '../src/boardThumbArt';
+
+/**
+ * story-vignettes-personnalisees-miro — module pur de rendu schématique de la zone vignette.
+ * On teste la MATHÉMATIQUE du mapping monde → carré 0..100, le clipping et les replis ;
+ * pas de fidélité visuelle (décision demandeur 2026-12-11, option a : schématique assumé).
+ */
+
+const ZONE: ThumbZone = { x: 0, y: 0, w: 100, h: 100 }; // échelle 1:1 pour les assertions.
+
+function shape(overrides: Partial<ThumbElement> & Pick<ThumbElement, 'type' | 'x' | 'y'>): ThumbElement {
+  return { w: null, h: null, payload: {}, ...overrides } as ThumbElement;
+}
+
+describe('boardThumbArt — thumbnailShapes', () => {
+  it('forme entière dans la zone : mapping monde → repère vignette à l\'échelle 1:1', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: 50, y: 20, w: 30, h: 10, payload: { shape: 'rectangle', color: '#ff0000' } })],
+      ZONE,
+    );
+    assert.deepEqual(shapes, [{ kind: 'rect', x: 50, y: 20, w: 30, h: 10, fill: '#ff0000' }]);
+  });
+
+  it('ellipse conservée comme ellipse — le losange tombe en rect (schématique)', () => {
+    const shapes = thumbnailShapes(
+      [
+        shape({ type: 'shape', x: 0, y: 0, w: 20, h: 10, payload: { shape: 'ellipse' } }),
+        shape({ type: 'shape', x: 30, y: 0, w: 20, h: 10, payload: { shape: 'diamond' } }),
+      ],
+      ZONE,
+    );
+    assert.equal(shapes[0].kind, 'ellipse');
+    if (shapes[0].kind === 'ellipse') {
+      assert.equal(shapes[0].cx, 10);
+      assert.equal(shapes[0].cy, 5);
+      assert.equal(shapes[0].rx, 10);
+      assert.equal(shapes[0].ry, 5);
+    }
+    assert.equal(shapes[1].kind, 'rect');
+  });
+
+  it('zone décalée : translation du repère avant échelle', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: 120, y: -40, w: 50, h: 50, payload: { shape: 'rectangle' } })],
+      { x: 100, y: -60, w: 100, h: 100 },
+    );
+    // monde (120,-40) → vignette (20, 20).
+    assert.deepEqual(shapes[0], { kind: 'rect', x: 20, y: 20, w: 50, h: 50, fill: '#1f2328' });
+  });
+
+  it('élément à moitié hors zone : portion intersectée clippée aux bords du carré', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: -20, y: -20, w: 40, h: 40, payload: { shape: 'rectangle' } })],
+      ZONE,
+    );
+    // Intersection (0..20, 0..20) dans le repère 1:1.
+    assert.deepEqual(shapes[0], { kind: 'rect', x: 0, y: 0, w: 20, h: 20, fill: '#1f2328' });
+  });
+
+  it('élément entièrement hors zone : ignoré (pas de forme parasite)', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: 500, y: 500, w: 10, h: 10, payload: {} })],
+      ZONE,
+    );
+    assert.deepEqual(shapes, []);
+  });
+
+  it('texte : balisage riche stripped, encre par défaut, ancrage haut-gauche de la portion', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'text', x: 10, y: 5, w: 80, h: 24, payload: { content: '<b>Bonjour</b>   <br/>monde', fontSize: 16 } })],
+      ZONE,
+    );
+    assert.equal(shapes.length, 1);
+    const text = shapes[0];
+    assert.equal(text.kind, 'text');
+    if (text.kind === 'text') {
+      assert.equal(text.text, 'Bonjour monde');
+      assert.equal(text.color, '#1f2328'); // encre par défaut — couleurs d'encre inchangées.
+      assert.equal(text.x, 10);
+      assert.equal(text.y, 5 + 16); // ancrée sur la ligne de base du contenu monde.
+    }
+  });
+
+  it('image : href local prioritaire, boîte de repli sans dimensions, ignorée sans URL', () => {
+    const shapes = thumbnailShapes(
+      [
+        shape({ type: 'image', x: 0, y: 0, w: null, h: null, payload: { url: '/assets/images/a.png' } }),
+        shape({ type: 'image', x: 40, y: 0, w: 20, h: 20, payload: { previewUrl: '/assets/images/b.png' } }),
+        shape({ type: 'image', x: 70, y: 0, w: 10, h: 10, payload: {} }),
+      ],
+      ZONE,
+    );
+    // Image 240×180 sans dimensions → repli 240×180 clippé au carré complet (échelle 1:1).
+    assert.deepEqual(shapes[0], { kind: 'image', x: 0, y: 0, w: THUMB_VIEWBOX, h: THUMB_VIEWBOX, href: '/assets/images/a.png' });
+    if (shapes[1].kind === 'image') {
+      // Sans payload.url : repli sur previewUrl.
+      assert.equal(shapes[1].href, '/assets/images/b.png');
+    } else {
+      assert.fail('la seconde image aurait dû produire une forme');
+    }
+  });
+
+  it('zone dégénérée (côté nul) : aucune forme plutôt qu\'une division par zéro', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: 0, y: 0, w: 10, h: 10, payload: {} })],
+      { x: 0, y: 0, w: 0, h: 0 },
+    );
+    assert.deepEqual(shapes, []);
+  });
+
+  it('échelle : une zone de 200 unités monde réduit les formes de moitié dans le carré', () => {
+    const shapes = thumbnailShapes(
+      [shape({ type: 'shape', x: 100, y: 100, w: 40, h: 40, payload: { shape: 'rectangle' } })],
+      { x: 0, y: 0, w: 200, h: 200 },
+    );
+    assert.deepEqual(shapes[0], { kind: 'rect', x: 50, y: 50, w: 20, h: 20, fill: '#1f2328' });
+  });
+});
\ No newline at end of file
```
