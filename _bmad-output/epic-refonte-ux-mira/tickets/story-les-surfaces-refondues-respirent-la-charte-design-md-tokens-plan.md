---
title: 'Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes)'
type: feature
ticket: '1'
created: '2026-12-09'
status: built
baseline_revision: '92921a3'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/styles.css]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, INV-1

**Problem:** Les surfaces existantes de l'app sont habillées en couleurs Tailwind-slate hardcodées (topbar plate, cartes, barre d'actions) et le plan infini est rendu en pointillés — ni la charte DESIGN.md ni sa grille « fines lignes 1 px » ne sont appliquées. Ce socle visuel manque aux huit stories suivantes de l'épopée qui s'appuient sur des tokens CSS uniques et la primitive `pill-floating`.

**Approach:** Traduire les jetons `{colors.*}` / `{typography.*}` (+ rounded/spacing/elevation) de DESIGN.md en variables CSS dans `:root`, recharter le chrome existant avec ces seules variables, poser la classe `.pill-floating` pour les pièces flottantes, et transformer le fond pointillé du canvas en grille de fines lignes 1 px peinture seule.

## Boundaries & Constraints

**Always:** INV-1 — Moteur gelé : coordonnées monde et zoom molette au pointeur 25–400 % rigoureusement intacts (gestes gelés PRD/E01) ; la grille suit zoom/pan par peinture uniquement, jamais par re-layout.

**Never:** Ne pas toucher `app/web/src/viewport.ts`, le rendu GPU `.world`, les calculs `zoomAt`/clamp ni la logique drag/marquee — ce ticket est apparence pure ; ne pas rebâtir la forme du chrome (pilule titre top-left, tool-rail, drawer…) : stories S2–S9 de l'épopée ; ne pas câbler le thème sombre (story backlog `story-theme-sombre`) ; ne pas recharter la palette d'encre des éléments du board (`PALETTE` dans CanvasBoard.tsx — couleur de contenu, pas chrome).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Auth, accueil et board rendus | Ouvrir l'app, se connecter, ouvrir un board | Toutes les couleurs/typos viennent des variables `:root` ; zéro valeur hex hardcodée hors du bloc `:root` dans styles.css | Aucun attendu — une valeur hors jeton est rejetée en revue comme dérive |
| REQ-01 | Composants flottants rendus | Élément sélectionné (actionbar), toast d'erreur, compteur de sélection | Rayon `{rounded.xl}` 16 px et ombre douce `0 2px 12px rgba(26,27,30,.08)` homogènes via la primitive `.pill-floating`, surface blanche | Aucun attendu |
| REQ-02 | Canvas rendu puis zoom/pan | Zoom molette 25 % / 100 % / 400 %, pan Espace/bouton central | Grille en fines lignes 1 px, maille ~28 px monde suivant le viewport, jamais de points ; épaisseur de ligne constante quel que soit le scale | Aucun attendu |
| INV-1 | Gestes existants rejoués | Suite ZOM-1 / PAN-1 / marquee / drag des manual-tests.md | Comportement et tests inchangés (`npm test`, `npm run build` passent) | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- source des jetons : frontmatter `colors:` / `typography:` / `rounded:` / `spacing:`, composant `pill-floating`, section Elevation (ombre unique `0 2px 12px rgba(26,27,30,.08)`), Do's (« fines lignes 1 px »)
- `app/web/src/styles.css` -- feuille actuelle : ~30 valeurs hardcodées slate (`#0f172a`, `#f1f5f9`, `#cbd5e1`…), `.canvas-container` en radial-gradient pointillé `#94a3b8` (~L168), chrome à recharter (`.topbar`, `.card`, `.element-actionbar`, `.toast`, `.selection-count`, `.swatch`, `.board-list`, `.tab`, `.primary`, inputs)
- `app/web/src/views/CanvasBoard.tsx` -- L150–153 `applyViewport()` : peinture du fond (`backgroundSize = 28*scale px`, `backgroundPosition`) à préserver telle quelle ; commentaire « Fond pointillé » à réaligner. L16 `PALETTE` : encre d'éléments, hors périmètre chrome
- `app/web/src/viewport.ts` -- GELÉ (INV-1), lecture seule
- `app/docs/manual-tests.md` -- mentionne la « peinture du fond pointillé » (~L44) ; wording grille à aligner + check manuel grille 25/100/400 %
- `app/package.json` -- scripts `test`, `build`, `typecheck` (à exécuter depuis `app/`)

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/styles.css` -- ajouter le bloc `:root` reprenant fidèlement les jetons DESIGN.md (couleurs claires + variantes `-dark`, typo ui/ui-sm/greeting/board-title, rayons sm→full, espacements 1–6 + gutter-page, ombre pill), puis remplacer chaque couleur/typo hardcodée du chrome par ces variables -- REQ-01 : une seule source de vérité, diff revuable contre la charte
- [x] `app/web/src/styles.css` -- poser `.pill-floating` (background `{colors.surface-base}`, border 1px `{colors.line}`, radius var radius-xl, ombre elevation pill, padding spacing-2/3) et l'appliquer aux pièces flottantes existantes (`.element-actionbar`, `.toast`, `.selection-count`) -- primitive attendue par S2–S9
- [x] `app/web/src/styles.css` -- `.canvas-container` : fond blanc `{colors.surface-canvas}` + grille en deux couches `linear-gradient(... var(--color-grid-canvas) 1px, transparent 1px)` (stops de couleur fixes en px pour que l'épaisseur ne scale pas) ; conserver le pilotage JS de background-size/position inchangé -- REQ-02
- [x] `app/web/src/views/CanvasBoard.tsx` -- réaligner les commentaires « pointillé » → « grille lignes 1 px » ; aucune logique touchée -- préserver INV-1 sans diff fonctionnel
- [x] `app/docs/manual-tests.md` -- « fond pointillé » → « grille fines lignes 1 px », ajout du check visuel grille aux zooms 25/100/400 % -- preuve manuelle REQ-02

**Acceptance Criteria:**
- REQ-01: WHEN le CSS est inspecté, l'app shall ne contenir aucune valeur couleur ou typographie hardcodée hors des variables `:root` issues de DESIGN.md (grep hex = zéro hors bloc).
- REQ-01: WHEN une pièce flottante se rend, l'app shall utiliser la primitive `.pill-floating` (rayon 16 px, ombre douce unique) plutôt qu'un style ad hoc.
- REQ-02: WHILE zoom ou pan, la grille shall rester des lignes fines 1 px suivant zoom et décalage sans re-layout du document.

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session) ; contexte `DESIGN.md` et `styles.css` chargés avant édition.
- Jetons `-dark` définis dans `:root`, non consommés (story-theme-sombre). Typo : le body passe à `{typography.ui}` 14 px/1.45 — changement d'échelle assumé par la charte (« toute l'app »).
- Toast : matrice gelée exigeant pilule blanche + rayon xl sur les trois pièces flottantes → habillage primitif commun ; la variante rouge plein DESIGN.md des refus est renvoyée à S9 (états) — tracé en commentaire CSS.
- `.error` inline (auth/accueil) : texte danger seul, sans fond — aucun jeton de fond rouge doux n'existe dans la charte. `.primary:hover` slate supprimé (valeur hors jeton) ; pas de hover défini par DESIGN.md pour le bouton charbon.
- Marquee : tint intérieur via `color-mix(in srgb, var(--color-primary) 16%, transparent)` — dérivé du jeton primary, aucune couleur inventée (cible desktop moderne, cf. breakpoints DESIGN.md).
- Cartes aplaties (`.card`) : ombre retirée conformément à Elevation & Depth (« cartes aplaties »). Inputs passés au rayon `{rounded.sm}` 4 px.
- Vérifs : `npm test` 51/51 ✔ (dont les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, grep hex hors `:root` = zéro ✔.
- Audit matrice I/O : ligne INV-1 couverte automatiquement (viewport.test.ts exécuté et passé) ; lignes REQ-01/REQ-02 sans harnais DOM/CSS dans ce projet — couvertes par le grep CLI de Verification + les checks manuels ajoutés à `app/docs/manual-tests.md` (sections « Grille canvas » et « Charte DESIGN.md »). Pas de test automatisé ajouté : créer un harnais CSS dépasserait le périmètre d'une story à risque low.

## Plan Change Log

<!-- Append-only; populated by step-04 review loops. -->

## Review Triage Log

<!-- Append-only; populated by step-04 on every review pass. -->

### Passe quick — 2026-12-09 (lentille `quick` exécutée hors session via le prompt `.review-quick.md`, findings collés par le demandeur ; baseline `92921a3`)

- **F1 — Commande de vérification awk cassée (`## Verification`).** Verdict : `medium`. Reproduit tel quel : l'awk imprime les lignes 10–33 du bloc `:root` (la condition `r<=1` reste vraie pendant tout le bloc) et ne peut donc jamais produire la sortie vide attendue ; la preuve REQ-01 documentée était fausse en l'état, même si le résultat réel « zéro hex hors jeton » est vrai. Routé **patch** : commande remplacée par une plage `sed` + grep équivalente et vérifiée.
- **F2 — Aucun garde-fou automatique de la règle « zéro valeur hors jeton ».** Verdict : `false`. La matrice gelée REQ-01 place l'application de la règle en revue (« une valeur hors jeton est rejetée en revue comme dérive ») ; aucun harnais/CI n'est requis par l'intent pour une story à risque low (décision tracée en Implementation Notes), et le baseline `92921a3` n'avait pas davantage de lint CSS. La commande corrigée par F1 rend la vérification rejouable mécaniquement à chaque revue.
- **F3 — Grille adoucie aux scales fractionnaires / pendant le pan (`CanvasBoard.tsx` applyViewport).** Verdict : `low`. Comportement réel de la peinture CSS background à décalage sub-pixel, mais l'attendu gelé REQ-02 porte sur une *épaisseur* constante 1 px — satisfaite ; arrondir position/size est proscrit par la tâche « conserver le pilotage JS inchangé ». Routé **patch** documentaire : tolérance d'anti-aliasing tracée dans `app/docs/manual-tests.md` (section « Grille canvas »).
- **F4 — Focus clavier `{colors.primary}` porté par aucune règle.** Verdict : `low`. Pré-existant : le baseline `92921a3` ne contenait aucun sélecteur `:focus` non plus (outlines existants = sélection, text-input, image-hit) et le contour UA subsiste — pas de régression causée par ce change ; la story 9 (`tickets.toml`, « focus {colors.primary} partout », verify « Tab met le focus visible partout ») en possède la propriété. Routé **defer** (entrée consignée).
- **F5 — Anneau actif `.swatch` sans offset 2 px.** Verdict : `medium`. DESIGN.md `{components.swatch-palette}` spécifie `ring-active: '2px solid {colors.primary} (offset 2px)'` (L103) ; l'implémentation ne change que le `border-color` d'une bordure transparente — anneau plaqué, sans offset. Écart réel sur un composant re-charté par cette story (.swatch au Code Map), visible à chaque édition. Routé **patch** : anneau en `outline` + `outline-offset: 2px`, calqué sur le pattern déjà conforme de `.element.selected`.
- **F6 — Inter déclarée mais jamais chargée.** Verdict : `low`. Fidélité respectée : DESIGN.md L42 autorise explicitement « substitut libre ; police définitive au choix licence, à l'implémentation » et le stack du jeton est reproduit verbatim. Le mauvais rendu (repli system-ui) est réel mais toléré par la charte ; la décision de charger une police définitive ne relève d'aucune story. Routé **defer** (entrée consignée).
- **F7 — Hiérarchie effondrée sur `.auth-card h1` (14 px).** Verdict : `false`. `{typography.board-title}` EST 14 px / graisse 600 dans DESIGN.md (L53) : le titre auth est l'implémentation fidèle du jeton de titre, et le mapping est tracé en commentaire CSS (« graisse de titre board ({typography.board-title} 600) ») ainsi qu'en Implementation Notes. La platitude hiérarchique inhérente au jeton est une décision de la charte, pas un défaut de ce change.
- **F8 — Onglets inactifs quasi invisibles, sans hover.** Verdict : `low`. Le baseline peignait l'onglet en `#f8fafc` ; le rechartage passe en transparent sur page `#fbfaf8`, ne gardant qu'un filet `{colors.line}` très tiède — dégradation d'affordance causée par ce change (le lack de hover, lui, est pré-existant). Routé **patch** : une règle `.tab:not(.active):hover` en `{colors.surface-sunken}`, jeton existant conforme à la doctrine « hover doux » (DESIGN.md L126).
- **F9 — Erreurs passes du fond teinté au seul signal couleur.** Verdict : `low`. Réel et intentionnel : la charte n'a aucun jeton de fond rouge doux et le refus est tracé en Implementation Notes + commentaire CSS. Mais la « variante rouge plein des refus » renvoyée à S9 n'est reprise par aucune entrée de tickets.toml (S8/S9 couvrent skeletons, hors-ligne, 404, focus — pas l'habillage danger du toast). Routé **defer** pour que le rattrapage soit tracé.
- **F10 — Échelle d'espacements déclarée mais quasi non consommée.** Verdict : `low`. Le REQ-01 gelé ne contraint que couleurs + typos (satisfait) ; les littéraux px sont pré-existants et leur normalisation porte sur des dizaines de valeurs — pas un patch trivial, et la cohabitation variables/littéraux se tranchera naturellement au rechartage des composants en S2–S9. Routé **defer**.
- **F11 — `color-mix()` sans déclaration de repli (`.marquee`).** Verdict : `low`, rejeté. color-mix est supporté par tous les moteurs evergreen depuis 2023 ; le critère de vérification du ticket vise « Chrome existant » et la cible charte est le desktop moderne — le scénario moteur dépourvu n'est pas atteignable dans tout déploiement supporté, donc aucun mauvais résultat au lieu cité. Le correctif proposé (valeur rgba littérale de repli) violerait par ailleurs la règle REQ-01 zéro valeur hors jeton : ce n'est pas une correction directe.
- **F12 — Artefacts E02 (`walkthrough-e02*.md`) mélangés au changeset S1.** Verdict : `medium`. Fichiers untracked antérieurs à cette story (documents de revue E02) embarqués par le staging « untracked inclus » ; rien de cassant dans le code, mais la preuve d'acceptation S1 se retrouve mêlée à de la documentation périmée sur l'état du CSS. Routé **defer** : hygiène de commit à trancher (commit séparé des artefacts `_bmad-output`, ou gitignore des logs de walkthrough).

**Traitement :** 4 patches appliqués en direct (F1 commande de vérification corrigée, F3 note de tolérance dans manual-tests.md, F5 anneau swatch avec offset 2 px, F8 règle `.tab:not(.active):hover`) — pas de sous-agent de codage disponible dans cette session, comme noté en Implementation Notes. Aucun intent_gap / bad_plan → pas de boucle (`review_loop_iteration` inchangé). 4 entrées defer ajoutées à `_bmad-output/epic-cadre/deferred-work.md` (F4, F6, F9, F10) + F12. Rejoué ensuite : `npm test`, `npm run build`, et la commande de vérification corrigée.

## Design Notes

- Nommage des variables : kebab-case calqué sur la charte — `--color-surface-base`, `--color-grid-canvas`, `--radius-xl`, `--spacing-2`, `--font-ui`, `--shadow-pill`… Les jetons `-dark` sont définis dans `:root` dès maintenant (ils font partie des tokens DESIGN.md) mais aucun sélecteur sombre ne les consomme : le basculement appartient à `story-theme-sombre`.
- Grille 1 px non scalable : les color-stops des dégradés sont en pixels absolus (`var(--color-grid-canvas) 1px, transparent 1px`) alors que seul `background-size` scale via JS (28 × vp.scale). Exemple de rendu visé pour `.canvas-container` :

```css
background-color: var(--color-surface-canvas);
background-image:
  linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
  linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
```

- Rechartage en place : seules les valeurs changent (couleur de surface → blanc Miro, filets → `{colors.line}`, accent sombre slate → `{colors.primary}`/ink), jamais la structure ni le layout — les formes nouvelles viennent de S2–S9.
- L'ombre de pill est extraite en variable (`--shadow-pill`) pour que la primitive et toute future chrome partagent exactement l'élévation DESIGN.md (cartes/templates restent aplatis).

## Verification

**Commands:**
- `cd app && npm test` -- expected : tous les tests viewport/serveur passent, gestes inchangés (INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur
- `sed '/^:root/,/^}/d' app/web/src/styles.css | grep -nE '#[0-9a-fA-F]{3,8}' || echo 'OK — zéro hex hors bloc :root'` -- expected : « OK — zéro hex hors bloc :root » (aucun hex ne survit une fois le bloc `:root` retiré par la plage sed)

**Manual checks (if no CLI):**
- Ouvrir un board existant puis auth/accueil : chrome re-charté blanc chaud Miro-like, aucune teinte slate résiduelle.
- Zoom molette 25 % / 100 % / 400 % et pan Espace : grille en fines lignes 1 px suivant le viewport, épaisseur constante, aucun pointillé ; gestes ZOM-1/PAN-1 de `app/docs/manual-tests.md` rigoureusement inchangés.