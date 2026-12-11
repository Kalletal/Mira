---
title: 'Le thème sombre est disponible et mémorisé, calqué sur Miro'
type: feature
ticket: story-theme-sombre
created: 2026-12-11
status: built
baseline_revision: 1aaf82c879d0e37baaea220e54f97b2b99662298
route: full
route_source: auto
risk: low # story risk = low ; investigation : jetons -dark déjà posés, encre des éléments indépendante des tokens chrome, aucune donnée/route touchée
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/backlog/story-theme-sombre.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md # Colors — jetons -dark (L31-40) + « Thème sombre » L160
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md # Information Architecture — menu ⋮ → Préférences (L35)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05

Bascule Clair / Sombre pour toute la chrome, calquée sur le thème dark de Miro : surfaces gris-noyeux, jamais noir pur ; bleu d'action et jaune de marque constants. On rebranche les couleurs existantes vers les jetons `-dark` déjà posés dans `styles.css` — le moteur canvas n'est pas touché (la grille est peinte en CSS pur à partir des tokens).

- REQ-01 — Entrée Préférences : WHEN l'utilisateur ouvre le menu ⋮ du board, THEN la chrome shall proposer Préférences avec un choix de thème Clair / Sombre.
- REQ-02 — Défaut clair : WHEN aucune préférence n'existe encore pour l'utilisateur, THEN l'app shall démarrer en thème Clair.
- REQ-03 — Bascule complète : WHEN l'utilisateur choisit Sombre, THEN toute la chrome shall basculer sur les tokens `-dark` de DESIGN.md : surfaces, filets, grille canvas, badges, toasts inclus.
- REQ-04 — Contenu épargné : WHILE le thème sombre est actif, THEN les couleurs d'encre des éléments du board shall rester inchangées (palette texte/formes = contenu, pas chrome).
- REQ-05 — Préférence mémorisée : WHEN l'utilisateur revient à une visite suivante, THEN l'app shall appliquer son dernier choix de thème.

## Boundaries & Constraints

**Always:**
- Les couleurs d'encre des éléments du board restent constantes à travers les deux thèmes (palette `SelectionActionBar.PALETTE`, défauts `' #1f2328'` dans CanvasBoard) — contenu, pas chrome.
- `{colors.primary}` (#4262ff) et `{colors.brand-yellow}` (#ffd302) inchangés sous les deux thèmes ; pas de `-dark` pour ces jetons.
- Zoom et coordonnées monde gelés (aucune touche à viewport.ts / applyViewport au-delà de rien).

**Never:**
- Les autres réglages du menu Préférences d'EXPERIENCE.md (grille visible/cachée, densité) — parkés hors de cette story (non-goal v1 explicite).
- Pas de `prefers-color-scheme` automatique : la bascule est un choix utilisateur, défaut Clair (REQ-02).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / Condition | Expected Output / Behavior | Error Handling |
|----|----------|-------------------|----------------------------|----------------|
| REQ-01/REQ-03 | Bascule Sombre depuis ⋮ → Préférences sur un board ouvert | Clic « Sombre » | Chrome entière en jetons `-dark` : surfaces gris-noyeux, grille `--color-grid-canvas-dark`, badges/toasts/popovers lisibles ; application immédiate + mémorisation | Aucune erreur attendue |
| REQ-04 | Board avec éléments colorés, bascule vers Sombre puis Clair | Encre des éléments avant/après | Pixels d'encre strictement identiques — palette éléments en hex codé en dur dans les TSX, jamais lue depuis les tokens chrome | N/A |
| REQ-02 | Première visite, aucune préférence stockée | Chargement de l'app | Démarrage en thème Clair (pas d'attribut `data-theme` ou `light`) | Valeur stockée invalide/corrompue → repli Clair sans crash |
| REQ-05 | Choix Sombre puis rechargement complet, visite suivante | Rechargement (accueil ET board) | Thème Sombre reappliqué au chargement, avant toute interaction (pas de flash clair prolongé) | Stockage indisponible (localStorage bloqué) → thème de la session courante, pas d'erreur visible |

</frozen-after-approval>

## Code Map

- `app/web/src/styles.css` -- unique source des couleurs. `:root` L8–67 : jetons chrome clairs L10–17, marque L20–25 (primary/brand-yellow — jamais de variante dark), **jetons `-dark` déjà posés L28–35 mais consommés par aucun sélecteur** ; commentaire L4–7 et L27 renvoient à cette story. Grille canvas en CSS pur : `.canvas-container` L536–549 (dégradés `linear-gradient` sur `var(--color-surface-canvas)` + `var(--color-grid-canvas)`, size 28px), mini-grille partageant la recette `.template-preview/.tile-thumb` L333–343. Aucun autre hex hors fallback curseur distant L1064 et l'ombre `--shadow-pill` L66 → changer de thème = surcharger les variables suffit.
- `app/web/src/views/CanvasBoard.tsx` -- pilule du board + menu ⋮ : `<header className="board-chrome">` L1759, popover `.board-menu` L1819–1831 avec **Renommer** actif et **« Préférences » désactivé (`title="Bientôt — thème clair/sombre"`, L1825)** — l'entrée à activer. État menu L460–522 (`boardMenuOpen`), scrim clic-dehors, confinement clavier. Défauts d'encre éléments en dur : texte L2166, forme L2210, losange L2220 (REQ-04 — ne pas toucher).
- `app/web/src/components/SelectionActionBar.tsx` -- `PALETTE` hex en dur L42 (encre des éléments) — indépendante du thème, à laisser intacte.
- `app/web/src/main.tsx` -- point d'entrée SPA (`import './styles.css'` L4) ; c'est ici qu'on applique la préférence stockée avant le premier rendu (REQ-05 sans flash).
- Persistance existante : localStorage `mira.home.view-mode` dans `views/HomeView.tsx` (const L19, lecture gardée try/catch L24–30) — précédent à suivre pour la clé de thème.
- Harnais de tests : `npm test` = `node --import tsx --test server/tests/*.test.ts web/tests/*.test.ts` ; pattern pur existant `web/tests/viewport.test.ts` (fonctions pures + asserts). Un module `theme.ts` testable s'y branche sans DOM.
- Build : esbuild (`app/scripts/build-web.mjs`) bundle CSS+JS dans `dist/web/`, servi par `server/index.ts` — aucune mécanique de thème au build, tout est runtime.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/styles.css` -- ajouter un bloc `[data-theme='dark']` surchargeant les 8 jetons vers leurs variantes `-dark` posées (surface-base/canvas/page/sunken, ink→ink-on-dark, line, grid-canvas, badge-soft-bg) + une variante dérivée pour le texte secondaire (`--color-ink-muted` éclairci — DESIGN.md n'en spécifie pas de `-dark`, dévation notée en Design Notes) ; mettre à jour les commentaires L4–7/L27 qui renvoient à cette story -- REQ-03 : la chrome entière suit les variables, grille incluse sans toucher au moteur canvas
- [x] `app/web/src/theme.ts` (nouveau) -- module pur testable : type `Theme = 'light' | 'dark'`, clé `mira.theme`, lecture/écriture du stockage injecté et gardée try/catch, repli Clair sur valeur absente/invalide, application de l'attribut `data-theme` sur `<html>` -- REQ-02/REQ-05
- [x] `app/web/src/main.tsx` -- appliquer le thème stocké avant le premier rendu (import du module theme) -- REQ-05 : pas de flash clair au rechargement, accueil ET board couverts
- [x] `app/web/src/views/CanvasBoard.tsx` -- activer l'entrée Préférences (retirer disabled/title « bientôt », L1825) ; afficher dans le menu un choix Clair / Sombre (section à options avec état actif), clic = application immédiate + mémorisation via theme.ts, sans fermer brutalement la lecture en cours -- REQ-01/REQ-03
- [x] `app/web/tests/theme.test.ts` (nouveau) -- tests node:test sur le module pur : défaut Clair sans stockage, aller-retour Sombre→relecture, valeur invalide → Clair, stockage qui lève → pas de crash et repli Clair -- REQ-02/REQ-05 (+ edge cases de la matrice I/O)

**Acceptance Criteria:**
- REQ-01: WHEN on ouvre le menu ⋮ d'un board THEN il propose une entrée Préférences fonctionnelle offrant un choix Clair / Sombre (plus aucun « bientôt » sur cette entrée).
- REQ-02: WHEN aucune préférence n'est stockée THEN l'app démarre en thème Clair ; WHEN la valeur stockée est invalide ou le stockage indisponible THEN elle démarre quand même en Clair sans erreur visible.
- REQ-03: WHEN on choisit Sombre THEN chrome, filets, grille canvas, badges et toasts passent sur les jetons `-dark` (gris-noyeux, jamais noir pur) ; primary et brand-yellow inchangés.
- REQ-04: WHILE le thème sombre est actif THEN la palette d'encre des éléments (`SelectionActionBar.PALETTE`, défauts de rendu CanvasBoard) reste strictement identique — vérifié par relecture du diff : aucune de ces constantes n'est modifiée.
- REQ-05: WHEN on recharge l'app après avoir choisi Sombre THEN le thème sombre est appliqué dès le chargement, sur l'accueil comme sur un board ; WHEN on choisit Clair THEN retour au clair propre.

## Implementation Notes

- Implémentation directe (pas de sous-agent rédacteur dans cet harnais ; agentic_find est un agent de recherche sans écriture).
- Base : branche `bionic/story-theme-sombre` depuis `origin/main` (1aaf82c) — la commit locale non poussée b8f57f8 (redimensionnement, présente sur main local et embarquée dans la PR #3 du renommage) n'est PAS dans cette branche ; les numéros de ligne de la Code Map provenaient d'un arbre la contenant.
- Inversion auto-cohérente confirmée : boutons charbon / onglets appairent `background: var(--color-ink)` + `color: var(--color-surface-base)` → l'inversion globale des jetons les retourne proprement. Une exception corrigée : `.toast.error` (rouge plein) garde un texte clair via `[data-theme='dark'] .toast.error { color: var(--color-ink-on-dark) }`.
- Anti-flash REQ-05 : script inline 1 ligne dans le `<head>` de index.html posant `data-theme` avant le premier paint (les modules différés laisseraient un flash clair brut) ; la clé est dupliquée en littéral avec commentaire miroir vers THEME_STORAGE_KEY — compromis accepté, sinon flash visible au rechargement.
- État React du menu : initialisé via `storedTheme()` (relecture du stockage gardé, même source que initTheme), appliqué/mémorisé par chooseTheme → pas de duplication de clé côté UI.
- Matrice I/O — audit : lignes REQ-02/REQ-05 + edge stockage couvertes et passées (web/tests/theme.test.ts, 5 cas) ; lignes REQ-01/REQ-03/REQ-04 sont visuelles — la story elle-même les définit en « test manuel + screenshots », complémentaire du grep PALETTE inchangé (REQ-04) dans ## Verification. Aucune expectation de matrice modifiée.
- Vérifications exécutées : build SUCCESS, `npm test` 164/164 passés, palette PALETTE intacte.
- Patch post-revue bmad-review complète (3 lentilles, demande utilisateur) : `prefsOpen` réinitialisé dans `closeBoardMenu()` + chemin drawer ☰ (état fuyant latent) ; test de liaison clé ↔ script anti-flash index.html dans theme.test.ts. Différé (volontaire) : synchro inter-onglets du thème (non requis v1), hash d'assets build (pré-existant, hors story). Vérifs post-patch : build SUCCESS, `npm test` 165/165.

## Plan Change Log

## Review Triage Log

Passe quick (relecteur unique, sans contexte) — 5 constatations :
- styles.css L26 commentaire périmé (« jetons -dark posés, non consommés ») alors que la tâche du plan l'exigeait — **low** : dérive documentaire réelle ; corrigée in-place (patch direct).
- `.bell-badge` : fond danger + texte surface-base → gris-noyeau sur rouge en sombre (~3.4:1), régression REQ-03 non couverte par l'exception toast — **medium** : vérifié aux lignes citées ; patché via le groupe de sélecteurs du bloc sombre.
- `.comment-pin-count` et `.edit-ring-name` : même motif sur remplissages primary (texte ~10/12 px gris-noyeau sur #4262ff) — **medium** (même racine que bell-badge : remplissages invariants rouge/bleu dont le foreground surface-base ne s'inverse pas) ; patché dans la même règle, inventaire complet des paires fait au-delà du diff.
- theme.ts et theme.test.ts sans newline final — **low** : correction directe (1 caractère).
- Note hors périmètre « grille 24 px vs 28 px DESIGN.md » (styles.css L368) — **false** : L368 est la mini-grille des aperçus `.template-preview`/`.tile-thumb`, volontairement 24 px ; la grille canvas principale est L570 en 28 px, écrasée à l'exécution par applyViewport (commentaire du code). Aucune action.

Vérifications post-patch : build SUCCESS, `npm test` 164/164 passés.

## Design Notes

- **Mécanisme** : attribut `data-theme="dark"` posé sur `<html>` ; un unique bloc `[data-theme='dark']` dans styles.css surcharge les variables du `:root`. Clair = défaut (pas d'attribut), conforme à REQ-02 et à l'absence de `prefers-color-scheme` demandé. La grille canvas étant peinte en CSS via les tokens, le moteur canvas n'est pas touché.
- **Préférences v1** : la section options Clair / Sombre s'affiche dans le popover ⋮ existant (pas de modal — le non-goal « autres réglages » du menu doit rester léger ; deux boutons segmentés avec état actif suffisent, microcopy française factuelle selon Voice and Tone).
- **Texte secondaire sombre** : DESIGN.md ne définit pas `-dark` pour `ink-muted`. Dérivation retenue dans le bloc dark uniquement (gris plus clair que #6b7280, lisible sur #1b1c1e/#16171a) — commentaire « dérivé, hors DESIGN.md » en tête du bloc ; jamais inventer de `-dark` pour primary/brand-yellow.
- **Persistance** : localStorage `mira.theme`, gardée try/catch comme le précédent `mira.home.view-mode`. Préférence par navigateur (pas par compte serveur) — aligné sur l'existant, hors périmètre story.

## Verification

**Commands:**
- `cd app && npm run build` -- expected: typecheck + bundle SUCCESS
- `cd app && npm test` -- expected: 167+ tests passés (dont les nouveaux theme.test.ts)
- `grep -n "PALETTE" app/web/src/components/SelectionActionBar.tsx` -- expected: palette hex inchangée vs baseline (REQ-04)

**Manual checks (if no CLI):**
- Ouvrir un board avec éléments colorés → ⋮ → Préférences → Sombre : chrome gris-noyeux complète, grille feutrée, popovers/badges/toasts lisibles ; encre des éléments identique. Recharger l'app : sombre tenu dès le chargement (accueil ET `#/board/{id}`). Retour Clair propre après bascule inverse.