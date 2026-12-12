---
title: 'Détecter, télécharger et installer une mise à jour'
type: feature
ticket: '1'
created: '2026-12-12'
status: built
baseline_revision: '1a09647baca127f129b2aeaa0c78a867647b0e8b'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/server/app.ts
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06 / INV-1, INV-2

**Problem:** L'admin doit mettre l'app à jour en tapant dans un terminal (git fetch/checkout, npm ci, build) alors que la story attend un parcours « sans quitter le board » : icône admin-seule, panneau d'état de version, bouton qui lance `scripts/update.sh` sur le poste serveur — échec sans casse.

**Approach:** Les tags git sont la source de vérité des versions (AD-3) ; l'API admin compare `git describe --tags` à `git ls-remote --tags origin`, et un module serveur d'orchestration lance `scripts/update.sh` en sous-processus avec état + progression consultables (AD-4) — la garde de rôle unique E01 (`createRoleGuard('admin')`) protège chaque route. Décision demandeur 2026-12-12 (« Identique à Miro », capture de la grappe d'icônes en haut à droite) : l'icône « mises à jour » est une surimpression ANCRÉE EN HAUT À DROITE des deux surfaces (accueil et board), admin-seule ; le panneau s'ancre sous l'icône — pas d'entrée drawer, pas de SettingsDialog.

## Boundaries & Constraints

**Always:**
- INV-1 / AD-1 — toute route update passe par `createRoleGuard({ requireAuth })('admin')` ; refus nommé 403 « Réservé aux administrateurs. » via la porte unique, jamais un second gate.
- INV-2 — ni icône ni panneau rendus côté client pour un non-admin (masquage décoratif) ; l'épreuve du contrôle reste le 403 serveur.
- AD-4 — `scripts/update.sh` préserve la base : backup horodaté de `data/app.db`, rotation des 5 dernières, puis `git fetch --tags` → checkout tag → `npm ci` → `npm run build`. Sortie ≠ 0 = ancienne version intacte, l'ancien processus continue de servir.
- Convention d'erreur `{ error: "<message nommé en français>" }` partout (spine) ; zéro nouvelle dépendance npm.

**Never:**
- Pas de planification de redémarrage ni popup WS ici — story 2.2 (`after`). Le panneau ne propose AUCUN restart après installation : la fenêtre build→restart reste assumée sans staging (AD-4, décision demandeur 2026-12-12).
- Pas d'unité systemd ni `systemctl` dans cette story (AD-5 = périmètre 2.2) ; `update.sh` ne présume pas l'unité.
- Pas de bump manuel de version ni API Releases : tags git uniquement (AD-3), hors checkout ou sans tag → repli `package.json`, validation jamais bloquée par un dépôt absent.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-01 | HAPPY_PATH | Admin interroge l'état ; tag `vX.Y+1` existe côté origin | `{ available: true, installed, latest }` comparés depuis git | ls-remote échoue (réseau/dépôt) : état en erreur nommée « Vérification impossible… », panel affiche l'erreur, jamais de crash ni fausse version à jour |
| E02-REQ-04 | EDGE_CASE | Aucune version plus récente côté origin | `available: false` + versions comparées affichées (« la dernière est installée ») — validé demandeur 2026-12-12 | Sans tag local ni checkout : repli package.json, pas d'erreur bloquante |
| E02-REQ-02 | ERROR_CASE | Non-admin appelle GET/POST update | Icône jamais rendue ; API : 403 nommé via `requireRole('admin')` | Aucun effet de bord (pas de spawn) avant passage du gate |
| E02-REQ-05 | HAPPY_PATH | Admin clique « Mettre à jour » sur version disponible | POST lance update.sh UN SEUL job en mémoire ; progression lisible affichée puis résultat (succès nommé) | Second appel pendant un job : refus nommé « Une mise à jour est déjà en cours. », pas de second spawn |
| E02-REQ-06 | EDGE_CASE | update.sh exit ≠ 0 (build cassé factice) | Résultat = erreur nommée ; le serveur CONTINUE de servir l'ancienne version intacte en mémoire | Le job se termine, état repassable au repos ; log de sortie conservé pour diagnostic |
</frozen-after-approval>

## Code Map

**Garde & routes admin (réutiliser, ne pas dupliquer) :**
- `app/server/role-gate.ts` — `createRoleGuard({requireAuth})('admin')` L86–103 : middleware 401 puis refus nommé ; epic-mises-a-jour-admin la CONSOMME explicitement (commentaire d'en-tête).
- `app/server/governance-routes.ts` — gabarit du module autonome admin : `registerAdminRoutes(app, {db, requireAuth})`, `requireAdmin` L49, montage dans `app.ts` L440. Le nouveau module update suit le même sort (enregistré depuis app.ts, type-only imports).
- `app/server/app.ts` — `SessionUser.isAdmin` L61–63 ; point de montage des routes ~L425–440.

**Sous-processus & git :**
- AD-3/AD-4 : `git describe --tags` à chaud, repli package.json hors checkout ; repo git = racine projet (au-dessus de app/) — les commandes git tournent depuis le repo. Repo SANS tag aujourd'hui (`git describe` échoue) → repli obligatoire testé.
- `app/scripts/` existe (build-web.mjs, dev.mjs) — c'est là que naît `update.sh`, cohérent avec WorkingDirectory=<repo>/app et les chemins npm `scripts/…`.

**UI admin existante (precedents de masquage par rôle + panneaux non modaux) :**
- `web/src/App.tsx` — état `isAdmin` L15, passé aux vues ; SettingsDialog popup géré par App.
- `web/src/components/NavDrawer.tsx` L305 — precedent d'entrée admin-seule (`entry('Paramètres', …)` gardée `isAdmin`) sur DEUX surfaces (accueil fixe + drawer board).
- `web/src/views/HomeView.tsx` / `CanvasBoard.tsx` — props `isAdmin` déjà reçues des deux côtés ; panneau non modal : precedent EmojiPanel (panneau ancré, Échap/clic-hors) CanvasBoard ~L3827.

**Tests :** `app/server/tests/governance.test.ts` + `helpers.ts` (fixtures alice/bob, app ephémère) — gabarit des tests API admin ; `npm test` = node:test sur server+web ; pas de harnais DOM côté web → UI prouvée par typecheck + manuel hitl.

## Tasks & Acceptance

**Execution:**
- [x] `app/scripts/update.sh` -- script exécutable conforme AD-4 : set -euo pipefail, backup horodaté data/app.db (rotation 5), git fetch --tags → checkout du tag passé en argument → npm ci → npm run build ; messages de progression lisibles sur stdout -- cœur E02-REQ-05/06.
- [x] `app/server/update-routes.ts` + montage `app/server/app.ts` -- nouveau module registerUpdateRoutes : GET /api/admin/update/state (version installée via git describe repli package.json, dernier tag vX.Y.Z via ls-remote, available) et POST /api/admin/update/run (spawn unique en mémoire, capture stdout/stdir, état idle/running/done/error avec sortie), requireRole('admin') sur les deux -- E02-REQ-01..06.
- [x] `app/server/tests/update.test.ts` -- couverture : admin OK / non-admin 403 nommé sans spawn ; state disponible vs à jour avec remote git factice (script git simulé ou fixture PATH) ; échec update.sh exit≠0 → état error nommé, serveur vivant ; refus de second run pendant un job -- matrice complète.
- [x] `web/src/components/UpdatePanel.tsx` + montage `app/web/src/App.tsx` (aucune vue modifiée — l'ancre fixed couvre les DEUX surfaces) -- composant unique : surimpression icône ancrée haut-droite (admin-seule), clic → fetch state, rendu « Mise à jour disponible » + cible + bouton « Mettre à jour » ou « la dernière version est installée », progression/spinner pendant le run puis résultat nommé ; erreurs d'état affichées nommément -- E02-REQ-02..05.
- [x] `app/web/src/styles.css` -- styles du panneau et de l'icône dans la charte existante (pill-floating / precedents panneaux) -- pas de nouvelle feuille.
- [x] `app/docs/manual-tests.md` -- procédures UPD-1/UPD-2 style FRM : panneau deux états, non-admin sans icône + refus API, lancement réel et échec simulé sur poste serveur (hitl) -- doctrine gestes navigateur.

**Acceptance Criteria:**
- INV-2: WHEN un non-admin charge l'app, THEN aucune icône « mises à jour » n'est rendue ET chaque appel update direct reçoit le 403 nommé de la porte unique — preuve au niveau serveur, pas au rendu.
- E02-REQ-06: WHEN update.sh sort ≠ 0, THEN les requêtes suivantes servent toujours l'application ancienne version et le panneau affiche une erreur nommée avec sortie conservée — aucune action manuelle requise pour retrouver l'app.

## Implementation Notes

## Plan Change Log

## Review Triage Log

- **F1 (quick) — « Mise à jour disponible » jamais rendu (`app/web/src/components/UpdatePanel.tsx`)** — verdict `medium` → routé **patch**. Vérifié : la recherche de la chaîne gelée par E02-REQ-03 ne Returns rien dans le composant ; la disponibilité n'est rendue qu'implicitlyement (dl + bouton) alors que la tâche du plan et la procédure UPD-2 du doc manuel affirment exactement cette phrase — le geste hitl documenté échouerait contre l'implémentation. Correctif direct : une ligne d'état nommée quand available.
- **F2 (quick) — TOCTOU double spawn sur POST /run (`app/server/update-routes.ts` L207 vs await versionState L218)** — verdict `high` → routé **patch**. Vérifié : le garde `jobStatus === 'running'` est évalué synchroniquement AVANT l'await de résolution de cible ; deux POST concurrents (double-clic impatient — UI non protégée pendant la fenêtre) passent tous les deux et spawnent deux `bash scripts/update.sh` → git checkout + npm ci en parallèle sur le même repo, exactement ce que AD-4 protège. Les tests ne couvrent que l'appel séquentiel. Correctif direct : réserver le job (flag synchrone) avant tout await.
- **F3 (quick) — `{tag}` explicite non validé, flux brut vers git checkout (`update-routes.ts` L213–216 + `update.sh` L40)** — verdict `low` → routé **patch**. Vérifié : toute string non vide part en argv de checkout ; « HEAD~1 », branche ou option « -… » sont interprétés par git, dérive d'AD-3 (tags vX.Y.Z seuls). Exposed uniquement à un admin authentifié hors UI — usage quotidien improbable MAIS correctif direct trivial (validation sémantique) donc gardé. Les tests couvrent le défaut ; ajouter le cas refus nommé.
- **F4 (quick) — texte client inventé masquant l'erreur nommée serveur (`UpdatePanel.tsx` L109–110, repli L61)** — verdict `medium` → routé **patch**. Vérifié : seul un 409 affiche le message serveur ; un 503 « Vérification impossible… » émis par POST /run est remplacé par « Lancement impossible. », contredisant la convention spine `{ error: "<message nommé>" }` ET le commentaire du composant lui-même (« jamais un texte inventé »). Correctif direct : afficher err.message tel quel.
- **F5 (quick) — pas de retour arrière checkout si npm ci/build échoue (`update.sh` L40–45)** — verdict `medium` → routé **patch**. Vérifié : après checkout réussi, un échec build leave le working tree sur la version cassée ; or l'Always gelé du plan dit « Sortie ≠ 0 = ancienne version intacte » et UPDATE_FAILED_MESSAGE affirme « l'installation précédente reste intacte » — faux côté disque. Correctif direct : restaurer le ref précédent avant exit non-zéro.
- **F6 (quick) — job orphelin au teardown des tests (`update.test.ts` REQ-05, POST final `again`)** — verdict `low` → rejeté. Vérifié : l'assertion sur spawned.log précède le second run ; aucune assertion ne dépend des écritures post-teardown ; le tmpdir est sous la politique OS. Exposer les handles child pour tuer proprement serait une surface neuve au-delà d'une correction directe — rejet conforme à la règle low + correctif non-direct.

REQ-03 reste prouvé par le geste humain hitl (UPD-2) comme prévu au plan — pas de harnais DOM côté web ; la correction F1 aligne le rendu sur la phrase que UPD-2 vérifie.

## Design Notes

- **Progression sans nouveau bus** : GET /state est pollé (~1 s) pendant le run ; la sortie stdout de update.sh remonte tronquée dans l'état du job. Le notifier WS reste réservé à l'avertissement redémarrage (story 2.2) — pas de second chemin temps réel ici.
- **Job en mémoire, pas en base** : un seul processus serveur, une seule mise à jour possible ; le state idle/après-redémarrage se réinitialise naturellement. Persister serait une source de vérité duplicative (le git reste la source de vérité des versions).
- **Déclencheur icône haut-droite** : un seul composant monté par App (props isAdmin) au-dessus des deux vues — évite de dupliquer l'icône dans HomeView et CanvasBoard ; ancrage fixed top-right hors flux canvas, precedent du drawer fixe pour le z-index.
- **Remote git injectable pour les tests** : le module reçoit `execFile`/commandes en option (defaut vrai), comme l'injection apply() de commitGroupDrag — testabilité sans réseau ni repo factice complet.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: clean
- `cd app && node --import tsx --test server/tests/update.test.ts` -- expected: vert (gate, deux états d'état, échec sans casse, run unique)
- `cd app && npm test` -- expected: suites complètes vertes (non-régression governance/realtime)

**Manual checks:**
- hitl poste serveur : tag local plus récent → « Mise à jour disponible » ; lancement réel puis build cassé factice → ancienne version servie + erreur nommée (UPD-* dans manual-tests.md).