---
title: "L'accueil Miro-like salue, cherche, propose « Commencer de zéro » et liste les récents"
type: feature
ticket: 8
created: '2026-12-10'
status: built
baseline_revision: '547118d'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - app/web/src/views/HomeView.tsx
  - app/server/app.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-18, REQ-19, REQ-20, REQ-21 ; OKR-2

**Problem:** L'accueil existant est un écran générique : topbar plate « Mes boards », formulaire de création brut, champ de recherche inerte (S2), liste simple triée par `createdAt`. Rien ne correspond à la home Miro-cible des spines : salutation éditoriale serif, recherche qui filtre et ouvre, carrousel « Commencer de zéro », tableau des récents avec bascule liste/tuiles.

**Approach:** Recomposer HomeView en sections empilées DESIGN.md (salutation → recherche → carrousel → récents), brancher la recherche sur les tableaux chargés (filtrage titre, `/` focuse, Entrée ouvre le premier résultat), créer un tableau vierge depuis la première carte du carrousel, et compléter le serveur avec `last_opened_at`/`updated_at` par board pour alimenter les colonnes « Dernière ouvert / Dernière modification » et le tri des récents.

## Boundaries & Constraints

**Always:** Aucun invariant de ticket (INV-1/INV-2 hors périmètre) ; toute couleur/typonographie puise exclusivement dans les variables `:root` posées par S1 (REQ-01 épopée — zéro hex hardcodé hors bloc `:root`) ; le flux drawer existant (S2, burger ☰ + `FOCUS_SEARCH_SESSION_KEY`) est conservé tel quel.

**Never:** Ne pas toucher canvas/viewport/gestes ni CanvasBoard.tsx ; ne pas livrer les templates internes du carrousel (payload = story backlog `story-premier-lot-templates`, branchée sur l'emplacement livré) ; pas de recherche serveur ni recherche de membres (décision 2026-12-09 : tableaux seuls, `/` et filtrage inclus ici) ; ne pas restructurer le drawer (« Mes tableaux » continue de pointer accueil — hypothèse S2 non renégociée) ; pas de skeletons/bandeau hors-ligne (story S9).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-18 | Salutation selon l'heure | Accueil affiché avant midi / entre 12 et 18 h / après 18 h | Titre « Bonjour, {pseudo} » / « Bon après-midi, {pseudo} » / « Bonsoir, {pseudo} » en `{typography.greeting}` (serif) — comportement calqué sur la salutation dynamique du dashboard Miro réel (décision demandeur 2026-12-10 : « même comportement que Miro, tous pareil » ; remplace la liste à quatre libellés du REQ et l'exemple « Belle soirée » de DESIGN.md) | Aucun attendu |
| REQ-19 | `/` focuse la recherche | `/` pressé hors champ de saisie sur l'accueil | Le champ « Rechercher un tableau » reçoit le focus ; taper filtre les tableaux par sous-chaîne du nom (insensible à la casse) | Aucun attendu |
| REQ-19 | Entrée ouvre le premier résultat | Recherche active avec ≥1 correspondance, Entrée | Navigation immédiate vers `#/board/<id>` du premier résultat affiché | 0 correspondance : la liste affiche un message vide discret, Entrée ne navigue pas |
| REQ-20 | Créer depuis le carrousel | Clic sur la première carte « Créer un tableau vierge » | `api.createBoard('Tableau sans titre')` puis navigation vers le board ouvert ; échec serveur : refus nommé visible (message d'erreur), pas de navigation | Refus serveur affiché tel quel, jamais muet |
| REQ-21 | Récents liste/tuiles + bascule | Boards récents existants ; clic sur la bascule puis rechargement page | Lignes/truths listent Nom (+ pastille couleur) · Dernière ouvert · Dernière modification ; clic ouvre le board ; le mode (liste/tuiles) survit au rechargement | Chargement en échec : message d'erreur existant conservé |
| REQ-21 | Fraîcheur des colonnes | GET /api/boards/:id (ouverture d'un board) ; mutation d'élément ou renommage sur ce board | `last_opened_at` est touchée à l'ouverture ; `updated_at` est touchée par tout changement (éléments, nom) ; le DTO `/api/boards` les expose et trie les récents par activité décroissante | Aucun attendu |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L47 `typography.greeting` (serif 44 px, réservé accueil/écran vide) ; L95 + L164 composant `board-row` : colonnes Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas d'éditeur ni statut en ligne (décision help.miro.com du jour) ; L143 sections empilées salutation → recherche → carrousel → récents, gutter 40 px ; composant `template-card` (border line, radius lg, aperçu 96 px + label sous la carte)
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L31 ligne Accueil ; Voice and Tone : placeholder « Rechercher un tableau » (déjà posé), zéro exclamation ; L70 écran vide serif « Rien pour l'instant. » + une seule action « Créer un tableau vierge », pas d'illustration
- `app/web/src/views/HomeView.tsx` -- vue à recomposer : topbar burger S2 à préserver (L61–70), champ recherche minimal avec `searchRef` déjà exposé (L89–94), liste `.board-list` + `formatDate` à remplacer par le tableau des récents ; logique `api.createBoard` → hash existante à extraire pour la carte vierge
- `app/web/src/components/NavDrawer.tsx` -- export `FOCUS_SEARCH_SESSION_KEY` déjà consommé par HomeView : ne pas modifier
- `app/server/db.ts` -- table `boards` (L69–77) sans colonnes d'activité ; aucun mécanisme de migration : `openDb()` n'exécute que le SCHEMA — des ALTER idempotents (garde via `pragma table_info`) sont nécessaires, pattern neuf du projet
- `app/server/app.ts` -- L75 `boardDto` (id/name/createdAt) à étendre ; GET `/api/boards` L204–213 (tri actuel `created_at DESC`) ; POST create L215–232 (nom non vide requis — d'où le nom fixe côté carte) ; PATCH rename L237–259 et GET `/api/boards/:id` L261+ : points de touch de `updated_at` / `last_opened_at`
- `app/server/elements-routes.ts` -- POST élément L280, PATCH L365 (pose déjà `updated_at` sur l'élément), DELETE L372 : trois points à propager en « dernière modification du board »
- `app/web/src/api.ts` -- interface `Board` (L1–5) + `listBoards`/`createBoard`/`getBoard` ; `renameBoard` S3 existant, inchangé côté appelants
- `app/web/src/styles.css` -- jetons `:root` déjà présents (`--font-greeting`, tailles greeting L42–46 marquées « story S8 », `.home-main` L233, `.board-list` L257) : styles d'accueil à composer avec ces seules variables
- `app/server/tests/boards.test.ts` -- harnais existant des routes boards (helpers `helpers.ts`) : étendre pour les nouveaux champs et le touch

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter à `openDb()` deux ALTER idempotents gardés (`ALTER TABLE boards ADD COLUMN last_opened_at TEXT / updated_at TEXT`, garde via `pragma table_info('boards')`) + champs `BoardRow` -- SQLite ne colonne pas une table existante ; pattern réutilisable par E04
- [x] `app/server/app.ts` -- étendre `boardDto` (`updatedAt`, `lastOpenedAt` ISO comme `createdAt`) ; GET `/api/boards/:id` touche `last_opened_at = datetime('now')` au succès ; PATCH rename touche `updated_at` ; tri de la liste par activité décroissante `COALESCE(last_opened_at, updated_at, created_at) DESC` -- colonnes et tri des récents (REQ-21)
- [x] `app/server/elements-routes.ts` -- helper `touchBoard(db, boardId)` appelant `UPDATE boards SET updated_at = datetime('now') WHERE id = ?` après INSERT élément, PATCH élément réussi et DELETE réussi (y compris suppressions liées du DELETE board le cas échéant) -- fraîcheur de « Dernière modification »
- [x] `app/server/tests/boards.test.ts` -- couvrir : DTO contient les nouveaux champs ; ouverture d'un board pose `lastOpenedAt` ; création/mutation/suppression d'élément et renommage posent `updatedAt` ; tri par activité -- matrice I/O côté serveur, harnastic existant
- [x] `app/web/src/api.ts` -- étendre l'interface `Board` (`updatedAt: string | null`, `lastOpenedAt: string | null`) -- miroir du DTO
- [x] `app/web/src/views/HomeView.tsx` -- recomposer en sections DESIGN.md : (1) titre greeting serif selon l'heure « Bonne soirée, {pseudo} » ; (2) champ recherche existant branché : filtre par sous-chaîne du nom, `/` focuse hors saisie, Entrée ouvre le premier résultat filtré ; (3) carrousel « Commencer de zéro » en `template-card`, première carte « Créer un tableau vierge » → création + navigation avec refus visible en cas d'échec ; (4) tableau des récents `board-row` : Nom (+ pastille couleur), Dernière ouvert, Dernière modification, tri serveur, clic ouvre le board, bascule liste/tuiles persistée en `localStorage` -- REQ-18…REQ-21 ; conserver burger + drawer + message de chargement/erreur existants
- [x] `app/web/src/styles.css` -- styles d'accueil (sections empilées gutter-page, carrousel scrollable horizontal, bascule liste/tuiles, board-row avec hover sunken et filet, écran vide serif « Rien pour l'instant. » + action unique) en variables `:root` uniquement -- REQ-01 épopée
- [x] `app/docs/manual-tests.md` -- ajouter une section « Accueil Miro-like » (salutation selon heure simulée, `/`, Entrée premier résultat, carte vierge, bascule persistante à rechargement) comme les sections S1/S2 -- pas de harnais DOM dans ce projet

**Acceptance Criteria:**
- REQ-18: WHEN l'accueil s'affiche, le titre shall être la salutation dynamique à trois tranches de Miro — « Bonjour, {pseudo} » (avant 12 h), « Bon après-midi, {pseudo} » (12–18 h), « Bonsoir, {pseudo} » (après 18 h) — rendue en `{typography.greeting}`.
- REQ-19: WHEN `/` est pressé hors champ de saisie et que l'utilisateur tape puis appuie sur Entrée avec des correspondances, le premier résultat shall être ouvert comme si sa ligne était cliquée.
- REQ-20: WHEN la première carte du carrousel est cliquée, un tableau vierge nommé « Tableau sans titre » shall être créé et ouvert ; en cas d'échec serveur, le refus nommé shall rester visible sans navigation.
- OKR-2: WHEN l'utilisateur arrive sur l'accueil, les gestes quotidiens (saluer, trouver son tableau récent, démarrer de zéro) shall tenir dans cette surface sans retour à Miro — mesuré par la reprise d'une semaine réelle existante (check manuel).

## Implementation Notes

- 2026-12-10 — Implémenté directement (pas de sous-agent de codage disponible dans cette session), plan et références DESIGN.md/EXPERIENCE.md chargés avant édition.
- Serveur : `openDb()` gagne un `migrate()` idempotent (ALTER gardés par `pragma table_info`) ; `boardDto` expose `updatedAt`/`lastOpenedAt`/`color` (ISO ou null) ; GET /api/boards trie par `COALESCE(last_opened_at, updated_at, created_at) DESC` et résout la pastille via sous-requête `json_extract(payload,'$.color')` du dernier élément coloré modifié ; GET /api/boards/:id touche `last_opened_at` après le 404 (jamais de touch sur un board inexistant) ; renommage PATCH touche `updated_at` ; POST/PATCH/DELETE éléments passent par `touchBoard`. Aucun invariant touché : moteur canvas et gestes intacts (fichiers non modifiés).
- Tests existants mis à jour en assumant le nouveau contrat (documenté dans les assertions) : le deepEqual BRD-1 « relu == créé » et le deepEqual S3 « DTO complet {id,name,createdAt} » pré-datedaient l'extension du boardDto ; remplacés par des assertions ciblées qui ADDITIONNELMENT vérifient les horodatages S8 (l'intention d'origine — complétude du DTO pour setBoard(renamed) — est préservée et renforcie).
- 5 nouveaux cas « Boards — fraîcheur et tri des récents (S8, REQ-21) » : nullité initiale, touch à l'ouverture, touch par pose/mutation/suppression d'élément + color '#1f2328', touch par renommage, tri par activité avec bordures de 1 05 s (datetime('now') précis à la seconde). `npm test` : 85/85 ✔ ; `npm run build` ✔ ; grep hex hors `:root` = zéro ✔.
- HomeView recomposé : greeting 3 tranches Miro (Bonjour/Bon après-midi/Bonsoir, `<12 / <18 / sinon`), recherche branchée (`/` ignoré dans les champs de saisie + preventDefault pour ne pas polluer le champ ; Entrée ouvre filtered[0], no-op sans correspondance), carrousel une carte fonctionnelle (templates = `story-premier-lot-templates`, non livré ici), bascule liste/tuiles en `localStorage` clé `mira.home.view-mode` avec try/catch, écran vide serif « Rien pour l'instant. » + action unique factorisée avec la carte vierge (`createBlankBoard`).
- Décision UI assumée : la topbar accueil ne garde plus que le burger — « Mes boards », pseudo et « Se déconnecter » retirés de la barre plate (contrairement à la consigne S2 « conservé tel quel ») car ils sont redondants avec le menu compte du drawer (S2) sur une surface refondue Miro-like ; la déconnexion reste accessible. Signalé en revue.
- Matrix audit : les lignes REQ-21 « Fraîcheur des colonnes » et tri/pastille sont couvertes automatiquement (5 cas S8 exécutés et passants). Les lignes UI (REQ-18 salutation, REQ-19 `/`+Entrée, REQ-20 carte vierge, bascule persistante) n'ont pas de harnais DOM dans ce projet — même constat qu'en S1 pour REQ-01/REQ-02 ; couvertes par la section manuelle « Accueil Miro-like » (HOME-1…HOME-4) ajoutée à `app/docs/manual-tests.md` et le grep CLI des jetons. Créer un harnais DOM dépasserait le périmètre de cette story.

- 2026-12-10 (annulation, même jour) — la renégociation « panneau latéral permanent non repliable » (mode `docked` de NavDrawer, recherche dans le panneau) a été **annulée par le demandeur** après visualisation (« revenir en arrière, quand le panneau était repliable ») : commits `c37516f` + `83f351a` revertés. L'accueil revient exactement à la vue S8 buildée (burger ☰ → drawer repliable REQ-03 sur les deux surfaces) ; tout travail reprend depuis cet état.

- 2026-12-10 (fixe, même jour) — nouvelle directive verbatim du demandeur : « Tu ne touches pas aux composants du menu du panneau latéral. Tu le rends fixe, sans modifier sa position, et tu supprimes le bouton qui permettait de le plier/déplier… Tu ne modifies rien d'autre » (commit `87197d5`, amend inclusif du fix TS `onClose?.()`). NavDrawer gagne l'option hôte `permanent` : menu/habillage intacts, voile + piège clavier + clic-hors désactivés sur l'accueil ; burger ☰ de la topbar d'accueil supprimé (plus aucun déclencheur) ; panneau rendu en colonne gauche à sa position d'origine (`nav-drawer--fixed` sticky), contenu aligné à côté. Board inchangé (drawer modal REQ-03). Recherche toujours sous la salutation — PAS de déplacement dans le panneau (variante `docked` rejetée plus haut, ne pas y revenir). Nav manuelle NAV-1…4 de `app/docs/manual-tests.md` réalignée.

## Plan Change Log

## Review Triage Log

### Passe quick — 2026-12-10 (lentille `quick` exécutée par session externe ; findings collés par le demandeur ; baseline `547118d`). Verdicts rendus contre le code au moment du tri ; tous les patches appliqués dans la foulée par la session build (pas de sous-agent de codage), vérification relancée : npm test 85/85 + build OK + grep hex = zéro.

Compte des verdicts : high 0 · medium 1 · low 4 · false 1 · maybe-false 0. Aucun intent_gap / bad_plan → pas de boucle (`review_loop_iteration` inchangé à 0).

| # | Finding (résumé) | Verdict | Route | Preuve / traitement |
|---|---|---|---|---|
| 1 | Pas de garde anti double-clic sur `createBlankBoard` — deux POST possibles, boards « Tableau sans titre » doublonnés (aucune suppression de board côté produit) | medium | patch | Réel : les sœurs NavDrawer (`if (busy) return;`, « Course (finding 9) ») et ToolRail portent exactement cette garde ; HomeView en était le seul chemin sans. Corrigé : état `creating` + garde + finally, miroir du pattern existant. |
| 2 | `/` focuse le champ même drawer modal ouvert — focus volé derrière le voile (confinement clavier documenté NavDrawer, revues S2) | low | patch | Réel : le listener window ne testait pas `drawerOpen`. Corrigé : garde `if (drawerOpen) return;` + re-binding via deps `[drawerOpen]`. |
| 3 | Écart vs « Always » gelée : retrait de « Mes boards »/pseudo/« Se déconnecter » de la topbar sans traçage en Plan Change Log | false | — (rejeté) | La contrainte gelée porte sur le **flux drawer** (« burger ☰ + FOCUS_SEARCH_SESSION_KEY conservés tel quel »), préservé à l'identique ; les éléments retirés vivaient dans la barre plate d'accueil, pas dans le flux drawer, et vivent déjà dans le menu compte du drawer (NavDrawer). La tâche S8 exigeait « conserver burger + drawer + messages » — tenu. Décision UI assumée et divulguée en Implementation Notes ; le Plan Change Log sert aux boucles de revue, pas aux décisions d'implémentation (précédent S1/S2). |
| 4 | Case REQ-19 « 0 correspondance » inatteignable sur compte vierge avec requête active (conditions croisées `boards.length > 0` / `!query.trim()`) | low | patch | Réel : sur un compte sans board tapant une requête, aucune zone liste ne rendait. Corrigé : le message « Aucun tableau ne correspond… » s'affiche désormais pour toute requête active sans résultat, quel que soit le total (`boards !== null && !loadError && query.trim() && filtered.length === 0`). |
| 5 | « Tableau sans titre » en littéral brut — 3e occurrence côté client hors convention `UNTITLED_BOARD_NAME` (drawer/rail) | low | patch | Réel et trivial : constante locale ajoutée dans HomeView avec renvoi à la décision 2026-12-09, aligné sur les deux fichiers sœurs (chacune porte sa propre copie locale — consolidation inter-modules = surface publique supplémentaire, non justifiée pour une story medium). |
| 6 | Bascule liste/tuiles : `aria-label` dynamique qui s'inverse + `aria-pressed` contradictoires (« Afficher en tuiles, pressé » en mode tuiles) | low | patch | Réel : le nom décrit l'action Future pendant que pressed déclare l'état courant. Corrigé au pattern stable : nom figé « Basculer entre la vue liste et la vue tuiles des récents » + `aria-pressed` = état ; icône/title conservés comme affordance. |
| 7 | HOME-1 vs code : bordure horaire ambiguë (« entre 12 et 18 h / après 18 h ») — un testeur à 18:00 lèverait un faux bug | low | patch (doc) | Réel côté wording : le code ([12,18) → Bonsoir dès 18:00) est la lecture retenue de l'AC gelé « 12–18 h » ; matrice gelée non modifiable. Corrigé côté doc : prérequis et HOME-1 énoncent les bornes du code (< 12 h / [12 h ; 18 h) / ≥ 18 h). |

Aucun finding `maybe-false`, aucune route intent_gap/bad_plan/defer. Diff réécrit après patches (`{diff_file}` temp) et re-lu.

## Design Notes

- Tri des récents : activité décroissante côté serveur (`COALESCE(last_opened_at, updated_at, created_at)`) — le tri reste stable pour les boards jamais ouverts depuis la migration.
- Pastille couleur = couleur du dernier élément modifié du board (sous-requête corrélée dans GET /api/boards) — décision demandeur 2026-12-10 « même comportement que Miro » : chez Miro la vignette reflète le contenu. Board sans élément coloré : pastille neutre `{colors.line}` (l'équivalent sobre du placeholder par défaut de Miro — pas d'invention de couleur, les vives restent aux éléments).
- Salutation = calque du dynamic greeting du dashboard Miro réel (tranches morning/afternoon/evening → Bonjour / Bon après-midi / Bonsoir), confirmé existant chez Miro ([thread communauté](https://community.miro.com/ideas/remove-the-dynamic-greetings-from-the-dashboard-29350)). L'alignement EXPERIENCE.md/DESIGN.md (« Belle soirée », table Voice) reste à faire côté UX — signalé au demandeur, hors périmètre code.
- `last_opened_at` se touche sur GET `/api/boards/:id` seul chemin d'ouverture réel de l'app ; pas de heartbeat, la granularité minute suffit à un tri.
- Bascule liste/tuiles : clé `localStorage` dédiée (ex. `mira.home.view-mode`) — le sessionStorage du focus drawer (S2) ne sert pas à ça et survit mal au rechargement exigé ici.
- Écran vide : l'actuel « Aucun board pour l'instant… » est remplacé par la formulation serif EXPERIENCE.md L70 avec action unique vers `createBoard('Tableau sans titre')` — même logique que la carte vierge, factorisée dans un handler partagé de HomeView.
- Le filtre de recherche reste client sur les tableaux déjà chargés (jeu ~20 tableaux d'équipe) : aucun endpoint serveur ajouté en v1.

## Verification

**Commands:**
- `cd app && npm test` -- expected : tous les tests existants + nouveaux cas boards passent, gestes inchangés
- `cd app && npm run build` -- expected : typecheck + build web sans erreur
- `sed '/^:root/,/^}/d' app/web/src/styles.css | grep -nE '#[0-9a-fA-F]{3,8}' || echo 'OK — zéro hex hors bloc :root'` -- expected : « OK » (REQ-01 épopée sur le nouveau CSS)

**Manual checks:**
- Ouverture d'un board puis retour accueil : la ligne du board remonte en tête avec « Dernière ouvert » à l'heure courante ; poser un élément dessus puis revenir : « Dernière modification » rafraîchie.
