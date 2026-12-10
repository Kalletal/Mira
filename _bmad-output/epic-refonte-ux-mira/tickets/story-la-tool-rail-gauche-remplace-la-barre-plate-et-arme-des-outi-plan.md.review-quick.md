# Prompt relecteur — Quick lens (story 4, epic-refonte-ux-mira)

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
> DESIGN.md, CanvasBoard.tsx, selection.test.ts ; complétés par ToolRail.tsx, styles.css,
> manual-tests.md touchés par le diff). Agent instruction files (AGENTS.md, CLAUDE.md) were
> checked at the repository root and in every touched directory: none exist. Then read the
> unified diff at § DIFF SOUS REVUE — it is the change under review. Note: the diff shows the
> working tree against baseline `963fa43`; new-file content (ToolRail.tsx) is appended after the
> tracked diff because git does not track untracked files yet.
>
> Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria
> (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes
> wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only
> — no severity, priority, or ranking.
>
> Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do
> not invoke any skill, and do not spawn subagents of your own — you are the reviewer.

---

## FICHIER — plan (story-la-tool-rail-…-plan.md)
```markdown
---
title: 'La tool-rail gauche remplace la barre plate et arme des outils persistants comme Miro'
type: feature
ticket: '4'
created: '2026-12-09'
status: in-review
baseline_revision: '963fa43'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/views/CanvasBoard.tsx, app/web/tests/selection.test.ts]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-09, REQ-10, REQ-11, REQ-12, INV-1, INV-2, OKR-2

**Problem:** Le board s'arme depuis une barre plate horizontale E02 (boutons texte/glyphes) où chaque outil est consommé au premier clic — l'opposé du geste Miro : on ne peut pas poser deux textes de suite ni armer au clavier, et le chrome n'a ni segments ni entrées réservées « bientôt ».

**Approach:** Remplacer la barre plate par une tool-rail gauche flottante segmentée (filets entre groupes) conformément à DESIGN.md `icon-button-rail` / EXPERIENCE.md Component Patterns : Sélection · Modèles · Texte · Formes (popover rectangle/ellipse/losange) · Cadre (grisée « bientôt », epic-cadre) · Image · Commentaire (grisée « bientôt », E03), puis segment bas Undo/Redo grisés « bientôt » (E04). Un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le clic suivant pose un autre élément du même type. Raccourcis V/T/R/O/D hors zone de saisie arment les outils ; Échap désarme, puis ferme les panneaux, puis désélectionne (ordre décroissant Miro). Le segment Modèles ouvre un popover léger dont la première entrée « Créer un tableau vierge » crée et ouvre un board (E01) dès maintenant.

## Boundaries & Constraints

**Always:** INV-1 — coordonnées monde, zoom molette au pointeur 25–400 %, pan Espace/bouton central et marquee rigoureusement intacts (`viewport.ts` lecture seule ; tests ZOM/PAN verts) ; INV-2 — un refus de posage serveur s'affiche nommé (toast existant), jamais d'échec muet ; toute couleur/typo puise dans les variables `:root` de S1 (REQ-01 épopée).

**Never:** ne pas toucher le moteur canvas, `viewport.ts`, les gestes drag/marquee ni la logique d'édition E02 au-delà du cycle de vie de l'outil armé ; ne pas retirer le label « Zoom % » existant — le widget zoom bottom-right est la story S5 / REQ-13–14 ; ne pas rebranler la barre d'actions ancrée (S6 / REQ-15–16) ni transformer le panneau image en drawer droit (S7 / REQ-17) — l'outil Image du rail conserve le comportement IMG-1 actuel (toggle `ImageSearchPanel`) ; ne pas câbler Commentaire (E03), Undo/Redo (E04), Cadre (`epic-cadre`), Préférences ni les templates internes au-delà de « Créer un tableau vierge » (backlog `story-premier-lot-templates`) — entrées visibles grisées « bientôt », inertes ; ne pas toucher la pilule titre S3 ni le NavDrawer S2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-09 | Board ouvert, chrome affiché | Ouvrir un board | Tool-rail gauche flottante (pilule `pill-floating`, boutons icônes 40 px `{components.icon-button-rail}`, SVG outline fins — zéro emoji dans le chrome), segments séparés par filet : Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire ; segment bas Undo/Redo. La barre plate `.edit-toolbar` disparaît | Aucun attendu |
| REQ-09 | Tool actif | Outil armé (rail ou raccourci) | Fond en creux `{colors.surface-sunken}` sur le bouton de l'outil actif — jamais un remplissage noir ; tooltips au survol | Aucun attendu |
| REQ-10 | Posage répété sans re-cliquer | Armer Texte, puis cliquer plusieurs fois sur le canvas | Un texte est posé par clic et **l'outil reste armé** entre chaque clic (même pour les formes) ; retour Sélection ou Échap désarme | Posage refusé côté serveur : toast nommé existant, l'outil reste armé |
| REQ-10 | Retour Sélection | Outil armé → clic sur le bouton Sélection du rail | Outil désarmé, mode sélection normal (marquee/shift+clic intacts) | Aucun attendu |
| REQ-11 | Raccourcis d'armement | V / T / R / O / D pressés hors zone de saisie et sans modificateur | Arment respectivement Sélection / Texte / Rectangle / Ellipse / Losange ; dans un champ ou avec Ctrl/Meta/Alt maintenu : aucun armement (raccourcis natifs préservés) | Aucun attendu |
| REQ-11 | Cascade Échap | Échap successifs sur le board | Chaque appui ne fait qu'UNE couche en ordre décroissant : geste actif annulé → outil désarmé / panneau ouvert refermé → sélection vidée (precedent S3 « une couche par appui ») ; désélection sans autre effet si plus de couche | Aucun attendu |
| REQ-12 | Entrées réservées visibles | Rail rendu | Commentaire (« bientôt », E03), Cadre (« bientôt », epic-cadre), Undo/Redo (« bientôt », E04) présents, grisés ink-muted et `disabled`, inertes | Aucun attendu |
| REQ-12 | Tableau vierge via Modèles | Clic sur le segment Modèles → popover → « Créer un tableau vierge » | Board vierge créé (E01 `api.createBoard`, nom fixe « Tableau sans titre » comme le drawer S2) et ouvert (`#/board/…`) ; garde de course si le popover a fermé entre-temps | Échec serveur : refus nommé visible, pas de navigation |
| INV-1 | Gestes existants rejoués | Zoom molette 25–400 %, pan Espace/bouton central, marquee, Maj+clic (tests ZOM/PAN + suite) | Comportements et tests inchangés (`npm test`, `npm run build` passent) | — |
</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L75–79 `{components.icon-button-rail}` (40 px, radius full, actif = `surface-sunken`) ; L160 « Tool-rail verticale » (carte blanche ancrée gauche marge 12 px, regroupements par filet, undo/redo segment bas) ; L59 `rounded.full` ; L117 « zéro emoji dans le chrome », trait fin 1,5–2 px `{colors.ink}`
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L58 inventaire complet des segments ; L59 « Outils persistants » (reste armé jusqu'à Échap ou retour Sélection) ; L83–87 Interaction Primitives (raccourcis V/T/R/O/D, cascade Échap décroissante)
- `app/web/src/views/CanvasBoard.tsx` -- toolbar E02 à retirer L786–819 (boutons texte/glyphes ▭◯◇🖼 dans `.edit-toolbar`, toggle `pendingTool`/`imagePanelOpen`) ; consommation de l'outil : `setPendingTool(null)` L399–403 (fond) et L523–528 (élément, décision demandeur 2026-12-09 Q3 « outil consommé » — inversée par REQ-10) ; garde double-clic fond L476 (`pendingTool || spacePan` — conserver) ; cascade Échap L616–635 (geste → panneau/outil → sélection ; aujourd'hui ferme image+outil d'un seul appui) ; listener clavier window L608–670 (ajouter l'armement V/T/R/O/D, pattern `onControl`/modificateurs existant pour Espace) ; état `pendingTool` L~84 (`{kind:'text'} | {kind:'shape', shape}` — étendre avec la sélection explicite)
- `app/web/src/selection.ts` -- `boardKeyAction()` L62–75 (pur, testé) : mapper V/T/R/O/D → action d'armement, hors champ et sans modificateur ; ne pas changer les actions existantes (clear-selection/select-all/delete-selection gardées telles quelles)
- `app/web/tests/selection.test.ts` -- harnais node:test des purs : étendre pour la nouvelle correspondance V/T/R/O/D + guards champs/modificateurs
- `app/web/src/components/NavDrawer.tsx` -- référence de pattern, NE PAS modifier : icônes SVG inline outline (`IconPlus` L63), exclusion d'habillage générique par attribut data (`data-nav-drawer`, F8 S1), création E01 avec garde de course `wasOpenRef` (L177–192), nom fixe `UNTITLED_BOARD_NAME = 'Tableau sans titre'` L8
- `app/web/src/styles.css` -- `.edit-toolbar`/`.tool.active` L436–450 à retirer/remplacer ; jetons `:root` S1 + `.pill-floating` (S1) ; menu ⋮ S3 comme modèle popover (`board-menu`, grisées ink-muted, rayon `{rounded.lg}`) ; z-index chrome 45 < drawer 60+
- `app/docs/manual-tests.md` -- doctrine navigateur manuel des stories S1–S3 : ajouter la section « Tool-rail »

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/selection.ts` -- étendre l'union `BoardKeyAction` d'un cas `arm-tool` portant le type d'outil armable (`select|text|rectangle|ellipse|diamond`) : émis seulement hors zone de saisie, sans Ctrl/Meta/Alt, pour les touches V/T/R/O/D -- REQ-11 testable hors DOM comme les actions existantes
- [x] `app/web/tests/selection.test.ts` -- couvrir le nouveau cas (armement par touche, refus dans un champ, refus avec modificateur, non-régression des actions existantes) -- matrice I/O REQ-11
- [x] `app/web/src/components/ToolRail.tsx` -- nouveau composant : pilule flottante verticale ancrée à gauche (margin `{spacing.3}`), segments séparés par filet dans l'ordre Sélection · Modèles · Texte · Formes · Cadre (disabled « bientôt ») · Image · Commentaire (disabled « bientôt »), segment bas Undo/Redo (disabled « bientôt ») ; boutons icônes 40 px radius-full avec SVG outline inline fins (aucun emoji, aucune librairie — pattern `NavDrawer`) ; état actif = class posée par le parent ; props : outil actif, callbacks d'armement, toggle panneau image, création de tableau vierge -- REQ-09/REQ-12
- [x] `app/web/src/components/ToolRail.tsx` (popovers) -- popover Formes (rectangle/ellipse/losange armables individuellement ; le segment reste actif tant qu'une forme quelconque est armée) et popover Modèles (« Créer un tableau vierge » → `api.createBoard('Tableau sans titre')` puis hash `#/board/<id>`, garde de course + refus nommé en cas d'échec — calqué sur `onCreateBoard` NavDrawer L177–192), fermeture Échap/clic-hors comme le menu ⋮ S3 -- REQ-10/REQ-12
- [x] `app/web/src/views/CanvasBoard.tsx` -- retirer la toolbar E02 (markup `.edit-toolbar`) et monter `<ToolRail>` ; ne plus consommer l'outil au posage (`setPendingTool(null)` supprimé dans les deux handlers pointeur — REQ-10) en conservant le primat de l'outil armé sur le marquee/élément et la garde double-clic L476 ; brancher `arm-tool` depuis `boardKeyAction` dans le listener clavier -- REQ-09/REQ-10/REQ-11
- [x] `app/web/src/views/CanvasBoard.tsx` -- réordonner la cascade Échap en UNE couche par appui (precedent S3) : geste actif → outil armé OU panneau image (un par appui) → désélection ; Échap ne touche pas la sélection quand une couche se referme -- REQ-10/REQ-11
- [x] `app/web/src/styles.css` -- styles `.tool-rail*` exclusivement en variables `:root` : rail `pill-floating` absolute left-middle (z-index 45, sous drawer), filet de segment `{colors.line}`, boutons icône 40 px radius-full hover sunken, actif `--color-surface-sunken`, disabled ink-muted avec « bientôt », popovers rayon `{rounded.lg}` + scrim comme `.board-menu` ; retirer les règles mortes `.edit-toolbar`/`.tool.active` -- REQ-01 épopée
- [x] `app/docs/manual-tests.md` -- section « Tool-rail » reprenant la table de vérification (rail segmenté rendu, posages répétés sans re-cliquer, V/T/R/O/D, cascade Échap par appui, entrées grisées inertes, Modèles → tableau vierge créé/ouvert + coupure API refus nommé, gestes ZOM/PAN/marquee intacts) -- doctrine checks manuels S1–S3

**Acceptance Criteria:**
- REQ-09: WHEN un board est ouvert et rendu, l'app shall afficher la tool-rail gauche segmentée à la place de la barre plate, sans emoji ni valeur hors jeton dans son habillage.


## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session, comme S1/S2/S3) ; contexte `EXPERIENCE.md`/`DESIGN.md`, CanvasBoard.tsx, selection.ts, styles.css, NavDrawer.tsx chargés avant édition.
- Types `PendingTool`/`ShapeKind` déplacés de CanvasBoard vers ToolRail (source unique partagée) ; `ArmableTool` + mapping V/T/R/O/D dans le pur `selection.ts` avec garde Alt (AltGr claviers FR) — un seul endroit teste hors DOM.
- Cascade Échap : l'ancien bloc « image OU outil » ferme désormais deux couches séparément, outil d'abord — tracé dans la matrice gelée ; confinement clavier des popovers rail par écouteur window EN CAPTURE (pattern S3, stopPropagation inconditionnel tant qu'un popover est ouvert).
- Rail centré verticalement par `top:0;bottom:0;margin-block:auto;height:fit-content` plutôt que `transform: translateY(-50%)` : un transform sur le parent aurait relocalisé les enfants en `position:fixed` et cassé le scrim de fermeture (mecanique `.board-menu-scrim`).
- Entrées « bientôt » du rail : boutons icônes 40 px ne portant pas de texte — grisé ink-muted + infobulle/aria-label « Bientôt — … » (le mot visible « bientôt » du menu ⋮ S3 n'est pas tenable en bouton-icône rond) ; tracé pour la revue.
- Popover Formes à 3 entrées, état interne inchangé (`pendingTool = { kind: 'shape', shape }`) ; le segment Formes reste visuellement actif tant qu'une forme quelconque est armée.
- Garde de course création vierge : `wasOpenRef` purgé sur tous les chemins de fermeture (revue S2 #7/#9 anticipées) ; refus nommé via toast du board (`onNotify`).
- Label « Zoom % » conservé tel quel (S5) ; `.edit-toolbar`/`.tool.active` retirés du CSS, `[data-tool-rail]` ajouté à la liste d'exclusion F8 du habillage générique.
- Audit matrice : REQ-11 couvert par 4 nouveaux cas unitaires (`selection.test.ts`, exécutés et passants — suite 63/63) ; lignes DOM-pures (rail rendu, posages persistants, popover Modèles, cascade Échap complète) suivent la doctrine navigateur manuel établie S1–S3 : checks RAIL-1..RAIL-6 ajoutés à `app/docs/manual-tests.md` ; INV-1 couvert par les 5 tests ZOM/PAN rejoués.
- Vérifs : `npm test` **63/63** ✔ (dont 63e suite S4 armement), `npm run build` ✔, diff relu ligne à ligne depuis le baseline `963fa43`.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Outil persistant = `pendingTool` jamais consommé** : le seul chemin de sortie devient Échap, clic sur Sélection ou changement d'outil via rail/raccourcis ; les handlers pointeur gardent leur primat (armé → posage, pas de marquee) mais suppriment la ligne `setPendingTool(null)`. Le commentaire « l'outil est consommé » (décision Q3 2026-12-09) est explicitement renégocié par REQ-10 — tracer le changement dans les commentaires.
- **Texte armé + saisie immédiate** : `placeTextAt` ouvre l'édition directe (`editingId`) ; cliquer ailleurs avec l'outil toujours armé pose un nouveau texte — c'est exactement « Armer Texte pose successivement plusieurs textes sans re-cliquer » de la table de vérification. Ne pas changer `placeTextAt`.
- **Formes** : popover à 3 choix mais état interne inchangé (`pendingTool = {kind:'shape', shape}`) ; le segment Formes est actif quand une forme quelconque est armée. R=rectangle, O=ellipse, D=losange (REQ-11), aucun raccourci clavier dédié au choix de la forme dans le popover (V/T/R/O/D armant directement la forme) en v1.
- **Icônes** : SVG inline outline 20 px `stroke: currentColor` dessinés à la main comme NavDrawer (flèche-curseur, grille/vignette « modèles », T, carré, cadre pointillé, image, bulle commentaire, undo/redo) ; glyphes texte ▭◯◇ et emoji bannis du nouveau chrome (emoji existants de la barre d'actions : hors périmètre jusqu'à S6).
- **Une couche Échap par appui** : aligne le board sur le precedent de revue quick S3 (« Échap ferme UNE couche par appui ») appliqué aux couches chrome ; l'ordre reste décroissant Miro (geste → outil/panneau → sélection). L'état actuel « image+outil d'un seul tenant » devient deux appuis — tracé dans la matrice.
- **Modèles v1** : popover mono-entrée (« Créer un tableau vierge ») ; les templates internes du premier lot brancheront sur ce placement (backlog `story-premier-lot-templates`) — aucun autre contenu inventé, même nom fixe que le « + » du drawer pour rester cohérent.
- **Pas de re-layout canvas** : rail en overlay absolu comme `.board-chrome` (S3) ; `.canvas-container`, l'ancrage `.element-actionbar` et la collision transitoire notée en S3 restent tels quels jusqu'à S6.

## Verification

**Commands:**
- `cd app && npm test` -- expected : suite complète + nouveaux cas d'armement clavier verts (dont les 6 tests ZOM/PAN — INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur```


§ FICHIER : EXPERIENCE.md (spine UX)
```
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
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*```

§ FICHIER : DESIGN.md (charte — tokens, components.icon-button-rail, pill-floating, Tool-rail verticale L160)
```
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
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |```

§ FICHIER : app/web/src/components/ToolRail.tsx (nouveau composant — version finale post-cleanup)
```
import { useEffect, useRef, useState } from 'react';
import type { ReactNode, SVGProps } from 'react';
import { ApiError, api, type BoardElement } from '../api';
import type { ArmableTool } from '../selection';

/** Outil en attente posé sur le canvas (S4 : persistant — jamais consommé au posage, REQ-10). */
export type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: ShapeKind };
export type ShapeKind = NonNullable<BoardElement['payload']['shape']>;

/** Nom par défaut fixe des tableaux créés via « Créer un tableau vierge » — même convention que le
 *  bouton « + » du drawer (NavDrawer, décision demandeur 2026-12-09). */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

interface Props {
  /** Outil visuellement actif sur la rail ; `select` quand rien n'est armé (l'état « Sélection » est
   *  le mode permanent par défaut, comme le curseur de Miro). */
  activeTool: ArmableTool;
  imagePanelOpen: boolean;
  /** Arme un outil (`select` = désarme tout / retour Sélection) ou bascule la tool. */
  onArm(tool: ArmableTool): void;
  onToggleImage(): void;
  /** Refus nommé des posages/créations (toast du board — INV-2, jamais d'échec muet). */
  onNotify(message: string): void;
}

/** Icônes outline inline 20 px `stroke: currentColor` — trait fin {colors.ink}, dessin géométrique
 *  sobre (DESIGN.md « les icônes sont un système ») ; aucune librairie, même sort que NavDrawer S2. */
function iconProps(): SVGProps<SVGSVGElement> {
  return { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
}
const IconCursor = () => <svg {...iconProps()}><path d="M6 3.5 L18.5 11 L12.6 12.4 L9.4 17 Z" /><path d="M12.5 13.5 L16 20" /></svg>;
const IconTemplates = () => <svg {...iconProps()}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>;
const IconText = () => <svg {...iconProps()}><path d="M6 6 V4.5 H18 V6" /><path d="M12 4.5 V19.5" /><path d="M9.5 19.5 H14.5" /></svg>;
const IconShape = () => <svg {...iconProps()}><rect x="5" y="5" width="14" height="14" rx="2" /><circle cx="16.5" cy="7.5" r="3.5" fill="var(--color-surface-base)" /></svg>;
const IconFrame = () => <svg {...iconProps()}><rect x="4" y="4" width="16" height="16" rx="1" strokeDasharray="3 3" /><path d="M9 2.5 V6 M15 2.5 V6 M9 18 V21.5 M15 18 V21.5 M2.5 9 H6 M2.5 15 H6 M18 9 H21.5 M18 15 H21.5" strokeWidth="1.25" /></svg>;
const IconImage = () => <svg {...iconProps()}><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.75" /><path d="M4.5 17.5 L10 12 L13.5 15.5 L16 13 L19.5 16.5" /></svg>;
const IconComment = () => <svg {...iconProps()}><path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" /></svg>;
const IconUndo = () => <svg {...iconProps()}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
const IconRedo = () => <svg {...iconProps()} style={{ transform: 'scaleX(-1)' }}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
const IconRectangle = () => <svg {...iconProps()}><rect x="4.5" y="6.5" width="15" height="11" rx="1.5" /></svg>;
const IconEllipse = () => <svg {...iconProps()}><ellipse cx="12" cy="12" rx="8" ry="6" /></svg>;
const IconDiamond = () => <svg {...iconProps()}><path d="M12 3.5 L20.5 12 L12 20.5 L3.5 12 Z" /></svg>;

/** Projetage des entrées armables sur l'état `pendingTool` du board (source de vérité CanvasBoard). */
export function pendingToolFromArm(tool: ArmableTool): PendingTool | null {
  if (tool === 'select') return null;
  if (tool === 'text') return { kind: 'text' };
  return { kind: 'shape', shape: tool };
}

type RailPopover = 'shapes' | 'templates' | null;

/**
 * Tool-rail gauche flottante du board (S4, REQ-09..REQ-12) : segments séparés par filet —
 * Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire — puis segment bas Undo/Redo.
 * Les entrées réservées (Commentaire E03, Cadre epic-cadre, Undo/Redo E04) restent visibles grisées
 * « bientôt » et inertes. Le popover Modèles offre « Créer un tableau vierge » dès maintenant ;
 * les templates internes du premier lot se brancheront sur ce placement (story-premier-lot-templates).
 */
export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onNotify }: Props) {
  const [popover, setPopover] = useState<RailPopover>(null);
  const [busy, setBusy] = useState(false);
  /** Garde de course (pattern NavDrawer S2 finding 9) : le popover a pu se fermer pendant l'await. */
  const wasOpenRef = useRef(false);

  /** Fermeture du popover avec restitution optionnelle du focus au déclencheur (pattern menu ⋮ S3). */
  function closePopover(restoreFocus = false) {
    wasOpenRef.current = false; // garde de course purgée sur tous les chemins de fermeture (revue S2 #7).
    if (restoreFocus && popover) railTriggerRefs.current[popover]?.focus();
    setPopover(null);
  }

  const railTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({ shapes: null, templates: null });

  function togglePopover(name: Exclude<RailPopover, null>) {
    wasOpenRef.current = popover !== name; // ouverture → vraie ; bascule fermeture → fausse (garde purgée).
    setPopover((current) => (current === name ? null : name));
  }

  /** Confinement clavier tant qu'un popover est ouvert — écouteur EN CAPTURE sur window (pattern
   *  NavDrawer S2 / menu ⋮ S3) : Échap referme UNE couche sans déclencher la cascade canvas, et les
   *  autres touches ne traversent pas vers le board derrière le panneau. */
  useEffect(() => {
    if (!popover) return;
    const onKey = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        closePopover(true);
      }
      // Panneau non modal volontairement : pas de confinement Tab (precedent menu ⋮ S3).
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  /** « Créer un tableau vierge » (REQ-12) : action E01 identique au « + » du drawer — création puis
   *  ouverture ; refus serveur nommé en toast, jamais de navigation silencieuse. */
  async function onCreateBlankBoard() {
    if (busy || !wasOpenRef.current) return;
    setBusy(true);
    try {
      const created = await api.createBoard(UNTITLED_BOARD_NAME);
      // Course : popover refermé ou session perdue entre-temps → aucune navigation importée.
      if (!wasOpenRef.current) return;
      window.location.hash = `#/board/${encodeURIComponent(created.id)}`;
    } catch (err) {
      if (!wasOpenRef.current) return;
      onNotify(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setBusy(false);
      wasOpenRef.current = false; // le popover se referme après un choix effectué.
      setPopover(null);
    }
  }

  /** Le segment Formes est actif tant qu'une forme quelconque est armée ; le popover choisit laquelle. */
  const shapesActive = activeTool === 'rectangle' || activeTool === 'ellipse' || activeTool === 'diamond';

  const shapeEntries: Array<{ kind: ShapeKind; label: string; icon: () => ReactNode }> = [
    { kind: 'rectangle', label: 'Rectangle (R)', icon: IconRectangle },
    { kind: 'ellipse', label: 'Ellipse (O)', icon: IconEllipse },
    { kind: 'diamond', label: 'Losange (D)', icon: IconDiamond },
  ];

  return (
    <div className="pill-floating tool-rail" role="toolbar" aria-label="Outils du board" data-tool-rail>
      {/* Segment haut — outils d'édition, séparés par filet un à un comme les segments de la REQ-09. */}
      <button
        type="button"
        data-tool-rail
        className={`rail-btn${activeTool === 'select' ? ' active' : ''}`}
        title="Sélection (V)"
        aria-label={`Sélection — raccourci V`}
        aria-pressed={activeTool === 'select'}
        onClick={() => { onArm('select'); setPopover(null); wasOpenRef.current = false; }}
      >
        <IconCursor />
      </button>

      <div className="rail-sep" role="separator" />

      {/* Modèles — popover léger ; v1 : première carte « Créer un tableau vierge » (templates internes
          en backlog story-premier-lot-templates). Le popover s'ancre au centre de la rail. */}
      <button
          type="button"
          data-tool-rail
          ref={(node) => { railTriggerRefs.current.templates = node; }}
          className={`rail-btn${popover === 'templates' ? ' active' : ''}`}
          title="Modèles"
          aria-label="Modèles — créer un tableau"
          aria-expanded={popover === 'templates'}
          onClick={() => togglePopover('templates')}
        >
          <IconTemplates />
        </button>

      <div className="rail-sep" role="separator" />

      <button
        type="button"
        data-tool-rail
        className={`rail-btn${activeTool === 'text' ? ' active' : ''}`}
        title="Texte (T)"
        aria-label={`Texte — raccourci T`}
        aria-pressed={activeTool === 'text'}
        onClick={() => { onArm('text'); setPopover(null); wasOpenRef.current = false; }}
      >
        <IconText />
      </button>

      <div className="rail-sep" role="separator" />

      {/* Formes et lignes — popover rectangle / ellipse / losange (flèches/lignes : candidates ultérieures, hors v1). */}
      <button
          type="button"
          data-tool-rail
          ref={(node) => { railTriggerRefs.current.shapes = node; }}
          className={`rail-btn${shapesActive ? ' active' : ''}`}
          title="Formes et lignes"
          aria-label="Formes — rectangle, ellipse, losange"
          aria-expanded={popover === 'shapes'}
          onClick={() => togglePopover('shapes')}
        >
          <IconShape />
        </button>

      {/* Cadre — entrée réservée epic-cadre : visible grisée « bientôt », inerte (REQ-12). */}
      <div className="rail-sep" role="separator" />
      <span title="Bientôt — cadres (epic-cadre)">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Cadre — bientôt">
          <IconFrame />
        </button>
      </span>

      {/* Image — conserve le comportement IMG-1 existant (toggle du panneau de recherche) ; le drawer
          droit 320 px est la story S7 / REQ-17. */}
      <div className="rail-sep" role="separator" />
      <button
        type="button"
        data-tool-rail
        className={`rail-btn${imagePanelOpen ? ' active' : ''}`}
        title="Image — rechercher dans la banque libre de droits"
        aria-label="Rechercher une image (banque libre de droits)"
        aria-expanded={imagePanelOpen}
        onClick={onToggleImage}
      >
        <IconImage />
      </button>

      {/* Commentaire — réservé grisé « bientôt » tant qu'E03 n'est pas livré. */}
      <div className="rail-sep" role="separator" />
      <span title="Bientôt — commentaires (E03)">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Commentaire — bientôt">
          <IconComment />
        </button>
      </span>

      {/* Segment bas détaché — Undo/Redo portés par E04 : visibles grisés « bientôt », inertes. */}
      <div className="rail-sep rail-sep-bottom" role="separator" />
      <span title="Bientôt — annuler (E04)">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Annuler — bientôt">
          <IconUndo />
        </button>
      </span>
      <span title="Bientôt — rétablir (E04)">
        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Rétablir — bientôt">
          <IconRedo />
        </button>
      </span>

      {/* Popovers (Formes / Modèles) : ouverts à droite du segment, même mécanique que le menu ⋮ S3. */}
      {popover && <div className="rail-popover-scrim" aria-hidden="true" onClick={() => closePopover()} />}
      {popover === 'shapes' && (
        <div className="pill-floating rail-popover" role="group" aria-label="Formes et lignes">
          {shapeEntries.map(({ kind, label, icon: Icon }) => (
            <button key={kind} type="button" data-tool-rail onClick={() => { onArm(kind); setPopover(null); wasOpenRef.current = false; }}>
              <Icon /> {label}
            </button>
          ))}
        </div>
      )}
      {popover === 'templates' && (
        <div className="pill-floating rail-popover" role="group" aria-label="Modèles">
          {/* Première carte du carrousel « Commencer de zéro » — même entrée que l'accueil E01. */}
          <button type="button" data-tool-rail disabled={busy} onClick={() => void onCreateBlankBoard()}>
            Créer un tableau vierge
          </button>
        </div>
      )}
    </div>
  );
}```

§ FICHIER : app/web/tests/selection.test.ts
```
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, rectsIntersect, selectAllIds, toggleId, type Rect } from '../src/selection';

/**
 * REQ-01 → REQ-06 — calculs de la multi-sélection (le rendu navigateur est vérifié
 * par le test manuel documenté dans docs/manual-tests.md ; ici on prouve la logique).
 */

function box(id: string, x: number, y: number, w = 20, h = 20): Rect & { id: string } {
  return { id, x, y, w, h };
}

describe('Multi-sélection — marquee, bascule, sélection totale', () => {
  it('REQ-01 : normalizeRect ordonne les coins quelle que soit la direction du geste', () => {
    const rect = normalizeRect({ x: 300, y: 400 }, { x: 100, y: 200 }); // drag vers le haut-gauche
    assert.deepEqual(rect, { x: 100, y: 200, w: 200, h: 200 });

    const reversed = normalizeRect({ x: 100, y: 200 }, { x: 300, y: 400 });
    assert.deepEqual(reversed, rect); // invariant de sens : même rectangle
  });

  it('REQ-02 « traversé ou contenu » : capture intersection non vide seulement', () => {
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(rectsIntersect(marquee, box('contenu', 120, 120)), 'entièrement contenu → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-haut-gauche', 50, 50, 80, 80)), 'traversé par un coin (emprise 50–130) → capturé');
    assert.ok(rectsIntersect(marquee, box('traverse-large', 80, 150, 200, 10)), 'bande plus large que le rectangle qui la traverse → captée');
    assert.ok(!rectsIntersect(marquee, box('loin', 500, 500)), 'hors du rectangle → non capté');
    // Intervalles fermés : un simple effleurement de bord compte comme « traversé ».
    assert.ok(rectsIntersect(marquee, box('bord', 200, 150, 10, 10)), 'bord touchant → capturé');

    const captured = captureIds(
      [box('a', 120, 120), box('b', 90, 90), box('c', 500, 500), box('d', 300, 80)],
      marquee,
    );
    assert.deepEqual([...captured].sort(), ['a', 'b']);
  });

  it('REQ-02 : chaque axe de rectsIntersect est discriminé — strictement hors à gauche/droite/haut/bas (revue VG-1)', () => {
    // Les cas négatifs existants ne rejetaient que la clause « droite » ; supprimer une autre
    // clause doit faire échouer AUSSI ce test, pas rester vert.
    const marquee: Rect = { x: 100, y: 100, w: 100, h: 100 };
    assert.ok(!rectsIntersect(marquee, box('gauche', 50, 120, 49, 20)), 'emprise 50–99 < 100 → strictement à gauche, non capté');
    assert.ok(!rectsIntersect(marquee, box('droite', 201, 120, 20, 20)), 'démarre à 201 > 200 → strictement à droite, non capté');
    assert.ok(!rectsIntersect(marquee, box('haut', 120, 50, 20, 49)), 'emprise y 50–99 < 100 → strictement au-dessus, non capté');
    assert.ok(!rectsIntersect(marquee, box('bas', 120, 201, 20, 20)), 'démarre à y=201 > 200 → strictement en dessous, non capté');
  });

  it('REQ-02 (Verify OKR-2) : demi-grille hebdo — la moitié tracée est captée, l’autre non', () => {
    // Grille 4×2 d'éléments de 100×80 ; le marquee couvre les 3 premières colonnes.
    const grid = [0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => box(`c${col}r${row}`, col * 100, row * 80, 100, 80)));
    const half: Rect = { x: -50, y: -50, w: 349, h: 300 }; // bord droit à x=299 : colonnes 0–2 capturées, colonne 3 (x≥300) hors rectangle
    const captured = captureIds(grid, half);
    assert.equal(captured.size, 6, 'les 6 éléments des 3 premières colonnes sont sélectionnés');
    assert.ok(!captured.has('c3r0') && !captured.has('c3r1'), 'la 4e colonne reste hors sélection');
  });

  it('REQ-03 : Maj+clic bascule un élément seul, le reste intact', () => {
    const base = new Set(['a', 'b']);
    const added = toggleId(base, 'c');
    assert.deepEqual([...added].sort(), ['a', 'b', 'c'], "Maj+clic ajoute l'élément");
    assert.deepEqual([...base].sort(), ['a', 'b'], "la sélection d'origine n'est pas mutée");

    const removed = toggleId(added, 'b');
    assert.deepEqual([...removed].sort(), ['a', 'c'], "Maj+clic retire l'élément déjà sélectionné");

    assert.equal(toggleId(new Set(['x']), 'y').has('y'), true); // cas unité seul
  });

  it('REQ-05 : Ctrl+A — tout sélectionner inclut les ids verrouillés (revue VG-4)', () => {
    // La pure reçoit de vraies formes d'éléments (pas des ids déjà projetés) : le test porte
    // désormais sur lockLevel présent, comme le board réel.
    const elements = [
      { id: 'a', lockLevel: 'none' },
      { id: 'b', lockLevel: 'simple' },
      { id: 'c', lockLevel: 'protected' },
    ];
    assert.deepEqual([...selectAllIds(elements)].sort(), ['a', 'b', 'c'], 'verrous compris — la sélection est toujours autorisée');
  });

  it('REQ-05 / REQ-06 : décisions clavier du board (hors zone de saisie)', () => {
    // Échap vide la sélection, panneau/outils fermés par ailleurs côté vue.
    assert.equal(boardKeyAction({ key: 'Escape', ctrlOrMeta: false, inField: false, selectionSize: 0 }), 'clear-selection');
    // Ctrl+A (ou Cmd+A sur Mac) hors champ → tout sélectionner ; dans un INPUT/TEXTAREA
    // le Ctrl+A natif du champ (tout sélectionner comme texte) est préservé.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: false, inField: true, selectionSize: 0 }), null);
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: true, inField: true, selectionSize: 3 }), null);
    // Aucun autre évènement ne déclenche d'action board.
    assert.equal(boardKeyAction({ key: 'b', ctrlOrMeta: false, inField: false, selectionSize: 1 }), null);
  });

  it('VG-2 : chaque garde du pur clavier est discriminée isolément', () => {
    // « a » SEUL hors champ ne sélectionne jamais tout — retirer `ctrlOrMeta &&` ferait passer
    // toute la suite sans ce cas.
    assert.equal(boardKeyAction({ key: 'a', ctrlOrMeta: false, inField: false, selectionSize: 0 }), null);
    // Verr. Maj / CapsLock : Ctrl+A majuscule fonctionne aussi (couvre `.toLowerCase()`).
    assert.equal(boardKeyAction({ key: 'A', ctrlOrMeta: true, inField: false, selectionSize: 0 }), 'select-all');
    // EDGE-9 : Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: true, inField: false, selectionSize: 1 }), null);
  });

  it('Never « pas de suppression groupée au clavier » : Suppr n agit que sur une sélection unitaire (revue VG-1)', () => {
    // Exactement un élément → la garde autorise la suppression clavier.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 1 }), 'delete-selection');
    // Multi-sélection ≥ 2 → AUCUNE action (contrainte Never) : pas de suppression silencieuse du premier id.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 2 }), null);
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 20 }), null);
    // Aucune sélection → rien à supprimer.
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: false, selectionSize: 0 }), null);
    // Dans un INPUT/TEXTAREA le comportement natif du champ est préservé (même en mono).
    assert.equal(boardKeyAction({ key: 'Delete', ctrlOrMeta: false, inField: true, selectionSize: 1 }), null);
  });

  it('REQ-04 / ELN-1 élargi : commitGroupDrag stoppe au premier refus ; persisted = préfixe patché (revue VG-2, ADV-1)', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 0 },
      { id: 'c', startX: 20, startY: 5 },
    ];
    const attempted: string[] = [];
    const result = await commitGroupDrag(entries, 3, -2, async (id) => {
      attempted.push(id);
      return id !== 'b'; // refus serveur sur le deuxième élément
    });
    assert.equal(result.ok, false, 'premier refus → la séquence échoue');
    assert.deepEqual(attempted, ['a', 'b'], "'c' n'est PAS tenté après le refus sur 'b'");
    assert.equal(result.persisted, 1, "'a' persisté avant le refus ; 'b' et 'c' jamais au serveur → la vue les remet localement (ELN-1 hors ligne)");
  });

  it('REQ-04 : commitGroupDrag patche chaque élément avec départ + décalage unique partagé, ok si tous persistés', async () => {
    const entries = [
      { id: 'a', startX: 0, startY: 0 },
      { id: 'b', startX: 10, startY: 5 },
    ];
    const positions = new Map<string, { x: number; y: number }>();
    const result = await commitGroupDrag(entries, -7, 4, async (id, position) => {
      positions.set(id, position);
      return true;
    });
    assert.equal(result.ok, true);
    assert.equal(result.persisted, entries.length, 'tous les éléments sont au serveur');
    // Décalage unique partagé → alignement exact garanti quel que soit le départ (REQ-04).
    assert.deepEqual(positions.get('a'), { x: -7, y: 4 });
    assert.deepEqual(positions.get('b'), { x: 3, y: 9 });
  });

  it('REQ-04 / décision 2026-12-08 : planGroupDrag — seuls les déverrouillés avancent, verrous cités au toast (revue VG-3)', () => {
    const elements = [
      { id: 'libre-a', x: 10.4, y: -2.6, lockLevel: 'none' },
      { id: 'protege-alice', x: 50, y: 50, lockLevel: 'protected', lockedBy: 'alice' },
      { id: 'simple-bob', x: 80.2, y: 0, lockLevel: 'simple', lockedBy: 'bob' },
    ];
    const plan = planGroupDrag(elements, new Set(['libre-a', 'protege-alice', 'simple-bob']));
    // Positions de départ ENTIÈRES même après posage flottant (REQ-04 « positions monde entières », revue ADV-7/EDGE-11).
    assert.deepEqual(plan.moving, [{ id: 'libre-a', startX: 10, startY: -3 }], 'seul le déverrouillé avance ; départ arrondi');
    assert.equal(
      plan.lockNote,
      'Élément(s) verrouillé(s) par alice, bob — laissé(s) en place pendant le déplacement.',
      'toast nommé agrégeant les poseurs (décision 2026-12-08)',
    );
  });

  it('REQ-04 : planGroupDrag — groupe 100 % libre sans toast ; verrou anonyme repli « — » ; poseur dédupliqué', () => {
    const free = planGroupDrag([{ id: 'a', x: 1.2, y: 2.8, lockLevel: 'none' }], new Set(['a']));
    assert.equal(free.lockNote, null, 'aucun verrou dans le geste → aucun toast mémorisé');
    assert.deepEqual(free.moving, [{ id: 'a', startX: 1, startY: 3 }]);

    const anonymous = planGroupDrag(
      [
        { id: 'x', x: 0, y: 0, lockLevel: 'simple' }, // pas de lockedBy → repli « — » (INV-2)
        { id: 'y', x: 5, y: 5, lockLevel: 'none' },
      ],
      new Set(['x', 'y']),
    );
    assert.equal(anonymous.lockNote, 'Élément(s) verrouillé(s) par — — laissé(s) en place pendant le déplacement.');

    const dedup = planGroupDrag(
      [
        { id: 'p1', x: 0, y: 0, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'p2', x: 9, y: 9, lockLevel: 'protected', lockedBy: 'alice' },
        { id: 'f', x: 3, y: 3, lockLevel: 'none' },
      ],
      new Set(['p1', 'p2', 'f']),
    );
    assert.equal(
      dedup.lockNote,
      'Élément(s) verrouillé(s) par alice — laissé(s) en place pendant le déplacement.',
      'un poseur cité une seule fois',
    );
  });

  it('REQ-05 : les ids hors board sont ignorés par le plan de drag', () => {
    const plan = planGroupDrag([{ id: 'a', x: 1, y: 1, lockLevel: 'none' }], new Set(['a', 'fantome']));
    assert.deepEqual(plan.moving, [{ id: 'a', startX: 1, startY: 1 }]);
  });
});

/** S4 (REQ-09..REQ-12) — tool-rail : armement clavier V/T/R/O/D comme Miro. Le rendu du rail et
 *  les posages persistants suivent la doctrine navigateur manuel de docs/manual-tests.md (section Tool-rail). */
describe('S4 tool-rail — raccourcis d armement V/T/R/O/D', () => {
  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };

  it('REQ-11 : chaque touche arme son outil', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'v' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 't' }), { arm: 'text' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'r' }), { arm: 'rectangle' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'o' }), { arm: 'ellipse' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'd' }), { arm: 'diamond' });
  });

  it('REQ-11 : Maj/CapsLock (lettre majuscule) arme aussi — `.toLowerCase()` couvert', () => {
    assert.deepEqual(boardKeyAction({ ...base, key: 'V' }), { arm: 'select' });
    assert.deepEqual(boardKeyAction({ ...base, key: 'D' }), { arm: 'diamond' });
  });

  it('REQ-11 : jamais dans une zone de saisie — la frappe native du champ est préservée', () => {
    for (const key of ['v', 't', 'r', 'o', 'd']) {
      assert.equal(boardKeyAction({ ...base, inField: true, key }), null, `« ${key} » dans un champ n arme aucun outil`);
    }
  });

  it('REQ-11 : jamais avec Ctrl/Meta/Alt maintenu — raccourcis navigateur/système préservés', () => {
    // Ctrl+T (nouvel onglet), Ctrl+D (favori), AltGr des claviers FR : aucune détournement possible.
    for (const key of ['v', 't', 'r', 'o', 'd']) {
      assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key }), null);
      assert.equal(boardKeyAction({ ...base, alt: true, key }), null);
    }
    // Sans modificateur, une autre lettre ne déclenche toujours aucune action.
    assert.equal(boardKeyAction({ ...base, key: 'b' }), null);
  });

  it('non-régression : les actions existantes gardent leur forme et leur garde', () => {
    // Ctrl+A hors champ → select-all ; « a » seul ne déclenche pas l armement (aucune touche V/T/R/O/D).
    assert.equal(boardKeyAction({ ...base, key: 'a', ctrlOrMeta: true }), 'select-all');
    assert.equal(boardKeyAction({ ...base, key: 'a' }), null);
    // Échap conserve sa priorité sur l'armement (aucune touche d'armement ≠ Escape).
    assert.equal(boardKeyAction({ ...base, key: 'Escape', selectionSize: 2 }), 'clear-selection');
    // Delete ne plante jamais une action d'armement : sa garde unitaire est inchangée.
    assert.equal(boardKeyAction({ ...base, key: 'Delete', selectionSize: 1 }), 'delete-selection');
  });
});
```

## DIFF SOUS REVUE (unifié, depuis baseline 963fa43 — untracked inclus)
```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 60edc0f..9293c90 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -323,3 +323,70 @@ Deux branches à vérifier séparément :
 | Échap édition | Nom restauré, zéro requête PATCH émise (PILL-3) |
 | API arrêtée pendant le PATCH | Toast nommé + nom restauré au dernier persisté (PILL-4) |
 | Menu ⋮ | Renommer actif ; Préférences/Historique grisées « bientôt » ; Échap ferme avec focus rendu (PILL-5) |
+
+---
+
+# Story S4 — Tool-rail gauche et outils persistants (REQ-09..REQ-12)
+
+Prérequis : un compte, au moins un board existant. Le chrome du board porte désormais une **tool-rail
+gauche flottante segmentée** (Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire +
+segment bas Undo/Redo) ; la toolbar plate E02 a disparu.
+
+## RAIL-1 — Rail rendu, segments et entrées réservées (REQ-09, REQ-12)
+
+1. Ouvrir un board : la tool-rail flottante est ancrée au bord gauche, centrée verticalement ;
+   les 7 outils du haut sont séparés par des filets, le segment Undo/Redo est détaché en bas ;
+2. **Aucun emoji ni glyphe texte** dans la rail : uniquement des icônes outline fines ;
+3. **Cadre, Commentaire, Annuler, Rétablir** sont visibles mais grisées et inertes (clic sans effet ;
+survol → infobulle « Bientôt — … ») ;
+4. Le segment Sélection est actif par défaut (fond en creux), comme le curseur permanent de Miro.
+
+## RAIL-2 — Posages répétés sans re-cliquer (REQ-10)
+
+1. Armer **Texte** (clic rail ou touche `T`) ;
+2. Cliquer à trois endroits différents du canvas : un texte est posé à chaque clic et **l'outil reste
+   armé entre les clics** (bouton actif maintenu, curseur croix conservé) — sans re-cliquer sur l'outil ;
+3. Même comportement avec une forme armée via le popover Formes ;
+4. Clic sur le bouton **Sélection** → l'outil se désarme, le marquee et le clic-fond (désélection)
+   fonctionnent normalement.
+
+## RAIL-3 — Raccourcis d'armement V/T/R/O/D (REQ-11)
+
+1. Hors champ : `V` armer Sélection, `T` Texte, `R` Rectangle, `O` Ellipse, `D` Losange — le bon
+   bouton de la rail devient actif à chaque frappe ;
+2. Dans un texte en cours d'édition (textarea) ou l'input de renommage : ces lettres tapent du texte,
+   **aucun outil n'est armé** ;
+3. `Ctrl+T` / `Ctrl+D` / Alt+lettre : aucun armement (raccourcis navigateur préservés).
+
+## RAIL-4 — Cascade Échap une couche par appui (REQ-10, REQ-11)
+
+1. Armer Texte + ouvrir le panneau Image + sélectionner un élément ;
+2. Appuyer sur **Échap** à plusieurs reprises : chaque appui ne referme qu'**une** couche dans l'ordre —
+   geste en cours (drag/marquee) → outil armé désarmé → panneau image fermé → sélection vidée ;
+3. Tant qu'une couche se referme, la sélection n'est pas vidée ; le dernier Échap vide la sélection sans autre effet.
+
+## RAIL-5 — Segment Modèles : créer un tableau vierge (REQ-12)
+
+1. Clic sur **Modèles** → popover léger avec « Créer un tableau vierge » comme première entrée ;
+2. Choisir l'entrée → un board **« Tableau sans titre »** est créé et ouvert (`#/board/…`) ;
+3. Échap ou clic-hors referme le popover, focus rendu au déclencheur ; tant qu'un popover est ouvert,
+   Échap ne désarme pas l'outil ni la sélection du board (une couche par appui) ;
+4. **Coupure API** (`npm start` stoppé) : choisir « Créer un tableau vierge » → refus nommé en toast,
+   **pas de navigation** ; redémarrer l'API puis rejouer.
+
+## RAIL-6 — Gestes intacts (INV-1)
+
+Rejouer sans régression : zoom molette au pointeur 25–400 % (ZOM-1), pan Espace+drag et bouton central
+(PAN-1), marquee clic-glisser fond, Maj+clic, Suppr/Ctrl+A — y compris avec un outil armé (le posage
+prime, le pan reste disponible).
+
+## Résultat attendu récapitulatif (S4)
+
+| Case | Attendu |
+|---|---|
+| Rail | Segments à filets, icônes outline zéro emoji, entrées « bientôt » grisées inertes (RAIL-1) |
+| Outil armé | Reste actif au posage répété ; sortie par Échap ou Sélection (RAIL-2) |
+| V/T/R/O/D | Arment hors champ uniquement ; modificateurs préservés (RAIL-3) |
+| Échap | Une couche par appui, ordre décroissant Miro (RAIL-4) |
+| Modèles | Tableau vierge créé/ouvert ; refus nommé sans navigation si API coupée (RAIL-5) |
+| Gestes | Zoom molette / pan / marquee inchangés — tests ZOM/PAN verts (RAIL-6) |
diff --git a/app/web/src/selection.ts b/app/web/src/selection.ts
index 8f0b5d1..64b2b30 100644
--- a/app/web/src/selection.ts
+++ b/app/web/src/selection.ts
@@ -59,25 +59,40 @@ export function selectAllIds(elements: ReadonlyArray<ElementLike>): Set<string>
   return new Set(elements.map((element) => element.id));
 }
 
-/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06 + garde Never Suppr, revue VG-1). */
-export type BoardKeyAction = 'clear-selection' | 'select-all' | 'delete-selection';
+/** Outil armable depuis la tool-rail ou un raccourci (REQ-09/REQ-11 — S4) ; `select` = retour Sélection. */
+export type ArmableTool = 'select' | 'text' | 'rectangle' | 'ellipse' | 'diamond';
+
+/** Correspondance des touches d'armement Miro-like (EXPERIENCE.md Interaction Primitives). */
+const ARM_SHORTCUTS: Readonly<Record<string, ArmableTool>> = { v: 'select', t: 'text', r: 'rectangle', o: 'ellipse', d: 'diamond' };
+
+/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06 + garde Never Suppr, revue VG-1).
+ *  S4 : un objet `{ arm }` porte l'armement V/T/R/O/D — les actions existantes gardent leur forme chaîne. */
+export type BoardKeyAction = 'clear-selection' | 'select-all' | 'delete-selection' | { arm: ArmableTool };
 
 /**
  * Décide de l'action board pour un évènement : Échap vide la sélection ;
  * Ctrl/Cmd+A (hors zone de saisie) tout sélectionne — dans une zone de saisie,
- * le Ctrl+A natif du champ est préservé.
+ * le Ctrl+A natif du champ est préservé. S4 (REQ-11) : V/T/R/O/D hors zone de saisie et sans
+ * modificateur arment l'outil correspondant — les raccourcis navigateur/système (Ctrl+D, Ctrl+T,
+ * AltGr…) ne sont jamais détournés.
  *
  * Contrainte Never « pas de suppression groupée au clavier » rendue testable ici
  * (revue VG-1) : `delete-selection` n'est émise que pour EXACTEMENT un élément ;
  * toute autre taille de sélection ne déclenche aucune action.
  */
-export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean; selectionSize: number }): BoardKeyAction | null {
+export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean; selectionSize: number; alt?: boolean }): BoardKeyAction | null {
   if (input.key === 'Escape') return 'clear-selection'; // REQ-06
   if (!input.inField && input.ctrlOrMeta && input.key.toLowerCase() === 'a') return 'select-all'; // REQ-05
   if (!input.inField && !input.ctrlOrMeta && input.key === 'Delete') {
     // Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board (revue EDGE-9).
     return input.selectionSize === 1 ? 'delete-selection' : null; // Never « pas de suppression groupée au clavier »
   }
+  // REQ-11 — armement V/T/R/O/D : jamais depuis une zone de saisie, ni avec Ctrl/Meta/Alt maintenu
+  // (Ctrl+T/Ctrl+D = raccourcis navigateur préservés ; Alt inclut AltGr des claviers FR).
+  if (!input.inField && !input.ctrlOrMeta && !input.alt) {
+    const tool = ARM_SHORTCUTS[input.key.toLowerCase()];
+    if (tool) return { arm: tool };
+  }
   return null;
 }
 
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index d55dacb..7afee1a 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -206,8 +206,9 @@ button {
 /* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
    style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit.
    S2 : même sort pour les boutons du drawer de navigation ([data-nav-drawer]) qui portent leur
-   propre habillage .nav-drawer-* ; S3 : même sort pour les boutons de la pilule titre ([data-board-pill]). */
-button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]) {
+   propre habillage .nav-drawer-* ; S3 : même sort pour les boutons de la pilule titre ([data-board-pill]) ;
+   S4 : idem pour les boutons icônes de la tool-rail ([data-tool-rail]). */
+button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]) {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
   border-radius: var(--radius-md);    /* boutons standards : rayon md */
@@ -433,20 +434,100 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   z-index: 55;
 }
 
-/* ===================== E02 — édition riche (toolbar conservée telle quelle ; S4 la remplacera) ===================== */
+/* ===================== S4 — tool-rail gauche flottante (REQ-09..REQ-12) ===================== */
 
-.edit-toolbar {
+/* Carte blanche flottante ancrée au bord gauche, centrée verticalement (DESIGN.md « Tool-rail
+   verticale » : marge 12 px = {spacing.3}). Centrage par marges auto plutôt que transform : un
+   `transform` transformerait le contexte des enfants en position:fixed — le scrim de fermeture,
+   lui, doit rester ancré au viewport (mecanique .board-menu-scrim S3). */
+.tool-rail {
+  position: absolute;
+  left: var(--spacing-3);
+  top: 0;
+  bottom: 0;
+  margin-top: auto;
+  margin-bottom: auto;
+  height: fit-content;
   display: flex;
+  flex-direction: column;
   align-items: center;
-  gap: 4px;
+  padding: var(--spacing-2);
+  /* z-index 45 : même couche que le chrome S3, sous la couche drawer (60+). */
+  z-index: 45;
 }
 
-/* Outil actif : fond en creux {colors.surface-sunken}, encre ink — PAS un remplissage noir
-   ({components.icon-button-rail}) ; la tool-rail flottante de S4 héritera de cet état. */
-.edit-toolbar .tool.active {
+/* Boutons icônes {components.icon-button-rail} : 40 px ronds radius-full, trait fin currentColor.
+   Hors habillage générique via [data-tool-rail] (sort du [data-nav-drawer]/[data-board-pill]). */
+.tool-rail button[data-tool-rail] {
+  width: 40px;
+  height: 40px;
+  display: grid;
+  place-items: center;
+  background: transparent;
+  border: none;
+  color: var(--color-ink);
+  border-radius: var(--radius-full); /* boutons icônes ronds dans la tool-rail ({rounded.full}) */
+}
+
+.tool-rail button[data-tool-rail]:hover:not(:disabled) {
+  background: var(--color-surface-sunken);
+}
+
+/* Outil actif : fond en creux {colors.surface-sunken}, encre ink — PAS un remplissage noir. */
+.tool-rail button[data-tool-rail].active {
   background: var(--color-surface-sunken);
   color: var(--color-ink);
-  border-color: var(--color-line);
+}
+
+/* Entrées réservées (Cadre/Commentaire/Undo/Redo) : grisées ink-muted, inertes — REQ-12,
+   même traitement que les entrées « bientôt » du menu ⋮ S3. */
+.tool-rail button[data-tool-rail]:disabled {
+  color: var(--color-ink-muted);
+  cursor: default;
+}
+
+/* Filet de segment entre deux outils (REQ-09) ; variant bas : marge élargie détache le segment Undo/Redo. */
+.rail-sep {
+  width: 24px;
+  height: 1px;
+  background: var(--color-line);
+  margin: var(--spacing-1) auto;
+}
+
+.rail-sep-bottom {
+  margin: var(--spacing-2) auto;
+}
+
+/* Popovers Formes/Modèles : panneau ancré à droite de la rail, même surface+filet que le menu ⋮,
+   rayon {rounded.lg} ; scrim clic-hors transparent identique au mécanisme S3. */
+.rail-popover {
+  position: absolute;
+  left: calc(100% + var(--spacing-2));
+  top: 50%;
+  transform: translateY(-50%);
+  border-radius: var(--radius-lg); /* popovers menus en rayon lg (DESIGN.md) */
+  z-index: 2; /* au-dessus du scrim, dans la pile .tool-rail (45) */
+  display: flex;
+  flex-direction: column;
+  gap: var(--spacing-1);
+}
+
+.rail-popover button[data-tool-rail] {
+  width: auto;
+  height: auto;
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-2);
+  text-align: left;
+  white-space: nowrap;
+  border-radius: var(--radius-sm); /* entrées de popover en rayon sm, comme .board-menu S3 */
+  padding: var(--spacing-1) var(--spacing-2);
+}
+
+.rail-popover-scrim {
+  position: fixed;
+  inset: 0;
+  z-index: 1; /* sous le popover, au-dessus du reste — clic-hors referme */
 }
 
 /* Zone canvas + panneau image côte à côte. */
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index efb79fd..8b36214 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -3,6 +3,7 @@ import { ApiError, api, type BoardElement, type ImageHit } from '../api';
 import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
 import { NavDrawer } from '../components/NavDrawer';
+import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
 import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';
 
 interface Props {
@@ -12,13 +13,12 @@ interface Props {
   onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
 }
 
-type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };
+// S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
+// persistant — jamais consommé au posage (REQ-10).
 
 /** Palette texte/forme — Miro-like : encre + six couleurs. */
 const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
 
-type ShapeKind = NonNullable<BoardElement['payload']['shape']>;
-
 /** Image posée sans dimensions connues : boîte par défaut. */
 const IMAGE_FALLBACK = { w: 240, h: 180 };
 const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid
@@ -392,10 +392,10 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     }
     if (event.button !== 0) return;
 
-    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
+    // Outil armé (Texte/Formes) : le clic pose l'élément et l'outil RESTE armé — geste Miro
+    // persistant (REQ-10, renégocie la décision Q3 2026-12-09 « outil consommé au 1er clic »).
     const tool = pendingTool;
     if (tool) {
-      setPendingTool(null);
       if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
       else void placeShapeAt(pointerWorld(event), tool.shape);
       return; // pas de marquee au clic de posage
@@ -489,12 +489,12 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
     if (!event.isPrimary || event.button !== 0) return;
 
-    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé —
-    // décision demandeur 2026-12-09 (Q3) : l'outil armé prime sur la bascule Maj+clic
-    // (parité Miro « l'outil est consommé »), y compris avec Maj maintenue.
+    // Outil armé : clic sur un élément = posage quand même ; l'outil armé prime toujours sur la
+    // bascule Maj+clic, y compris avec Maj maintenue. S4 (REQ-10) : l'outil n'est PLUS consommé au
+    // posage — il reste actif jusqu'à Échap ou retour Sélection (renégociation de la décision Q3
+    // 2026-12-09 « l'outil est consommé », geste Miro persistant).
     const tool = pendingTool;
     if (tool) {
-      setPendingTool(null);
       if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
       else void placeShapeAt(pointerWorld(event), tool.shape);
       return;
@@ -610,7 +610,12 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     const onKeyDown = (event: KeyboardEvent) => {
       const target = event.target as HTMLElement | null;
       const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
-      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size });
+      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size, alt: event.altKey });
+      // REQ-11 — V/T/R/O/D arment l'outil (hors zone de saisie et sans modificateur : gardes dans le pur).
+      if (action && typeof action === 'object') {
+        setPendingTool(pendingToolFromArm(action.arm));
+        return;
+      }
       if (action === 'clear-selection') {
         // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
         // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
@@ -624,12 +629,17 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
           setMarqueeRect(null);
           return;
         }
-        // 2) panneau image ou outil armé : Échap les referme SANS toucher à la sélection ;
-        if (imagePanelOpen || pendingTool) {
-          setImagePanelOpen(false);
+        // 2) UNE couche par appui, en ordre décroissant Miro (REQ-10/REQ-11 ; precedent revue
+        // quick S3 « Échap ferme une couche par appui ») : outil armé désarmé d'abord, puis le
+        // panneau image — la sélection n'est jamais touchée tant qu'une couche se referme.
+        if (pendingTool) {
           setPendingTool(null);
           return;
         }
+        if (imagePanelOpen) {
+          setImagePanelOpen(false);
+          return;
+        }
         // 3) rien à annuler ni à fermer : la sélection se vide.
         setSelectedIds(new Set());
         return;
@@ -708,7 +718,7 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     <div className="canvas-page">
       {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
           « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde gardent le leur jusqu'à
-          S9) ; la toolbar E02 flotte à côté sans re-style ni changement de logique — S4 la remplacera. */}
+          S9). S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
       <header className="board-chrome">
         <div className="pill-floating board-pill">
           {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
@@ -783,44 +793,20 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
           )}
         </div>
 
-        {/* Toolbar d'édition E02 */}
-        <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">
-          <button
-            type="button"
-            className={pendingTool?.kind === 'text' ? 'tool active' : 'tool'}
-            onClick={() => setPendingTool(pendingTool?.kind === 'text' ? null : { kind: 'text' })}
-            title="Poser un texte (puis cliquer sur le canvas)"
-          >
-            T Texte
-          </button>
-          {([['rectangle', '▭'], ['ellipse', '◯'], ['diamond', '◇']] as const).map(([shape, glyph]) => (
-            <button
-              key={shape}
-              type="button"
-              className={pendingTool?.kind === 'shape' && pendingTool.shape === shape ? 'tool active' : 'tool'}
-              onClick={() =>
-                setPendingTool(
-                  pendingTool?.kind === 'shape' && pendingTool.shape === shape ? null : { kind: 'shape', shape },
-                )
-              }
-              title={`Poser un ${shape === 'rectangle' ? 'rectangle' : shape === 'ellipse' ? 'cercle' : 'losange'}`}
-            >
-              {glyph}
-            </button>
-          ))}
-          <button
-            type="button"
-            className={imagePanelOpen ? 'tool active' : 'tool'}
-            onClick={() => setImagePanelOpen((open) => !open)}
-            title="Rechercher une image (banque libre de droits)"
-          >
-            🖼 Image
-          </button>
-        </div>
-
+        {/* Label « Zoom % » conservé tel quel — le widget zoom bottom-right est la story S5 (REQ-13/14). */}
         <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
       </header>
 
+      {/* S4 (REQ-09..REQ-12) : tool-rail gauche flottante segmentée — remplace la barre plate E02.
+          Outils persistants + raccourcis V/T/R/O/D ; entrées réservées grisées « bientôt ». */}
+      <ToolRail
+        activeTool={pendingTool ? (pendingTool.kind === 'text' ? 'text' : pendingTool.shape) : 'select'}
+        imagePanelOpen={imagePanelOpen}
+        onArm={(tool) => setPendingTool(pendingToolFromArm(tool))}
+        onToggleImage={() => setImagePanelOpen((open) => !open)}
+        onNotify={(message) => showToast(message)}
+      />
+
       {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
       {selected && (
         <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
diff --git a/app/web/tests/selection.test.ts b/app/web/tests/selection.test.ts
index e043e8d..915e929 100644
--- a/app/web/tests/selection.test.ts
+++ b/app/web/tests/selection.test.ts
@@ -194,4 +194,49 @@ describe('Multi-sélection — marquee, bascule, sélection totale', () => {
     const plan = planGroupDrag([{ id: 'a', x: 1, y: 1, lockLevel: 'none' }], new Set(['a', 'fantome']));
     assert.deepEqual(plan.moving, [{ id: 'a', startX: 1, startY: 1 }]);
   });
-});
\ No newline at end of file
+});
+
+/** S4 (REQ-09..REQ-12) — tool-rail : armement clavier V/T/R/O/D comme Miro. Le rendu du rail et
+ *  les posages persistants suivent la doctrine navigateur manuel de docs/manual-tests.md (section Tool-rail). */
+describe('S4 tool-rail — raccourcis d armement V/T/R/O/D', () => {
+  const base = { ctrlOrMeta: false, inField: false, selectionSize: 0 };
+
+  it('REQ-11 : chaque touche arme son outil', () => {
+    assert.deepEqual(boardKeyAction({ ...base, key: 'v' }), { arm: 'select' });
+    assert.deepEqual(boardKeyAction({ ...base, key: 't' }), { arm: 'text' });
+    assert.deepEqual(boardKeyAction({ ...base, key: 'r' }), { arm: 'rectangle' });
+    assert.deepEqual(boardKeyAction({ ...base, key: 'o' }), { arm: 'ellipse' });
+    assert.deepEqual(boardKeyAction({ ...base, key: 'd' }), { arm: 'diamond' });
+  });
+
+  it('REQ-11 : Maj/CapsLock (lettre majuscule) arme aussi — `.toLowerCase()` couvert', () => {
+    assert.deepEqual(boardKeyAction({ ...base, key: 'V' }), { arm: 'select' });
+    assert.deepEqual(boardKeyAction({ ...base, key: 'D' }), { arm: 'diamond' });
+  });
+
+  it('REQ-11 : jamais dans une zone de saisie — la frappe native du champ est préservée', () => {
+    for (const key of ['v', 't', 'r', 'o', 'd']) {
+      assert.equal(boardKeyAction({ ...base, inField: true, key }), null, `« ${key} » dans un champ n arme aucun outil`);
+    }
+  });
+
+  it('REQ-11 : jamais avec Ctrl/Meta/Alt maintenu — raccourcis navigateur/système préservés', () => {
+    // Ctrl+T (nouvel onglet), Ctrl+D (favori), AltGr des claviers FR : aucune détournement possible.
+    for (const key of ['v', 't', 'r', 'o', 'd']) {
+      assert.equal(boardKeyAction({ ...base, ctrlOrMeta: true, key }), null);
+      assert.equal(boardKeyAction({ ...base, alt: true, key }), null);
+    }
+    // Sans modificateur, une autre lettre ne déclenche toujours aucune action.
+    assert.equal(boardKeyAction({ ...base, key: 'b' }), null);
+  });
+
+  it('non-régression : les actions existantes gardent leur forme et leur garde', () => {
+    // Ctrl+A hors champ → select-all ; « a » seul ne déclenche pas l armement (aucune touche V/T/R/O/D).
+    assert.equal(boardKeyAction({ ...base, key: 'a', ctrlOrMeta: true }), 'select-all');
+    assert.equal(boardKeyAction({ ...base, key: 'a' }), null);
+    // Échap conserve sa priorité sur l'armement (aucune touche d'armement ≠ Escape).
+    assert.equal(boardKeyAction({ ...base, key: 'Escape', selectionSize: 2 }), 'clear-selection');
+    // Delete ne plante jamais une action d'armement : sa garde unitaire est inchangée.
+    assert.equal(boardKeyAction({ ...base, key: 'Delete', selectionSize: 1 }), 'delete-selection');
+  });
+});
=== NOUVEAU FICHIER (untracked) : app/web/src/components/ToolRail.tsx — contenu intégral ===
+import { useEffect, useRef, useState } from 'react';
+import type { ReactNode, SVGProps } from 'react';
+import { ApiError, api, type BoardElement } from '../api';
+import type { ArmableTool } from '../selection';
+
+/** Outil en attente posé sur le canvas (S4 : persistant — jamais consommé au posage, REQ-10). */
+export type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: ShapeKind };
+export type ShapeKind = NonNullable<BoardElement['payload']['shape']>;
+
+/** Nom par défaut fixe des tableaux créés via « Créer un tableau vierge » — même convention que le
+ *  bouton « + » du drawer (NavDrawer, décision demandeur 2026-12-09). */
+const UNTITLED_BOARD_NAME = 'Tableau sans titre';
+
+interface Props {
+  /** Outil visuellement actif sur la rail ; `select` quand rien n'est armé (l'état « Sélection » est
+   *  le mode permanent par défaut, comme le curseur de Miro). */
+  activeTool: ArmableTool;
+  imagePanelOpen: boolean;
+  /** Arme un outil (`select` = désarme tout / retour Sélection) ou bascule la tool. */
+  onArm(tool: ArmableTool): void;
+  onToggleImage(): void;
+  /** Refus nommé des posages/créations (toast du board — INV-2, jamais d'échec muet). */
+  onNotify(message: string): void;
+}
+
+/** Icônes outline inline 20 px `stroke: currentColor` — trait fin {colors.ink}, dessin géométrique
+ *  sobre (DESIGN.md « les icônes sont un système ») ; aucune librairie, même sort que NavDrawer S2. */
+function iconProps(): SVGProps<SVGSVGElement> {
+  return { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
+}
+const IconCursor = () => <svg {...iconProps()}><path d="M6 3.5 L18.5 11 L12.6 12.4 L9.4 17 Z" /><path d="M12.5 13.5 L16 20" /></svg>;
+const IconTemplates = () => <svg {...iconProps()}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>;
+const IconText = () => <svg {...iconProps()}><path d="M6 6 V4.5 H18 V6" /><path d="M12 4.5 V19.5" /><path d="M9.5 19.5 H14.5" /></svg>;
+const IconShape = () => <svg {...iconProps()}><rect x="5" y="5" width="14" height="14" rx="2" /><circle cx="16.5" cy="7.5" r="3.5" fill="var(--color-surface-base)" /></svg>;
+const IconFrame = () => <svg {...iconProps()}><rect x="4" y="4" width="16" height="16" rx="1" strokeDasharray="3 3" /><path d="M9 2.5 V6 M15 2.5 V6 M9 18 V21.5 M15 18 V21.5 M2.5 9 H6 M2.5 15 H6 M18 9 H21.5 M18 15 H21.5" strokeWidth="1.25" /></svg>;
+const IconImage = () => <svg {...iconProps()}><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.75" /><path d="M4.5 17.5 L10 12 L13.5 15.5 L16 13 L19.5 16.5" /></svg>;
+const IconComment = () => <svg {...iconProps()}><path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" /></svg>;
+const IconUndo = () => <svg {...iconProps()}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
+const IconRedo = () => <svg {...iconProps()} style={{ transform: 'scaleX(-1)' }}><path d="M7.5 4.5 L3.5 8.5 L7.5 12.5" /><path d="M3.5 8.5 H14 a6 6 0 0 1 6 6 V17" /></svg>;
+const IconRectangle = () => <svg {...iconProps()}><rect x="4.5" y="6.5" width="15" height="11" rx="1.5" /></svg>;
+const IconEllipse = () => <svg {...iconProps()}><ellipse cx="12" cy="12" rx="8" ry="6" /></svg>;
+const IconDiamond = () => <svg {...iconProps()}><path d="M12 3.5 L20.5 12 L12 20.5 L3.5 12 Z" /></svg>;
+
+/** Projetage des entrées armables sur l'état `pendingTool` du board (source de vérité CanvasBoard). */
+export function pendingToolFromArm(tool: ArmableTool): PendingTool | null {
+  if (tool === 'select') return null;
+  if (tool === 'text') return { kind: 'text' };
+  return { kind: 'shape', shape: tool };
+}
+
+type RailPopover = 'shapes' | 'templates' | null;
+
+/**
+ * Tool-rail gauche flottante du board (S4, REQ-09..REQ-12) : segments séparés par filet —
+ * Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire — puis segment bas Undo/Redo.
+ * Les entrées réservées (Commentaire E03, Cadre epic-cadre, Undo/Redo E04) restent visibles grisées
+ * « bientôt » et inertes. Le popover Modèles offre « Créer un tableau vierge » dès maintenant ;
+ * les templates internes du premier lot se brancheront sur ce placement (story-premier-lot-templates).
+ */
+export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onNotify }: Props) {
+  const [popover, setPopover] = useState<RailPopover>(null);
+  const [busy, setBusy] = useState(false);
+  /** Garde de course (pattern NavDrawer S2 finding 9) : le popover a pu se fermer pendant l'await. */
+  const wasOpenRef = useRef(false);
+
+  /** Fermeture du popover avec restitution optionnelle du focus au déclencheur (pattern menu ⋮ S3). */
+  function closePopover(restoreFocus = false) {
+    wasOpenRef.current = false; // garde de course purgée sur tous les chemins de fermeture (revue S2 #7).
+    if (restoreFocus && popover) railTriggerRefs.current[popover]?.focus();
+    setPopover(null);
+  }
+
+  const railTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>({ shapes: null, templates: null });
+
+  function togglePopover(name: Exclude<RailPopover, null>) {
+    wasOpenRef.current = popover !== name; // ouverture → vraie ; bascule fermeture → fausse (garde purgée).
+    setPopover((current) => (current === name ? null : name));
+  }
+
+  /** Confinement clavier tant qu'un popover est ouvert — écouteur EN CAPTURE sur window (pattern
+   *  NavDrawer S2 / menu ⋮ S3) : Échap referme UNE couche sans déclencher la cascade canvas, et les
+   *  autres touches ne traversent pas vers le board derrière le panneau. */
+  useEffect(() => {
+    if (!popover) return;
+    const onKey = (event: KeyboardEvent) => {
+      event.stopPropagation();
+      if (event.key === 'Escape') {
+        event.preventDefault();
+        closePopover(true);
+      }
+      // Panneau non modal volontairement : pas de confinement Tab (precedent menu ⋮ S3).
+    };
+    window.addEventListener('keydown', onKey, true);
+    return () => window.removeEventListener('keydown', onKey, true);
+  });
+
+  /** « Créer un tableau vierge » (REQ-12) : action E01 identique au « + » du drawer — création puis
+   *  ouverture ; refus serveur nommé en toast, jamais de navigation silencieuse. */
+  async function onCreateBlankBoard() {
+    if (busy || !wasOpenRef.current) return;
+    setBusy(true);
+    try {
+      const created = await api.createBoard(UNTITLED_BOARD_NAME);
+      // Course : popover refermé ou session perdue entre-temps → aucune navigation importée.
+      if (!wasOpenRef.current) return;
+      window.location.hash = `#/board/${encodeURIComponent(created.id)}`;
+    } catch (err) {
+      if (!wasOpenRef.current) return;
+      onNotify(err instanceof ApiError ? err.message : 'Erreur inattendue.');
+    } finally {
+      setBusy(false);
+      wasOpenRef.current = false; // le popover se referme après un choix effectué.
+      setPopover(null);
+    }
+  }
+
+  /** Le segment Formes est actif tant qu'une forme quelconque est armée ; le popover choisit laquelle. */
+  const shapesActive = activeTool === 'rectangle' || activeTool === 'ellipse' || activeTool === 'diamond';
+
+  const shapeEntries: Array<{ kind: ShapeKind; label: string; icon: () => ReactNode }> = [
+    { kind: 'rectangle', label: 'Rectangle (R)', icon: IconRectangle },
+    { kind: 'ellipse', label: 'Ellipse (O)', icon: IconEllipse },
+    { kind: 'diamond', label: 'Losange (D)', icon: IconDiamond },
+  ];
+
+  return (
+    <div className="pill-floating tool-rail" role="toolbar" aria-label="Outils du board" data-tool-rail>
+      {/* Segment haut — outils d'édition, séparés par filet un à un comme les segments de la REQ-09. */}
+      <button
+        type="button"
+        data-tool-rail
+        className={`rail-btn${activeTool === 'select' ? ' active' : ''}`}
+        title="Sélection (V)"
+        aria-label={`Sélection — raccourci V`}
+        aria-pressed={activeTool === 'select'}
+        onClick={() => { onArm('select'); setPopover(null); wasOpenRef.current = false; }}
+      >
+        <IconCursor />
+      </button>
+
+      <div className="rail-sep" role="separator" />
+
+      {/* Modèles — popover léger ; v1 : première carte « Créer un tableau vierge » (templates internes
+          en backlog story-premier-lot-templates). Le popover s'ancre au centre de la rail. */}
+      <button
+          type="button"
+          data-tool-rail
+          ref={(node) => { railTriggerRefs.current.templates = node; }}
+          className={`rail-btn${popover === 'templates' ? ' active' : ''}`}
+          title="Modèles"
+          aria-label="Modèles — créer un tableau"
+          aria-expanded={popover === 'templates'}
+          onClick={() => togglePopover('templates')}
+        >
+          <IconTemplates />
+        </button>
+
+      <div className="rail-sep" role="separator" />
+
+      <button
+        type="button"
+        data-tool-rail
+        className={`rail-btn${activeTool === 'text' ? ' active' : ''}`}
+        title="Texte (T)"
+        aria-label={`Texte — raccourci T`}
+        aria-pressed={activeTool === 'text'}
+        onClick={() => { onArm('text'); setPopover(null); wasOpenRef.current = false; }}
+      >
+        <IconText />
+      </button>
+
+      <div className="rail-sep" role="separator" />
+
+      {/* Formes et lignes — popover rectangle / ellipse / losange (flèches/lignes : candidates ultérieures, hors v1). */}
+      <button
+          type="button"
+          data-tool-rail
+          ref={(node) => { railTriggerRefs.current.shapes = node; }}
+          className={`rail-btn${shapesActive ? ' active' : ''}`}
+          title="Formes et lignes"
+          aria-label="Formes — rectangle, ellipse, losange"
+          aria-expanded={popover === 'shapes'}
+          onClick={() => togglePopover('shapes')}
+        >
+          <IconShape />
+        </button>
+
+      {/* Cadre — entrée réservée epic-cadre : visible grisée « bientôt », inerte (REQ-12). */}
+      <div className="rail-sep" role="separator" />
+      <span title="Bientôt — cadres (epic-cadre)">
+        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Cadre — bientôt">
+          <IconFrame />
+        </button>
+      </span>
+
+      {/* Image — conserve le comportement IMG-1 existant (toggle du panneau de recherche) ; le drawer
+          droit 320 px est la story S7 / REQ-17. */}
+      <div className="rail-sep" role="separator" />
+      <button
+        type="button"
+        data-tool-rail
+        className={`rail-btn${imagePanelOpen ? ' active' : ''}`}
+        title="Image — rechercher dans la banque libre de droits"
+        aria-label="Rechercher une image (banque libre de droits)"
+        aria-expanded={imagePanelOpen}
+        onClick={onToggleImage}
+      >
+        <IconImage />
+      </button>
+
+      {/* Commentaire — réservé grisé « bientôt » tant qu'E03 n'est pas livré. */}
+      <div className="rail-sep" role="separator" />
+      <span title="Bientôt — commentaires (E03)">
+        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Commentaire — bientôt">
+          <IconComment />
+        </button>
+      </span>
+
+      {/* Segment bas détaché — Undo/Redo portés par E04 : visibles grisés « bientôt », inertes. */}
+      <div className="rail-sep rail-sep-bottom" role="separator" />
+      <span title="Bientôt — annuler (E04)">
+        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Annuler — bientôt">
+          <IconUndo />
+        </button>
+      </span>
+      <span title="Bientôt — rétablir (E04)">
+        <button type="button" data-tool-rail className="rail-btn rail-soon" disabled aria-label="Rétablir — bientôt">
+          <IconRedo />
+        </button>
+      </span>
+
+      {/* Popovers (Formes / Modèles) : ouverts à droite du segment, même mécanique que le menu ⋮ S3. */}
+      {popover && <div className="rail-popover-scrim" aria-hidden="true" onClick={() => closePopover()} />}
+      {popover === 'shapes' && (
+        <div className="pill-floating rail-popover" role="group" aria-label="Formes et lignes">
+          {shapeEntries.map(({ kind, label, icon: Icon }) => (
+            <button key={kind} type="button" data-tool-rail onClick={() => { onArm(kind); setPopover(null); wasOpenRef.current = false; }}>
+              <Icon /> {label}
+            </button>
+          ))}
+        </div>
+      )}
+      {popover === 'templates' && (
+        <div className="pill-floating rail-popover" role="group" aria-label="Modèles">
+          {/* Première carte du carrousel « Commencer de zéro » — même entrée que l'accueil E01. */}
+          <button type="button" data-tool-rail disabled={busy} onClick={() => void onCreateBlankBoard()}>
+            Créer un tableau vierge
+          </button>
+        </div>
+      )}
+    </div>
+  );
+}```
