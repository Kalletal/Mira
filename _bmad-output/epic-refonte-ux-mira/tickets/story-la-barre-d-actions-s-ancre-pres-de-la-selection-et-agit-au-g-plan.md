---
title: 'La barre d''actions s''ancre près de la sélection et agit au groupe multi-sélection'
type: feature
ticket: '6'
created: '2026-12-10'
status: built
baseline_revision: 'af1eef79cd726efe67f5ac9bd86ff3b1a74019f3'
route: full
route_source: auto
risk: medium # math d'ancrage + sémantique de mutations groupées, mais moteur canvas/viewport gelé en lecture seule
review: quick
review_source: pinned
lenses_ran: ['adversarial', 'edge-case-hunter', 'verification-gap']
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
- 2026-12-10 (post-revue quick) — correctifs appliqués sans boucle plan : toast nommé reformulé sans « le reste suit » + émis après la séquence uniquement si succès (ADV-2/ADV-4/EDGE-1) ; garde in-flight `bulkInFlightRef` sur les actions groupe (ADV-9/EDGE-5, precedent renameInFlightRef S3) ; clamp vertical du `top` dans le planner — « below » ne peut plus déborder du conteneur (ADV-6/EDGE-2) ; barre masquée (`visibility:hidden`) quand l'union écran n'intersecte plus le conteneur via `rectsIntersect` pur existant (ADV-8/EDGE-4) ; état actif des swatches groupe extrait en pur `swatchColorActive` + cas de test discriminants every/some (VG-1) ; BAR-3 honnêté sur le dépliage manuel en conteneur étroit (ADV-7/EDGE-3) ; artefact `review-quick.md` régénéré — sa v1 embarquait un diff corrompu pour le nouveau composant — regex sed BRE `\+` mal échappée à la génération (ADV-1).

## Review Triage Log

Revue quick exécutée en session externe (protocole fallback step-04 — aucun sous-agent relecteur disponible) ; lenses réellement exécutés : adversarial, edge-case-hunter, verification-gap. Chaque finding → une ligne ; verdict rendu par vérification dans le code.

| Finding | Verdict | Preuve / routage |
|---|---|---|
| ADV-1 artefact review corrompu | medium · **patch appliqué** | Vérifié : 215 lignes `+++ b/…` à la place du corps du composant dans `…plan.review-quick.md` v1 (sed BRE `\+`). La revue elle-même n'a pas été empêchée (reviewer lu depuis l'arbre). Artefact régénéré proprement (v2, contrôle anti-régression inclus) ; aucun code impacté. |
| ADV-2 lockNote écrasée par le refus serveur | medium · **patch appliqué** | Réel : slot toast unique — `showToast(lockNote)` avant la séquence était remplacé dès le premier refus. Corrigé : note émis après la séquence, seulement si aucune cible n'a été refusée ; sans cible, note seule (rien à écraser). |
| ADV-3 focus perdu au démontage de la barre | low · **defer** | Réel mais pré-existant : la barre mono E02 se démontait déjà après suppression avec le même défaut (identique à la baseline af1eef7) ; S6 hérite du pattern sans le régresser. Correctif non trivial : aucun déclencheur naturel ne survit au démontage — décision UX « où rend-on le focus » à trancher (S9 états). Entrée deferred-work. |
| ADV-4 lockNote émise sans cible / message faux | medium · **patch appliqué** | Réel : `owners.size > 0` seul conditionnait la note — sélection entièrement protégée autrui → « action appliquée au reste » mensonger. Reformulation neutre (« …laissé(s) intact(s). ») vraie quel que soit le nombre de cibles ; toast nommé conservé même sans cible (jamais muet, INV-2) ; tests mis à jour. Boutons groupe volontairement non désactivés : le clic reste un refus NOMMÉ, pas un échec silencieux. |
| ADV-5 planner aveugle au chrome flottant (z-index/occlusion rail+zoom+drawer) | low · **defer** | L'AC gelé de la matrice REQ-15 définit le confinement comme « bornes latérales clampées dans le canvas » — littéralement tenu. L'occlusion par le chrome flottant sibling est hors du périmètre capturé ; un fix propre tranche une hiérarchie z globale (S9 états / DESIGN.md). Entrée deferred-work. |
| ADV-6 branche « below » sans garde verticale | medium · **patch appliqué** | Réel et atteignable : sélection haute ET grande → top dépassant `containerSize.height`, clippé par overflow:hidden — violait REQ-15 « entièrement visible ». Corrigé dans le planner pur (top borné `[pad, height-pad-h]`) + cas de test EDGE-2 ; chevauchement visuel de la boîte préféré au clippage en cas extrême. |
| ADV-7 dépliage manuel ignore plan.collapsed | low · **patch appliqué** | Comportement réel mais intentionnel (dépliage explicite prime) ; BAR-3 sure-promettait « clampée dans le canvas ». Doc honnêtée (BAR-3 + ce log) plutôt que re-collapsible — l'utilisateur a explicitement demandé la barre pleine. |
| ADV-8 barre peinte quand la sélection quitte le viewport | medium · **patch appliqué** | Réel : union hors cadre → centerX clampé au bord, chrome fantôme « déconnecté du sujet » (Don't DESIGN.md). Corrigé dans place() : `rectsIntersect` pur existant testé → masquage par `visibility:hidden`, ré-affichage au retour. |
| ADV-9 pas de garde in-flight sur runBulkAction | low · **patch appliqué** | Réel : double-clic = deux séquences concurrentes (PATCH dupliqués, toasts/refresh en interleaving). Corrigé par `bulkInFlightRef` try/finally — precedent renameInFlightRef S3. |
| ADV-10 sélection modifiée en pleine séquence non re-vérifiée | low · **patch appliqué (doc)** | Comportement réel mais cohérent avec la politique gelée Q1a du drag groupé (entrées capturées au geste). Cas non tranché par le plan → griffé en Design Notes (« intention figée au clic ») plutôt que d'innover à la review ; l'alternative (re-vérification + annulation propre) est un choix de politique, pas un correctif trivial. |
| EDGE-1 = ADV-4 (même racine) | medium · **patch appliqué** | Regroupé avec ADV-4 — note reformulée + test du cas « cible vide jamais muette ». |
| EDGE-2 = ADV-6 (même racine) | medium · **patch appliqué** | Regroupé avec ADV-6 — clamp vertical pur + test. |
| EDGE-3 = ADV-7 (même racine) | low · **patch appliqué** | Regroupé avec ADV-7 — doc BAR-3 honnêtée. |
| EDGE-4 = ADV-8 (même racine) | medium · **patch appliqué** | Regroupé avec ADV-8 — masquage par intersection pure. |
| EDGE-5 = ADV-9 (même racine) | low · **patch appliqué** | Regroupé avec ADV-9 — garde in-flight. |
| VG-1 état actif swatch groupe hors harnais pur | low · **patch appliqué** | Trou de couverture réel et vérifié (suite node:test sans assertion sur la dérivation d'état). Corrigé : pur `swatchColorActive` dans selection.ts + 4 assertions discriminantes (every vs some, cible vide, cible fantôme), precedent VG-3 planGroupDrag. |

Aucun finding high/medium route intent_gap ou bad_plan → pas de boucle (`review_loop_iteration` reste 0). Correctifs patch appliqués directement (pas de sous-agent d'implémentation à re-contacter) ; `npm test` 80/80 vert et `npm run build` OK après patch.

## Design Notes

- **Ancrage live sans re-render par frame :** la barre lit l'union des boîtes écran (`elementWorldBox` → `toScreen`) ; wheel/pan mutent `vpRef` sans état — le recalcul est branché dans `applyViewport()` en mutation directe du style (même doctrine que le transform GPU et le positionnement de la grille), pas un state additionné.
- **Sémantique verrous au groupe (calque planGroupDrag) :** ciblés = tous sauf protégé autrui (le serveur refuse déjà — `refusesProtected`) ; un simple lock par tout utilisateur reste modifiable (« réversible par tous », E02) ; les laissés-intacts portent un toast nommé agrégé `{poseurs}` émis une fois, jamais par élément.
- **Couleur au groupe :** swatches affichés si ≥ 1 texte/forme sélectionné (images sans payload color — non ciblées) ; l'état actif d'un swatch ne se déduit plus d'un seul élément : affiché seulement si toutes les cibles partagent la couleur.
- **Compteur `.selection-count` :** le signal visuel multi devient la barre groupée elle-même (Miro-like) ; l'annonce lecteurs d'écran (revue ADV-11 — région aria-live montée en permanence) survit en sr-only dans canvas-area pour non-régression AA.
- **Séquence groupe = « premier refus → arrêt »** : reprise de la politique actée Q1a 2026-12-09 sur le drag groupé (persistance partielle assumée + realignement) — pas de nouvelle politique réseau inventée pour S6.
- **Intention figée au clic (revue quick S6 ADV-10)** : la sélection d'une action groupe est capturée par le planner pur AU CLIQUER ; un changement de sélection pendant la séquence async ne re-vérifie pas les cibles restantes — même sémantique gelée que `commitGroupDrag`/Q1a (entrées du geste capturées au pointer-down). Documenté ici plutôt que de ré-inventer une politique d'annulation à la review.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète verte, nouveaux cas ancrage/planner verts, purs existants intacts
- `cd app && npm run build` -- expected: typecheck + build web sans erreur

