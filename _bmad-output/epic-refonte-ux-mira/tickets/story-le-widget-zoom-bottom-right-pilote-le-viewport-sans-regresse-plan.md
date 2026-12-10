---
title: 'Le widget zoom bottom-right pilote le viewport sans régresser la molette gelée'
type: feature
ticket: '5'
created: '2026-12-10'
status: ready-for-dev
baseline_revision: f338fb1d2ebd78f1e8b820128728476a7cacee94
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Contrôles zoom L61, Accessibility Floor L91–L93)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (pill-floating L68–74, spec widget L161, Don't « zoom muet » L178)
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/viewport.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-13, REQ-14 · INV-1 · OKR-2

**Problem:** Le board n'expose le zoom que via la molette et un label muet « Zoom % » non contrôlable dans le header — les cadrages Miro-like (− / +, menu de pourcentages, ajuster-au-contenu, zoom sur la sélection) sont absents alors que DESIGN.md L178 proscrit le texte muet.

**Approach:** Une pilule flottante bottom-right (tokens `pill-floating` + boutons icônes 40 px comme la tool-rail) pilote le viewport existant via les helpers purs de `viewport.ts` ; le label « Zoom % » du header est remplacé par le widget, sans toucher au moteur molette gelé (INV-1).

**Décisions d'intention (2026-12-10, demandeur : « choisis le comportement idéal en restant conforme à Miro ») :**
- **Pas de − / + = multiplicatif ×/÷ 1,25 centré sur le viewport visible**, borné par MIN/MAX_SCALE — les spines ne fixent pas le pas ; Miro traite ± comme un ajustement progressif du niveau (presets atteints via le menu %, cf. help.miro.com « Toolbars » + community.miro.com : ± = changement de pourcentage gradual, clic sur % = 100 %). Les presets 25/50/100/200/400 restent dans le menu ▾ conforme au REQ-13 gelé.
- **« Ajuster-au-contenu » désactivé (`disabled`) quand aucun élément n'existe** — Miro ne documente pas ce cas ; l'alternative « reset muet » heurterait la règle maison « jamais d'échec muet », et le disabled symétrise avec l'entrée « zoom sur la sélection » du REQ-14.

## Boundaries & Constraints

**Always:** INV-1 — coordonnées monde et zoom molette au pointeur 25–400 % intacts (fonctions `zoomAt`/`wheelFactor`/gestion wheel inchangées, tests ZOM/PAN verts) ; refus nommés INV-2 non concernés (aucun appel réseau dans ce change).

**Never:** Ne pas modifier le handler wheel ni les maths du moteur (`viewport.ts` : ajouts purs à côté, aucune fonction existante retouchée) ; aucun travail serveur ; pas de payloads E03/E04/undo — le widget est un consommateur d'état existant (`selectedIds`, éléments chargés).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-13 | Menu % : preset | Clic sur 25/50/100/200/400 du menu ▾ | Viewport applique le preset, centré sur le centre du viewport visible, borné par `clampScale` ; % affiché mis à jour | Aucune erreur attendue |
| REQ-13 | Pas − / + multiplicatif | Clic + : cible = scale × 1,25 ; clic − : ÷ 1,25 — via `zoomAt(vp, centre du viewport, cible)` | Cadrage centré viewport, borné par MIN/MAX_SCALE ; annonce live mise à jour | À une borne (400 % ou 25 %) le clamp absorbe le clic sans état corrompu |
| INV-1 | Non-régression molette | Molette au pointeur sur canvas | Zoom/pan inchangés — suite de tests ZOM/PAN existante verte sans modification | Échec des tests = bloquant |
| REQ-14 | Ajuster-au-contenu avec éléments | Clic ajuster, ≥ 1 élément visible | Viewport cadre la boîte englobante de TOUS les éléments (marge de sécurité incluse), scale clampé 25–400 % ; cadrage appliqué même quand le contenu tient déjà dans le viewport (centrage + ajustement) | Board vide : entrée `disabled` (décision du jour) — aucun clic possible, pas d'action muette |
| REQ-14 | Ajuster-au-contenu sur board vide | Aucun élément chargé/affiché | Entrée désactivée (`disabled` natif), infobulle convenable Voice and Tone | Aucune action déclenchable |
| REQ-14 | Zoom sur la sélection multi | Clic avec N éléments sélectionnés | Viewport cadre l'union des boîtes des N éléments, scale clampé | Jamais muet — entrée inactive si aucune sélection (ligne suivante) |
| REQ-14 | Pas de sélection | Clic « zoom sur la sélection » sans sélection | Impossible : entrée désactivée (`disabled`, état grisées « bientôt » du chrome non applicable — ici disabled natif + infobulle convenue Voice and Tone) | Aucune erreur possible |
| REQ-13/14 | Menu ouvert, Échap / clic-hors | Popover % ouvert | Fermeture UNE couche (pattern window-capture S3/S4), focus restitué au déclencheur %, canvas intact derrière | Aucune erreur attendue |

</frozen-after-approval>

## Code Map

- `app/web/src/viewport.ts` -- module pur gelé côté moteur : `Viewport{scale,x,y}`, `MIN_SCALE=0.25`/`MAX_SCALE=4`, `clampScale`, `zoomAt(vp,pointer,target)`, `pan`, `toWorld/toScreen`. **Aucun helper fit/bounds** — à ajouter (pur). NE PAS toucher aux fonctions existantes (INV-1).
- `app/web/src/views/CanvasBoard.tsx` -- état viewport `vpRef` L86 ; `applyViewport` L224–L238 (transform GPU + grille, `setZoomPercent` L237) ; wheel non-passif L351–L365 (INTACT — Never) ; `elementWorldBox` ~L369–L377 (boîte monde avec fallback DOM pour `w/h=null`) — réutiliser tel quel pour le fit ; `selectedIds: ReadonlySet<string>` L82 ; label muet à retirer : `<span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>` **L799** (proscrit DESIGN.md L178).
- `app/web/src/api.ts` -- `BoardElement { x, y, w: number|null, h: number|null }` — le fallback DOM d'`elementWorldBox` absorbe les nulls.
- `app/web/src/styles.css` -- pattern S4 `.tool-rail`/`.rail-popover` + precedent S3 `.board-menu(-scrim)` : popover ancré au widget, scrim clic-hors ; tokens pill-floating (padding `--spacing-2/--spacing-3`, `{rounded.xl}` via classe existante) ; z-index 45 comme chrome.
- `app/web/src/components/ToolRail.tsx` -- precedent de composant rail/popover (refs déclencheurs, `closePopover(restoreFocus)`, confinement keydown capture) à répliquer pour le menu %.
- `app/web/tests/viewport.test.ts` -- harnais node --test + tsx existant (`npm test`) : cas du nouveau helper de fit à ajouter ici.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` L61/L75–79/L161, `EXPERIENCE.md` L61/L91–93 -- spec widget + plancher accessibilité (aria-live, focus {colors.primary}, restitution menu).

## Tasks & Acceptance

**Execution:**
- [ ] `app/web/src/viewport.ts` -- ajouter un helper pur de cadrage (`fitToBoxes(viewport-independent): Viewport|null` — boîte englobante + marge de sécurité → scale/x/y clampés 25–400 %) -- aucun code de calcul hors module testable (INV-1).
- [ ] `app/web/tests/viewport.test.ts` -- cas unitaires du fit : cadre l'union, clamp aux bornes, contenu unique, liste vide (comportement OQ-2) -- matrice I/O couverte mécaniquement.
- [ ] `app/web/src/components/ZoomWidget.tsx` -- nouveau composant : pilule flottante bas-droite `[ajuster-au-contenu][−][% ▾ menu 25/50/100/200/400][+][zoom-sur-la-sélection]`, popover % en pattern S3/S4 (confinement capture + focus restitué Échap/clic-hors), `disabled` natif sans sélection -- REQ-13/REQ-14.
- [ ] `app/web/src/views/CanvasBoard.tsx` -- monter `<ZoomWidget>` ; retirer le span « Zoom % » L799 en conservant l'annonce `aria-live="polite"` du pourcentage sur le widget (Accessibility Floor) ; brancher les boîtes éléments (`elementWorldBox`) et la taille du conteneur -- INV-1 : rien d'autre ne bouge.
- [ ] `app/web/src/styles.css` -- bloc `.zoom-widget` ancré bas-droite (ancrage miroir de `.tool-rail`, z-index 45) + styles popover/scrim réutilisant les conventions S3/S4 -- REQ-01 tokens.
- [ ] `app/docs/manual-tests.md` -- section ZOOM-1..ZOOM-6 + « Résultat attendu récapitulatif (S5) » -- doctrine checks manuels S1–S4.

**Acceptance Criteria:**
- REQ-13: WHEN l'utilisateur clique −, + ou un preset du menu %, le board shall appliquer le cadrage borné 25–400 % sans re-layout et la molette au pointeur shall rester inchangée (tests ZOM/PAN verts).
- OKR-2: WHEN un membre recopie une semaine réelle, les cadrages zoom quotidiens ( presets, ajuster-au-contenu, zoom sur sélection ) shall être faisables depuis le widget sans retour à Miro.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

- **Aucun nouveau moteur** : presets et ± passent par `zoomAt(vp, centre du viewport visible, cible)` — le point monde sous le centre reste fixe ; seul le fit ajoute un helper pur à `viewport.ts`, consommé comme `applyViewport(fit(...))`.
- **Menu % = reveal pattern S3/S4** : refs déclencheur + `closePopover(true)` sur scrim et Échap, écouteur window EN CAPTURE ; pas de confinement Tab (precedent explicite).
- **« Zoom % » header remplacé, annonce préservée** : DESIGN.md L178 proscrit le texte muet non contrôlable ; le `aria-live="polite"` existant est transporté sur le pourcentage du widget pour les lecteurs d'écran (EXPERIENCE.md Accessibility Floor).
- **Fit avec marge de sécurité** (~8 % du viewport, jeton spacing) et jamais au-delà de `MAX_SCALE` ni en dessous de `MIN_SCALE`.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète + nouveaux cas fit verts, ZOM/PAN intacts
- `cd app && npm run build` -- expected: typecheck + build web sans erreur