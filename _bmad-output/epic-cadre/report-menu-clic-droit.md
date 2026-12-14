# Rapport de livraison — Menu clic droit du board : parité Miro

Ticket : `story-menu-clic-droit-parite-miro` · Plan : `_bmad-output/epic-cadre/plan-menu-clic-droit-parite-miro.md`
Date : 2026-12-14 · Baseline : `2e2576f` · Implémentation directe (pas de délégation du plan ; seul le relevé Miro a piloté les décisions, consignées dans le plan).

## Ce qui a été changé

### Fichiers créés

**`app/web/src/components/BoardContextMenu.tsx`** — nouveau composant dédié (Design Notes : distinct de SelectionActionBar, menu board pur) :
- Registre PUR des 16 entrées dans l'ordre exact relevé sur vrai Miro + capture demandeur, avec libellés FR verbatim, raccourcis affichés (« Ctrl + V », « / », « G », « maj. + C », « Alt + 1 ») et les **4 séparateurs** aux positions du DOM live (au-dessus de « Ajouter du texte », « Définir la vue de démarrage », « Afficher le quadrillage », « Souris ou pavé tactile »).
- Lignes grisées pour parité structurelle (décisions demandeur 2026-12-14) : « Démarrer le chat **du** curseur » (libellé Miro exact, corrigé vs capture/brief), « Définir la vue de démarrage », « Définir la vue actuelle comme vue de démarrage », « Souris ou pavé tactile ».
- Colonne de coche à slot fixe, glyphe ✓ bleu (`--color-primary`) seulement quand coché — rendu calqué sur la capture Miro.
- Coque `pill-floating ctx-menu` + nouvelles classes `.board-ctx*`, clamp viewport peint en mutation directe (réplique du pattern `paintCtxPlacement`).
- Fermeture REQ-06 : Échap en **phase capture** (`stopPropagation` → le dispatcher clavier global ne vide rien d'autre) et pointerdown extérieur via listener fenêtre — sans intercepter les gestes canvas (un droit glissé avec menu ouvert panne toujours).
- Parité relevée reproduite : un clic sur TOUTE ligne (action ou bascule) referme immédiatement le menu.

**`app/web/tests-e2e/board-context-menu.spec.ts`** — 8 tests e2e couvrant la matrice I/O du plan :
1. REQ-01/04/05 — ouverture au clic droit simple ; structure EXACTE (16 lignes + 4 séparateurs, ordre, libellés) ; raccourcis verbatim ; lignes grisées `disabled` ; clamp complet près des bords droit ET bas du conteneur.
2. REQ-06/15 — fermeture Échap puis clic extérieur ; coche « quadrillage » relue à l'état réel après bascule G (jamais figée).
3. REQ-02/03 — glissé bouton droit = pan avec transform modifié et AUCUN menu au relâcher ; clic droit dans un `<textarea>` d'édition → `contextmenu` non preventDefault (natif préservé), aucun menu Mira.
4. REQ-08/09 — « Coller » grisée presse-papiers vide, puis activée après Ctrl+C et collage sous le curseur via le pipeline session existant (original + copie persistés).
5. REQ-10..12 — les trois « Ajouter … » ancrés au point monde du clic droit (pense-bête posé et persisté, texte en saisie immédiate, compositeur de commentaire ouvert) ; seuls les éléments publiés comptent côté serveur.
6. REQ-14/21/22 — G masque la grille (classe `grid-off` + clé `mira.board.<id>.grid` = `'0'`) ; survit au reload ; G ré-affiche ; pan bouton central puis Alt+1 recadre tout le contenu (`fitToContent`).
7. REQ-15/16 — commentaires masqués via la bascule menu (fermeture immédiate, épingles disparaissent) et ré-affichés par Maj+C, coche fidèle à chaque ouverture ; fils serveur intacts.
8. REQ-13/INV-2 — « Déverrouiller tout » entre deux comptes : verrous du courant retirés (`none`), verrou protégé d'autrui intact avec son `lockedBy` et son badge, toast nommé citant le poseur tiers.

### Fichiers modifiés

**`app/web/src/selection.ts`**
- `planUnlockAll(elements, pseudo)` — planner PUR « Déverrouiller tout » board-wide : cible uniquement les verrous posés par l'utilisateur courant (simple OU protégé-soi), jamais ceux d'autrui (INV-2 par construction) ; note nommée des verrous tiers laissés intacts, émise seulement si un déverrouillage a lieu (calque ADV-2 de `runBulkAction`) ; no-op silencieux sans cible. Source structurelle minimale (pas de champ `type` exigé).
- `snapGroupDelta(unionStart, rawDx, rawDy, step)` + `CANVAS_GRID_STEP = 28` — quantification PURE du delta d'un geste pour caler le bord haut-gauche UNION sur la maille monde (REQ-17) ; delta unique préservé (sémantique EDGE-GROUP inchangée).
- `boardKeyAction` : trois nouvelles actions `'toggle-grid' | 'toggle-comments' | 'fit-all'` — G, Maj+C et Alt+1 hors champ éditable, sans Ctrl/Meta/Alt résiduel ; raccourcis navigateur/champs éditables intacts.

**`app/web/src/views/CanvasBoard.tsx`**
- Ouverture : clic droit SIMPLE (verdict pointer existant `!moved && ≤ seuil`, bouton 2) hors post-it → menu ancré sous le curseur, point monde mémorisé ; **le clic droit sur un post-it garde son menu ⋮ inchangé** (deux menus distincts — décision demandeur). Glissé droit = pan intact ; exemption input/textarea intacte.
- Fermeture avec restitution du focus mémorisé (`closeBoardContextMenu`).
- Câblage entrées, UNIQUEMENT via les pipelines gardés existants :
  - Coller → `performPaste()` (ancre curseur existante) — grisée si presse-papiers de session vide ;
  - Déverrouiller tout → nouveau `performUnlockAllBoardWide()` (`planUnlockAll` + réservation E03/S1 + PATCH séquentiel « premier refus → arrêt » via `commitBulkAction`, refus nommé toasté, hors pile undo comme `runBulkAction('unlock')`) ;
  - Ajouter du texte/pense-bête/commentaire → `placeTextAt` / `placeStickyAt(STICKY_DEFAULT_FILL)` / `setCommentDraft` ancrés au point monde.
- Réglages persistés PAR tableau en localStorage : clés `mira.board.<id>.grid`, `.comments-visible`, `.snap-to-grid`, `.clip-objects`, `.show-size`, `.suggest-size` (valeurs initiales = relevé Miro : ✓ ✓ ✗ ✓ ✗ ✓) ; pas d'API serveur (décision demandeur).
- Effets observables : quadrillage → classe CSS `grid-off` sur `.canvas-container` (image de fond retirée, applyViewport inchangé) ; commentaires → épingles rendues conditionnellement ; Aligner sur le quadrillage → delta quantifié 28 px monde injecté AVANT l'aimantation smart-guides dans `onElementPointerMove` (aperçu live, broadcast WS et commit suivent sans toucher au moteur) ; Tout afficher → `fitToContent()`.
- Dispatcher clavier : cas `toggle-grid`, `toggle-comments`, `fit-all`.

**`app/web/src/styles.css`** — `.canvas-container.grid-off { background-image: none }` et coque `.board-ctx*` (conteneur défilant, séparateur 1 px `{colors.line}`, colonne de coche), tokens existants uniquement.

**`_bmad-output/epic-cadre/plan-menu-clic-droit-parite-miro.md`** — sections `## Relevé par entrée` (résultat réel T3, tableau complet + décisions dérivées) et `## Revérification finale` (T8) complétées ; tâches T1–T8 cochées.

### Preuves consignées
- `_bmad-output/epic-cadre/miro-vs-mira-menu-parite-2026-12-14.png` — captures côte à côte Miro réel / Mira (menu ouvert).
- `_bmad-output/epic-cadre/miro-quadrillage-on-2026-12-14.png`, `miro-quadrillage-off-2026-12-14.png` — bascule quadrillage sur vrai Miro avant/après.

## Comment ça a été vérifié (résultats exacts)

| Commande | Résultat |
|---|---|
| `cd app && npx tsc --noEmit` | **0 erreur** (exit 0) |
| `cd app && npm test` | **533 pass / 0 fail** — dont les nouveaux tests unit : planUnlockAll (INV-2), boardKeyAction G/Maj+C/Alt+1, snapGroupDelta |
| `cd app && npx playwright test board-context-menu` | **8 passés / 0 échoué** (~3 s + build) |
| `cd app && npm run test:e2e` (suite complète) | **89 passés / 2 échoués — les deux HORS périmètre, non causés par cette story** : (a) `nav-settings-entry.spec.ts` attend la navigation sans « Favoris » alors que le commit 9530c13 (story 11, antérieur au baseline 2e2576f) l'a ajoutée — dérive de spec préexistante, reproduisible sans mon diff ; (b) `copy-paste.spec.ts` REQ-07 cadre+membres : passe en isolation (9 passés sur la relance ciblée), instable sous charge complète |

Vérifications manuelles via **chrome-devtools-mcp** (obligation du plan, faites par l'implémenteur) :
- **T3 relevé sur vrai Miro** (board « Daily DEP », session authentifiée présente) : DOM du menu extrait ligne à ligne (testids, positions, svg de coche, aria-disabled) ; bascule quadrillage jouée et vérifiée par captures avant/après (lignes grises → blanc pur) ; persistance confirmée après rechargement de page ; **tous les réglages modifiés rétablis à l'état dorigine du board utilisateur** ensuite.
- **T8 sur Mira réel** (localhost:3000, bundle reconstruit) : ouverture au clic droit simple ✓ ; structure DOM relue = 20 nœuds conformes au relevé ; clic sur « Afficher le quadrillage » → menu refermé ET grille retirée immédiatement ; reload → persistance conservée ; état du board rétabli (`localStorage` remis à `'1'`, vérifié) ; capture comparative côte à côte produite.

## Ce qui reste incomplet ou risqué

- **Effets v1 non câblés (documenté dans le plan, section Relevé)** : « Clipser les objets », « Afficher la taille de l'objet » et « Suggérer une taille d'objet » basculent, se cochent fidèlement et persistent par tableau, mais sans effet canvas observable (pas de moteur de rognage aux cadres ni d'overlay de dimensions en v1). Le relevé Miro n'a confirmé de façon jouable que la persistance du quadrillage ; les autres sont supposées via le même registre produit.
- **Presse-papiers vide chez Miro** : état non déterministe à observer sur leur session (entrée restée active après reload) ; Mira documente son choix explicite — « Coller » grisée — conforme REQ-09, testé e2e. Le relevé agent de revue devra trancher si cette divergence d'état vide est acceptable.
- **Snap-to-grid v1** : le delta du geste entier est quantifié (groupe se déplace par pas de 28 px monde) — un alignement absolut élément-par-élément n'est pas implémenté ; comportement documenté dans le plan.
- **Instruction revue contraignante non épuisée** : l'agent de revue DOIT relancer chrome-devtools-mcp et confronter chaque entrée au vrai Miro (relecture statique insuffisante). Ma propre vérification T8 est faite mais par l'implémenteur — elle ne la remplace pas.
- **Dérive préexistante hors périmètre** : `nav-settings-entry.spec.ts` restera rouge tant que la story 11 (ou un ticket dédié) n'aura pas mis à jour sa liste de navigation attendue (« Favoris »). Je ne l'ai volontairement pas touchée.
- **Alt+1 vs AltGr** : sur claviers FR, AltGr porte `altKey` ; seul « 1 » exact est détourné — risque résiduel minime documenté dans le code.
- Rien de superflu en cours : serveur Playwright écarté à l'arrêt ; seul le serveur dev :3000 (préexistant, démarré avant cette session) tourne encore ; artefacts temporaires supprimés.

---

## Addendum — audit matrice I/O post-livraison (même jour)

Constat d'audit exact : la première livraison n'avait AUCUN test e2e des quatre entrées du groupe réglages
(Aligner sur le quadrillage, Clipser les objets, Afficher la taille de l'objet, Suggérer une taille d'objet),
alors que la section T8 du plan prétendait qu'elles étaient « couvertes par les tests e2e ».

Corrections apportées :
1. **Test dédié ajouté** dans `board-context-menu.spec.ts` (`REQ-17..20`) : bascule des quatre réglages un à
   un via le menu ; vérification de la clé localStorage EXACTE du plan par basculement
   (`mira.board.<id>.snap-to-grid`, `.clip-objects`, `.show-size`, `.suggest-size`, valeurs '0'/'1') ; coche
   relue fidèle (inversée) à chaque réouverture + état courant final des quatre assertions groupées ;
   drag RÉEL d'une forme seedée HORS maille avec snap actif → position finale persistée sur la maille 28 px
   monde (en zone dégagée ; les smart-guides peuvent dévier de ±6 px par-dessus la quantification) ; snap
   désactivé via le menu puis re-drag au delta impair → position non quantifiée (delta brut).
2. **Section « Revérification finale » du plan corrigée** : plus aucune affirmation de couverture aveugle —
   elle décrit désormais précisément ce que le test couvre et rappelle la limite v1 (clipser/taille/suggérer :
   bascule + persistance + coche, sans moteur de rendu correspondant).
3. **Suites relancées jusqu'au vert** : `tsc --noEmit` 0 erreur ·
   `npx playwright test board-context-menu` → **9 passés / 0 échoué** · `npm test` → **533 passés / 0 échoué**.

Bloc `<frozen-after-approval>` du plan : non touché. Aucun commit créé (changements laissés non commités,
conformément à la consigne).