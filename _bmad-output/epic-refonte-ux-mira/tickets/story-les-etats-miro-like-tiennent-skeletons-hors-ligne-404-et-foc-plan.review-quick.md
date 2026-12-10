# Prompt relecteur — Quick lens (story 9, epic-refonte-ux-mira)

> Session autonome : ce prompt se passe dans une session séparée (idéalement un autre LLM),
> sans contexte partagé. Tous les fichiers référencés sont inclus en dessous ; aucune lecture
> de fichier n'est nécessaire. Colle l'intégralité du bloc ci-dessous au relecteur, puis
> rapporte sa réponse telle quelle à la session bmad-build d'origine.
>
> **Instruction du relecteur (lentille Quick, verbatim — les chemins cités correspondent aux
> sections « FICHIER — » et « DIFF SOUS REVUE » de ce document) :**
>
> Read the plan below (§ FICHIER — plan …-plan.md) — the plan holding the acceptance criteria and
> intent — and the files its frontmatter `context:` lists (sections § FICHIER : EXPERIENCE.md,
> DESIGN.md, App.tsx, CanvasBoard.tsx, HomeView.tsx, styles.css ; complétés par OfflineBanner.tsx
> et manual-tests.md touchés par le diff). Agent instruction files (AGENTS.md, CLAUDE.md) were
> checked at the repository root and in every touched directory: none exist. Then read the
> unified diff at § DIFF SOUS REVUE — it is the change under review. Note: the diff shows the
> working tree against baseline `2686e3d`; the new-file content (OfflineBanner.tsx) appears both
> in the tracked diff and again as a full section below for standalone reading.
>
> Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria
> (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes
> wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only
> — no severity, priority, or ranking.
>
> Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do
> not invoke any skill, and do not spawn subagents of your own — you are the reviewer.

---

## FICHIER — plan (story-les-etats-miro-like-tiennent-skeletons-hors-ligne-404-et-foc-plan.md)

---
title: 'Les états Miro-like tiennent : skeletons, hors-ligne, 404 et focus visible AA'
type: feature
ticket: '9'
created: '2026-12-10'
status: in-review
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
- [ ] `app/web/src/components/OfflineBanner.tsx` -- nouveau composant global : état `online` initialisé sur `navigator.onLine`, écoute des événements window `online`/`offline` (montage/démontage propres) ; rendu conditionnel d'une pilule ambre haut-centre, texte exact « Hors connexion — vos actions reprendront au retour », role="status" -- REQ-23
- [ ] `app/web/src/App.tsx` -- monter `<OfflineBanner />` une fois pour les trois surfaces (hors boot) ; rien d'autre ne change -- REQ-23 global
- [ ] `app/web/src/views/HomeView.tsx` -- remplacer le texte « Chargement… » par des barres skeleton `{colors.surface-sunken}` calibrées sur les lignes du tableau récents (même gabarit, aria-hidden) ; salutation/recherche/creation restent rendus immédiatement -- REQ-22
- [ ] `app/web/src/views/CanvasBoard.tsx` -- écran de chargement : silhouettes sunken pilule top-left + rail gauche + zoom bottom-right à la place de la carte texte ; écrans de garde re-chartés : « Tableau introuvable. » (404) et erreur de chargement en cartes `.card` DESIGN.md avec un seul CTA « Retour à mes boards » non fléché, commentaires S3 mis à jour -- REQ-22/REQ-24
- [ ] `app/web/src/views/CanvasBoard.tsx` -- dans l'effet de fetch L220–240, un échec de listElements APRÈS que le board est chargé déclenche showToast(message) au lieu de setLoadError (décision demandeur Q1 2026-12-10 : canvas vide navigable + chrome intact) ; la carte d'erreur ne reste que pour l'échec de getBoard lui-même -- REQ-22/INV-2
- [ ] `app/web/src/views/CanvasBoard.tsx` -- les trois wrappers d'élément (texte/forme/image) portent `tabIndex={0}` + onFocus qui remplace la sélection par cet élément seul (`setSelectedIds(new Set([el.id]))`, sans ouvrir l'édition ni consommer l'outil armé au-delà du geste focus ; ordre DOM = chrome puis éléments dans `.world`) -- REQ-25
- [ ] `app/web/src/styles.css` -- règle globale `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px }` (confort offset négatif sur fond plein si besoin) sans retirer d'outline existant ; classes `.skeleton-*` sobres sunken ; `.offline-banner` pilule ambre z-index ~57 sous drawer/au-dessus toast ; `.toast.error` en `--color-danger` plein texte blanc ; cartes de garde re-chartées ; exclusivement des variables `:root` -- REQ-01 épopée + matrice
- [ ] `app/docs/manual-tests.md` -- section « États & accessibilité » : skeleton accueil (throttling réseau), skeletons chrome board, bandeau offline/online via DevTools avec canvas navigable, 404 carte propre, Tab focus visible partout + Tab-sélectionne un élément du canvas, toast refus en rouge plein nommant le poseur, échec d'éléments après chargement → toast nommé avec canvas vide navigable (Q1)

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

## Plan Change Log

## Review Triage Log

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
---

## FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md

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
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*
---

## FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md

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
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |
---

## FICHIER — app/web/src/App.tsx (post-change)

import { useEffect, useState } from 'react';
import { api } from './api';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { CanvasBoard } from './views/CanvasBoard';
import { OfflineBanner } from './components/OfflineBanner';

const BOARD_ROUTE = /^#\/board\/(.+)$/;

export function App() {
  const [pseudo, setPseudo] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    // Persistance de session au rechargement (cookie httpOnly).
    api
      .me()
      .then((user) => setPseudo(user?.pseudo ?? null))
      .catch(() => setPseudo(null))
      .finally(() => setReady(true));
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!ready) {
    return <div className="screen centered">Chargement…</div>;
  }

  // Handler de logout partagé (story S2) : même flux pour HomeView ET CanvasBoard —
  // api.logout() best-effort puis retour à AuthView, jamais redessiné.
  // Depuis un board, le hash #/board/… doit aussi être effacé : sinon il traîne sur l'AuthView
  // et provoque un montage transitoire de CanvasBoard (getBoard du board précédent) à la
  // reconnexion — revue quick S2, finding 3.
  const handleLogout = async () => {
    await api.logout().catch(() => undefined);
    if (window.location.hash) window.location.hash = '';
    setHash('');
    setPseudo(null);
  };

  const boardMatch = BOARD_ROUTE.exec(hash);

  // S9 (REQ-23) : une seule instance du bandeau hors-ligne au-dessus de TOUTES les surfaces
  // authentifiées — la détection online/offline est globale (State Patterns, EXPERIENCE.md).
  let view;
  if (!pseudo) {
    view = (
      <AuthView
        onAuthenticated={(p) => {
          // ACC-1/ACC-2 : après authentification on atterrit sur l'accueil boards ;
          // un éventuel hash #/board/… hérité de l'URL ne doit pas en détourner la navigation.
          if (window.location.hash) window.location.hash = '';
          setPseudo(p);
        }}
      />
    );
  } else if (boardMatch) {
    const boardId = decodeURIComponent(boardMatch[1]);
    view = (
      <CanvasBoard
        key={boardId}
        boardId={boardId}
        pseudo={pseudo}
        onBack={() => { window.location.hash = ''; }}
        onLogout={handleLogout}
      />
    );
  } else {
    view = <HomeView pseudo={pseudo} onLogout={handleLogout} />;
  }

  return (
    <>
      <OfflineBanner />
      {view}
    </>
  );
}

---

## FICHIER — app/web/src/components/OfflineBanner.tsx (nouveau fichier, post-change)

import { useEffect, useState } from 'react';

/**
 * S9 (REQ-23) — bandeau « Hors connexion » global.
 * Détection PUREMENT navigateur (`navigator.onLine` + événements window online/offline), aucun
 * travail serveur (décision épopée 2026-12-09). Pilule ambre haut-centre `{colors.badge-soft-bg}` ;
 * le canvas reste navigable pendant la coupure (pan/zoom sont locaux) — le bandeau n'intercepte
 * aucun geste (pointer-events: none, habillage .offline-banner).
 */
export function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  // Texte exact de la spine State Patterns (EXPERIENCE.md « Hors-ligne / réseau coupé »).
  // role="status" = annonce aria-live polite : c'est un état, pas une alerte bloquante.
  return (
    <div className="pill-floating offline-banner" role="status">
      Hors connexion — vos actions reprendront au retour
    </div>
  );
}

---

## FICHIER — app/web/src/views/HomeView.tsx (post-change)

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ApiError, api, type Board } from '../api';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';

interface Props {
  pseudo: string;
  onLogout: () => void | Promise<void>;
}

/** S8 — salutation dynamique calquée sur le dashboard Miro réel (REQ-18, décision 2026-12-10). */
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

const VIEW_MODE_KEY = 'mira.home.view-mode';

/** Même convention que le bouton « + » du drawer et la rail (décision demandeur 2026-12-09) — revue quick S8. */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

function readViewMode(): 'list' | 'grid' {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

/** Accueil Miro-like (S8, REQ-18…REQ-21) : salutation → recherche → « Commencer de zéro » → récents. */
export function HomeView({ pseudo, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
  // Garde anti double-clic de la création — même pattern que le « + » du drawer / rail (S8 revue).
  const [creating, setCreating] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
      searchRef.current?.focus();
    }
  }, []);

  // REQ-19 : « / » focuse la recherche hors zone de saisie, comme le Quick Search de Miro.
  useEffect(() => {
    function onKeydown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, []);

  // Filtrage client sur les tableaux chargés — tableaux seuls en v1 (décision 2026-12-09).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return boards ?? [];
    return (boards ?? []).filter((board) => board.name.toLowerCase().includes(needle));
  }, [boards, query]);

  function toggleViewMode() {
    setViewMode((mode) => {
      const next = mode === 'list' ? 'grid' : 'list';
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, next);
      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
      return next;
    });
  }

  /** REQ-20 — création d'un tableau vierge depuis le carrousel (ou l'écran vide), jamais muette. */
  async function createBlankBoard() {
    if (creating) return; // Pas de second POST pendant la création en cours — anti doublon.
    setCreating(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME);
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
    }
  }

  // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = filtered[0];
    if (first) window.location.hash = `#/board/${encodeURIComponent(first.id)}`;
  }

  return (
    <div className="screen screen-home">
      {/* Panneau de navigation FIXE (directive demandeur 2026-12-10) : plus de bouton ☰ —
          le menu est permanent, à sa place d'origine ; contenu et apparence inchangés. */}
      <NavDrawer
        open
        permanent
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
      />

      {/* Sections empilées DESIGN.md : salutation → recherche → carrousel → récents. */}
      <main className="home-main">
        {/* REQ-18 — moment éditorial unique : le serif ne parle qu'ici (et sur l'écran vide). */}
        <h1 className="home-greeting">{greetingFor(new Date())}, {pseudo}</h1>

        {/* BRD-1 : un échec API doit être visible, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* REQ-19 — recherche tableaux seuls ; « / » la focuse, Entrée ouvre le premier résultat. */}
        <div className="home-search">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Rechercher un tableau"
            aria-label="Rechercher un tableau"
          />
        </div>

        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01).
            Les templates internes se brancheront via story-premier-lot-templates. */}
        <section className="home-section" aria-label="Commencer de zéro">
          <h2>Commencer de zéro</h2>
          <div className="template-carousel">
            <button type="button" className="template-card" onClick={() => void createBlankBoard()}>
              <span className="template-preview" aria-hidden="true" />
              <span className="template-label">Créer un tableau vierge</span>
            </button>
          </div>
        </section>

        {/* REQ-21 — tableau des récents : Nom (+ pastille couleur), Dernière ouvert / modification,
            bascule liste/tuiles persistée (localStorage). */}
        <section className="home-section" aria-label="Revenir aux éléments récents">
          <div className="recent-header">
            <h2>Revenir aux éléments récents</h2>
            <button
              type="button"
              className="view-toggle"
              onClick={toggleViewMode}
              /* Nom stable + aria-pressed = état (le label d'action qui s'inverse contredisait
                 l'état déclaré — correctif S8) ; l'icône reste l'affordance du mode suivant. */
              aria-pressed={viewMode === 'grid'}
              aria-label="Basculer entre la vue liste et la vue tuiles des récents"
              title="Affichage : liste / tuiles"
            >
              {viewMode === 'list' ? (
                /* icône grille */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="2" width="5" height="5" rx="1" />
                  <rect x="9" y="2" width="5" height="5" rx="1" />
                  <rect x="2" y="9" width="5" height="5" rx="1" />
                  <rect x="9" y="9" width="5" height="5" rx="1" />
                </svg>
              ) : (
                /* icône liste */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 4h9M5 8h9M5 12h9" />
                  <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
                </svg>
              )}
            </button>
          </div>

          {loadError && <p className="error">{loadError}</p>}
          {/* REQ-22 (S9) : skeletons sobres {colors.surface-sunken} calibrés sur les lignes du
              tableau récents — jamais de spinner seul ; salutation/recherche/carrousel restent
              déjà interactifs pendant le fetch. Décoratif : masqué aux lecteurs d'écran. */}
          {boards === null && !loadError && (
            <ul className="board-list board-rows home-skeleton" aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                <li key={row} className="board-row">
                  <span className="skeleton skeleton-dot" />
                  <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                  <span className="skeleton skeleton-meta" />
                </li>
              ))}
            </ul>
          )}

          {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
          {boards !== null && boards.length === 0 && !query.trim() && (
            <div className="home-empty">
              <p className="home-empty-title">Rien pour l&apos;instant.</p>
              <button type="button" className="primary" onClick={() => void createBlankBoard()}>
                Créer un tableau vierge
              </button>
            </div>
          )}

          {/* 0 correspondance — la matrice REQ-19 s'applique quel que soit le total,
              y compris sur un compte vierge qui tape une requête. */}
          {boards !== null && !loadError && query.trim() && filtered.length === 0 && (
            <p className="muted recent-no-match">Aucun tableau ne correspond à « {query.trim()} ».</p>
          )}

          {filtered.length > 0 && (
            <ul className={viewMode === 'grid' ? 'recent-grid' : 'board-list board-rows'}>
              {filtered.map((board) => (
                <li key={board.id}>
                  <a href={`#/board/${encodeURIComponent(board.id)}`} className="board-row">
                    <span
                      className="board-dot"
                      style={{ background: board.color ?? 'var(--color-line)' }}
                      aria-hidden="true"
                    />
                    <span className="board-name">{board.name}</span>
                    <span className="board-meta muted">
                      {formatWhen('Ouvert', board.lastOpenedAt)}
                      {formatWhen('Modifié', board.updatedAt ?? board.createdAt)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

/** Date lisible FR, ou vide si la donnée manque (boards jamais touchés avant la migration S8). */
function formatWhen(label: string, iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${label} ${date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`;
}

---

## FICHIER — app/web/src/views/CanvasBoard.tsx (post-change)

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
  /** Pan actif (clic droit, bouton central ou Espace maintenu) — logique PAN-1 préservée. */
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
          // S9/Q1 (décision demandeur 2026-12-10) : un échec APRÈS chargement du board ne remplace
          // plus toute la vue — toast nommé + canvas en grille vide navigable, chrome intact
          // (REQ-22 « le chrome reste immédiatement interactif »). La carte d'erreur ne reste que
          // pour l'échec de getBoard lui-même.
          showToast('Éléments du board indisponibles.');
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

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan au bouton central et à Espace maintenu ;
   *  le drag gauche sur le fond trace désormais le marquee REQ-01.
   *  Complément de parité Miro (2026-12-10, help.miro.com « souris ») : le clic droit + glisser —
   *  geste principal de pan à la souris dans Miro — est ajouté aux gestes existants ; il s'applique
   *  même depuis un élément et le menu contexte navigateur est avalé sur le canvas. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;

    // Pan : clic droit (parité Miro), bouton central ou Espace maintenu — moteur PAN-1 inchangé.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && spacePan)) {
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
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (clic droit,
    // bouton central ou Espace maintenu) — l'évènement doit remonter au conteneur sans être avalé
    // (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && spacePan)) return;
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

  /** REQ-25 (v1) — Tab-sur-élément-canvas = sélection de cet élément seul.
   *  `:focus-visible` tranche clavier vs souris : un clic (même Maj+clic bascule, même drag d'un
   *  ensemble déjà sélectionné) ne doit JAMAIS remplacer la sélection par l'élément cliqué —
   *  seuls les foyers au clavier (Tab) déclenchent la sélection. L'édition et l'outil armé ne sont
   *  ni ouverts ni consommés par le focus lui-même. */
  function onElementFocusSelect(event: React.FocusEvent<HTMLDivElement>, el: BoardElement) {
    try {
      if (!event.currentTarget.matches(':focus-visible')) return; // foyer souris : sélection intacte (REQ-03/REQ-04)
    } catch {
      /* Navigateur sans selector :focus-visible — repli : le focus clavier sélectionne quand même. */
    }
    setSelectedIds(new Set([el.id]));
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

  // ---------- Rendus de garde (S9 : écrans re-chartés — le report « boutons texte jusqu'à S9 »
  // de S3 est tenu ; jamais de vue bloquée, revue F4 d'E01 préservée) ----------

  if (missing) {
    return (
      /* REQ-24 (BRD-2) : carte propre re-chartée DESIGN.md — plus de bouton texte fléché,
         un seul CTA charbon {components.button-primary-charcoal}. */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="guard-message">Tableau introuvable.</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      /* Erreur de chargement non-404 : même traitement re-charté que la carte 404 (report S3). */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      /* REQ-22 (S9) : silhouettes sunken du chrome (pilule top-left, rail gauche, zoom bottom-right)
         à la place de la carte « Chargement du board… » — jamais de spinner seul. L'annonce
         lecteurs d'écran reste en sr-only ; rien n'est bloquant, le réseau lent se voit ressembler
         au chrome lui-même. */
      <div className="board-loading-skeleton" aria-busy="true">
        <span className="skeleton skeleton-pill-top" aria-hidden="true" />
        <span className="skeleton skeleton-rail-left" aria-hidden="true" />
        <span className="skeleton skeleton-zoom-right" aria-hidden="true" />
        <span className="sr-only" role="status">Chargement du board…</span>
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
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde ont été re-chartés en S9).
          S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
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
          // Complément de parité Miro : le clic droit est un geste de pan, pas d'ouverture du menu
          // contexte navigateur (v1 n'a pas de menu contexte propre — silence sur le canvas).
          onContextMenu={(event) => event.preventDefault()}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                editing={el.id === editingId}
                onFocusSelect={(event) => onElementFocusSelect(event, el)}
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

        {/* S7 (REQ-17) : l'ancrage du panneau vit désormais dans styles.css — drawer absolu droit
            dans .canvas-area, il chevauche le canvas sans réduire son conteneur ; la logique IMG-1
            (placeImageHit : centre du viewport visible + jitter) et la cascade Échap S4 sont inchangées. */}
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
  onFocusSelect,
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
  /** REQ-25 : foyer clavier sur l'élément = le sélectionner (le parent tranche :focus-visible). */
  onFocusSelect: (event: React.FocusEvent<HTMLDivElement>) => void;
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
        tabIndex={0} // REQ-25 : l'élément entre dans l'ordre de tabulation (chrome puis éléments)
        onFocus={onFocusSelect}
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
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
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
      tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
      onFocus={onFocusSelect}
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
}
---

## FICHIER — app/web/src/styles.css (post-change)

/* ===================== Jetons DESIGN.md — source de vérité unique (REQ-01) ===================== */

/* Reproduction fidèle du frontmatter de _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md.
   Toute valeur couleur ou typo du chrome doit puiser dans ces variables ; une valeur hors
   jeton est une dérive rejetée en revue. Les jetons -dark sont posés dès maintenant mais
   aucun sélecteur sombre ne les consomme : le basculement clair/sombre appartient à la
   story backlog story-theme-sombre. */
:root {
  /* Couleurs — chrome et surfaces (blanc chaud Miro, jamais de gris pur en fond) */
  --color-surface-base: #ffffff;      /* pilules, cartes, panneaux flottants */
  --color-surface-canvas: #ffffff;    /* fond du board : le canvas est blanc */
  --color-surface-page: #fbfaf8;      /* accueil/auth — blanc chaud très légèrement teinté */
  --color-surface-sunken: #f4f3f0;    /* sections en creux, hover doux, outil actif */
  --color-ink: #1a1b1e;               /* texte principal + boutons charbon */
  --color-ink-muted: #6b7280;         /* texte secondaire, métadonnées, placeholders */
  --color-line: #e5e4e0;              /* filets et bordures chauds sur surfaces claires */
  --color-grid-canvas: #ebeae6;       /* grille du canvas infini — sous le seuil d'attention */

  /* Marque — deux couleurs, c'est tout */
  --color-primary: #4262ff;           /* CTA, sélection d'éléments, focus clavier */
  --color-brand-yellow: #ffd302;      /* jaune de marque (logo) */
  --color-badge-soft-bg: #fff6c9;     /* fond des badges pastille (« Interne ») */
  --color-danger: #de3541;            /* suppression, erreurs — uniquement pour cela */
  --color-lock-simple: #8a8f98;       /* verrou simple (anti-accident), discret */
  --color-lock-protected: #b08900;    /* verrou protégé, relié au jaune de marque */

  /* Thème sombre — posés, non consommés (story-theme-sombre) */
  --color-surface-base-dark: #232427;
  --color-surface-canvas-dark: #16171a;
  --color-surface-page-dark: #1b1c1e;
  --color-surface-sunken-dark: #303134;
  --color-ink-on-dark: #f2f2ef;
  --color-line-dark: #3a3b3e;
  --color-grid-canvas-dark: #26272a;
  --color-badge-soft-bg-dark: #4a3f10;

  /* Typographie — {typography.ui} parle partout ; le serif est la ponctuation éditoriale */
  --font-ui: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --font-size-ui: 14px;
  --line-height-ui: 1.45;
  --font-size-ui-sm: 12px;
  --font-greeting: 'Source Serif Pro', Georgia, serif;
  --font-size-greeting: 44px;         /* usage accueil/écran vide uniquement — story S8 */
  --weight-greeting: 500;
  --line-height-greeting: 1.1;
  --letter-spacing-greeting: -0.01em;
  --font-weight-board-title: 600;

  /* Rayons en cascade — {rounded.*} */
  --radius-sm: 4px;                   /* inputs, petits contrôles */
  --radius-md: 8px;                   /* boutons standards, vignettes */
  --radius-lg: 12px;                  /* cartes, popovers menus */
  --radius-xl: 16px;                  /* pilules flottantes — rayon signature du chrome */
  --radius-full: 9999px;              /* boutons-icônes ronds, swatches, badges */

  /* Espacements — échelle {spacing.*} + gouttière page */
  --spacing-1: 4px;
  --spacing-2: 8px;
  --spacing-3: 12px;
  --spacing-4: 16px;
  --spacing-5: 24px;
  --spacing-6: 32px;
  --gutter-page: 40px;

  /* Élévation — une seule ombre de chrome, « posée sur le canvas » (Elevation & Depth) */
  --shadow-pill: 0 2px 12px rgba(26, 27, 30, 0.08);
}

/* ===================== Primitive pill-floating (DESIGN.md Components) ===================== */

/* La pièce maîtresse du chrome Miro-like : surface blanche, filet tiède, rayon {rounded.xl},
   ombre douce unique. Les pièces flottantes existantes s'y branchent dès maintenant ; les
   stories S2–S9 de l'épopée (pilule titre, tool-rail, zoom…) réutiliseront cette classe. */
.pill-floating,
.element-actionbar,
.toast {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-pill);
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  height: 100%;
  margin: 0;
}

body {
  font-family: var(--font-ui);
  font-size: var(--font-size-ui);
  line-height: var(--line-height-ui);
  color: var(--color-ink);
  background: var(--color-surface-page);
}

/* Plancher accessibilité (EXPERIENCE.md, REQ-25 / S9) — focus clavier visible {colors.primary}
   PARTOUT : chrome, contrôles et éléments du canvas. Règle globale volontairement peu spécifique ;
   les règles dédiées plus précises (.nav-drawer-panel:focus-visible offset -2, .element.selected)
   gardent la main quand elles existent. Aucun outline n'est retiré ailleurs dans la feuille :
   rien n'est remplacé par ce plancher sans compensation. */
:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.screen {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.centered {
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.muted {
  color: var(--color-ink-muted);
}

/* Erreur inline : texte danger seul — la charte n'a pas de fond rouge doux ; la surface
   reste celle de la page (Do's : couleur vive strictement fonctionnelle). */
.error {
  color: var(--color-danger);
  padding: 8px 12px;
  margin: 0;
}

/* Carte aplaties (DESIGN.md Elevation) : bordure {colors.line} seule, pas d'ombre —
   l'élévation est réservée à ce qui flotte au-dessus du travail. */
.card {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  padding: 24px;
}

.auth-card {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Titre auth : police UI, graisse de titre board ({typography.board-title} 600) — le serif
   greeting reste réservé à l'accueil et à l'écran vide (story S8). */
.auth-card h1 {
  margin: 0;
  font-size: var(--font-size-ui);
  font-weight: var(--font-weight-board-title);
}

.tabs {
  display: flex;
  gap: 6px;
}

.tab {
  flex: 1;
  padding: 8px;
  border: 1px solid var(--color-line);
  background: transparent;
  color: var(--color-ink);
  border-radius: var(--radius-md);
  cursor: pointer;
}

.tab.active {
  background: var(--color-ink);       /* bouton charbon global ({components.button-primary-charcoal}) */
  color: var(--color-surface-base);
  border-color: var(--color-ink);
}

/* Hover doux des onglets inactifs : le fond transparent sur page {colors.surface-page} ne
   suffisait plus à l'affordance après rechartage — jeton « hover doux » existant. */
.tab:not(.active):hover {
  background: var(--color-surface-sunken);
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: var(--font-size-ui);
}

input {
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-sm);    /* {rounded.sm} : les inputs portent le petit rayon */
  font-size: var(--font-size-ui);
}

button {
  font: inherit;
  cursor: pointer;
}

.primary {
  background: var(--color-ink);       /* bouton charbon global — jamais de survol hors jeton */
  color: var(--color-surface-base);
  border: none;
  border-radius: var(--radius-full);
  padding: 10px 20px;                 /* {components.button-primary-charcoal} */
}

/* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
   style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit.
   S2 : même sort pour les boutons du drawer de navigation ([data-nav-drawer]) qui portent leur
   propre habillage .nav-drawer-* ; S3 : même sort pour les boutons de la pilule titre ([data-board-pill]) ;
   S4 : idem pour les boutons icônes de la tool-rail ([data-tool-rail]) ;
   S5 : même sort pour les contrôles du widget zoom ([data-zoom-widget]) ;
   S7 : même sort pour les boutons du drawer image ([data-image-drawer]) qui portent leur
   habillage dédié .image-panel-close / .image-search-submit. */
/* S8 : les cartes du carrousel et la bascule récents portent leur habillage dédié. */
button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]):not([data-zoom-widget]):not([data-image-drawer]):not(.template-card):not(.view-toggle) {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-md);    /* boutons standards : rayon md */
  padding: 6px 12px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--color-surface-base);
  border-bottom: 1px solid var(--color-line);
}

.topbar > :last-child {
  margin-left: auto;
}

/* ===================== S8 — Accueil Miro-like (REQ-18…REQ-21) ===================== */

/* Sections empilées salutation → recherche → carrousel → récents, contenu centré avec la
   gouttière page et une largeur utile ~1200 px (DESIGN.md Layout). */
.home-main {
  max-width: 1200px;
  width: 100%;
  margin: 0 auto;
  padding: var(--spacing-5) var(--gutter-page);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-6);
}

/* Directive demandeur 2026-12-10 : le bouton ☰ de l'accueil est supprimé — le panneau de
   navigation y est FIXE, à sa place d'origine (colonne gauche), sans voile ni pliage.
   Le contenu s'installe à côté du panneau, jamais dessous. */
.screen-home {
  flex-direction: row;
  align-items: stretch;
}

/* Même .nav-drawer-panel (habillage intact) — seule la mise en place change : colonne sticky
   pleine hauteur au lieu d'un overlay repliable ; le compte reste ancré en bas. */
.nav-drawer--fixed {
  position: sticky;
  top: 0;
  flex-shrink: 0;
  height: 100vh;
  overflow-y: auto;
}

/* REQ-18 — moment éditorial unique : le serif ne parle que dans ce titre et l'écran vide. */
.home-greeting {
  margin: 0;
  font-family: var(--font-greeting);
  font-size: var(--font-size-greeting);
  font-weight: var(--weight-greeting);
  line-height: var(--line-height-greeting);
  letter-spacing: var(--letter-spacing-greeting);
}

.home-search > input {
  width: 100%;
  background: var(--color-surface-base);
}

.home-section h2 {
  margin: 0 0 var(--spacing-3);
  font-size: var(--font-size-ui);
  font-weight: var(--font-weight-board-title);
}

/* REQ-20 — carrousel « Commencer de zéro » : vignettes {components.template-card} (aperçu 96 px,
   label sous la carte), cartes aplaties (« Elevation & Depth »). */
.template-carousel {
  display: flex;
  gap: var(--spacing-3);
  overflow-x: auto;
  padding-bottom: var(--spacing-1);
}

.template-card {
  background: transparent;
  border: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
  align-items: stretch;
  min-width: 176px;
}

.template-preview {
  height: 96px;                        /* {components.template-card} preview-height */
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(var(--color-grid-canvas) 1px, transparent 1px),
    linear-gradient(90deg, var(--color-grid-canvas) 1px, transparent 1px),
    var(--color-surface-base);         /* aperçu « canvas vierge » — grille fine du board */
  background-size: 24px 24px;
}

.template-card:hover .template-preview {
  border-color: var(--color-primary);
}

.template-label {
  font-size: var(--font-size-ui-sm);
  color: var(--color-ink-muted);
  text-align: left;
}

/* REQ-21 — en-tête du tableau des récents avec la bascule liste/tuiles à droite (home Miro). */
.recent-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-3);
}

.view-toggle {
  background: transparent;
  border: none;
  padding: var(--spacing-2);
  color: var(--color-ink-muted);
  display: inline-flex;
  align-items: center;
}

.view-toggle:hover {
  color: var(--color-ink);
}

/* Lignes {components.board-row} : fond transparent, hover sunken, filet bas — denses comme
   la home Miro (« dense uniquement dans le tableau »). */
.board-list.board-rows {
  list-style: none;
  margin: 0;
  padding: 0;
}

.board-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  padding: 12px var(--spacing-4);      /* {components.board-row} */
  border-bottom: 1px solid var(--color-line);
  background: transparent;
  color: var(--color-ink);
  text-decoration: none;
}

.board-list .board-row:hover,
.recent-grid .board-row:hover {
  background: var(--color-surface-sunken);
}

/* Pastille couleur : contenu du board (dernier élément coloré modifié) — neutre si absent. */
.board-dot {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.board-name {
  font-weight: var(--font-weight-board-title);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.board-meta {
  margin-left: auto;
  display: flex;
  gap: var(--spacing-4);
  font-size: var(--font-size-ui-sm);
  white-space: nowrap;
}

/* Vue tuiles : mêmes données, cartes aplaties à la {rounded.lg}. */
.recent-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--spacing-3);
}

.recent-grid .board-row {
  border-bottom: none;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
}

/* Écran vide serif (EXPERIENCE.md) : « Rien pour l'instant. » + une seule action. */
.home-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-4);
  padding: var(--spacing-6) 0;
}

/* Second usage toléré du serif : l'écran vide (« aucun board »), jamais ailleurs. */
.home-empty-title {
  margin: 0;
  font-family: var(--font-greeting);
  font-size: var(--font-size-greeting);
  font-weight: var(--weight-greeting);
  line-height: var(--line-height-greeting);
}

.recent-no-match {
  padding: var(--spacing-4) 0;
}

.canvas-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative; /* ancre de la barre d'actions et du toast (E02) */
}

/* Fond du board : blanc plein cadre {colors.surface-canvas}. Grille REQ-02 : fines lignes
   1 px (jamais des points), couleur discret {colors.grid-canvas}. Les stops sont en pixels
   ABSOLUS pour que l'épaisseur reste 1 px quel que soit le zoom ; seul background-size/position
   scale via JS dans applyViewport() — peinture uniquement, aucun re-layout (ZOM-1, INV-1). */
.canvas-container {
  flex: 1;
  position: relative;
  overflow: hidden;
  background-color: var(--color-surface-canvas);
  background-image:
    linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
  background-size: 28px 28px; /* maille ~28 px monde ; écrasée par applyViewport() à l'exécution */
  /* Le drag gauche fond trace le marquee (REQ-01) : curseur flèche par défaut.
     Pan = clic droit, Espace maintenu (.pan-ready → grab) ou bouton central. */
  cursor: default;
  touch-action: none;
}

.canvas-container.pan-ready {
  cursor: grab;
}

.canvas-container.dragging {
  cursor: grabbing;
}

/* Couche du monde : surface des éléments (E02), transformée par le GPU. */
.world {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  transform-origin: 0 0;
  will-change: transform;
}

/* ===================== S3 — pilule titre du board (chrome flottant) ===================== */

/* Le header quitte le flux : ancre haut-gauche posée au-dessus du canvas plein cadre.
   z-index 45 : au-dessus des overlays canvas (≤ 40), sous la couche drawer S2 (60+). */
.board-chrome {
  position: absolute;
  top: var(--spacing-2);
  left: var(--spacing-3);
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  z-index: 45;
}

/* Pilule titre : ☰ · nom (édition inline au clic) · badge « Interne » · ⋮ — contenu spécifié par
   DESIGN.md {components.pill-floating topbar board} ; ancre du popover ⋮. */
.board-pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--spacing-1);
  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
}

/* Boutons icônes et titre hors habillage générique ([data-board-pill], sort du [data-nav-drawer] S2).
   Discrets : fond transparent, survol en creux doux {colors.surface-sunken} (doctrine hover). */
.board-chrome button[data-board-pill] {
  background: transparent;
  border: none;
  color: var(--color-ink);
  font-size: var(--font-size-ui);
  padding: var(--spacing-1) var(--spacing-2);
  border-radius: var(--radius-md); /* survol non rectangulaire dans une pilule arrondie (revue quick S3) */
}

.board-chrome button[data-board-pill]:hover:not(:disabled) {
  background: var(--color-surface-sunken);
}

/* Nom affiché : graisse de titre board ({typography.board-title} 600), troncature si long. */
.board-title {
  font-weight: var(--font-weight-board-title);
  max-width: 24ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Édition inline : input filet {colors.line} rayon sm, même typo que le chrome. */
.board-title-input {
  font-family: inherit;
  font-size: var(--font-size-ui);
  color: var(--color-ink);
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-sm);
  padding: var(--spacing-1) var(--spacing-2);
  width: 20ch;
}

/* Badge « Interne » : pastille radius-full sur jaune pâle {colors.badge-soft-bg}, typo ui-sm. */
.board-badge {
  background: var(--color-badge-soft-bg);
  color: var(--color-ink);
  font-size: var(--font-size-ui-sm);
  border-radius: var(--radius-full);
  padding: var(--spacing-1) var(--spacing-2);
}

/* Menu ⋮ : popover ancré SOUS la pilule, bord gauche aligné sur son bord gauche — un `right`
   ferait déborder les libellés longs hors du viewport quand le nom est court (revue quick S3).
   z-index dans le contexte .board-chrome (45) : au-dessus du scrim, sous la couche drawer. */
.board-menu {
  position: absolute;
  top: calc(100% + var(--spacing-2));
  left: 0;
  /* Popovers menus en rayon {rounded.lg} (DESIGN.md) — écrase le xl hérité de .pill-floating. */
  border-radius: var(--radius-lg);
  z-index: 56;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  padding: var(--spacing-1);
}

.board-menu button[data-board-pill] {
  text-align: left;
  white-space: nowrap;
  border-radius: var(--radius-sm);
}

/* Entrées réservées (Préférences/Historique) : libellés GRISÉS {colors.ink-muted} — REQ-08 —
   et inertes (disabled natif). */
.board-menu button[data-board-pill]:disabled {
  color: var(--color-ink-muted);
  cursor: default;
}

/* Couche clic-hors transparent couvrant le viewport — tout clic en dehors referme le menu. */
.board-menu-scrim {
  position: fixed;
  inset: 0;
  z-index: 55;
}

/* ===================== S4 — tool-rail gauche flottante (REQ-09..REQ-12) ===================== */

/* Carte blanche flottante ancrée au bord gauche, centrée verticalement (DESIGN.md « Tool-rail
   verticale » : marge 12 px = {spacing.3}). Centrage par marges auto plutôt que transform : un
   `transform` transformerait le contexte des enfants en position:fixed — le scrim de fermeture,
   lui, doit rester ancré au viewport (mecanique .board-menu-scrim S3). */
.tool-rail {
  position: absolute;
  left: var(--spacing-3);
  top: 0;
  bottom: 0;
  margin-top: auto;
  margin-bottom: auto;
  height: fit-content;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--spacing-2);
  /* z-index 44 volontairement SOUS le chrome S3 (45) : en viewport court (< ~543 px de haut, mesuré)
     le centrage à marges auto fait déborder la rail vers la pilule titre ; à cette couche, ☰/titre
     restent cliquables quelle que soit la taille (revue quick S4 — preuve exécution Playwright).
     Reste au-dessus des overlays canvas (≤ 40) et sous le drawer S2 (60+). */
  z-index: 44;
}

/* Boutons icônes {components.icon-button-rail} : 40 px ronds radius-full, trait fin currentColor.
   Hors habillage générique via [data-tool-rail] (sort du [data-nav-drawer]/[data-board-pill]). */
.tool-rail button[data-tool-rail] {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  background: transparent;
  border: none;
  color: var(--color-ink);
  border-radius: var(--radius-full); /* boutons icônes ronds dans la tool-rail ({rounded.full}) */
}

.tool-rail button[data-tool-rail]:hover:not(:disabled) {
  background: var(--color-surface-sunken);
}

/* Outil actif : fond en creux {colors.surface-sunken}, encre ink — PAS un remplissage noir. */
.tool-rail button[data-tool-rail].active {
  background: var(--color-surface-sunken);
  color: var(--color-ink);
}

/* Entrées réservées (Cadre/Commentaire/Undo/Redo) : grisées ink-muted, inertes — REQ-12,
   même traitement que les entrées « bientôt » du menu ⋮ S3. */
.tool-rail button[data-tool-rail]:disabled {
  color: var(--color-ink-muted);
  cursor: default;
}

/* Filet de segment entre deux outils (REQ-09) ; variant bas : marge élargie détache le segment Undo/Redo. */
.rail-sep {
  width: 24px;
  height: 1px;
  background: var(--color-line);
  margin: var(--spacing-1) auto;
}

.rail-sep-bottom {
  margin: var(--spacing-2) auto;
}

/* Popovers Formes/Modèles : panneau ancré à droite de la rail, même surface+filet que le menu ⋮,
   rayon {rounded.lg} ; scrim clic-hors transparent identique au mécanisme S3. */
.rail-popover {
  position: absolute;
  left: calc(100% + var(--spacing-2));
  top: 50%;
  transform: translateY(-50%);
  border-radius: var(--radius-lg); /* popovers menus en rayon lg (DESIGN.md) */
  z-index: 2; /* au-dessus du scrim, dans la pile .tool-rail (45) */
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
}

.rail-popover button[data-tool-rail] {
  width: auto;
  height: auto;
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  text-align: left;
  white-space: nowrap;
  border-radius: var(--radius-sm); /* entrées de popover en rayon sm, comme .board-menu S3 */
  padding: var(--spacing-1) var(--spacing-2);
}

.rail-popover-scrim {
  position: fixed;
  inset: 0;
  z-index: 1; /* sous le popover, au-dessus du reste — clic-hors referme */
}

/* ===================== S5 — widget zoom bottom-right flottant (REQ-13/REQ-14) ===================== */

/* Pilule flottante ancrée bas-droite (miroir de l'ancrage .tool-rail) : ajuster-au-contenu · − /
   % ▾ / + · zoom sur la sélection. z-index 45 comme le chrome S3 ; pas de `transform` ici non plus —
   il transformerait le contexte des enfants et le scrim clic-hors cesserait d'être ancré au viewport
   (même doctrine que .tool-rail S4). */
.zoom-widget {
  position: absolute;
  right: var(--spacing-3);
  bottom: var(--spacing-3);
  display: flex;
  align-items: center;
  gap: var(--spacing-1);
  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
  z-index: 45;
}

/* Contrôles hors habillage générique ([data-zoom-widget]) ; boutons icônes 40 px ronds radius-full —
   même système que la tool-rail ({components.icon-button-rail}, DESIGN.md « les icônes sont un
   système »). Les span enveloppes portent les infobulles (title fiable aussi sur bouton disabled). */
.zoom-widget button[data-zoom-widget] {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  background: transparent;
  border: none;
  color: var(--color-ink);
  border-radius: var(--radius-full); /* boutons icônes ronds ({rounded.full}) */
}

.zoom-widget button[data-zoom-widget]:hover:not(:disabled) {
  background: var(--color-surface-sunken);
}

/* Entrées inactives (aucun élément / aucune sélection — matrice REQ-14) : grisées ink-muted, inertes —
   même traitement que les entrées réservées S3/S4. */
.zoom-widget button[data-zoom-widget]:disabled {
  color: var(--color-ink-muted);
  cursor: default;
}

/* Le pourcentage est un CONTRÔLE (DESIGN.md « Contrôles de zoom » — jamais une étiquette muette) :
   largeur auto, typo chrome, chevron discret. */
.zoom-widget button[data-zoom-widget].zoom-percent {
  width: auto;
  display: flex;
  align-items: center;
  gap: var(--spacing-1);
  padding: var(--spacing-2) var(--spacing-3); /* cible ≥ tactile confort en rayon md */
  border-radius: var(--radius-md);
  font-size: var(--font-size-ui);
  font-weight: var(--font-weight-board-title);
  white-space: nowrap;
}

.zoom-widget .zoom-percent svg {
  width: 14px;
  height: 14px; /* chevron d'ouverture du menu % — plus petit que les icônes 20 px */
}

/* Menu des presets (25/50/100/200/400) : popover ancré AU-DESSUS du widget, bord droit aligné sur
   son bord droit ; rayon {rounded.lg} comme les popovers menus S3/S4. z-index dans la pile
   .zoom-widget (45) : au-dessus du scrim, sous la couche drawer S2 (60+). */
.zoom-menu {
  position: absolute;
  bottom: calc(100% + var(--spacing-2));
  right: 0;
  border-radius: var(--radius-lg);
  z-index: 56; /* même sort que .board-menu S3 */
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  padding: var(--spacing-1);
}

.zoom-menu button[data-zoom-widget] {
  width: auto;
  height: auto;
  display: block;
  text-align: left;
  white-space: nowrap;
  border-radius: var(--radius-sm); /* entrées de popover en rayon sm, comme .board-menu S3 */
  padding: var(--spacing-1) var(--spacing-2);
}

/* Couche clic-hors transparent — tout clic en dehors referme le menu % avec focus restitué. */
.zoom-menu-scrim {
  position: fixed;
  inset: 0;
  z-index: 55; /* sous le popover, au-dessus du reste (même sort que .board-menu-scrim S3) */
}

/* Occupation du board : le conteneur canvas remplit la zone ; les panneaux flottants (drawer nav
   S2, drawer image S7) s'y ancrent en absolu par-dessus sans réduire le canvas. */
.canvas-area {
  flex: 1;
  display: flex;
  min-height: 0;
  position: relative;
}

.canvas-container.placing {
  cursor: crosshair;
}

/* Barre d'actions contextuelle ancrée près de la sélection (S6, REQ-15) : plus d'ancrage figé —
   left/top sont peints en mutation directe depuis planActionBarPlacement() (planner pur testé :
   au-dessus par défaut, dessous si near-edge, bornes clampées dans le canvas). Montée dans
   .canvas-container : coordonnées 1:1 avec la projection écran. */
.element-actionbar {
  position: absolute;
  transform: translateX(-50%); /* centerX du planner = centre de l'ancre (clampé dans le conteneur) */
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule {components.pill-floating} */
}

.element-actionbar button.danger {
  color: var(--color-danger);
}

/* Repli « ⋯ » (S6) : pastille ronde quand la barre pleine ne tient pas horizontalement dans le
   conteneur au placement clampé — dimensions synchronisées avec COLLAPSED_ACTION_BAR_SIZE côté pur.
   Clic = déplie la barre complète ancrée au même point. */
.element-actionbar.action-pill {
  width: 36px;
  height: 36px;
  padding: 0;
  justify-content: center;
}

.element-actionbar.action-pill button {
  background: transparent;
  border: none;
  box-shadow: none;
  font-size: var(--font-size-ui);
  line-height: 1;
  width: 100%;
  height: 100%;
}

.swatches {
  display: inline-flex;
  gap: 4px;
}

/* Swatch : pastille 20 px, anneau d'actif/hover en bleu de marque ({components.swatch-palette}). */
.swatch {
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: var(--radius-full);
  border: 2px solid transparent;
}

.swatch.active,
.swatch:hover {
  /* ring-active {components.swatch-palette} : anneau détaché du bourrelet (offset 2 px),
     même pattern que .element.selected — la bordure transparente reste pour la géométrie. */
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : S9 pose la variante
   rouge plein {colors.danger} texte blanc réservée aux refus (DESIGN.md « Toast », promesse du
   commentaire initial et note deferred-work). Message et durée inchangés ; l'habillage pilule
   vient toujours de la liste commune en tête de feuille. */
.toast {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
}

/* Le toast est rendu <div class="toast error"> : la pilule lui vient de la liste commune en
   tête de feuille ; on n'ajoute ici que son padding de pilule. */
.toast.error {
  padding: var(--spacing-2) var(--spacing-3);
  background: var(--color-danger);       /* rouge plein refus serveur — DESIGN.md Toast (S9) */
  border-color: var(--color-danger);
  color: var(--color-surface-base);      /* texte blanc sur danger, prescription DESIGN.md */
}

/* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */

.element {
  position: absolute;
  user-select: none;
  touch-action: none;
}

/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary}. */
.element.selected {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Box de sélection tracée au drag gauche fond (REQ-01, décision demandeur 2026-12-09) :
   contour et linteau dérivés du bleu {colors.primary} — le tint intérieur est un mélange
   colorimétrique du jeton, pas une couleur inventée. Coordonnées monde dans .world. */
.marquee {
  position: absolute;
  border: 1px solid var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 16%, transparent);
  pointer-events: none;
}

.element.locked {
  cursor: default;
}

.element-text {
  /* F5 (high) : .world fait 1×1 px et sert de containing block — sans largeur
     explicite, le shrink-to-fit des éléments absolus écrase tout texte en colonne.
     max-content mesure le vrai contenu, borné par max-width comme Miro. */
  width: max-content;
  max-width: 360px;
  padding: 4px 6px;
  line-height: 1.35;
  min-width: 48px;
}

.element .text-content {
  white-space: pre-wrap;
  word-break: break-word;
}

.text-input {
  font: inherit;
  color: inherit;
  border: none;
  outline: 1px dashed var(--color-ink-muted);
  background: transparent;
  padding: 0;
  margin: 0;
  resize: none;
  overflow: hidden;
  width: 26ch;
  min-width: 100%;
}

.element-ellipse {
  border-radius: 50%;
}

/* F7 : la coupe du losange est sur le calque interne .diamond-fill — le conteneur
   (.element-diamond) reste entier pour l'outline de sélection et les badges. */
.element-diamond > .diamond-fill {
  position: absolute;
  inset: 0;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}

.element-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none; /* le drag se fait depuis la boîte parente */
}

.lock-badge {
  position: absolute;
  top: -12px;
  right: -8px;
  font-size: var(--font-size-ui-sm);
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-full);
  padding: 0 3px;
  pointer-events: none;
}

/* ---------- Drawer de recherche d'images (IMG-1 conservé, REQ-17 story S7) ---------- */

/* Drawer droit flottant de 320 px (EXPERIENCE.md « Panneau recherche images ») : ancré en absolu
   dans .canvas-area (déjà position:relative), il chevauche le canvas sans le réduire — la largeur du
   conteneur est libérée et le cadrage IMG-1 (centre viewport + jitter via placeImageHit) devient
   constant, drawer ouvert ou non. Surface chartée : carte flottante {colors.surface-base}, filet
   {colors.line}, rayon signature {rounded.xl} (« panneaux latéraux », DESIGN.md Shapes), ombre de
   chrome unique --shadow-pill (Elevation & Depth). z-index 48 : au-dessus du chrome flottant
   S3/S4/S5 (≤ 45) et des overlays canvas (≤ 40), SOUS le toast (50 — revue quick itération 0 :
   à égalité de z-index en overlay < 1280 px le panneau masquait le toast nommé d'un échec de
   posage, rupture de la doctrine ELN « jamais d'échec muet ») et sous la couche drawer nav S2 (60+).
   Non modal — parité Miro, décision demandeur 2026-12-10 : pas de voile ni de confinement, le canvas
   reste visible et navigable ; fermeture par ✕ ou la cascade Échap S4 (« une couche par appui ») —
   aucun écouteur clavier dédié n'est introduit ici. */
.image-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 48;
  width: 320px; /* EXPERIENCE.md Component Patterns — drawer droit 320 px */
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
  padding: var(--spacing-3);
  background: var(--color-surface-base); /* carte flottante > page (DESIGN.md Colors) */
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-pill);
}

/* < 1280 px : overlay plein écran couvrant le board plutôt que drawer latéral (table Responsive &
   Platform EXPERIENCE.md — première media query de la feuille). Fermeture inchangée (✕, Échap S4).
   Sous 1024 px hors vise : l'overlay couvre déjà tout le viewport, aucune garantie supplémentaire. */
@media (max-width: 1279px) {
  .image-panel {
    position: fixed;
    inset: 0;
    width: auto;
    border: none;
    border-radius: 0;
    box-shadow: none; /* plein cadre : pas d'élévation (DESIGN.md Elevation & Depth) */
  }
}

/* S7 : habillage dédié des deux boutons du drawer — exclus du habillage générique via F8
   ([data-image-drawer] porté par les BUTTONS ; la racine <aside> porte le même marqueur comme
   conteneur, symétrie ToolRail). Couleurs et rayons 100 % jetons ; les tailles brutes (28 px,
   padding 6/14) sont un écart assumé « sous l'échelle », même sort que .nav-drawer-add S2.
   Fermeture ✕ en bouton-icône rond (convention nav-drawer-add / DESIGN.md) ; « Rechercher » en
   CTA charbon compact, même vocabulaire que .primary ({colors.ink} sur {colors.surface-base}). */
.image-panel-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: none;
  border-radius: var(--radius-full);
}

.image-panel-close:hover {
  background: var(--color-surface-sunken); /* hover doux — même jeton que les entrées S2 */
}

.image-search-submit {
  padding: 6px 14px;
  background: var(--color-ink);
  color: var(--color-surface-base);
  border: none;
  border-radius: var(--radius-full); /* boutons CTA ronds (.primary, « + » S2) */
}

.image-search-submit:disabled {
  opacity: 0.6; /* même sort que .nav-drawer-add:disabled (S2) */
  cursor: default;
}

.image-panel > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.image-panel form {
  display: flex;
  gap: 6px;
}

.image-panel input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
}

.image-grid {
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.image-hit {
  padding: 0;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-md);
  overflow: hidden;
  aspect-ratio: 4 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-hit:hover {
  outline: 2px solid var(--color-primary);
}

.image-hit img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Feedback PAN-1 prioritaire (revue ADV-10) : quand le pan est armé (.pan-ready) ou actif
   (.dragging), grab/grabbing l'emporte sur crosshair (.placing, déclaré plus haut à spécificité
   égale) et sur cursor:default des éléments verrouillés — ce bloc clôt la feuille pour gagner
   la cascade quelle que soit la combinaison d'états ; le sélecteur descendant force aussi le
   curseur de navigation au-dessus des éléments survolés pendant un pan. */
.canvas-container.pan-ready,
.canvas-container.pan-ready .world * {
  cursor: grab;
}

.canvas-container.dragging,
.canvas-container.dragging .world * {
  cursor: grabbing;
}

/* Région aria-live toujours montée dans le DOM mais visuellement masquée sous 2 éléments
   sélectionnés (revue ADV-11 : les lecteurs d'écran n'annoncent pas l'insertion brutale d'une
   live region — on ne change que son texte). */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* ===================== Drawer de navigation (REQ-03/REQ-04, story S2) ===================== */

/* Panneau latéral 280 px : il chevauche le contenu sans réduire le canvas (DESIGN.md Layout &
   Spacing). Couche au-dessus du chrome existant (les overlays canvas vivent à z-index ≤ 50).
   Toutes les valeurs puient dans les jetons :root de S1 — aucune valeur hors charte. */

.nav-drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  /* Voile encre dilué — dérivé du jeton --color-ink uniquement, pas de gris pur. */
  background: color-mix(in srgb, var(--color-ink) 32%, transparent);
}

.nav-drawer-panel {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 61;
  width: 280px; /* DESIGN.md « Panneau latéral » */
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
  padding: var(--spacing-4) var(--spacing-3);
  background: var(--color-surface-page); /* fond page, jamais de blanc pur */
  border-right: 1px solid var(--color-line);
  box-shadow: var(--shadow-pill); /* unique ombre de chrome (Elevation & Depth) */
}

/* « Focus visible à l'intérieur » à l'ouverture (matrice REQ-03) : le panneau reçoit le focus
   au clavier, il doit le montrer — accent de jeton --color-primary. */
.nav-drawer-panel:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.nav-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-2);
  padding: var(--spacing-1) var(--spacing-2) 0;
}

/* Mot de marque textuel en attendant story-renommage-mira — pas d'invention de logo. */
.nav-drawer-brand {
  font-size: var(--font-size-ui-sm);
  font-weight: var(--font-weight-board-title);
  color: var(--color-ink-muted);
}

/* « + » charbon rond : bouton-icône radius full ({colors.ink}, {rounded.full}). Le signe est
   un SVG vectoriel (aucune taille typo hors jetons — contrainte Always REQ-01 épopée). */
.nav-drawer-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  background: var(--color-ink);
  color: var(--color-surface-base);
  border: none;
  border-radius: var(--radius-full);
}

/* Les icônes outline des entrées ne se font jamais écraser par un label long. */
.nav-drawer-item > svg {
  flex-shrink: 0;
}

.nav-drawer-add:disabled {
  opacity: 0.6;
  cursor: default;
}

.nav-drawer-error {
  padding-inline: var(--spacing-2);
}

.nav-drawer-nav {
  display: flex;
  flex-direction: column;
  gap: 2px; /* resserrement volontaire des entrées — sous l'échelle d'espacement */
}

/* Entrée du drawer : ligne icône + label, transparent au repos, hover doux sunken. */
.nav-drawer-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  width: 100%;
  padding: var(--spacing-2) var(--spacing-3);
  background: transparent;
  border: none;
  border-radius: var(--radius-md);
  color: var(--color-ink);
  text-align: left;
}

.nav-drawer-item:hover:not(:disabled) {
  background: var(--color-surface-sunken); /* hover doux — jeton existant */
}

/* Entrée réservée (Profil « bientôt ») : grisée et inerte, jamais cliquable. */
.nav-drawer-item.is-disabled,
.nav-drawer-item:disabled {
  color: var(--color-ink-muted);
  cursor: default;
}

/* Compte utilisateur ancré en bas (EXPERIENCE.md Drawer). */
.nav-drawer-account {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  padding-top: var(--spacing-3);
  border-top: 1px solid var(--color-line);
}

/* Pseudo long (≤ 64 caractères côté serveur) tronqué au lieu de comprimer l'icône/débordér
   le panneau fixe de 280 px (revue quick S2, finding 10). */
.nav-drawer-pseudo {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Menu compte : popover carte aplatie (radius lg « popovers menus » + ombre de chrome).
   order: -1 — le DOM garde déclencheur → items pour la tabulation ; le menu s'affiche au-dessus. */
.nav-drawer-menu {
  order: -1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--spacing-1);
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pill);
}

.nav-drawer-menu .nav-drawer-item {
  padding: var(--spacing-2);
}

/* ===================== S9 — États & accessibilité (REQ-22..REQ-25) ===================== */

/* --- Skeletons sobres {colors.surface-sunken} : blocs statiques sans shimmer, jamais de spinner seul.
   Toute couleur puise dans les jetons :root de S1 (REQ-01 épopée). --- */

/* Accueil — barres calibrées sur les lignes du tableau récents (.board-row porté par le markup,
   donc même gabarit/padding/filet ; seul le contenu gris sunken change au peuplement). */
.skeleton,
.home-skeleton .skeleton-dot {
  background: var(--color-surface-sunken);
}

.home-skeleton .skeleton-dot {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.home-skeleton .skeleton-bar {
  height: 12px;
  border-radius: var(--radius-sm); /* largeur variant en inline : gabarit de contenu, pas un jeton */
}

.home-skeleton .skeleton-meta {
  margin-left: auto; /* même ancrage que .board-meta pour ne pas re-layout au peuplement */
  width: 200px;
  height: 10px;
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

/* Board — silhouettes du chrome aux ancrages réels (pilule top-left board-chrome, rail gauche
   tool-rail centrée verticalement, widget zoom bottom-right) : le réseau lent ressemble déjà au
   chrome Miro-like ; remplacé par le vrai chrome dès que `board` est set. pointer-events: none —
   c'est un pur état visuel, rien ne se clique pendant le fetch. */
.board-loading-skeleton {
  position: fixed;
  inset: 0;
  pointer-events: none;
}

.board-loading-skeleton .skeleton-pill-top {
  position: absolute;
  top: var(--spacing-2);   /* ancre .board-chrome */
  left: var(--spacing-3);
  width: 300px;
  height: 40px;            /* hauteur de pilule (boutons icônes 40 + padding pill) */
  border-radius: var(--radius-xl);
}

.board-loading-skeleton .skeleton-rail-left {
  position: absolute;
  left: var(--spacing-3);  /* ancre .tool-rail : centrée verticalement par marges auto */
  top: 0;
  bottom: 0;
  margin-top: auto;
  margin-bottom: auto;
  width: 56px;             /* boutons 40 + padding pill-floating des deux côtés */
  height: 380px;
  border-radius: var(--radius-xl);
}

.board-loading-skeleton .skeleton-zoom-right {
  position: absolute;
  right: var(--spacing-3); /* ancre .zoom-widget bottom-right */
  bottom: var(--spacing-3);
  width: 200px;
  height: 40px;
  border-radius: var(--radius-xl);
}

/* --- Bandeau hors-ligne (REQ-23) — pilule ambre haut-centre {colors.badge-soft-bg}, texte exact
   de la spine. z-index 53 : au-dessus du toast (50), SOUS le scrim du menu board (55/56) et le
   drawer S2 (60+) — un état ne doit jamais voler une couche ouverte. Non interactif : aucun geste
   n'est intercepté, le canvas reste navigable pendant la coupure. --- */
.offline-banner {
  position: fixed;
  top: var(--spacing-2);
  left: 50%;
  transform: translateX(-50%);
  z-index: 53;
  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
  background: var(--color-badge-soft-bg);
  border-color: color-mix(in srgb, var(--color-brand-yellow) 30%, var(--color-line));
  color: var(--color-ink);
  pointer-events: none;
}

/* --- Écrans de garde re-chartés (REQ-24) — carte aplatie existante + message en graisse de titre
   board et un seul CTA charbon .primary {components.button-primary-charcoal}. Plus aucun bouton
   texte fléché (report S3 tenu). --- */
.guard-card {
  max-width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;      /* message puis CTA, centrés comme la home Miro */
  gap: var(--spacing-4);
  text-align: center;
}

.guard-message {
  margin: 0;
  font-size: var(--font-size-ui);
  font-weight: var(--font-weight-board-title); /* graisse de titre UI — le serif reste éditorial */
}

---

## FICHIER — app/docs/manual-tests.md (post-change, section S9 ajoutée ; préambule S1–S8 tronqué : doctrine manuelle établie)

# États & accessibilité (REQ-22…REQ-25, story S9 epic-refonte-ux-mira)

Prérequis : un compte, au moins un board existant ; DevTools pour le throttling réseau et la
bascule offline. Les checks DOM purs suivent la doctrine navigateur manuel établie S1–S8 (le
serveur est couvert par `npm test`).

## STATES-1 — Skeletons de chargement accueil (REQ-22)

1. DevTools → Network → **Slow 3G** (ou throttling personnalisé), puis recharger l'accueil ;
2. Pendant le fetch des récents : la salutation, la recherche et le carrousel sont **déjà
   interactifs**, et les lignes du tableau sont remplacées par des **barres grises sobres**
   (`--color-surface-sunken`) calibrées comme de vraies lignes — jamais de spinner seul ;
3. Au peuplement, les barres sont remplacées sans saut de gabarit perceptible (même tracé que
   `.board-row`).

## STATES-2 — Silhouettes chrome au chargement du board (REQ-22)

1. Throttling réseau actif, ouvrir un board depuis l'accueil ;
2. Pendant le fetch : plus de carte « Chargement du board… » — trois **silhouettes sunken**
   apparaissent aux ancrages réels du chrome : pilule top-left, barre gauche centrée verticalement
   (rail), pilule bas-droite (zoom) ;
3. Dès que le board est chargé, le vrai chrome (pilule, tool-rail, widget zoom) est **immédiatement
   interactif** et les éléments se peuplent ensuite sans bloquer le chrome.

## STATES-3 — Bandeau « Hors connexion » (REQ-23)

1. Sur un board ou l'accueil : DevTools → Network → **Offline**, puis déclencher une action réseau
   (ou attendre l'événement navigateur) ;
2. Un **bandeau pilule ambre** (`--color-badge-soft-bg`) s'affiche en haut-centre avec le texte exact
   « Hors connexion — vos actions reprendront au retour » ; il ne cappe aucun clic ni geste ;
3. Le **canvas reste navigable** pendant la coupure : zoom molette, pan Espace/bouton central et
   sélection fonctionnent (gestes locaux) ;
4. Repasser en ligne (DevTools → Online) : le bandeau **disparaît sans rechargement de page**.

## STATES-4 — Carte 404 et écran d'erreur re-chartés (REQ-24)

1. Ouvrir un board supprimé (ou un `#/board/<id-inexistant>` saisi à la main) : carte propre
   **« Tableau introuvable. »** + un seul CTA charbon « Retour à mes boards » — plus aucun bouton
   texte fléché « ← … » ;
2. Le clic sur le CTA ramène à l'accueil ;
3. Coupure réseau avant ouverture d'un board (getBoard en échec non-404) : même carte re-chartée,
   avec le message d'erreur serveur et le même CTA.

## STATES-5 — Tab focus visible partout + Tab-sélection canvas (REQ-25)

1. Parcourir au **Tab / Maj+Tab** l'accueil, le drawer et le chrome du board : chaque contrôle
   focalisable montre un **anneau bleu `--color-primary`** (Chrome/Firefox : clavier uniquement —
   pas d'anneau parasite à la souris) ;
2. Sur un board peuplé, Tab continue jusqu'aux **éléments du canvas** : chacun reçoit l'anneau et
   devient **la sélection** (barre d'actions mono affichée) ; le Tab suivant passe à l'élément
   suivant ;
3. Un **clic souris** sur un élément (y compris Maj+clic pour basculer, ou drag d'un ensemble
   multi-sélectionné) ne remplace PAS la sélection par l'élément cliqué — la bascule et le drag
   groupé E02/S6 sont intacts ;
4. Échap continue de vider la sélection une couche à la fois ; les raccourcis V/T/R/O/D armés avec
   un élément focalisé au clavier fonctionnent toujours (la frappe dans un textarea ne déclenche pas d'armement).

## STATES-6 — Toast refus en rouge plein nommé (INV-2, REQ-25)

1. Déclencher un refus serveur nommé (ex. drag d'un élément verrouillé protégé par un tiers, ou
   renommage avec API coupée) ;
2. Le toast s'affiche en **pilule rouge plein `--color-danger` texte blanc** (variante DESIGN.md
   « Toast » réservée aux refus), message serveur nommé inchangé, disparition après ~5 s comme
   avant — aucun échec muet ;
3. Échec des éléments APRÈS chargement du board (DevTools : bloquer `/api/boards/:id/elements` en
   offline juste après l'ouverture) : le chrome reste vivant, un toast nommé « Éléments du board
   indisponibles » s'affiche et la grille vide reste navigable — plus de carte d'erreur totale.

## Résultat attendu récapitulatif (S9)

| Case | Attendu |
|---|---|
| Chargement accueil | Barres skeleton sunken à la place des lignes ; salutation/recherche interactives dès l'affichage (STATES-1, REQ-22) |
| Chargement board | Silhouettes pilule/rail/zoom aux ancrages du chrome ; chrome interactif pendant le peuplement ; échec d'éléments post-chargement = toast nommé, canvas vide navigable (STATES-2/6, REQ-22, INV-2) |
| Hors connexion | Bandeau ambre haut-centre au texte exact de la spine ; affiché/caché par l'événement navigateur sans rechargement ; canvas navigable pendant la coupure (STATES-3, REQ-23) |
| 404 / erreur garde | Carte « Tableau introuvable. » + CTA charbon unique re-chartés ; plus de bouton texte fléché nulle part (STATES-4, REQ-24) |
| Clavier | Anneau `--color-primary` visible sur tout control au Tab ; Tab-sur-élément-canvas = sélection de cet élément ; clic/Maj+clic/drag conservent la sémantique E02–S6 (STATES-5, REQ-25) |
| Toast refus | Rouge plein `--color-danger` texte blanc, message nommé serveur inchangé, aria-live polite via role=status (STATES-6, INV-2/REQ-25) |

---

## DIFF SOUS REVUE (git diff 2686e3d -- app, arbre de travail inclus fichiers non suivis)

```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 59b996c..adedc2a 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -639,3 +639,82 @@ Salutation à tester en changeant l'heure système si besoin — bornes du code
 | Recherche | `/` focuse le champ ; filtrage par nom ; Entrée ouvre le premier résultat ; 0 résultat = message discret sans navigation (HOME-2, REQ-19) |
 | Carrousel | Première carte « Créer un tableau vierge » → board vide créé et ouvert ; refus nommé visible en cas d'échec ; écran vide serif + action unique (HOME-3, REQ-20) |
 | Récents | Nom + pastille couleur du contenu, Ouvert/Modifié triés par activité décroissante ; bascule liste/tuiles persistée au rechargement (HOME-4, REQ-21) |
+
+# États & accessibilité (REQ-22…REQ-25, story S9 epic-refonte-ux-mira)
+
+Prérequis : un compte, au moins un board existant ; DevTools pour le throttling réseau et la
+bascule offline. Les checks DOM purs suivent la doctrine navigateur manuel établie S1–S8 (le
+serveur est couvert par `npm test`).
+
+## STATES-1 — Skeletons de chargement accueil (REQ-22)
+
+1. DevTools → Network → **Slow 3G** (ou throttling personnalisé), puis recharger l'accueil ;
+2. Pendant le fetch des récents : la salutation, la recherche et le carrousel sont **déjà
+   interactifs**, et les lignes du tableau sont remplacées par des **barres grises sobres**
+   (`--color-surface-sunken`) calibrées comme de vraies lignes — jamais de spinner seul ;
+3. Au peuplement, les barres sont remplacées sans saut de gabarit perceptible (même tracé que
+   `.board-row`).
+
+## STATES-2 — Silhouettes chrome au chargement du board (REQ-22)
+
+1. Throttling réseau actif, ouvrir un board depuis l'accueil ;
+2. Pendant le fetch : plus de carte « Chargement du board… » — trois **silhouettes sunken**
+   apparaissent aux ancrages réels du chrome : pilule top-left, barre gauche centrée verticalement
+   (rail), pilule bas-droite (zoom) ;
+3. Dès que le board est chargé, le vrai chrome (pilule, tool-rail, widget zoom) est **immédiatement
+   interactif** et les éléments se peuplent ensuite sans bloquer le chrome.
+
+## STATES-3 — Bandeau « Hors connexion » (REQ-23)
+
+1. Sur un board ou l'accueil : DevTools → Network → **Offline**, puis déclencher une action réseau
+   (ou attendre l'événement navigateur) ;
+2. Un **bandeau pilule ambre** (`--color-badge-soft-bg`) s'affiche en haut-centre avec le texte exact
+   « Hors connexion — vos actions reprendront au retour » ; il ne cappe aucun clic ni geste ;
+3. Le **canvas reste navigable** pendant la coupure : zoom molette, pan Espace/bouton central et
+   sélection fonctionnent (gestes locaux) ;
+4. Repasser en ligne (DevTools → Online) : le bandeau **disparaît sans rechargement de page**.
+
+## STATES-4 — Carte 404 et écran d'erreur re-chartés (REQ-24)
+
+1. Ouvrir un board supprimé (ou un `#/board/<id-inexistant>` saisi à la main) : carte propre
+   **« Tableau introuvable. »** + un seul CTA charbon « Retour à mes boards » — plus aucun bouton
+   texte fléché « ← … » ;
+2. Le clic sur le CTA ramène à l'accueil ;
+3. Coupure réseau avant ouverture d'un board (getBoard en échec non-404) : même carte re-chartée,
+   avec le message d'erreur serveur et le même CTA.
+
+## STATES-5 — Tab focus visible partout + Tab-sélection canvas (REQ-25)
+
+1. Parcourir au **Tab / Maj+Tab** l'accueil, le drawer et le chrome du board : chaque contrôle
+   focalisable montre un **anneau bleu `--color-primary`** (Chrome/Firefox : clavier uniquement —
+   pas d'anneau parasite à la souris) ;
+2. Sur un board peuplé, Tab continue jusqu'aux **éléments du canvas** : chacun reçoit l'anneau et
+   devient **la sélection** (barre d'actions mono affichée) ; le Tab suivant passe à l'élément
+   suivant ;
+3. Un **clic souris** sur un élément (y compris Maj+clic pour basculer, ou drag d'un ensemble
+   multi-sélectionné) ne remplace PAS la sélection par l'élément cliqué — la bascule et le drag
+   groupé E02/S6 sont intacts ;
+4. Échap continue de vider la sélection une couche à la fois ; les raccourcis V/T/R/O/D armés avec
+   un élément focalisé au clavier fonctionnent toujours (la frappe dans un textarea ne déclenche pas d'armement).
+
+## STATES-6 — Toast refus en rouge plein nommé (INV-2, REQ-25)
+
+1. Déclencher un refus serveur nommé (ex. drag d'un élément verrouillé protégé par un tiers, ou
+   renommage avec API coupée) ;
+2. Le toast s'affiche en **pilule rouge plein `--color-danger` texte blanc** (variante DESIGN.md
+   « Toast » réservée aux refus), message serveur nommé inchangé, disparition après ~5 s comme
+   avant — aucun échec muet ;
+3. Échec des éléments APRÈS chargement du board (DevTools : bloquer `/api/boards/:id/elements` en
+   offline juste après l'ouverture) : le chrome reste vivant, un toast nommé « Éléments du board
+   indisponibles » s'affiche et la grille vide reste navigable — plus de carte d'erreur totale.
+
+## Résultat attendu récapitulatif (S9)
+
+| Case | Attendu |
+|---|---|
+| Chargement accueil | Barres skeleton sunken à la place des lignes ; salutation/recherche interactives dès l'affichage (STATES-1, REQ-22) |
+| Chargement board | Silhouettes pilule/rail/zoom aux ancrages du chrome ; chrome interactif pendant le peuplement ; échec d'éléments post-chargement = toast nommé, canvas vide navigable (STATES-2/6, REQ-22, INV-2) |
+| Hors connexion | Bandeau ambre haut-centre au texte exact de la spine ; affiché/caché par l'événement navigateur sans rechargement ; canvas navigable pendant la coupure (STATES-3, REQ-23) |
+| 404 / erreur garde | Carte « Tableau introuvable. » + CTA charbon unique re-chartés ; plus de bouton texte fléché nulle part (STATES-4, REQ-24) |
+| Clavier | Anneau `--color-primary` visible sur tout control au Tab ; Tab-sur-élément-canvas = sélection de cet élément ; clic/Maj+clic/drag conservent la sémantique E02–S6 (STATES-5, REQ-25) |
+| Toast refus | Rouge plein `--color-danger` texte blanc, message nommé serveur inchangé, aria-live polite via role=status (STATES-6, INV-2/REQ-25) |
diff --git a/app/web/src/App.tsx b/app/web/src/App.tsx
index 059d99a..8f50d5b 100644
--- a/app/web/src/App.tsx
+++ b/app/web/src/App.tsx
@@ -3,6 +3,7 @@ import { api } from './api';
 import { AuthView } from './views/AuthView';
 import { HomeView } from './views/HomeView';
 import { CanvasBoard } from './views/CanvasBoard';
+import { OfflineBanner } from './components/OfflineBanner';
 
 const BOARD_ROUTE = /^#\/board\/(.+)$/;
 
@@ -41,8 +42,11 @@ export function App() {
 
   const boardMatch = BOARD_ROUTE.exec(hash);
 
+  // S9 (REQ-23) : une seule instance du bandeau hors-ligne au-dessus de TOUTES les surfaces
+  // authentifiées — la détection online/offline est globale (State Patterns, EXPERIENCE.md).
+  let view;
   if (!pseudo) {
-    return (
+    view = (
       <AuthView
         onAuthenticated={(p) => {
           // ACC-1/ACC-2 : après authentification on atterrit sur l'accueil boards ;
@@ -52,11 +56,9 @@ export function App() {
         }}
       />
     );
-  }
-
-  if (boardMatch) {
+  } else if (boardMatch) {
     const boardId = decodeURIComponent(boardMatch[1]);
-    return (
+    view = (
       <CanvasBoard
         key={boardId}
         boardId={boardId}
@@ -65,7 +67,14 @@ export function App() {
         onLogout={handleLogout}
       />
     );
+  } else {
+    view = <HomeView pseudo={pseudo} onLogout={handleLogout} />;
   }
 
-  return <HomeView pseudo={pseudo} onLogout={handleLogout} />;
-}
\ No newline at end of file
+  return (
+    <>
+      <OfflineBanner />
+      {view}
+    </>
+  );
+}
diff --git a/app/web/src/components/OfflineBanner.tsx b/app/web/src/components/OfflineBanner.tsx
new file mode 100644
index 0000000..b53139e
--- /dev/null
+++ b/app/web/src/components/OfflineBanner.tsx
@@ -0,0 +1,33 @@
+import { useEffect, useState } from 'react';
+
+/**
+ * S9 (REQ-23) — bandeau « Hors connexion » global.
+ * Détection PUREMENT navigateur (`navigator.onLine` + événements window online/offline), aucun
+ * travail serveur (décision épopée 2026-12-09). Pilule ambre haut-centre `{colors.badge-soft-bg}` ;
+ * le canvas reste navigable pendant la coupure (pan/zoom sont locaux) — le bandeau n'intercepte
+ * aucun geste (pointer-events: none, habillage .offline-banner).
+ */
+export function OfflineBanner() {
+  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
+
+  useEffect(() => {
+    const goOnline = () => setOnline(true);
+    const goOffline = () => setOnline(false);
+    window.addEventListener('online', goOnline);
+    window.addEventListener('offline', goOffline);
+    return () => {
+      window.removeEventListener('online', goOnline);
+      window.removeEventListener('offline', goOffline);
+    };
+  }, []);
+
+  if (online) return null;
+
+  // Texte exact de la spine State Patterns (EXPERIENCE.md « Hors-ligne / réseau coupé »).
+  // role="status" = annonce aria-live polite : c'est un état, pas une alerte bloquante.
+  return (
+    <div className="pill-floating offline-banner" role="status">
+      Hors connexion — vos actions reprendront au retour
+    </div>
+  );
+}
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 2b6189c..9e62863 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -99,6 +99,16 @@ body {
   background: var(--color-surface-page);
 }
 
+/* Plancher accessibilité (EXPERIENCE.md, REQ-25 / S9) — focus clavier visible {colors.primary}
+   PARTOUT : chrome, contrôles et éléments du canvas. Règle globale volontairement peu spécifique ;
+   les règles dédiées plus précises (.nav-drawer-panel:focus-visible offset -2, .element.selected)
+   gardent la main quand elles existent. Aucun outline n'est retiré ailleurs dans la feuille :
+   rien n'est remplacé par ce plancher sans compensation. */
+:focus-visible {
+  outline: 2px solid var(--color-primary);
+  outline-offset: 2px;
+}
+
 .screen {
   min-height: 100%;
   display: flex;
@@ -846,9 +856,10 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   outline-offset: 2px;
 }
 
-/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : pilule
-   flottante, texte danger. La variante rouge plein réservée aux refus sera posée par S9
-   (états). L'habillage pill-floating vient de la liste commune en tête de feuille. */
+/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : S9 pose la variante
+   rouge plein {colors.danger} texte blanc réservée aux refus (DESIGN.md « Toast », promesse du
+   commentaire initial et note deferred-work). Message et durée inchangés ; l'habillage pilule
+   vient toujours de la liste commune en tête de feuille. */
 .toast {
   position: absolute;
   bottom: 16px;
@@ -861,6 +872,9 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
    tête de feuille ; on n'ajoute ici que son padding de pilule. */
 .toast.error {
   padding: var(--spacing-2) var(--spacing-3);
+  background: var(--color-danger);       /* rouge plein refus serveur — DESIGN.md Toast (S9) */
+  border-color: var(--color-danger);
+  color: var(--color-surface-base);      /* texte blanc sur danger, prescription DESIGN.md */
 }
 
 /* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */
@@ -1256,4 +1270,111 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
 
 .nav-drawer-menu .nav-drawer-item {
   padding: var(--spacing-2);
-}
\ No newline at end of file
+}
+
+/* ===================== S9 — États & accessibilité (REQ-22..REQ-25) ===================== */
+
+/* --- Skeletons sobres {colors.surface-sunken} : blocs statiques sans shimmer, jamais de spinner seul.
+   Toute couleur puise dans les jetons :root de S1 (REQ-01 épopée). --- */
+
+/* Accueil — barres calibrées sur les lignes du tableau récents (.board-row porté par le markup,
+   donc même gabarit/padding/filet ; seul le contenu gris sunken change au peuplement). */
+.skeleton,
+.home-skeleton .skeleton-dot {
+  background: var(--color-surface-sunken);
+}
+
+.home-skeleton .skeleton-dot {
+  width: 10px;
+  height: 10px;
+  border-radius: var(--radius-full);
+  flex-shrink: 0;
+}
+
+.home-skeleton .skeleton-bar {
+  height: 12px;
+  border-radius: var(--radius-sm); /* largeur variant en inline : gabarit de contenu, pas un jeton */
+}
+
+.home-skeleton .skeleton-meta {
+  margin-left: auto; /* même ancrage que .board-meta pour ne pas re-layout au peuplement */
+  width: 200px;
+  height: 10px;
+  border-radius: var(--radius-sm);
+  flex-shrink: 0;
+}
+
+/* Board — silhouettes du chrome aux ancrages réels (pilule top-left board-chrome, rail gauche
+   tool-rail centrée verticalement, widget zoom bottom-right) : le réseau lent ressemble déjà au
+   chrome Miro-like ; remplacé par le vrai chrome dès que `board` est set. pointer-events: none —
+   c'est un pur état visuel, rien ne se clique pendant le fetch. */
+.board-loading-skeleton {
+  position: fixed;
+  inset: 0;
+  pointer-events: none;
+}
+
+.board-loading-skeleton .skeleton-pill-top {
+  position: absolute;
+  top: var(--spacing-2);   /* ancre .board-chrome */
+  left: var(--spacing-3);
+  width: 300px;
+  height: 40px;            /* hauteur de pilule (boutons icônes 40 + padding pill) */
+  border-radius: var(--radius-xl);
+}
+
+.board-loading-skeleton .skeleton-rail-left {
+  position: absolute;
+  left: var(--spacing-3);  /* ancre .tool-rail : centrée verticalement par marges auto */
+  top: 0;
+  bottom: 0;
+  margin-top: auto;
+  margin-bottom: auto;
+  width: 56px;             /* boutons 40 + padding pill-floating des deux côtés */
+  height: 380px;
+  border-radius: var(--radius-xl);
+}
+
+.board-loading-skeleton .skeleton-zoom-right {
+  position: absolute;
+  right: var(--spacing-3); /* ancre .zoom-widget bottom-right */
+  bottom: var(--spacing-3);
+  width: 200px;
+  height: 40px;
+  border-radius: var(--radius-xl);
+}
+
+/* --- Bandeau hors-ligne (REQ-23) — pilule ambre haut-centre {colors.badge-soft-bg}, texte exact
+   de la spine. z-index 53 : au-dessus du toast (50), SOUS le scrim du menu board (55/56) et le
+   drawer S2 (60+) — un état ne doit jamais voler une couche ouverte. Non interactif : aucun geste
+   n'est intercepté, le canvas reste navigable pendant la coupure. --- */
+.offline-banner {
+  position: fixed;
+  top: var(--spacing-2);
+  left: 50%;
+  transform: translateX(-50%);
+  z-index: 53;
+  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule (convention S1) */
+  background: var(--color-badge-soft-bg);
+  border-color: color-mix(in srgb, var(--color-brand-yellow) 30%, var(--color-line));
+  color: var(--color-ink);
+  pointer-events: none;
+}
+
+/* --- Écrans de garde re-chartés (REQ-24) — carte aplatie existante + message en graisse de titre
+   board et un seul CTA charbon .primary {components.button-primary-charcoal}. Plus aucun bouton
+   texte fléché (report S3 tenu). --- */
+.guard-card {
+  max-width: 380px;
+  display: flex;
+  flex-direction: column;
+  align-items: center;      /* message puis CTA, centrés comme la home Miro */
+  gap: var(--spacing-4);
+  text-align: center;
+}
+
+.guard-message {
+  margin: 0;
+  font-size: var(--font-size-ui);
+  font-weight: var(--font-weight-board-title); /* graisse de titre UI — le serif reste éditorial */
+}
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 965e0bb..4e63a2e 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -225,7 +225,11 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
         try {
           setElements(await api.listElements(boardId));
         } catch {
-          setLoadError('Éléments du board indisponibles.');
+          // S9/Q1 (décision demandeur 2026-12-10) : un échec APRÈS chargement du board ne remplace
+          // plus toute la vue — toast nommé + canvas en grille vide navigable, chrome intact
+          // (REQ-22 « le chrome reste immédiatement interactif »). La carte d'erreur ne reste que
+          // pour l'échec de getBoard lui-même.
+          showToast('Éléments du board indisponibles.');
         }
       })
       .catch((err) => {
@@ -654,6 +658,20 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     event.currentTarget.setPointerCapture(event.pointerId);
   }
 
+  /** REQ-25 (v1) — Tab-sur-élément-canvas = sélection de cet élément seul.
+   *  `:focus-visible` tranche clavier vs souris : un clic (même Maj+clic bascule, même drag d'un
+   *  ensemble déjà sélectionné) ne doit JAMAIS remplacer la sélection par l'élément cliqué —
+   *  seuls les foyers au clavier (Tab) déclenchent la sélection. L'édition et l'outil armé ne sont
+   *  ni ouverts ni consommés par le focus lui-même. */
+  function onElementFocusSelect(event: React.FocusEvent<HTMLDivElement>, el: BoardElement) {
+    try {
+      if (!event.currentTarget.matches(':focus-visible')) return; // foyer souris : sélection intacte (REQ-03/REQ-04)
+    } catch {
+      /* Navigateur sans selector :focus-visible — repli : le focus clavier sélectionne quand même. */
+    }
+    setSelectedIds(new Set([el.id]));
+  }
+
   function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
     const drag = groupDragRef.current;
     if (!drag || drag.pointerId !== event.pointerId) return;
@@ -792,14 +810,17 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     };
   });
 
-  // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------
+  // ---------- Rendus de garde (S9 : écrans re-chartés — le report « boutons texte jusqu'à S9 »
+  // de S3 est tenu ; jamais de vue bloquée, revue F4 d'E01 préservée) ----------
 
   if (missing) {
     return (
+      /* REQ-24 (BRD-2) : carte propre re-chartée DESIGN.md — plus de bouton texte fléché,
+         un seul CTA charbon {components.button-primary-charcoal}. */
       <div className="screen centered">
-        <div className="card">
-          <p>Board introuvable.</p>
-          <button type="button" onClick={onBack}>← Retour à mes boards</button>
+        <div className="card guard-card">
+          <p className="guard-message">Tableau introuvable.</p>
+          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
         </div>
       </div>
     );
@@ -807,10 +828,11 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
 
   if (loadError) {
     return (
+      /* Erreur de chargement non-404 : même traitement re-charté que la carte 404 (report S3). */
       <div className="screen centered">
-        <div className="card">
+        <div className="card guard-card">
           <p className="error">Impossible de charger le board : {loadError}</p>
-          <button type="button" onClick={onBack}>← Retour à mes boards</button>
+          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
         </div>
       </div>
     );
@@ -818,8 +840,15 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
 
   if (!board) {
     return (
-      <div className="screen centered">
-        <div className="card"><p>Chargement du board…</p></div>
+      /* REQ-22 (S9) : silhouettes sunken du chrome (pilule top-left, rail gauche, zoom bottom-right)
+         à la place de la carte « Chargement du board… » — jamais de spinner seul. L'annonce
+         lecteurs d'écran reste en sr-only ; rien n'est bloquant, le réseau lent se voit ressembler
+         au chrome lui-même. */
+      <div className="board-loading-skeleton" aria-busy="true">
+        <span className="skeleton skeleton-pill-top" aria-hidden="true" />
+        <span className="skeleton skeleton-rail-left" aria-hidden="true" />
+        <span className="skeleton skeleton-zoom-right" aria-hidden="true" />
+        <span className="sr-only" role="status">Chargement du board…</span>
       </div>
     );
   }
@@ -853,8 +882,8 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   return (
     <div className="canvas-page">
       {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
-          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
-          S9). S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
+          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde ont été re-chartés en S9).
+          S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
       <header className="board-chrome">
         <div className="pill-floating board-pill">
           {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
@@ -994,6 +1023,7 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
                 el={el}
                 selected={selectedIds.has(el.id)}
                 editing={el.id === editingId}
+                onFocusSelect={(event) => onElementFocusSelect(event, el)}
                 onPointerDown={(event) => onElementPointerDown(event, el)}
                 onPointerMove={onElementPointerMove}
                 onPointerUp={onElementPointerUp}
@@ -1071,6 +1101,7 @@ function ElementView({
   el,
   selected,
   editing,
+  onFocusSelect,
   onPointerDown,
   onPointerMove,
   onPointerUp,
@@ -1082,6 +1113,8 @@ function ElementView({
   el: BoardElement;
   selected: boolean;
   editing: boolean;
+  /** REQ-25 : foyer clavier sur l'élément = le sélectionner (le parent tranche :focus-visible). */
+  onFocusSelect: (event: React.FocusEvent<HTMLDivElement>) => void;
   onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
   onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
   onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
@@ -1099,6 +1132,8 @@ function ElementView({
         className={base}
         data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
         style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
+        tabIndex={0} // REQ-25 : l'élément entre dans l'ordre de tabulation (chrome puis éléments)
+        onFocus={onFocusSelect}
         onPointerDown={onPointerDown}
         onPointerMove={onPointerMove}
         onPointerUp={onPointerUp}
@@ -1140,6 +1175,8 @@ function ElementView({
         className={`${base} element-${shape}`}
         data-element-id={el.id}
         style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
+        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
+        onFocus={onFocusSelect}
         onPointerDown={onPointerDown}
         onPointerMove={onPointerMove}
         onPointerUp={onPointerUp}
@@ -1159,6 +1196,8 @@ function ElementView({
       className={base}
       data-element-id={el.id}
       style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
+      tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
+      onFocus={onFocusSelect}
       onPointerDown={onPointerDown}
       onPointerMove={onPointerMove}
       onPointerUp={onPointerUp}
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index b252bd8..6935002 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -192,7 +192,20 @@ export function HomeView({ pseudo, onLogout }: Props) {
           </div>
 
           {loadError && <p className="error">{loadError}</p>}
-          {boards === null && !loadError && <p className="muted">Chargement…</p>}
+          {/* REQ-22 (S9) : skeletons sobres {colors.surface-sunken} calibrés sur les lignes du
+              tableau récents — jamais de spinner seul ; salutation/recherche/carrousel restent
+              déjà interactifs pendant le fetch. Décoratif : masqué aux lecteurs d'écran. */}
+          {boards === null && !loadError && (
+            <ul className="board-list board-rows home-skeleton" aria-hidden="true">
+              {[0, 1, 2, 3].map((row) => (
+                <li key={row} className="board-row">
+                  <span className="skeleton skeleton-dot" />
+                  <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
+                  <span className="skeleton skeleton-meta" />
+                </li>
+              ))}
+            </ul>
+          )}
 
           {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
           {boards !== null && boards.length === 0 && !query.trim() && (
```
