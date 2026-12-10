# Prompt — revue quick · story S6 « barre d'actions contextuelle » (bmad-build step-04)

> ⚠️ v2 — régénéré après le constat ADV-1 : la v1 embarquait un diff corrompu pour le nouveau composant.
> Cette version reflète l'arbre **post-patch** de triage ; toutes les pièces référencées sont incluses en fin de fichier.

---

Read the plan file below (`## FICHIER: _bmad-output/epic-refonte-ux-mira/tickets/story-la-barre-d-actions-s-ancre-pres-de-la-selection-et-agit-au-g-plan.md`) — the plan holding the acceptance criteria and intent (its Review Triage Log already carries the v1 findings and their verdicts) — and the files its frontmatter `context:` lists (embedded below). There are no agent instruction files (`AGENTS.md`, `CLAUDE.md` or equivalents) at the repository root nor in any directory this diff touches. Then read the unified diff included below (`## FICHIER: s6-diff-review-patched.diff`) — it is the change under review (patched tree).

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.

## FICHIER: s6-diff-review-patched.diff (diff unifié depuis le baseline af1eef7, arbre post-patch, fichier non suivi inclus)
```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 46edf68..b6bdf6c 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -452,3 +452,84 @@ re-layout aux bornes ; suite `npm test` ZOM/PAN + cadrages S5 verte.
 | Ajuster | Cadre l'englobante de tous les éléments avec marge, même contenu déjà visible ; désactivé board vide (ZOOM-4) |
 | Sélection | Union des boîtes sélectionnées cadrée ; désactivé sans sélection (ZOOM-5) |
 | Gestes | Molette/pan/marquee inchangés — suite de tests verte (ZOOM-6, INV-1) |
+
+---
+
+# Story S6 — Barre d'actions contextuelle ancrée sur la sélection (REQ-15, REQ-16)
+
+Les calculs d'ancrage et les plans d'action groupe sont couverts automatiquement par
+`web/tests/selection.test.ts` (`planActionBarPlacement`, `planBulkAction`, `commitBulkAction`) ;
+ce document couvre le rendu réel dans un navigateur.
+
+## Prérequis
+
+```bash
+cd app && npm install && npm run build && npm start   # http://localhost:3000
+# Deux navigateurs/comptes (ou sessions privé/non privé) pour les cas verrou protégé autrui.
+```
+
+## BAR-1 — Barre mono ancrée près de l'élément (REQ-15, INV-1)
+
+1. Poser un texte et une forme ; cliquer sur un élément : la barre apparaît **au-dessus** de sa boîte
+   écran, centrée horizontalement sur lui, entièrement dans le canvas — plus d'ancrage figé sous le topbar ;
+2. Sélectionner un élément posé tout en haut du plan (en paner pour le monter) : place au-dessus
+   insuffisante → la barre passe **en dessous** de la boîte ;
+3. Zoom molette, pan Espace+drag, cadrages du widget zoom pendant qu'un élément est sélectionné :
+   la barre suit **sans dérive ni re-layout** (peinture directe — check « Fluidité » plus haut) ;
+4. Cliquer-glisser un élément vers les bords gauche/droit de la fenêtre : la barre reste entièrement
+   visible (bornes latérales clampées).
+
+## BAR-2 — Repositionnement sous drag de la sélection
+
+Cliquer-glisser plusieurs éléments sélectionnés : la barre suit l'union des boîtes écran pendant le
+geste et se repositionne au relâcher, sans saut à la fin du drag.
+
+## BAR-3 — Repli pastille ⋯ sur manque de place réel (REQ-15)
+
+1. Réduire fortement la fenêtre (ou poser une sélection très large d'éléments avec libellés de verrous)
+   jusqu'à ce que la barre pleine ne tienne plus horizontalement : elle se replie en **pastille ronde « ⋯ »**
+   ancrée au même point ;
+2. Cliquer la pastille : la barre complète se déplie, recentrée et clampée comme BAR-1 — sur un
+   conteneur plus étroit que la barre, ses extrémités peuvent déborder jusqu'au redimensionnement
+   (le dépliage explicite prime sur le confinement ; revue quick S6 ADV-7) ;
+3. Changer de sélection : l'évaluation du repli se refait (pas de breakpoint fixe — c'est la place
+   réelle qui decide).
+
+## BAR-4 — Couleur au groupe (REQ-16)
+
+1. Marquee sur ≥ 2 textes/formes **déverrouillés** (+ une image pour le cas mixte) : la barre groupée
+   affiche les swatches ; un swatch n'est « actif » que si **toutes** les cibles partagent cette couleur ;
+2. Cliquer une couleur : chaque cible éligible est patchée (visuel mis à jour), **l'image n'est pas teintée** ;
+3. Ajouter un élément verrouillé à la sélection avant l'action : au clic, toast nommé agrégé
+   (« Élément(s) verrouillé(s) par … — laissé(s) intact(s)… »), les autres éléments se teintent, le
+   verrouillé reste tel quel — jamais d'échec muet.
+
+## BAR-5 — Verrous et suppression au groupe (REQ-16, INV-2)
+
+Avec deux comptes (Alice et Bob) sur un même board :
+
+1. Alice protège un de ses éléments ; Bob marque une sélection qui l'inclut + d'autres éléments libres ;
+2. « 🛡 Protéger » puis « 🔒 Verrouiller » au groupe depuis la barre : les protégés autrui restent **intacts**,
+   toast nommé agrégé nommant Alice, le reste de la sélection suit d'un seul geste ;
+3. « Supprimer » au groupe : mêmes laissés intacts ; les autres sont supprimés — si un refus serveur
+   intervient en cours de séquence (hors ligne par exemple), toast du refus **tel quel**, les cibles
+   suivantes ne sont pas tentées, l'affichage se realigne (refreshElements) ;
+4. « Lever le verrou » au groupe : lève les verrous simples (réversibles par tous) et les propres
+   protections, laisse intacts les protégés autrui avec toast nommé.
+
+## BAR-6 — Comportements mono E02 préservés (INV-1, INV-2)
+
+Rejouer sans régression sur une sélection unitaire : levier de verrou simple (« Lever le verrou »),
+suppression danger, refus du protégé autrui nommé en infobulle + bouton Supprimer désactivé ;
+**Suppr clavier ne supprime que la sélection mono-élément exacte** (multi ≥ 2 : aucune action) ;
+annonce lecteurs d'écran « N éléments sélectionnés » toujours présente (région sr-only permanente).
+
+## Résultat attendu récapitulatif (S6)
+
+| Case | Attendu |
+|---|---|
+| Ancrage | Barre au-dessus de la sélection, dessous si near-edge, centrée et clampée dans le canvas ; suit zoom/pan/drag sans dérive ni re-layout (BAR-1, BAR-2) |
+| Repli ⋯ | Pastille ronde sur manque de place réel, dépliage au clic, réévalué à chaque sélection (BAR-3) |
+| Couleur groupe | Textes/formes déverrouillés teints d'un geste ; image exclue ; actif seulement si toutes les cibles partagent la couleur (BAR-4) |
+| Verrous groupe | Protégés autrui intacts + toast nommé agrégé ; refus mid-séquence → arrêt, toast tel quel, realignement (BAR-5, INV-2) |
+| Mono préservé | Leviers verrous, danger, refus nommés, Suppr clavier mono exact — comportements E02 inchangés (BAR-6, INV-1) |
diff --git a/app/web/src/selection.ts b/app/web/src/selection.ts
index 64b2b30..a066252 100644
--- a/app/web/src/selection.ts
+++ b/app/web/src/selection.ts
@@ -174,3 +174,169 @@ export function planGroupDrag(elements: ReadonlyArray<DragPlanSource>, selectedI
       : null;
   return { moving, lockNote };
 }
+
+// ---------- S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection ----------
+
+/** Écart vertical entre la boîte écran de la sélection et la barre / la pastille ⋯ (px écran). */
+export const ACTION_BAR_GAP_PX = 8;
+
+/** Marge de confinement horizontale : la barre reste entièrement dans le conteneur (matrice REQ-15
+ *  « entièrement visible dans le canvas, bornes clampées »). */
+const PLACEMENT_EDGE_PAD_PX = 8;
+
+/** Dimensions supposées de la pastille repliée « ⋯ » — à garder synchronisées avec le CSS
+ *  `.element-actionbar.action-pill` (le pur doit predire le rendu réel, pas l'inverse). */
+export const COLLAPSED_ACTION_BAR_SIZE = { width: 36, height: 36 };
+
+/** Rendu du planner d'ancrage : côté vertical ('above' par défaut, 'below' si la place au-dessus
+ *  manque), centre horizontal clampé dans le conteneur (CSS left + translateX(-50%)), top de la
+ *  barre une fois l'écart appliqué, et repli en pastille ⋯ quand la barre pleine ne tient pas
+ *  horizontalement entre les bords au placement clampé (décision d'intention 2026-12-10 —
+ *  le manque de place réel est LE signal de repli, pas un breakpoint fixe). */
+export interface ActionBarPlan {
+  placement: 'above' | 'below';
+  centerX: number;
+  top: number;
+  collapsed: boolean;
+}
+
+/** Bornes sûres : si l'intervalle s'inverse (conteneur plus étroit que la barre), repli sur le milieu. */
+function clampCenter(center: number, min: number, max: number): number {
+  if (max < min) return (min + max) / 2;
+  return Math.min(Math.max(center, min), max);
+}
+
+/** Ancrage pur de la barre d'actions sur l'union des boîtes écran de la sélection.
+ *  Coordonnées écran relatives au conteneur ; le planner ne connaît ni DOM ni viewport —
+ *  la vue projette (elementWorldBox → toScreen) et peint le résultat en mutation directe. */
+export function planActionBarPlacement(
+  unionScreenRect: Rect,
+  containerSize: { width: number; height: number },
+  barSize: { width: number; height: number },
+): ActionBarPlan {
+  // Repli dynamique : la barre pleine ne tient pas horizontalement entre les bords du conteneur.
+  const collapsed = barSize.width + 2 * PLACEMENT_EDGE_PAD_PX > containerSize.width;
+  const effectiveW = collapsed ? COLLAPSED_ACTION_BAR_SIZE.width : barSize.width;
+  const effectiveH = collapsed ? COLLAPSED_ACTION_BAR_SIZE.height : barSize.height;
+
+  // Near-edge haut : la place au-dessus est insuffisante → la barre passe EN DESSOUS de la boîte.
+  const placement: 'above' | 'below' = unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH >= 0 ? 'above' : 'below';
+  let top = placement === 'above'
+    ? unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH
+    : unionScreenRect.y + unionScreenRect.h + ACTION_BAR_GAP_PX;
+  // Garde verticale (revue S6 EDGE-2) : une sélection haute ET grande peut déborder aussi en dessous —
+  // le `top` est borné pour que la barre reste ENTIÈREMENT dans le conteneur (REQ-15), au prix d'un
+  // chevauchement visuel de la boîte en cas extrême plutôt qu'un clippage par overflow:hidden.
+  top = Math.min(Math.max(top, PLACEMENT_EDGE_PAD_PX), containerSize.height - PLACEMENT_EDGE_PAD_PX - effectiveH);
+
+  const centerX = clampCenter(
+    unionScreenRect.x + unionScreenRect.w / 2,
+    PLACEMENT_EDGE_PAD_PX + effectiveW / 2,
+    containerSize.width - PLACEMENT_EDGE_PAD_PX - effectiveW / 2,
+  );
+  return { placement, centerX, top, collapsed };
+}
+
+/** Nature de l'action groupe exécutée depuis la barre contextuelle (S6). */
+export type BulkActionKind = 'color' | 'lockSimple' | 'lockProtected' | 'unlock' | 'delete';
+
+/** Élément source du planner d'action groupe — structurel, même sort que DragPlanSource. */
+export interface BulkPlanSource extends ElementLike {
+  /** 'text' | 'shape' | 'image' : la couleur ne cible que textes et formes (pas de payload color image). */
+  type: string;
+  lockLevel?: string;
+  lockedBy?: string | null;
+}
+
+export interface BulkActionPlan {
+  /** Ids éligibles, dans l'ordre d'exécution séquentiel « premier refus → arrêt » (politique Q1a). */
+  targets: string[];
+  /** Toast nommé agrégé des éléments laissés intacts — null quand tout suit (calque planGroupDrag :
+   *  émis une fois, jamais par élément). */
+  lockNote: string | null;
+}
+
+/** Élément protégé posé par un AUTRE membre : refus serveur garanti (refusesProtected côté serveur)
+ *  — jamais ciblé par aucune action groupe (INV-2). Un verrou simple, ou le propre protégé du
+ *  poseur courant, reste modifiable (« réversible par tous », E02 préservé). */
+function isForeignProtected(element: BulkPlanSource, pseudo: string | null): boolean {
+  return element.lockLevel === 'protected' && element.lockedBy !== pseudo;
+}
+
+/** Planner d'action groupe calqué sur planGroupDrag : partition éligibles / laissés intacts.
+ *  - color : textes/formes DÉVERROUILLÉS seulement (images exclues en silence — pas de payload
+ *    color ; verrous cités au toast nommé, même doctrine que le mono E02 où les swatches se
+ *    désactivent dès qu'un verrou est posé) ;
+ *  - lockSimple / lockProtected / unlock / delete : tout sauf protégé autrui — le serveur refuse
+ *    déjà ces PATCH/DELETE (refusesProtected), le repli « — » agrège les poseurs anonymes. */
+export function planBulkAction(
+  elements: ReadonlyArray<BulkPlanSource>,
+  selectedIds: ReadonlySet<string>,
+  action: BulkActionKind,
+  pseudo: string | null,
+): BulkActionPlan {
+  const targets: string[] = [];
+  const owners = new Set<string>();
+  for (const element of elements) {
+    if (!selectedIds.has(element.id)) continue;
+    let eligible: boolean;
+    switch (action) {
+      case 'color':
+        eligible = (element.type === 'text' || element.type === 'shape') && (element.lockLevel ?? 'none') === 'none';
+        if (!eligible && element.lockLevel !== undefined && element.lockLevel !== 'none' && (element.type === 'text' || element.type === 'shape')) {
+          owners.add(element.lockedBy ?? '—'); // texte/forme verrouillé laissé intact → nommé au toast
+        }
+        break; // image non ciblée : exclusion silencieuse (aucun payload color), jamais citée.
+      default:
+        eligible = !isForeignProtected(element, pseudo);
+        if (!eligible) owners.add(element.lockedBy ?? '—');
+    }
+    if (eligible) targets.push(element.id);
+  }
+  // Formulation neutre sur la suite (revue S6 ADV-4/EDGE-1) : aucune affirmation « le reste suit » —
+  // une sélection entièrement protégée autrui produit des cibles vides et un toast mensonger.
+  // Le toast nommé reste émis dès qu'un verrou est laissé intact : jamais d'échec muet (INV-2).
+  const lockNote =
+    owners.size > 0
+      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) intact(s).`
+      : null;
+  return { targets, lockNote };
+}
+
+/** État actif d'un swatch en mode groupe (revue S6 VG-1) : l'anneau ne s'affiche que s'il existe au
+ *  moins une cible couleur ET toutes les cibles la partagent — dérivation extraite du composant vers
+ *  le harnais pur (precedent planGroupDrag extrait « pour la politique sans couverture », revue VG-3). */
+export function swatchColorActive(
+  targets: ReadonlyArray<string>,
+  elements: ReadonlyArray<ElementLike & { payload?: { color?: unknown } }>,
+  color: string,
+): boolean {
+  if (targets.length === 0) return false;
+  const byId = new Map(elements.map((element) => [element.id, element]));
+  return targets.every((id) => byId.get(id)?.payload?.color === color);
+}
+
+/** Résultat du commit groupe : `ok` seulement si toutes les cibles ont réussi ; `done` = nombre
+ *  effectivement persisté avant l'arrêt éventuel. */
+export interface BulkCommitResult {
+  ok: boolean;
+  done: number;
+}
+
+/** Exécuteur séquentiel « premier refus → arrêt » des actions groupe (calque commitGroupDrag —
+ *  politique Q1a actée 2026-12-09, reprise sans innovation pour S6) : un appel par cible ; au premier
+ *  refus (retour false — toast serveur déjà émis par la vue), les cibles suivantes NE sont pas
+ *  tentées. Persistance partielle assumée ; refreshElements() realigne l'affichage (INV-2 /
+ *  matrice « Refus mid-séquence »). Pur vis-à-vis du réseau : testable hors DOM. */
+export async function commitBulkAction(
+  targets: ReadonlyArray<string>,
+  apply: (id: string) => Promise<boolean>,
+): Promise<BulkCommitResult> {
+  let done = 0;
+  for (const id of targets) {
+    const ok = await apply(id);
+    if (!ok) return { ok: false, done };
+    done += 1;
+  }
+  return { ok: true, done: targets.length };
+}
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index ec1e5d3..637cd3f 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -73,7 +73,6 @@
    stories S2–S9 de l'épopée (pilule titre, tool-rail, zoom…) réutiliseront cette classe. */
 .pill-floating,
 .element-actionbar,
-.selection-count,
 .toast {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
@@ -639,13 +638,13 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   cursor: crosshair;
 }
 
-/* Barre d'actions flottante de l'élément sélectionné (couleurs, verrous, suppression).
-   Juste sous le topbar (haute ~46 px) ; habillage pill-floating via la primitive commune. */
+/* Barre d'actions contextuelle ancrée près de la sélection (S6, REQ-15) : plus d'ancrage figé —
+   left/top sont peints en mutation directe depuis planActionBarPlacement() (planner pur testé :
+   au-dessus par défaut, dessous si near-edge, bornes clampées dans le canvas). Montée dans
+   .canvas-container : coordonnées 1:1 avec la projection écran. */
 .element-actionbar {
   position: absolute;
-  top: 54px;
-  left: 50%;
-  transform: translateX(-50%);
+  transform: translateX(-50%); /* centerX du planner = centre de l'ancre (clampé dans le conteneur) */
   z-index: 40;
   display: flex;
   align-items: center;
@@ -657,6 +656,26 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   color: var(--color-danger);
 }
 
+/* Repli « ⋯ » (S6) : pastille ronde quand la barre pleine ne tient pas horizontalement dans le
+   conteneur au placement clampé — dimensions synchronisées avec COLLAPSED_ACTION_BAR_SIZE côté pur.
+   Clic = déplie la barre complète ancrée au même point. */
+.element-actionbar.action-pill {
+  width: 36px;
+  height: 36px;
+  padding: 0;
+  justify-content: center;
+}
+
+.element-actionbar.action-pill button {
+  background: transparent;
+  border: none;
+  box-shadow: none;
+  font-size: var(--font-size-ui);
+  line-height: 1;
+  width: 100%;
+  height: 100%;
+}
+
 .swatches {
   display: inline-flex;
   gap: 4px;
@@ -679,24 +698,6 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   outline-offset: 2px;
 }
 
-/* Compteur de sélection multi (revue ADV-2) : la barre d'actions reste mono-sélection ;
-   cette pastille garantit qu'un état ≥ 2 éléments n'est jamais sans retour utilisateur.
-   Re-chartée en pilule blanche flottante (primitive commune). */
-.selection-count {
-  position: absolute;
-  /* Sous la bande chrome S3 (~56 px) : le header flottant ne pousse plus le canvas-area,
-     l'ancrage d'origine (top: 12px depuis la barre e02)masquait la pastille sous narrow.
-     Provisoire — S6 l'ancre près de la sélection. */
-  top: 70px;
-  left: 50%;
-  transform: translateX(-50%);
-  z-index: 40;
-  padding: var(--spacing-1) var(--spacing-3);
-  color: var(--color-ink);
-  font-size: var(--font-size-ui-sm);
-  pointer-events: none; /* purement indicatif : ne capture aucun geste canvas */
-}
-
 /* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : pilule
    flottante, texte danger. La variante rouge plein réservée aux refus sera posée par S9
    (états). L'habillage pill-floating vient de la liste commune en tête de feuille. */
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 5700f3f..bb0dee3 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -3,9 +3,23 @@ import { ApiError, api, type BoardElement, type ImageHit } from '../api';
 import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
 import { NavDrawer } from '../components/NavDrawer';
+import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
 import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
 import { ZoomWidget } from '../components/ZoomWidget';
-import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';
+import {
+  boardKeyAction,
+  captureIds,
+  commitBulkAction,
+  commitGroupDrag,
+  normalizeRect,
+  planBulkAction,
+  planGroupDrag,
+  selectAllIds,
+  toggleId,
+  type BulkActionKind,
+  type CommitEntry,
+  type Rect,
+} from '../selection';
 
 interface Props {
   boardId: string;
@@ -17,9 +31,6 @@ interface Props {
 // S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
 // persistant — jamais consommé au posage (REQ-10).
 
-/** Palette texte/forme — Miro-like : encre + six couleurs. */
-const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
-
 /** Image posée sans dimensions connues : boîte par défaut. */
 const IMAGE_FALLBACK = { w: 240, h: 180 };
 const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid
@@ -91,6 +102,12 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
 
   const containerRef = useRef<HTMLDivElement | null>(null);
   const worldRef = useRef<HTMLDivElement | null>(null);
+  /** S6 : handle impératif de la barre d'actions ancrée — repositionnée en peinture directe
+   *  depuis applyViewport() sous wheel/pan/cadrages, sans state par frame. */
+  const actionBarRef = useRef<SelectionActionBarHandle | null>(null);
+  /** S6 (revue ADV-9/EDGE-5) : garde in-flight des actions groupe — un double-clic rapide ne lance
+   *  pas deux séquences concurrentes sur les mêmes ids (precedent renameInFlightRef, revue quick S3). */
+  const bulkInFlightRef = useRef(false);
   const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
   /** Pan actif (bouton central ou Espace maintenu) — logique PAN-1 préservée. */
   const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
@@ -235,6 +252,9 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
       container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
     }
+    // S6 : la barre contextuelle suit le viewport en mutation directe du style (doctrine peinture GPU,
+    // pas de state par frame) — repositionnée sur l'union écran des boîtes monde de la sélection.
+    actionBarRef.current?.reposition();
     setZoomPercent(Math.round(vp.scale * 100));
   }, []);
 
@@ -319,7 +339,10 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     }
   }
 
-  async function deleteAndRemove(id: string) {
+  /** Supprime un élément côté serveur puis localement ; retourne false sur refus serveur
+   *  (toast nommé tel quel + realignement — INV-2). Le booléen alimente la séquence groupe S6
+   *  (« premier refus → arrêt ») sans changer le comportement des appelants mono existants. */
+  async function deleteAndRemove(id: string): Promise<boolean> {
     try {
       await api.deleteElement(id);
       setElements((list) => list.filter((el) => el.id !== id));
@@ -329,9 +352,52 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
         return next;
       });
       if (editingId === id) setEditingId(null);
+      return true;
     } catch (err) {
       showToast(err instanceof Error ? err.message : 'Suppression refusée.');
       await refreshElements();
+      return false;
+    }
+  }
+
+  // ---------- S6 : barre d'actions contextuelle — actions mono et groupe (REQ-15/REQ-16) ----------
+
+  /** Exécute une action sur la sélection multiple : planner pur (cibles + toast nommé agrégé des
+   *  laissés intacts, calque planGroupDrag) puis séquence « premier refus → arrêt » (politique Q1a,
+   *  commitBulkAction). Un refus serveur mid-séquence : toast nommé tel quel (déjà émis par le
+   *  mutateur), cibles suivantes jamais tentées, refreshElements() realigne — jamais d'échec muet. */
+  async function runBulkAction(action: BulkActionKind, color?: string) {
+    if (bulkInFlightRef.current) return; // une seule séquence groupe en vol à la fois
+    const plan = planBulkAction(elements, selectedIds, action, pseudo);
+    // Sans cible : le toast nommé des verrous laissés intacts part seul — jamais muet, et rien ne
+    // viendra l'écraser ensuite (revue ADV-2).
+    if (plan.targets.length === 0) {
+      if (plan.lockNote) showToast(plan.lockNote);
+      return;
+    }
+    bulkInFlightRef.current = true;
+    try {
+      const result = await commitBulkAction(plan.targets, async (id) => {
+        switch (action) {
+          case 'color':
+            return patchAndReplace(id, { payload: { color } });
+          case 'lockSimple':
+            return patchAndReplace(id, { lockLevel: 'simple' });
+          case 'lockProtected':
+            return patchAndReplace(id, { lockLevel: 'protected' });
+          case 'unlock':
+            return patchAndReplace(id, { lockLevel: 'none' });
+          case 'delete':
+            return deleteAndRemove(id);
+        }
+      });
+      // Toast nommé des verrous laissés intacts APRÈS la séquence et seulement si aucune cible n'a
+      // été refusée (revue ADV-2) : en cas de refus mid-séquence, le toast serveur nommant le poseur
+      // reste dans le slot unique — plus important (INV-2), l'intégrité visuelle est realignée par
+      // refreshElements() déjà émis par patchAndReplace/deleteAndRemove.
+      if (result.ok && plan.lockNote) showToast(plan.lockNote);
+    } finally {
+      bulkInFlightRef.current = false;
     }
   }
 
@@ -755,10 +821,31 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     );
   }
 
-  // La barre d'actions E02 ne s'affiche que pour exactement un élément sélectionné.
-  const selected = selectedIds.size === 1 ? (elements.find((el) => selectedIds.has(el.id)) ?? null) : null;
-  // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
-  const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);
+  // ---------- S6 : barre d'actions contextuelle ancrée près de la sélection (REQ-15/REQ-16) ----------
+  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
+  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;
+
+  /** Callbacks mono/groupe de la barre : le groupe passe par le planner pur + séquence « premier
+   *  refus → arrêt » ; le mono conserve exactement les mutateurs E02 (toast nommé, realignement). */
+  const barColor = (color: string) => {
+    if (singleSelected && singleSelected.lockLevel === 'none') void patchAndReplace(singleSelected.id, { payload: { color } });
+    else if (!singleSelected) void runBulkAction('color', color);
+  };
+  const barLock = (level: 'simple' | 'protected') => {
+    if (singleSelected && singleSelected.lockLevel === 'none') void patchAndReplace(singleSelected.id, { lockLevel: level });
+    else if (!singleSelected) void runBulkAction(level === 'simple' ? 'lockSimple' : 'lockProtected');
+  };
+  const barUnlock = () => {
+    if (singleSelected) void patchAndReplace(singleSelected.id, { lockLevel: 'none' });
+    else void runBulkAction('unlock');
+  };
+  const barDelete = () => {
+    if (singleSelected && !(singleSelected.lockLevel === 'protected' && singleSelected.lockedBy !== pseudo)) {
+      void deleteAndRemove(singleSelected.id);
+    } else if (!singleSelected) {
+      void runBulkAction('delete');
+    }
+  };
 
   return (
     <div className="canvas-page">
@@ -868,64 +955,6 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
         onZoomToSelection={zoomToSelection}
       />
 
-      {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
-      {selected && (
-        <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
-          {(selected.type === 'text' || selected.type === 'shape') && (
-            <span className="swatches">
-              {PALETTE.map((color) => (
-                <button
-                  key={color}
-                  type="button"
-                  aria-label={`Couleur ${color}`}
-                  className={selected.payload.color === color ? 'swatch active' : 'swatch'}
-                  style={{ background: color }}
-                  disabled={foreignProtected || selected.lockLevel !== 'none'}
-                  onClick={() => void patchAndReplace(selected.id, { payload: { color } })}
-                />
-              ))}
-            </span>
-          )}
-
-          {/* Verrous */}
-          {selected.lockLevel === 'none' && (
-            <>
-              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'simple' })}>
-                🔒 Verrouiller
-              </button>
-              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'protected' })}>
-                🛡 Protéger
-              </button>
-            </>
-          )}
-          {selected.lockLevel === 'simple' && (
-            <>
-              <span className="muted">🔒 verrou posé par {selected.lockedBy ?? '—'}</span>
-              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
-                Lever le verrou
-              </button>
-            </>
-          )}
-          {selected.lockLevel === 'protected' && !foreignProtected && (
-            <>
-              <span className="muted">🛡 protégé par {selected.lockedBy ?? pseudo}</span>
-              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
-                Retirer la protection
-              </button>
-            </>
-          )}
-          {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement,
-              pas d'échec muet ; les gestes de drag/double-clic déclenchent aussi le toast nommé. */}
-          {selected.lockLevel === 'protected' && foreignProtected && (
-            <span className="muted">🛡 verrou protégé par {selected.lockedBy ?? '—'} — modification refusée</span>
-          )}
-
-          <button type="button" className="danger" disabled={foreignProtected} onClick={() => void deleteAndRemove(selected.id)}>
-            Supprimer
-          </button>
-        </div>
-      )}
-
       {toast && (
         <div className="toast error" role="status">
           {toast}
@@ -933,12 +962,13 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
       )}
 
       <div className="canvas-area">
-        {/* Retour utilisateur de l'état multi (revue ADV-2) : la barre d'actions reste mono-sélection,
-            le compteur garantit que ≥ 2 éléments sélectionnés n'est jamais un état sans signal. */}
+        {/* S6 (REQ-15/REQ-16) : le signal visuel de la multi-sélection est porté par la barre groupée
+            elle-même ; l'annonce lecteurs d'écran (revue ADV-11 — région permanente dans le DOM) survit
+            ici en sr-only, vide sous 2 éléments. */}
         {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
             changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
             moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
-        <div className={selectedIds.size >= 2 ? 'selection-count' : 'sr-only'} role="status" aria-live="polite">
+        <div className="sr-only" role="status" aria-live="polite">
           {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
         </div>
         <div
@@ -994,6 +1024,23 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
               />
             )}
           </div>
+          {/* S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection — montée dans
+              .canvas-container pour des coordonnées 1:1 avec la projection écran ; les gestes canvas
+              ne traversent pas la barre (stopPropagation à la racine du composant). */}
+          {selectedIds.size > 0 && (
+            <SelectionActionBar
+              ref={actionBarRef}
+              selectedElements={selectedElements}
+              pseudo={pseudo}
+              selectionBoxes={selectedElements.map(elementWorldBox)}
+              containerRef={containerRef}
+              vpRef={vpRef}
+              onColor={barColor}
+              onLock={barLock}
+              onUnlock={barUnlock}
+              onDelete={barDelete}
+            />
+          )}
         </div>
 
         {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
diff --git a/app/web/tests/selection.test.ts b/app/web/tests/selection.test.ts
index 915e929..d5c40bd 100644
--- a/app/web/tests/selection.test.ts
+++ b/app/web/tests/selection.test.ts
@@ -1,6 +1,22 @@
 import assert from 'node:assert/strict';
 import { describe, it } from 'node:test';
-import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, rectsIntersect, selectAllIds, toggleId, type Rect } from '../src/selection';
+import {
+  ACTION_BAR_GAP_PX,
+  boardKeyAction,
+  swatchColorActive,
+  captureIds,
+  commitBulkAction,
+  commitGroupDrag,
+  COLLAPSED_ACTION_BAR_SIZE,
+  normalizeRect,
+  planActionBarPlacement,
+  planBulkAction,
+  planGroupDrag,
+  rectsIntersect,
+  selectAllIds,
+  toggleId,
+  type Rect,
+} from '../src/selection';
 
 /**
  * REQ-01 → REQ-06 — calculs de la multi-sélection (le rendu navigateur est vérifié
@@ -240,3 +256,169 @@ describe('S4 tool-rail — raccourcis d armement V/T/R/O/D', () => {
     assert.equal(boardKeyAction({ ...base, key: 'Delete', selectionSize: 1 }), 'delete-selection');
   });
 });
+
+/** S6 (REQ-15) — planner d'ancrage de la barre d'actions : au-dessus par défaut, en dessous si
+ *  near-edge haut, centre clampé dans le conteneur, repli ⋯ quand la place manque réellement. */
+describe('S6 ancrage barre actions — planActionBarPlacement', () => {
+  const container = { width: 1200, height: 800 };
+  const bar = { width: 400, height: 44 };
+
+  it('REQ-15 : au-dessus de la boîte écran, centrée sur la sélection', () => {
+    // Boîte écran x 300–500 (centre 400), y 300.
+    const plan = planActionBarPlacement({ x: 300, y: 300, w: 200, h: 100 }, container, bar);
+    assert.equal(plan.placement, 'above');
+    assert.equal(plan.centerX, 400, 'centrée horizontalement sur la sélection (union)');
+    assert.equal(plan.top, 300 - ACTION_BAR_GAP_PX - 44, 'top = bord haut de la boîte − écart − hauteur barre');
+    assert.equal(plan.collapsed, false);
+  });
+
+  it('REQ-15 near-edge haut : place au-dessus insuffisante → la barre passe EN DESSOUS', () => {
+    // La sélection est collée en haut : y - écart - hauteur < 0.
+    const plan = planActionBarPlacement({ x: 300, y: 20, w: 200, h: 100 }, container, bar);
+    assert.equal(plan.placement, 'below');
+    assert.equal(plan.top, 20 + 100 + ACTION_BAR_GAP_PX, 'dessous = bord bas de la boîte + écart');
+    // Frontière exacte : juste assez de place au-dessus reste « above ».
+    const justAbove = planActionBarPlacement({ x: 300, y: ACTION_BAR_GAP_PX + bar.height, w: 10, h: 10 }, container, bar);
+    assert.equal(justAbove.placement, 'above');
+  });
+
+  it('REQ-15 : centre clampé aux bords du conteneur — barre entièrement visible (bornes latérales)', () => {
+    // Sélection contre le bord gauche : le centre brut tombe hors barre → clampé au pad + demi-largeur.
+    const left = planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, container, bar);
+    assert.equal(left.centerX, 8 + bar.width / 2, 'clamp à la marge gauche');
+    // Sélection contre le bord droit : clamp symétrique.
+    const right = planActionBarPlacement({ x: container.width - 30, y: 300, w: 30, h: 40 }, container, bar);
+    assert.equal(right.centerX, container.width - 8 - bar.width / 2, 'clamp à la marge droite');
+  });
+
+  it('décision d intention : repli ⋯ dynamique — trigger = manque de place réel, pas un breakpoint', () => {
+    // Barre pleine trop large pour tenir entre les bords → pastille ancrée au même point.
+    const tight = planActionBarPlacement({ x: 10, y: 300, w: 60, h: 40 }, { width: 200, height: 800 }, bar);
+    assert.equal(tight.collapsed, true);
+    // Le clamp du repli utilise la taille de la pastille (COLLAPSED_ACTION_BAR_SIZE), pas celle de la barre.
+    assert.equal(
+      planActionBarPlacement({ x: 0, y: 300, w: 40, h: 40 }, { width: 200, height: 800 }, bar).centerX,
+      8 + COLLAPSED_ACTION_BAR_SIZE.width / 2,
+      'clamp pastille : marge gauche',
+    );
+    assert.equal(
+      planActionBarPlacement({ x: 160, y: 300, w: 40, h: 40 }, { width: 200, height: 800 }, bar).centerX,
+      200 - 8 - COLLAPSED_ACTION_BAR_SIZE.width / 2,
+      'clamp pastille : marge droite',
+    );
+    // Juste assez de place pour la barre pleine → PAS de repli.
+    const fits = planActionBarPlacement({ x: 10, y: 300, w: 60, h: 40 }, { width: bar.width + 16, height: 800 }, bar);
+    assert.equal(fits.collapsed, false, 'barre pleine + marges tient exactement → barre rendue');
+  });
+
+  it('EDGE-2 (revue S6) : garde verticale — « below » ne peut pas déborder du conteneur', () => {
+    // Sélection collée en haut ET s'étendant bien au-delà du bas : ni au-dessus ni en dessous ne tient.
+    const huge = { x: 300, y: 20, w: 200, h: 1400 };
+    const plan = planActionBarPlacement(huge, container, bar);
+    assert.equal(plan.placement, 'below');
+    assert.ok(
+      plan.top + bar.height <= container.height,
+      `le top clampé (${plan.top}) garde la barre entièrement dans le conteneur (REQ-15)`,
+    );
+    // Le clamp ne touche pas les cas normaux : un « below » qui tient garde son top naturel.
+    const normal = planActionBarPlacement({ x: 300, y: 20, w: 200, h: 100 }, container, bar);
+    assert.equal(normal.top, 20 + 100 + ACTION_BAR_GAP_PX);
+  });
+});
+
+/** S6 (REQ-16 / INV-2) — planner d'action groupe : cibles éligibles + toast nommé agrégé. */
+describe('S6 actions groupe — planBulkAction', () => {
+  const els = [
+    { id: 'texte-libre', type: 'text', lockLevel: 'none' },
+    { id: 'forme-libre', type: 'shape', lockLevel: 'none' },
+    { id: 'image-a', type: 'image', lockLevel: 'none' },
+    { id: 'texte-simple-bob', type: 'text', lockLevel: 'simple', lockedBy: 'bob' },
+    { id: 'forme-protegee-alice', type: 'shape', lockLevel: 'protected', lockedBy: 'alice' },
+  ];
+  const all = new Set(els.map((e) => e.id));
+
+  it('REQ-16 couleur : textes/formes déverrouillés seulement — images exclues en silence, verrous cités au toast', () => {
+    const plan = planBulkAction(els, all, 'color', 'moi');
+    assert.deepEqual(plan.targets, ['texte-libre', 'forme-libre'], "seuls les textes/formes déverrouillés sont ciblés");
+    // Verrous laissés intacts → toast nommé agrégé ; l'image (exclue sans verrou) n'est jamais citée.
+    // Formulation neutre sur la suite (revue S6 ADV-4/EDGE-1) : aucun « le reste suit » mensonger possible.
+    assert.equal(
+      plan.lockNote,
+      'Élément(s) verrouillé(s) par bob, alice — laissé(s) intact(s).',
+      'poseurs agrégés et dédupliqués une seule fois',
+    );
+  });
+
+  it('INV-2 : un protégé autrui n est JAMAIS ciblé — verrou simple (tout user) et propre protégé suivent', () => {
+    // Delete / verrous : seuls les protégés autrui sont laissés intacts.
+    for (const action of ['lockSimple', 'lockProtected', 'unlock', 'delete'] as const) {
+      const plan = planBulkAction(els, all, action, 'moi');
+      assert.ok(!plan.targets.includes('forme-protegee-alice'), `${action} : protégé autrui jamais ciblé`);
+      assert.deepEqual(
+        plan.targets,
+        ['texte-libre', 'forme-libre', 'image-a', 'texte-simple-bob'],
+        `${action} : verrou simple de autrui et éléments libres suivent (« réversible par tous », E02)`,
+      );
+      assert.equal(plan.lockNote, 'Élément(s) verrouillé(s) par alice — laissé(s) intact(s).');
+    }
+  });
+
+  it('INV-2 : protected sans poseur connu → repli « — » (calque planGroupDrag)', () => {
+    const anonyme = [{ id: 'p', type: 'shape', lockLevel: 'protected' as const, lockedBy: null }];
+    const plan = planBulkAction(anonyme, new Set(['p']), 'delete', 'moi');
+    assert.deepEqual(plan.targets, []);
+    // Cibles vides mais jamais muet (INV-2) : le toast nommé part quand même, sans affirmer qu'un reste suit.
+    assert.equal(plan.lockNote, 'Élément(s) verrouillé(s) par — — laissé(s) intact(s).');
+  });
+
+  it('couleur : groupe sans verrous ni image → aucune note (jamais de toast muet)', () => {
+    const plan = planBulkAction(
+      [{ id: 'a', type: 'text', lockLevel: 'none' }, { id: 'b', type: 'shape', lockLevel: 'none' }],
+      new Set(['a', 'b']),
+      'color',
+      'moi',
+    );
+    assert.deepEqual(plan.targets, ['a', 'b']);
+    assert.equal(plan.lockNote, null);
+  });
+
+  it('les ids hors sélection sont ignorés (fantômes comme planGroupDrag)', () => {
+    const plan = planBulkAction(els, new Set(['texte-libre']), 'color', 'moi');
+    assert.deepEqual(plan.targets, ['texte-libre']);
+    assert.equal(plan.lockNote, null);
+  });
+
+  it('INV-2 « refus mid-séquence » : commitBulkAction stoppe au premier refus ; done = préfixe réussi', async () => {
+    const attempted: string[] = [];
+    const result = await commitBulkAction(['a', 'b', 'c'], async (id) => {
+      attempted.push(id);
+      return id !== 'b'; // refus serveur sur la deuxième cible
+    });
+    assert.equal(result.ok, false);
+    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus — arrêt au premier refus (politique Q1a)");
+    assert.equal(result.done, 1);
+
+    const full = await commitBulkAction(['x', 'y'], async () => true);
+    assert.deepEqual(full, { ok: true, done: 2 });
+  });
+
+  it('VG-1 (revue S6) : swatchColorActive — actif seulement si ≥1 cible ET toutes partagent la couleur', () => {
+    const els = [
+      { id: 'a', payload: { color: '#e03131' } },
+      { id: 'b', payload: { color: '#e03131' } },
+      { id: 'c', payload: {} }, // pas de couleur = teinte par défaut, jamais « active » brute
+    ];
+    assert.equal(swatchColorActive(['a', 'b'], els, '#e03131'), true, 'toutes les cibles partagent → anneau actif');
+    assert.equal(
+      swatchColorActive(['a', 'c'], els, '#e03131'),
+      false,
+      'une seule cible sur deux ne suffit PAS — une inversion every→some ferait tomber cette assertion',
+    );
+    assert.equal(swatchColorActive([], els, '#e03131'), false, 'aucune cible couleur → jamais actif');
+    assert.equal(
+      swatchColorActive(['a'], [{ id: 'fantome' }], '#e03131'),
+      false,
+      'cible absente des sources (résync) → pas d actif trompeur',
+    );
+  });
+});
diff --git a/app/web/src/components/SelectionActionBar.tsx b/app/web/src/components/SelectionActionBar.tsx
new file mode 100644
--- /dev/null
+++ b/app/web/src/components/SelectionActionBar.tsx
@@ -0,0 +1,256 @@
+import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
+import type { Ref } from 'react';
+import type { BoardElement } from '../api';
+import { toScreen, type Viewport } from '../viewport';
+import { COLLAPSED_ACTION_BAR_SIZE, planActionBarPlacement, planBulkAction, rectsIntersect, swatchColorActive, type Rect } from '../selection';
+
+/**
+ * Barre d'actions contextuelle ancrée sur la sélection (S6, REQ-15/REQ-16) : pilule flottante
+ * posée près de l'union des boîtes écran — au-dessus par défaut, en dessous si near-edge haut,
+ * bornes latérales clampées dans le canvas ; repli pastille « ⋯ » quand la barre pleine ne tient
+ * pas horizontalement (manque de place réel, pas un breakpoint). Le mono-sélection conserve les
+ * comportements E02 à l'identique (verrous nommés, refus protégé autrui, suppression danger) ;
+ * la multi-sélection applique couleur/verrous/suppression au groupe via des callbacks émis au board.
+ *
+ * Ancrage live sans re-render par frame : `reposition()` (handle impératif appelé par le board
+ * dans applyViewport sous wheel/pan, et par useLayoutEffect à chaque rendu) muté le style left/top
+ * en peinture directe — doctrine GPU du canvas existant, aucun state ajouté au geste.
+ */
+
+export interface SelectionActionBarHandle {
+  /** Repositionne la barre/pastille sur l'union écran courante (à appeler sous zoom/pan). */
+  reposition(): void;
+}
+
+interface Props {
+  /** Éléments sélectionnés — ordre du board ; longueur ≥ 1 garantie (le board ne monte le composant que dès qu'il y a sélection). */
+  selectedElements: BoardElement[];
+  pseudo: string | null; // distinguo « mon verrou protégé » / autrui — mêmes règles que E02
+  /** Boîtes MONDE de la sélection (union d'ancrage) ; projection écran vive via vpRef. */
+  selectionBoxes: ReadonlyArray<Rect>;
+  containerRef: React.RefObject<HTMLDivElement | null>;
+  vpRef: React.RefObject<Viewport>;
+  onColor(color: string): void;
+  onLock(level: 'simple' | 'protected'): void;
+  onUnlock(): void;
+  onDelete(): void;
+  /** Handle impératif React 19 (ref en prop) — reposition() appelle sous zoom/pan. */
+  ref?: Ref<SelectionActionBarHandle>;
+}
+
+/** Palette texte/forme — Miro-like : encre + six couleurs (transportée depuis CanvasBoard, S6). */
+const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
+
+/** Dimensions de repli avant première mesure DOM (le layout effect corrige avant peinture). */
+const FALLBACK_BAR = { width: 320, height: 40 };
+
+export function SelectionActionBar({ selectedElements, pseudo, selectionBoxes, containerRef, vpRef, onColor, onLock, onUnlock, onDelete, ref }: Props) {
+  const nodeRef = useRef<HTMLDivElement | null>(null);
+  /** Repli auto détecté (manque de place réel) — tant que l'utilisateur n'a pas déplié. */
+  const [autoCollapsed, setAutoCollapsed] = useState(false);
+  /** Dépliage explicite depuis la pastille ⋯ : prime sur le repli auto jusqu'au prochain changement de sélection. */
+  const [userExpanded, setUserExpanded] = useState(false);
+
+  const mono = selectedElements.length === 1 ? selectedElements[0] : null;
+  const selectionKey = selectedElements.map((el) => el.id).join('|');
+
+  // Toute nouvelle sélection ré-évalue le repli (le dépliage manuel ne survit pas au geste suivant).
+  useEffect(() => {
+    setUserExpanded(false);
+    setAutoCollapsed(false);
+  }, [selectionKey]);
+
+  /** Peint la position courante : union écran des boîtes monde → planner pur → style inline direct. */
+  const place = useCallback(() => {
+    const node = nodeRef.current;
+    const container = containerRef.current;
+    if (!node || !container || selectionBoxes.length === 0) return;
+    // Projection écran de l'union des boîtes monde (lecture vive du viewport — zoom/pan sans state).
+    let minX = Number.POSITIVE_INFINITY;
+    let minY = Number.POSITIVE_INFINITY;
+    let maxX = Number.NEGATIVE_INFINITY;
+    let maxY = Number.NEGATIVE_INFINITY;
+    for (const box of selectionBoxes) {
+      const tl = toScreen(vpRef.current, box.x, box.y);
+      const br = toScreen(vpRef.current, box.x + box.w, box.y + box.h);
+      minX = Math.min(minX, tl.x);
+      minY = Math.min(minY, tl.y);
+      maxX = Math.max(maxX, br.x);
+      maxY = Math.max(maxY, br.y);
+    }
+    const union: Rect = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
+    // Repli rendu : la pastille est mesurée/placée avec ses dimensions connues (pas le DOM).
+    const containerSize = { width: container.clientWidth, height: container.clientHeight };
+    // Sélection entièrement pannée/zoomée hors du cadre : pas de chrome fantôme ancré sur un sujet
+    // invisible — l'anti-pattern « barre déconnectée du sujet » de DESIGN.md (revue S6 ADV-8/EDGE-4).
+    const visible = rectsIntersect(union, { x: 0, y: 0, w: containerSize.width, h: containerSize.height });
+    node.style.visibility = visible ? '' : 'hidden';
+    if (!visible) return;
+    if (autoCollapsed && !userExpanded) {
+      const plan = planActionBarPlacement(union, containerSize, COLLAPSED_ACTION_BAR_SIZE);
+      node.style.left = `${plan.centerX}px`;
+      node.style.top = `${plan.top}px`;
+      return;
+    }
+    const measured = { width: node.offsetWidth || FALLBACK_BAR.width, height: node.offsetHeight || FALLBACK_BAR.height };
+    const plan = planActionBarPlacement(union, containerSize, measured);
+    node.style.left = `${plan.centerX}px`;
+    node.style.top = `${plan.top}px`;
+    // Manque de place réel détecté à la mesure → bascule en pastille (rendu suivant re-placera).
+    if (plan.collapsed && !autoCollapsed) setAutoCollapsed(true);
+  }, [selectionBoxes, containerRef, vpRef, autoCollapsed, userExpanded]);
+
+  // Handle reconstruit à chaque rendu : la closure place() porte toujours l'état courant (auto/dépli).
+  useImperativeHandle(ref, () => ({ reposition: place }), [place]);
+
+  // Ancrage avant peinture à chaque rendu (sélection, dépliage, bascule auto) — mutation directe.
+  useLayoutEffect(() => {
+    place();
+  });
+
+  // Resize fenêtre : le manque de place (trigger du repli) évolue avec la viewport réelle.
+  useEffect(() => {
+    const onResize = () => place();
+    window.addEventListener('resize', onResize);
+    return () => window.removeEventListener('resize', onResize);
+  }, [place]);
+
+  // Les gestes canvas ne traversent pas la barre : aucun marquee/double-clic-fantôme derrière elle.
+  const contain = (event: React.SyntheticEvent) => event.stopPropagation();
+
+  const renderCollapsed = autoCollapsed && !userExpanded;
+
+  if (renderCollapsed) {
+    return (
+      <div
+        ref={nodeRef}
+        className="pill-floating element-actionbar action-pill"
+        role="toolbar"
+        aria-label={`Actions sur la sélection (${selectedElements.length} éléments)`}
+        onPointerDown={contain}
+        onDoubleClick={contain}
+      >
+        {/* Clic = déplie la barre complète ancrée comme ci-dessus (trigger du repli : manque de place réel). */}
+        <button type="button" aria-label="Plus d’actions sur la sélection" onClick={() => setUserExpanded(true)}>
+          ⋯
+        </button>
+      </div>
+    );
+  }
+
+  // ---------- Mode mono : comportements E02 à l'identique (matrice INV-1) ----------
+  if (mono) {
+    const foreignProtected = mono.lockLevel === 'protected' && mono.lockedBy !== pseudo;
+    return (
+      <div
+        ref={nodeRef}
+        className="pill-floating element-actionbar"
+        role="toolbar"
+        aria-label="Actions sur l’élément"
+        onPointerDown={contain}
+        onDoubleClick={contain}
+      >
+        {(mono.type === 'text' || mono.type === 'shape') && (
+          <span className="swatches">
+            {PALETTE.map((color) => (
+              <button
+                key={color}
+                type="button"
+                aria-label={`Couleur ${color}`}
+                className={mono.payload.color === color ? 'swatch active' : 'swatch'}
+                style={{ background: color }}
+                disabled={foreignProtected || mono.lockLevel !== 'none'}
+                onClick={() => onColor(color)}
+              />
+            ))}
+          </span>
+        )}
+
+        {/* Verrous */}
+        {mono.lockLevel === 'none' && (
+          <>
+            <button type="button" onClick={() => onLock('simple')}>
+              🔒 Verrouiller
+            </button>
+            <button type="button" onClick={() => onLock('protected')}>
+              🛡 Protéger
+            </button>
+          </>
+        )}
+        {mono.lockLevel === 'simple' && (
+          <>
+            <span className="muted">🔒 verrou posé par {mono.lockedBy ?? '—'}</span>
+            <button type="button" onClick={onUnlock}>
+              Lever le verrou
+            </button>
+          </>
+        )}
+        {mono.lockLevel === 'protected' && !foreignProtected && (
+          <>
+            <span className="muted">🛡 protégé par {mono.lockedBy ?? pseudo}</span>
+            <button type="button" onClick={onUnlock}>
+              Retirer la protection
+            </button>
+          </>
+        )}
+        {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement, pas d'échec muet. */}
+        {mono.lockLevel === 'protected' && foreignProtected && (
+          <span className="muted">🛡 verrou protégé par {mono.lockedBy ?? '—'} — modification refusée</span>
+        )}
+
+        <button type="button" className="danger" disabled={foreignProtected} onClick={onDelete}>
+          Supprimer
+        </button>
+      </div>
+    );
+  }
+
+  // ---------- Mode groupe : mêmes actions appliquées au groupe (REQ-16) ----------
+  const ids = new Set(selectedElements.map((el) => el.id));
+  // Actif d'un swatch : toutes les cibles couleur partagent la couleur (Design Notes — plus déduit d'un seul élément).
+  const colorTargets = planBulkAction(selectedElements, ids, 'color', pseudo).targets;
+  const anyLocked = selectedElements.some((el) => el.lockLevel !== 'none');
+
+  return (
+    <div
+      ref={nodeRef}
+      className="pill-floating element-actionbar"
+      role="toolbar"
+      aria-label={`Actions sur la sélection (${selectedElements.length} éléments)`}
+      onPointerDown={contain}
+      onDoubleClick={contain}
+    >
+      {(selectedElements.some((el) => el.type === 'text' || el.type === 'shape')) && (
+        <span className="swatches">
+          {PALETTE.map((color) => (
+            <button
+              key={color}
+              type="button"
+              aria-label={`Couleur ${color}`}
+              className={swatchColorActive(colorTargets, selectedElements, color) ? 'swatch active' : 'swatch'}
+              style={{ background: color }}
+              onClick={() => onColor(color)}
+            />
+          ))}
+        </span>
+      )}
+
+      <button type="button" onClick={() => onLock('simple')}>
+        🔒 Verrouiller
+      </button>
+      <button type="button" onClick={() => onLock('protected')}>
+        🛡 Protéger
+      </button>
+      {/* Lèvement groupe : cibles = tout sauf protégé autrui (planner pur) — les laissés intacts
+          sont nommés au toast agrégé émis par le board, jamais muets (INV-2). */}
+      {anyLocked && (
+        <button type="button" onClick={onUnlock}>
+          Lever le verrou
+        </button>
+      )}
+
+      <button type="button" className="danger" onClick={onDelete}>
+        Supprimer
+      </button>
+    </div>
+  );
+}```

## FICHIER: _bmad-output/epic-refonte-ux-mira/tickets/story-la-barre-d-actions-s-ancre-pres-de-la-selection-et-agit-au-g-plan.md
````text
---
title: 'La barre d''actions s''ancre près de la sélection et agit au groupe multi-sélection'
type: feature
ticket: '6'
created: '2026-12-10'
status: in-review
baseline_revision: 'af1eef79cd726efe67f5ac9bd86ff3b1a74019f3'
route: full
route_source: auto
risk: medium # math d'ancrage + sémantique de mutations groupées, mais moteur canvas/viewport gelé en lecture seule
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Component Patterns « Barre d'actions contextuelle », Responsive & Platform)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (« Barre d'actions contextuelle » Components + Don'ts)
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-15, REQ-16 · INV-1, INV-2 · OKR-2

**Problem:** La barre d'actions E02 ne s'affiche que pour un unique élément sélectionné et reste ancrée en haut-centre du canvas (`top: 54px`), déconnectée du sujet ; la multi-sélection n'a aujourd'hui qu'une pastille compteur provisoire — couleur/verrous/suppression au groupe sont absents alors que Miro ancre les actions près de la sélection et les applique au groupe (REQ-15/REQ-16, OKR-2 « recopier une semaine réelle »).

**Approach:** Une barre contextuelle flottante ancrée sur l'union des boîtes écran de la sélection (au-dessus par défaut, en dessous si near-edge, bornée dans le canvas) via un planner pur d'ancrage ; les actions couleur/verrous/suppression passent par un planner d'action pur calqué sur `planGroupDrag` — verrous laissés intacts avec toast nommé agrégé, le reste agit séquentiellement avec la politique « premier refus → arrêt » déjà actée (Q1a).

## Boundaries & Constraints

**Always:** INV-1 — coordonnées monde et zoom molette au pointeur 25–400 % intacts (le placement lit `viewport.ts` en consommateur ; aucune fonction moteur retouchée) ; INV-2 — verrou protégé autrui refusé avec toast nommé tel que le serveur l'émet, éléments concernés laissés intacts.

**Never:** Ne pas toucher aux gestes canvas existants (marquee, Maj+clic, drag groupé, wheel/pan de `viewport.ts`) ni à `boardKeyAction` — la garde « pas de suppression groupée au clavier » (Suppr mono-élément EXACT) reste inchangée ; aucun travail serveur ; pas d'undo (E04), pas de redimensionnement, pas de payloads thème/templates.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-15 | Barre mono-sélection ancrée | 1 élément sélectionné | Barre au-dessus de la boîte écran centrée horizontalement sur l'élément, entièrement visible dans le canvas (bornes latérales clampées) | Aucune erreur attendue |
| REQ-15 | Near-edge haut | Sélection dont la place au-dessus est insuffisante | Barre rendue EN DESSOUS de la boîte ; repositionnée sous zoom molette/pan/drag sans dérive ni re-layout (peinture directe, pas de state par frame) | Aucune erreur attendue |
| REQ-15 | Écran étroit → pastille ⋯ | Trigger du repli (voir OQ résolue) | Barre repliée en pastille « ⋯ » ; clic déplie la barre complète ancrée comme ci-dessus | Aucune erreur attendue |
| REQ-16 | Couleur au groupe | ≥ 2 éléments dont ≥ 1 texte/forme sélectionnés, déverrouillés | PATCH couleur séquentiel appliqué à chaque cible éligible (images exclues — pas de payload color) ; % visuel mis à jour par l'état existant | Refus serveur → toast nommé tel quel, arrêt au premier refus (politique Q1a), realignement `refreshElements()` |
| REQ-16 / INV-2 | Verrouillé dans le groupe | Sélection incluant des éléments verrouillés (protégé autrui) | Les verrouillés restent intacts ; toast nommé agrégé nommant les poseurs ; les éléments non verrouillés subissent l'action | Échec partiel visible jamais muet |
| INV-2 | Refus mid-séquence | Séquence groupe interrompue par un refus serveur (offline, course protégé tiers) | Premier refus → arrêt : les éléments suivants ne sont pas tentés ; toast du refus serveur nommé ; `refreshElements()` realigne l'affichage | Jamais d'échec silencieux |
| INV-1 / REQ-15 | Barre mono existante préservée | 1 élément avec verrous (simple autrui, protégé soi/autrui) | Levier de verrou simple, suppression danger, refus protégé autrui en toast nommé — comportements E02 inchangés depuis la nouvelle barre ; Suppr clavier reste mono-élément exact | Refus nommés conservés (INV-2) |

**Décision d'intention (2026-12-10, demandeur : « choisis l'idéal conforme à Miro ») :**
- **Repli ⋯ dynamique selon la place réelle — pas de breakpoint fixe.** La barre pleine est rendue si elle tient horizontalement entre les bords du conteneur au placement clampé ; sinon repli en pastille « ⋯ » ancrée au même point, dépliage au clic. Miro adapte son toolbar flottant à l'espace disponible plutôt qu'à un breakpoint (community.miro.com : menus positionnés selon la position et le viewport disponibles) ; et la table Responsive EXPERIENCE.md déclare < 1024 px hors vise — le manque de place réel est donc LE bon signal, couvrant au passage tout écran étroit. Pur-testable via `planActionBarPlacement`.

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` -- barre E02 mono-sélection à remplacer : `const selected = selectedIds.size === 1 ? …` et le bloc `.element-actionbar` (~L795–870, swatches + verrous + danger) ; mutateurs réutilisables tels quels : `patchAndReplace(id, patch)` (toast nommé + realignement), `deleteAndRemove(id)`, `showToast` ; boîtes monde `elementWorldBox(el)` (~L370) avec fallback DOM ; projection écran `toScreen(vpRef.current, …)` déjà importée de viewport.ts ; point de repositionnement live : `applyViewport()` (muté par wheel L~360 et pan L~430 — appelle `setZoomPercent`, seul déclencheur de re-render actuel).
- `app/web/src/selection.ts` -- purs existants à calquer, AUCUNE fonction modifiée : `planGroupDrag` (~L160 — partition verrous/déverrouillés + toast nommé agrégé `{owners}`), `commitGroupDrag` (~L125 — séquence « premier refus → arrêt » retournant `persisted`), formes structurelles `ElementLike`/`DragPlanSource`. Le nouveau planner d'ancrage et le planner d'action groupée s'ajoutent ici.
- `app/web/src/api.ts` -- `patchElement(id, { payload: { color } | { lockLevel } })`, `deleteElement(id)` — signatures existantes suffisent ; serveur refuse les PATCH/DELETE sur protégé autrui (`refusesProtected`).
- `app/web/src/styles.css` -- `.element-actionbar` (~L644) : ancrage figé `top: 54px; left: 50%` à remplacer par un placement injecté (style inline depuis le planner — l'ancrage dynamique ne vit pas en CSS statique) ; `.swatches`/`.swatch` (~L660–680, ring-active bleu marque) réutilisés tels quels ; `.selection-count` (~L681) commentée « Provisoire — S6 » : le signal visuel multi passe par la barre groupée, l'annonce aria-live (revue ADV-11, région permanente) est conservée en sr-only ; pastille ⋯ repliée : style `.rail-btn`-like radius-full à ajouter.
- `app/web/src/components/ZoomWidget.tsx` / `ToolRail.tsx` -- precedents de chrome flottant (icônes outline 20 px, `[data-*]` hors habillage générique) ; NE PAS modifier.
- `app/web/tests/selection.test.ts` -- harnais node:test des purs : étendre pour l'ancrage et le planner d'action (matrice I/O couverte mécaniquement).
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` — « Barre d'actions contextuelle » (au-dessus, sous si near-edge, repli ⋯ écran étroit, mêmes actions au groupe) + table Responsive ; `DESIGN.md` Components « Barre d'actions contextuelle » (popover ancré PRÈS de l'élément — Don't : « barre contextuelle ancrée à un bord quelconque déconnecté du sujet »).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- ajouter deux purs sans toucher aux existants : `planActionBarPlacement(unionScreenRect, containerSize)` → { placement 'above'|'below', left clampé } (near-edge = pas assez de place au-dessus ; bornes horizontales dans le conteneur) et `planBulkAction(elements, selectedIds, action, pseudo, color?)` → { cibles éligibles, note verrous agrégée } (couleur : textes/formes seulement ; lock/protect/delete : tout sauf protégé autrui — repli « — » comme planGroupDrag).
- [x] `app/web/tests/selection.test.ts` -- cas unitaires des deux purs : au-dessus vs near-edge dessous, clamp latéral, exclusion images de la couleur, partition verrous/non-verrouillés + toast nommé agrégé, protégé autrui jamais ciblé (INV-2) — matrice I/O couverte mécaniquement.
- [x] `app/web/src/components/SelectionActionBar.tsx` -- nouveau composant : barre pilule ancrée par placement injecté, swatches/couleur · verrouiller/protéger/lèvement · suppression danger selon l'action de masse planifiée ; repli pastille ⋯ (trigger résolu en OQ) avec dépliage au clic.
- [x] `app/web/src/views/CanvasBoard.tsx` -- monter `<SelectionActionBar>` dès ≥ 1 sélection (remplace la barre mono E02) ; exécuter les actions groupées via l'exécuteur séquentiel « premier refus → arrêt » (calque commitGroupDrag) sur `patchAndReplace`/`deleteAndRemove`, toast nommé des verrous laissés intacts + toasts de refus serveur tels quels ; repositionner la barre dans `applyViewport()` (muture directe du style — doctrine peinture GPU, pas de state par frame) et au changement de sélection ; retirer la barre mono E02 et la pastille visuelle `.selection-count` en conservant sa région aria-live sr-only.
- [x] `app/web/src/styles.css` -- `.element-actionbar` sans ancrage figé (placement inline), styles pastille ⋯ repliée/dépliée, retrait du bloc `.selection-count` visuel (la classe vit en sr-only).
- [x] `app/docs/manual-tests.md` -- sections BAR-1..BAR-6 + « Résultat attendu récapitulatif (S6) » — doctrine checks manuels S2–S5.

**Acceptance Criteria:**
- REQ-15: WHEN au moins un élément est sélectionné, la barre shall s'afficher près de lui (au-dessus, en dessous si near-edge), entièrement visible et repositionnée sous zoom/pan sans dérive.
- OKR-2: WHEN plusieurs éléments sont sélectionnés, couleur/verrou/suppression shall être applicables au groupe d'un seul geste depuis cette barre — les verrous restant intacts avec toast nommé — sans retour à Miro.

## Implementation Notes

- Sous-agent d'implémentation indisponible dans cet environnement : implémentation directe depuis le plan (fallback autorisé par step-03).
- Repli ⋯ non collant par sélection : chaque nouvelle identité de sélection réévalue le manque de place ; le dépliage manuel ne survit qu'au geste courant.

## Plan Change Log

- 2026-12-10 (implémentation) — `planActionBarPlacement` retourne `{ placement, centerX, top, collapsed }` : le « left clampé » du plan est exprimé en centre d'ancre clampé + `translateX(-50%)` (même idiome d'ancrage que la barre E02), avec top calculé depuis l'écart partagé ; le drapeau `collapsed` matérialise la décision d'intention « repli dynamique selon la place réelle » que le bloc de tâches demandait pur-testable.
- 2026-12-10 (implémentation) — paramètre optionnel `color` omis de `planBulkAction` : non fonctionnel au planning (les cibles couleur sont définies par type + verrous, pas par la teinte choisie) ; l'état actif des swatches est calculé côté vue. Pas de paramètre mort.
- 2026-12-10 (implémentation) — barre montée dans `.canvas-container` (position:relative + overflow:hidden existants) : coordonnées 1:1 avec la projection écran `toScreen`, et le clippage du conteneur garantit « entièrement visible dans le canvas ». Gestes canvas neutralisés sous la barre par stopPropagation à sa racine.
- 2026-12-10 (implémentation) — exécuteur séquentiel extrait en pur testable `commitBulkAction` (calque de `commitGroupDrag`) pour couvrir mécaniquement la ligne matrice « Refus mid-séquence » hors DOM ; `deleteAndRemove` retourne désormais un booléen (appelants mono inchangés).

## Review Triage Log

## Design Notes

- **Ancrage live sans re-render par frame :** la barre lit l'union des boîtes écran (`elementWorldBox` → `toScreen`) ; wheel/pan mutent `vpRef` sans état — le recalcul est branché dans `applyViewport()` en mutation directe du style (même doctrine que le transform GPU et le positionnement de la grille), pas un state additionné.
- **Sémantique verrous au groupe (calque planGroupDrag) :** ciblés = tous sauf protégé autrui (le serveur refuse déjà — `refusesProtected`) ; un simple lock par tout utilisateur reste modifiable (« réversible par tous », E02) ; les laissés-intacts portent un toast nommé agrégé `{poseurs}` émis une fois, jamais par élément.
- **Couleur au groupe :** swatches affichés si ≥ 1 texte/forme sélectionné (images sans payload color — non ciblées) ; l'état actif d'un swatch ne se déduit plus d'un seul élément : affiché seulement si toutes les cibles partagent la couleur.
- **Compteur `.selection-count` :** le signal visuel multi devient la barre groupée elle-même (Miro-like) ; l'annonce lecteurs d'écran (revue ADV-11 — région aria-live montée en permanence) survit en sr-only dans canvas-area pour non-régression AA.
- **Séquence groupe = « premier refus → arrêt »** : reprise de la politique actée Q1a 2026-12-09 sur le drag groupé (persistance partielle assumée + realignement) — pas de nouvelle politique réseau inventée pour S6.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète verte, nouveaux cas ancrage/planner verts, purs existants intacts
- `cd app && npm run build` -- expected: typecheck + build web sans erreur

````

## FICHIER: _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
````text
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
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*````

## FICHIER: _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
````text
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
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |````

## FICHIER: app/web/src/views/CanvasBoard.tsx
````text
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { NavDrawer } from '../components/NavDrawer';
import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
import { ZoomWidget } from '../components/ZoomWidget';
import {
  boardKeyAction,
  captureIds,
  commitBulkAction,
  commitGroupDrag,
  normalizeRect,
  planBulkAction,
  planGroupDrag,
  selectAllIds,
  toggleId,
  type BulkActionKind,
  type CommitEntry,
  type Rect,
} from '../selection';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
}

// S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
// persistant — jamais consommé au posage (REQ-10).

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
  /** S6 : handle impératif de la barre d'actions ancrée — repositionnée en peinture directe
   *  depuis applyViewport() sous wheel/pan/cadrages, sans state par frame. */
  const actionBarRef = useRef<SelectionActionBarHandle | null>(null);
  /** S6 (revue ADV-9/EDGE-5) : garde in-flight des actions groupe — un double-clic rapide ne lance
   *  pas deux séquences concurrentes sur les mêmes ids (precedent renameInFlightRef, revue quick S3). */
  const bulkInFlightRef = useRef(false);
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
  const titleButtonRef = useRef<HTMLButtonElement | null>(null);
  /** Verrou anti double-Entrée : un seul PATCH de renommage en vol à la fois (revue quick S3). */
  const renameInFlightRef = useRef(false);

  function startTitleEdit() {
    if (!board) return;
    setBoardMenuOpen(false); // « Renommer » choisi dans le menu : il se referme avant l'édition.
    setTitleDraft(board.name);
    setTitleEditing(true);
  }

  /** Fermeture de l'édition avec focus rendu au bouton titre — sinon il tombe sur body et un Espace
   *  suivant armerait le pan canvas (revue quick S3). */
  function closeTitleEdit() {
    setTitleEditing(false);
    requestAnimationFrame(() => titleButtonRef.current?.focus());
  }

  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
  async function commitTitleEdit() {
    if (!board || renameInFlightRef.current) return; // pas de PATCH concurrent pendant un vol en cours.
    const next = titleDraft.trim();
    if (!next) {
      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
      // (comme la création E01 — « Le nom du board est requis »).
      showToast('Le nom du board est requis.');
      return;
    }
    if (next === board.name) {
      closeTitleEdit(); // rien à persister : pas de PATCH inutile (ni d'échec réseau sur un no-op).
      return;
    }
    renameInFlightRef.current = true;
    try {
      const renamed = await api.renameBoard(board.id, next);
      setBoard(renamed);
      closeTitleEdit();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
    } finally {
      renameInFlightRef.current = false;
    }
  }

  function closeBoardMenu(restoreFocus = false) {
    setBoardMenuOpen(false);
    if (restoreFocus) boardMenuTriggerRef.current?.focus();
  }

  /** Confinement clavier du chrome tant qu'une couche est ouverte — écouteur EN CAPTURE sur window,
   *  pas sur le <header> : la version React ne couvrait pas Échap dès que le focus sortait de la pilule
   *  (revue quick S3, pattern NavDrawer). Une seule couche se ferme par appui Échap (menu d'abord),
   *  avec restitution du focus au déclencheur ⋮ (REQ-08) ; tant que le menu est ouvert, toute autre
   *  touche est contenue — Suppr / Ctrl+A ne traversent pas vers le canvas derrière lui. */
  useEffect(() => {
    if (!titleEditing && !boardMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // avant la cascade « clear-selection » du listener window.
        event.preventDefault();
        if (boardMenuOpen) closeBoardMenu(true);
        else closeTitleEdit(); // annulation sans appel serveur — nom affiché inchangé.
        return;
      }
      if (boardMenuOpen) event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [titleEditing, boardMenuOpen]);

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
    // S6 : la barre contextuelle suit le viewport en mutation directe du style (doctrine peinture GPU,
    // pas de state par frame) — repositionnée sur l'union écran des boîtes monde de la sélection.
    actionBarRef.current?.reposition();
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

  /** Supprime un élément côté serveur puis localement ; retourne false sur refus serveur
   *  (toast nommé tel quel + realignement — INV-2). Le booléen alimente la séquence groupe S6
   *  (« premier refus → arrêt ») sans changer le comportement des appelants mono existants. */
  async function deleteAndRemove(id: string): Promise<boolean> {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
      return false;
    }
  }

  // ---------- S6 : barre d'actions contextuelle — actions mono et groupe (REQ-15/REQ-16) ----------

  /** Exécute une action sur la sélection multiple : planner pur (cibles + toast nommé agrégé des
   *  laissés intacts, calque planGroupDrag) puis séquence « premier refus → arrêt » (politique Q1a,
   *  commitBulkAction). Un refus serveur mid-séquence : toast nommé tel quel (déjà émis par le
   *  mutateur), cibles suivantes jamais tentées, refreshElements() realigne — jamais d'échec muet. */
  async function runBulkAction(action: BulkActionKind, color?: string) {
    if (bulkInFlightRef.current) return; // une seule séquence groupe en vol à la fois
    const plan = planBulkAction(elements, selectedIds, action, pseudo);
    // Sans cible : le toast nommé des verrous laissés intacts part seul — jamais muet, et rien ne
    // viendra l'écraser ensuite (revue ADV-2).
    if (plan.targets.length === 0) {
      if (plan.lockNote) showToast(plan.lockNote);
      return;
    }
    bulkInFlightRef.current = true;
    try {
      const result = await commitBulkAction(plan.targets, async (id) => {
        switch (action) {
          case 'color':
            return patchAndReplace(id, { payload: { color } });
          case 'lockSimple':
            return patchAndReplace(id, { lockLevel: 'simple' });
          case 'lockProtected':
            return patchAndReplace(id, { lockLevel: 'protected' });
          case 'unlock':
            return patchAndReplace(id, { lockLevel: 'none' });
          case 'delete':
            return deleteAndRemove(id);
        }
      });
      // Toast nommé des verrous laissés intacts APRÈS la séquence et seulement si aucune cible n'a
      // été refusée (revue ADV-2) : en cas de refus mid-séquence, le toast serveur nommant le poseur
      // reste dans le slot unique — plus important (INV-2), l'intégrité visuelle est realignée par
      // refreshElements() déjà émis par patchAndReplace/deleteAndRemove.
      if (result.ok && plan.lockNote) showToast(plan.lockNote);
    } finally {
      bulkInFlightRef.current = false;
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

  // ---------- S5 : cadrages du widget zoom bottom-right (REQ-13/REQ-14) — moteur intact (INV-1) ----------

  /** Pas − / + du widget : ×/÷ ce facteur centré sur le centre du viewport visible via `zoomAt`
   *  (bornes MIN/MAX_SCALE par clamp) — décision demandeur 2026-12-10, parité Miro ; les presets
   *  vivent dans le menu %. Aucun calcul de cadrage hors des modules purs testés. */
  const ZOOM_STEP_FACTOR = 1.25;

  /** Centre du viewport visible en coordonnées écran relatives au conteneur (point d'ancrage
   *  des ± et presets : le point monde sous le centre reste au centre — cadrage centré viewport). */
  function viewportCenter(): { x: number; y: number } | null {
    const container = containerRef.current;
    if (!container) return null;
    return { x: container.clientWidth / 2, y: container.clientHeight / 2 };
  }

  /** Preset du menu % (25/50/100/200/400 — REQ-13 gelé) : même cadrage centré sur le viewport. */
  function applyZoomTarget(targetScale: number) {
    const center = viewportCenter();
    if (!center) return;
    vpRef.current = zoomAt(vpRef.current, center, targetScale);
    applyViewport(); // transformation GPU + grille — zoom fluide sans re-layout (REQ-13)
  }

  /** Applique un cadrage pur `fitToBoxes` à partir des boîtes monde données ; liste vide → aucune
   *  action (les entrées du widget sont désactivées dans ce cas — jamais de geste muet, OQ-2). */
  function applyFit(boxes: WorldBox[]) {
    const container = containerRef.current;
    if (!container || boxes.length === 0) return;
    const fitted = fitToBoxes({ width: container.clientWidth, height: container.clientHeight }, boxes);
    if (!fitted) return;
    vpRef.current = fitted;
    applyViewport();
  }

  /** Ajuster-au-contenu (REQ-14) : cadre la boîte englobante de TOUS les éléments, marge incluse. */
  function fitToContent() {
    applyFit(elements.map(elementWorldBox));
  }

  /** Zoom sur la sélection (REQ-14) : union des boîtes des N éléments sélectionnés ; l'entrée du
   *  widget est désactivée sans sélection — la garde ici n'est qu'un ceinturon. */
  function zoomToSelection() {
    applyFit(elements.filter((el) => selectedIds.has(el.id)).map(elementWorldBox));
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

    // Outil armé (Texte/Formes) : le clic pose l'élément et l'outil RESTE armé — geste Miro
    // persistant (REQ-10, renégocie la décision Q3 2026-12-09 « outil consommé au 1er clic »).
    const tool = pendingTool;
    if (tool) {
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

    // Outil armé : clic sur un élément = posage quand même ; l'outil armé prime toujours sur la
    // bascule Maj+clic, y compris avec Maj maintenue. S4 (REQ-10) : l'outil n'est PLUS consommé au
    // posage — il reste actif jusqu'à Échap ou retour Sélection (renégociation de la décision Q3
    // 2026-12-09 « l'outil est consommé », geste Miro persistant).
    const tool = pendingTool;
    if (tool) {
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
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size, alt: event.altKey });
      // REQ-11 — V/T/R/O/D arment l'outil (hors zone de saisie et sans modificateur : gardes dans le pur).
      if (action && typeof action === 'object') {
        setPendingTool(pendingToolFromArm(action.arm));
        return;
      }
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
        // 2) UNE couche par appui, en ordre décroissant Miro (REQ-10/REQ-11 ; precedent revue
        // quick S3 « Échap ferme une couche par appui ») : outil armé désarmé d'abord, puis le
        // panneau image — la sélection n'est jamais touchée tant qu'une couche se referme.
        if (pendingTool) {
          setPendingTool(null);
          return;
        }
        if (imagePanelOpen) {
          setImagePanelOpen(false);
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

  // ---------- S6 : barre d'actions contextuelle ancrée près de la sélection (REQ-15/REQ-16) ----------
  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;

  /** Callbacks mono/groupe de la barre : le groupe passe par le planner pur + séquence « premier
   *  refus → arrêt » ; le mono conserve exactement les mutateurs E02 (toast nommé, realignement). */
  const barColor = (color: string) => {
    if (singleSelected && singleSelected.lockLevel === 'none') void patchAndReplace(singleSelected.id, { payload: { color } });
    else if (!singleSelected) void runBulkAction('color', color);
  };
  const barLock = (level: 'simple' | 'protected') => {
    if (singleSelected && singleSelected.lockLevel === 'none') void patchAndReplace(singleSelected.id, { lockLevel: level });
    else if (!singleSelected) void runBulkAction(level === 'simple' ? 'lockSimple' : 'lockProtected');
  };
  const barUnlock = () => {
    if (singleSelected) void patchAndReplace(singleSelected.id, { lockLevel: 'none' });
    else void runBulkAction('unlock');
  };
  const barDelete = () => {
    if (singleSelected && !(singleSelected.lockLevel === 'protected' && singleSelected.lockedBy !== pseudo)) {
      void deleteAndRemove(singleSelected.id);
    } else if (!singleSelected) {
      void runBulkAction('delete');
    }
  };

  return (
    <div className="canvas-page">
      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
          S9). S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
      <header className="board-chrome">
        <div className="pill-floating board-pill">
          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
          <button
            type="button"
            data-board-pill
            aria-label="Ouvrir la navigation"
            aria-expanded={navDrawerOpen}
            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac ;
            // le drawer modal prend la main — les couches chrome (édition/menu) se referment (revue quick S3).
            onClick={(e) => { e.currentTarget.focus(); setTitleEditing(false); setBoardMenuOpen(false); setNavDrawerOpen(true); }}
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
              // Borné comme le serveur (MAX_BOARD_NAME_LENGTH) : au-delà, un 400 fermerait l'input en
              // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source de vérité).
              maxLength={200}
              ref={(node) => node?.select()} // renommage Miro-like : tout le nom sélectionné d'emblée.
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                // isComposing : Entrée de confirmation IME ne soumet pas un texte incomplet (revue quick S3).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void commitTitleEdit();
                }
              }}
            />
          ) : (
            <button ref={titleButtonRef} type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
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
            // Disclosure simple, pas de menu ARIA aux flèches : aria-haspopup retiré (revue quick S3,
            // même sort que le retrait fait sur NavDrawer — revue S2 finding 4).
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
                {/* Pas de code d'épopée dans le `title` : vocabulaire utilisateur uniquement, même sort
                  que les infobulles « Bientôt — … » de la tool-rail S4 (revue quick S3/S4). */}
              <button type="button" data-board-pill disabled title="Bientôt — annuler/rétablir">Historique <span className="muted">bientôt</span></button>
              </div>
            </>
          )}
        </div>

        {/* S5 : le label muet « Zoom % » quitte le header — DESIGN.md L178 proscrit le texte non
            contrôlable ; l'annonce aria-live du pourcentage vit désormais sur le widget bottom-right. */}
      </header>

      {/* S4 (REQ-09..REQ-12) : tool-rail gauche flottante segmentée — remplace la barre plate E02.
          Outils persistants + raccourcis V/T/R/O/D ; entrées réservées grisées « bientôt ». */}
      <ToolRail
        activeTool={pendingTool ? (pendingTool.kind === 'text' ? 'text' : pendingTool.shape) : 'select'}
        imagePanelOpen={imagePanelOpen}
        onArm={(tool) => setPendingTool(pendingToolFromArm(tool))}
        onToggleImage={() => setImagePanelOpen((open) => !open)}
        onNotify={(message) => showToast(message)}
      />

      {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
          (vpRef, selectedIds, éléments) ; aucun geste gelé n'est retouché (INV-1). */}
      <ZoomWidget
        zoomPercent={zoomPercent}
        hasElements={elements.length > 0}
        hasSelection={selectedIds.size > 0}
        onZoomOut={() => applyZoomTarget(vpRef.current.scale / ZOOM_STEP_FACTOR)}
        onZoomIn={() => applyZoomTarget(vpRef.current.scale * ZOOM_STEP_FACTOR)}
        onPreset={applyZoomTarget}
        onFitContent={fitToContent}
        onZoomToSelection={zoomToSelection}
      />

      {toast && (
        <div className="toast error" role="status">
          {toast}
        </div>
      )}

      <div className="canvas-area">
        {/* S6 (REQ-15/REQ-16) : le signal visuel de la multi-sélection est porté par la barre groupée
            elle-même ; l'annonce lecteurs d'écran (revue ADV-11 — région permanente dans le DOM) survit
            ici en sr-only, vide sous 2 éléments. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className="sr-only" role="status" aria-live="polite">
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
          {/* S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection — montée dans
              .canvas-container pour des coordonnées 1:1 avec la projection écran ; les gestes canvas
              ne traversent pas la barre (stopPropagation à la racine du composant). */}
          {selectedIds.size > 0 && (
            <SelectionActionBar
              ref={actionBarRef}
              selectedElements={selectedElements}
              pseudo={pseudo}
              selectionBoxes={selectedElements.map(elementWorldBox)}
              containerRef={containerRef}
              vpRef={vpRef}
              onColor={barColor}
              onLock={barLock}
              onUnlock={barUnlock}
              onDelete={barDelete}
            />
          )}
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
}````

## FICHIER: app/web/src/selection.ts
````text
/**
 * Multi-sélection canvas — pur, testable sans DOM (REQ-01 → REQ-06).
 * Coordonnées monde uniquement ; l'échelle viewport reste la responsabilité de viewport.ts.
 */

export interface Point {
  x: number;
  y: number;
}

/** Rectangle monde axe-aligné : normalizeRect garantit des coins ordonnés (w, h ≥ 0). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Deux coins quelconques du geste → rectangle normalisé (drag vers le haut/gauche inclus). */
export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

/**
 * REQ-02 — règle de capture « traversé ou contenu » : toute intersection non vide
 * compte (intervalles fermés ; le simple effleurement d'un bord capture aussi).
 */
export function rectsIntersect(rect: Rect, box: Rect): boolean {
  return rect.x <= box.x + box.w && box.x <= rect.x + rect.w && rect.y <= box.y + box.h && box.y <= rect.y + rect.h;
}

/** REQ-02 — ids des éléments traversés OU contenus dans le rectangle du marquee. */
export function captureIds(boxes: ReadonlyArray<Rect & { id: string }>, rect: Rect): Set<string> {
  return new Set(boxes.filter((box) => rectsIntersect(rect, box)).map((box) => box.id));
}

/** REQ-03 — bascule unitaire : l'id entre ou sort, les autres restent intacts. */
export function toggleId(current: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Source minimale reçue par les helpers purs (BoardElement y satisfait structurellement). */
export interface ElementLike {
  id: string;
}

/** REQ-05 — tout sélectionner : tous les ids du board, verrous compris. La fonction reçoit les
 *  éléments eux-mêmes (revue VG-4) : le test « verrous compris » porte alors sur de vraies formes
 *  d'éléments plutôt que sur des ids déjà projetés côté appelant. */
export function selectAllIds(elements: ReadonlyArray<ElementLike>): Set<string> {
  return new Set(elements.map((element) => element.id));
}

/** Outil armable depuis la tool-rail ou un raccourci (REQ-09/REQ-11 — S4) ; `select` = retour Sélection. */
export type ArmableTool = 'select' | 'text' | 'rectangle' | 'ellipse' | 'diamond';

/** Correspondance des touches d'armement Miro-like (EXPERIENCE.md Interaction Primitives). */
const ARM_SHORTCUTS: Readonly<Record<string, ArmableTool>> = { v: 'select', t: 'text', r: 'rectangle', o: 'ellipse', d: 'diamond' };

/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06 + garde Never Suppr, revue VG-1).
 *  S4 : un objet `{ arm }` porte l'armement V/T/R/O/D — les actions existantes gardent leur forme chaîne. */
export type BoardKeyAction = 'clear-selection' | 'select-all' | 'delete-selection' | { arm: ArmableTool };

/**
 * Décide de l'action board pour un évènement : Échap vide la sélection ;
 * Ctrl/Cmd+A (hors zone de saisie) tout sélectionne — dans une zone de saisie,
 * le Ctrl+A natif du champ est préservé. S4 (REQ-11) : V/T/R/O/D hors zone de saisie et sans
 * modificateur arment l'outil correspondant — les raccourcis navigateur/système (Ctrl+D, Ctrl+T,
 * AltGr…) ne sont jamais détournés.
 *
 * Contrainte Never « pas de suppression groupée au clavier » rendue testable ici
 * (revue VG-1) : `delete-selection` n'est émise que pour EXACTEMENT un élément ;
 * toute autre taille de sélection ne déclenche aucune action.
 */
export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean; selectionSize: number; alt?: boolean }): BoardKeyAction | null {
  if (input.key === 'Escape') return 'clear-selection'; // REQ-06
  if (!input.inField && input.ctrlOrMeta && input.key.toLowerCase() === 'a') return 'select-all'; // REQ-05
  if (!input.inField && !input.ctrlOrMeta && input.key === 'Delete') {
    // Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board (revue EDGE-9).
    return input.selectionSize === 1 ? 'delete-selection' : null; // Never « pas de suppression groupée au clavier »
  }
  // REQ-11 — armement V/T/R/O/D : jamais depuis une zone de saisie, ni avec Ctrl/Meta/Alt maintenu
  // (Ctrl+T/Ctrl+D = raccourcis navigateur préservés ; Alt inclut AltGr des claviers FR).
  if (!input.inField && !input.ctrlOrMeta && !input.alt) {
    const tool = ARM_SHORTCUTS[input.key.toLowerCase()];
    if (tool) return { arm: tool };
  }
  return null;
}

/** Entrée d'un drag groupé attendue par la persistance (même forme que DragEntry côté vue). */
export interface CommitEntry {
  id: string;
  startX: number;
  startY: number;
}

/** Résultat du commit groupé : `ok` seulement si tous les patches ont réussi ; `persisted` =
 *  nombre d'éléments en tête de séquence effectivement patchés côté serveur (= index du premier
 *  élément JAMAIS parvenu au serveur). */
export interface CommitResult {
  ok: boolean;
  persisted: number;
}

/**
 * Persistance du drag groupé (REQ-04, ELN-1 élargi) : un patch par élément réellement
 * déplacé — `apply` retourne false sur refus serveur. Premier refus → la séquence s'arrête,
 * les éléments suivants ne sont PAS tentés ; ceux déjà persistés conservent leur nouvelle
 * position côté serveur (persistance partielle assumée — décision demandeur 2026-12-09, Q1a).
 * `persisted` permet à la vue de remettre localement sa position de départ tout élément JAMAIS
 * parvenu au serveur : hors ligne, refreshElements() ne peut pas realigner — sans ce repli local
 * l'écran afficherait des positions non persistées jusqu'au rechargement (ELN-1 / F3,
 * revue ADV-1 itération 1 / EDGE-10 / VG-5). Pure vis-à-vis du réseau : la politique est
 * testable hors DOM (revue VG-2).
 */
export async function commitGroupDrag(
  entries: ReadonlyArray<CommitEntry>,
  dx: number,
  dy: number,
  apply: (id: string, position: { x: number; y: number }) => Promise<boolean>,
): Promise<CommitResult> {
  let persisted = 0;
  for (const entry of entries) {
    const ok = await apply(entry.id, { x: entry.startX + dx, y: entry.startY + dy });
    if (!ok) return { ok: false, persisted };
    persisted += 1;
  }
  return { ok: true, persisted };
}

/** Élément source du plan de drag groupé — structurel, sans importer BoardElement dans le pur. */
export interface DragPlanSource extends ElementLike {
  x: number;
  y: number;
  lockLevel?: string;
  lockedBy?: string | null;
}

/** Partition d'un drag groupé : seuls les déverrouillés avancent ; le toast nommé des verrous
 *  laissés en place est agrégé ici pour être testable hors DOM (décision demandeur 2026-12-08 —
 *  la politique vivait inline dans CanvasBoard.tsx sans couverture : revue VG-3).
 *  Positions de départ RONDIES : REQ-04 « positions monde entières » tenue même quand le posage
 *  a créé des coordonnées flottantes (revue ADV-7 / EDGE-11 itération 1). */
export interface GroupDragPlan {
  moving: CommitEntry[];
  /** Toast nommé des verrous laissés en place — null si aucun verrou dans le geste. Émis par la
   *  vue au premier mouvement confirmé (revue ADV-1 itération 0). */
  lockNote: string | null;
}

export function planGroupDrag(elements: ReadonlyArray<DragPlanSource>, selectedIds: ReadonlySet<string>): GroupDragPlan {
  const moving: CommitEntry[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if (!selectedIds.has(element.id)) continue;
    if ((element.lockLevel ?? 'none') === 'none') {
      moving.push({ id: element.id, startX: Math.round(element.x), startY: Math.round(element.y) });
    } else {
      owners.add(element.lockedBy ?? '—'); // verrou sans poseur connu → repli « — » (matrice INV-2)
    }
  }
  const lockNote =
    owners.size > 0 && moving.length > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) en place pendant le déplacement.`
      : null;
  return { moving, lockNote };
}

// ---------- S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection ----------

/** Écart vertical entre la boîte écran de la sélection et la barre / la pastille ⋯ (px écran). */
export const ACTION_BAR_GAP_PX = 8;

/** Marge de confinement horizontale : la barre reste entièrement dans le conteneur (matrice REQ-15
 *  « entièrement visible dans le canvas, bornes clampées »). */
const PLACEMENT_EDGE_PAD_PX = 8;

/** Dimensions supposées de la pastille repliée « ⋯ » — à garder synchronisées avec le CSS
 *  `.element-actionbar.action-pill` (le pur doit predire le rendu réel, pas l'inverse). */
export const COLLAPSED_ACTION_BAR_SIZE = { width: 36, height: 36 };

/** Rendu du planner d'ancrage : côté vertical ('above' par défaut, 'below' si la place au-dessus
 *  manque), centre horizontal clampé dans le conteneur (CSS left + translateX(-50%)), top de la
 *  barre une fois l'écart appliqué, et repli en pastille ⋯ quand la barre pleine ne tient pas
 *  horizontalement entre les bords au placement clampé (décision d'intention 2026-12-10 —
 *  le manque de place réel est LE signal de repli, pas un breakpoint fixe). */
export interface ActionBarPlan {
  placement: 'above' | 'below';
  centerX: number;
  top: number;
  collapsed: boolean;
}

/** Bornes sûres : si l'intervalle s'inverse (conteneur plus étroit que la barre), repli sur le milieu. */
function clampCenter(center: number, min: number, max: number): number {
  if (max < min) return (min + max) / 2;
  return Math.min(Math.max(center, min), max);
}

/** Ancrage pur de la barre d'actions sur l'union des boîtes écran de la sélection.
 *  Coordonnées écran relatives au conteneur ; le planner ne connaît ni DOM ni viewport —
 *  la vue projette (elementWorldBox → toScreen) et peint le résultat en mutation directe. */
export function planActionBarPlacement(
  unionScreenRect: Rect,
  containerSize: { width: number; height: number },
  barSize: { width: number; height: number },
): ActionBarPlan {
  // Repli dynamique : la barre pleine ne tient pas horizontalement entre les bords du conteneur.
  const collapsed = barSize.width + 2 * PLACEMENT_EDGE_PAD_PX > containerSize.width;
  const effectiveW = collapsed ? COLLAPSED_ACTION_BAR_SIZE.width : barSize.width;
  const effectiveH = collapsed ? COLLAPSED_ACTION_BAR_SIZE.height : barSize.height;

  // Near-edge haut : la place au-dessus est insuffisante → la barre passe EN DESSOUS de la boîte.
  const placement: 'above' | 'below' = unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH >= 0 ? 'above' : 'below';
  let top = placement === 'above'
    ? unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH
    : unionScreenRect.y + unionScreenRect.h + ACTION_BAR_GAP_PX;
  // Garde verticale (revue S6 EDGE-2) : une sélection haute ET grande peut déborder aussi en dessous —
  // le `top` est borné pour que la barre reste ENTIÈREMENT dans le conteneur (REQ-15), au prix d'un
  // chevauchement visuel de la boîte en cas extrême plutôt qu'un clippage par overflow:hidden.
  top = Math.min(Math.max(top, PLACEMENT_EDGE_PAD_PX), containerSize.height - PLACEMENT_EDGE_PAD_PX - effectiveH);

  const centerX = clampCenter(
    unionScreenRect.x + unionScreenRect.w / 2,
    PLACEMENT_EDGE_PAD_PX + effectiveW / 2,
    containerSize.width - PLACEMENT_EDGE_PAD_PX - effectiveW / 2,
  );
  return { placement, centerX, top, collapsed };
}

/** Nature de l'action groupe exécutée depuis la barre contextuelle (S6). */
export type BulkActionKind = 'color' | 'lockSimple' | 'lockProtected' | 'unlock' | 'delete';

/** Élément source du planner d'action groupe — structurel, même sort que DragPlanSource. */
export interface BulkPlanSource extends ElementLike {
  /** 'text' | 'shape' | 'image' : la couleur ne cible que textes et formes (pas de payload color image). */
  type: string;
  lockLevel?: string;
  lockedBy?: string | null;
}

export interface BulkActionPlan {
  /** Ids éligibles, dans l'ordre d'exécution séquentiel « premier refus → arrêt » (politique Q1a). */
  targets: string[];
  /** Toast nommé agrégé des éléments laissés intacts — null quand tout suit (calque planGroupDrag :
   *  émis une fois, jamais par élément). */
  lockNote: string | null;
}

/** Élément protégé posé par un AUTRE membre : refus serveur garanti (refusesProtected côté serveur)
 *  — jamais ciblé par aucune action groupe (INV-2). Un verrou simple, ou le propre protégé du
 *  poseur courant, reste modifiable (« réversible par tous », E02 préservé). */
function isForeignProtected(element: BulkPlanSource, pseudo: string | null): boolean {
  return element.lockLevel === 'protected' && element.lockedBy !== pseudo;
}

/** Planner d'action groupe calqué sur planGroupDrag : partition éligibles / laissés intacts.
 *  - color : textes/formes DÉVERROUILLÉS seulement (images exclues en silence — pas de payload
 *    color ; verrous cités au toast nommé, même doctrine que le mono E02 où les swatches se
 *    désactivent dès qu'un verrou est posé) ;
 *  - lockSimple / lockProtected / unlock / delete : tout sauf protégé autrui — le serveur refuse
 *    déjà ces PATCH/DELETE (refusesProtected), le repli « — » agrège les poseurs anonymes. */
export function planBulkAction(
  elements: ReadonlyArray<BulkPlanSource>,
  selectedIds: ReadonlySet<string>,
  action: BulkActionKind,
  pseudo: string | null,
): BulkActionPlan {
  const targets: string[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if (!selectedIds.has(element.id)) continue;
    let eligible: boolean;
    switch (action) {
      case 'color':
        eligible = (element.type === 'text' || element.type === 'shape') && (element.lockLevel ?? 'none') === 'none';
        if (!eligible && element.lockLevel !== undefined && element.lockLevel !== 'none' && (element.type === 'text' || element.type === 'shape')) {
          owners.add(element.lockedBy ?? '—'); // texte/forme verrouillé laissé intact → nommé au toast
        }
        break; // image non ciblée : exclusion silencieuse (aucun payload color), jamais citée.
      default:
        eligible = !isForeignProtected(element, pseudo);
        if (!eligible) owners.add(element.lockedBy ?? '—');
    }
    if (eligible) targets.push(element.id);
  }
  // Formulation neutre sur la suite (revue S6 ADV-4/EDGE-1) : aucune affirmation « le reste suit » —
  // une sélection entièrement protégée autrui produit des cibles vides et un toast mensonger.
  // Le toast nommé reste émis dès qu'un verrou est laissé intact : jamais d'échec muet (INV-2).
  const lockNote =
    owners.size > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) intact(s).`
      : null;
  return { targets, lockNote };
}

/** État actif d'un swatch en mode groupe (revue S6 VG-1) : l'anneau ne s'affiche que s'il existe au
 *  moins une cible couleur ET toutes les cibles la partagent — dérivation extraite du composant vers
 *  le harnais pur (precedent planGroupDrag extrait « pour la politique sans couverture », revue VG-3). */
export function swatchColorActive(
  targets: ReadonlyArray<string>,
  elements: ReadonlyArray<ElementLike & { payload?: { color?: unknown } }>,
  color: string,
): boolean {
  if (targets.length === 0) return false;
  const byId = new Map(elements.map((element) => [element.id, element]));
  return targets.every((id) => byId.get(id)?.payload?.color === color);
}

/** Résultat du commit groupe : `ok` seulement si toutes les cibles ont réussi ; `done` = nombre
 *  effectivement persisté avant l'arrêt éventuel. */
export interface BulkCommitResult {
  ok: boolean;
  done: number;
}

/** Exécuteur séquentiel « premier refus → arrêt » des actions groupe (calque commitGroupDrag —
 *  politique Q1a actée 2026-12-09, reprise sans innovation pour S6) : un appel par cible ; au premier
 *  refus (retour false — toast serveur déjà émis par la vue), les cibles suivantes NE sont pas
 *  tentées. Persistance partielle assumée ; refreshElements() realigne l'affichage (INV-2 /
 *  matrice « Refus mid-séquence »). Pur vis-à-vis du réseau : testable hors DOM. */
export async function commitBulkAction(
  targets: ReadonlyArray<string>,
  apply: (id: string) => Promise<boolean>,
): Promise<BulkCommitResult> {
  let done = 0;
  for (const id of targets) {
    const ok = await apply(id);
    if (!ok) return { ok: false, done };
    done += 1;
  }
  return { ok: true, done: targets.length };
}
````
