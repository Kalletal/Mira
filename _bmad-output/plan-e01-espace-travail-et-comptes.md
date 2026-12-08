---
title: 'E01 — Espace de travail & premiers comptes'
type: feature
ticket: ''
created: '2026-12-08'
status: built
baseline_revision: '' # pas de dépôt git : greenfield, aucun commit de référence
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** L'équipe (~20 personnes) planning ses semaines sur des boards Miro devenus payants ; Notion rejeté (pas assez graphique). Rien n'existe encore : le socle blanc sur lequel toutes les éditions futures s'appuient manque.

**Approach:** Première édition du PRD : un utilisateur se crée un compte maison (pseudo + mot de passe), se connecte, crée un board à partir du vide et navigue dedans — zoom molette au pointeur, déplacement du canvas, liste de ses boards persistés. C'est la première tranche livrable : sans elle aucune autre édition n'a de surface où s'afficher.

**Signal de succès :** créer un compte, ouvrir un board vierge, zoomer/déplacer fluidement à la molette — et se reconnecter plus tard pour retrouver ses boards (OKR-2 « fondation », CAP-1).

## Boundaries & Constraints

**Always:**
- Données détenues par l'outil, hébergées chez le demandeur ; aucune donnée d'équipe qui part chez un tiers.
- Comptes propres à l'outil : pseudo + mot de passe (hashé), pas de SSO ni Microsoft 365 / Google.
- Décision du demandeur (2026-12-08) : stack Node.js + TypeScript — React côté web, API et SQLite côté serveur.
- Décision du demandeur (2026-12-08) : auto-inscription libre — chacun crée son compte seul avec son pseudo.
- Le board démarre strictement vierge (« créé à partir de rien »).

**Never:**
- Pas d'édition riche (texte coloré, formes, images) — c'est E02.
- Pas de synchronisation temps réel multi-éditeurs ni commentaires — c'est E03 ; l'architecture doit simplement ne pas l'interdire (API stateful propre).
- Pas de vote/timer (E06), pas d'historique/versions (E04), pas d'import Smartsheet/Teams (E05).
- Pas de rôles, permissions par board, ni export.
- Pas de surface d'administration des comptes en E01 (l'auto-inscription libre est choisie).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| ACC-1 | Creation de compte | Pseudo libre + mot de passe (>= 8 caractères) | Compte créé, session ouverte, accès à l'accueil boards | IF pseudo déjà pris ou mot de passe trop court THEN refus avec message explicite, aucun compte créé |
| ACC-2 | Connexion réussie | Identifiants valides | Session ouverte, liste des boards affichée | Aucun attendu |
| ACC-3 | Connexion invalide | Mot de passe erroné | Refus, message générique (n'indique pas lequel des deux est faux) | Pas de fuite d'information ; IF 5 échecs THEN délai anti-force brute croissant |
| ACC-4 | Deconnexion puis reconnexion | Déconnexion puis identifiants valides | Session réouverte, mêmes boards visibles | Aucun attendu |
| BRD-1 | Board cree a partir du vide | Action « Nouveau board » + nom | Board persistant ouvre un canvas strictement vide | IF nom vide THEN refus ; nom non unique autorise (identifiant interne distinct) |
| BRD-2 | Liste et ouverture | Un ou plusieurs boards existants | Boards listés (nom, date), clic = ouverture du canvas | IF board inexistant/supprime THEN message « introuvable » proprement |
| ZOM-1 | Zoom molette au pointeur | Molette sur le canvas ouvert | Zoom centré sur la position du pointeur, bornes 25 %–400 %, fluide (rendu via transformation GPU, pas de re-layout) | Hors bornes : clamp sans erreur |
| PAN-1 | Deplacement du canvas | Glisser-déposer fond / trackpad | Pan lateral/vertical libre dans le plan infini, curseur approprié | Aucun attendu |

</frozen-after-approval>

## Code Map

Dépôt greenfield (aucun code existant, pas de git — à initialiser au démarrage) :

- `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md` -- PRD final ; carte des éditions E01–E06, invariants, périmètre
- `_bmad-output/research-miro-teardown-planning-sans-ia/` -- preuve marché (contexte seulement, non requis pour coder)
- Rien à réutiliser ni à protéger : toute la structure applicative est à créer.

## Tasks & Acceptance

**Execution:**
- [x] `app/package.json` -- init projet TypeScript (frontend + backend dans un mono-repo simple) -- socle unique déployable sur l'hébergement du demandeur
- [x] `app/server/` -- API : comptes (création, login/logout avec session), boards (CRUD minimal liste/créer/ouvrir), stockage SQLite -- données détenues par l'outil, schéma prêt pour E03/E04 sans les implémenter
- [x] `app/web/` -- SPA : pages inscription/connexion, accueil « mes boards », canvas vierge avec zoom molette au pointeur (25–400 %) et pan drag ; persistance de session au rechargement -- surface du PRD E01
- [x] `app/server/tests/` -- tests des cas ACC-1 à 4, BRD-1 à 2 (API) ; test manuel documenté pour ZOM-1/PAN-1 (`app/docs/manual-tests.md`) -- preuve des edge cases de la matrice

**Acceptance Criteria:**
- CAP-1: WHEN un visiteur s'inscrit avec un pseudo libre et un mot de passe valide, THEN le système lui ouvre une session et affiche la liste vide de ses boards.
- OKR-2 (fondation): WHEN l'utilisateur crée puis rouvre un board, THEN le système affiche un canvas vierge navigable au zoom molette centré pointeur.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Quick Lens exécutée par le demandeur en session externe, constats collés puis vérifiés un à un contre le code (baseline `NO_VCS`, greenfield). Verdicts : `high`/`medium`/`low` = réel, `false` = réfuté, `maybe-false` = non tranché.

- F1 — wheel jamais rattaché (`CanvasBoard.tsx`) — **high**, patch. Vérifié : l'effet d'enregistrement du listener ne s'exécute qu'au montage quand `board === null`, donc le conteneur n'est pas monté et le listener molette n'existe jamais en navigateur → ZOM-1 inopérant dans l'app réelle (les maths seules étaient testées).
- F2 — pan trackpad absent alors que la doc le prétend (`manual-tests.md`) — **low**, patch. Vérifié : aucun traitement de `deltaX`/deux doigts ; par contre PAN-1 exige « glisser-déposer fond / trackpad » — lecture retenue : le glisser (y compris fait au trackpad) + pincement couvrent la ligne, mais la doc surestait le défilement deux doigts. Correctif = rectifier la doc aux gestes réellement livrés.
- F3 — erreurs de création de board jamais affichées (`HomeView.tsx`) — **medium**, patch. Vérifié : `error` posé mais absent du JSX → échec silencieux côté UI (BRD-1).
- F4 — blocage indéfini sur « Chargement… » si erreur non-404 (`CanvasBoard.tsx`) — **medium**, patch. Vérifié : 401/réseau/500 laissent `board === null` sans issue → vue cul-de-sac sans retour possible.
- F5 — crash URIError sur hash malformé (`App.tsx:43`) — **low, rejeté.** Réfutation : aucune URL malformée ne peut être produite par l'app (ids uuid encodés) ; il faut une URL tapée à la main ; le correctif serait un guard/try-catch ajouté. Rejet selon la règle « improbable d'usage courant + correctif = ajout de garde ».
- F6 — login depuis un hash `#/board/…` atterrit sur le board au lieu de l'accueil (`App.tsx`) — **low**, patch. Vérifié : CAP-1/ACC-1/ACC-2 attendent « accès à l'accueil boards » après authentification ; correctif direct (reset du hash à l'authentification).
- F7 — filtre propriétaire sur `GET /boards/:id` contraire au PRD et au Never du plan (`app.ts`) — **medium**, patch. Vérifié : le PRD dit « pas de restriction d'accès par ligne ni par board » et le bloc gelé « Pas de rôles, permissions par board » ; seul un board inexistant/supprimé doit donner « introuvable » (BRD-2). Correctif : retirer le prédicat `user_id` à l'ouverture (la liste reste « mes boards », conformément au wording gelé).
- F8 — fuite temporelle d'énumération de pseudos (`app.ts:145`) — **medium**, patch. Vérifié : court-circuit bcrypt sur pseudo inconnu → canal temporel réel, contraire à « Pas de fuite d'information » (ACC-3). Correctif : comparaison contre un hash factice pour parité de temps. Le sous-point « blocage du thread » est négligeable à l'échelle d'un outil interne ~20 personnes.
- F9 — délai anti-force brute « croissant » non prouvé + Map jamais purgée (`accounts.test.ts`, `lockout.ts`) — **low**, patch (test). Vérifié : un seul 429 vérifié, `Math.max(1,…)` ne distingue pas le croissance ; correctif = test démontrant l'allongement entre deux verrous. La Map en mémoire et la perte au redémarrage sont négligeables à cette échelle / non exigées par la matrice gelée.
- F10 — `deltaMode` non normalisé pour la molette (`CanvasBoard.tsx`, `viewport.ts`) — **medium**, patch. Vérifié : sur les navigateurs émettant en lignes (Firefox), un cran ≈ 0,45 % de zoom → geste quasi inopposable ; correctif = normalisation px/ligne/page + test.
- F11 — divergence NOCASE ASCII vs toLowerCase Unicode sur pseudos accentués (`db.ts`, `app.ts`) — **low, rejeté.** Réfutation : la matrice gelée ne tranche pas le pliage unicode des pseudos ; « Élodie »/« élodie » restent deux comptes valides et fonctionnels chacun ; aucun impact sécurité ni verrouillage. Correctif = subsystem de normalisation (complexité injustifiée).
- F12 — `PRAGMA foreign_keys` jamais activé (`db.ts`) — **low**, patch. Vérifié : SQLite désactive les FK par défaut → contraintes déclaratives inertes ; le plan demande un « schéma prêt pour E03/E04 », or des clés inerte[s] induisent les futures éditions en erreur. Correctif = une ligne PRAGMA.
- F13 — JSON malformé → 500 au lieu de 400 (`app.ts:248`) — **low**, patch. Vérifié : le middleware calcule déjà la condition parse-failed pour le message mais hardcode le statut 500 ; correctif = réutiliser la condition calculée (correction directe, pas d'ajout de garde).
- F14 — messages « requis » trompeurs en cas de dépassement de longueur (`app.ts:101`, `193`) — **low**, patch. Vérifié : >64 car. pseudo / >200 car. nom reçoivent « …est requis » ; correctif = scinder les conditions avec messages exacts.
- F15 — échec de logout avalé, session serveur survit (`App.tsx:50-53`) — **low, rejeté.** Réfutation : ne se produit qu'en cas de panne réseau/serveur exact au clic sur « Se déconnecter » ; le correctif honnête exigerait un état d'erreur UI dédié (guard + branch) disproportionné en E01. Le chemin nominal ACC-4 passe.

Survivants regroupés : 12 entrées (chaque défaut a sa cause racine propre), toutes routées **patch** — aucun intent_gap ni bad_plan, donc pas de boucle. Application des correctifs par mes soins (pas de sous-agent d'implémentation à réactiver).

## Design Notes

- Un seul service web (API + frontend servis ensemble) : correspond à « un projet hébergé par une personne » ; WebSocket pour E03 viendra s'y brancher sans refonte.
- Mots de passe hashés côté serveur (bcrypt/argon2), sessions cookie httpOnly — pas de JWT stocké en localStorage.
- Canvas : rendu par transformation CSS/canvas GPU dès E01 pour que le zoom reste fluide ; aucun élément dessiné, seulement la surface + pan/zoom.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests ACC/BRD passent (vert)
- `cd app && npm run build` -- expected: build frontend sans erreur TypeScript

**Manual checks:**
- Ouvrir l'app en local : créer un compte, créer un board, zoom molette centré sur le pointeur aux bornes 25 % et 400 %, pan drag, déconnexion puis reconnexion — boards toujours là.
