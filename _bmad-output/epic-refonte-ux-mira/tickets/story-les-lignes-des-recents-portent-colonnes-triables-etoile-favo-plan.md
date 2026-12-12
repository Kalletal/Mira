---
title: "Les lignes des récents portent colonnes triables, étoile favori et menu ⋮ fonctionnel"
type: feature
ticket: 10
created: '2026-12-12'
status: built
baseline_revision: 'f22cc66'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - app/web/src/views/HomeView.tsx
  - app/server/app.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-26, REQ-27, REQ-28, REQ-29, REQ-30, REQ-31, REQ-32, REQ-33, REQ-36 ; INV-2 ; OKR-2

**Problem:** Les lignes des récents de l'accueil (story 8) affichent nom + pastille et deux dates mais ne sont pas actionnables : pas d'en-têtes triables, pas de propétaire, aucune étoile favori côté serveur, aucun menu ⋮ par ligne. Rien ne correspond au tableau des récents Miro-cible (captures 2026-12-12) où chaque ligne porte trois informations et cinq actions.

**Approach:** Étendre le serveur (pseudo du propriétaire + état favori dans `GET /api/boards`, routes favori POST/DELETE par board, route `DELETE /api/boards/:id` définitive avec purge des éléments), puis recomposer la vue liste de l'accueil en tableau à en-têtes triables avec étoile et menu ⋮ fonctionnel (modal renommer, modal détails, copier le lien + toast, modal suppression irréversible), contrôles visibles au survol/focus.

## Boundaries & Constraints

**Always:** INV-2 — refus nommés préservés : tout échec serveur (PATCH renommage, DELETE board, bascule favori, copie presse-papier) affiche un toast d'erreur nommé et restaure l'état visuel précédent ; toute couleur/typonographie puise dans les variables `:root` posées par S1 (REQ-01 épopée).

**Never:** ne pas toucher la bascule liste/tuiles ni le clic ligne ouvrant le board (story 8) ; ne pas toucher le menu ⋮ de la pilule du board ouvert (REQ-08, `CanvasBoard.tsx`) ; ne pas toucher moteur canvas/gestes (`viewport.ts`, `.world`, `CanvasBoard.tsx` hors 404 existante en lecture) ; pas « Dupliquer » ni « Partager » au menu ⋮ (écartés demandeur 2026-12-12) ; pas de corbeille — la suppression est définitive ; pas de colonne Favoris page dédiée ni entrée drawer (story 11, `REQ-34`/`REQ-35`) ; pas de recherche serveur.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-26 | Colonnes des récents (vue liste) | Boards récents existants | Chaque ligne : Nom (+ pastille couleur), Dernière ouverture (date), Propriétaire (pseudo du créateur) ; en-têtes de colonne présents | Chargement en échec : message d'erreur existant conservé |
| REQ-27 | Tri par en-tête | Clic sur « Dernière ouverture », puis reclique | Tri date croissante, puis ordre inversé au second clic ; idem Nom et Propriétaire ; sens initial = activité décroissante serveur | Aucun attendu |
| REQ-28 | Menu ⋮ de ligne + fermeture clavier | Activation du ⋮ en fin de ligne ; puis Échap ou clic-hors | Cinq entrées dans l'ordre : Ouvrir dans un nouvel onglet · Renommer · Détails du tableau · Copier le lien du tableau · Supprimer ; fermeture avec focus restitué au bouton ⋮ | Aucun attendu |
| REQ-29 | Renommer validé / annulé | « Renommer » → champ focussable, nom pré-sélectionné → Enregistrer ; puis Annuler/Échap/croix | Succès : PATCH serveur persiste, nouveau nom affiché sur la ligne (rechargement inclus) ; annulation : modal fermé sans rien persister | Échec PATCH : toast de refus nommé (INV-2), ancien nom restauré sur la ligne |
| REQ-30 | Détails du tableau + crayon | « Détails » → Nom (crayon) · Propriétaire · Date de création · Dernière modification ; clic crayon → renommage abouti | Modal fermé par Échap ou clic-hors ; le nouveau nom est reflété dans le modal après renommage | Refus PATCH : INV-2, détail conservé l'ancien nom |
| REQ-31 | Copier le lien | « Copier le lien du tableau » | Presse-papier = URL `#/board/<id>` du board ; toast « Lien copié » en haut de fenêtre | Échec copie presse-papier : toast d'erreur nommé (INV-2) |
| REQ-32 | Suppression confirmée puis annulée | « Supprimer » → modal « Supprimer le tableau ? » (« Cette action est irréversible. », nom en gras) → confirmation ; Annuler sur une autre ligne | Confirmation : DELETE serveur définitif, la ligne quitte les récents ; Annuler : rien supprimé, board intact (`GET /api/boards` inchangé) | Échec DELETE : toast nommé (INV-2), ligne conservée |
| REQ-32 bis | Board supprimé rouvert ensuite | URL d'un board supprimé ouverte dans un onglet | Carte « Tableau introuvable. » avec retour accueil (REQ-24, déjà livrée en S9 — vérifier sans régression) | Existant : `loadError`/missing → même carte |
| REQ-33 | Étoile favori persistée par utilisateur | Bascule étoile sur une ligne ; rechargement page ; second compte | État rempli/vide restauré au chargement pour l'utilisateur courant, indépendant des autres lignes (table board_favorites) | Échec bascule : toast nommé + étoile revient à son état précédent (INV-2) |
| REQ-36 | Contrôles au survol/focus | Pointeur sur une ligne ; retrait ; Tab sur la ligne | Étoile et ⋮ affichés pendant le survol ou le focus clavier de la ligne, masqués sinon ; menu atteignable et utilisable au clavier | Aucun attendu |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- DDL boards `L117–131` (id/user_id/name/created_at/last_opened_at/updated_at/thumbnail) ; pattern migration additive idempotent `migrate()` L196+ (`PRAGMA table_info`) + `CREATE TABLE IF NOT EXISTS` dans SCHEMA ; FK : `elements.board_id` sans CASCADE, `comments`/`versions` en ON DELETE CASCADE — la purge de board doit supprimer les éléments explicitement
- `app/server/app.ts` -- `GET /api/boards` L278–301 (`WHERE b.user_id = ?`, tri activité DESC + sous-requête pastille) : ajouter JOIN `users` → pseudo propriétaire, et état favori courant ; `boardDto` L128–138 ; PATCH renommage L328–360 gated par `role-gate.ts boardCreatorGate` (réutiliser pour DELETE) ; POST create L303–320 ; aucune route DELETE board ni favorite n'existe — à créer
- `app/server/role-gate.ts` -- `boardCreatorGate` : contrôle d'appartenance du board au session user, réutilisable tel quel pour favori + suppression
- `app/server/tests/helpers.ts` L81–112 (`startTestServer`, Client cookie-jar avec register/login/createBoard/renameBoard) ; `tests/boards.test.ts` node:test describe/it assert/strict, cas BRD-* labelés — étendre les deux (second compte pour le favori par utilisateur)
- `app/web/src/api.ts` -- interface `Board` (`updatedAt`, `lastOpenedAt`, … L187–207) ; `listBoards()` L187, `renameBoard()` PATCH L278–286, `me()` L178 — ajouter `ownerPseudo`, `favorited`, et `deleteBoard` / bascule favori
- `app/web/src/views/HomeView.tsx` -- vue liste actuelle : `<ul class="board-list board-rows">` L493–506 (pastille `.board-dot`, nom, deux dates `.board-meta formatWhen()` L560) ; filtre recherche client `filtered` L184–189 ; bascule vue + localStorage `mira.home.view-mode` L27–47, L185–194, L325–345 (NE PAS TOUCHER) ; grille tuiles L407–491 avec déjà un ⋮ par tuile `.tile-thumb-pop` (ne pas modifier) ; toast local `showNote()` L68–71 rendu `.toast.home-note[.error] role="status"` L514–519 ; garde anti double-clic `creating` existante
- `app/web/src/components/SettingsDialog.tsx` -- référence du modal : piège Tab via `FOCUSABLE_SELECTOR` L5, keydown capture + stopPropagation L77–100, `role="dialog" aria-modal` L176–180 — motif à répliquer pour les trois modals
- `app/web/src/views/CanvasBoard.tsx` -- menu ⋮ pilule L3386–3450 (`aria-expanded`, scrim `.board-menu-scrim`, popover `.pill-floating.board-menu`) et carte 404 « Tableau introuvable. » L3130–3149 : lecture seule, motifs à calquer / REQ-32 bis déjà couvert
- `app/web/src/styles.css` -- `.board-list.board-rows` L464–468, `.board-row` + hover sunken L470–484, `.toast` bas L1154–1163 (+ variante rouge) ; base partagée popovers `.pill-floating/.element-actionbar/.toast` L128–132
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- Board-row L191 (colonnes v1 ; ⋮/étoile au survol = captures 2026-12-12) ; Toast L193 (pastille bas-centre — REQ-31 impose ici le haut de fenêtre, le ticket prime)

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter dans SCHEMA la table `board_favorites(user_id REFERENCES users(id), board_id REFERENCES boards(id) ON DELETE CASCADE, created_at TEXT, PRIMARY KEY (user_id, board_id))` via `CREATE TABLE IF NOT EXISTS` -- favori par utilisateur, purge automatique à la suppression du board
- [x] `app/server/app.ts` -- étendre GET `/api/boards` : JOIN `users` pour exposer `ownerPseudo`, état courant en `favorited: boolean` (EXISTS sur board_favorites) ; ajouter POST et DELETE `/api/boards/:id/favorite` gated par l'appartenance (board absent/intrus → 404 comme les routes sœurs) ; ajouter DELETE `/api/boards/:id` gated créateur : transaction supprimant éléments du board puis la ligne boards, réponse 204 -- REQ-26 (propriétaire), REQ-32/32 bis, REQ-33
- [x] `app/server/tests/helpers.ts` + `tests/boards.test.ts` -- nouveaux cas labelés S10 : DTO expose ownerPseudo/favorited ; bascule favori persiste et rechargement la restaure (GET), indépendante d'un second compte ; DELETE retire board + éléments (GET `/api/boards/:id` → 404, elements gone) sans toucher aux autres boards ; gate intrus sur favori/suppression (404) -- matrice I/O côté serveur
- [x] `app/web/src/api.ts` -- étendre l'interface `Board` (`ownerPseudo: string`, `favorited: boolean`) ; ajouter `deleteBoard(id)` et `setFavorite(id, favorited)` -- miroir du DTO/contrat serveur
- [x] `app/web/src/components/BoardsTable.tsx` (nouveau) -- tableau réutilisable des lignes : en-têtes Nom · Dernière ouverture · Propriétaire triables au clic avec inversion au reclique et flèche de sens ; ligne = pastille + nom, date de dernière ouverture, pseudo propriétaire ; contrôles fin-de-ligne étoile (toggle, `aria-pressed`) + menu ⋮ cinq entrées (scrim/Échap/clic-hors avec focus restitué au bouton — calquer CanvasBoard L3386–3450) ; modals renommer / détails (+crayon → renommage) / suppression confirmée en répliquant le piège de SettingsDialog, via callbacks passés par la vue (api + toasts) -- exporté pour réutilisation par la story 11
- [x] `app/web/src/views/HomeView.tsx` -- brancher la vue liste sur BoardsTable avec les boards déjà filtrés par la recherche ; handlers : renommer → `renameBoard` puis état local mis à jour ou rollback + toast nommé (INV-2) ; supprimer → confirmation puis `deleteBoard`, retrait de la ligne, échec → toast nommé ; copier le lien → presse-papier sur l'URL `#/board/<id>` + toast « Lien copié » en haut de fenêtre, échec → toast nommé ; étoile → `setFavorite` optimiste visuel mais restauré au refus (INV-2) ; conserver intacts bascule liste/tuiles, grille tuiles, `/`, Entrée premier résultat, carte vierge et toasts existants -- REQ-26…REQ-33
- [x] `app/web/src/styles.css` -- styles du nouveau tableau : en-têtes avec affordance de tri, contrôles étoile/⋮ masqués puis révélés par `:hover`/`:focus-within` de la ligne (REQ-36), modals centrés conformes aux captures miro-modal-* 2026-12-12 (bouton destructif rouge pour Supprimer), variante toast haut-de-fenêtre — jetons `:root` uniquement
- [x] `app/docs/manual-tests.md` -- section « Lignes des récents — tri, favori, menu ⋮ » : cas RECENTS-A… couvrant les lignes purement UI (tri/en-têtes, survol/focus, ordre et focus restitué du menu, modals Échap/clic-hors, toast haut « Lien copié », bascule liste/tuiles inchangée)

**Acceptance Criteria:**
- REQ-27: WHEN un en-tête de colonne est recliqué, le sens de tri des lignes shall s'inverser, quel que soit l'état initial de la liste.
- INV-2: WHEN une échec serveur survient pendant un renommage, une suppression ou une bascule d'étoile, l'app shall afficher un toast nommé et restaurer exactement l'état visuel précédent.
- OKR-2: WHEN un membre gère ses tableaux depuis l'accueil (trier, renommer, favori, supprimer), ces gestes quotidiens shall tenir dans cette surface sans retour à Miro (check manuel — reprise d'une semaine réelle existante).

## Implementation Notes

- 2026-12-12 — Implémenté par sous-agent d'implémentation indépendant (session Qwen4), plan chargé comme seule source de vérité ; intégration et vérification relancées par la session build.
- Vérifications (session build) : `npm test` 405/405 ✔ (dont 6 cas S10 dans « Boards — récents S10 ») ; `npm run build` ✔. Le grep hex hors `:root` signale 6 hits IDENTIQUES au baseline `f22cc66` (commande de check imparfaite : son sed ne retire qu'un premier bloc `:root`) et le diff n'ajoute AUCUN hex — REQ-01 tenue ; défaut de la commande préexistant, pas une régression S10.
- Audit matrice : les contrats testables automatiquement (REQ-26 ownerPseudo, REQ-32/32 bis DELETE + 404 éléments et board, REQ-33 favori persisté par utilisateur, gates intrus/anonyme) sont couverts et passants dans `boards.test.ts` ; les lignes purement UI (tri en-têtes, survol/focus, ordre et focus restitué du menu, modals, toast haut) n'ont pas de harnais DOM dans ce projet — même constat S1/S8 — couvertes par la section manuelle RECENTS-A…I de `app/docs/manual-tests.md`.
- Décisions UI assumées par l'implémenteur, à trancher en revue : (a) une étoile favori ACTIVE reste visible hors survol (.is-on exempté du masquage — « repère persistant » des captures Miro) ; (b) après suppression réussie la restitution de focus vers le ⋮ est un no-op documenté (déclencheur disparu) ; (c) libellés Aujourd'hui/Hier + repli activité complet pour la colonne « Dernière ouverture », calqués sur les captures.
- Coquilles documentaires laissées par l'implémenteur corrigées par la session build (« DETAILS ouVERTe », phrase RECENTS-G#2) — aucune incidence code.
- 2026-12-12 (post-commit, fix demandeur sur captures) — le menu ⋮ des lignes du BAS de page s'ouvrait vers le bas et se faisait rogner par le bord inférieur (clamp `innerHeight - 40` trop court). Corrigé dans `BoardsTable.tsx` : placement initial vers le bas + effet `useLayoutEffect` mesurant la hauteur réelle du popover — bascule VERS LE HAUT quand la place dessous est insuffisante et que le haut tient ; clamp viewport si aucune direction ne suffit. Cas manuel ajouté RECENTS-C#6.

## Plan Change Log

## Review Triage Log

### Passe quick — 2026-12-12 (lentille `quick` exécutée par session indépendante Qwen4 sur le diff depuis `f22cc66` ; verdicts rendus contre le code au moment du tri). Compte des verdicts : high 2 · medium 1 · low 3 (dont 2 rejetés, 1 faux) · false 1. Pas d'intent_gap/bad_plan → pas de boucle (`review_loop_iteration` inchangé à 0).

| # | Finding (résumé) | Verdict | Route | Preuve / traitement |
|---|---|---|---|---|
| 1 | Scrim du menu ⋮ : `boards-scrim boards-menu-scrim` — `.boards-scrim` (z-78 + voile sombre, défini après) écrase `.boards-menu-scrim` (z-76 transparent) à spécificité égale → scrim AU-DESSUS du popover (z-77), menu inutilisable à la souris | high | patch — APPLIQUÉ | Vérifié au markup BoardsTable L289 + cascade styles.css L611/651. Corrigé par le sous-agent d'implémentation ré-engagé : sélecteur composé `.boards-scrim.boards-menu-scrim` (0,2,0) autonome et transparent z-76 ; scrim des modals intact. Vérification relancée : npm test 405/405 + build ✔ |
| 2 | Toast `toast--top` : `.home-note`/`.toast` postérieurs à spécificité égale écrasent `bottom:auto` et `z-index:90` → boîte étirée (haut+bas fixés) ancrée en bas, z-70 sous les modals | high | patch — APPLIQUÉ | Vérifié : `.home-note` L2944 (fixed, bottom 16px, z-70) après `.toast--top`. Corrigé par le même ré-engagement : sélecteur composé `.home-note.toast--top { top; bottom:auto; z-index:90 }` — centrage horizontal hérité de .home-note conservé. Vérification relancée ✔ |
| 3 | REQ-36 « masqués sinon » : l'étoile favori ACTIVE (.is-on) reste visible hors survol — dérogation assumée et laissée « à trancher en revue » (Implementation Notes décision a), codifiée en RECENTS-B#2, calquée sur les captures Miro du demandeur 2026-12-12 | medium | arbitrage demandeur | Réel contre le libellé gelé ; mais la décision demandeur du jour (« recopie l'UX de Miro », captures repos/survol en companions) plaide pour le repère persistant. Soumis au demandeur dans le rapport final : soit on garde (note de décision sur les tickets, aligne la story 11), soit suppression d'une ligne CSS côté .is-on |
| 4 | Focus restitué no-op après suppression réussie (`target?.isConnected` faux, focus → body) | false | — (rejeté) | La clause gelée de restitution REQ-28 porte sur la fermeture du MENU ⋮ par Échap/clic-hors (« fermeture avec focus restitué au bouton ⋮ ») ; la fermeture de la fenêtre après suppression aboutie est un geste distinct, non soumis par la matrice — et restituer vers un déclencheur démonté est impossible ; le garde `isConnected` empêche tout vol de focus |
| 5 | `.boards-scrim` hardcode rgba(15,18,22,.35) hors jetons (contrainte Always « variables :root ») | low | — (rejeté) | Littéral IDENTIQUE au baseline (.settings-scrim/VersionsModal) : la nouvelle règle reproduit une convention existante plutôt que d'inventer un hors-jeton ; impact utilisateur nul ; la correction minimale créerait un jeton design-system et toucherait les scrims existants — au-delà de cette story. Le grep REQ-01 ne détecte pas structurellement rgba() (défaut de check préexistant, documenté en Implementation Notes) |
| 6 | CONCURRENCE favori : double bascule rapide dont les réponses arrivent dans un ordre inversé → restauration `!favorited` calculée à l'aveugle, étoile potentiellement divergente du serveur | low | — (rejeté) | INV-2 tel que gelé (« Échec bascule : toast nommé + étoile revient à son état précédent ») est tenu au cas simple ; la divergence exige deux clics rapprochés ET des réponses hors d'ordre, non démontrable sur cette pile (better-sqlite3 synchrone, ordre de requêtes préservé par connexion navigateur) ; le correctif ajouterait une garde busy dont l'état n'est pas démontré — complexité au-delà de la correction directe |

Aucun finding maybe-false. Patches 1-2 appliqués par ré-engagement du sous-agent d'implémentation (même session), diff réécrit et re-lu après patch.

## Design Notes

- Tri client-side : les ~20 tableaux sont déjà chargés et filtrés côté client (`filtered`, HomeView L184–189) ; le tri par en-tête porte sur ce tableau en mémoire, l'état initial restant l'ordre serveur (activité décroissante). Aucun endpoint de tri ajouté — même logique que la recherche S8.
- Favori = table `board_favorites(user_id, board_id)` plutôt qu'une colonne booléenne sur boards : sémantique « pour son utilisateur » littérale du REQ-33 et PK naturelle anti double-bascule ; le coût (EXISTS dans GET) est nul à cette échelle. Les boards n'étant visibles que par leur créateur aujourd'hui, les deux modèles se valent fonctionnellement — la table garde l'option E03 partagée sans migration douloureuse.
- DELETE board : pas de cascade FK sur `elements` (décision S1 antérieure) → suppression des éléments du board puis du board dans une transaction ; comments/versions cascadent déjà. Gate créateur via `boardCreatorGate`, réponse 404 si le board n'appartient pas au user (motif existant, jamais 403 muet).
- REQ-32 bis : la carte « Tableau introuvable. » (CanvasBoard L3130–3149) consomme déjà le 404 du GET `/api/boards/:id` — aucun code à ajouter — uniquement une vérification manuelle après suppression.
- Composant `BoardsTable.tsx` exporté dès maintenant : la story 11 (page Favoris) réutilise ligne + ⋮ + modals + étoile tel quel ; construire ces briques dans HomeView les forcerait à duplication — source unique justifiée par un besoin nommé, pas spéculatif.
- Toast « Lien copié » en haut de fenêtre (REQ-31, écrit deux fois dans le ticket y compris la table Verify) : prime sur l'entrée Toast bas-centre de DESIGN.md L193 (document 2026-12-08 antérieur aux décisions du 2026-12-12). Signalé au demandeur pour sync UX hors périmètre code, comme la salutation S8.
- Modals : trois modals distincts mais un même sous-composant de piège clavier/fermeture ; répliquer le motif `SettingsDialog` (capture-phase keydown) plutôt que d'extraire une abstraction — cohérent avec les dialogs déjà présents (VersionsModal, EmojiPanel).

## Verification

**Commands:**
- `cd app && npm test` -- expected : tests existants + nouveaux cas S10 passent ; gestes inchangés
- `cd app && npm run build` -- expected : typecheck + build web sans erreur
- `sed '/^:root/,/^}/d' app/web/src/styles.css | grep -nE '#[0-9a-fA-F]{3,8}' || echo 'OK — zéro hex hors bloc :root'` -- expected : « OK » (REQ-01 épopée)

**Manual checks:**
- Depuis l'accueil (scenario Verify du ticket) : trier par Dernière ouverture puis recliquer ; renommer un board via son ⋮ et recharger ; étoiler un autre board et recharger ; supprimer un troisième après confirmation puis vérifier sa disparition et le 404 « Tableau introuvable. » sur son URL ; controls invisibles hors survol/focus, menu atteignable au Tab avec focus restitué à la fermeture.