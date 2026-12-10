---
title: 'Les états Miro-like tiennent : skeletons, hors-ligne, 404 et focus visible AA'
type: feature
ticket: '9'
created: '2026-12-10'
status: built
baseline_revision: '2686e3d'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/App.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/views/HomeView.tsx, app/web/src/styles.css]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-22, REQ-23, REQ-24, REQ-25, INV-1, INV-2, OKR-2

**Problem:** L'app n'a aucun état soigné : chargements en texte brut (« Chargement… », carte « Chargement du board… »), aucune détection hors-ligne, cartes 404/erreur de garde encore en habillage E02 avec boutons texte « ← Retour à mes boards » (reportés de S3 à S9 par conception), un seul `:focus-visible` dans toute l'app (drawer) et aucun focus clavier sur les éléments du canvas.

**Approach:** Poser les quatre états transverses de la spine State Patterns : skeletons sobres `{colors.surface-sunken}` (lignes accueil, silhouettes pilule/rail/zoom au board), bandeau pilule ambre haut-centre « Hors connexion — vos actions reprendront au retour » via `navigator.onLine` + événements navigateur (client seul), cartes de garde 404/erreur re-chartées DESIGN.md (« Tableau introuvable. »), et focus `{colors.primary}` global `:focus-visible` y compris Tab-sur-élément-canvas = sélection de cet élément (v1). Saisit aussi la variante rouge plein `{colors.danger}` du toast refus promise par S3/S9 et le report « écran de garde » de S3.

## Boundaries & Constraints

**Always:** INV-1 — coordonnées monde, zoom molette 25–400 %, pan/marquee intacts (tests ZOM/PAN verts ; canvas lecture seule) ; INV-2 — refus nommés préservés et restaurés visuellement (ELN-1), la variante danger ne change que le habillage du toast, jamais son message ni sa durée ; toute couleur/typo des CSS touchés puise dans les variables `:root` de S1 (REQ-01 épopée) — les littéraux px ne sont normalisés que dans les règles créées/touchées ici, pas en sweep global.

**Never:** Ne pas toucher le moteur canvas ni `viewport.ts` ; ne pas changer la cascade clavier existante (Échap une couche par appui S4, V/T/R/O/D, Espace pan) au-delà de l'ajout du Tab-sélection ; ne pas câbler de travail serveur (décision épopée : détection purement navigateur) ; ne pas retoucher AuthView ni le boot « Chargement… » d'App.tsx (transitoire < 100 ms, hors surfaces REQ-22) ; ne pas refaire la normalisation px globale du CSS (note deferred-work, sans owner) ; ne pas brancher thème sombre (`story-theme-sombre`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-22 | Accueil en chargement lent | `boards === null` sans erreur pendant le fetch listBoards | Barres skeleton sobres `{colors.surface-sunken}` à la place des lignes du tableau ; salutation + recherche déjà interactifs | Erreur réseau : message d'erreur existant inchangé, pas de skeleton figé |
| REQ-22 | Board en chargement lent | getBoard en vol (réseau ralenti) | Silhouettes grises pilule top-left + rail gauche + widget zoom bottom-right ; plus aucune carte « Chargement du board… » ni spinner seul | — |
| REQ-22 | Chrome pendant peuplement éléments | board chargé, listElements en vol/échoué | Le chrome (pilule, rail, zoom) reste immédiatement interactif ; le canvas affiche la grille puis les éléments | Échec de listElements après chargement du board : toast nommé (INV-2), canvas en grille vide navigable, chrome intact — décision demandeur 2026-12-10 (option toast) |
| REQ-23 | Coupure réseau | navigateurs passe `offline` (`navigator.onLine === false`) | Bandeau pilule ambre `{colors.badge-soft-bg}` haut-centre « Hors connexion — vos actions reprendront au retour » ; canvas navigable (pan/zoom locaux) | À la reconnexion l'app cacher le bandeau sans rechargement |
| REQ-24 | Board supprimé/introuvable | getBoard → 404 (BRD-2) | Carte propre « Tableau introuvable. » re-chartée DESIGN.md + retour accueil ; plus de bouton texte fléché | — |
| REQ-24 | Erreur de chargement non-404 | getBoard échoue autrement / board-chrome garde S3 | Écran de garde même traitement re-charté (report S3 explicite « jusqu'à S9 ») | — |
| REQ-25 | Tab sur chrome | Tab/Shift+Tab sur boutons, inputs, menus des deux surfaces | Anneau focus `2px {colors.primary}` visible partout (`:focus-visible`), offset lisible sur fond clair et pilules | Confort : aucun outline removed sans remplacement |
| REQ-25 | Tab sur élément canvas | Focus atterrit sur un élément du board via Tab | L'élément reçoit le focus ET devient la sélection (v1) ; anneau `{colors.primary}` ; ordre de tabulation = ordre DOM (chrome puis éléments) | — |
| REQ-25 | Toasts refus/confirmations | showToast (refus serveur nommé, confirmation) | Conteneur aria-live polite existant conservé ; `.toast.error` passe en variante rouge plein `--color-danger` texte blanc (DESIGN.md Toast, promesse S3/S9) | Message et durée inchangés (INV-2) |
| INV-1 | Gestes rejoués après le change | Zoom molette, pan Espace/central, marquee, Maj+clic | Comportements identiques — suite complète verte | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L65–77 State Patterns (skeletons sunken « lignes du tableau, pilule+tool-rail en gris », jamais spinner seul ; bandeau ambre `badge-soft-bg` texte exact ; 404 carte conservée re-chartée) ; L91–93 Accessibility Floor (`:focus-visible {colors.primary}` partout, Tab-y élément = sélection v1, toasts aria-live polite étendu aux confirmations, rôles toolbar conservés)
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- jetons couleurs (`surface-sunken #F4F3F0`, `badge-soft-bg #FFF6C9`, `danger #DE3541`) ; section Toast « variante rouge danger réservée aux refus serveur » (~L166) ; cartes plates bordure `{colors.line}` rayon `{rounded.lg}`
- `_bmad-output/epic-cadre/deferred-work.md` -- entrées à saisir ici : focus visible sur le chrome re-charté (S3), variante danger du toast, normalisation px « au fil des stories »
- `app/web/src/App.tsx` -- boot L26–28 (« Chargement… », conservé) ; rendu AuthView/CanvasBoard/HomeView L40–71 — l'OfflineBanner global se monte ici (au-dessus des trois surfaces, hors hash routing)
- `app/web/src/views/HomeView.tsx` -- fetch listBoards dans refresh() L43–50 ; `{boards === null && !loadError}` → `<p className="muted">Chargement…</p>` ~L195 (à remplacer par skeletons) ; `.error`/`.home-empty` existants conservés
- `app/web/src/views/CanvasBoard.tsx` -- fetch getBoard/listElements L220–240 (404 → setMissing L233 ; échec éléments après board chargé → loadError, voir Q1) ; écrans de garde L795–825 : 404 « Board introuvable. » + bouton texte L797–806, erreur chargement + bouton texte L808–817 (commentaire L795 « gardent le leur jusqu'à S9 » — ce change le tient), carte chargement L819–825 ; wrapper d'élément avec `data-element-id` + onPointerDown ~L995–1165 (trois renderers texte/forme/image) → ajouter tabIndex + onFocus; toast container `.toast error role="status"` L961–965 (déjà aria-live implicite polite via role) ; live region sr-only existante L974–976
- `app/web/src/styles.css` -- jetons `:root` L9–67 (`--color-surface-sunken`, `--color-badge-soft-bg`, `--color-danger`, rayons/ombres) ; unique `:focus-visible` actuel `.nav-drawer-panel` L1144–1147 (pattern à généraliser) ; `.toast/.toast.error` L852–862 avec commentaire « variante rouge plein réservée… posée par S9 » ; primitives `.pill-floating`/`.card`/`.screen`/`.centered` L74+, L102–130 ; doctrine z-index : chrome ≤ 45, drawer image 48, toast 50, menu board 55/56, drawer nav 60/61 — le bandeau se place entre toast et scrim drawer (ex. 57)
- `app/web/src/components/NavDrawer.tsx` -- référence de pattern focus/restoration et exclusions data (`[data-nav-drawer]`) ; NE PAS modifier
- `app/docs/manual-tests.md` -- doctrine navigateur manuel des stories S1–S8 (PILL-, RAIL-…) : ajouter la section « États & accessibilité »
- Harnais tests : `node --import tsx --test server/tests/*.test.ts web/tests/*.test.ts` ; purs testés = `selection.ts`, `viewport.ts` uniquement — pas de DOM testing library, doctrine manuelle établie S1–S8

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/components/OfflineBanner.tsx` -- nouveau composant global : état `online` initialisé sur `navigator.onLine`, écoute des événements window `online`/`offline` (montage/démontage propres) ; rendu conditionnel d'une pilule ambre haut-centre, texte exact « Hors connexion — vos actions reprendront au retour », role="status" -- REQ-23
- [x] `app/web/src/App.tsx` -- monter `<OfflineBanner />` une fois pour les trois surfaces (hors boot) ; rien d'autre ne change -- REQ-23 global
- [x] `app/web/src/views/HomeView.tsx` -- remplacer le texte « Chargement… » par des barres skeleton `{colors.surface-sunken}` calibrées sur les lignes du tableau récents (même gabarit, aria-hidden) ; salutation/recherche/creation restent rendus immédiatement -- REQ-22
- [x] `app/web/src/views/CanvasBoard.tsx` -- écran de chargement : silhouettes sunken pilule top-left + rail gauche + zoom bottom-right à la place de la carte texte ; écrans de garde re-chartés : « Tableau introuvable. » (404) et erreur de chargement en cartes `.card` DESIGN.md avec un seul CTA « Retour à mes boards » non fléché, commentaires S3 mis à jour -- REQ-22/REQ-24
- [x] `app/web/src/views/CanvasBoard.tsx` -- dans l'effet de fetch L220–240, un échec de listElements APRÈS que le board est chargé déclenche showToast(message) au lieu de setLoadError (décision demandeur Q1 2026-12-10 : canvas vide navigable + chrome intact) ; la carte d'erreur ne reste que pour l'échec de getBoard lui-même -- REQ-22/INV-2
- [x] `app/web/src/views/CanvasBoard.tsx` -- les trois wrappers d'élément (texte/forme/image) portent `tabIndex={0}` + onFocus qui remplace la sélection par cet élément seul (`setSelectedIds(new Set([el.id]))`, sans ouvrir l'édition ni consommer l'outil armé au-delà du geste focus ; ordre DOM = chrome puis éléments dans `.world`) -- REQ-25
- [x] `app/web/src/styles.css` -- règle globale `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px }` (confort offset négatif sur fond plein si besoin) sans retirer d'outline existant ; classes `.skeleton-*` sobres sunken ; `.offline-banner` pilule ambre z-index ~57 sous drawer/au-dessus toast ; `.toast.error` en `--color-danger` plein texte blanc ; cartes de garde re-chartées ; exclusivement des variables `:root` -- REQ-01 épopée + matrice
- [x] `app/docs/manual-tests.md` -- section « États & accessibilité » : skeleton accueil (throttling réseau), skeletons chrome board, bandeau offline/online via DevTools avec canvas navigable, 404 carte propre, Tab focus visible partout + Tab-sélectionne un élément du canvas, toast refus en rouge plein nommant le poseur, échec d'éléments après chargement → toast nommé avec canvas vide navigable (Q1)

**Acceptance Criteria:**
- REQ-25: WHEN l'utilisateur parcourt l'app au clavier sur accueil, board ou drawer, l'app shall montrer un anneau `--color-primary` visible sur chaque control focalisable sans régression des raccourcis existants (Échap par couche, V/T/R/O/D, Espace pan).
- OKR-2: WHILE les états sont posés, le geste quotidien « recopier une semaine réelle » shall rester intégralement faisable (chrome interactif pendant le peuplement du canvas, jamais de vue bloquée hors 404/erreur réseau).

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-10 — Implémenté directement (pas de sous-agent de codage disponible dans cette session, comme S1–S8) ; plan + spines DESIGN.md/EXPERIENCE.md chargés avant édition.
- Q1 tranchée par le demandeur avant implémentation : échec de `listElements` APRÈS chargement du board → toast nommé « Éléments du board indisponibles. » (showToast existant), plus jamais `setLoadError` après que `board` est set ; la carte d'erreur ne reste que pour l'échec de getBoard.
- Tab-sélection : les trois wrappers d'élément portent `tabIndex={0}` + onFocus, mais le handler parent ne sélectionne que si `event.currentTarget.matches(':focus-visible')` — un foyer souris (clic simple, Maj+clic bascule, drag groupé) ne remplace jamais la sélection (REQ-03/REQ-04 préservés) ; try/catch de repli si le navigateur ignore le selector. Le garde Espace du listener clavier (`closest('button, a[href], …)`) n'est pas avalé par les wrappers div — tracé STATES-5.4 pour vérif manuelle.
- Bandeau hors-ligne : composant global monté une fois dans App au-dessus des trois surfaces (fragment), `navigator.onLine` + événements window ; z-index 53 (au-dessus toast 50, sous scrim menu board 55/56 et drawer 60+) ; `pointer-events: none` — aucun geste intercepté ; habillage .pill-floating + override ambre {colors.badge-soft-bg}.
- REQ-25 « toasts/refus en aria-live polite » : déjà satisfactionnel via `role="status"` sur le toast E02 (tous les showToast, confirmations comprises, passent par là) — aucun changement structurel du conteneur ; la note permanente ADV-11 vise la multi-sélection, pas le toast.
- Variante danger du toast (report S3/deferred-work + DESIGN.md « Toast ») : `.toast.error` passe fond/bordure `--color-danger`, texte `--color-surface-base` — message et durée 5 s intacts (INV-2).
- Écrans de garde : CTA unique `className="primary"` ({components.button-primary-charcoal} existant, pas de nouvelle classe bouton) ; carte 404 → « Tableau introuvable. » + `.guard-message` en graisse board-title (le serif reste éditorial) ; commentaires S3 « jusqu'à S9 » mis à jour dans les deux endroits.
- Skeletons : blocs statiques sans shimmer ; silhouettes board aux ancrages réels mesurés du chrome (.board-chrome top-left spacing.2/3, .tool-rail marges auto, .zoom-widget bottom-right spacing.3) ; skeletons accueil sur la structure `.board-row` elle-même (gabarit identique → pas de re-layout au peuplement), larges en inline = gabarit de contenu, couleurs uniquement via jetons.
- Audit matrice : INV-1 couvert par les 6 tests ZOM/PAN rejoués et passants ; la branche serveur REQ-24 (board inexistant → 404 nommé) couverte par les cas BRD-2 de `boards.test.ts` (lancés dans la suite verte 85/85) ; les lignes purement navigateur (skeletons rendu, bandeau événements, Tab-sélection, toast rouge) suivent la doctrine du projet établie S1–S8 (« test navigateur manuel » des tables de vérification des stories) : checks STATES-1..STATES-6 ajoutés à `app/docs/manual-tests.md`.
- Vérifs : `npm test` **85/85** ✔ (dont 6 ZOM/PAN — INV-1, suite d'armement S4), `npm run build` + `tsc --noEmit` ✔, diff relu ligne à ligne depuis le baseline `2686e3d`.
- 2026-12-10 — Revue quick post-livraison : la référence « STATES-5.4 » citée ci-dessus était fautivement numérotée ; le comportement Espace sur élément focalisé est désormais tracé au point 5 de STATES-5 (`manual-tests.md`), ajouté par les correctifs de revue.

## Plan Change Log

## Review Triage Log

Revue quick exécutée par session externe via le prompt `.review-quick.md` (lancé via `bmad-review`, lentille Quick, baseline `2686e3d`). 5 findings rendus ; chacun vérifié contre le code avant verdict. Aucun `intent_gap` ni `bad_plan` → pas de boucle ; patches appliqués directement par la session build (pas de sous-agent d'implémentation à ré-engager), vérification relancée : npm test **85/85** + typecheck/build OK.

| Finding | Verdict | Route / preuve |
|---|---|---|
| F1 — toast danger étendu aux messages non-refus serveur (validation locale, Q1 réseau) | low → rejeté | Canal unique vérifié (`showToast` L~990 figé sur `.toast error`) mais l'audit des 13 appels montre que la large majorité sont des refus INV-2 nommés (passages serveurs + notes de verrou avec poseur — exactement ce que DESIGN.md réserve au rouge) ou de vraies erreurs ; les résiduels (« Le nom du board est requis. », « Éléments du board indisponibles. ») restent des refus/erreurs au sens de DESIGN.md Colors (« rouge = suppression, erreurs »). Corriger imposerait une dimension « ton » + reclassification des ~13 call sites — complexité au-delà d'une correction directe pour un gain discutable : rejeté selon la règle low. |
| F2 — live regions montées avec leur contenu (OfflineBanner ; sr-only du skeleton board) | medium → patch | Claim vérifié vrai pour OfflineBanner : nœud `role="status"` inséré déjà rempli à la bascule offline, contredisant la doctrine ADV-11 du dépôt elle-même (CanvasBoard L~998). Corrigé : nœud permanent monté dès l'arrivée en ligne (sr-only vide) qui devient la pilule ambre au basculement — annonce fiable par changement de contenu. Partie « skeleton board » non rétrograde (aucune vue pré-existante à porter permanence ; parity avec l'ancienne carte muette) : laissée telle quelle, tracé ici. |
| F3 — référence « STATES-5.4 » fantôme, comportement Espace sur élément focalisé non couvert | low → patch | Vérifié vrai : le garde `closest(...)` ne matche pas les wrappers div → Espace arme le pan (comportement réel v1) et aucun check livré ne le documentait. Corrigé : point 5 ajouté à STATES-5 documentant le comportement livré + note d'implémentation corrective ; changement de code écarté (intent non spécifié au-delà, territory demandeur si jamais). |
| F4 — skeletons accueil toujours en liste : saut de gabarit en mode tuiles persisté | low → patch | Vérifié vrai : le skeleton ignorait `viewMode` alors que les données rendent dans `.recent-grid` en mode tuiles — contradiction avec la Design Note et STATES-1. Corrigé : squelette branché sur `viewMode` (cartes `.recent-grid home-skeleton`) + wording STATES-1 aligné. |
| F5 — commentaire App.tsx « surfaces authentifiées » inexact (bandeau aussi sur AuthView) | low → patch | Vérifié vrai : le bandeau est rendu y compris `pseudo === null`. Corrigé par reformulation du commentaire (« toutes les surfaces, AuthView compris ») ; comportement conforme à l'intention globale. |

Findings rejetés : F1 (ci-dessus). Entries `deferred-work.md` : aucune — S9 ferme l'épopée, rien n'est laissé à une story ultérieure.
Patches vérifiés : `npm test` 85/85 ✔ + `tsc --noEmit`/build OK après correction ; OfflineBanner désormais conforme au pattern ADV-11.

## Design Notes

- **Skeletons sobres = blocs statiques** : rectangles arrondis `--color-surface-sunken` sans animation shimmer (la spine dit « sobres », jamais spinner) ; gabarit home calqué sur `.board-row`/colonnes pour ne pas re-layout au peuplement.
- **Silhouettes chrome board** : trois barres sunken aux ancrages réels du chrome (`top-left`, `left-middle`, `bottom-right`) — le squelette « ressemble » déjà au chrome Miro-like pendant le fetch ; remplacé par le vrai chrome dès que `board` est set (architecture actuelle préservée, pas de double rendu).
- **Bandeau offline** : composant feuille-simple monté dans App ; z-index entre toast (50) et scrim drawer (55) — il doit passer au-dessus du chrome mais jamais volér le focus ni bloquer un clic (pointer-events: none sur les marges, pilule non interactive).
- **Focus→sélection v1 minimal** : `onFocus` remplace la sélection (pas d'accumulation clavier en v1) ; l'élément gardé focused reçoit déjà l'anneau via `.element.selected` + le nouveau focus-visible — pas de second style à inventer. Le listener Espace/Suppr existant ignore déjà les cibles `[role="button"]`/boutons (CanvasBoard L775) : vérifier que le wrapper focalisable n'est pas avalé par ce garde-fou de façon à casser la cascade, et tracer si un ajustement du garde est nécessaire.
- **Toast danger** : seule la couleur de fond/polarité change (`--color-danger` plein, texte blanc radius `{rounded.lg}` déjà porté) — message serveur et `role="status"` intacts (INV-2).

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète verte dont les 6 tests ZOM/PAN (INV-1) et la suite d'armement S4
- `cd app && npm run build` -- expected: typecheck + build sans erreur

**Manual checks (if no CLI):**
- Checks STATES-1..6 de `app/docs/manual-tests.md` exécutés sur le serveur de dev (throttling réseau DevTools + bascule offline) : skeletons, bandeau affiché/caché à la reconnexion avec canvas navigable, carte « Tableau introuvable. », Tab-sélection d'un élément, toast refus rouge plein