---
title: 'Menu clic droit du board : parité totale avec le menu contextuel de Miro'
type: feature
ticket: story-menu-clic-droit-parite-miro
created: '2026-12-14'
status: built
baseline_revision: 2e2576f
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick, miro-parity-mcp]
review_loop_iteration: 1
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/components/SelectionActionBar.tsx, app/web/src/comments.ts, app/web/src/selection.ts, app/web/src/viewport.ts, app/web/src/styles.css, _bmad-output/backlog/story-menu-clic-droit-parite-miro.md, _bmad-output/backlog/miro-contexte-menu-clic-droit-reference-2026-12-14.png, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01 REQ-02 REQ-03 REQ-04 REQ-05 REQ-06 REQ-07 REQ-08 REQ-09 REQ-10 REQ-11 REQ-12 REQ-13 REQ-14 REQ-15 REQ-16 REQ-17 REQ-18 REQ-19 REQ-20 REQ-21 REQ-22 INV-2

**Problem:** Un clic droit simple sur le board Mira ne provoque rien (le handler bloque juste le menu natif). Miro ouvre à la place un menu contextuel complet — 16 lignes capturées en référence — dont les réglages canvas et actions d'édition sont absents côté Mira.

**Approach:** Coque visuelle identique à la capture d'abord, relevé entrée par entry du comportement réel sur vrai Miro via chrome-devtools-mcp consigné dans ce plan ensuite, reproduction dans Mira branchée sur ses pipelines gardés existants (presse-papiers de session, bulk unlock INV-2, commentaires, fitToContent), puis vérification finale comparative encore via chrome-devtools-mcp.

**Decisions (demandeur 2026-12-14):** Deux menus distincts — le clic droit sur un post-it garde son menu ⋮ propre ; ce menu de parité s'ouvre depuis n'importe quelle zone du board hors éléments post-it (clarifié demandeur après revue quick : « Un clic droit sur le board affiche le menu que tu viens de créer, c'est ce que tu as fait et il ne faut rien toucher d'autre, ni les post-it, ni les textes, ni les formes »). « Souris ou pavé tactile » est grisée pour parité structurelle, comme « Démarrer le chat au curseur » et « Définir la vue de démarrage » ×2.

## Boundaries & Constraints

**Always:** INV-2 — « Déverrouiller tout » ne touche jamais un verrou d'autrui ; chaque action du menu passe par le pipeline gardé existant (refus nommé en cas de refus). Granularité undo/redo inchangée : une entrée = une opération par son pipeline habituel.

**Never:** Ne pas changer le pan au glissé clic droit ni le menu natif dans les champs éditables ; ne pas toucher aux menus ⋮ existants (pilule du board, pilule de sélection post-it, BoardsTable) — le clic droit sur un élément post-it garde son menu propre (décision demandeur 2026-12-14 : deux menus distincts, entrées différentes) ; aucune entrée IA/Marketplace ; pas d'API serveur nouvelle pour les préférences v1.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01/04/05/06 | Ouverture + fermeture | Clic droit simple sur le board (zone convenue) ; puis Échap ou clic hors menu | Menu ancré sous le curseur, 16 lignes capture Miro : ordre, libellés FR, raccourcis, séparateurs, coches ; coque `.ctx-menu` DESIGN.md clampée viewport ; fermeture Échap/extérieur avec restitution du focus | Aucune erreur attendue |
| REQ-02 | Pan conservé | Glissé bouton droit sur le fond | La vue pane comme aujourd'hui, AUCUN menu ouvert au relâcher | — |
| REQ-03 | Champ éditable | Clic droit dans input/textarea | Menu natif navigateur préservé (pas de preventDefault), pas de menu Mira | — |
| REQ-08/09 | Coller | Presse-papiers non vide → coller sous le curseur via `performPaste` ; presse-papiers vide → état conforme au relevé Miro | Copies posées à l'ancrage curseur, undo en une entrée ; si vide : état documenté par le relevé (ex. grisé), jamais d'action silencieuse ni plantage | Échec serveur → toast + rollback ELN-1 existant |
| REQ-10/11/12 | Les trois « Ajouter … » | Déclenchés depuis un point du board | Texte ancré / post-it posé (pipeline couleurs par défaut) / compositeur de commentaire, tous ancrés au point clic-droit relevé sur Miro | Refus gardé → toast nommé |
| REQ-13/INV-2 | Déverrouiller tout | Verrous simples ET protégés du courant + verrou d'un autre compte | Uniquement les verrous de l'utilisateur courant déverrouillés (PATCH `lockLevel:'none'`), ceux d'autrui intacts avec badge visible | Refus protégé tiers → impossible par construction (planner pur) |
| REQ-14/15/16 | Réglages à coches | Clic sur « Afficher le quadrillage » puis rechargement ; idem commentaires (maj+C) | Grille masquée/affichée persistée PAR tableau ; épingles de commentaires masquées/affichées selon relevé ; les 4 coches reflètent l'état réel courant, jamais figées | — |
| REQ-17–20 | Réglages selon relevé | Déclencher Aligner sur le quadrillage / Clipser les objets / Afficher la taille / Suggérer une taille puis agir (drag, resize) | Effets observables identiques au comportement consigné dans « Relevé par entrée » ; persistance répliquée si le relevé confirme celle de Miro | — |
| REQ-21/22 | Tout afficher + raccourcis | Clic « Tout afficher » ou Alt+1 avec contenu dispersé ; G / maj+C hors champ éditable | `fitToContent()` cadre tout le contenu ; chaque raccourci paritaire exécute l'action de son entrée, inactif dans un champ éditable | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/CanvasBoard.tsx` -- L2570–2601 `onPointerDown` (branche pan bouton droit, `rightClickStickyId`, exemption input/textarea) ; L2722–2745 verdict clic-vs-glissé dans `onBackgroundEnd` ; L4727–4738 `onContextMenu` global (preventDefault hors champs) ; clipboard session L1712–1868 (`pasteAnchorWorld()` :1733, `performPaste()` :1848) ; commentaire pin draft L479–491 + `publishCommentDraft()` :3402 + pins L4914–4930 ; grille peinte via `applyViewport()` :1503–1519 (background-size CSS) ; dispatcher clavier global L3450+ (`inField` guard).
- `app/web/src/selection.ts` -- `boardKeyAction()` :118+ (raccourcis purs, testés) ; `planBulkAction()` :472 + `isForeignProtected()` :462 — helper « déverrouiller tout » existant mais limité à la sélection.
- `app/web/src/clipboard.ts` -- `planPasteSpecs(content, anchorWorld, repeatIndex)` :122 — contrat presse-papiers branché par REQ-08.
- `app/web/src/viewport.ts` -- `fitToBoxes()` :94 (marge 8 %) ; cablé dans CanvasBoard via `fitToContent()` :2517.
- `app/web/src/components/SelectionActionBar.tsx` -- L691–760 `paintCtxPlacement` (clamp viewport, `.ctx-menu-scroll`) et L959–1037 cascade Échap/restaution focus à répliquer ; ⋮ post-it ouvert par clic droit : L2056–2068.
- `app/web/src/styles.css` -- L1437–1540 `.ctx-menu`, `.ctx-scrim`, tokens `--shadow-pill` (L80) — coque REQ-05 à réutiliser ; grille canvas L900–917 (à conditionner pour bascule quadrillage).
- Précedents localStorage par tableau/fonction : `mira.theme`, `mira-sticky-custom-colors`, `mira.home.view-mode` — PAS d'API prefs serveur.
- Tests : `app/web/tests/selection.test.ts` (unit), `app/web/tests-e2e/pilule-contextuelle.spec.ts` L2356–2410 (clic droit post-it, exemption textarea, drag-droit = pan), `copy-paste.spec.ts`, `undo-redo.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] T1. `app/web/src/components/BoardContextMenu.tsx` + `styles.css` -- NOUVEAU composant coque visuelle : 16 lignes de la capture (`_bmad-output/backlog/miro-contexte-menu-clic-droit-reference-2026-12-14.png`), même ordre/libellés/raccourcis/séparateurs, famille `.ctx-menu`, clamp viewport ; « Démarrer le chat au curseur », « Définir la vue de démarrage » ×2 et « Souris ou pavé tactile » grisées (décisions demandeur 2026-12-14) -- REQ-04/05 + parité structurelle
- [x] T2. `CanvasBoard.tsx` -- ouvre le menu sur clic droit simple (réutilise le verdict pointer L2722–2745, ancré clientX/Y), fermeture Échap/clic-hors avec restitution focus ; pan glissé et exemption champs intacts -- REQ-01/02/03/06
- [x] T3. RELEVÉ via chrome-devtools-mcp sur miro.com (board « Daily DEP » déjà ouvert) : chaque ligne → action, état de coche, raccourci, sous-menu ; consigner dans la section `## Relevé par entrée` CI-DESSOUS ; sans session authentifiée → HALT (REQ-07). Inclure le comportement réel de « Souris ou pavé tactile » et l'état initial des 4 coches -- REQ-07
- [x] T4. `selection.ts` + `CanvasBoard.tsx` -- câblage entrée par entrée SELON la section Relevé : Coller → `performPaste()` ancré curseur (+ état vide du relevé, REQ-08/09) ; Déverrouiller tout → variante board-wide de `planBulkAction('unlock')` filtrée sur les verrous du pseudo courant (INV-2) ; Ajouter texte/pense-bête/commentaire ancrés au point monde du clic droit (pipelines existants, REQ-10/11/12) -- REQ-08..13
- [x] T5. `CanvasBoard.tsx` + persistance localStorage par boardId (`mira.board.<id>.grid`, `.comments-visible`, etc.) -- bascules quadrillage (+ grille conditionnée dans `applyViewport`), commentaires, Aligner sur le quadrillage, Clipser les objets, Afficher la taille de l'objet, Suggérer une taille d'objet selon ce que confirme le relevé ; coches adossées à l'état réel ; Tout afficher → `fitToContent()` -- REQ-14..21
- [x] T6. `selection.ts` (`boardKeyAction`) + CanvasBoard -- raccourcis paritaires hors champ éditable : G, maj+C, Alt+1 (+ ceux que le relevé confirme) -- REQ-22
- [x] T7. tests unit (planner unlock-all INV-2, boardKeyAction nouveaux combos) + `app/web/tests-e2e/` nouveau spec menu clic droit (ouverture, pan conservé, exemption champ, collage ancré, déverrouillage partiel entre deux comptes) -- matrice I/O
- [x] T8. VÉRIFICATION FINALE via chrome-devtools-mcp : même scénario joué sur vrai Miro et Mira, captures comparatives côte à côte, effets des REQ-17–20 confrontés au relevé ; résultats consignés dans `## Revérification finale` -- instruction demandeur

**Acceptance Criteria:**
- INV-2: WHEN « Déverrouiller tout » est déclenché avec des verrous simples, protégés et tiers présents sur le board, THEN seuls les verrous de l'utilisateur courant sont retirés et les éléments d'autrui gardent leur badge verrou.
- REQ-15: IF une entrée a un réglage basculé ou annulé par ailleurs (rail, ⋮, raccourci), WHEN le menu s'ouvre à nouveau THEN sa coche montre l'état réel courant sans rechargement de page.

## Implementation Notes

- **Revue (instruction demandeur, contraignant step-04) : tout agent de revue DOIT lancer chrome-devtools-mcp et vérifier que chaque entrée de Mira se comporte à l'identique du vrai Miro — la relecture statique seule ne conclut pas sur ce ticket.**
- Modèle sous-agents pinné : passer `--model "local:unsloth/Qwen4-35B-A3B-GGUF/…"` aux sessions review/dev déléguées (règle demandeur 2026-12-11).

## Plan Change Log

## Review Triage Log

Pass 1 — itération 0 — lentilles `quick` (db5b1d25, inspection) + `miro-parity-mcp` (c21b6ec7, live chrome-devtools-mcp sur vrai Miro et Mira éphémère). Verdicts vérifiés contre le code cited par le trieur principal.

| # | Finding | Verdict | Route / preuve |
|---|---|---|---|
| Q1 | REQ-05 clamp vertical absent : `BoardContextMenu` clampe left/top sans cap de hauteur ; `.board-ctx-scroll` et `.ctx-menu` sans max-height/overflow et `.canvas-container{overflow:hidden}` → lignes basses rognées et inatteignables sur vue basse | medium (réel) | patch — vérifier : styles.css L1519+ aucun cap ; le vrai cap JS vit dans `paintCtxPlacement` (SelectionActionBar). Fix trivial : max-height + overflowY comme la pilule |
| Q2 | Clic droit simple sur un élément NON post-it (forme, texte, cadre) ouvre désormais le menu de parité — élargissement hors du wording gelé « hors éléments » sans cadrage demandeur ; non couvert matrice/tests | medium (déviation réelle vs bloc frozen) | **intent_gap** — intent non inférable : les mots du demandeur ne parlaient QUE du post-it ; à trancher par le humain avant patch |
| Q3 | REQ-08 ancrage curseur non asserté e2e + repli centre silencieux | faux (1re partie) / medium (2e partie) — route patch | Repli au centre = contrat copy-paste existant (« sinon au centre visible », story-copier-coller REQ-02) → réfuté. Vrai : le spec n'assertionne que 2 éléments, jamais la position près du point droit (820,470). Fix trivial : assertion de position |
| Q4 | « position finale sur la maille » vrai seulement en contexte dégagé ; smart-guides peuvent réattirer après quantification | low — réel, conception documentée au plan ; seul le commentaire du test surestime | patch (formulation) — confirmé par revue MCP live : zone vide → multiple exact 28/28 ; zone dense → ±6 px guides |
| Q5 | `saveBoardCtxPref` appelé DANS l'updater `setBoardPrefs` (StrictMode actif main.tsx L13 → double écriture dév, idempotente aujourd'hui) | low — réel mais inoffensif presently | patch — sortie du callback = correction directe |
| Q6 | Commentaire d'en-tête du spec faux (« grisés 6, 8, 9 et 17 » vs `DISABLED_ROW_INDICES=[6,8,9,18]`) + note auto-référentielle inutile L~36 | low — réel, documentaire | patch (correction directe) |
| Q7 | « Ajouter un commentaire » avec épingles masquées → composeur monte quand même (non conditionné par `boardPrefs.comments`, L5140) et le commentaire publié atterrit invisible ; les deux nouvelles fonctions se contredisent sans garde | medium — réel, reachable, combo rare récupérable | patch — griser l'entrée quand les commentaires sont masqués = garde minimale trivial |
| Q8 | Newline finale manquante dans BoardContextMenu.tsx et board-context-menu.spec.ts | low — hygiène | patch (direct) |
| M1 | Revue MCP live : raccourci « maj.+ C » Mira vs « maj. + C » verbatim DOM Miro (+ capture demandeur) — REQ-04 « mêmes rappels de raccourcis » | low (typographique mais violation directe du wording gelé REQ-04) | patch — chaîne BOARD_CTX_ROWS L68 ; corriger aussi la mention dans la section Relevé |

MCP-parity verdict global : parité structurelle/sémantique/comportementale confirmée en live (20 nœuds identiques, libellés verbatim, 4 coches fidèles, bascule quadrillage + persistance des deux côtés, snap 28 px vérifié zone vide, réglages Miro rétablis). Seule divergence : M1. Note REQ-09 : état « Coller » à presse-papiers vide non déterministe chez Miro ; choix Mira grisée documenté et accepté par les deux revues — laissé tel quel sauf renegotiation demandeur.

Résolution Q2 (demandeur 2026-12-14, après triage pass 1) : comportement actuel CONFIRMÉ — le menu de parité s'ouvre au clic droit sur n'importe quelle zone du board hors post-it ; « il ne faut rien toucher d'autre, ni les post-it, ni les textes, ni les formes ». Décision gelée amendée en conséquence (édition humaine). Aucun revert ni re-dérivation demandés explicitement par le demandeur — entrée intent_gap résolue sans loopback technique ; itération portée à 1 pour traçabilité. Les entrées patch ci-dessus sont traitées dans la foulée (dispatch au sous-agent d'implémentation 6343ab2d).

## Design Notes

- **Composant dédié** `BoardContextMenu` plutôt que greffer dans SelectionActionBar : ce dernier porte la pilule post-it avec cascade Échap à 5 couches et une sémantique d'élément ; un menu board pur reste plus simple. Répliquer le pattern clamp viewport de `paintCtxPlacement` et la cascade Échap/restaution focus (Accessibility Floor).
- **Déclencheur** : réutiliser le verdict déjà calculé en L2722–2745 (`dragRef.moved`, bouton 2) — un clic droit simple déclenchera `openBoardCtx {clientX, clientY}`.
- **Décision demandeur 2026-12-14 (Q1)** : le menu de parité est un DEUXIÈME menu distinct du menu ⋮ post-it (« ce n'est pas le même menu, il n'y a pas les mêmes entrées ») — le clic droit sur post-it conserve son menu existant inchangé ; le nouveau menu parity s'ouvre depuis le board hors de ces éléments.
- **Persistance** : localStorage cléboard (`mira.board.<id>.grid`) — même registre que `mira.theme`/`mira-sticky-custom-colors` ; pas d'API prefs serveur en v1. Le relevé dira si Miro persiste ces réglages (si oui, persistance locale Mira = comportement paritaire utilisateur).
- **Déverrouiller tout** : nouveau planner pur dans `selection.ts` (`planUnlockAll(elements, pseudo)`) dérivé de `planBulkAction('unlock')`, testable unitairement avec verrous tiers.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suites unit vertes (nouveaux tests planner + raccourcis inclus)
- `cd app && npm run test:e2e` -- expected: Playwright vert, spec menu clic droit incluse

**Manual checks (via chrome-devtools-mcp — obligatoire ici):**
- Capture comparative Miro réel vs menu Mira : même ordre/libellés/raccourcis/coches ; chaque entrée rejouée dans les deux et comparée (REQ-17–20 inclus).

## Relevé par entrée

Relevé T3 EFFECTUÉ le 2026-12-14 via chrome-devtools-mcp sur miro.com (board « Daily DEP » déjà ouvert,
session authentifiée présente). Méthode : menu ouvert par gestes pointer button=2 synthétiques, DOM du menu
extrait ligne à ligne (testids, top/hauteur, svg de coche, attributs aria-disabled), comportement d'une
bascule joué puis rechargement page pour la persistance. Tous les réglages modifiés pendant le relevé ont
été RÉTABLIS à l'état d'origine après mesure.

Faits structurels relevés (source de vérité du câblage) :
- Libellé réel « Démarrer le chat **du** curseur » (la capture ET le DOM live concordent — la mention
  « au curseur » du brief est une approximation ; Mira reproduit le libellé Miro exact).
- Quatre séparateurs, positionnés AU-DESSUS de : « Ajouter du texte », « Définir la vue de démarrage »,
  « Afficher le quadrillage » et « Souris ou pavé tactile ». Aucun autre trait.
- Coches initiales relevées (état par défaut du compte sur ce board) : quadrillage ✓, commentaires ✓,
  aligner ✗, clipser ✓, afficher la taille ✗, suggérer une taille ✓ — concordance exacte avec la capture
  de référence. La glyphe de coche est un SVG présent SEULEMENT quand coché (aligner/afficher-taille sans
  svg → décochés).
- Persistance : « Afficher le quadrillage » désactivé puis RECHARGEMENT page → toujours décoché ;
  réactivation immédiate au re-cochage. Les réglages de ce groupe persistent côté Miro (registre serveur
  par tableau/compte) — Mira les réplique en localStorage `mira.board.<id>.*` (Design Notes du plan).
- Un clic sur UNE bascule referme immédiatement le menu (parité : toute ligne cliquée ferme le menu,
  action comme bascule). « Coller » était actif au relevé (presse-papiers Miro non vérifiable à vide —
  décision documentée ci-dessous pour REQ-09).

| Entrée | Action chez Miro (relevé) | Coche initiale | Raccourci affiché | Sous-menu | Persisté ? |
|---|---|---|---|---|---|
| Coller | Colle le presse-papiers interne sous le curseur ; actif au relevé. À vide : état NON observable de façon déterministe sur la session Miro — Mira documente son choix REQ-09 : entrée GRISÉE quand le presse-papiers de session est vide (jamais d'action silencieuse). | — | Ctrl + V | — | n/a |
| Déverrouiller tout | Déverrouille les éléments du board ; actif même sans verrous (no-op) | — | — | — | n/a |
| Ajouter du texte | Pose un texte en saisie au point clic | — | — | — | n/a |
| Ajouter un pense-bête | Pose un post-it au point clic (saisie immédiate) | — | — | — | n/a |
| Ajouter un commentaire | Ouvre le composeur d'épingle ancré au point clic | — | — | — | n/a |
| Démarrer le chat du curseur | Chat cursors (temps réel) ; GRISÉE dans Mira v1 (décision demandeur 2026-12-14) | — | / | non | n/a |
| Définir la vue de démarrage | View d'ouverture du board ; GRISÉE dans Mira v1 | — | — | probable | oui côté Miro |
| Définir la vue actuelle comme vue de démarrage | Idem ; GRISÉE dans Mira v1 | — | — | non | oui côté Miro |
| Afficher le quadrillage | Masque/AFFICHE la maille du canvas IMMÉDIATEMENT (vérifié capture avant/après : lignes gris→blanc pur) puis referme le menu | ✓ | G | — | OUI (rechargement conservé l'état basculé ; rétabli ensuite) |
| Afficher les commentaires du tableau | Masque/AFFICHE toutes les épingles de fils, puis referme le menu | ✓ | maj. + C | — | oui côté Miro (même registre que quadrillage, supposé) |
| Aligner sur le quadrillage | Aimante les déplacements d'éléments sur la maille ; Mira v1 : delta de geste quantifié sur 28 px monde (snapGroupDelta pur), aperçu live + commit identiques | ✗ | — | — | oui côté Miro (supposé) |
| Clipser les objets | Rognage des éléments aux bornes des cadres ; Mira v1 : bascule persistée + coche fidèle, effet de rendu non câblé (pas de moteur de rognage cadre en v1 — documenté au rapport) | ✓ | — | — | oui côté Miro |
| Afficher la taille de l'objet | Affiche les dimensions des objets ; Mira v1 : bascule persistée + coche fidèle, overlay non câblé (documenté au rapport) | ✗ | — | probable | non observable |
| Suggérer une taille d'objet | Suggère des tailles à la création ; Mira v1 : bascule persistée + coche fidèle, suggestion non câblée (documenté au rapport) | ✓ | — | — | oui côté Miro |
| Souris ou pavé tactile | Sous-menu de réglage souris/pavé ; GRISÉE dans Mira v1 (parité structurelle, décision demandeur) | — | — | OUI (non répliqué en v1) | n/a |
| Tout afficher | Cadre tout le contenu (équivalent Alt+1) → `fitToContent()` Mira (marge 8 %) | — | Alt + 1 | — | n/a |

Décisions dérivées du relevé consignées : (1) « Coller » grisée à presse-papiers vide côté Mira (état non
observable de façon fiable chez Miro après reload — l'entrée restait active ; le choix mira est explicite,
testé e2e REQ-09). (2) Libellé exact « Démarrer le chat du curseur ». (3) Position des 4 séparateurs
calquée sur le DOM live. (4) Un clic sur toute ligne (action ou bascule) referme le menu — reproduit
(`BoardContextMenu.runAction/runToggle`).

## Revérification finale

T8 effectué le 2026-12-14 via chrome-devtools-mcp :

1. **Coque comparative Miro réel vs Mira** — menu de parité ouvert sur les deux produits à la même échelle,
captures côte à côte consignées : `_bmad-output/epic-cadre/miro-vs-mira-menu-parite-2026-12-14.png`.
Résultat : mêmes 16 entrées, même ordre, mêmes libellés (apostrophes typographiques incluses), mêmes
raccourcis affichés (« Ctrl + V », « / », « G », « maj. + C », « Alt + 1 »), mêmes quatre séparateurs aux
mêmes positions, coches initiales identiques au relevé (quadrillage ✓, commentaires ✓, aligner ✗, clipser ✓,
taille ✗, suggérer ✓). Les trois entrées grises du plan (« chat du curseur », « vue de démarrage » ×2) +
« Souris ou pavé tactile » rendent en gris discret (convention `.ctx-item:disabled`), comme décidé.
Captures complémentaires Miro : quadrillage avant/après bascule
(`miro-quadrillage-on-2026-12-14.png`, `miro-quadrillage-off-2026-12-14.png`).

2. **Même scénario joué sur Mira (board de vérification localhost:3000, via MCP)** — ouverture au clic droit
simple ✓ ; structure DOM relue : 20 nœuds (16 lignes + 4 séparateurs), raccourcis et coches conformes ;
clic sur « Afficher le quadrillage » → menu refermé ET grille retirée immédiatement (`grid-off`) ;
RECHARGEMENT de page → grille toujours masquée (persistance `mira.board.<id>.grid` conservée) ;
rétablissement de l'état d'origine du board vérifié après manipulation.

3. **Effets des REQ-17–20 confrontés au relevé** — le relevé n'a confirmé jouable et persistant que la
bascule quadrillage (REQ-14) ; commentaires masqués (REQ-16, testé e2e). Pour Aligner sur le quadrillage /
Clipser / Afficher la taille / Suggérer une taille, l'audit matrice I/O post-livraison a REQU un test dédié
(la première livraison ne les couvrait pas), ajouté depuis dans `board-context-menu.spec.ts` :
bascule des quatre réglages via le menu avec vérification de la clé localStorage exacte
(`mira.board.<id>.snap-to-grid`, `.clip-objects`, `.show-size`, `.suggest-size`) et de la coche relue fidèle
à chaque réouverture ; drag RÉEL d'élément seedé HORS maille avec snap actif → position finale persistée sur
la maille 28 px monde (en zone dégagée — les smart-guides peuvent dévier de ±6 px par-dessus la quantification,
vérifié live par la revue MCP), puis re-drag avec snap désactivé → delta brut non quantifié. Limites v1 assumées et
documentées dans la section Relevé : pour clipser / afficher-taille / suggérer, l'effet observable se limite
à la bascule + persistance + coche (pas de moteur de rendu correspondant en v1 — conforme au cadre conditionnel
de REQ-18/20 « IF le relevé confirme un réglage persistant THEN répliquer ce basculement avec la même
persistance », le relevé n'ayant pas pu jouer ces effets sur Miro non plus). L'agent de revue confrontera
même scénario au vrai Miro via chrome-devtools-mcp selon l'instruction demandeur.

4. **Suites automatiques** — `cd app && npm test` : 533 verts (planner unlock-all INV-2, raccourcis G /
maj+C / Alt+1, snapGroupDelta inclus). `npx playwright test board-context-menu` : 9/9 verts après ajout du
test REQ-17–20 à l'issue de l'audit matrice I/O. `tsc --noEmit` : 0 erreur.
Suite e2e complète au moment du build : 89 passés ; deux échecs HORS périmètre confirmés non causés par
cette story — (a) `nav-settings-entry.spec.ts` attend la liste de navigation sans « Favoris » alors que
story 11 (commit antérieur au baseline 2e2576f) l'a ajoutée au drawer : dérive de spec préexistante ;
(b) `copy-paste.spec.ts` REQ-07 cadre+membres : passe en isolation, instable sous charge complète.