---
title: 'La pilule titre du board porte le nom éditable et le menu ⋮, sans flèche texte'
type: feature
ticket: '3'
created: '2026-12-09'
status: built
baseline_revision: '7142b08'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/views/CanvasBoard.tsx, app/server/app.ts]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-05, REQ-06, REQ-07, REQ-08, INV-2

**Problem:** Le board s'ouvre sur un header plat E02 avec « ← Mes boards » et un nom non éditable : pas de navigation arrière Miro-like (☰/drawer seulement livré en S2 mais la flèche traîne), aucun renommage possible depuis le board, et le premier endpoint PATCH côté boards n'existe pas (`POST`/`GET /api/boards…`, app/server/app.ts).

**Approach:** Le header plat devient une pilule top-left flottante `pill-floating` (☰ + nom éditable inline persisté via un nouveau `PATCH /api/boards/:id` + badge « Interne » non cliquable + menu ⋮ Renommer · Préférences grisées · Historique grisée) ; la flèche texte disparaît du chrome du board. Échap annule l'édition sans appel serveur ; un PATCH en échec affiche le toast nommé et restaure le nom affiché (INV-2/ELN-1). Décisions demandeur 2026-12-09 : nouveau vide après trim refusé localement, édition maintenue (« Le nom du board est requis », comme la création E01) ; les écrans de garde conservent leur bouton texte jusqu'à S9.

## Boundaries & Constraints

**Always:** INV-2 — refus nommés préservés : le refus serveur du PATCH s'affiche nommé (toast existant, message serveur) et l'état affiché revient au dernier persisté ; toute couleur/typos puise dans les variables `:root` de S1 (REQ-01 épopée, zéro valeur hors jeton).

**Never:** Ne pas toucher le moteur canvas, viewport.ts ni les gestes (INV-1) ; ne pas changer la logique d'édition E02 ni sa toolbar (S4 la remplacera par la tool-rail) ; ne pas retirer le « ← Mes boards » des écrans de garde (« Board introuvable », erreur de chargement) — S9/REQ-24 les recharte ; ne pas câbler Préférences (story-theme-sombre) ni Historique (E04) — entrées grisées inertes ; ne pas toucher le drawer NavDrawer livré en S2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-05 | Board ouvert, chrome affiché | Ouvrir un board depuis l'accueil | Plus de « ← Mes boards » dans le chrome ; ☰ du drawer reste le seul retour arrière | Aucun attendu |
| REQ-06 | Édition inline puis validation | Clic sur le nom (ou ⋮ → Renommer) → saisir → Entrée | Nom persisté via PATCH, réaffiché dans la pilule ; rechargement (F5) : nouveau nom toujours affiché | — |
| REQ-06 | Annulation Échap | Édition active, touche Échap | Édition annulée sans appel serveur (zéro requête réseau), nom affiché = précédent | — |
| REQ-07 | PATCH en échec | Renommage validé avec API arrêtée / serveur en erreur | Toast nommé affichant le message serveur + nom affiché restauré au dernier persisté ; jamais d'échec muet (ELN-1) | Le toast existant `showToast` porte le message `ApiError` |
| REQ-08 | Ouverture du menu ⋮ | Clic sur ⋮ dans la pilule | Uniquement Renommer actif ; Préférences et Historique grisées « bientôt », inertes (`disabled`) | Aucun attendu |
| REQ-08 | Renommer via le menu | Menu ouvert → choix Renommer | Édition inline ouverte, identique au clic sur le nom | — |
| REQ-08 | Fermeture Échap du menu | Menu ⋮ ouvert, touche Échap | Menu fermé, focus rendu au bouton ⋮ d'ouverture ; la cascade clavier canvas (désélection) n'est pas déclenchée | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L159 « Pill floating (topbar board) » : ancre haut-gauche `spacing.2 spacing.3`, ☰ → nom édition inline → badge « Interne » (`badge-soft-bg`) → ⋮ ; L69 rayons (`xl` 16 pilules, `full` badges)
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L35 menu ⋮ (calqué sur la capture Miro, élagué v1) ; L57 « Pilule titre board » : ☰ · nom inline (Entrée valide / Échap annule, PATCH serveur) · badge non cliquable · ⋮ ; plus de flèche texte
- `app/web/src/views/CanvasBoard.tsx` -- header `.topbar.topbar-e02` L631–645 : ☰ S2 + « ← Mes boards » (L642, à retirer du chrome) + `<strong>{board.name}</strong>` + toolbar E02 ; état `board/setBoard` L75, toast/`showToast` L89 (~L475), `.toast error role="status"` L741–743 ; écrans de garde L596–613 (boutons texte CONSERVÉS) ; keydown window L532– : `boardKeyAction` renvoie `clear-selection` pour Échap **même inField** (`selection.ts` L76) — le gating clavier de l'édition/menu est requis
- `app/server/app.ts` -- POST `/api/boards` L215–232 (validation nom : trim, vide → 400 « Le nom du board est requis. », > MAX_BOARD_NAME_LENGTH → 400 nommé) à répliquer ; GET `/api/boards/:id` L234–247 (aucune restriction de propriété — PRD) ; `boardDto`, requireAuth disponibles
- `app/web/src/api.ts` -- `request<T>` L52 lève `ApiError(status, message serveur)` ; ajouter `renameBoard(id, name)` à côté de `getBoard` L107
- `app/server/tests/boards.test.ts` + `helpers.ts` -- harnais node:test existant (createBoard/getBoard helpers L85–91) : ajouter un client `renameBoard` PATCH et la couverture du nouveau endpoint
- `app/web/src/styles.css` -- `:root` jetons S1, primitive `.pill-floating` L69+ ; `.topbar-e02` L333 (gap 16) ; pattern a11y/drawer de référence : `app/web/src/components/NavDrawer.tsx` (focus restitution + confinement clavier par stopPropagation en capture, revue quick S2 #2/#5/#6)
- `app/docs/manual-tests.md` -- sections de checks manuels existantes ; ajouter « Pilule titre board »

## Tasks & Acceptance

**Execution:**
- [x] `app/server/app.ts` -- nouvelle route `PATCH /api/boards/:id` : requireAuth, trim du nom, validations identiques au POST (vide → 400 « Le nom du board est requis. », trop long → même message nommé), board inexistant → 404 « Board introuvable. », sinon UPDATE + réponse `{ board: dto }` — premier endpoint de mutation d'un board ; PAS de vérification de propriété (PRD : pas de restriction d'accès par board, comme GET)
- [x] `app/web/src/api.ts` -- ajouter `renameBoard(id, name)` → `PATCH /boards/:id`, retour `{ board }` ; réutilise `request`/`ApiError` sans changement
- [x] `app/server/tests/helpers.ts` + `app/server/tests/boards.test.ts` -- helper client `renameBoard(id, name)` et cas serveur : renommage persisté (relecture GET), nom vide/blanc → 400 nommé, dépassement de longueur → 400 nommé, id inconnu → 404 introuvable
- [x] `app/web/src/views/CanvasBoard.tsx` -- transformer le header en pilule top-left flottante : ☰ conservé tel quel (S2), bouton « ← Mes boards » retiré du chrome (les écrans de garde gardent le leur), nom cliquable ouvrant une édition inline (`<input>` pré-rempli, Entrée valide → `api.renameBoard` puis `setBoard`, Échap annule sans réseau ; vide après trim refusé localement avec message « Le nom du board est requis », édition ouverte maintenue) ; badge « Interne » décoratif non cliquable ; menu ⋮ (Renommer · Préférences disabled « bientôt » · Historique disabled « bientôt »), Échap ferme et rend le focus au déclencheur, clic-hors ferme ; échec PATCH → `showToast(message serveur)` et affichage revenu à `board.name` ; gating clavier en capture sur la pilule (stopPropagation d'Échap pendant édition/menu — pattern NavDrawer #2) pour que la cascade `clear-selection` ne se déclenche pas ; toolbar E02 inchangée en comportement
- [x] `app/web/src/styles.css` -- `.board-pill*` : pilule `pill-floating` absolute top-left (`spacing.2/3`) au-dessus du canvas, nom/bouton icône discrets, badge radius-full sur `--color-badge-soft-bg`, popover ⋮ en surface base + filet + ombre pill, entrées disabled grisées ink-muted ; exclusivement des variables `:root` (REQ-01) — la toolbar E02 flotte désormais à côté de la pilule sans re-style
- [x] `app/docs/manual-tests.md` -- section « Pilule titre board » reprenant la table de vérification : renommage clic/⋮ persisté après F5, Échap édition sans requête réseau (onglet réseau), coupure API → toast nommé + restauration, menu v1 grisé, Échap menu avec focus rendu

**Acceptance Criteria:**
- REQ-05: WHILE un board est ouvert, le chrome du board shall ne contenir aucun bouton texte de retour — les écrans de garde (« Board introuvable », erreur de chargement) seuls conservent leur « ← Retour à mes boards » jusqu'à S9.

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session, comme S1/S2) ; contexte `EXPERIENCE.md`/`DESIGN.md`, CanvasBoard.tsx, app/server/app.ts chargés avant édition.
- Exclusion du habillage générique des boutons : pattern maison `[data-board-pill]` ajouté à la liste F8 (même sort que `[data-nav-drawer]` S2) — spécifique et cohérent avec l'historique de revue ; les boutons ☰/⋮/titre/menu portent l'attribut.
- Échap édition/menu : `onKeyDownCapture` sur le `<header>` consomme Échap par stopPropagation avant le listener window (boardKeyAction renvoie clear-selection même inField) — sélection d'éléments préservée pendant l'édition ; pas de modification de selection.ts (territoire S4).
- Échec PATCH : édition refermée + toast nommé, affichage laissé à `board.name` structurellement intact (jamais muté avant succès). Vide après trim : toast local « Le nom du board est requis », édition ouverte maintenue — aucun appel émis.
- La pastille couleur et le logo Mira de DESIGN.md L159 ne sont pas posés : aucun champ `Board` couleur, et le renommage app → Mira est une story backlog ; le badge « Interne » est statique en v1.
- `.topbar-e02` supprimée (classe morte) ; la toolbar E02 flotte désormais à côté de la pilule sans re-style — collision visuelle transitoire avec `.element-actionbar` tolérée jusqu'à S6 (notée au plan).
- Audit matrice : le serveur est couvert automatiquement (4 nouveaux cas `boards.test.ts`, exécutés et passants — 55/55) ; les lignes purement navigateur (REQ-05, focus menu, zéro requête Échap) suivent la doctrine du projet établie à S1/S2 : checks manuels PILL-1..PILL-5 ajoutés à `app/docs/manual-tests.md`, conformément à la colonne Check Method de la table de vérification de la story (« test navigateur manuel »).
- Vérifs : `npm test` 55/55 ✔ (dont les 4 cas PATCH et les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, diff relu ligne à ligne depuis le baseline.

## Plan Change Log

## Review Triage Log

Revue quick exécutée par session externe via le prompt `.review-quick.md` (lancé via `bmad-review`, lentilles adversarial / edge-case-hunter / verification-gap, baseline `7142b08`). 38 findings rendus ; verdicts vérifiés contre le code. Aucun `intent_gap` ni `bad_plan` → pas de boucle ; patches appliqués directement par la session build (pas de sous-agent d'implémentation à ré-engager), vérification relancée : npm test **58/58** + build OK.

**Groupe A — chrome clavier non confiné** (Échap inopérant dès que le focus quitte le `<header>` ; Suppr/Ctrl+A traversent vers le canvas menu ⋮ ouvert ; un seul Échap fermait plusieurs couches) : verdict **high**, route patch. La revue S2 avait déjà sanctionné cette classe (« popover non confiné », NavDrawer #2/#5). Corrigé : écouteur `window` en capture actif tant qu'une couche est ouverte (pattern NavDrawer), Échap ferme UNE couche par appui avec restitution du focus ⋮, confinement de toutes les touches menu ouvert, ☰ referme édition+menu.

**Groupe B — tests serveur du nouveau endpoint incomplets** (VG-1..5 pré-vérifiés, trust as filed) : verdict **medium**, route patch. Corrigé : +3 cas (`name` non-chaîne/absent → 400 nommé sans mutation ; anonyme → 401 « Non authentifié. » board intact ; tiers PRD avec sibling intact + listes cloisonnées), test succès en `deepEqual` DTO complet (id/name/createdAt — `setBoard(renamed)` l'exige), test longueur enrichi (non-mutation après 400 + borne exacte 200 après trim acceptée).

**Groupe C — polish du renommage inline** : verdict low, route patch. Corrigé : verrou anti double-Entrée (`renameInFlightRef`), court-circuit nom inchangé (pas de PATCH no-op ni d'échec réseau sur no-op), garde IME `isComposing`, sélection du texte à l'ouverture + `maxLength={200}` (le 400 >200 ne détruit plus le brouillon), focus rendu au bouton titre après fermeture de l'édition, preventDefault sur Échap.

**Groupe D — conformité visuelle du menu ⋮** : verdict low, route patch. Corrigé : libellés disabled grisés `--color-ink-muted` (REQ-08 « grisées »), popover ancré `left: 0` (un `right` faisait déborder les libellés longs hors viewport sur noms courts), rayon `{rounded.lg}` sur le popover + `--radius-md` sur les boutons de la pilule.

**Groupe E — chevauchement transitoire `.selection-count`** : verdict low, patch appliqué (`top: 70px`, commenté provisoire jusqu'à S6).

**Groupe F — doc de vérification PILL-4** : verdict low, route patch. Réécrit en deux branches vérifiables (refus serveur réel vs coupure réseau → repli « Renommage impossible. »), commande existante `npm start` (`npm run dev` absent de package.json — fait vérifié), coquille « relhu » corrigée.

Findings individuels rejetés :

| Finding | Verdict | Réfutation / preuve |
|---|---|
| ADV-2, ECH-1 (Échap hors `<header>`) · ADV-3, ECH-2 (Suppr/Ctrl+A menu ouvert) · VG-8 (gating header) · ECH-14 (écart plan vs code) | high → patch | Groupe A — claims vérifiés vrais au baseline : le listener React sur `<header>` ne couvre que le focus dans la pilule ; corrigés par le listener window capture |
| ADV-5, ECH-7 (superposition édition/menu/drawer) | low → patch | Partie « couches » du Groupe A/cascade ; la sémantique blur est traitée à part |
| ADV-14 · VG-1..VG-5 (couverture serveur) | medium → patch | Groupe B — gaps réels : aucun test anonyme/PRD/garde typeof/borne exacte sur le nouveau endpoint |
| ADV-4, ECH-4 (courses PATCH), ADV-6/ECH-9 (focus+IME), ECH-10 (no-op), ADV-12 (maxLength/sélection) | low → patch | Groupe C — réels et trivialement corrigibles ; note : une réponse de PATCH en vol après Échap met quand même à jour le nom (souhaitable) sans rouvrir l'édition |
| ADV-1, ECH-11, ECH-15 (disabled non grisés), ADV-9 (débordement menu noms courts), ADV-10 (rayons charte) | low → patch | Groupe D — `.board-chrome button[data-board-pill]` imposait ink sans contre-règle ; ancrage et rayons conformes DESIGN.md posés |
| ECH-13 (`.selection-count` masqué, narrow) | low → patch | Groupe E ; les claims ADV-11a image-panel (**false** : panneau E02 en flux à droite, chrome left-anchored ~500 px — pas d'intersection), zoom % et gaps canvas (**false** pour ce change : label pré-existant E02 non touché) rejetés |
| ADV-8a (`aria-haspopup` vs disclosure), ADV-15 (PILL-4 + coquille) | low → patch | Attribut retiré (cohérent Design Notes plan + NavDrawer S2 #4) ; doc réécrite |
| ADV-7, ECH-12 (piège stacking scrim/toast devant le menu) | false | Un 2e clic sur ⋮ atteint le scrim → fermeture : résultat utilisateur identique à la bascule ; toast au-dessus du popover acceptable et éphémère (5 s) ; drawer S2 (z 60+) intact |
| ADV-13a (race SELECT→UPDATE), ADV-13b (caractères de contrôle) | false | Inatteignable : aucune route UI/endpoint de suppression de board n'existe, better-sqlite3 mono-thread ; caractères contrôles cohérents avec le POST existant et non saisissables via `<input>` |
| ECH-5 (boardId changé pendant le PATCH) | false | `App.tsx` monte `key={boardId}` : l'instance ne survit jamais entre deux boards ; setState post-démontage = no-op React 18+ |
| ADV-8b/ECH-8 (Tab quitte le menu sans fermer) | rejet low | REQ-08/EXPERIENCE ne spécifient que Échap et clic-hors pour ce popover volontairement NON modal ; confinement Tab = complexité ajoutée hors intent (le drawer S2 l'exigeait car `aria-modal`) |
| ECH-3 / ADV-5-bis (sémantique onBlur : sauvegarder ou annuler au clic-hors) | maybe-false → rejet low | Phénomène réel mais comportement attendu non spécifié par la story ni l'intent gelé ; Échap effectif partout après Groupe A ⇒ préjudice maximal low ; ce qui trancherait : décision demandeur sur le blur |
| VG-6, VG-7 (extraire des purs + tests web pour commitTitleEdit/gating) | false — hors intent | La table de vérification de la story mandate « test navigateur manuel » pour chaque ligne ; pratique établie S1/S2 identique — l'automatisation DOM n'est pas exigée par l'intent |

Entries `deferred-work.md` ajoutées : focus visible `{colors.primary}` sur le chrome S3 (REQ-25/S9, précédent F4/S1) ; label « Zoom % » pré-existant E02 (widget zoom = story S5).

## Design Notes

- **Chrome flottant sans re-layout du canvas** : le `<header>` existant est rendu en overlay absolu (fond transparent, pas de bordure) ancré haut-gauche au-dessus d'un `.canvas-page` plein cadre ; la toolbar E02 reste telle quelle juste à droite de la pilule (S4 la remplacera). `.element-actionbar { top: 54px }` est mesuré depuis le haut du viewport : collision visuelle transitoire tolérée aux écrans étroits — S6 l'ancre près de la sélection.
- **Gating clavier** : `boardKeyAction` traite Échap comme `clear-selection` même dans un champ (`selection.ts` L76) ; plutôt que réordonner cette cascade (territoire S4), un onKeyDown **en capture** à la racine de la pilule consomme Échap pendant l'édition du nom ou l'ouverture du menu ⋮ — même pattern que NavDrawer (revue quick S2 finding 2, stopPropagation inconditionnel).
- **Édition inline dans la pilule même** : le `<strong>` devient un bouton à hover sunken ; l'édition remplace le texte par un input de largeur contenue (même filet/typo), sans dialog. Validation Entrée = PATCH optimiste affiché seulement après succès — en cas d'échec, `board.name` n'a jamais bougé : la restauration ELN-1 est structurelle.
- **Menu ⋮** : disclosure simple (aria-haspopup + panneau de boutons), pas de role="menu" — cohérent avec le retrait fait sur NavDrawer (revue S2 #4) ; `disabled` natif pour Préférences/Historique inertes. Fermeture Échap avec restitution explicite du focus au déclencheur (focus() avant ouverture, pattern S2 #6).
- **Badge « Interne »** : span décoratif statique (aucun champ Board nécessaire — tous les boards sont internes en v1) ; la pastille couleur de DESIGN.md L159 est écartée : aucun champ couleur n'existe sur `Board` et aucune REQ ne la couvre.

## Verification

**Commands:**
- `cd app && npm test` -- expected : suite existante + nouveaux cas PATCH boards verts (dont les 6 tests ZOM/PAN — INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur

**Manual checks (if no CLI):**
- Section « Pilule titre board » de `app/docs/manual-tests.md` jouée : renommage via clic et via ⋮ persisté après F5, Échap édition = zéro requête PATCH émise, API arrêtée → toast nommé + nom restauré, menu v1 (Renommer seul actif), Échap menu → focus au bouton ⋮, plus de « ← Mes boards » sur un board ouvert.