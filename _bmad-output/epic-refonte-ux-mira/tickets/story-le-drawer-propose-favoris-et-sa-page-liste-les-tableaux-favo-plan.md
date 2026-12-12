---
title: "Le drawer propose « Favoris » et sa page liste les tableaux favorisés"
type: feature
ticket: 11
created: '2026-12-12'
status: built
baseline_revision: 'ac5b657'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png
  - app/web/src/views/HomeView.tsx
  - app/server/app.ts
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-34, REQ-35 ; OKR-2 (exigences dérivées du ticket portées en matrice : REQ-27/28/33/36 version Favoris)

**Problem:** L'étoile favori posée sur les récents (story 10) n'a pas de destination : le drawer ne propose aucune entrée « Favoris » et il n'existe pas de page listant les tableaux favorisés. Cette entrée est réinstaurée par décision demandeur du 2026-12-12 ; elle prime sur l'écartement 2026-12-08 d'EXPERIENCE.md (spine non retouchée ici).

**Approach:** Ajouter l'entrée « Favoris » dans le drawer partagé juste après « Accueil », ouvrant une route `#/favorites` vers une nouvelle vue qui filtre les boards déjà chargés (`GET /api/boards` expose `favorited`) et réutilise `BoardsTable` tel quel — ligne, étoile dé-favoriser, menu ⋮, modals, tri d'en-têtes — avec l'état vide exact de la capture Miro.

**Decision (demandeur 2026-12-12, tranche l'Open Question héritée de la revue story 10) :** étoile ACTIVE = pleine et noire, visible EN PERMANENCE hors survol ; étoile inactive = vide, affichée uniquement au survol/focus. Identique sur l'accueil ET la page Favoris — soit exactement le comportement `.is-on` déjà livré par S10 : aucune retouche de `BoardsTable` ni de sa règle CSS.

## Boundaries & Constraints

**Always:** INV-2 — refus nommés préservés : tout échec serveur (renommage, suppression, bascule favori) affiche un toast nommé et restaure exactement l'état visuel précédent ; toute couleur/typonographie puise dans les variables `:root` posées par S1.

**Never:** ne pas modifier les autres entrées du drawer ni leur ordre hors insertion « Favoris » ; ne pas toucher la persistance des favoris de la story 10 (routes favori existantes) — AUCUN changement serveur attendu ; ne pas retoucher `BoardsTable` ligne/menu/modals ni sa règle `.is-on` (arbitrage demandeur 2026-12-12 : comportement S10 validé tel quel) ; ne pas étendre la page Favoris à salutation/recherche/tuiles (périmètre = titre + tableau/état vide) ; pas de colonne « En ligne » ni « Espace » (écartées demandeur 2026-12-12) ; ne pas toucher le moteur canvas ni HomeView hors simple lecture.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-34 | Entrée drawer des deux surfaces | Drawer du board ouvert (repliable) ; drawer de l'accueil (fixe) ; compte non-admin avec Paramètres masqué | « Favoris » affiché immédiatement après « Accueil » dans les trois cas ; clic → page Favoris et, en mode repliable, drawer fermé (entry existante gère la fermeture) | Aucun attendu |
| REQ-35 | Page Favoris avec favoris | Au moins un board `favorited` côté story 10 ; navigation vers `#/favorites` | Titre « Favoris » + tableau des SEULS boards favorisés, colonnes Nom · Dernière ouverture · Propriétaire triables par en-tête (inversion au reclique) | Échec de chargement : message d'erreur nommé sur la page (motif récents) |
| REQ-35 vide | Aucun favori | Utilisateur sans board `favorited` | Message exact « Vous n'avez pas encore de tableaux favoris. » centré, aucun tableau | Aucun attendu |
| REQ-28 Favoris | Menu ⋮ d'une ligne Favoris | Activation du ⋮ en fin de ligne | Même menu que les récents : Ouvrir dans un nouvel onglet · Renommer · Détails · Copier le lien · Supprimer, mêmes modals (composant partagé) ; Échap/clic-hors ferment avec focus restitué au bouton | Refus serveur des actions → toast INV-2 nommé, fenêtre selon le contrat BoardsTable |
| REQ-33 Favoris | Dé-favoriser depuis la page | Clic sur l'étoile pleine d'une ligne Favoris | Ligne retirée de la page (filtre `favorited`) ; rechargement confirme la disparition côté serveur ; si plus aucun favori, l'état vide s'affiche | Échec bascule : toast nommé + étoile revient à son état précédent (INV-2) |
| REQ-36 Favoris | Contrôles au survol/focus ; étoile active hors survol | Pointeur ou focus clavier sur une ligne ; retrait ; ligne favorisée sans survol | ⋮ masqué hors survol ; étoile vide affichée seulement au survol/focus ; étoile pleine (active) TOUJOURS visible — décision demandeur 2026-12-12 ci-dessus, dérogation assumée et tracée au libellé strict de REQ-36 | Aucun attendu |
</frozen-after-approval>

## Code Map

- `app/web/src/components/NavDrawer.tsx` -- entrées du panneau `<nav className="nav-drawer-nav">` : `{entry('Accueil', <IconHome />, goHome)}` puis Paramètres (admin), Mes tableaux, Rechercher — insérer Favoris juste après Accueil ; helpers `goHome()`/`FOCUS_SEARCH_SESSION_KEY` = motif de navigation par hash ; icônes outline dessinées à la main 20 px stroke 1.5 (`IconHome`, `IconBoards`) — même discipline pour une étoile outline ; `entry()` appelle déjà `dismiss(false)` avant l'action (fermeture drawer en mode repliable, REQ-03)
- `app/web/src/App.tsx` -- routeur par hash : `BOARD_ROUTE = /^#\/board\/(.+)$/` L12 + dispatch de vue (~L64–85) — ajouter une constante `FAVORITES_ROUTE` et une branche `<FavoritesView />` ; logout efface déjà le hash
- `app/web/src/views/HomeView.tsx` -- RÉFÉRENCE À COPIER, ne pas modifier : montage NavDrawer permanent L303–311 ; handlers de ligne à dupliquer en version compacte — `renameFromRows` L160–170, `deleteBoardRow` L175–184, `toggleFavoriteRow` L189–199 (optimisme + rollback exact INV-2), toasts haut via `showTopNote`, chargement `refresh()`/`loadError` L201–209
- `app/web/src/components/BoardsTable.tsx` -- composant réutilisable exporté pour la story 11 (Design Notes S10) : props `{boards, onRename, onDelete, onToggleFavorite, notify}` L23–42 ; tri d'en-têtes interne (REQ-27), menu ⋮ + scrim + modals inclus ; visibilité étoile/⋮ au survol gérée en CSS (`styles.css`, classe `.is-on` — voir Open Question)
- `app/web/src/api.ts` -- `listBoards()` retourne déjà `ownerPseudo?` / `favorited?` (L26–28) ; `renameBoard`, `deleteBoard`, `setFavorite` existent (L278–302) — AUCUNE modification d'API
- `app/server/app.ts` -- `GET /api/boards` expose déjà favori courant par utilisateur et pseudo propriétaire (S10) — aucun travail serveur
- `app/web/src/styles.css` -- coquilles réutilisables : `.screen-home`, `.nav-drawer-*`, en-têtes de tri et contrôles `.boards-row` ; ajouter uniquement titre de page + état vide centré, jetons `:root` exclusivement (REQ-01 épopée)
- `_bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png`, `miro-ligne-favoris-repos-2026-12-12.png`, `miro-ligne-favoris-survol-2026-12-12.png` -- captures cibles (état vide ; ligne au repos vs survol — ⋮ en fin de ligne)
- `app/docs/manual-tests.md` -- cas manuels UI : pas de harnais DOM dans ce projet (constat S8/S10) — section FAVORIS-A… à ajouter

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/components/NavDrawer.tsx` -- insérer `{entry('Favoris', <IconStar />, goFavorites)}` immédiatement après l'entrée « Accueil », avant le bloc Paramètres ; dessiner `IconStar` outline 20 px (étoile à 5 branches, stroke 1.75, aucune librairie) et ajouter `goFavorites()` posant le hash `#/favorites` -- REQ-34
- [x] `app/web/src/App.tsx` -- ajouter `FAVORITES_ROUTE = /^#\/favorites$/` et une branche de vue `<FavoritesView pseudo={pseudo} isAdmin={isAdmin} onLogout={handleLogout} onOpenSettings={...} />` après la branche accueil -- REQ-34/REQ-35
- [x] `app/web/src/views/FavoritesView.tsx` (nouveau) -- page « Favoris » : coquille `.screen screen-home` avec NavDrawer permanent (miroir HomeView), titre de page, chargement `api.listBoards()` avec état de chargement et erreur nommée, filtre client `boards.filter(b => b.favorited)`, rendu `<BoardsTable>` branché sur des handlers compactes copie du motif HomeView (`renameFromRows`/`deleteBoardRow`/`toggleFavoriteRow` avec rollback INV-2 + toasts haut) ; liste vide → message exact « Vous n'avez pas encore de tableaux favoris. » centré -- REQ-35, REQ-35 bis, REQ-28/33/36 Favoris
- [x] `app/web/src/styles.css` -- styles du titre de page et de l'état vide centré (`.favorites-*`), jetons `:root` uniquement ; aucune règle de visibilité étoile/⋮ à ajouter — celle de S10 déjà conforme à la décision demandeur -- REQ-01 épopée, REQ-35
- [x] `app/docs/manual-tests.md` -- section « Page Favoris — drawer et état vide » : cas FAVORIS-A… couvrant (A) entrée après Accueil des deux surfaces + clic ferme le drawer du board ; (B) liste uniquement les favoris avec tri en-têtes ; (C) dé-favoriser retire la ligne, rechargement confirme ; (D) état vide exact sans favori ; (E) contrôles au survol/focus -- lignes purement UI

**Acceptance Criteria:**
- OKR-2: WHEN un membre ouvre Favoris depuis le drawer pour retrouver ses tableaux étoilés et retirer un favori, ce geste quotidien shall tenir dans l'outil sans retour à Miro (check manuel — reprise d'une semaine réelle existante).
- REQ-35: WHEN un board est dé-favorisé puis la page rechargée, l'app shall toujours ne lister que les boards dont le favori est actif côté serveur.

## Implementation Notes

- 2026-12-12 — Implémenté par sous-agent d'implémentation indépendant (session Qwen4 `e2e6bd10`), plan chargé comme seule source de vérité ; intégration et vérification relancées par la session build.
- Vérifications (session build) : `npm test` 405/405 ✔ · `npm run build` ✔ (typecheck + bundle). Contrainte jetons contrôlée en variant plus stricte que la commande du plan — `git diff ac5b657 -- styles.css | grep '^+.*hex'` vide (« zéro hex AJOUTÉ ») ; la commande sed du plan échoue déjà au baseline (6 hits préexistants commentés, même constat qu'en S10 : son sed ne retire qu'un premier bloc `:root`) — défaut de la commande antérieur à cette story, pas une régression S11. Aucune modification de BoardsTable/HomeView/serveur/API : diff purement additif. Erratum (revue quick) : « +107 » ne comptait que les fichiers suivis par git — total réel du diff revu = +272 lignes sur 5 fichiers (FavoritesView.tsx non suivi +165, manual-tests.md +55, styles.css +24, NavDrawer.tsx +20, App.tsx +8).
- Audit matrice : le projet n'a pas de harnais DOM/navigateur (constat documenté S8/S10) — les 6 lignes de la matrice sont des comportements UI purs, couvertes par les cas manuels FAVORIS-A…E ajoutés à `app/docs/manual-tests.md` ; les contrats serveurs dont elles dépendent (persistance favori par utilisateur, rollback favorisable, DELETE board) restent couverts et passants dans `server/tests/boards.test.ts` (S10). Aucune automatisation nouvelle n'était possible sans inventer un harnais DOM — trou documenté identique aux stories précédentes.
- Hygiène post-implementeur : newline final ajouté à `FavoritesView.tsx` (fichier livré sans EOF newline).
- 2026-12-12 (renégociation demandeur POST-livraison, captures Miro) — la page Favoris doit afficher les EN-TÊTES de colonnes même sans favori et porter le SÉLECTEUR liste/tuiles comme Miro. Implémenté : `BoardsTable` rendu en permanence en vue liste (structure rendue même à vide), grille tuiles via NOUVEAU composant partagé `app/web/src/components/BoardTiles.tsx` extrait de HomeView (flux vignette ⋮ inclus — second consommateur nommé, source unique assumée) ; préférence de vue propre `mira.favorites.view-mode`. HomeView allégé (-230 lignes), test anti-régression tileArt redirigé vers BoardTiles. Vérifications : npm test 405/405 ✔, build ✔, zéro hex ajouté. Ce change prime sur la matrice gelée « IF aucun THEN afficher le message » (sans en-têtes) — décision demandeur en chat, tracée ici.

## Plan Change Log

## Review Triage Log

### Passe quick — 2026-12-12 (lentille `quick` exécutée par session indépendante Qwen4 sur le diff depuis `ac5b657` ; verdicts rendus contre le code au moment du tri). Compte des verdicts : high 0 · medium 0 · low 3 · false 2. Pas d'intent_gap/bad_plan → pas de boucle (`review_loop_iteration` inchangé à 0).

| # | Finding (résumé) | Verdict | Route | Preuve / traitement |
|---|---|---|---|---|
| 1 | Notes d'implémentation : « +107 lignes » vs +272 réels dans le diff | false | — (rejeté, note corrigée) | Finding sur LE FICHIER DU PLAN sans défaut de code — exclu par les règles du tri ; vérifié que « +107 » = `git diff --stat` des fichiers suivis uniquement (FavoritesView non suivi absent). Chiffre rectifié in-loop dans Implementation Notes (erratum tracé) |
| 2 | DESIGN.md L192 documente encore Favoris comme « écarté » sans annotation de surcession ; l'UI expédiée contredit la spine | low | defer | Réel : L192 confirmée citatim. Mais le fix édite un document design-system/règle, et la décision épic 2026-12-12 acté « spine non retouchée ici » → reporté dans `_bmad-output/epic-cadre/deferred-work.md` |
| 3 | Commentaires périmés : NavDrawer Props « un NavDrawer est monté par surface (accueil et board) » ; App.tsx E02 « DEUX surfaces » — un troisième point de montage existe | low | patch — APPLIQUÉ | Vérifié L11 + L10. Corrigés par ré-engagement du sous-agent d'implémentation (`e2e6bd10`) : parenthèses mises à jour ; vérification relancée (npm test 405/405 ✔, build ✔) |
| 4 | Squelettes Favoris prétendent « même gabarit que l'accueil » mais 3 lignes [58/44/64] contre 4 ['58','44','64','38'] dans HomeView | low | patch — APPLIQUÉ | Vérifié HomeView L421/L428 vs FavoritesView. Corrigé par le même ré-engagement : 4 lignes alignées sur le gabarit exact |
| 5 | Section manual-tests S11 sans séparateur `---` alors que la section S10 adjacente en porte un | low | patch — APPLIQUÉ | Vérifié L1392-1397 (S10 préfixée `---`) vs fin de fichier. Corrigé par le même ré-engagement : séparateur ajouté |

Aucun finding maybe-false ; aucun trouvé sur les exigences matrice, INV-2 ni la contrainte jetons — la lentille confirme l'ordre du drawer dans les trois cas, la chaîne vide mot pour mot et le portage global des contrôles au survol.

## Design Notes

- `#/favorites` plutôt qu'un état interne d'HomeView : le routeur par hash existant (`App.tsx`) donne gratuit la persistance au rechargement et le bouton retour ; aucune nouvelle abstraction de navigation.
- Filtrage client sur `GET /api/boards` (déjà peuplé pour les récents) plutôt qu'un endpoint `?favorited=true` : ~20 tableaux par utilisateur, même arbitrage que la recherche S8 — pas d'endpoint ajouté.
- La page Favoris monte un NavDrawer PERMANENT comme l'accueil (page de navigation, pas surface board) ; depuis un board l'entrée est dans le drawer repliable et `entry()` ferme déjà le panneau avant de naviguer — REQ-34 « clic ferme le drawer » tenue sans code supplémentaire.
- Handlers de ligne dupliqués en version compacte (~35 lignes) plutôt qu'un hook partagé : `BoardsTable` reste l'unique source du comportement de ligne ; extraire un hook refactoriserait du code S10 testé pour un gain nul à cette échelle — répétition assumée et bornée.
- État vide au centre, message mot pour mot conforme à la capture Miro ; pas d'action suggérée dans ce périmètre (REQ-35 littéral).
- Étoiles : arbitrage demandeur 2026-12-12 acté en bloc Decision — pleine/noire permanente si active, vide au survol seulement sinon ; `BoardsTable` et sa CSS `.is-on` sont conformes tels quels → cette story n'y touche pas.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite existante verte (aucun changement serveur ni de comportement `BoardsTable`) ; gestes inchangés
- `cd app && npm run build` -- expected: typecheck + build web sans erreur
- `sed '/^:root/,/^}/d' app/web/src/styles.css | grep -nE '#[0-9a-fA-F]{3,8}' || echo 'OK — zéro hex hors bloc :root'` -- expected: « OK » (REQ-01 épopée)

**Manual checks:**
- Section FAVORIS-A… de `app/docs/manual-tests.md` exécutée dans un navigateur selon le flux Verify du ticket (étoiler deux boards depuis l'accueil, ouvrir Favoris, dé-favoriser, recharger, sans favori).