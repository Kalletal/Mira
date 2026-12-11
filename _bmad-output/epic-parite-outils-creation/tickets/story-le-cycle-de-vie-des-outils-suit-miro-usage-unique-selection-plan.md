---
title: 'Cycle de vie des outils façon Miro : usage unique, Sélection ⇄ Hand, pan clic droit'
type: feature
ticket: 1
created: '2026-12-11'
status: built
baseline_revision: '9e85ca2'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/ToolRail.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/tests/selection.test.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - app/docs/manual-tests.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04 · INV-1, INV-2 · OKR-2

**Problem:** Mira garde l'outil armé après un posage (persistance S4 REQ-10) et n'a ni mode Hand (H/V), alors que la doc officielle Miro impose des outils à usage unique avec bascule Sélection ⇄ Hand ; le ticket annule explicitement cette persistance (renégociation demandeur 2026-12-11).

**Approach:** Consommer `pendingTool` dès le clic de posage texte/forme (retour Sélection — décision demandeur 2026-12-11 : la consommation est synchrone au clic, un refus serveur toasté INV-2 consomme aussi l'outil), et ajouter un mode Hand pur navigation : recliquer la flèche Sélection ou H l'active (curseur grab, marquee désarmé, drag gauche panse), V revient à Sélection sans toucher la sélection. REQ-02 (Échap) et REQ-04 (pan clic droit + menu natif avalé) sont déjà livrés dans le code — cette story les protège par régression.

## Boundaries & Constraints

**Always:**
- INV-1 — Moteur canvas intact : coordonnées monde, zoom molette au pointeur 25–400 %, marquee et pan existants (Espace+drag, bouton central) rigoureusement préservés ; les tests ZOM/PAN restent verts.
- INV-2 — Refus nommé : un posage refusé côté serveur affiche son toast nommé (chemin existant conservé).

**Never:**
- Ne pas changer : marquee clic-glisser sur le fond en mode Sélection, gestes de drag d'éléments, cycle de vie du commentaire livré E03 (il reste consommé au posage comme aujourd'hui — la doc Miro l'exempte, écart connu non renégocié ici).
- Ne pas toucher à `viewport.ts` (lecture seule) ni aux modes Hand/lasso additionnels (non-goal v1).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Texte posé depuis outil armé (fond ET élément) | Outil T armé → clic sur le canvas | Le texte est posé et `pendingTool` revient à null — rail en Sélection, curseur default ; idem pour chaque posage suivant | Refus serveur : toast nommé INV-2 ; l'outil est consommé pareil (retour Sélection) |
| REQ-01 | Forme posée depuis son outil armé | Rectangle/Ellipse/Losange armé → clic | La forme est posée, retour Sélection immédiat | Idem texte |
| REQ-02 | Échap avec outil armé + sélection existante | Outil armé, 2 éléments sélectionnés → Échap (hors champ) | Outils désarmés, panneau/panneau-image inchangés si présents, SÉLECTION INCHANGÉE ; cascade « une couche par appui » préservée | — |
| REQ-03 | Recliquer la flèche Sélection active | Clic sur le bouton alors qu'il est actif et aucun outil armé | Mode Hand activé : curseur grab partout, drag gauche panse, marquee désarmé ; recliquer → retour Sélection | — |
| REQ-03 | Touche H / V hors zone de saisie | `h` (sans modificateur) puis `v`, sélection non vide existante | H active Hand ; V revient à Sélection SANS effacer la sélection | Dans un champ ou avec Ctrl/Meta/Alt : aucune bascule (frappe native préservée) |
| REQ-03 | Outil armé puis H | Texte armé → `h` | Hand prend le relais, outil désarmé (comme T/R/O/D qui se remplacent mutuellement) | — |
| REQ-04 | Drag bouton droit depuis le fond et depuis un élément | Pointer down bouton 2 + glisser, relâcher ailleurs | Le board panse jusqu'au relâchement ; aucun élément déplacé ni persisté ; marquee non déclenché ; menu contextuel natif absent | Perte de capture : geste interrompu proprement (onBackgroundCancel existant) |
| INV-1 | Suite complète avant/après | `npm test` | 199 tests verts dont ZOM/PAN/marquee — aucun moteur touché | Tout échec = blocage |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx:183` -- `pendingTool` state ; projection rail au ~L2164 (`activeTool={pendingTool ? … : 'select'}`) et handler `onArm` via `pendingToolFromArm`.
- `app/web/src/views/CanvasBoard.tsx:1296-1305` -- posage depuis le FOND : branche outil armé → `placeTextAt`/`placeShapeAt`, l'outil RESTE armé (commentaire S4 REQ-10 à récrire). Commentaire déjà consommé (`setPendingTool(null)`) — préserver.
- `app/web/src/views/CanvasBoard.tsx:1395-1408` -- posage depuis un ÉLÉMENT : même branche dupliquée, même changement de consommation.
- `app/web/src/views/CanvasBoard.tsx:1287` -- pan : `button === 2 || button === 1 || (button === 0 && spacePan)` — REQ-04 déjà livré ; ajouter le mode Hand à ce garde comme au passe-plat élément (`onElementPointerDown` L1618) et à la classe `.pan-ready` (L2203).
- `app/web/src/views/CanvasBoard.tsx:1859-1867` -- cascade Échap : `if (pendingTool)` désarme sans toucher la sélection — REQ-02 déjà conforme, ne pas changer l'ordre.
- `app/web/src/views/CanvasBoard.tsx:1960` -- `resizeEntriesForFrame = pendingTool || spacePan ? [] : …` — étendre au mode Hand (poignées masquées).
- `app/web/src/views/CanvasBoard.tsx:2212` -- `onContextMenu={preventDefault}` sur le conteneur — REQ-04 « menu natif absent » déjà en place.
- `app/web/src/selection.ts:63-90` -- `ArmableTool`, `ARM_SHORTCUTS`, `boardKeyAction()` : pur testé, point d'ajout de `h → { arm: 'hand' }`.
- `app/web/src/components/ToolRail.tsx:132-142` -- bouton Sélection (`onClick={() => onArm('select')}`) — recliquer doit basculer en Hand ; type `Props.activeTool: ArmableTool`.
- `app/web/src/styles.css:618, 963, 1382` -- `.pan-ready` (grab partout), `.placing` (crosshair), bloc final grab/grabbing l'emportant — réutiliser `.pan-ready` pour Hand, aucune nouvelle règle CSS attendue.
- `app/web/tests/selection.test.ts:220-265` -- describe « S4 tool-rail » : conventions node:test + assertions FR ; y ajouter les cas H/V et le cycle de consommation.
- `app/docs/manual-tests.md:352-360` -- RAIL-2 documente la persistance ANNULEE (« l'outil reste armé entre les clics ») — à réécrire ; RAIL-4 (cascade Échap) reste valide.
- À NE PAS TOUCHER : `viewport.ts`, tests `viewport.test.ts`/ZOM/PAN, composeur commentaire E03 (`commentDraft`), chemin refus serveur des posages (toast INV-2).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- ajouter `'hand'` à `ArmableTool`, entrée `h: 'hand'` dans `ARM_SHORTCUTS`, et un pur `pendingToolAfterPlacement(tool)` (texte/forme → null ; commentaire → inchangé) documenté REQ-01 -- logique de cycle testable hors DOM comme exigé par la matrice.
- [x] `app/web/src/views/CanvasBoard.tsx` -- état mode Hand ; dispatch clavier `{arm:'hand'}` (désarme pendingTool, active Hand) et tout autre armement quitte Hand ; consommer l'outil aux DEUX sites de posage via `pendingToolAfterPlacement` ; étendre les gardes pan/spacePan + `.pan-ready` + poignées au mode Hand ; réécrire les commentaires S4 « persistant » -- cœur du changement.
- [x] `app/web/src/components/ToolRail.tsx` -- bouton Sélection : recliquer l'état actif bascule en Hand (title/aria mis à jour V/H) ; doc de tête et type alignés sur usage unique -- REQ-03 côté rail.
- [x] `app/web/tests/selection.test.ts` -- cas purs : h/v hors champ, inField/modificateurs intouchés, `pendingToolAfterPlacement` (text/shape → null, comment → conservé) -- matrice + verification story.
- [x] `app/docs/manual-tests.md` -- réécrire RAIL-2 en « posage unique, retour Sélection » ; ajouter les gestes Hand et pan clic droit depuis un élément -- doctrine navigateur du repo.

**Acceptance Criteria:**
- REQ-01: WHEN un texte ou une forme est posé depuis son outil armé (fond ou élément), THEN le rail revient à Sélection immédiatement — y compris après un refus serveur toasté (INV-2).
- OKR-2: WHEN la story est livrée, THEN les gestes quotidiens (poser, naviguer Hand) suivent le contrat Miro documenté sans re-cliquer l'outil ni sortir du clavier.

## Implementation Notes

- Implémentation directe (pas de sous-agent d'implémentation disponible dans cette session) — les fichiers `context:` ont été chargés avant édition.
- Consommation synchrone au clic aux DEUX sites de posage via le pur `pendingToolAfterPlacement` (`app/web/src/selection.ts`) ; la branche commentaire E03 est inchangée (consommation à la source).
- Mode Hand = état `handMode` distinct de `pendingTool`, piloté par un helper unique `armTool()` partagé clavier/rail ; `'hand'` ajouté à `ArmableTool` avec garde `null` dans `pendingToolFromArm`.
- Curseur grab : réutilisation stricte de la classe `.pan-ready` existante — **aucune modification CSS** (`styles.css` non touché).
- Pan droit (REQ-04) : déjà livré dans le code avant cette story (branche pan bouton 2 + `onContextMenu preventDefault`) — vérifié par relecture, protégé sans changement de code.
- Surfaces Hand étendues au-delà du plan initial pour cohérence : passe-plat poignées de resize (`onResizeHandlePointerDown`), annulation d'un resize en cours à l'activation de Hand (effet existant), double-clic fantôme écarté, poignées masquées.
- Vérification exécutée : `npm run typecheck` propre ; `npm test` 203/203 verts (baseline 199 + 4 nouveaux cas S1).

## Plan Change Log

## Review Triage Log

Passe Quick (lentille `quick` lancée via le mécanisme de sous-agent ; sortie = notes d'inspection, chaque observation vérifiée puis jugée ci-dessous — aucune liste de findings formelle n'a été produite).

- **Escape/Annuler la sélection ne quitte pas Hand** — verdict : `false`. La clause gelée REQ-02 porte sur « WHILE un outil est armé » (outils posants) ; les sorties du mode Hand spécifiées sont recliquic/V/H (REQ-03, EXPERIENCE.md) — Échap n'est jamais spécifié pour quitter un état de navigation. Aucun tort contre l'intention tracée.
- **`pendingToolAfterPlacement(comment)` morte aux sites d'appel** — verdict : `false`. La branche commentaire retourne avant d'atteindre le pur aux DEUX sites ; la clause documente et teste un contrat conservé pour les appelants futurs des stories S2/S3 (notes posées sur leurs tickets) — aucun tort utilisateur ni développeur nommé.
- **Le bouton Sélection n'affiche pas d'état Hand** — verdict : `false`. Conception assumée consignée au Design Notes (« pas de bouton Hand dédié » ; ordre du rail = périmètre story S4, frontière Never du plan) ; REQ-03 exige curseur grab + marquee désarmé + bascules, tous livrés.
- **Numérotation RAIL hors ordre dans `manual-tests.md` (1‑2‑7‑3)** — verdict : `low`, route patch. Réel et causé par ce changement ; la correction est un déplacement de bloc direct — appliqué moi-même puis vérification rejouée.
- **Références résiduelles à la persistance outil dans `manual-tests.md`** — verdict : `false`. Grep « reste armé / restent armés / persistant » : seuls des hits hors périmètre (section HOME bascule localStorage) ; RAIL-2 réécrit, aucune référence annulée ne subsiste.

## Design Notes

- Mode Hand = état de navigation du board, PAS un `pendingTool` : il ne pose rien et ne doit jamais interférer avec le cycle d'armement existant. Projection rail : `pendingTool ? mapped : handMode ? 'hand' : 'select'`.
- Pan en mode Hand réutilise EXACTEMENT la branche pan de `onPointerDown` (`button === 0 && (spacePan || handMode)`) — pas de nouveau moteur de geste ; le CSS `.pan-ready` fournit déjà grab/grabbing partout.
- Consommation SYNCHRONE au clic (avant l'`await` du posage) : le plus simple et couvre d'emblée le refus serveur (retour Sélection même sur toast INV-2). Exemple de garde aux deux sites :

```tsx
const tool = pendingTool;
if (tool) {
  if (tool.kind === 'comment') { setCommentDraft(pointerWorld(event)); setOpenThreadId(null); setPendingTool(null); return; } // inchangé E03
  const placed = tool;
  setPendingTool(pendingToolAfterPlacement(tool)); // usage unique — retour Sélection au clic
  if (placed.kind === 'text') void placeTextAt(pointerWorld(event));
  else void placeShapeAt(pointerWorld(event), placed.shape);
  return;
}
```

- Recliquer la flèche : le bouton reste l'unique ancrage Select ⇄ Hand (pas de nouveau bouton rail — l'ordre/rail complet est story S4 de cette épopée, ref « le-rail-affiche-l-ordre-miro »).

## Verification

**Commands:**
- `cd app && npm test` -- expected: 199+ tests verts dont ZOM/PAN/marquee et les nouveaux cas selection.test.ts (aucun échec = INV-1 tenue).
- `cd app && npm run typecheck` -- expected: aucune erreur tsc.

**Manual checks (CLI non applicable) :**
- Suivre la section réécrite de `app/docs/manual-tests.md` : deux textes de suite, bascule V/H et recliquic, pan bouton droit depuis le fond ET depuis un élément, Échap qui désarme sans vider la sélection ; recharger — rien n'a bougé côté données.