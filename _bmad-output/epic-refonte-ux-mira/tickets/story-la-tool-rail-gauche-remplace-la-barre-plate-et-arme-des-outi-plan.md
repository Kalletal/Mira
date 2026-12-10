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
- 2026-12-10 — Revue quick post-livraison, trois findings traités : **(F1)** codes d'épopées retirés des infobulles rail (`title="Bientôt — cadres/commentaires/annuler/rétablir"`, plus de `E03/E04/epic-cadre` dans le chrome) ; jumeau S3 non touché (hors périmètre, à arbitrer : `title="Bientôt — undo/redo (E04)"` du menu ⋮). **(F2)** clic-hors restitue désormais le focus au déclencheur (`closePopover(true)` sur le scrim + `e.currentTarget.focus()` à l'ouverture Modèles/Formes, pattern S3) — RAIL-5.3 de `manual-tests.md`, déjà conforme côté test manuel, devient vrai côté code ; aucune modif de doc requise. **(F3)** viewport court : occlusion rail→pilule **confirmée à l'exécution** (Playwright headless, board réel servi) — hauteur rail mesurée 449 px (pas ~490), seuil d'occlusion visuelle ≲ 543 px de haut, ☰ non cliquable ≤ ~510 px. Décision : `.tool-rail` passe `z-index: 45 → 44`, sous le chrome S3 — navigation critique protégée à toute taille (option A retenue avec preuve d'exécution). **Limite acceptée** (risque bas, fenêtre très inhabituelle) : sous ~520 px de haut, le segment Undo/Redo déborde hors écran par le bas ; entrées inertes « bientôt » de toute façon. Option B (`max-height` + scroll interne, nécessitant de remonter `.rail-popover` hors du conteneur clippé) tenue en candidat backlog si les viewports courts deviennent un cas d'usage. Vérifs post-correctif : typecheck ✔, 63/63 tests ✔, re-mesure Playwright à 470 px : ☰ de nouveau au premier plan.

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
- `cd app && npm run build` -- expected : typecheck + build web sans erreur