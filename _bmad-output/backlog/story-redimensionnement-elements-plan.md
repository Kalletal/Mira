---
title: 'Redimensionnement des éléments — poignées aux coins, Alt pour les proportions'
type: feature
ticket: 'story-redimensionnement-elements'
created: '2026-12-10'
status: built
baseline_revision: '1aaf82c'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [adversarial, edge-case-hunter, verification-gap]
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (Components — selection-frame)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Interaction Primitives)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06 / OKR-2

**Problem:** Le canvas E02 permet de poser et déplacer formes et images mais aucun geste ne change leurs dimensions : un bloc mal placé ou mal dimensionné doit être recréé. C'est LE geste « ajuster d'une glisse de coin » attendu par la parité Miro (OKR-2, EXPERIENCE.md Interaction Primitives).

**Approach:** Ajouter une couche UI au-dessus du moteur existant : poignées carrées aux coins de la sélection (selon DESIGN.md selection-frame), geste pointeur réutilisant le chemin de la story multi-sélection (coordonnées monde, réservation WS, persistance par PATCH {x,y,w,h} — déjà accepté côté serveur avec clamp 16–4096).

## Boundaries & Constraints

**Always:** Coordonnées monde exactes sous le pointeur ; texte jamais redimensionnable ni porteur de poignées ; verrous (simple/protégé) respectés comme sur le drag de déplacement.

**Never:** Ne pas toucher au moteur E01 — zoom molette, drag de déplacement d'élément, marquee restent intacts ; ne pas modifier le serveur (le PATCH `w`/`h` existe déjà, clamp 16–4096) ; pas d'undo par cette story (E04).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Forme ou image sélectionnée (seule ou dans une multi-sélection) | Sélection contenant ≥1 shape/image | Poignées carrées 8px blanches bordées primary aux coins de la boîte englobante des éléments redimensionnables (DESIGN.md selection-frame, décision demandeur 2026-12-10 : option B façon Miro) ; absentes si la sélection ne contient que du texte | — |
| REQ-02 | Glisse d'une poignée de coin sur une sélection multi-éléments | Pointeur en coordonnées monde | Tous les shapes/images sélectionnés mis à l'échelle proportionnellement, ancrés au coin opposé ; dimensions suivent le pointeur en direct, coin d'ancre fixe ; rendues entières ; textes de la sélection intacts en taille | — |
| REQ-03 | Même glisse avec Alt maintenu | `event.altKey` pendant la glisse | Proportions d'origine conservées (hauteur dérivée de la largeur ou inverse) | — |
| REQ-04 | Relâcher la glisse | Pointeur levé | Nouvelles dimensions persistées par le chemin PATCH existant (E02) ; rechargeant la page, les tailles tiennent | — |
| REQ-05 | Sauvegarde en échec réseau | PATCH refuse / réseau coupé | Rollback visuel vers l'état serveur (`refreshElements()`) + toast nommé (doctrine ELN-1 existante) | patchAndReplace gère déjà ce cas |
| REQ-06 | Texte sélectionné | Sélection = texte seul | Aucune poignée, largeur automatique conservée | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` (~2000 l.) -- état sélection `selectedIds` (L131) ; chemin pointeur à répliquer : `onElementPointerDown` L1115 → `onElementPointerMove` L1212 (`pointerWorld` L730, mise à jour optimiste locale) → `onElementPointerUp` L1255 (commit + ELN-1 restore ~L1294), avec réservation WS `reserveElements` L233 avant geste ; `elementWorldBox` L949 (boîte monde : w/h stockés sinon fallback DOM — source des positions de poignées) ; rendu forme L1969 (`width: el.w ?? undefined`) et image L1990 ; marquee rendu world-layer ~L1725 ; `patchAndReplace` L826 (PATCH puis en erreur toast nommé + `refreshElements()`) ; `showToast` L165.
- `app/web/src/selection.ts` -- helpers purs testables : pattern `planGroupDrag` L162 / `commitGroupDrag`+`CommitResult` L108–140 → les calculs de redimensionnement (ancre, delta monde, Alt, min 16) vivent ici.
- `app/web/src/api.ts` -- `BoardElement` porte `w: number|null`, `h: number|null` ; **le type de `patchElement` L155 omet `w`/`h`** alors que le serveur les accepte — à étendre (seul changement client côté API).
- `app/server/elements-routes.ts` -- PATCH `/api/elements/:id` accepte déjà `w`/`h` avec `clampDim` 16–4096 (L59, L330+) et diffuse `updated` REQ-09a → **aucun changement serveur** ; MIN_DIMENSION=16 est le plancher à respecter côté client.
- `app/web/src/styles.css` -- `.element.selected` outline L969 (selection-frame) ; pattern overlay monde avec contre-échelle d'écran : `.marquee` L975 et `--cursor-inv-scale` (`.element.edit-ring` L1039) → les classes poignées suivent ce pattern pour rester 8px écran quel que soit le zoom.
- `app/web/tests/selection.test.ts` -- tests purs Node (`node --import tsx --test`, script `npm test` dans `app/package.json`) sur `src/selection.ts` : c'est ici que les cas REQ du plan sont unit-testés (pas de vitest, pas de rendu React).
- `_bmad-output/backlog/story-multi-selection-canvas-plan.md` -- précédent livré : même fichier, mêmes chemins pointeur ; son Code Map et ses tests sont le modèle.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- ajouter les fonctions pures du geste (boîte englobante des éléments redimensionnables, plan resize : ancre = coin opposé, échelle groupée depuis le delta + `altKey`, clamp min 16 ; commit : patch `{x?, y, w, h}` par élément) -- testable sans DOM comme `planGroupDrag`.
- [x] `app/web/src/api.ts` -- étendre le type du paramètre de `patchElement` avec `w?: number | null; h?: number | null` -- aligner le client sur le contrat serveur existant.
- [x] `app/web/src/views/CanvasBoard.tsx` -- (a) rendu : overlay monde aux coordonnées de la sélection contenant des formes/images, poignées 8px aux 4 coins + cadre ; (b) geste : pointerdown sur poignée → réservation WS sur l'ensemble redimensionnable non protégé (même garde que le drag groupé), puis delta monde en direct avec maj optimiste `w/h` (et `x` quand le coin tiré est gauche/haut), Alt verrouille les proportions ; (c) relâcher : PATCH `{x,y,w,h}` par élément via le chemin patch/ELN-1 existant — échec = toast nommé + realignement serveur.
- [x] `app/web/src/styles.css` -- classes poignées (8px, blanc, bord primary) avec contre-échelle d'écran comme `.marquee`, curseurs de redimensionnement par coin.
- [x] `app/web/tests/selection.test.ts` -- couvrir chaque ligne REQ de la matrice : échelle groupée multi-éléments avec ancre fixe dans les 4 coins, delta monde entier, Alt = proportions conservées, clamp min, texte exclu des boîtes redimensionnables et du patch.

**Acceptance Criteria:**
- OKR-2 (Verify) : WHEN on ajuste deux blocs existants d'une glisse de coin chacun avec et sans Alt puis qu'on recharge la page, THEN leurs nouvelles tailles sont persistées et affichées au rechargement.
- WHEN un geste de redimensionnement échoue côté serveur, THEN l'affichage revient à l'état serveur sans intervention manuelle (doctrine ELN-1).

## Implementation Notes

## Plan Change Log

- 2026-12-10 — implémentation terminée (5 fichiers du plan, aucun serveur touché). Les maths vivent dans selection.ts (`planGroupResize`, `computeResizeFrame`, `commitGroupResize` + `MIN_DIMENSION=16`) ; CanvasBoard branche pointeur → frame live → PATCH `{x,y,w,h}` via patchAndReplace/ELN-1, avec réservation WS et repli local jumeaux du drag groupé. Alt = facteur uniforme tiré de l'axe dominant du geste (documenté dans le pur + testé). Garde ajoutée en revue du diff : revenir à la géométrie d'origine repeint cette géométrie — l'écran ne reste jamais sur une taille intermédiaire non persistée. Vérification : `npm test` 166/166 (dont 7 nouveaux cas redimensionnement), `tsc --noEmit` propre.
- 2026-12-10 — correctifs de revue appliqués (voir Review Triage Log) : stroke cadre/poignées à 2 px conforme DESIGN.md selection-frame + box-sizing sur l'overlay ; plafond MAX_DIMENSION=4096 répliqué dans computeResizeFrame (frame vue strictement fidèle au PATCH aux extrêmes) ; annulation explicite d'un geste resize actif quand Espace/outil armé se déclenchent en plein geste. Vérification re-tenue : `npm test` 167/167, `tsc --noEmit` propre.

## Review Triage Log

## Design Notes

- **Un seul chemin de geste** : le resize n'est pas un nouveau moteur — c'est `planGroupDrag`/`commitGroupDrag` transposés en dimensions. Les maths vivent dans `selection.ts` (pures, testées Node) ; `CanvasBoard.tsx` ne fait que brancher pointeur → rendu → PATCH.
- **Poignées = overlay monde, pas DOM par élément** : un seul cadre + 4 poignées sur la boîte englobante de la sélection (pattern `.marquee`, contre-échelle écran pour rester 8px à tout zoom). Évite N jeux de poignées et garantit « coin opposé fixe » géométriquement.
- **Décision demandeur 2026-12-10 — option B** : boîtes englobantes façon Miro ; les poignées apparaissent dès que la sélection contient ≥1 forme ou image. Le texte n'entre jamais dans les boîtes redimensionnables (REQ-06) ni dans l'ensemble patché, mais reste éligible au marquee et suit le drag de déplacement comme aujourd'hui. Les éléments protégés par autrui sont exclus du geste, comme le drag groupé.
- **Échelle groupée** : chaque élément se redimensionne vers son propre coin d'ancre (coin opposé à la poignée tirée) ; avec Alt, facteur uniforme dérivé du geste pour conserver les proportions de chacun.
- `IMAGE_MAX_SIDE=360` ne bride que le posage ; le resize peut dépasser cette valeur — les deux bornes du clamp serveur (plancher 16 ET plafond 4096) sont répliquées côté client dans `computeResizeFrame` : la frame vue reste strictement fidèle au PATCH qui partira, ancre comprise (revue ADV-3).
- **Exception Alt documentée (revue ADV-2)** : sous Alt le facteur uniforme conserve les ratios d'origine de CHAQUE élément, sauf si un membre tomberait sous `MIN_DIMENSION` — la borne dure du serveur prime alors sur la conservation du ratio pour ce seul membre. Test dédié dans selection.test.ts.

## Review Triage Log

Revue externe (3 lentilles : adversarial / edge-case-hunter avec claims / verification-gap) collée au chat le 2026-12-10 ; triage Classify vérifié finding par finding contre le code. Correctifs `patch` appliqués à la main (pas de sous-agent d'implémentation dans cette session), re-vérification : `npm test` 167/167 + `tsc --noEmit` propre, diff réécrit.

| Finding | Verdict | Preuve / routage |
|---|---|---|
| ADV-1 — stroke 1,5 px vs DESIGN.md selection-frame « 2px » (styles.css cadre+poignées) | `low` → **patch** | Vérifié : DESIGN.md L130-132 fixe bien `stroke: '2px {colors.primary}'` et `.element.selected` commente 2 px ; l'implémentation posait 1,5 px sans décision tracée. Corrigé : cadre ET poignées à `calc(2px * --cursor-inv-scale)`. |
| ADV-2 — Alt + plancher MIN_DIMENSION cassent les proportions sur groupes hétérogènes | `low` → **patch (doc)** | Vérifié : le relevé au plancher s'applique après le facteur uniforme ; REQ-03 et la matrice (clamp min) se contredisent à l'extrême — une seule lecture possible : la borne dure serveur prime. Documenté dans le pur + Design Notes + test dédié (comportement inchangé, exception tracée). |
| ADV-3 — pas de plafond client ; clamp serveur > 4096 sans compensation d'ancre | `low` → **patch** | Vérifié : aucune borne haute côté client ; au-delà de 4096 le serveur clampe en gardant x/y → dérive d'ancre au relâcher pour les poignées ouest/nord. Corrigé : `MAX_DIMENSION = 4096` répliqué dans computeResizeFrame + tests (se/sw/plafond par axe). |
| ADV-4 — rollback écrit des entiers sur des éléments dont w/h stockés étaient null | `false` | Réfuté à la source : AUCUN chemin de création ne laisse w/h null pour une shape/image — shapes : SHAPE_DEFAULTS serveur (elements-routes L257-262) ; images : placeImageHit porte toujours w/h (repli IMAGE_FALLBACK) et templates.ts porte des dimensions explicites (`w: element.w ?? null` ne voit jamais null dans le lot livré). Le snapshot écrit donc les valeurs stockées telles quelles. |
| ADV-5 + EDGE-1 — démontage du calque en plein geste (Espace/outil armé), nettoyage laissé à lostpointercapture | `medium` → **patch** | Vérifié, atteignable : Space/V-T-R-O/D pendant la glisse passent la condition de montage à [] et détachent le nœud capturant ; sans garde, ref + réservation WS pouvaient rester tenues (gestes suivants bloqués « Une réservation est déjà en cours »). Corrigé : useEffect [pendingTool, spacePan] qui annule explicitement un geste resize actif (même corps que la branche Échap). |
| ADV-6 — aucune voie clavier/AT pour redimensionner | `false` | L'intent exclut le chemin clavier : les six lignes REQ de la matrice gelée sont toutes au geste pointeur, titre « par glisse de coin » compris ; aucune exigence a11y clavier dans la story. Rien de violé par ce diff — candidat backlog a11y si le demandeur le veut (cf. différés Tab-focus existants). |
| ADV-7 — doubles lectures DOM par render (plan + union) | `false` | Réfuté : elementWorldBox ne touche le DOM QUE si w/h stockés sont null — inaccessible pour shapes/images aujourd'hui (même réfutation qu'ADV-4, vérifiée aux chemins de création) ; sinon l'appel est arithmétique pur, sans reflow. |
| ADV-8 — .resize-overlay sans box-sizing : poignées décentrées d'une bordure | `low` → **patch** | Vérifié : enfants absolus ancrés sur le padding edge avec content-box + border 1,5 px → centres des poignées faux au pixel près. Corrigé : box-sizing: border-box sur .resize-overlay. |
| ADV-9 — Suppr pendant la glisse : commit continue sur ids supprimés | `low` → **defer** | Vérifié atteignable mais racine PRÉEXISTANTE : le jumeau drag groupé a exactement la même exposition (le handler clavier n'a jamais de garde croisée avec un geste actif) ; réparer ici casserait la parité des deux chemins. Tracé dans deferred-work.md. |
| ADV-10 — double contour : cadre d'union + outlines .element.selected | `maybe-false` (si vrai : `low`) → **rejeté** | DESIGN.md ne tranche pas la coexistence cadre d'union / outline par élément ; le dommage hypothétique est purement cosmétique. Rejet selon la règle maybe-false-low ; décision demandeur signalée dans le message final — si elle demande la suppression de l'outline, c'est une renégociation design (nouvelle entrée), pas un défaut de ce diff. |
| EDGE-3 — refus de réservation partiel : geste réduit mais cadre affiché sur toute la boîte | `low` → **rejeté** | Vérifié atteignable (decideGesture rend proceed+subset avec deniedNote, presence.ts L61-65) ; collision concurrente rare et temporaire ; le correctif propre fait transiter le sous-ensemble accordé jusqu'à la couche de rendu — au-delà d'une correction directe. Rejet selon la règle low (rencontre improbable + fix non direct). |

Le lens verification-gap n'a trouvé aucun gap : assertions du nouveau bloc recalculées à la main, toutes cohérentes avec l'implémentation ; api.ts = élargissement de type sans impact runtime.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests web passent, dont la nouvelle section redimensionnement de `selection.test.ts`.
- `cd app && npx tsc --noEmit -p . 2>/dev/null || cd app && npm run build` -- expected: compile sans erreur (types w/h du patch).

**Manual checks:**
- Dans un board : sélectionner une forme → poignées aux coins ; glisser un coin → dimensions suivent le pointeur, coin opposé fixe ; avec Alt → proportions tenues ; relâcher puis recharger la page → tailles conservées. Sélection texte → aucune poignée. Coupure réseau au relâcher → rollback + toast nommé.
