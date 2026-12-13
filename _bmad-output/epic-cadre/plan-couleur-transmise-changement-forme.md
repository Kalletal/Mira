---
intent: « au changement des formes, la couleur n'est pas transmise à la nouvelle forme » (retours demandeur 2026-12-13) — route oneshot
baseline_revision: 'cd39fc6'
review: quick
review_source: pinned
lenses_ran: [quick]
status: built
---

## Implementation Notes

- Décision FINALE (après triage revue quick, finding A) : portage du payload.color UNIQUEMENT depuis les stickies ; le texte ne porte que son ENCRE (#1f2328 par défaut côté serveur — TOUTES les lignes texte en ont une), or « une forme n'affiche JAMAIS l'encre comme fill » (miroir selection.ts SHAPE_DEFAULT_FILL) et des colonnes noires avaient déjà été signalées 2026-12-11 (templates.ts) → le texte converti retombe sur le blanc paritaire de posage, comme Miro. (Le premier jet « portage littéral texte compris » a été corrigé en revue — voir Review Triage Log.)
- Le shapeInk par luminance garde l'encre interne lisible sur tout fill.
- barPickShape (CanvasBoard ~3350) : seul site de changement-de-forme affecté — placeShapeAt (pose rail neuve, REQ-07 « jamais noir » gelée) et les miniatures rail (~2004/~3263) ne sont pas des changements de forme.
- Épinglage : e2e picker existant étendu + assertion serveur/pilule sur le kind change d'une forme colorée (fusion validatePayload, non-régression).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TS, tests verts
- `cd app && npx playwright test tests-e2e/pilule-contextuelle.spec.ts --reporter=line` -- expected: spec verte (assertions couleur ajoutées)

**Results (2026-12-13):** typecheck 0 erreur ; 465/465 unitaires verts ; E2E pilule-contextuelle 38/38 verts dont les deux assertions épinglées (couleur portée à la conversion sticky→forme `#fff7ad` ; couleur conservée au changement de kind d'une forme colorée).

## Review Triage Log

Sous-agent quick (Qwen4 épinglé, session edb6033a « Revue quick — couleur transmise au changement de forme »). Vérification de chaque claim contre le code avant verdict.

1. **Portage littéral texte→forme naît quasi-noir** (`barPickShape` vs `elements-routes.ts` : `merged.color ??= DEFAULT_COLOR #1f2328` sur TOUTES les lignes texte) — **véridique, medium**. Le repli blanc n'était atteignable pour un texte que via une ligne corrompue ; l'invariant « une forme n'affiche JAMAIS l'encre comme fill » (selection.ts L1409-1411) et la plainte demandeur 2026-12-11 (« colonnes noires », templates.ts L51-53) contredisent le choix initial. **Patched** : portage borné aux stickies ; texte → SHAPE_PLACE_COLOR (#ffffff, parité Miro). Tripwire E2E ajouté (texte→cylindre naît `#ffffff`).
2. **« Jamais noir » non appliqué côté serveur sur conversion polymorphe** (`base = {}` + défaut encre pour shape ; seul le call-site client envoie la couleur) — **véridique mais pré-existant, low (déferré)**. Hors périmètre oneshot : changer le défaut serveur toucherait l'API entière ; le chemin UI est désormais explicite. À noter pour une future story durcissement serveur.
3. **Mauvaise traçabilité du « REQ-07 »** cité dans les commentaires (le REQ-07 epic-cadre = titres de cadres ; la doctrine « jamais noir » vient de epic-parite-outils-creation, scoping posage) — **véridique, low**. **Patched** : commentaire réécrit sans citation gelée hors-scope (miroirs selection.ts/templates.ts cités à la place).
4. **Regex hex dupliquée inline + carried/fallback non couverts unitairement** (convention « miroir EXACT » du repo) — **véridique, low**. Partiellement adressé : les DEUX issues du portage sont désormais pincées E2E (#fff7ad porté depuis sticky ; #ffffff pour le texte). Refactor d'extraction d'une constante partagée différé (coût/bénéfice faible sur un seul call-site).

PlaceShapeAt et miniatures rail confirmés INTACTS par la revue (conforme au périmètre du plan).