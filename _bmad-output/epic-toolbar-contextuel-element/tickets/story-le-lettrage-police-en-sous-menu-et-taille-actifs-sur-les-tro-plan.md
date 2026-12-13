---
title: 'Le lettrage : police en sous-menu et taille actifs sur les trois barres'
type: feature
ticket: '6'
created: '2026-12-13'
status: built
review: quick
review_source: pinned
lenses_ran: [quick]
baseline_revision: '10de514a2ff5d89d50d2e0eafe60899e4cead63f'
route: full
route_source: auto
risk: high # extension de la matrice serveur (fontSize hors texte, nouveau champ fontFamily) + rendu du contenu des trois types ; erreur = régression Miro-parity ou écriture non validée
context: [app/web/src/components/SelectionActionBar.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/elements-routes.ts, app/web/src/styles.css]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-11, REQ-12, REQ-13 · INV-T1, INV-T2 · OKR-2

**Problem:** Le contrôle Police des trois barres est une entrée grise « bientôt » sans engine ; le stepper de taille n'existe que sur la barre texte (le serveur rejette `fontSize` hors textes). Aucun catalogue de polices n'est embarqué dans Mira. Conséquence : impossible d'appliquer police et taille à un post-it ou une forme, et le demandeur ne peut pas éditer son lettrage depuis sa barre comme dans Miro.

**Approach:** Embarquer localement un catalogue libre (≥ 41 familles nommées, script fetch sur le pattern `fetch-openmoji.mjs` + service statique), ouvrir un sous-menu Police par barre listant chaque famille rendue dans SA propre police, persister `payload.fontFamily` validé contre l'allowlist serveur avec refus nommé hors catalogue ; élargir la validation serveur `fontSize` [8, 96] aux trois types porte-uses.

## Boundaries & Constraints

**Always:** INV-T1 — moteur canvas/viewport/gestes inchangés (le rendu du CONTENU change, pas le moteur). INV-T2 — matrice verrous E02 intacte : post-it/texte/forme verrouillé ou protégé ⇒ Police et taille désactivés dans la pilule, aucun PATCH émis, refus nommés serveur conservés.

**Never:** touch au menu ⋮ ni à ses grises (« on y reviendra après ») ; pas d'import/upload de polices (catalogue figé ≥ 41 embarqué) ; rien du formatage riche REQ-14..REQ-17 (story S7) ni du trait/opacité des formes (S8) ; câblages couleurs/formes S2–S4 intacts ; `fontSize`/`fontFamily` restent refusés nommément pour image/emoji/frame.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-12 | HAPPY_PATH | Ouvrir le contrôle Police d'une des trois barres | Sous-menu déroulé DANS la barre listant ≥ 41 familles nommées, chaque ligne rendue dans SA propre police | Pas de boutons éparpillés ; fermeture Échap/clic extérieur comme les popovers existants |
| REQ-12/REQ-11 | HAPPY_PATH | Choisir « Roboto » + taille 32 depuis la barre d'un post-it, idem texte et forme | Rendu immédiat du contenu ; `payload.fontFamily` et `payload.fontSize` persistés (PATCH), toujours appliqués après rechargement | Refus nommé E02 conservé si verrou posé entre-temps |
| REQ-11 | EDGE_CLAMP | PATCH `fontSize: 7` puis `99` sur sticky ET shape | Valeurs bornées à 8 / 96 et acceptées, comme les textes (matrice INV-2/E02 inchangée par ailleurs) | Hors numérique : erreur nommée existante « Taille de texte invalide. » conservée |
| REQ-11 | ERROR_TYPE | PATCH `fontSize` sur image/emoji/frame | Refus nommé 400, payload inchangé | Message nommé distinct du rejet hors bornes |
| REQ-13 | ERROR_CAT | Écrire une famille hors catalogue via API (`fontFamily: "Comic Sans X"`) | 400 avec erreur nommée, payload inchangé ; l'UI reste sur la police rendue (aucun changement) | Aucune écriture partielle |
| Miroir rendu | EDGE_DEFAULT | Élément sans `payload.fontFamily` stocké | La pilule affiche la famille RÉELLEMENT rendue (défaut du catalogue appliqué au CSS du contenu), jamais une valeur inventée — doctrine miroirs S2/S3 | — |
| INV-T1 | REGRESSION | Gestes pan/zoom/drag, viewport, marquee pendant l'ouverture du sous-menu | Moteur inchangé ; la pilule capte ses gestes sans les déléguer au canvas (pattern existant) | — |
| INV-T2 | ERROR_CASE | Post-it verrouillé / protégé par autrui sélectionné | Police et taille désactivés dans la pilule, aucun PATCH émis | Refus serveur nommés E02 inchangés |
</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts` -- `validatePayload` L134–138 : garde `fontSize` texte-seul à élargir (text|shape|sticky) + nouveau champ `fontFamily` validé contre l'allowlist embarquée ; constantes MIN/MAX_FONT_SIZE 8/96 déjà là. Refus nommés = pattern `{ error: '« content » ne concerne que…' }`.
- `app/server/app.ts` L486 -- service `/openmoji` en express.static : même recette à reproduire pour servir le catalogue de polices same-origin.
- `app/scripts/fetch-openmoji.mjs` + `app/openmoji/` + `app/server/openmoji-files.ts` -- PRÉCÉDENT complet « jeu embarqué + index JSON + allowlist serveur » (pattern EMOJI_FILE_RE / knownEmojiFiles) à répliquer pour les polices.
- `app/web/src/selection.ts` -- registres purs : `STICKY_BAR_ENTRIES` L1119, `TEXT_BAR_ENTRIES` L1222 (`font-family` text:'Noto Sans' figé), `SHAPE_BAR_ENTRIES` L1368 ; partitions `*_WIRED_CONTROLS` (sticky {color,lock}, texte {font-size,color,lock}, forme {shape,color,fill,lock}) — `font-family` à câbler partout + `font-size` sur sticky/forme ; planners `planStickyBar/planTextBar/planShapeBar` : ajouter miroir `currentFontFamily` (et `currentFontSize` aux plans sticky/forme), constants MIN/MAX déjà exportées, `planFontSizeStep` L1314 réutilisable tel quel. Séparateurs (`*_BAR_SEPARATORS_AFTER`) inchangés.
- `app/web/src/components/SelectionActionBar.tsx` -- `renderStickyControl` (~L512) / `renderTextControl` (~L586) / rangée forme : stepper texte déjà câblé (valeur miroir + ▴/▾ → `onFontSizeStep`) = patron à étendre aux deux autres ; popovers couleur (`stickyColorOpen`, palette, refs de bouton) = patron de popover/sous-menu pour la liste Police.
- `app/web/src/views/CanvasBoard.tsx` -- handler `barFontSize` L3273 (garde `type !== 'text'` à élargir) et `barShapeChange` L~3290 comme patron du nouveau `barFontChange` (mutateReserved + PATCH payload + recordPatchGesture before/after, geste sans effet = pas de round-trip) ; rendu DOM des contenus : branche texte (~L4101, déjà fontSize inline défaut 16), shape/sticky (`shape-content` / `sticky-content`, spans ~L4183/L4225) — appliquer family+size ici ; montage pilule ~L3942 (props à étendre).
- `app/web/src/styles.css` -- variables police L53–57, styles contenu L1992/2044–2070 (`--font-ui: 'Inter'…` NON embarqué — fallback système ≠ mirror véridique) ; `.sticky-ctl[data-control='font-family']` L1643 existe déjà pour la forme du contrôle.
- Tests -- `app/server/tests/elements.test.ts` (matrice payload, helpers.ts), `app/web/tests/selection.test.ts` (attendus registres/planners à mettre à jour : font-family n'est plus grisée ; comptage ≥ 41), e2e `app/web/tests-e2e/pilule-contextuelle.spec.ts` (+ `pilule-regression.spec.ts` rejoué pour INV-T1).

## Tasks & Acceptance

**Execution:**
- [x] `app/scripts/fetch-fonts.mjs` -- NOUVEAU : télécharge ≥ 41 familles OFL/Apache (subset latin woff2) depuis Google Fonts, écrit les fichiers dans `app/fonts/` + `index.json` (id stable anglais, nom d'affichage, fichier) + une feuille `font-faces.css` (@font-face par famille) ; idempotent comme fetch-openmoji. Les binaires sont commités (embarqués).
- [x] `app/server/app.ts` + NOUVEAU module allowlist serveur (recette openmoji-files.ts, ex. `font-catalog.ts`) -- servir `/fonts` en express.static ; `knownFontFamilies()` lit l'index embarqué — même double garde que les émojis, jamais un chemin libre.
- [x] `app/server/elements-routes.ts` -- élargir la garde `fontSize` aux types porte-uses (text|shape|sticky), message nommé distinct si hors ces types ; ajouter la branche `fontFamily` : string ≤ borne raisonnable, id présent dans l'allowlist sinon erreur nommée 400 « Police inconnue… », payload inchangé au refus.
- [x] `app/web/src/styles.css` + feuille générée importée -- @font-face ×41 ; donner aux contenus texte/shape/sticky une font-family EXPLICITE : celle de `payload.fontFamily` si stockée, sinon le défaut du catalogue (voir Design Notes) — miroir véridique garanti.
- [x] `app/web/src/selection.ts` -- câbler `font-family` dans les trois partitions wired + `font-size` sur sticky et forme ; ajouter aux plans les miroirs `currentFontFamily` (+ `currentFontSize` sticky/forme, défauts alignés rendu serveur) ; NE PAS fusionner les partitions par type ni toucher séparateurs/labels des autres entrées.
- [x] `app/web/src/components/SelectionActionBar.tsx` -- Police devient un bouton actif ouvrant le sous-menu de polices DANS la barre (liste ≥ 41, chaque ligne rendue dans sa famille via la feuille @font-face ; fermeture Échap/clic extérieur — même mécanique que les popovers couleur existants) sur les trois rangées ; stepper sticky/forme câblé comme celui du texte (miroir + onFontSizeStep).
- [x] `app/web/src/views/CanvasBoard.tsx` -- nouveau handler `barFontChange(id)` (patron barShapeChange : garde déverrouillé, geste sans effet = pas de PATCH) ; élargir la garde type de `barFontSize` aux trois types porte-uses ; appliquer family/size dans les branches shape/sticky/texte du rendu d'élément.
- [x] Tests -- unit serveur (`elements.test.ts` : clamp sticky/shape 7→8 et 99→96, fontFamily hors catalogue refusée nommée payload inchangé, fontSize sur image refusé nommé) ; unit web (`selection.test.ts` : mis à jour — font-family câblée, miroirs currentFontFamily/currentFontSize, comptage catalogue ≥ 41) ; e2e `pilule-contextuelle.spec.ts` (≥ 41 lignes nommées rendues dans leur police, choix Roboto+32 sur les trois types persisté au reload, verrou ⇒ contrôles désactivés sans PATCH).

**Acceptance Criteria:**
- OKR-2: WHEN un membre pose post-it/texte/forme puis édite lettrage depuis sa barre (police + taille) sans ouvrir Miro, chaque changement est rendu immédiatement et survit au rechargement du board.
- REQ-13: WHILE le sous-menu est ouvert, le nombre de lignes nommées affichées shall être ≥ 41 et chaque ligne rendue dans la police qu'elle nomme.
- Never-check: WHEN on ouvre le menu ⋮ après le lettrage, ses entrées et grisures « bientôt » sont inchangées (aucun diff fonctionnel sur ce chemin).

## Implementation Notes

## Plan Change Log

## Review Triage Log

Passe quick (lentille en session dédiée Qwen4, constats dans /tmp/lens-quick-story6-findings.md) — verdicts : 0 high · 1 medium · 2 low · 3 false/maybe-false.

- **Catalogue non commité (`?? app/fonts/`)** — `false` : les woff2 + index.json + font-faces.css EXISTENT sur disque (45 familles, ~940 Ko) et sont le livrable « commités » prévu par la tâche du plan ; leur absence du diff de revue tient au staging texte-only des binaires (`??` = non suivis, JAMAIS ignorés — .gitignore vérifié). Le commit final du build les inclut. Défaut de code : aucun.
- **L'undo matérialise le défaut `noto-sans` / 16 dans le payload** — `low`, REJETÉ : vérifié que `barFontChange.before = renderedFontFamilyId(...)` écrit bien le défaut au lieu de l'absence ; rendu et miroirs restent véridiques stocké ou non (stocké=défaut=rendu), invisible en usage quotidien pour l'utilisateur comme pour le dev ; le correctif exigerait une sémantique serveur de SUPPRESSION de champ — non direct. Pattern déjà épinglé par S3 (`before ?? TEXT_DEFAULT_FONT_SIZE`). Rejet des `low` : rencontre quotidienne improbable + correctif non trivial.
- **Repli fetch du script jamais effectif sur POSIX (commentaire surprometteur)** — `low` → **patch** : vérifié, download() conditionne le repli à win32 alors que le commentaire promet « sinon fetch Node » ; ENOENT si curl absent. Correction directe demandée au sous-agent.
- **Divergence possible bundle client vs allowlist serveur** — `false` : source UNIQUE = app/fonts/index.json des deux côtés ; l'incrustation build-time côté web est le précédents OpenMoji épinglé (« le bundle web embarque sa propre copie de l'index » — app.ts) ; la divergence exige un déploiement partiel hors pipeline du dépôt (fonts relancés sans rebuild-web ni redémarrage serveur).
- **e2e verrou n'assert pas l'absence de fontSize** — `low` → **patch** : vérifié, assertNoFontMutation ne teste que fontFamily alors que le test force un clic chevron taille ; la ligne gelée INV-T2 nomme les deux contrôles. Correction directe demandée.
- **Refus emoji/frame hors porte-uses sans couverture tracée** — `medium` → **patch** : vérifié, le test ERROR_TYPE ne sème qu'une image alors que la matrice gelée nomme « image/emoji/frame » ; complétion triviale du test unitaire demandée.

Routing : trois causes racines distinctes, toutes `patch` (correctifs minimaux, aucune surface publique ajoutée) — renvoi au sous-agent d'implémentation step-03 (session 49e4c778), un seul message. Aucun intent_gap/bad_plan → pas de loopback. Aucun defer.

## Design Notes

- **Catalogue embarqué local** : la story note que le choix des polices revient au développeur (COUNT ≥ 41 contractuel) → familles libres (OFL/Apache) subset latin woff2 via Google Fonts, téléchargées UNE fois par script puis commitées ; served same-origin `/fonts` comme OpenMoji — aucun appel réseau à l'usage.
- **Défaut de rendu explicite** : aujourd'hui le contenu hérite de `--font-ui: 'Inter', system-ui…` où Inter n'est pas embarqué → la police réellement rendue dépend de la machine. Pour que la doctrine « miroir du rendu réel, jamais une valeur inventée » tienne sur les trois barres, le CSS des contenus reçoit une famille EXPLICITE : `payload.fontFamily` ou le défaut du catalogue (Noto Sans — déjà le libellé verbatim des captures Miro). C'est un changement de rendu CONTENU autorisé par INV-T1 (« le rendu du CONTENU change »), volontairement unique et déterministe sur toutes les machines.
- **Pas de valeur par défaut côté serveur pour fontFamily** : contrairement à `fontSize ??= 16` (texte), l'absence de fontFamily stockée doit rester « pas de police inventée en base » — le rendu retombe sur le défaut CSS ; seule la pilule affiche ce défaut. Évite de réécrire le payload des éléments existants et garde les miroirs S2/S3 intacts.
- **Pas de menu préréglé de tailles** : conformément aux captures demandeur, le contrôle taille reste valeur rendue + pile de chevrons ▴/▾ à sa droite — clic = ±1 direct borné [8,96], AUCUN menu/dropdown préréglé de tailles ; seul « Police » ouvre un sous-menu (confirmation demandeur 2026-12-13).
- **Sous-menu dans la barre (REQ-12)** : popover enfant ancré sur le bouton Police comme les popovers couleur existants (mêmes refs/fermetures), PAS de liste inline qui éparpille la rangée ; chaque ligne `style={{ fontFamily }}` consomme les @font-face embarqués.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur
- `cd app && npm test` -- expected: TOUTES les suites serveur (dont elements E02) et web (selection, viewport…) vertes ; assertions modifiées uniquement pour le recâblage prévu
- `cd app && npx playwright test tests-e2e/pilule-contextuelle.spec.ts` -- expected: sous-menu ≥ 41 lignes + persistance police/taille reload sur les trois types + verrous
- `cd app && npx playwright test tests-e2e/pilule-regression.spec.ts tests-e2e/copy-paste.spec.ts` -- expected: 0 régression (INV-T1/T2)

**Manual checks:**
- Poser post-it/texte/forme, changer police via sous-menu et taille au stepper depuis CHAQUE barre, recharger : lettrage tenu ; ouvrir ⋮ : rien n'a bougé.