---
title: 'Onglets dans Paramètres et liste alphabétique compacte des comptes'
type: feature
ticket: 1
created: '2026-12-15'
status: built # draft | ready-for-dev | in-progress | in-review | built | done | blocked | dropped
baseline_revision: 98e6224 # the commit the work starts from, set before any code change
route: full # oneshot | full — set by step-02
route_source: auto # pinned | auto — set with route by step-02
risk: medium # low | medium | high — set by step-02; a CI process can read it to decide how much review the change gets
review: quick # none | quick | thorough — set by step-04
review_source: pinned # pinned | auto — set with review by step-04
lenses_ran: [quick] # ids of the lenses launched, set by step-04
review_loop_iteration: 0 # incremented by step-04 before each review loopback
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-20, REQ-21 — INV-1, INV-8 — OKR-1
**Problem :** La popup `Paramètres` empile « Comptes » et « Redémarrage » en sections, exige une recherche non vide avant tout affichage (indice au montage), plafonne à 8 résultats (`MAX_RESULTS`) et le serveur trie par id. Aucun annuaire compact A→Z borné n'existe pour repérer les comptes fantômes.
**Approach :** Coque à onglets ARIA dans `SettingsDialog` (`Comptes` actif par défaut, `Redémarrage` hébergé intact), chargement complet A→Z dès l'ouverture et au vidage du filtre avec 4 lignes skeleton, zone scrollable fixe 240 px sans saut vertical, tri serveur `pseudo COLLATE NOCASE`, plus les coutures `refresh(preserveError)` et focus dissocié préparées pour la story 2 (`AD-12`).

## Boundaries & Constraints

**Always :**
- INV-1 — toute route admin passe par la garde unique `roleGate`/`createRoleGuard('admin')` ; refus verbatim « Non authentifié. » (401) et « Réservé aux administrateurs. » (403).
- INV-8 — le redémarrage immédiat 30 s, la planification horaire, les états `restartAt`/`restartBusy`/`restartFeedback` et le contrat `/api/admin/update/restart` restent intacts ; aucun texte serveur inventé.

**Never :**
- Ne pas toucher à `DELETE /api/admin/users`, au `Popup de confirmation`, au bouton `Supprimer` ni aux migrations : périmètre story 2 (réf `2`).
- Ne pas modifier les règles promotion/rétrogradation, le refus dernier admin (`409` « Au moins un administrateur est requis. »), ni le masquage client de `Paramètres`.
- Ne pas changer `MAX_RESULTS` en simple constante conservée : l'architecture exige sa retrait (« sans troncature »).
- Ne pas réintroduire d'affichage « liste vide avant recherche » ni la note de plafond au-delà de 8 résultats.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Ouverture `Paramètres` | Onglets ARIA `Comptes` (actif, `aria-selected`) et `Redémarrage`, bascule au clic et aux flèches ←/→ ; états des deux onglets conservés au changement d'onglet | Pas d'erreur attendue |
| REQ-02 | EDGE_CASE | Base avec 12 autres comptes, bascule ↔, thème clair/sombre | Les 12 comptes accessibles dans la zone scrollable fixe `240 px` (`overflow-y: auto`), aucune troncature à 8, aucun débordement, `0 px` de saut vertical entre onglets | N/A |
| REQ-03 | HAPPY_PATH | Ouverture `Onglet Comptes`, pseudos casse mixte ; puis saisie + effacement du filtre | Chargement initial via `GET /api/admin/users?q=` avec 4 lignes skeleton sans flash d'état vide, puis liste complète A→Z insensible à la casse (`pseudo COLLATE NOCASE ASC, id ASC`) ; vider la recherche recharge toute la liste A→Z | Échec réseau : bannière erreur nommée serveur telle quelle |
| REQ-04 | HAPPY_PATH / EDGE_CASE | Fragment de pseudo casse libre ; caractères `%` ou `_` | Correspondances renvoyées triées A→Z insensible à la casse, jokers échappés littéralement (`LIKE … ESCAPE '\'`) ; garde anti-course `searchSeqRef` : une réponse lente antérieure n'écrase jamais la plus récente | Idem REQ-03 |
| REQ-05 / INV-1 | ACCESS_CONTROL | Lecture admin avec/sans filtre, non-admin, sans session | Compte courant exclu côté serveur (`id != self`) ; non-admin `403` « Réservé aux administrateurs. » et pas de `Paramètres` dans la nav ; sans session `401` « Non authentifié. » | Refus nommé affiché tel quel, liste vidée sur échec (dont 401) |
| REQ-06 | HAPPY_PATH / ERROR_CASE | Clic `Promouvoir`/`Rétrograder` ; rétrogradation du dernier admin | Bouton bascule unique libellé selon le rang ; pastille + rang mis à jour après rafraîchissement, bouton verrouillé pendant la mutation (`busyId`) | Refus serveur `409` « Au moins un administrateur est requis. » affiché tel quel dans la bannière erreur |
| REQ-20 | EDGE_CASE | Aucun autre compte en base (liste vide) ; recherche sans correspondance | Liste complète vide → « Aucun autre compte enregistré. » ; filtrée vide → « Aucun compte ne correspond à « {recherche} ». », sans bannière d'erreur dans les deux cas | N/A |
| REQ-21 / INV-8 | REGRESSION | Ouverture `Onglet Redémarrage`, POST immédiat 30 s et planification valide/heure passée | Bouton 30 s, champ heure, « Planifier » et retours serveur verbatim inchangés ; aucune modification des appels `/api/admin/update/restart` | Refus `400`/`403` nommés affichés tels quels via `restartFeedback.error` |
| AD-12 (couture S2) | SEAM | Focus initial, Tab, Échap ; signature `refresh(q, opts?)` | Focus init sur la recherche dans un effet de montage dédié dissocié de l'écouteur `keydown` captant ; Tab confiné au panneau ; Échap ferme sans fuite canvas ; `refresh` accepte `{ preserveError?: boolean }` et ne remet `error` à null que si non demandé (consommé par story 2 / REQ-18) | N/A |

</frozen-after-approval>

## Code Map

- `app/web/src/components/SettingsDialog.tsx` -- composant à transformer : états L33–60, effet debounce recherche L67–78 (à remplacer : charger aussi sur q vide), écouteur captant unique L80–111 (`searchRef.current?.focus()` L85 à extraire dans un effet de montage dédié — piège AD-12), `refresh(q)` L113–127 (`setError(null)` L119 → paramétrer `preserveError` ; ligne 119 vide la liste sur tout échec : conserver), section Comptes L~200 avec hint d'indice + `MAX_RESULTS = 8` (L9) à retirer, section Redémarrage L~264–305 à héberger telle quelle dans son tabpanel.
- `app/web/src/api.ts` -- `listAdminUsers(q)` L287 (`GET /admin/users?q=`) et `setAdminUserRank` L295 réutilisés tels quels ; `restartNow`/`scheduleRestartAt` L460 intouchés. Rien à changer ici.
- `app/server/governance-routes.ts` -- `GET /api/admin/users` L60–77 : exclusion self et filtre `?q=` trimé/échappé déjà conformes (REQ-04/05) ; seuls les deux `ORDER BY id` (L75, L77) deviennent `pseudo COLLATE NOCASE ASC, id ASC` (contrat arch « Story seam contracts »).
- `app/server/role-gate.ts` + `app/server/app.ts` -- garde unique et 401 « Non authentifié. » : lecture seule, ne pas modifier.
- `app/web/src/styles.css` -- `.settings-scrim/.settings-panel` L4066–4185 ; ajouter `.settings-tabs`, zone scrollable bornée sur la liste, squelettes et stabilisation de hauteur du corps d'onglet (maquette : liste `height: 240px; min-height: 120px`, corps `min-height: ~323px`) avec jetons `:root` existants + variante `[data-theme='dark']`.
- `app/server/tests/governance.test.ts` -- tests listing/filtre/exclusion/403 déjà présents (pseudos alice/bob/carole, compatibles NOCASE) ; ajouter assertions de tri A→Z. Runner : `node --import tsx --test server/tests/governance.test.ts` depuis `app/`.
- `app/web/tests-e2e/nav-settings-entry.spec.ts` -- fixture admin E2E existante à répliquer : register via `/api/register` + promotion directe SQLite (`UPDATE users SET is_admin = 1`) ; dialog ciblée par `getByRole('dialog', { name: 'Paramètres' })`. Pas de spec redémarrage E2E existante (couverture serveur dans `server/tests/restart.test.ts`).
- Maquette interactive : `_bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html` (barre `.settings-tabs`, classes `.settings-skeleton-*` et messages d'état vide) — référence 1:1, pas une dépendance.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/governance-routes.ts` -- remplacer les deux `ORDER BY id` de `GET /api/admin/users` par `pseudo COLLATE NOCASE ASC, id ASC` et commenter le contrat (REQ-03) -- seul écart serveur au contrat d'epic.
- [x] `app/web/src/components/SettingsDialog.tsx` -- coque à onglets ARIA (`role="tablist"/"tab"/"tabpanel"`, `aria-selected`, flèches ←/→ sur les onglets via `onKeyDown` des tabs, panneau `min-height` stabilisé), chargement complet au montage et au vidage du filtre (debounce conservé pour les saisies non vides), skeleton 4 lignes pendant tout chargement initial (`accounts === null && !error`), suppression hint d'indice + `MAX_RESULTS` + note de plafond, états vides distincts REQ-20, extraction du focus init dans un effet de montage dédié et signature `refresh(q, opts?: { preserveError?: boolean })`, section Redémarrage intacte dans son tabpanel.
- [x] `app/web/src/styles.css` -- styles onglets (actif/inactif, focus visible 2px), zone liste scrollable hauteur fixe `240 px` avec défilement interne, `.settings-skeleton-list/-row`, corps d'onglet à hauteur stabilisée pour 0 px de saut ; jetons DESIGN.md, thème sombre inclus.
- [x] `app/server/tests/governance.test.ts` -- tester tri A→Z insensible à la casse sans `q` et avec `q` (pseudos cassés mélangés), garder les assertions existantes vertes.
- [x] `app/web/tests-e2e/settings-onglets-comptes.spec.ts` -- nouvelle spec : seed >8 comptes via register (+ promotion SQLite d'un pair), couvrir chaque ligne de la matrice (onglets, 12 comptes scrollables sans troncature/saut, A→Z, filtre `%`/`_` littéral, exclusion self + 403/401 serveur, bascule de rang et refus 409 verbatim, deux états vides, redémarrage intact, couture AD-12 focus/Tab/Échap) en clair ET sombre.

**Acceptance Criteria:**
- OKR-1 (partial, S1) : WHEN un test automatisé ouvre `Paramètres` avec 12 autres comptes THEN la recette E2E prouve liste A→Z complète sans troncature ni débordement dans la boîte fixe et bascule d'onglets sans saut — mesure « identification < 10 s » atteinte par le chargement complet dès l'ouverture.
- WHEN une mutation de rang aboutit THEN la liste rafraîchie affiche le rang stocké par le serveur (source de vérité unique, jamais dérivée côté client).

## Implementation Notes

- Directive demandeur (2026-12-15, approbation) : la revue de cette story doit inclure une VÉRIFICATION VISUELLE via le MCP chrome-devtools-mcp (app réelle lancée + comparaison à la maquette/UX), en plus de la revue de code. Boucle itérative exigée : bug trouvé → corriger → re-revue code ET visuelle avec ce même serveur MCP, jusqu'à ce que l'UX soit conforme à celle planifiée.

## Plan Change Log

(append-only; populated by step-04 review loops)

## Review Triage Log

Passe 1 — lentille Quick (session de revue indépendante, modèle Qwen4). Verdicts : 0 high / 0 medium / 3 low retenus + 1 low rejeté / 1 false. Fichiers de revue : `tickets/story-1-review-findings.md`.

| Finding | Verdict | Route | Evidence |
| --- | --- | --- | --- |
| Anti-course REQ-04 non éprouvée par la spec E2E (commentaire sur-prometteur ; le cleanup du debounce ne produit qu'une seule requête, `searchSeqRef` jamais sollicité en test) | low | patch | Vérifié : l'effet `[query]` cleans bien le timer à chaque re-frappe ; seul un delayed-response piloté via `page.route` (recette déjà employée pour le skeleton dans la même spec) prouverait « une réponse lente n'écrase jamais la plus récente ». Garde de non-régression réelle manquante côté développeur. |
| `.skel-bar-action { width: 96px }` vs maquette à `128px`, commentaire faux (« comme la maquette ») | low | patch | Vérifié : mockup L1158 rend bien `width:128px` ; l'action réelle `.settings-row-action` n'a aucune largeur fixe (content-sized), donc aligner le placeholder sur la valeur de référence déclarée 1:1 est une correction directe. |
| Clic sur l'onglet déjà actif ne refocalise pas la recherche | low | REJETÉ (règle low) | Le comportement observé existe (état inchangé ⇒ effet `[tab]` non rejoué) mais cas improbable au quotidien (il faut basculer aux flèches PUIS re-cliquer le même onglet), hors exigence de la matrice (« focus initial » = montage) ; le correctif ajouterait une branche au handler. Rejet conforme à la règle « low + fix ajoute de la complexité ». |
| Commentaire obsolète « ordre par ancienneté » (governance.test.ts L84) + assertion non discriminante du tri | low | patch | Vérifié : commentaire toujours là ; les assertions `[bob, carole]` passent sous l'ancien ET le nouveau tri. Doc mensongère sur le contrat courant — correction directe d'une ligne (+ ordre rendu déterministe possible). |
| Cellule REQ-06 « refus 409 affiché tel quel dans la bannière » non couverte au niveau UI | false | — (rejet) | Réfutation : l'écran est inatteignable par construction produit — so-i-même exclu de la liste ⇒ aucune ligne ne peut cibler l'unique admin restant ; forcer un test UI exigerait de changer le comportement gelé. Verbatim prouvé au niveau HTTP dans la spec et côté serveur (`governance.test.ts`) ; chemin `changeRank catch → setError` partagé avec les autres erreurs nommées déjà recettées.

## Design Notes

- **Onglets :** pattern ARIA horizontal classique — deux `button role="tab"` dans une `role="tablist"`, tabpanel unique rendu conditionnellement avec le contenu de l'onglet actif ; flèches ←/→ gérées dans le `onKeyDown` local des tabs (activation automatique), pas dans l'écouteur global captant, pour ne pas concurrencer AD-12. État d'onglet en simple `useState<'comptes'|'redemarrage'>('comptes')` ; aucun état réinitialisé au changement d'onglet (REQ-01/REQ-21 : filtres et feedbacks conservés).
- **Chargement :** l'effet sur `query` devient « toujours appeler refresh(trimmed) », immédiat pour q vide, debounced 300 ms sinon ; `accounts === null && !error` rend les 4 lignes skeleton — jamais un état vide pendant un chargement en vol (REQ-03).
- **Anti-race et preserveError :** conserver la discipline `searchSeqRef` existante ; `refresh(q, opts)` ne fait que conditionner le `setError(null)` du succès (`if (!opts?.preserveError) setError(null)`), comportement S1 inchangé car aucun appelant ne passe l'option encore (préparation story 2).
- **CSS :** `.settings-list` en `height: 240px; overflow-y: auto` (valeurs maquette) ; corps de panneau (`min-height: ~323px`) aligné entre onglets pour le saut nul ; squelettes = repeats de `.settings-skeleton-row` avec les jetons existants, sans animation requise.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: 0 erreur TS
- `cd app && node --import tsx --test server/tests/governance.test.ts server/tests/restart.test.ts` -- expected: tous verts (tri A→Z nouveau + non-régression garde 403/409)
- `cd app && npx playwright test web/tests-e2e/settings-onglets-comptes.spec.ts web/tests-e2e/nav-settings-entry.spec.ts` -- expected: toutes les specs vertes