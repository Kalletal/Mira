---
title: 'Formes façon Miro : tracé au drag, clic en fond blanc éditable, popover étendu à 7 formes'
type: feature
ticket: 2
created: '2026-12-11'
status: built
baseline_revision: '082b6ff'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/web/src/components/ToolRail.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/server/index.ts
  - app/server/elements-routes.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-05, REQ-06, REQ-07, REQ-08 · INV-1, INV-2 · OKR-2

**Problem:** Seules rectangle/ellipse/diamond existent et se posent au clic avec un fond sombre par défaut (constat demandeur « rectangle prédéfini sur fond noir »), sans tracé au drag ni édition de texte dans la forme — loin du contrat Miro renégocié 2026-12-11.

**Approach:** Étendre le modèle d'éléments façon Miro : 7 formes (charge additive serveur + types client alignés), tracé au clic-glissé avec prévisualisation live sur le calque monde puis pose à la taille tracée (consommation de l'outil au relâcher — note S2 posée par la story S1), et clic seul = pose en taille par défaut **fond blanc** avec **édition de texte automatique au centre**. REQ-08 est une régression protégée : le redimensionnement libre existant doit rester vert.

## Boundaries & Constraints

**Always:**
- INV-1 — Moteur canvas intact : la prévisualisation du tracé vit sur le calque monde existant ; marquee, zoom molette et gestes drag inchangés ; bornes MIN/MAX serveur (16–4096) clampent le tracé comme les poignées.
- INV-2 — Refus nommé : posage refusé par le serveur → toast nommé, forme non persistée, aucun fantôme à l'écran.

**Never:**
- Ne pas changer : lignes connectées et « Plus de formes » étendu (non-goal v1) ; conversion pense-bête ; les tests resize existants (Alt = proportions) ; la palette d'encre du texte ; `viewport.ts`.
- Ne pas consommer l'outil au ENFONCEMENT pour une forme tracée au drag — seulement au relâcher du geste posant.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05 | Popover Formes ouvert | Clic sur l'entrée Formes du rail | 7 entrées : rectangle, carré à coins arrondis, cercle/ellipse, losange, étoile, triangle, bulle de dialogue — chacune armable ; segment Formes actif tant qu'une forme quelconque est armée (règle S4 conservée) | — |
| REQ-06 | Tracé au drag sur le fond | Rectangle armé → enfoncement + glisser ~300×150 monde | Prévisualisation live de la FORME armée à la taille du geste ; au relâcher : pose exactement à cette taille (w/h monde persistés, clampés serveur 16–4096) et retour Sélection | Refus serveur : toast nommé, pas de forme fantôme (INV-2) |
| REQ-06 / REQ-07 | Geste sous le seuil anti-clic parasite | Clic sans glisser (ou glissement ≤ MARQUEE_THRESHOLD_PX) | Traitée comme clic seul au sens REQ-07 ; aucune prévisualisation figée, marquee non déclenché | — |
| REQ-06 / S1 note | Cohabitation tracé × modes existants | Forme armée + Espace/H (pan), bouton droit, ou clic sur un élément existant | Pan inchangé prime ; clic posant depuis le fond ET depuis un élément conservent la consommation au geste (retour Sélection) — jamais d'outil fantôme | — |
| REQ-07 | Clic seul pose une forme | Rectangle/losange/bulle armé → clic simple sur le fond | Forme posée à sa taille par défaut, **fond blanc — jamais noir** ; curseur texte déjà actif au centre ; frappe immédiate visible dans la forme et persistée | Idem refus INV-2 |
| REQ-08 | Redimensionnement libre | Forme sélectionnée → tirage d'un coin large puis haut ; Alt maintenu | Ratio 100 % libre (carré ↔ rectangle), Alt conserve les proportions — régression des tests resize existants | Comportement livré inchangé |
| INV-1/INV-2 | Suite complète + coupure réseau au relâcher | `npm test` ; réseau coupé pendant le commit du tracé | Tests ZOM/PAN/marquee/resize verts dont defaults serveur 180×120 existants ; rollback visuel + toast nommé, aucune forme fantôme | Refresh réel après refus (pattern ELN-1) |

</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts:32` -- `SHAPES` (figé à 3) et `SHAPE_DEFAULTS` — étendre aux 7 kinds ; les défauts rectangle/ellipse/diamond EXISTANTS sont gelés par test (`server/tests/elements.test.ts:148` attend [180,120]).
- `app/server/elements-routes.ts:82-93` -- `validatePayload` : « content » réservé au texte — assouplir pour les formes (charge additive `content`, ≤ MAX_TEXT_LENGTH) ; le POST accepte déjà w/h clampés (`clampDim`) → tracé persistable sans changement de route.
- `app/web/src/api.ts:31` -- `ElementPayload.shape` union à 3 valeurs — étendre ; `content?` existe déjà (réutilisable pour les formes).
- `app/web/src/selection.ts:65-72, 47-58` -- `ArmableTool` + `pendingToolFromArm` vit dans ToolRail mais est pure : la DÉMÉNAGER ici permet son test pur des 7 kinds (ticket vérif REQ-05) ; raccourcis clavier inchangés (R/O/D seulement).
- `app/web/src/components/ToolRail.tsx:41-49,126-134` -- icônes outline + `shapeEntries` (3 aujourd'hui) + `shapesActive` — porter à 7 ; `pendingToolFromArm` ré-exporté depuis selection.ts.
- `app/web/src/views/CanvasBoard.tsx:1027` -- `placeShapeAt` : accepte une taille optionnelle {w,h}, envoie `color:'#ffffff'` au posage, active l'édition après pose ; branches de posage ~L1345 (fond) et ~L1458 (élément).
- `app/web/src/views/CanvasBoard.tsx:2604+` -- rendu forme : `element-${shape}` + calque `.diamond-fill` (clip-path polygon) — généraliser le motif calque pour les 7 kinds ; aucun texte interne ni textarea aujourd'hui sur les formes.
- `app/web/src/views/CanvasBoard.tsx:~2560-2595` -- pattern édition texte à répliquer : `<textarea className="text-input" autoFocus onBlur=commit onKeyDown Escape→blur>` + `fitTextarea`.
- `app/web/src/styles.css:1219-1231` -- styles `.element-*` / `.diamond-fill` — calques de remplissage par forme (polygon percentages), fond blanc, encre interne lisible.
- À NE PAS TOUCHER : `viewport.ts`, bornes MIN/MAX serveur, tests resize/Alt existants, consommation commentaire E03, `handMode` livré par S1.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/elements-routes.ts` -- étendre SHAPES à 7 kinds + SHAPE_DEFAULTS (existants gelés) ; valider « content » additive pour les formes ; erreurs nommées inchangées en forme.
- [x] `app/web/src/api.ts` -- union `shape` alignée sur le serveur (+ commentaire de charge additive).
- [x] `app/web/src/selection.ts` + `ToolRail.tsx` -- déménager `pendingToolFromArm` dans le pur (re-export côté rail) ; `ArmableTool` étendu aux 7 formes ; popover 7 entrées avec icônes outline et labels FR ; `shapesActive` couvre les 7.
- [x] `app/web/src/views/CanvasBoard.tsx` -- geste de tracé : enfoncement fond + forme armée → trace (prévisualisation monde live, seuil anti-clic existant) ; relâcher > seuil → pose à la taille tracée + consommation ; ≤ seuil → pose clic seul. `placeShapeAt` avec taille optionnelle, fond blanc au posage, édition auto au centre (`setEditingId`) ; rendu des 7 formes (calques clip-path généralisés) + textarea interne centrée persistée par PATCH additive ; consumption déplacé du pointerdown vers la fin de geste pour les formes.
- [x] `app/web/src/styles.css` -- calques `.shape-fill-*` par forme (polygons percentages), fond blanc, encre interne, aperçu de tracé en pointillés {colors.primary}.
- [x] `app/server/tests/elements.test.ts` -- cas : chaque nouveau kind accepté + ses défauts ; content de forme persisté via POST puis PATCH ; kind invalide toujours refusé nommé.
- [x] `app/web/tests/selection.test.ts` -- mapping pur des 7 kinds → `{kind:'shape', shape}` + commentaire conservé (déplacement sans changement de comportement).
- [x] `app/docs/manual-tests.md` -- section « Formes » réécrite : popover 7 formes, tracé au drag (+seuil clic), fond blanc + édition auto, resize libre ; table récap alignée.

**Acceptance Criteria:**
- REQ-05: WHEN l'entrée Formes du rail est ouverte, THEN Mira propose les 7 formes et chacune se pose/tracer comme une forme Miro usuelle.
- OKR-2: WHEN la story est livrée, THEN « recopier la grid hebdo » se fait au clic-glissé (tracer les colonnes) et un clic simple pose un carré blanc éditable aussitôt — sans recharger ni recliquer l'outil.

## Implementation Notes

- **Extension du modèle d'éléments (assumption de ticket déclarée au build)** : un élément `shape` porte désormais un `content?: string` optionnel (texte interne, charge additive POST/PATCH ≤ MAX_TEXT_LENGTH) — toute story ultérieure qui touchera le payload des éléments (barre groupe, realtime, vignette) doit le considérer comme existant. `ShapeKind` vit maintenant dans `api.ts` (source unique client) ; le rail et la vue ne font que re-exporter.
- Effet de bord assumé : `validatePayload` accepte `content` pour `type==='shape'` ; le message d'erreur image devient « textes et les formes » (les textes gardent validation et libellés historiques).
- Test serveur SHP-1 mis à jour : l'exemple de forme invalide était `triangle`, rendu valide par REQ-05 — remplacé par un kind réellement inconnu (`hexagone`) ; le refus nommé est re-vérifié.
- Alignement hors plan strict mais requis par le typecheck : `ThumbElement` (boardThumbArt.ts) élargi à l'union ShapeKind (type-only, rendu de vignette inchangé — schématique).

## Plan Change Log

## Review Triage Log

Lentille `quick` conduite par l'agent principal (pas de sous-agent générique dans ce harnais — déviation d'exécution signalée à l'utilisateur ; prompt Quick suivi à la lettre, revue par inspection seule).

| Finding | Verdict | Evidence |
|---|---|---|
| ToolRail.tsx:200 — commentaire du segment Formes encore limitiste (« popover rectangle / ellipse / losange ») alors que le popover affiche les 7 kinds (REQ-05). Dérive documentaire côté développeur, aucun impact utilisateur. | `low` → **patch** (correction directe d'un commentaire) | Commentaire contredit par `shapeEntries` 7 entrées dans le même composant ; corrigé dans le diff. |

Vérifications négatives notées pendant la revue (aucun finding ouvert) : rendu des formes legacy — le POST serveur garantit toujours un `color` stocké (`merged.color ??= DEFAULT_COLOR`), donc aucun élément orphelin de couleur après élargissement du fallback client ; plus aucune référence résiduelle à `.diamond-fill`/`.element-ellipse` dans `app/web/src` ; jeton `--font-size-ui` présent (styles.css:54) ; consommation au relâcher couverte par le test pur `pendingToolAfterPlacement` ; geste interrompu → outil toujours armé (jamais fantôme).

**Revue complémentaire indépendante (post-build, autorisation demandeur 2026-12-11)** — lentille `quick` rejouée dans une session Bionic autonome sur Qwen4 (règle `_bmad/custom/rules.toml`) ; rapport complet : [story-trace-au-drag-review-findings-Qwen4.md](story-trace-au-drag-review-findings-Qwen4.md).

| Finding | Verdict | Evidence / routage |
|---|---|---|
| F1 CanvasBoard onBackgroundEnd — drag haut/gauche : pose au coin brut du geste vs rectangle normalisé de l'aperçu → forme hors zone tracée. Vérifié : vrai, `normalizeRect` n'était appliqué qu'à la taille. Contradiction REQ-06/OKR-2. | `high` → **patch** (appliqué) | Position ET taille prennent désormais le rectangle normalisé ; section manuelle réalignée. |
| F2 Encre interne figée sombre vs fill encre des formes E02 héritées — édition double-clic illisible sur fonds sombres legacy. Vérifié : réel (`merged.color ??= DEFAULT_COLOR`). | `medium` → **patch** (appliqué) | Nouvelle fonction pure `shapeInk()` (luminance, seuil 0.35) + 4 tests ; branchée au rendu forme/textarea. |
| F3 Vignettes tuiles : posages blancs → rectangles peu contrastés sur fonds pastel pour les boards neufs riches en formes (grids OKR-2). Vérifié : réel côté résultat, mais fix non trivial (art vignette + teintes gelées testées). | `medium` → **defer** | Entrée ajoutée à `_bmad-output/epic-cadre/deferred-work.md` — passe de conception à trancher. |
| F4 manual-tests : section RAIL-2 encore « consommé au clic » pour les formes, titre périmé, table récap absente malgré la tâche. | `low` → **patch** (appliqué) | RAIL-2 reformulé (consommation fin de geste), titre aligné, table récap Formes ajoutée. |
| F5 Docstring `pendingToolAfterPlacement` : « SYNCHRONE au clic » faux pour les formes tracées. | `low` → **patch** (appliqué) | Docstring réécrit : consommation au clic (texte/commentaire) vs fin de geste (formes tracées). |
| F6 Aucun AGENTS.md/CLAUDE.md dans le dépôt — constat de traçabilité, aucun défaut nommé. | `false` | Rejeté : pas un finding (aucun outcome néfaste allégué), simple note de traçabilité du relecteur. |

Après patch : `npm test` 214/214 vert + typecheck sans erreur.

## Design Notes

- Kinds serveur : `rectangle`, `rounded-square`, `ellipse`, `diamond`, `star`, `triangle`, `callout` — ids stables anglais alignés sur l'existant ; labels FR au popover.
- Défauts des 4 nouveaux kinds (miroir des existants, affinables au test manuel — la doc Miro ne chiffre pas ses tailles par défaut) : rounded-square 150×150 · star 160×160 · triangle 170×150 · callout 200×140.
- Fond blanc : `placeShapeAt` envoie TOUJOURS `color:'#ffffff'` aux posages — le sens existant de `payload.color` (remplissage) est préservé, les éléments déjà posés gardent leur couleur stockée ; l'encre interne du texte de forme est fixée sombre via CSS (couleur non spécifiée par les REQs — aucune structure spéculative ajoutée).
- Tracé : ref générique `shapeTraceRef` + état `traceRect` monde calqué sur marqueeRef/MARQUEE_THRESHOLD_PX ; l'aperçu réutilise les classes de forme avec opacité réduite + contour pointillé. Le drag ne part QUE depuis le fond (REQ-06 « glissé sur le fond ») ; depuis un élément, la pose clic seul reste immédiate.
- Édition interne : textarea centrée calquée du texte E02 (`autoFocus`, Escape→blur valide, `fitTextarea`) ; commit PATCH `{payload:{content}}` via mutation réservée — une forme N'EST JAMAIS supprimée sur contenu vide (contrairement au texte E02).

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests verts dont defaults serveur existants [180,120], resize/Alt et ZOM/PAN intacts.
- `cd app && npm run typecheck` -- expected: aucune erreur tsc.

**Manual checks (CLI non applicable) :**
- Tracer une colonne rectangulaire au drag comme la grid hebdo ; poser un clic simple → carré blanc éditable aussitôt ; les 7 formes se tracent, se posent en blanc et se redimensionnent librement ; recharger ×2 — dimensions et textes tiennent.