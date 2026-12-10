---
title: 'La recherche d''image vit dans un drawer droit, IMG-1 conservé'
type: feature
ticket: '7'
created: '2026-12-10'
status: built
baseline_revision: '6021b4f252ac8a8346bcb7a2137aeae279a8d2fb'
route: full
route_source: auto
risk: low #layout/CSS + attributs composant uniquement ; logique IMG-1 et moteur canvas intacts, aucun travail serveur
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (Component Patterns « Panneau recherche images », Responsive & Platform)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md (Components — panneaux/pilules flottantes, tokens)
  - app/web/src/components/ImageSearchPanel.tsx
  - app/web/src/views/CanvasBoard.tsx
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-17 · OKR-2

**Problem:** Le panneau de recherche d'images (E02) est une colonne flex de 280 px qui écrase le canvas et traîne un habillage plat déconnecté du chrome Miro-like livré en S1–S6 ; rien ne prévoit son comportement sous 1280 px.

**Approach:** Le panneau devient un drawer flottant droit de 320 px qui chevauche le canvas sans le réduire (surface chartée DESIGN.md), piloté par le toggle Image existant de la tool-rail ; une media query < 1280 px le passe en overlay plein écran. La logique IMG-1 à l'intérieur (requête → Pixabay → clic = posage au centre du viewport visible avec jitter) n'est pas touchée.

## Boundaries & Constraints

**Always:** Le comportement IMG-1 est la règle liante : requête via `api.searchImages`, clic sur un résultat = posage au centre du viewport visible avec jitter (`placeImageHit`), message clair conservé sans clé API ou fournisseur en panne — le board n'est jamais modifié en cas d'échec. Le moteur canvas (`.world`, `viewport.ts`) et les gestes ZOM/PAN/marquee restent lecture seule pour cette story.

**Never:** Pas de changement de la logique de recherche/posage ni du serveur (`api.searchImages`, routes `/images` inchangés) ; ne pas retoucher le NavDrawer S2, la tool-rail S4 (au-delà du CSS d'ancrage du panneau), la barre d'actions S6 ni le widget zoom S5 ; < 1024 px non visé (table Responsive EXPERIENCE.md — dégradation consultative) ; pas d'ajout depuis URL ni upload (hors périmètre PRD, écarté par le companion).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-17 | Drawer droit ≥ 1280 px | Toggle Image de la rail → panneau ouvert | Drawer flottant droit 320 px chevauchant le canvas (canvas non réduit) ; ✕ ferme ; Échap le ferme via la cascade « une couche par appui » S4 | Aucun attendu |
| REQ-17 / Responsive | < 1280 px | Fenêtre passée sous 1280 puis panneau ouvert | Overlay plein écran couvrant le board (pas une colonne) ; fermeture identique (✕, Échap) | Aucun attendu |
| IMG-1 (REQ-17) | Clic sur un résultat | Recherche réussie, clic sur une vignette | Posage inchangé : image au centre du viewport visible avec jitter (`placeImageHit`), panneau ouvert conservé tel quel depuis E02 | Échec posage serveur : toast nommé existant, rien dans le drawer ne change |
| REQ-17 / ELN héritée | Fournisseur indisponible ou sans clé API | Recherche en échec | Message clair affiché dans le drawer tel qu'E02 ; board jamais modifié ; nouvelle recherche possible | Le message est le refus nommé — jamais d'échec muet |

**Décision d'intention (2026-12-10, demandeur : « conforme-toi au comportement de Miro ») :** drawer **léger non modal** — parité Miro : le canvas reste visible et navigable autour du panneau ouvert (zoom/pan/marquee possibles), aucun voile clic-hors ; la fermeture passe uniquement par ✕ ou Échap (cascade S4). Le Tab pouvant quitter le drawer vers le board est accepté pour cette v1 outil poste.

</frozen-after-approval>

## Code Map

- `app/web/src/components/ImageSearchPanel.tsx` -- panneau E02 à re-habiller : `<aside className="image-panel">` (80 lignes) ; logique interne (`search`, grille `.image-grid`/`.image-hit`, erreurs inline, `autoFocus`) À NE PAS TOUCHER — seul l'ancrage/habillage change ; ajouter l'attribut data d'exclusion F8 comme NavDrawer/rail ([data-nav-drawer], [data-tool-rail]).
- `app/web/src/views/CanvasBoard.tsx` -- montage `{imagePanelOpen && <ImageSearchPanel …>}` en dernier enfant de `.canvas-area` (après le conteneur canvas) ; toggle existant piloté par la rail (`onToggleImage`) et fermeture dans la cascade Échap S4 (« outil puis panneau, une couche par appui ») — conserver tels quels ; `placeImageHit` (jitter centre viewport via `containerRef`) inchangé : le drawer overlay ne modifie plus la largeur du conteneur, le cadrage IMG-1 devient même plus stable.
- `app/web/src/styles.css` -- `.image-panel` L810–824 (colonne flex 280 px à transformer en drawer absolu droit dans `.canvas-area` qui est déjà `position:relative`) ; liste d'exclusion F8 du habillage générique de boutons L206–211 (:not(...) chain — toute nouvelle pièce passe par un attribut data) ; primitives : `.pill-floating` (surface base + filet + rayon xl + ombre douce), z-index chrome 45/44 (rail S3/S4) < panneau < scrim/drawer nav S2 60+ ; media query existantes : aucune aujourd'hui — la breakpoint 1280 est la première.
- `app/web/src/components/NavDrawer.tsx` -- precedent drawer de l'app, NE PAS modifier : dialog modal confiné (S2), restitution du déclencheur, voile z-index 60+ ; sert de référence pour le choix d'interaction posé en Open Question.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L62 « Panneau recherche images » (drawer droit 320 px, IMG-1 conservé) ; table Responsive & Platform L95–103 (« 1024–1279 : panneau image en overlay plein écran plutôt que colonne », < 1024 hors vise).
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- Components « Panneau latéral » + pilules flottantes (rayon xl, ombre douce unique) : source de l'habillage du drawer.
- `app/docs/manual-tests.md` -- doctrine checks manuels S1–S6 ; ajouter la section S7 (drawer/overlay/breakpoints).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/components/ImageSearchPanel.tsx` -- ajouter l'attribut `data-image-drawer` à la racine `<aside>` et l'exclure du habillage générique via la liste F8 de styles.css ; logique interne strictement inchangée (search/grille/erreurs/autoFocus) -- REQ-17, precedent d'exclusion [data-nav-drawer]/[data-tool-rail]
- [x] `app/web/src/styles.css` -- transformer `.image-panel` en drawer flottant droit de 320 px : `position:absolute; top/right/bottom:0`, surface chartée (fond base, filet `{colors.line}`, rayon `{rounded.lg|xl}` selon DESIGN.md, ombre douce), z-index au-dessus du chrome flottant (≤ ~50) et sous la couche drawer nav S2 ; media query < 1280 px : `position:fixed; inset:0` overlay plein écran couvrant le board -- REQ-17 + table Responsive
- [x] `app/web/src/views/CanvasBoard.tsx` -- aucune mutation de logique attendue : vérifier que le montage en enfant de `.canvas-area` suffit avec l'ancrage absolu (pas de reflow du conteneur), que la cascade Échap S4 ferme bien le drawer et que `placeImageHit` cadre toujours le centre du viewport visible ; ajuster uniquement les commentaires de montage si le comportement diffère -- IMG-1 conservé
- [x] `app/docs/manual-tests.md` -- section S7 : DRAWER-1..DRAWER-4 (drawer ≥ 1280 chevauche sans réduire + ✕/Échap ; overlay < 1280 plein écran ; posage IMG-1 au centre viewport avec jitter, panneau ouvert conservé ; message clair sans clé API) + « Résultat attendu récapitulatif (S7) » -- doctrine checks manuels S1–S6

**Acceptance Criteria:**
- REQ-17: WHEN l'outil Image est armé ou la recherche ouverte, le drawer droit de 320 px s'affiche en overlay du canvas sans le réduire et passe en overlay plein écran sous 1280 px ; WHEN une vignette est cliquée, le posage IMG-1 (centre viewport + jitter) est inchangé.
- OKR-2: WHEN un membre cherche et pose une image depuis la rail, le geste tient dans l'outil re-charté sans retour à Miro.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Itération 0 — lens quick (session relectrice externe, inspection seule ; invite : ce dossier, `*.review-childprompt-quick.md`) : 4 constats.

1. **Toast de posage masqué sous l'overlay < 1280 px** → verdict `medium`, route `patch`. Vérifié : `.toast` (z-index 50) est monté avant `.canvas-area` ([CanvasBoard.tsx:958](../../../../app/web/src/views/CanvasBoard.tsx)), le panneau y est dernier enfant avec aussi z-index 50 — à z-index égal dans un même contexte d'empilement, le DOM tardif gagne ; en mode overlay opaque `position:fixed; inset:0`, l'échec de posage serveur (toast nommé attendu par la matrice IMG-1 et la doctrine ELN « jamais d'échec muet ») s'affiche derrière le panneau. Correction appliquée : `.image-panel` passe à z-index 48 — toujours au-dessus du chrome S3/S4/S5 (≤ 45), sous le toast (50) et la couche nav S2 (60+).
2. **L'overlay couvre tout le viewport, chrome compris** → verdict `false`. La table Responsive d'EXPERIENCE.md demande précisément « panneau image en overlay plein écran plutôt que colonne » : couvrir le viewport entier est la lettre de la spec, pas un dépassement ; les fermetures ✕/Échap restent disponibles et aucun contrôle n'est rendu inatteignable tant que le drawer est ouvert par conception (drawer non modal ≠ chrome accessible à travers). Rien à corriger.
3. **Commentaire S7 « aucune valeur hors jeton » contredit par 28 px / padding bruts** → verdict `low`, route `patch` (groupé avec 4 : mêmes racines — formulation auto-certifiante des commentaires S7). Vérifié : `.image-panel-close`/`.image-search-submit` portent bien des valeurs brutes hors échelle `{spacing.*}`, comme le précédent S2 `.nav-drawer-add` (32 px). Correction appliquée : reformulation du commentaire + note d'écart assumé « sous l'échelle », convention S2.
4. **`data-image-drawer=""` sur la racine `<aside>` est inerte ; commentaire du composant suggestif** → `low`, route `patch` (même groupe que 3). Vérifié : la chaîne F8 ne cible que `button:not(...)` — l'attribut racine n'a aucun effet sélecteur, mais il suit le plan (« à la racine <aside> ») et la symétrie ToolRail (marqueur de conteneur). Correction appliquée : commentaire du composant clarifié — l'exclusion est portée par les boutons ; la racine porte le marqueur de conteneur.

Itération 0 — aucune entrée intent_gap/bad_plan/defer ; deux patchs triviaux appliqués, vérification rejouée (npm test + build verts).

## Design Notes

- **Drawer non rétrécissant :** passer de flux-flex à `position:absolute` dans `.canvas-area` (déjà `position:relative`) libère la largeur du conteneur canvas — le centre « viewport visible » de IMG-1 devient même constant que le drawer soit ouvert ou non.
- **Breakpoint < 1024 px hors vise** (table Responsive) : l'overlay plein écran couvre déjà tout board ; aucune garantie supplémentaire en dessous, pas de media query additionnelle.
- **Échap = cascade existante S4** (une couche par appui : outil armé puis panneau image) — le drawer n'introduit PAS son propre écouteur clavier : la vérification « Échap ferme » reste satisfaite via la cascade board ; `autoFocus` sur l'input garantit que le premier Échap part bien du champ vers la cascade (les inputs ne consomment pas Échap nativement).
- **Non modal = aucun scrim, aucun confinement** (décision demandeur 2026-12-10 « même comportement que Miro ») : le composant garde sa forme `<aside>` simple sans voile ni piège Tab — le precedent NavDrawer S2 n'est cité que pour l'habillage, pas pour son comportement modal.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite complète verte inchangée (aucun pur touché par cette story)
- `cd app && npm run build` -- expected: typecheck + build web sans erreur