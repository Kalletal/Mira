# Revue quick — itération 0 — plan story-illustrations-defaut-colorees

> Invite autonome pour une session relectrice séparée (idéalement un autre LLM), conformément
> au repli « aucun sous-agent disponible » de bmad-build step-04. Le contenu du plan et le diff
> sont intégrés ci-dessous (diff intégré inline) ; en cas d'écart, régénérer avec
> `git -C /home/gilles/Documents/ProjetsIA/Miro diff 26dc9a3 -- app/` + les fichiers non suivis
> `app/web/src/tileArt.ts`, `app/web/tests/tileArt.test.ts`.

---

Read the plan below — it holds the acceptance criteria and intent (the `<frozen-after-approval>` block is human-owned). Also read, from `/home/gilles/Documents/ProjetsIA/Miro/`: the frontmatter `context:` files (`app/web/src/views/HomeView.tsx`, `app/web/src/styles.css`, `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md`) and the agent instruction files (`AGENTS.md`, `CLAUDE.md`, or equivalents) at the repository root and in `app/` — those are the rules. Then read the unified diff further down — it is the change under review (baseline commit 26dc9a3; untracked files tileArt.ts and tileArt.test.ts included as new-file diffs).

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return your findings as text in your final message; do not route them through any findings-reporting tool the host may offer.

---

## PLAN (story-illustrations-defaut-colorees-plan.md)

---
title: 'Illustration colorée par défaut sur les tuiles des récents'
type: feature
ticket: 'story-illustrations-defaut-colorees'
created: '2026-12-11'
status: in-review
baseline_revision: '26dc9a3'
route: 'full'
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, OKR-2

**Problem:** Les tuiles « éléments récents » affichent le quadrillage fin du board comme aperçu par défaut ; le demandeur veut, comme Miro (vignettes = illustrations colorées, jamais le contenu réel), une composition colorée dans l'esprit de marque sur chaque tuile sans vignette personnalisée.

**Approach:** Générer une composition géométrique colorée en SVG inline, choisie de façon déterministe à partir de l'identité du board (hash de `board.id`) — stable entre rechargements sans stockage, conforme aux couleurs de marque et aux deux thèmes.

## Boundaries & Constraints

**Always:** Aucune invariant INV-N déclarée par la ticket ; les règles d'invariant viennent de `story-tuiles-recents-miro` (done) : vue liste `{components.board-row}`, ouverture des boards (`#/board/{id}`), préférence d'affichage persistée — tout doit rester intact.

**Never:** Ne pas rendre le contenu réel du board (non-goal validé 2026-12-11). Ne pas toucher à la vignette personnalisée / zone upload — c'est la story sœur `story-vignettes-personnalisees-miro`, qui réinitialisera vers l'illustration livrée ici. Ne pas modifier la recette grille fine partagée de `.template-preview` (cartes templates inchangées).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Vue tuiles, board sans vignette personnalisée | Composition colorée (SVG inline, couleurs de marque) sur toute la surface `.tile-thumb` ; plus aucun quadrillage vide seul ; badge pastille conservé | Aucune erreur attendue |
| REQ-02 | STABILITY | Même `board.id` rechargé / revisité | Même hash → même composition et mêmes teintes à chaque affichage (fonction pure, sans stockage) | — |
| REQ-01/Edge | EDGE_CASE | `board.id` quelconque : vide, long, caractères spéciaux/unicode | Hash défini pour toute chaîne ; rendu jamais de crash ni SVG invalide | Aucune exception propagée au rendu des tuiles |
| REQ-03 | SKELETON | Chargement en cours (`boards === null`) en vue tuiles | Le squelette garde le gabarit `.recent-tile` complet, aperçu 16/9 identique à la tuile peuplée → zéro re-layout au peuplement | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/HomeView.tsx` -- Tuiles récents vers ligne 300 : `.tile-thumb` ne porte aujourd'hui que le badge (l'aperçu vient du fond CSS). Squelettes lignes ~254–268 — géométrie intouchable. Pattern SVG inline existant : vignette template `.template-thumb-grid` (toujours donner width/height explicites au svg).
- `app/web/src/styles.css` -- Recette grille PARTAGÉE `.template-preview, .tile-thumb` vers ligne 368 : sortir `.tile-thumb` du sélecteur partagé. Tokens `:root` lignes 9–24 et `[data-theme='dark']` lignes 78–89 (primary/brand-yellow traversent les thèmes). Tuiles lignes ~485–530.
- `app/web/src/tileArt.ts` -- NOUVEAU module pur (convention src/, importable sans DOM comme `theme.ts`) : hash + données de compositions.
- `app/web/tests/theme.test.ts` -- Gabarit du test node:test sur module pur (+ garde « hors DOM »).
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- Palette : bleu `#4262FF`, jaune `#FFD302`+pâle `#FFF6C9`, encre `#1A1B1E` ; cartes aplaties.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/tileArt.ts` -- CRÉER un module pur : hash stable de chaîne (type FNV-1a, arithmétique 32-bit) + fonction `tileArtFor(boardId)` retournant `{ composition: number, paletteIndex: number }` ; données des compositions en tableaux primitifs purs (rects/cercles/path avec références de jetons couleur), N≥4 compositions variées et palettes dérivées de la marque. Aucune dépendance DOM/React.
- [x] `app/web/src/views/HomeView.tsx` -- RENDRE dans `.tile-thumb` un SVG inline 16/9 piloté par `tileArtFor(board.id)` : formes colorées plein cadre, fills en `var(--tile-art-*)`, badge pastille existant conservé tel quel ; listes et squelettes inchangés.
- [x] `app/web/src/styles.css` -- DÉTOURER `.tile-thumb` de la recette grille partagée (`.template-preview` seul), lui donner bordure + rayon + fond neutre surface-base existants, ajouter les jetons `--tile-art-*` dans `:root` et ajustements lisibles sous `[data-theme='dark']` ; géométrie (aspect-ratio 16/9) strictement inchangée pour REQ-03.
- [x] `app/web/tests/tileArt.test.ts` -- TESTER le module : déterminisme (même id → même sortie, ×2 appels), unicité des compositions couvrant tous les indices/palette valides sur un échantillon d'ids, ids limites (`''`, unicode, long) sans exception ni NaN ; suivre le gabarit `theme.test.ts`.

**Acceptance Criteria:**
- REQ-01: WHEN un board sans vignette personnalisée s'affiche en tuile THEN il montre une composition colorée aux couleurs de marque lisible sur les thèmes clair et sombre, jamais le quadrillage vide seul.
- OKR-2 (mesure) : WHEN la vérification manuelle des deux cas du table est rejouée THEN les critères « plus aucun quadrillage vide seul » et « illustration stable entre rechargements » sont observés à l'identique sans outil supplémentaire.

## Implementation Notes

- Implémenté directement (pas de sous-agent d'implémentation disponible dans cette session).
- Fichiers : nouveau module pur `tileArt.ts` (hash FNV-1a 32 bits + lot GELÉ de 5 compositions × 3 fonds) ; composant exporté `TileThumbArt` rendu dans `.tile-thumb` depuis HomeView ; recette grille partagée scindée — `.template-preview` seule la conserve, `.tile-thumb` prend bordure/overflow propres ; jetons `--tile-art-*` ajoutés en `:root` et `[data-theme='dark']`.
- Décision : teintes de marque traversantes (bleu/jaune sans -dark) ; fonds pastel remplacés par des tons profonds en sombre — le JS ne connaît que les jetons.
- Tests : 8 nouveaux cas dans `web/tests/tileArt.test.ts` dont rendu statique via react-dom/server (pattern déjà utilisé hors DOM) et liaison CSS anti-régression à la manière de theme.test.ts. Correction en cours de route : regex du test qui attrapait `.recent-tile:hover .tile-thumb`, jeton bg double-préfixé.
- Vérification : `npm run typecheck` OK ; suite complète 181/181 au vert (dont tile-art).

## Plan Change Log

## Review Triage Log

## Design Notes

- **SVG inline généré, aucune image binaire** (précédent template-card) : le hash de `board.id` choisit une composition et un accent ; les fills référencent des jetons CSS (`var(--tile-art-*)`) donc le thème sombre s'ajuste sans JS. Rendu type :

```tsx
const art = tileArtFor(board.id);
<svg width={320} height={180} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  {COMPOSITIONS[art.composition].map((shape, i) => <TileShape key={i} shape={shape} />)}
</svg>
```

- **Déterminisme sans stockage** : hash pur de `board.id` (décision demandeur 2026-12-11) — REQ-02 tient par construction, testée unitairement.
- Couleurs = déclinaisons décoratives des teintes de marque uniquement ; sur fond sombre les teintes pâles restent portées.

## Verification

**Commands:**
- `npm --prefix app run typecheck` -- expected: aucune erreur TypeScript
- `npm --prefix app test 2>&1 | tail -5` -- expected: tous les tests passent, dont le nouveau fichier tile-art

**Manual checks (if no CLI):**
- Accueil en vue tuiles : composition colorée sur chaque carte sans vignette, badge conservé ; Clair/Sombre lisibles ; recharger ×2 et changer d'onglet : même illustration par tableau. Captures des deux thèmes pour la ticket.
---

## DIFF (depuis 26dc9a3, fichiers non suivis inclus)

```diff
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index e19a6f5..9e41337 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -23,6 +23,16 @@
   --color-lock-simple: #8a8f98;       /* verrou simple (anti-accident), discret */
   --color-lock-protected: #b08900;    /* verrou protégé, relié au jaune de marque */
 
+  /* Illustration par défaut des tuiles (story-illustrations-defaut-colorees) : teintes
+     décoratives DANS la famille de marque uniquement (DESIGN.md Colors). Le thème sombre
+     les assombrit sous [data-theme='dark'] sans toucher au rendu JS. */
+  --tile-art-blue: var(--color-primary);        /* #4262ff — traversant, jamais de -dark */
+  --tile-art-yellow: var(--color-brand-yellow); /* #ffd302 — traversant */
+  --tile-art-paper: #ffffff;                    /* papier blanc des formes sur fonds pastel */
+  --tile-art-bg-warm: #fbfaf8;                  /* fond pastel = page chaude (surface-page) */
+  --tile-art-bg-blue-pale: #e4e9ff;             /* dérivé pâle du primary — teinte décorative */
+  --tile-art-bg-yellow-pale: var(--color-badge-soft-bg); /* jaune pâle « badge » (#fff6c9) */
+
   /* Thème sombre — variantes -dark, consommées par le bloc [data-theme='dark'] plus bas
      (story-theme-sombre). primary et brand-yellow n'ont volontairement PAS de -dark :
      constantes traversant les deux thèmes (DESIGN.md « Thème sombre »). */
@@ -86,6 +96,12 @@
   --color-line: var(--color-line-dark);
   --color-grid-canvas: var(--color-grid-canvas-dark);
   --color-badge-soft-bg: var(--color-badge-soft-bg-dark);
+  /* Tuiles — illustration par défaut : fonds pastel remplacés par des tons profonds assortis ;
+     bleu/jaune de marque traversent (jamais de -dark) et « papier » suit l'encre claire. */
+  --tile-art-paper: var(--color-ink-on-dark);
+  --tile-art-bg-warm: #303134;                  /* = sunken dark — gris-noyeau */
+  --tile-art-bg-blue-pale: #2c3560;             /* bleu nuit dérivé du primary */
+  --tile-art-bg-yellow-pale: var(--color-badge-soft-bg-dark); /* #4a3f10 */
 }
 
 /* Remplissages invariants rouge/bleu (danger, primary) : jamais de -dark pour ces teintes,
@@ -364,10 +380,11 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   min-width: 176px;
 }
 
-/* Aperçu « canvas vierge » PARTAGÉ : template-card et tuile des récents portent la même recette
-   de grille fine (revue bmad-review 2026-12-10 n°3 — une seule source, pas de dérive future). */
-.template-preview,
-.tile-thumb {
+/* Aperçu « canvas vierge » template-card : recette de grille fine (revue bmad-review 2026-12-10
+   n°3). La tuile des récents EN EST SORTIE (story-illustrations-defaut-colorees) : elle porte
+   désormais une illustration colorée déterministe — le quadrillage vide seul est proscrit (REQ-01).
+   Le sélecteur partagé ne conserve QUE .template-preview ; la bordure de la tuile lui est propre. */
+.template-preview {
   border: 1px solid var(--color-line);
   background:
     linear-gradient(var(--color-grid-canvas) 1px, transparent 1px),
@@ -504,9 +521,21 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
 }
 
 .tile-thumb {
-  position: relative; /* ancre du badge bas-gauche, dans l'aperçu */
+  position: relative; /* ancre du badge bas-gauche et de l'illustration, dans l'aperçu */
   aspect-ratio: 16 / 9;
-  border-radius: var(--radius-md);    /* bordure + recette grille : bloc partagé plus haut */
+  border-radius: var(--radius-md);
+  border: 1px solid var(--color-line);   /* ex-recette partagée — géométrie inchangée (REQ-03) */
+  overflow: hidden;                      /* les formes débordant du viewBox restent dans la carte */
+}
+
+/* Illustration par défaut colorée (story-illustrations-defaut-colorees) : remplit l'aperçu 16/9 ;
+   la boîte vient de .tile-thumb, donc squelette et tuile peuplée ne re-layoutent pas au peuplement. */
+.tile-thumb-art {
+  position: absolute;
+  inset: 0;
+  width: 100%;
+  height: 100%;
+  display: block;
 }
 
 .tile-badge {
diff --git a/app/web/src/tileArt.ts b/app/web/src/tileArt.ts
new file mode 100644
index 0000000..3699e1f
--- /dev/null
+++ b/app/web/src/tileArt.ts
@@ -0,0 +1,103 @@
+/**
+ * story-illustrations-defaut-colorees — module PUR doctrine `templates.ts`/`theme.ts` :
+ * illustration PAR DÉFAUT des tuiles « éléments récents », déterministe par board et testable
+ * hors DOM. Le hash de l'identité du board (aucun stockage) garantit la stabilité REQ-02 entre
+ * rechargements ; les teintes restent dans la famille de marque (DESIGN.md Colors : bleu, jaune +
+ * déclinaisons pâles, papier blanc). Le rendu SVG vit côté vue — ce module ne connaît ni React
+ * ni jetons CSS, seulement des clés de couleur résolues par l'appelant.
+ */
+
+/** Clés de teinte décoratives : résolues en `var(--tile-art-*)` par le renderer (HomeView). */
+export type TileColor = 'blue' | 'yellow' | 'paper';
+
+/** Primitive géométrique du viewBox 320×180 (ratio 16/9 de la tuile). `rotate` en degrés autour
+ *  du centre de la forme — post-its posés « à la main » comme les vignettes Miro. */
+export type TileShape = {
+  kind: 'rect' | 'circle';
+  x: number; y: number; width: number; height: number;
+  color: TileColor;
+  rotate?: number;
+  /** Barre « capsule » — rayon maximal (demi-hauteur) au lieu du coin doux standard. */
+  pill?: boolean;
+};
+
+export interface TileArt {
+  composition: number;
+  paletteIndex: number;
+}
+
+/** Trois fonds pastel (clé de jeton CSS) : papier chaud, bleu pâle dérivé du primary, jaune
+ *  pâle = `--color-badge-soft-bg`. Le thème sombre les assombrit via les mêmes jetons. */
+export const TILE_BG_TOKENS = ['bg-warm', 'bg-blue-pale', 'bg-yellow-pale'] as const;
+
+/** Composition « Mur de post-its » — grille décalée de notes jaune/bleu/papier. */
+const POST_IT_WALL: readonly TileShape[] = [
+  { kind: 'rect', x: 24, y: -18, width: 74, height: 74, color: 'paper' },
+  { kind: 'rect', x: 110, y: 16, width: 80, height: 80, color: 'yellow' },
+  { kind: 'rect', x: 206, y: -10, width: 70, height: 70, color: 'blue' },
+  { kind: 'rect', x: 46, y: 78, width: 84, height: 84, color: 'blue', rotate: 3 },
+  { kind: 'rect', x: 150, y: 102, width: 76, height: 76, color: 'paper' },
+  { kind: 'rect', x: 238, y: 74, width: 90, height: 90, color: 'yellow', rotate: -2 },
+];
+
+/** Composition « Piles de cartes » — trois panneaux empilés en diagonale. */
+const STACKED_CARDS: readonly TileShape[] = [
+  { kind: 'rect', x: 48, y: -30, width: 150, height: 96, color: 'blue' },
+  { kind: 'rect', x: 92, y: 26, width: 150, height: 96, color: 'paper' },
+  { kind: 'rect', x: 136, y: 82, width: 150, height: 96, color: 'yellow' },
+  { kind: 'circle', x: 24, y: 118, width: 56, height: 56, color: 'paper' },
+];
+
+/** Composition « Flux » — grand disque ancré à gauche + barres capsule qui coulent à droite. */
+const FLOW_BARS: readonly TileShape[] = [
+  { kind: 'circle', x: -40, y: 18, width: 150, height: 150, color: 'blue' },
+  { kind: 'rect', x: 96, y: 32, width: 190, height: 30, color: 'paper', pill: true },
+  { kind: 'rect', x: 128, y: 76, width: 158, height: 30, color: 'yellow', pill: true },
+  { kind: 'rect', x: 96, y: 120, width: 190, height: 30, color: 'paper', pill: true },
+  { kind: 'circle', x: 258, y: 122, width: 44, height: 44, color: 'blue' },
+];
+
+/** Composition « Tableau planifié » — barre-titre + deux colonnes + points post-it. */
+const PLANNED_BOARD: readonly TileShape[] = [
+  { kind: 'rect', x: 28, y: 18, width: 264, height: 30, color: 'blue', pill: true },
+  { kind: 'rect', x: 28, y: 62, width: 78, height: 100, color: 'yellow' },
+  { kind: 'rect', x: 121, y: 62, width: 78, height: 100, color: 'paper' },
+  { kind: 'rect', x: 214, y: 62, width: 78, height: 100, color: 'yellow' },
+  { kind: 'circle', x: 44, y: 130, width: 46, height: 46, color: 'blue' },
+];
+
+/** Composition « Bulles » — cercles dispersés de tailles variées, un grand hors-champ à droite. */
+const BUBBLES: readonly TileShape[] = [
+  { kind: 'circle', x: 210, y: -50, width: 180, height: 180, color: 'yellow' },
+  { kind: 'circle', x: 36, y: 40, width: 96, height: 96, color: 'blue' },
+  { kind: 'circle', x: 120, y: -18, width: 56, height: 56, color: 'paper' },
+  { kind: 'circle', x: 96, y: 116, width: 72, height: 72, color: 'yellow' },
+  { kind: 'circle', x: 186, y: 92, width: 40, height: 40, color: 'blue' },
+];
+
+/** Lot GELÉ des compositions par défaut — tout ajout est un renégociation demandeur (même
+ *  discipline que le lot templates). N=5 × 3 fonds = 15 visages distincts. */
+export const COMPOSITIONS: readonly (readonly TileShape[])[] = [
+  POST_IT_WALL, STACKED_CARDS, FLOW_BARS, PLANNED_BOARD, BUBBLES,
+];
+
+/** Hash FNV-1a 32 bits — déterministe par construction entre sessions (REQ-02), défini pour
+ *  toute chaîne y compris vide ou unicode (les couplets surrogés comptent comme deux unités). */
+function hashFnv1a(text: string): number {
+  let hash = 0x811c9dc5;
+  for (let i = 0; i < text.length; i++) {
+    hash ^= text.charCodeAt(i);
+    hash = Math.imul(hash, 0x01000193);
+  }
+  return hash >>> 0;
+}
+
+/** Sélection déterministe de l'illustration d'un board : même id → toujours la même composition
+ *  et le même fond. Fonction pure — aucun stockage, aucune dépendance au moment du rendu. */
+export function tileArtFor(boardId: string): TileArt {
+  const hash = hashFnv1a(boardId);
+  return {
+    composition: hash % COMPOSITIONS.length,
+    paletteIndex: Math.floor(hash / COMPOSITIONS.length) % TILE_BG_TOKENS.length,
+  };
+}
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index beca590..1132244 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -2,6 +2,7 @@ import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNod
 import { ApiError, api, type Board } from '../api';
 import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
 import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS, WEEKLY_GRID_TEMPLATE_ID, templateElements } from '../templates';
+import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../tileArt';
 
 interface Props {
   pseudo: string;
@@ -298,7 +299,10 @@ export function HomeView({ pseudo, onLogout }: Props) {
                       bas-gauche, pied nom puis « Mis à jour » — la liste conserve ses colonnes v1. */}
                   {viewMode === 'grid' ? (
                     <a href={`#/board/${encodeURIComponent(board.id)}`} className="recent-tile">
+                      {/* Tuiles : illustration par défaut colorée (story-illustrations-defaut-colorees)
+                          à la place du quadrillage ; badge pastille conservé au-dessus. */}
                       <span className="tile-thumb" aria-hidden="true">
+                        <TileThumbArt boardId={board.id} />
                         <span className="tile-badge">
                           <span
                             className="board-dot"
@@ -338,6 +342,31 @@ export function HomeView({ pseudo, onLogout }: Props) {
   );
 }
 
+/** story-illustrations-defaut-colorees (REQ-01/REQ-02) — illustration PAR DÉFAUT de la tuile :
+ *  composition colorée déterministe par `board.id` (module pur tile-art), jamais le quadrillage
+ *  vide du board. Le fond pastel porte un jeton --tile-art-bg-* : thème sombre assombri sans JS.
+ *  Dimensions pilotées par le CSS (.tile-thumb-art en absolute inset 0) — la boîte 16/9 vient de
+ *  .tile-thumb, donc squelette et tuile peuplée gardent le même gabarit (REQ-03). */
+export function TileThumbArt({ boardId }: { boardId: string }) {
+  const art = tileArtFor(boardId);
+  return (
+    <svg className="tile-thumb-art" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
+      <rect x={0} y={0} width={320} height={180} fill={`var(--tile-art-${TILE_BG_TOKENS[art.paletteIndex]})`} />
+      {COMPOSITIONS[art.composition].map((shape, index) => {
+        const fill = `var(--tile-art-${shape.color})`;
+        if (shape.kind === 'circle') {
+          return <circle key={index} cx={shape.x + shape.width / 2} cy={shape.y + shape.height / 2}
+            r={Math.min(shape.width, shape.height) / 2} fill={fill} />;
+        }
+        const rotate = shape.rotate === undefined ? undefined
+          : `rotate(${shape.rotate} ${shape.x + shape.width / 2} ${shape.y + shape.height / 2})`;
+        return <rect key={index} x={shape.x} y={shape.y} width={shape.width} height={shape.height}
+          rx={shape.pill ? shape.height / 2 : 8} fill={fill} transform={rotate} />;
+      })}
+    </svg>
+  );
+}
+
 /** Date lisible FR, ou null si la donnée manque (boards jamais touchés avant la migration S8).
  *  Un élément par date : .board-meta est un flex — deux textes bruts fusionnaient en un seul
  *  item nowrap qui débordait des tuiles (~260 px) sans pouvoir se replier. */
diff --git a/app/web/tests/tileArt.test.ts b/app/web/tests/tileArt.test.ts
new file mode 100644
index 0000000..7e15bce
--- /dev/null
+++ b/app/web/tests/tileArt.test.ts
@@ -0,0 +1,111 @@
+import assert from 'node:assert/strict';
+import { readFileSync } from 'node:fs';
+import { fileURLToPath } from 'node:url';
+import { describe, it } from 'node:test';
+import { renderToStaticMarkup } from 'react-dom/server';
+import React from 'react';
+import { COMPOSITIONS, TILE_BG_TOKENS, tileArtFor } from '../src/tileArt';
+import { TileThumbArt } from '../src/views/HomeView';
+
+/** Story-illustrations-defaut-colorees — l'illustration par défaut des tuiles.
+ *  Le rendu navigateur (deux thèmes, screenshots) reste le test manuel documenté dans la story ;
+ *  ici on prouve les cas purs : déterminisme REQ-02, bornes de sélection, ids limites sans crash,
+ *  structure du SVG REQ-01, et la liaison CSS anti-régression (gabarit + tokens des deux thèmes). */
+
+const SRC_CSS = fileURLToPath(new URL('../src/styles.css', import.meta.url));
+
+function sampleIds(count: number): string[] {
+  return Array.from({ length: count }, (_, i) => `board-${i}`);
+}
+
+describe('Illustration par défaut des tuiles (story-illustrations-defaut-colorees)', () => {
+  it('REQ-02 : même board → même sélection, appel après appel et id après rechargement', () => {
+    for (const id of sampleIds(50)) {
+      const first = tileArtFor(id);
+      const again = tileArtFor(id);
+      assert.deepEqual(first, again, `${id} doit retomber sur la même illustration`);
+    }
+  });
+
+  it('Sélection bornée : composition et fond toujours dans les indices declared', () => {
+    for (const id of [...sampleIds(50), '', 'x'.repeat(10_000)]) {
+      const art = tileArtFor(id);
+      assert.ok(Number.isInteger(art.composition) && art.composition >= 0 && art.composition < COMPOSITIONS.length);
+      assert.ok(Number.isInteger(art.paletteIndex) && art.paletteIndex >= 0 && art.paletteIndex < TILE_BG_TOKENS.length);
+    }
+  });
+
+  it('Diversité : un échantillon d’ids couvre TOUTES les compositions et TOUS les fonds', () => {
+    const seenCompositions = new Set<number>();
+    const seenPalettes = new Set<number>();
+    for (const id of sampleIds(400)) {
+      const art = tileArtFor(id);
+      seenCompositions.add(art.composition);
+      seenPalettes.add(art.paletteIndex);
+    }
+    assert.equal(seenCompositions.size, COMPOSITIONS.length, 'chaque composition doit être atteignable');
+    assert.equal(seenPalettes.size, TILE_BG_TOKENS.length, 'chaque fond pastel doit être atteignable');
+  });
+
+  it('Edge : ids vides, unicode et géants → aucune exception, sélection valide', () => {
+    for (const id of ['', 'éàü—🙂🎨', 'x'.repeat(10_000), '<script>"\'']) {
+      assert.doesNotThrow(() => tileArtFor(id));
+    }
+  });
+
+  it('REQ-01 : la tuile sans vignette porte un SVG coloré plein cadre — pas de quadrillage seul', () => {
+    const markup = renderToStaticMarkup(React.createElement(TileThumbArt, { boardId: 'board-x' }));
+    assert.match(markup, /<svg[^>]*viewBox="0 0 320 180"/);
+    // Fond pastel porteur du jeton de palette (premier élément) + formes colorées dedans.
+    assert.ok(markup.includes('fill="var(--tile-art-bg-'), 'le fond doit venir des jetons --tile-art-*');
+    const shapes = markup.match(/<rect|<circle/g)?.length ?? 0;
+    assert.ok(shapes >= 5, `une composition doit être fournie (trouvé ${shapes} formes)`);
+    for (const color of ['blue', 'yellow', 'paper'] as const) {
+      // Chaque teinte de la famille de marque est atteignable dans au moins une composition.
+      assert.ok(
+        COMPOSITIONS.some((composition) => composition.some((shape) => shape.color === color)),
+        `la teinte ${color} doit exister dans le lot`,
+      );
+    }
+  });
+
+  it('REQ-02 (rendu) : deux rendus du même board produisent un markup identique', () => {
+    const render = (id: string) => renderToStaticMarkup(React.createElement(TileThumbArt, { boardId: id }));
+    assert.equal(render('stable-id'), render('stable-id'));
+    // Des boards différents peuvent légitimement retomber sur la même composition ; l’assertion
+    // clé est la stabilité par id, prouvée ci-dessus et ici à l’échelle du markup complet.
+  });
+
+  it('Liaison CSS anti-régression : tuile sortie de la recette grille partagée + tokens des deux thèmes', () => {
+    const css = readFileSync(SRC_CSS, 'utf8');
+    // REQ-01 : .tile-thumb ne doit plus partager le sélecteur grille avec .template-preview.
+    assert.doesNotMatch(css, /\.template-preview\s*,\s*\n\.tile-thumb/, 'recette grille partagée doit avoir cédé la place');
+    // REQ-03 : le gabarit 16/9 de l’aperçu est intact (pas de re-layout au peuplement).
+    // Ancré en début de ligne : ne doit pas attraper « .recent-tile:hover .tile-thumb ».
+    const thumbBlock = css.match(/^\.tile-thumb\s*\{[^}]*\}/m);
+    assert.ok(thumbBlock && thumbBlock[0].includes('aspect-ratio: 16 / 9'), '.tile-thumb garde son ratio 16/9');
+    // Chaque jeton consommé par le rendu est défini. Les teintes de marque traversent les
+    // thèmes (une seule définition — « jamais de -dark »), les fonds et le papier ont un
+    // ajustement sombre dédiés (:root + bloc [data-theme='dark']).
+    for (const token of ['--tile-art-blue', '--tile-art-yellow']) {
+      assert.equal(css.match(new RegExp(`${token}:`, 'g'))?.length, 1, `${token} traverse les thèmes — définition unique`);
+    }
+    // Les jetons de fond portent déjà le préfixe « bg- » dans TILE_BG_TOKENS (cf. renderer).
+    const themedTokens = ['--tile-art-paper', ...TILE_BG_TOKENS.map((t) => `--tile-art-${t}`)];
+    for (const token of themedTokens) {
+      assert.equal(css.match(new RegExp(`${token}:`, 'g'))?.length, 2, `${token} doit exister en clair ET en sombre`);
+    }
+  });
+
+  it('Données gelées : primitives aux coordonnées finies, teintes de la famille uniquement', () => {
+    for (const composition of COMPOSITIONS) {
+      assert.ok(composition.length >= 4, 'chaque composition reste fournie');
+      for (const shape of composition) {
+        for (const value of [shape.x, shape.y, shape.width, shape.height, shape.rotate ?? 0]) {
+          assert.ok(Number.isFinite(value), 'coordonnées toujours finies — aucun NaN au rendu');
+        }
+        assert.ok(['blue', 'yellow', 'paper'].includes(shape.color), `teinte hors famille : ${shape.color}`);
+      }
+    }
+  });
+});
```
