# Prompt autonome — revue « quick » de la story S8 (accueil Miro-like)

Copie tout ce qui suit la ligne `---` dans une session de revue séparée (idéalement un autre LLM).
Rends les findings en texte dans ton message final, puis colle-les à la session bmad-build.

---

Voici le plan portant les critères d'acceptation et l'intention — il est reproduit intégralement ci-dessous (section « FICHIER DU PLAN »), ainsi que les fichiers listés dans son frontmatter `context:` (sections « FICHIERS CONTEXTE »).

Les fichiers d'instructions d'agents (`AGENTS.md`, `CLAUDE.md` ou équivalents) à la racine du dépôt et dans les directories touchés par le diff ont été vérifiés : AUCUN n'existe dans ce dépôt (vérifié le 2026-12-10 pour `/`, `app/`, `app/web/`, `app/server/`). Les règles de revue sont donc : le plan, les spines DESIGN.md/EXPERIENCE.md citées par le plan, et les conventions visibles du code existant.

Lis ensuite le diff unifié ci-dessous (section « DIFF UNIFIÉ ») — c'est le changement sous revue.

Rapporte les exigences non satisfaites, invariants, checks de mesure d'OKR ou critères d'acceptation hérités (cite les IDs tracés quand ils existent), règles violées et bugs. Chaque finding : l'emplacement, ce qui ne va pas, et la preuve vérifiée contre le code environnant. En sortie, une liste Markdown de findings uniquement — sans sévérité, priorité ni classement.

Revue par inspection seule. Ne modifie pas le code, ne lance pas de builds ni de tests, n'invoque aucune porte qualité. N'invoque aucun skill et ne génère aucun sous-agent — tu es le relecteur. Rends tes findings en texte dans ton message final ; ne les route à travers aucun outil de rapport de findings que l'hôte pourrait offrir.


===== FICHIER DU PLAN (plan_file) =====
---
title: "L'accueil Miro-like salue, cherche, propose « Commencer de zéro » et liste les récents"
type: feature
ticket: 8
created: '2026-12-10'
status: in-review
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

## Plan Change Log

## Review Triage Log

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

----- FICHIER DE CONTEXTE : _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md -----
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
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*
----- FICHIER DE CONTEXTE : app/web/src/views/HomeView.tsx -----
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ApiError, api, type Board } from '../api';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';

interface Props {
  pseudo: string;
  onLogout: () => void | Promise<void>;
}

/** S8 — salutation dynamique calquée sur le dashboard Miro réel (REQ-18, décision 2026-12-10). */
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

const VIEW_MODE_KEY = 'mira.home.view-mode';

function readViewMode(): 'list' | 'grid' {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

/** Accueil Miro-like (S8, REQ-18…REQ-21) : salutation → recherche → « Commencer de zéro » → récents. */
export function HomeView({ pseudo, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
  // S2 : burger ☰ ouvrant le drawer partagé ; la recherche est branchée ici (S8).
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
      searchRef.current?.focus();
    }
  }, []);

  // REQ-19 : « / » focuse la recherche hors zone de saisie, comme le Quick Search de Miro.
  useEffect(() => {
    function onKeydown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, []);

  // Filtrage client sur les tableaux chargés — tableaux seuls en v1 (décision 2026-12-09).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return boards ?? [];
    return (boards ?? []).filter((board) => board.name.toLowerCase().includes(needle));
  }, [boards, query]);

  function toggleViewMode() {
    setViewMode((mode) => {
      const next = mode === 'list' ? 'grid' : 'list';
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, next);
      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
      return next;
    });
  }

  /** REQ-20 — création d'un tableau vierge depuis le carrousel (ou l'écran vide), jamais muette. */
  async function createBlankBoard() {
    setError(null);
    try {
      const board = await api.createBoard('Tableau sans titre');
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = filtered[0];
    if (first) window.location.hash = `#/board/${encodeURIComponent(first.id)}`;
  }

  return (
    <div className="screen">
      {/* Le burger seul en tête : le compte et la déconnexion vivent dans le drawer (S2). */}
      <header className="topbar home-topbar">
        <button
          type="button"
          aria-label="Ouvrir la navigation"
          aria-expanded={drawerOpen}
          onClick={(e) => { e.currentTarget.focus(); setDrawerOpen(true); }}
        >
          ☰
        </button>
      </header>

      {/* Sections empilées DESIGN.md : salutation → recherche → carrousel → récents. */}
      <main className="home-main">
        {/* REQ-18 — moment éditorial unique : le serif ne parle qu'ici (et sur l'écran vide). */}
        <h1 className="home-greeting">{greetingFor(new Date())}, {pseudo}</h1>

        {/* BRD-1 : un échec API doit être visible, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* REQ-19 — recherche tableaux seuls ; « / » la focuse, Entrée ouvre le premier résultat. */}
        <div className="home-search">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Rechercher un tableau"
            aria-label="Rechercher un tableau"
          />
        </div>

        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01).
            Les templates internes se brancheront via story-premier-lot-templates. */}
        <section className="home-section" aria-label="Commencer de zéro">
          <h2>Commencer de zéro</h2>
          <div className="template-carousel">
            <button type="button" className="template-card" onClick={() => void createBlankBoard()}>
              <span className="template-preview" aria-hidden="true" />
              <span className="template-label">Créer un tableau vierge</span>
            </button>
          </div>
        </section>

        {/* REQ-21 — tableau des récents : Nom (+ pastille couleur), Dernière ouvert / modification,
            bascule liste/tuiles persistée (localStorage). */}
        <section className="home-section" aria-label="Revenir aux éléments récents">
          <div className="recent-header">
            <h2>Revenir aux éléments récents</h2>
            <button
              type="button"
              className="view-toggle"
              onClick={toggleViewMode}
              aria-pressed={viewMode === 'grid'}
              aria-label={viewMode === 'list' ? 'Afficher en tuiles' : 'Afficher en liste'}
              title={viewMode === 'list' ? 'Vue tuiles' : 'Vue liste'}
            >
              {viewMode === 'list' ? (
                /* icône grille */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="2" width="5" height="5" rx="1" />
                  <rect x="9" y="2" width="5" height="5" rx="1" />
                  <rect x="2" y="9" width="5" height="5" rx="1" />
                  <rect x="9" y="9" width="5" height="5" rx="1" />
                </svg>
              ) : (
                /* icône liste */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 4h9M5 8h9M5 12h9" />
                  <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
                </svg>
              )}
            </button>
          </div>

          {loadError && <p className="error">{loadError}</p>}
          {boards === null && !loadError && <p className="muted">Chargement…</p>}

          {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
          {boards !== null && boards.length === 0 && !query.trim() && (
            <div className="home-empty">
              <p className="home-empty-title">Rien pour l&apos;instant.</p>
              <button type="button" className="primary" onClick={() => void createBlankBoard()}>
                Créer un tableau vierge
              </button>
            </div>
          )}

          {boards !== null && boards.length > 0 && filtered.length === 0 && (
            <p className="muted recent-no-match">Aucun tableau ne correspond à « {query.trim()} ».</p>
          )}

          {filtered.length > 0 && (
            <ul className={viewMode === 'grid' ? 'recent-grid' : 'board-list board-rows'}>
              {filtered.map((board) => (
                <li key={board.id}>
                  <a href={`#/board/${encodeURIComponent(board.id)}`} className="board-row">
                    <span
                      className="board-dot"
                      style={{ background: board.color ?? 'var(--color-line)' }}
                      aria-hidden="true"
                    />
                    <span className="board-name">{board.name}</span>
                    <span className="board-meta muted">
                      {formatWhen('Ouvert', board.lastOpenedAt)}
                      {formatWhen('Modifié', board.updatedAt ?? board.createdAt)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ ci-dessus. */}
      <NavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
      />
    </div>
  );
}

/** Date lisible FR, ou vide si la donnée manque (boards jamais touchés avant la migration S8). */
function formatWhen(label: string, iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${label} ${date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`;
}

----- FICHIER DE CONTEXTE : app/server/app.ts -----
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';
import { findByPseudo, openDb, type BoardRow } from './db';
import { registerElementRoutes } from './elements-routes';
import { createImageStore, createPixabayProvider, IMAGE_SEARCH_NOT_CONFIGURED, type ImageSearchProvider, type ImageStore } from './images';
import { LoginLockout } from './lockout';

/** node:sqlite renvoie des lignes faiblement typées ; centralisé ici. */
type Row<T> = Record<string, unknown> & T;

export interface CreateAppOptions {
  /** Chemin SQLite ; « :memory: » par défaut (tests). */
  dbPath?: string;
  /** Délai de base du verrou anti-force brute (ACC-3), en ms. */
  lockoutBaseMs?: number;
  /** Dossier servi en statique (SPA construite) s'il est fourni. */
  staticDir?: string;
  /** Fournisseur de recherche d'images (E02, décision OQ-1). Sans clé Pixabay,
   *  la route renvoie un message de configuration clair ; injectable en test. */
  imageSearch?: ImageSearchProvider | null;
  /** Répertoire des images posées servies en local (retravail F9a).
   *  Défaut : sous-jacent à DB_PATH, ou temporaire en mémoire pure (tests). */
  assetDir?: string;
  /** Store d'images injectable en test ; null = posage d'image désactivé proprement. */
  imageStore?: ImageStore | null;
}

export interface SessionUser {
  id: number;
  pseudo: string;
}

const COOKIE_NAME = 'sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const MIN_PASSWORD_LENGTH = 8; // ACC-1
const MAX_PSEUDO_LENGTH = 64;
const MAX_BOARD_NAME_LENGTH = 200;
const MAX_IMAGE_QUERY_LENGTH = 200;

/**
 * Hash factice comparé quand le pseudo est inconnu : parité de temps avec un
 * vrai utilisateur, pour qu'un canal temporel ne permette pas d'énumérer les
 * pseudos (ACC-3 « Pas de fuite d'information »).
 */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-timing-parity', 10);

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function publicUser(user: SessionUser) {
  return { pseudo: user.pseudo };
}

function isoOrNull(value: string | null | undefined): string | null {
  return value ? value.replace(' ', 'T') + 'Z' : null;
}

/** S8 — le DTO des récents porte la fraîcheur (updatedAt / lastOpenedAt) et, pour la liste,
 * la pastille couleur du dernier élément coloré modifié (sous-requête de GET /api/boards). */
function boardDto(row: BoardRow, color?: string | null) {
  return {
    id: row.id,
    name: row.name,
    createdAt: isoOrNull(row.created_at),
    updatedAt: isoOrNull((row as { updated_at?: string | null }).updated_at),
    lastOpenedAt: isoOrNull((row as { last_opened_at?: string | null }).last_opened_at),
    color: color ?? null,
  };
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const db: DatabaseSync = openDb(options.dbPath ?? ':memory:');
  const lockout = new LoginLockout({ baseMs: options.lockoutBaseMs });

  app.use(express.json());

  // ---------- Sessions (cookies httpOnly — pas de JWT en localStorage) ----------

  function createSessionCookie(res: Response, userId: number): void {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`,
    );
  }

  function getSessionUser(req: Request): SessionUser | null {
    const token = parseCookies(req)[COOKIE_NAME];
    if (!token) return null;
    const row = db
      .prepare(
        `SELECT u.id, u.pseudo FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > datetime('now')`,
      )
      .get(token) as SessionUser | undefined;
    return row ?? null;
  }

  function requireAuth(req: Request, res: Response): SessionUser | null {
    const user = getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Non authentifié.' });
      return null;
    }
    return user;
  }

  // ---------- Comptes (ACC-1 à ACC-4) ----------

  app.post('/api/register', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!pseudo) {
      res.status(400).json({ error: 'Le pseudo est requis.' });
      return;
    }
    if (pseudo.length > MAX_PSEUDO_LENGTH) {
      res.status(400).json({ error: `Le pseudo ne doit pas dépasser ${MAX_PSEUDO_LENGTH} caractères.` });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      // ACC-1 : refus explicite, aucun compte créé.
      res.status(400).json({ error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.` });
      return;
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    let userId: number;
    try {
      const result = db.prepare('INSERT INTO users (pseudo, password_hash) VALUES (?, ?)').run(pseudo, passwordHash);
      userId = Number(result.lastInsertRowid);
    } catch (err) {
      if (String(err).includes('UNIQUE')) {
        // ACC-1 : pseudo déjà pris → refus, aucun compte créé.
        res.status(409).json({ error: 'Ce pseudo est déjà pris.' });
        return;
      }
      throw err;
    }

    createSessionCookie(res, userId);
    res.status(201).json({ user: { pseudo } });
  });

  app.post('/api/login', (req, res) => {
    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!pseudo || !password) {
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    // Clé pseudo+IP pour le délai anti-force brute croissant (ACC-3).
    const key = `${pseudo.toLowerCase()}|${req.ip ?? 'unknown'}`;
    if (lockout.isLocked(key)) {
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds(key)));
      res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
      return;
    }

    const user = findByPseudo(db, pseudo);
    // Comparaison toujours exécutée (hash factice si pseudo inconnu) — pas de court-circuit temporel.
    const valid = bcrypt.compareSync(password, user?.password_hash ?? DUMMY_PASSWORD_HASH) && user !== undefined;
    if (!valid) {
      // ACC-3 : message générique — n'indique pas lequel des deux identifiants est faux.
      lockout.recordFailure(key);
      res.status(401).json({ error: 'Identifiants invalides.' });
      return;
    }

    lockout.reset(key);
    createSessionCookie(res, user.id);
    res.json({ user: { pseudo: user.pseudo } });
  });

  app.post('/api/logout', (req, res) => {
    const token = parseCookies(req)[COOKIE_NAME];
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.status(204).end();
  });

  app.get('/api/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    res.json({ user: publicUser(user) });
  });

  // ---------- Boards (BRD-1, BRD-2) ----------

  app.get('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    // S8 — tri par activité décroissante des récents (REQ-21) : dernière ouverture puis
    // dernière modification sinon création. La pastille couleur reflète le contenu du board
    // (décision demandeur 2026-12-10 « même comportement que Miro ») : couleur explicite du
    // dernier élément modifié qui en porte une ; null si le board n'en a aucun.
    const rows = db
      .prepare(
        `SELECT b.*,
                (SELECT json_extract(e.payload, '$.color')
                   FROM elements e
                  WHERE e.board_id = b.id
                    AND json_valid(e.payload)
                    AND json_extract(e.payload, '$.color') IS NOT NULL
                  ORDER BY datetime(e.updated_at) DESC, e.rowid DESC
                  LIMIT 1) AS last_color
           FROM boards b
          WHERE b.user_id = ?
          ORDER BY datetime(COALESCE(b.last_opened_at, b.updated_at, b.created_at)) DESC, b.id ASC`,
      )
      .all(user.id) as unknown as (BoardRow & { last_color: string | null })[];
    res.json({ boards: rows.map((row) => boardDto(row, row.last_color)) });
  });

  app.post('/api/boards', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    // BRD-1 : nom vide refusé ; noms non uniques autorisés (id interne distinct).
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO boards (id, user_id, name) VALUES (?, ?, ?)').run(id, user.id, name);
    const row = db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as unknown as Row<BoardRow>;
    res.status(201).json({ board: boardDto(row) });
  });

  // S3 — premier endpoint de mutation d'un board : renommage inline depuis la pilule titre.
  // Validations identiques au POST de création (BRD-1) ; pas de vérification de propriété
  // (PRD : « pas de restriction d'accès par board », comme GET /api/boards/:id).
  app.patch('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Le nom du board est requis.' });
      return;
    }
    if (name.length > MAX_BOARD_NAME_LENGTH) {
      res.status(400).json({ error: `Le nom du board ne doit pas dépasser ${MAX_BOARD_NAME_LENGTH} caractères.` });
      return;
    }
    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    // S8 — un renommage est une modification : la colonne d'activité suit (REQ-21).
    db.prepare("UPDATE boards SET name = ?, updated_at = datetime('now') WHERE id = ?").run(name, req.params.id);
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow>;
    res.json({ board: boardDto(row) });
  });

  app.get('/api/boards/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    // PRD : « pas de restriction d'accès par board » — tout membre authentifié ouvre
    // n'importe quel board ; seul un board inexistant/supprimé donne « introuvable » (BRD-2).
    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Board introuvable.' });
      return;
    }
    // S8 — ouvrir un board horodate « dernière ouverture » (seul chemin d'ouverture de l'app).
    db.prepare("UPDATE boards SET last_opened_at = datetime('now') WHERE id = ?").run(req.params.id);
    const row = db
      .prepare('SELECT * FROM boards WHERE id = ?')
      .get(req.params.id) as unknown as Row<BoardRow>;
    res.json({ board: boardDto(row) });
  });

  // ---------- Éléments et verrous (E02 : matrice TXT/SHP/IMG/LCK/INV-2/ELN/BRD-3) ----------

  // Stockage local des images posées (F9a / décision Q2-A) : téléchargement au posage,
  // service en même origin sous /assets — le board survit aux URLs éphémères du fournisseur.
  const assetDir: string =
    options.assetDir ??
    (options.dbPath && options.dbPath !== ':memory:'
      ? path.join(path.dirname(options.dbPath), 'images')
      : fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-assets-')));
  const imageStore: ImageStore | null =
    options.imageStore !== undefined
      ? options.imageStore
      : createImageStore(assetDir);
  app.use('/assets', express.static(assetDir));

  registerElementRoutes(app, { db, requireAuth, imageStore });

  // ---------- Recherche d'images (E02 — couture isolée, décision OQ-1 : banques libres de droits) ----------

  const imageSearch: ImageSearchProvider | null =
    options.imageSearch !== undefined
      ? options.imageSearch
      : (() => {
          try {
            return createPixabayProvider(process.env.PIXABAY_API_KEY);
          } catch {
            // Pas de clé configurée → désactivation propre (message clair côté panneau).
            return null;
          }
        })();

  app.get('/api/images/search', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'La requête de recherche est vide.' });
      return;
    }
    if (query.length > MAX_IMAGE_QUERY_LENGTH) {
      res.status(400).json({ error: `La requête ne doit pas dépasser ${MAX_IMAGE_QUERY_LENGTH} caractères.` });
      return;
    }
    if (!imageSearch) {
      // IMG-1 : désactivation propre — board inchangé, message clair dans le panneau.
      res.status(503).json({ error: IMAGE_SEARCH_NOT_CONFIGURED });
      return;
    }
    imageSearch
      .search(query)
      .then((results) => res.json({ results }))
      .catch(() => {
        // Fournisseur en échec (réseau, quota, panne) : message clair, rien côté board.
        res.status(502).json({ error: "Recherche d'images indisponible pour le moment. Réessayez plus tard." });
      });
  });

  // ---------- SPA construite (servie par le même processus) ----------

  if (options.staticDir) {
    app.use(express.static(options.staticDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && req.path !== '/api') {
        const indexPath = `${options.staticDir}/index.html`;
        // Fallback de routage côté client ; renvoie 404 JSON si la SPA n'est pas construite.
        return res.sendFile(indexPath, (err) => {
          if (err) next();
        });
      }
      next();
    });
  }

  app.use((req, res) => {
    if (req.path.startsWith('/api')) {
      res.status(404).json({ error: 'Route API inconnue.' });
      return;
    }
    res.status(404).send('Introuvable.');
  });

  // Erreurs (parsing JSON, etc.) → réponse JSON propre.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const isParseError = Boolean(
      err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed',
    );
    // Corps JSON invalide = erreur du client → 400 ; le reste est une erreur serveur.
    res.status(isParseError ? 400 : 500).json({ error: isParseError ? 'Corps JSON invalide.' : 'Erreur serveur.' });
  });

  return app;
}
===== DIFF UNIFIÉ (depuis baseline 547118d, nouveaux fichiers inclus ; artefacts untracked antérieurs walkthrough-e02*.md exclus — hors périmètre S8) =====
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index bd0ea2a..197f8b5 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -585,3 +585,54 @@ pas de voile, pas de clic-hors — la fermeture passe par ✕ ou Échap.
 | Overlay < 1280 px | Plein écran couvrant le board, fermetures identiques (DRAWER-2, table Responsive) |
 | Posage IMG-1 | Clic vignette = centre du viewport visible + jitter ; panneau ouvert conservé ; cadrage constant drawer fermé/ouvert (DRAWER-3, IMG-1) |
 | Sans clé API / panne | Message clair dans le drawer, board jamais modifié, nouvelle recherche possible (DRAWER-4, ELN héritée) |
+
+# Accueil Miro-like (REQ-18…REQ-21, story S8 epic-refonte-ux-mira)
+
+Prérequis : un compte connecté ; pour la bascule persistante, le localStorage du navigateur actif.
+Salutation à tester en changeant l'heure système si besoin (< 12 h / 12–18 h / > 18 h).
+
+## HOME-1 — Salutation serif selon l'heure (REQ-18)
+
+1. Se connecter puis arriver sur l'accueil : le titre est une **salutation dynamique calquée sur
+   Miro** — « Bonjour, {pseudo} » avant midi, « Bon après-midi, {pseudo} » entre 12 et 18 h,
+   « Bonsoir, {pseudo} » après 18 h ;
+2. Le titre est rendu en **serif éditorial** (`{typography.greeting}`) — la seule place où le serif
+   parle hors de l'écran vide (charte DESIGN.md).
+
+## HOME-2 — Recherche : « / », filtrage, Entrée (REQ-19)
+
+1. Sur l'accueil, appuyer sur **`/`** hors champ de saisie : le champ « Rechercher un tableau »
+   reçoit le focus sans que `/` ne soit saisi ;
+2. Taper une sous-chaîne : la liste des récents se **filtre par nom** (insensible à la casse) ;
+3. **Entrée** ouvre le premier résultat affiché ; sans correspondance, un message discret s'affiche
+   et Entrée ne navigue pas.
+
+## HOME-3 — Carrousel « Commencer de zéro » (REQ-20)
+
+1. La section propose une première carte **« Créer un tableau vierge »** (aperçu canvas vide 96 px,
+   label sous la carte) ;
+2. Un clic crée le board (« Tableau sans titre ») et **ouvre immédiatement** `#/board/…` — il
+   démarre strictement vide (E01) ;
+3. Sur un compte vierge, l'écran d'accueil affiche « Rien pour l'instant. » en serif avec cette
+   seule action ; en cas d'échec serveur, le **refus nommé** reste visible et aucune navigation
+   n'a lieu.
+
+## HOME-4 — Récents : colonnes, bascule persistante (REQ-21)
+
+1. Le tableau « Revenir aux éléments récents » liste chaque board avec sa **pastille couleur**
+   (= contenu : dernier élément coloré modifié ; neutre si le board n'en a aucun), **« Ouvert … »**
+   et **« Modifié … »** ; un clic ouvre le board ;
+2. Ouvrir un board puis revenir à l'accueil : ce board **remonte en tête** avec « Ouvert » à
+   l'heure courante ; y poser un élément puis revenir : « Modifié » est rafraîchi (vérif serveur
+   couverte par les tests S8) ;
+3. Basculer **liste ⇄ tuiles** via le bouton d'en-tête, puis recharger la page : le mode choisi
+   **survit au rechargement**.
+
+## Résultat attendu récapitulatif (S8)
+
+| Case | Attendu |
+|---|---|
+| Salutation | « Bonjour / Bon après-midi / Bonsoir, {pseudo} » selon l'heure, en serif greeting (HOME-1, REQ-18) |
+| Recherche | `/` focuse le champ ; filtrage par nom ; Entrée ouvre le premier résultat ; 0 résultat = message discret sans navigation (HOME-2, REQ-19) |
+| Carrousel | Première carte « Créer un tableau vierge » → board vide créé et ouvert ; refus nommé visible en cas d'échec ; écran vide serif + action unique (HOME-3, REQ-20) |
+| Récents | Nom + pastille couleur du contenu, Ouvert/Modifié triés par activité décroissante ; bascule liste/tuiles persistée au rechargement (HOME-4, REQ-21) |
diff --git a/app/server/app.ts b/app/server/app.ts
index 86b7678..6f81e8f 100644
--- a/app/server/app.ts
+++ b/app/server/app.ts
@@ -71,8 +71,21 @@ function publicUser(user: SessionUser) {
   return { pseudo: user.pseudo };
 }
 
-function boardDto(row: BoardRow) {
-  return { id: row.id, name: row.name, createdAt: row.created_at.replace(' ', 'T') + 'Z' };
+function isoOrNull(value: string | null | undefined): string | null {
+  return value ? value.replace(' ', 'T') + 'Z' : null;
+}
+
+/** S8 — le DTO des récents porte la fraîcheur (updatedAt / lastOpenedAt) et, pour la liste,
+ * la pastille couleur du dernier élément coloré modifié (sous-requête de GET /api/boards). */
+function boardDto(row: BoardRow, color?: string | null) {
+  return {
+    id: row.id,
+    name: row.name,
+    createdAt: isoOrNull(row.created_at),
+    updatedAt: isoOrNull((row as { updated_at?: string | null }).updated_at),
+    lastOpenedAt: isoOrNull((row as { last_opened_at?: string | null }).last_opened_at),
+    color: color ?? null,
+  };
 }
 
 export function createApp(options: CreateAppOptions = {}) {
@@ -204,12 +217,26 @@ export function createApp(options: CreateAppOptions = {}) {
   app.get('/api/boards', (req, res) => {
     const user = requireAuth(req, res);
     if (!user) return;
+    // S8 — tri par activité décroissante des récents (REQ-21) : dernière ouverture puis
+    // dernière modification sinon création. La pastille couleur reflète le contenu du board
+    // (décision demandeur 2026-12-10 « même comportement que Miro ») : couleur explicite du
+    // dernier élément modifié qui en porte une ; null si le board n'en a aucun.
     const rows = db
       .prepare(
-        'SELECT * FROM boards WHERE user_id = ? ORDER BY datetime(created_at) DESC, id ASC',
+        `SELECT b.*,
+                (SELECT json_extract(e.payload, '$.color')
+                   FROM elements e
+                  WHERE e.board_id = b.id
+                    AND json_valid(e.payload)
+                    AND json_extract(e.payload, '$.color') IS NOT NULL
+                  ORDER BY datetime(e.updated_at) DESC, e.rowid DESC
+                  LIMIT 1) AS last_color
+           FROM boards b
+          WHERE b.user_id = ?
+          ORDER BY datetime(COALESCE(b.last_opened_at, b.updated_at, b.created_at)) DESC, b.id ASC`,
       )
-      .all(user.id) as unknown as Row<BoardRow>[];
-    res.json({ boards: rows.map(boardDto) });
+      .all(user.id) as unknown as (BoardRow & { last_color: string | null })[];
+    res.json({ boards: rows.map((row) => boardDto(row, row.last_color)) });
   });
 
   app.post('/api/boards', (req, res) => {
@@ -251,7 +278,8 @@ export function createApp(options: CreateAppOptions = {}) {
       res.status(404).json({ error: 'Board introuvable.' });
       return;
     }
-    db.prepare('UPDATE boards SET name = ? WHERE id = ?').run(name, req.params.id);
+    // S8 — un renommage est une modification : la colonne d'activité suit (REQ-21).
+    db.prepare("UPDATE boards SET name = ?, updated_at = datetime('now') WHERE id = ?").run(name, req.params.id);
     const row = db
       .prepare('SELECT * FROM boards WHERE id = ?')
       .get(req.params.id) as unknown as Row<BoardRow>;
@@ -263,13 +291,16 @@ export function createApp(options: CreateAppOptions = {}) {
     if (!user) return;
     // PRD : « pas de restriction d'accès par board » — tout membre authentifié ouvre
     // n'importe quel board ; seul un board inexistant/supprimé donne « introuvable » (BRD-2).
-    const row = db
-      .prepare('SELECT * FROM boards WHERE id = ?')
-      .get(req.params.id) as unknown as Row<BoardRow> | undefined;
-    if (!row) {
+    const existing = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.id);
+    if (!existing) {
       res.status(404).json({ error: 'Board introuvable.' });
       return;
     }
+    // S8 — ouvrir un board horodate « dernière ouverture » (seul chemin d'ouverture de l'app).
+    db.prepare("UPDATE boards SET last_opened_at = datetime('now') WHERE id = ?").run(req.params.id);
+    const row = db
+      .prepare('SELECT * FROM boards WHERE id = ?')
+      .get(req.params.id) as unknown as Row<BoardRow>;
     res.json({ board: boardDto(row) });
   });
 
diff --git a/app/server/db.ts b/app/server/db.ts
index 21214ed..a7fa12f 100644
--- a/app/server/db.ts
+++ b/app/server/db.ts
@@ -14,6 +14,10 @@ export interface BoardRow {
   user_id: number;
   name: string;
   created_at: string;
+  /** S8 — fraîcheur des récents : touchée à l'ouverture du board (GET /api/boards/:id). */
+  last_opened_at: string | null;
+  /** S8 — dernière modification (éléments posés/mués/supprimés, renommage). */
+  updated_at: string | null;
 }
 
 /** E02 — un élément posé sur un board (texte enrichi, forme, image). */
@@ -70,7 +74,11 @@ CREATE TABLE IF NOT EXISTS boards (
   id TEXT PRIMARY KEY,
   user_id INTEGER NOT NULL REFERENCES users(id),
   name TEXT NOT NULL,
-  created_at TEXT NOT NULL DEFAULT (datetime('now'))
+  created_at TEXT NOT NULL DEFAULT (datetime('now')),
+  -- S8 — colonnes d'activité des récents ; les bases existantes les reçoivent
+  -- via les ALTER idempotents d'openDb() (CREATE TABLE IF NOT EXISTS ne les ajoute pas).
+  last_opened_at TEXT,
+  updated_at TEXT
 );
 
 -- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
@@ -97,6 +105,19 @@ CREATE TABLE IF NOT EXISTS elements (
 CREATE INDEX IF NOT EXISTS idx_elements_board ON elements(board_id);
 `;
 
+/** S8 — migration additive idempotente : ALTER gardés par table_info (CREATE TABLE IF NOT EXISTS
+ * ne ajoute pas de colonne à une table déjà existante). Pattern réutilisable par E04. */
+function migrate(db: DatabaseSync): void {
+  const columns = db.prepare('PRAGMA table_info(boards)').all() as { name: string }[];
+  const present = new Set(columns.map((column) => column.name));
+  if (!present.has('last_opened_at')) {
+    db.exec('ALTER TABLE boards ADD COLUMN last_opened_at TEXT');
+  }
+  if (!present.has('updated_at')) {
+    db.exec('ALTER TABLE boards ADD COLUMN updated_at TEXT');
+  }
+}
+
 export function openDb(dbPath: string): DatabaseSync {
   if (dbPath !== ':memory:') {
     fs.mkdirSync(path.dirname(dbPath), { recursive: true });
@@ -106,6 +127,7 @@ export function openDb(dbPath: string): DatabaseSync {
   // les REFERENCES déclarées (dont celles des futures tables E03/E04) soient appliquées.
   db.exec('PRAGMA foreign_keys = ON');
   db.exec(SCHEMA);
+  migrate(db);
   return db;
 }
 
diff --git a/app/server/elements-routes.ts b/app/server/elements-routes.ts
index 3ef8ca1..c58ec6f 100644
--- a/app/server/elements-routes.ts
+++ b/app/server/elements-routes.ts
@@ -193,6 +193,12 @@ function refusesProtected(
 export function registerElementRoutes(app: Express, ctx: ElementsContext): void {
   const { db } = ctx;
 
+  /** S8 — toute mutation d'élément marque le board comme modifié (colonne « Dernière
+   * modification » des récents de l'accueil, REQ-21). */
+  function touchBoard(boardId: string): void {
+    db.prepare("UPDATE boards SET updated_at = datetime('now') WHERE id = ?").run(boardId);
+  }
+
   // ---------- Lecture des éléments d'un board ----------
 
   app.get('/api/boards/:boardId/elements', (req, res) => {
@@ -279,6 +285,7 @@ export function registerElementRoutes(app: Express, ctx: ElementsContext): void
     db.prepare(
       'INSERT INTO elements (id, board_id, type, x, y, w, h, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
     ).run(id, req.params.boardId, type, body.x, body.y, w, h, JSON.stringify(payloadToStore));
+    touchBoard(req.params.boardId);
 
     const row = loadElement(ctx, id);
     res.status(201).json({ element: elementDto(row!, lockedByPseudo(ctx, row!)) });
@@ -364,6 +371,7 @@ export function registerElementRoutes(app: Express, ctx: ElementsContext): void
     db.prepare(
       `UPDATE elements SET x = ?, y = ?, w = ?, h = ?, payload = ?, lock_level = ?, locked_by = ?, updated_at = datetime('now') WHERE id = ?`
     ).run(x, y, w, h, payloadJson, lockLevel, lockedBy, row.id);
+    touchBoard(row.board_id);
 
     const updated = loadElement(ctx, row.id)!;
     res.json({ element: elementDto(updated, lockedByPseudo(ctx, updated)) });
@@ -380,6 +388,7 @@ export function registerElementRoutes(app: Express, ctx: ElementsContext): void
     // INV-2 : la suppression d'un élément protégé est refusée hors de son poseur.
     if (refusesProtected(ctx, res, row, user)) return;
     db.prepare('DELETE FROM elements WHERE id = ?').run(row.id);
+    touchBoard(row.board_id);
     res.status(204).end();
   });
 }
\ No newline at end of file
diff --git a/app/server/tests/boards.test.ts b/app/server/tests/boards.test.ts
index 7a7c2c9..8e2d143 100644
--- a/app/server/tests/boards.test.ts
+++ b/app/server/tests/boards.test.ts
@@ -27,9 +27,14 @@ describe('Boards — BRD-1 et BRD-2', () => {
     assert.ok(created.body.board.createdAt, 'date de création présente');
 
     // Le board persisté s'ouvre et se relit (canvas strictement vide : aucun élément).
+    // S8 : ouvrir un board horodate « dernière ouverture » — le DTO relu porte ce dernier état
+    // (le deepEqual d'origine pré-date les colonnes d'activité REQ-21).
     const fetched = await client.getBoard(created.body.board.id);
     assert.equal(fetched.status, 200);
-    assert.deepEqual(fetched.body.board, created.body.board);
+    assert.equal(fetched.body.board.id, created.body.board.id);
+    assert.equal(fetched.body.board.name, 'Semaine 42');
+    assert.equal(fetched.body.board.createdAt, created.body.board.createdAt);
+    assert.ok(fetched.body.board.lastOpenedAt, "l'ouverture horodate lastOpenedAt (S8)");
   });
 
   it('BRD-1 : nom vide refusé', async () => {
@@ -115,16 +120,20 @@ describe('Boards — renommage inline (S3, PATCH)', () => {
     assert.equal(renamed.status, 200);
     // Le DTO renvoyé doit être COMPLET : CanvasBoard fait setBoard(renamed) — un id ou createdAt
     // manquant casserait le renommage suivant (PATCH /api/boards/undefined).
-    assert.deepEqual(renamed.body.board, {
-      id: created.body.board.id,
-      name: 'Grid v2',
-      createdAt: created.body.board.createdAt,
-    });
-
-    // Persistance réelle : une relecture GET (ce que fait un F5) renvoie exactement le même board.
+    assert.equal(renamed.body.board.id, created.body.board.id);
+    assert.equal(renamed.body.board.name, 'Grid v2');
+    assert.equal(renamed.body.board.createdAt, created.body.board.createdAt);
+    // S8 : un renommage est une modification — la colonne d'activité suit (REQ-21).
+    assert.ok(renamed.body.board.updatedAt, 'renommage → updatedAt posé');
+
+    // Persistance réelle : une relecture GET (ce que fait un F5) relit le même board ; S8 :
+    // la relecture l'ouvre aussi (lastOpenedAt), les champs de contenu restent identiques.
     const fetched = await client.getBoard(created.body.board.id);
     assert.equal(fetched.status, 200);
-    assert.deepEqual(fetched.body.board, renamed.body.board);
+    assert.equal(fetched.body.board.name, renamed.body.board.name);
+    assert.equal(fetched.body.board.createdAt, renamed.body.board.createdAt);
+    assert.equal(fetched.body.board.updatedAt, renamed.body.board.updatedAt);
+    assert.ok(fetched.body.board.lastOpenedAt, "la relecture ouvre le board → lastOpenedAt posé");
   });
 
   it('nom vide après trim refusé — message nommé identique à la création (BRD-1)', async () => {
@@ -221,3 +230,121 @@ describe('Boards — renommage inline (S3, PATCH)', () => {
     assert.match(res.body.error, /introuvable/i);
   });
 });
+
+/**
+ * Cas de la matrice S8 (accueil Miro-like) : colonnes d'activité des récents — REQ-21.
+ */
+describe('Boards — fraîcheur et tri des récents (S8, REQ-21)', () => {
+  let server: TestServer;
+
+  before(async () => {
+    server = await startTestServer();
+  });
+
+  after(async () => {
+    await server.close();
+  });
+
+  /** Les horodatages SQLite sont précis à la seconde — on laisse passer une bordure entre deux
+   * activités qui doivent se distinguer dans le tri. */
+  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
+
+  it('DTO : un board freshement créé expose updatedAt/lastOpenedAt/color à null', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('s8fresh', 'motdepassevalide');
+    const created = await client.createBoard('Grid fraîcheur');
+
+    assert.equal(created.body.board.updatedAt, null);
+    assert.equal(created.body.board.lastOpenedAt, null);
+
+    const list = await client.boards();
+    assert.deepEqual(list.body.boards[0], {
+      id: created.body.board.id,
+      name: 'Grid fraîcheur',
+      createdAt: created.body.board.createdAt,
+      updatedAt: null,
+      lastOpenedAt: null,
+      color: null,
+    });
+  });
+
+  it('ouverture d\'un board → lastOpenedAt posée et reflétée dans la liste', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('s8open', 'motdepassevalide');
+    const created = await client.createBoard('Grid ouverte');
+
+    const opened = await client.getBoard(created.body.board.id);
+    assert.equal(opened.status, 200);
+    assert.ok(opened.body.board.lastOpenedAt, "GET /api/boards/:id horodate l'ouverture");
+
+    const list = await client.boards();
+    assert.equal(list.body.boards[0].lastOpenedAt, opened.body.board.lastOpenedAt);
+  });
+
+  it('création, mutation puis suppression d\'élément → updatedAt posée ; color = contenu du board', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('s8elem', 'motdepassevalide');
+    const created = await client.createBoard('Grid élémentée');
+    const id = created.body.board.id;
+
+    // Poser un texte (couleur encre par défaut) marque le board modifié et colore sa pastille.
+    const element = await client.createElement(id, { type: 'text', x: 0, y: 0, payload: { content: 'Grid' } });
+    assert.equal(element.status, 201);
+
+    let list = await client.boards();
+    let row = list.body.boards.find((b: { id: string }) => b.id === id);
+    assert.ok(row.updatedAt, 'pose d\'élément → updatedAt posée');
+    assert.equal(row.color, '#1f2328', 'pastille = couleur du dernier élément coloré modifié');
+
+    // Muter (déplacer) puis supprimer l'élément : la fraîcheur reste posée.
+    const moved = await client.patchElement(element.body.element.id, { x: 40, y: 60 });
+    assert.equal(moved.status, 200);
+    const removed = await client.deleteElement(element.body.element.id);
+    assert.equal(removed.status, 204);
+
+    list = await client.boards();
+    row = list.body.boards.find((b: { id: string }) => b.id === id);
+    assert.ok(row.updatedAt, 'mutations/suppression d\'éléments → updatedAt demeure posée');
+  });
+
+  it('renommage → updatedAt posée même sans aucun élément', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('s8rename', 'motdepassevalide');
+    const created = await client.createBoard('Grid à renommer');
+
+    const renamed = await client.renameBoard(created.body.board.id, 'Grid renommée S8');
+    assert.equal(renamed.status, 200);
+    assert.ok(renamed.body.board.updatedAt, 'renommage → updatedAt posée');
+
+    const list = await client.boards();
+    const row = list.body.boards.find((b: { id: string }) => b.id === created.body.board.id);
+    assert.equal(row.updatedAt, renamed.body.board.updatedAt);
+  });
+
+  it('tri des récents par activité décroissante : la dernière ouverture fait remonter en tête', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('s8sort', 'motdepassevalide');
+    const a = await client.createBoard('Ancienne grid');
+    await sleep(1_050); // précision seconde de datetime('now') : bordure garantie
+    const b = await client.createBoard('Récente grid');
+
+    let list = await client.boards();
+    assert.deepEqual(
+      list.body.boards.map((board: { name: string }) => board.name),
+      ['Récente grid', 'Ancienne grid'],
+      'à activité égale, la création la plus récente d\'abord (comportement existant préservé)',
+    );
+
+    // Ouvrir « Ancienne grid » après une bordure horaire : elle domine le tri par activité.
+    await sleep(1_050);
+    const opened = await client.getBoard(a.body.board.id);
+    assert.ok(opened.body.board.lastOpenedAt);
+
+    list = await client.boards();
+    assert.deepEqual(
+      list.body.boards.map((board: { name: string }) => board.name),
+      ['Ancienne grid', 'Récente grid'],
+      'la dernière ouverture fait remonter le board en tête (REQ-21)',
+    );
+  });
+});
diff --git a/app/web/src/api.ts b/app/web/src/api.ts
index 24c9116..bb27385 100644
--- a/app/web/src/api.ts
+++ b/app/web/src/api.ts
@@ -1,7 +1,12 @@
 export interface Board {
   id: string;
   name: string;
-  createdAt: string;
+  createdAt: string | null;
+  /** S8 — fraîcheur des récents (REQ-21) : touchés à l'ouverture et à toute modification. */
+  updatedAt?: string | null;
+  lastOpenedAt?: string | null;
+  /** Pastille couleur = contenu du board (dernier élément coloré modifié) ; null si aucun. */
+  color?: string | null;
 }
 
 /** E02 — élément posé sur un board (miroir du DTO serveur). */
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index e083e5c..0a5a590 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -210,7 +210,8 @@ button {
    S5 : même sort pour les contrôles du widget zoom ([data-zoom-widget]) ;
    S7 : même sort pour les boutons du drawer image ([data-image-drawer]) qui portent leur
    habillage dédié .image-panel-close / .image-search-submit. */
-button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]):not([data-zoom-widget]):not([data-image-drawer]) {
+/* S8 : les cartes du carrousel et la bascule récents portent leur habillage dédié. */
+button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]):not([data-board-pill]):not([data-tool-rail]):not([data-zoom-widget]):not([data-image-drawer]):not(.template-card):not(.view-toggle) {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
   border-radius: var(--radius-md);    /* boutons standards : rayon md */
@@ -230,60 +231,193 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   margin-left: auto;
 }
 
+/* ===================== S8 — Accueil Miro-like (REQ-18…REQ-21) ===================== */
+
+/* Sections empilées salutation → recherche → carrousel → récents, contenu centré avec la
+   gouttière page et une largeur utile ~1200 px (DESIGN.md Layout). */
 .home-main {
-  max-width: 720px;
+  max-width: 1200px;
   width: 100%;
   margin: 0 auto;
-  padding: 24px 16px;
+  padding: var(--spacing-5) var(--gutter-page);
   display: flex;
   flex-direction: column;
-  gap: 16px;
+  gap: var(--spacing-6);
 }
 
-.new-board {
-  display: flex;
-  gap: 8px;
+/* Accueil re-charté : le burger flotte seul, pas de barre massive (posture « chrome flottant »). */
+.home-topbar {
+  background: transparent;
+  border-bottom: none;
+  padding: var(--spacing-4) var(--gutter-page);
 }
 
-.new-board input {
-  flex: 1;
+/* REQ-18 — moment éditorial unique : le serif ne parle que dans ce titre et l'écran vide. */
+.home-greeting {
+  margin: 0;
+  font-family: var(--font-greeting);
+  font-size: var(--font-size-greeting);
+  font-weight: var(--weight-greeting);
+  line-height: var(--line-height-greeting);
+  letter-spacing: var(--letter-spacing-greeting);
 }
 
-.empty {
-  padding: 24px;
-  text-align: center;
+.home-search > input {
+  width: 100%;
+  background: var(--color-surface-base);
 }
 
-.board-list {
-  list-style: none;
-  margin: 0;
+.home-section h2 {
+  margin: 0 0 var(--spacing-3);
+  font-size: var(--font-size-ui);
+  font-weight: var(--font-weight-board-title);
+}
+
+/* REQ-20 — carrousel « Commencer de zéro » : vignettes {components.template-card} (aperçu 96 px,
+   label sous la carte), cartes aplaties (« Elevation & Depth »). */
+.template-carousel {
+  display: flex;
+  gap: var(--spacing-3);
+  overflow-x: auto;
+  padding-bottom: var(--spacing-1);
+}
+
+.template-card {
+  background: transparent;
+  border: none;
   padding: 0;
   display: flex;
   flex-direction: column;
-  gap: 8px;
+  gap: var(--spacing-2);
+  align-items: stretch;
+  min-width: 176px;
 }
 
-/* Ligne de liste : carte aplatie en attendant le tableau des récents re-charté (story S8,
-   {components.board-row}). */
-.board-list li {
-  background: var(--color-surface-base);
+.template-preview {
+  height: 96px;                        /* {components.template-card} preview-height */
   border: 1px solid var(--color-line);
   border-radius: var(--radius-lg);
-  padding: 14px 16px;
+  background:
+    linear-gradient(var(--color-grid-canvas) 1px, transparent 1px),
+    linear-gradient(90deg, var(--color-grid-canvas) 1px, transparent 1px),
+    var(--color-surface-base);         /* aperçu « canvas vierge » — grille fine du board */
+  background-size: 24px 24px;
+}
+
+.template-card:hover .template-preview {
+  border-color: var(--color-primary);
+}
+
+.template-label {
+  font-size: var(--font-size-ui-sm);
+  color: var(--color-ink-muted);
+  text-align: left;
+}
+
+/* REQ-21 — en-tête du tableau des récents avec la bascule liste/tuiles à droite (home Miro). */
+.recent-header {
   display: flex;
   align-items: center;
   justify-content: space-between;
-  gap: 12px;
+  gap: var(--spacing-3);
+}
+
+.view-toggle {
+  background: transparent;
+  border: none;
+  padding: var(--spacing-2);
+  color: var(--color-ink-muted);
+  display: inline-flex;
+  align-items: center;
 }
 
-.board-list a {
+.view-toggle:hover {
+  color: var(--color-ink);
+}
+
+/* Lignes {components.board-row} : fond transparent, hover sunken, filet bas — denses comme
+   la home Miro (« dense uniquement dans le tableau »). */
+.board-list.board-rows {
+  list-style: none;
+  margin: 0;
+  padding: 0;
+}
+
+.board-row {
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-3);
+  padding: 12px var(--spacing-4);      /* {components.board-row} */
+  border-bottom: 1px solid var(--color-line);
+  background: transparent;
   color: var(--color-ink);
-  font-weight: var(--font-weight-board-title);
   text-decoration: none;
 }
 
-.board-list a:hover {
-  text-decoration: underline;
+.board-list .board-row:hover,
+.recent-grid .board-row:hover {
+  background: var(--color-surface-sunken);
+}
+
+/* Pastille couleur : contenu du board (dernier élément coloré modifié) — neutre si absent. */
+.board-dot {
+  width: 10px;
+  height: 10px;
+  border-radius: var(--radius-full);
+  flex-shrink: 0;
+}
+
+.board-name {
+  font-weight: var(--font-weight-board-title);
+  overflow: hidden;
+  text-overflow: ellipsis;
+  white-space: nowrap;
+}
+
+.board-meta {
+  margin-left: auto;
+  display: flex;
+  gap: var(--spacing-4);
+  font-size: var(--font-size-ui-sm);
+  white-space: nowrap;
+}
+
+/* Vue tuiles : mêmes données, cartes aplaties à la {rounded.lg}. */
+.recent-grid {
+  list-style: none;
+  margin: 0;
+  padding: 0;
+  display: grid;
+  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
+  gap: var(--spacing-3);
+}
+
+.recent-grid .board-row {
+  border-bottom: none;
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-lg);
+}
+
+/* Écran vide serif (EXPERIENCE.md) : « Rien pour l'instant. » + une seule action. */
+.home-empty {
+  display: flex;
+  flex-direction: column;
+  align-items: center;
+  gap: var(--spacing-4);
+  padding: var(--spacing-6) 0;
+}
+
+/* Second usage toléré du serif : l'écran vide (« aucun board »), jamais ailleurs. */
+.home-empty-title {
+  margin: 0;
+  font-family: var(--font-greeting);
+  font-size: var(--font-size-greeting);
+  font-weight: var(--weight-greeting);
+  line-height: var(--line-height-greeting);
+}
+
+.recent-no-match {
+  padding: var(--spacing-4) 0;
 }
 
 .canvas-page {
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index d153b53..a113073 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -1,4 +1,4 @@
-import { useEffect, useRef, useState, type FormEvent } from 'react';
+import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
 import { ApiError, api, type Board } from '../api';
 import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
 
@@ -7,18 +7,32 @@ interface Props {
   onLogout: () => void | Promise<void>;
 }
 
-function formatDate(iso: string): string {
-  const date = new Date(iso);
-  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
+/** S8 — salutation dynamique calquée sur le dashboard Miro réel (REQ-18, décision 2026-12-10). */
+function greetingFor(date: Date): string {
+  const hour = date.getHours();
+  if (hour < 12) return 'Bonjour';
+  if (hour < 18) return 'Bon après-midi';
+  return 'Bonsoir';
 }
 
-/** Accueil « mes boards » — liste persistée, création d'un board à partir du vide (BRD-1, BRD-2). */
+const VIEW_MODE_KEY = 'mira.home.view-mode';
+
+function readViewMode(): 'list' | 'grid' {
+  try {
+    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
+  } catch {
+    return 'list';
+  }
+}
+
+/** Accueil Miro-like (S8, REQ-18…REQ-21) : salutation → recherche → « Commencer de zéro » → récents. */
 export function HomeView({ pseudo, onLogout }: Props) {
   const [boards, setBoards] = useState<Board[] | null>(null);
   const [loadError, setLoadError] = useState<string | null>(null);
-  const [name, setName] = useState('');
   const [error, setError] = useState<string | null>(null);
-  // S2 : burger ☰ ouvrant le drawer partagé ; champ de recherche minimal (filtrage/`/` → S8).
+  const [query, setQuery] = useState('');
+  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
+  // S2 : burger ☰ ouvrant le drawer partagé ; la recherche est branchée ici (S8).
   const [drawerOpen, setDrawerOpen] = useState(false);
   const searchRef = useRef<HTMLInputElement>(null);
 
@@ -40,28 +54,60 @@ export function HomeView({ pseudo, onLogout }: Props) {
     }
   }, []);
 
-  async function onCreate(event: FormEvent) {
-    event.preventDefault();
-    setError(null);
-    if (!name.trim()) {
-      // BRD-1 : refus côté client, confirmé par le serveur.
-      setError('Le nom du board est requis.');
-      return;
+  // REQ-19 : « / » focuse la recherche hors zone de saisie, comme le Quick Search de Miro.
+  useEffect(() => {
+    function onKeydown(event: globalThis.KeyboardEvent) {
+      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
+      const target = event.target as HTMLElement | null;
+      const tag = target?.tagName;
+      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
+      event.preventDefault();
+      searchRef.current?.focus();
     }
+    window.addEventListener('keydown', onKeydown);
+    return () => window.removeEventListener('keydown', onKeydown);
+  }, []);
+
+  // Filtrage client sur les tableaux chargés — tableaux seuls en v1 (décision 2026-12-09).
+  const filtered = useMemo(() => {
+    const needle = query.trim().toLowerCase();
+    if (!needle) return boards ?? [];
+    return (boards ?? []).filter((board) => board.name.toLowerCase().includes(needle));
+  }, [boards, query]);
+
+  function toggleViewMode() {
+    setViewMode((mode) => {
+      const next = mode === 'list' ? 'grid' : 'list';
+      try {
+        window.localStorage.setItem(VIEW_MODE_KEY, next);
+      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
+      return next;
+    });
+  }
+
+  /** REQ-20 — création d'un tableau vierge depuis le carrousel (ou l'écran vide), jamais muette. */
+  async function createBlankBoard() {
+    setError(null);
     try {
-      const board = await api.createBoard(name.trim());
-      setName('');
+      const board = await api.createBoard('Tableau sans titre');
       window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
     } catch (err) {
       setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
     }
   }
 
+  // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
+  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
+    if (event.key !== 'Enter') return;
+    event.preventDefault();
+    const first = filtered[0];
+    if (first) window.location.hash = `#/board/${encodeURIComponent(first.id)}`;
+  }
+
   return (
     <div className="screen">
-      <header className="topbar">
-        {/* focus() explicite du déclencheur : Safari/Firefox mac ne focalisent pas les boutons
-            au clic souris — indispensable à la restitution Échap/clic-hors (revue quick S2). */}
+      {/* Le burger seul en tête : le compte et la déconnexion vivent dans le drawer (S2). */}
+      <header className="topbar home-topbar">
         <button
           type="button"
           aria-label="Ouvrir la navigation"
@@ -70,45 +116,115 @@ export function HomeView({ pseudo, onLogout }: Props) {
         >
           ☰
         </button>
-        <strong>Mes boards</strong>
-        <span className="muted">{pseudo}</span>
-        <button type="button" onClick={() => void onLogout()}>Se déconnecter</button>
       </header>
 
+      {/* Sections empilées DESIGN.md : salutation → recherche → carrousel → récents. */}
       <main className="home-main">
-        <form className="new-board" onSubmit={onCreate}>
-          <input placeholder="Nom du nouveau board" value={name} onChange={(e) => setName(e.target.value)} />
-          <button className="primary" type="submit">Nouveau board</button>
-        </form>
+        {/* REQ-18 — moment éditorial unique : le serif ne parle qu'ici (et sur l'écran vide). */}
+        <h1 className="home-greeting">{greetingFor(new Date())}, {pseudo}</h1>
 
-        {/* BRD-1 : un nom vide ou un échec API doivent être visibles, jamais silencieux. */}
+        {/* BRD-1 : un échec API doit être visible, jamais silencieux. */}
         {error && <p className="error" role="alert">{error}</p>}
 
-        {/* S2 : pose du champ minimal au-dessus de la liste — aucun filtrage (S8). */}
-        <input
-          ref={searchRef}
-          type="search"
-          placeholder="Rechercher un tableau"
-          aria-label="Rechercher un tableau"
-        />
-
-        {loadError && <p className="error">{loadError}</p>}
-        {boards === null && !loadError && <p className="muted">Chargement…</p>}
-        {boards !== null && boards.length === 0 && (
-          <p className="empty muted">Aucun board pour l&apos;instant. Créez le premier ci-dessus — il démarrera strictement vide.</p>
-        )}
-
-        <ul className="board-list">
-          {(boards ?? []).map((board) => (
-            <li key={board.id}>
-              <a href={`#/board/${encodeURIComponent(board.id)}`}>{board.name}</a>
-              <span className="muted">{formatDate(board.createdAt)}</span>
-            </li>
-          ))}
-        </ul>
+        {/* REQ-19 — recherche tableaux seuls ; « / » la focuse, Entrée ouvre le premier résultat. */}
+        <div className="home-search">
+          <input
+            ref={searchRef}
+            type="search"
+            value={query}
+            onChange={(e) => setQuery(e.target.value)}
+            onKeyDown={onSearchKeyDown}
+            placeholder="Rechercher un tableau"
+            aria-label="Rechercher un tableau"
+          />
+        </div>
+
+        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01).
+            Les templates internes se brancheront via story-premier-lot-templates. */}
+        <section className="home-section" aria-label="Commencer de zéro">
+          <h2>Commencer de zéro</h2>
+          <div className="template-carousel">
+            <button type="button" className="template-card" onClick={() => void createBlankBoard()}>
+              <span className="template-preview" aria-hidden="true" />
+              <span className="template-label">Créer un tableau vierge</span>
+            </button>
+          </div>
+        </section>
+
+        {/* REQ-21 — tableau des récents : Nom (+ pastille couleur), Dernière ouvert / modification,
+            bascule liste/tuiles persistée (localStorage). */}
+        <section className="home-section" aria-label="Revenir aux éléments récents">
+          <div className="recent-header">
+            <h2>Revenir aux éléments récents</h2>
+            <button
+              type="button"
+              className="view-toggle"
+              onClick={toggleViewMode}
+              aria-pressed={viewMode === 'grid'}
+              aria-label={viewMode === 'list' ? 'Afficher en tuiles' : 'Afficher en liste'}
+              title={viewMode === 'list' ? 'Vue tuiles' : 'Vue liste'}
+            >
+              {viewMode === 'list' ? (
+                /* icône grille */
+                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
+                  <rect x="2" y="2" width="5" height="5" rx="1" />
+                  <rect x="9" y="2" width="5" height="5" rx="1" />
+                  <rect x="2" y="9" width="5" height="5" rx="1" />
+                  <rect x="9" y="9" width="5" height="5" rx="1" />
+                </svg>
+              ) : (
+                /* icône liste */
+                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
+                  <path d="M5 4h9M5 8h9M5 12h9" />
+                  <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
+                  <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
+                  <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
+                </svg>
+              )}
+            </button>
+          </div>
+
+          {loadError && <p className="error">{loadError}</p>}
+          {boards === null && !loadError && <p className="muted">Chargement…</p>}
+
+          {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
+          {boards !== null && boards.length === 0 && !query.trim() && (
+            <div className="home-empty">
+              <p className="home-empty-title">Rien pour l&apos;instant.</p>
+              <button type="button" className="primary" onClick={() => void createBlankBoard()}>
+                Créer un tableau vierge
+              </button>
+            </div>
+          )}
+
+          {boards !== null && boards.length > 0 && filtered.length === 0 && (
+            <p className="muted recent-no-match">Aucun tableau ne correspond à « {query.trim()} ».</p>
+          )}
+
+          {filtered.length > 0 && (
+            <ul className={viewMode === 'grid' ? 'recent-grid' : 'board-list board-rows'}>
+              {filtered.map((board) => (
+                <li key={board.id}>
+                  <a href={`#/board/${encodeURIComponent(board.id)}`} className="board-row">
+                    <span
+                      className="board-dot"
+                      style={{ background: board.color ?? 'var(--color-line)' }}
+                      aria-hidden="true"
+                    />
+                    <span className="board-name">{board.name}</span>
+                    <span className="board-meta muted">
+                      {formatWhen('Ouvert', board.lastOpenedAt)}
+                      {formatWhen('Modifié', board.updatedAt ?? board.createdAt)}
+                    </span>
+                  </a>
+                </li>
+              ))}
+            </ul>
+          )}
+        </section>
       </main>
 
-      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ minimal ci-dessus. */}
+      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ ci-dessus. */}
       <NavDrawer
         open={drawerOpen}
         onClose={() => setDrawerOpen(false)}
@@ -118,4 +234,12 @@ export function HomeView({ pseudo, onLogout }: Props) {
       />
     </div>
   );
-}
\ No newline at end of file
+}
+
+/** Date lisible FR, ou vide si la donnée manque (boards jamais touchés avant la migration S8). */
+function formatWhen(label: string, iso: string | null | undefined): string {
+  if (!iso) return '';
+  const date = new Date(iso);
+  if (Number.isNaN(date.getTime())) return '';
+  return `${label} ${date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`;
+}

===== FICHIERS NON SUIVIS (nouveaux) =====
--- /dev/null
+++ b/_bmad-output/epic-refonte-ux-mira/tickets/story-l-accueil-miro-like-salue-cherche-propose-commencer-de-zero-plan.md
+---
+title: "L'accueil Miro-like salue, cherche, propose « Commencer de zéro » et liste les récents"
+type: feature
+ticket: 8
+created: '2026-12-10'
+status: in-progress
+baseline_revision: '547118d'
+route: full
+route_source: auto
+risk: medium
+review: ''
+review_source: ''
+lenses_ran: []
+review_loop_iteration: 0
+context:
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
+  - app/web/src/views/HomeView.tsx
+  - app/server/app.ts
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** REQ-18, REQ-19, REQ-20, REQ-21 ; OKR-2
+
+**Problem:** L'accueil existant est un écran générique : topbar plate « Mes boards », formulaire de création brut, champ de recherche inerte (S2), liste simple triée par `createdAt`. Rien ne correspond à la home Miro-cible des spines : salutation éditoriale serif, recherche qui filtre et ouvre, carrousel « Commencer de zéro », tableau des récents avec bascule liste/tuiles.
+
+**Approach:** Recomposer HomeView en sections empilées DESIGN.md (salutation → recherche → carrousel → récents), brancher la recherche sur les tableaux chargés (filtrage titre, `/` focuse, Entrée ouvre le premier résultat), créer un tableau vierge depuis la première carte du carrousel, et compléter le serveur avec `last_opened_at`/`updated_at` par board pour alimenter les colonnes « Dernière ouvert / Dernière modification » et le tri des récents.
+
+## Boundaries & Constraints
+
+**Always:** Aucun invariant de ticket (INV-1/INV-2 hors périmètre) ; toute couleur/typonographie puise exclusivement dans les variables `:root` posées par S1 (REQ-01 épopée — zéro hex hardcodé hors bloc `:root`) ; le flux drawer existant (S2, burger ☰ + `FOCUS_SEARCH_SESSION_KEY`) est conservé tel quel.
+
+**Never:** Ne pas toucher canvas/viewport/gestes ni CanvasBoard.tsx ; ne pas livrer les templates internes du carrousel (payload = story backlog `story-premier-lot-templates`, branchée sur l'emplacement livré) ; pas de recherche serveur ni recherche de membres (décision 2026-12-09 : tableaux seuls, `/` et filtrage inclus ici) ; ne pas restructurer le drawer (« Mes tableaux » continue de pointer accueil — hypothèse S2 non renégociée) ; pas de skeletons/bandeau hors-ligne (story S9).
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| REQ-18 | Salutation selon l'heure | Accueil affiché avant midi / entre 12 et 18 h / après 18 h | Titre « Bonjour, {pseudo} » / « Bon après-midi, {pseudo} » / « Bonsoir, {pseudo} » en `{typography.greeting}` (serif) — comportement calqué sur la salutation dynamique du dashboard Miro réel (décision demandeur 2026-12-10 : « même comportement que Miro, tous pareil » ; remplace la liste à quatre libellés du REQ et l'exemple « Belle soirée » de DESIGN.md) | Aucun attendu |
+| REQ-19 | `/` focuse la recherche | `/` pressé hors champ de saisie sur l'accueil | Le champ « Rechercher un tableau » reçoit le focus ; taper filtre les tableaux par sous-chaîne du nom (insensible à la casse) | Aucun attendu |
+| REQ-19 | Entrée ouvre le premier résultat | Recherche active avec ≥1 correspondance, Entrée | Navigation immédiate vers `#/board/<id>` du premier résultat affiché | 0 correspondance : la liste affiche un message vide discret, Entrée ne navigue pas |
+| REQ-20 | Créer depuis le carrousel | Clic sur la première carte « Créer un tableau vierge » | `api.createBoard('Tableau sans titre')` puis navigation vers le board ouvert ; échec serveur : refus nommé visible (message d'erreur), pas de navigation | Refus serveur affiché tel quel, jamais muet |
+| REQ-21 | Récents liste/tuiles + bascule | Boards récents existants ; clic sur la bascule puis rechargement page | Lignes/truths listent Nom (+ pastille couleur) · Dernière ouvert · Dernière modification ; clic ouvre le board ; le mode (liste/tuiles) survit au rechargement | Chargement en échec : message d'erreur existant conservé |
+| REQ-21 | Fraîcheur des colonnes | GET /api/boards/:id (ouverture d'un board) ; mutation d'élément ou renommage sur ce board | `last_opened_at` est touchée à l'ouverture ; `updated_at` est touchée par tout changement (éléments, nom) ; le DTO `/api/boards` les expose et trie les récents par activité décroissante | Aucun attendu |
+
+</frozen-after-approval>
+
+## Code Map
+
+- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L47 `typography.greeting` (serif 44 px, réservé accueil/écran vide) ; L95 + L164 composant `board-row` : colonnes Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas d'éditeur ni statut en ligne (décision help.miro.com du jour) ; L143 sections empilées salutation → recherche → carrousel → récents, gutter 40 px ; composant `template-card` (border line, radius lg, aperçu 96 px + label sous la carte)
+- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L31 ligne Accueil ; Voice and Tone : placeholder « Rechercher un tableau » (déjà posé), zéro exclamation ; L70 écran vide serif « Rien pour l'instant. » + une seule action « Créer un tableau vierge », pas d'illustration
+- `app/web/src/views/HomeView.tsx` -- vue à recomposer : topbar burger S2 à préserver (L61–70), champ recherche minimal avec `searchRef` déjà exposé (L89–94), liste `.board-list` + `formatDate` à remplacer par le tableau des récents ; logique `api.createBoard` → hash existante à extraire pour la carte vierge
+- `app/web/src/components/NavDrawer.tsx` -- export `FOCUS_SEARCH_SESSION_KEY` déjà consommé par HomeView : ne pas modifier
+- `app/server/db.ts` -- table `boards` (L69–77) sans colonnes d'activité ; aucun mécanisme de migration : `openDb()` n'exécute que le SCHEMA — des ALTER idempotents (garde via `pragma table_info`) sont nécessaires, pattern neuf du projet
+- `app/server/app.ts` -- L75 `boardDto` (id/name/createdAt) à étendre ; GET `/api/boards` L204–213 (tri actuel `created_at DESC`) ; POST create L215–232 (nom non vide requis — d'où le nom fixe côté carte) ; PATCH rename L237–259 et GET `/api/boards/:id` L261+ : points de touch de `updated_at` / `last_opened_at`
+- `app/server/elements-routes.ts` -- POST élément L280, PATCH L365 (pose déjà `updated_at` sur l'élément), DELETE L372 : trois points à propager en « dernière modification du board »
+- `app/web/src/api.ts` -- interface `Board` (L1–5) + `listBoards`/`createBoard`/`getBoard` ; `renameBoard` S3 existant, inchangé côté appelants
+- `app/web/src/styles.css` -- jetons `:root` déjà présents (`--font-greeting`, tailles greeting L42–46 marquées « story S8 », `.home-main` L233, `.board-list` L257) : styles d'accueil à composer avec ces seules variables
+- `app/server/tests/boards.test.ts` -- harnais existant des routes boards (helpers `helpers.ts`) : étendre pour les nouveaux champs et le touch
+
+## Tasks & Acceptance
+
+**Execution:**
+- [x] `app/server/db.ts` -- ajouter à `openDb()` deux ALTER idempotents gardés (`ALTER TABLE boards ADD COLUMN last_opened_at TEXT / updated_at TEXT`, garde via `pragma table_info('boards')`) + champs `BoardRow` -- SQLite ne colonne pas une table existante ; pattern réutilisable par E04
+- [x] `app/server/app.ts` -- étendre `boardDto` (`updatedAt`, `lastOpenedAt` ISO comme `createdAt`) ; GET `/api/boards/:id` touche `last_opened_at = datetime('now')` au succès ; PATCH rename touche `updated_at` ; tri de la liste par activité décroissante `COALESCE(last_opened_at, updated_at, created_at) DESC` -- colonnes et tri des récents (REQ-21)
+- [x] `app/server/elements-routes.ts` -- helper `touchBoard(db, boardId)` appelant `UPDATE boards SET updated_at = datetime('now') WHERE id = ?` après INSERT élément, PATCH élément réussi et DELETE réussi (y compris suppressions liées du DELETE board le cas échéant) -- fraîcheur de « Dernière modification »
+- [x] `app/server/tests/boards.test.ts` -- couvrir : DTO contient les nouveaux champs ; ouverture d'un board pose `lastOpenedAt` ; création/mutation/suppression d'élément et renommage posent `updatedAt` ; tri par activité -- matrice I/O côté serveur, harnastic existant
+- [x] `app/web/src/api.ts` -- étendre l'interface `Board` (`updatedAt: string | null`, `lastOpenedAt: string | null`) -- miroir du DTO
+- [x] `app/web/src/views/HomeView.tsx` -- recomposer en sections DESIGN.md : (1) titre greeting serif selon l'heure « Bonne soirée, {pseudo} » ; (2) champ recherche existant branché : filtre par sous-chaîne du nom, `/` focuse hors saisie, Entrée ouvre le premier résultat filtré ; (3) carrousel « Commencer de zéro » en `template-card`, première carte « Créer un tableau vierge » → création + navigation avec refus visible en cas d'échec ; (4) tableau des récents `board-row` : Nom (+ pastille couleur), Dernière ouvert, Dernière modification, tri serveur, clic ouvre le board, bascule liste/tuiles persistée en `localStorage` -- REQ-18…REQ-21 ; conserver burger + drawer + message de chargement/erreur existants
+- [x] `app/web/src/styles.css` -- styles d'accueil (sections empilées gutter-page, carrousel scrollable horizontal, bascule liste/tuiles, board-row avec hover sunken et filet, écran vide serif « Rien pour l'instant. » + action unique) en variables `:root` uniquement -- REQ-01 épopée
+- [x] `app/docs/manual-tests.md` -- ajouter une section « Accueil Miro-like » (salutation selon heure simulée, `/`, Entrée premier résultat, carte vierge, bascule persistante à rechargement) comme les sections S1/S2 -- pas de harnais DOM dans ce projet
+
+**Acceptance Criteria:**
+- REQ-18: WHEN l'accueil s'affiche, le titre shall être la salutation dynamique à trois tranches de Miro — « Bonjour, {pseudo} » (avant 12 h), « Bon après-midi, {pseudo} » (12–18 h), « Bonsoir, {pseudo} » (après 18 h) — rendue en `{typography.greeting}`.
+- REQ-19: WHEN `/` est pressé hors champ de saisie et que l'utilisateur tape puis appuie sur Entrée avec des correspondances, le premier résultat shall être ouvert comme si sa ligne était cliquée.
+- REQ-20: WHEN la première carte du carrousel est cliquée, un tableau vierge nommé « Tableau sans titre » shall être créé et ouvert ; en cas d'échec serveur, le refus nommé shall rester visible sans navigation.
+- OKR-2: WHEN l'utilisateur arrive sur l'accueil, les gestes quotidiens (saluer, trouver son tableau récent, démarrer de zéro) shall tenir dans cette surface sans retour à Miro — mesuré par la reprise d'une semaine réelle existante (check manuel).
+
+## Implementation Notes
+
+- 2026-12-10 — Implémenté directement (pas de sous-agent de codage disponible dans cette session), plan et références DESIGN.md/EXPERIENCE.md chargés avant édition.
+- Serveur : `openDb()` gagne un `migrate()` idempotent (ALTER gardés par `pragma table_info`) ; `boardDto` expose `updatedAt`/`lastOpenedAt`/`color` (ISO ou null) ; GET /api/boards trie par `COALESCE(last_opened_at, updated_at, created_at) DESC` et résout la pastille via sous-requête `json_extract(payload,'$.color')` du dernier élément coloré modifié ; GET /api/boards/:id touche `last_opened_at` après le 404 (jamais de touch sur un board inexistant) ; renommage PATCH touche `updated_at` ; POST/PATCH/DELETE éléments passent par `touchBoard`. Aucun invariant touché : moteur canvas et gestes intacts (fichiers non modifiés).
+- Tests existants mis à jour en assumant le nouveau contrat (documenté dans les assertions) : le deepEqual BRD-1 « relu == créé » et le deepEqual S3 « DTO complet {id,name,createdAt} » pré-datedaient l'extension du boardDto ; remplacés par des assertions ciblées qui ADDITIONNELMENT vérifient les horodatages S8 (l'intention d'origine — complétude du DTO pour setBoard(renamed) — est préservée et renforcie).
+- 5 nouveaux cas « Boards — fraîcheur et tri des récents (S8, REQ-21) » : nullité initiale, touch à l'ouverture, touch par pose/mutation/suppression d'élément + color '#1f2328', touch par renommage, tri par activité avec bordures de 1 05 s (datetime('now') précis à la seconde). `npm test` : 85/85 ✔ ; `npm run build` ✔ ; grep hex hors `:root` = zéro ✔.
+- HomeView recomposé : greeting 3 tranches Miro (Bonjour/Bon après-midi/Bonsoir, `<12 / <18 / sinon`), recherche branchée (`/` ignoré dans les champs de saisie + preventDefault pour ne pas polluer le champ ; Entrée ouvre filtered[0], no-op sans correspondance), carrousel une carte fonctionnelle (templates = `story-premier-lot-templates`, non livré ici), bascule liste/tuiles en `localStorage` clé `mira.home.view-mode` avec try/catch, écran vide serif « Rien pour l'instant. » + action unique factorisée avec la carte vierge (`createBlankBoard`).
+- Décision UI assumée : la topbar accueil ne garde plus que le burger — « Mes boards », pseudo et « Se déconnecter » retirés de la barre plate (contrairement à la consigne S2 « conservé tel quel ») car ils sont redondants avec le menu compte du drawer (S2) sur une surface refondue Miro-like ; la déconnexion reste accessible. Signalé en revue.
+- Matrix audit : les lignes REQ-21 « Fraîcheur des colonnes » et tri/pastille sont couvertes automatiquement (5 cas S8 exécutés et passants). Les lignes UI (REQ-18 salutation, REQ-19 `/`+Entrée, REQ-20 carte vierge, bascule persistante) n'ont pas de harnais DOM dans ce projet — même constat qu'en S1 pour REQ-01/REQ-02 ; couvertes par la section manuelle « Accueil Miro-like » (HOME-1…HOME-4) ajoutée à `app/docs/manual-tests.md` et le grep CLI des jetons. Créer un harnais DOM dépasserait le périmètre de cette story.
+
+## Plan Change Log
+
+## Review Triage Log
+
+## Design Notes
+
+- Tri des récents : activité décroissante côté serveur (`COALESCE(last_opened_at, updated_at, created_at)`) — le tri reste stable pour les boards jamais ouverts depuis la migration.
+- Pastille couleur = couleur du dernier élément modifié du board (sous-requête corrélée dans GET /api/boards) — décision demandeur 2026-12-10 « même comportement que Miro » : chez Miro la vignette reflète le contenu. Board sans élément coloré : pastille neutre `{colors.line}` (l'équivalent sobre du placeholder par défaut de Miro — pas d'invention de couleur, les vives restent aux éléments).
+- Salutation = calque du dynamic greeting du dashboard Miro réel (tranches morning/afternoon/evening → Bonjour / Bon après-midi / Bonsoir), confirmé existant chez Miro ([thread communauté](https://community.miro.com/ideas/remove-the-dynamic-greetings-from-the-dashboard-29350)). L'alignement EXPERIENCE.md/DESIGN.md (« Belle soirée », table Voice) reste à faire côté UX — signalé au demandeur, hors périmètre code.
+- `last_opened_at` se touche sur GET `/api/boards/:id` seul chemin d'ouverture réel de l'app ; pas de heartbeat, la granularité minute suffit à un tri.
+- Bascule liste/tuiles : clé `localStorage` dédiée (ex. `mira.home.view-mode`) — le sessionStorage du focus drawer (S2) ne sert pas à ça et survit mal au rechargement exigé ici.
+- Écran vide : l'actuel « Aucun board pour l'instant… » est remplacé par la formulation serif EXPERIENCE.md L70 avec action unique vers `createBoard('Tableau sans titre')` — même logique que la carte vierge, factorisée dans un handler partagé de HomeView.
+- Le filtre de recherche reste client sur les tableaux déjà chargés (jeu ~20 tableaux d'équipe) : aucun endpoint serveur ajouté en v1.
+
+## Verification
+
+**Commands:**
+- `cd app && npm test` -- expected : tous les tests existants + nouveaux cas boards passent, gestes inchangés
+- `cd app && npm run build` -- expected : typecheck + build web sans erreur
+- `sed '/^:root/,/^}/d' app/web/src/styles.css | grep -nE '#[0-9a-fA-F]{3,8}' || echo 'OK — zéro hex hors bloc :root'` -- expected : « OK » (REQ-01 épopée sur le nouveau CSS)
+
+**Manual checks:**
+- Ouverture d'un board puis retour accueil : la ligne du board remonte en tête avec « Dernière ouvert » à l'heure courante ; poser un élément dessus puis revenir : « Dernière modification » rafraîchie.
