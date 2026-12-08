---
title: 'E02 — Édition riche complète (texte enrichi, formes, images, verrous)'
type: feature
ticket: ''
created: '2026-12-08'
status: built
baseline_revision: 'd1c5bfbbe26c82b89535f64d20f9bb8989d1c4e93' # HEAD au 2026-12-08 (E01 built)
route: full
route_source: auto
risk: medium # touche le canvas quotidien + première couture externe ; additif et couvert par tests existants
review: quick
review_source: pinned
lenses_ran:
  - quick
review_loop_iteration: 0
context:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - _bmad-output/plan-e01-espace-travail-et-comptes.md # plan de référence E01 (structure, revues F1–F15)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** CAP-2 ; INV-2 ; OKR-2 (bande Passable)

**Problem:** Le canvas E01 est vierge et navigable, mais on ne peut rien y poser : l'équipe (~20 personnes) doit encore ouvrir Miro pour chaque geste d'édition quotidien.

**Approach:** Deuxième édition du PRD : sur un board ouvert, un membre ajoute des textes enrichis (couleurs), des formes et des images cherchées dans une banque d'images libres de droits (voir décision OQ-1), les déplace et les verrouille — verrou simple (réversible par tous via l'UI) ou protégé (poser/lever/supprimer refusés, poseur identifié). Les éléments sont persistés côté serveur sur le board.

**Signal de succès :** recopier une semaine réelle existante à l'identique dans un board — chaque geste quotidien d'édition faisable sans ouvrir Miro (OKR-2 Passable : « chaque membre peut tenir SA journée dedans »).

## Boundaries & Constraints

**Always:**
- **INV-2 :** IF un membre tente de déverrouiller ou supprimer un élément au verrou protégé, THEN l'outil refuse et affiche qui a posé le verrou.
- Clarification INV-2 (demandeur, 2026-12-08 — revue Quick) : « un membre » exclut le poseur ; le poseur reste maître de son propre bloc protégé (éditeur/suppression/retrait), tous les autres membres sont refusés avec le nom du poseur.
- Données détenues par l'outil ; éléments et verrous persistés en SQLite, survivant rechargement/redémarrage.
- Pas de restriction d'accès par board (cohérent E01 : tout membre authentifié édite).
- Le schéma `elements` reste compatible avec les éditions futures sans migration cassante (E03 réservation sur éléments ; E04 versions = snapshots du même modèle).
- Décision OQ-1 (demandeur, 2026-12-08) : images via **banque d'images libres de droits** — API Pixabay en fournisseur par défaut (clé `PIXABAY_API_KEY` fournie par le demandeur ; Openverse sans clé comme repli documenté). Pas de scraping Google Images, pas de SERP payant. La couture unique `app/server/images.ts` reste interchangeable ; si aucune clé n'est configurée, la recherche d'images se désactive proprement (message clair, board inchangé).

**Never:**
- Pas de synchronisation temps réel multi-éditeurs ni réservation d'édition — c'est E03 (INV-1a/1b/1c hors périmètre ici) ; l'API stateful ne doit pas l'interdire.
- Pas d'historique/restauration (E04), pas de vote/timer (E06), pas d'import (E05).
- Pas d'upload de fichiers ni d'export : les images viennent uniquement de la recherche (décision demandeur « Google Images seulement »).
- Pas de rôles/permissions beyond INV-2.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| TXT-1 | Texte enrichi posé et édité | Action « texte » + double-clic pour saisir ; couleur choisie dans la palette | Élément texte rendu sur le canvas, couleur appliquée, persisté au rechargement | IF saisie vide THEN l'élément vide est supprimé, rien de fantôme créé |
| SHP-1 | Formes posées | Panneau formes (rectangle, ellipse, losange) + clic/posage sur le canvas | Forme rendue à la position du pointeur en coordonnées monde (zoom 25–400 % inclus), persistée | Aucun attendu |
| IMG-1 | Image via recherche (banque libre de droits) | Requête texte dans le panneau image ; grille de résultats Pixabay ; clic = posage | Image affichée sur le board, persistée et rechargée plus tard | IF échec réseau/API THEN message clair dans le panneau, board inchangé ; résultat vide = « aucun résultat » |
| LCK-1 | Verrou simple | Pose du verrou simple sur un élément (poseur identifié) | Élément non déplaçable/éditable via l'UI ; n'importe quel membre peut lever le verrou simple, poseur affiché | Aucun attendu |
| INV-2 | Verrou protégé | Membre B tente de déplacer / éditer / supprimer / lever le verrou protégé posé par A | Refus avec message nommant le poseur (A) ; élément inchangé côté serveur ET client | IF requête hors UI (API directe) THEN refus serveur 403 aussi — l'UI n'est pas seule gardienne |
| ELN-1 | Déplacement et persistance | Glisser un élément libre sur le canvas zoomé/panné | Position monde mise à jour, exacte quel que soit le viewport ; rechargement = position identique | Échec réseau : retour visuel de l'état précédent, pas d'erreur silencieuse |
| BRD-3 | Éléments d'un board inexistant | Créer/éditer un élément sur board 404 | Refus propre | 404 « Board introuvable », aucun orphan element créé |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- schéma SQLite (`SCHEMA`, `openDb`) ; commentaire prévoyant déjà une table `elements`. Ajouter `CREATE TABLE elements (id TEXT PK, board_id FK→boards, type 'text'|'shape'|'image', x REAL, y REAL, w/h optionnels, payload JSON [couleur/taille/forme/url], lock_level 'none'|'simple'|'protected', locked_by INT NULL REFERENCES users, updated_at)`.
- `app/server/app.ts` -- Express 5 ; motif réutilisable : `requireAuth`, validation `typeof req.body…`, réponses `{ error }` + statuts 400/403/404/409. Y ajouter (ou extraire dans `routes-elements.ts` si le fichier grossit trop) : GET/POST `/api/boards/:id/elements`, PATCH/DELETE `/api/elements/:id`, verrouillage via PATCH ; **INV-2 appliquée côté serveur**.
- `app/server/images.ts` (nouveau) -- la couture unique vers le fournisseur d'images, **Pixabay** par défaut (`searchType=image`, clé via env `PIXABAY_API_KEY`) : requête → normalisation des résultats ; route `/api/images/search`. Isoler pour pouvoir changer de fournisseur sans toucher au reste.
- `app/web/src/views/CanvasBoard.tsx` -- canvas existant : `.world` vide, listeners wheel/pointer de pan (attention : le pan écoute sur le conteneur — les pointer events des éléments doivent `stopPropagation`), refetch board au montage. Rendu des éléments en divs absolus dans `.world` + toolbar d'édition dans le topbar.
- `app/web/src/viewport.ts` -- `toWorld`/`toScreen` déjà présents et testés : sert au posage/dragging d'éléments ; ne pas modifier les maths de zoom.
- `app/web/src/api.ts` -- motif `request<T>` + methods typées ; ajouter elements/images.
- `app/server/tests/helpers.ts` -- harness HTTP avec jar cookie ; étendre `Client` pour les éléments. Tests E01 : `server/tests/*.test.ts` (node:test) — même pattern pour els nouveaux cas.
- Ne pas changer : maths viewport (revues F2/F10 d'E01 corrigées), authentification, flux hash-routing (`App.tsx`).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- table `elements` (+ index board_id) dans SCHEMA -- persistance E02 sans migration cassante
- [x] `app/server/app.ts` -- routes éléments (liste, création, PATCH move/edit/style, DELETE) + verrous simple/protégé avec enforcement serveur INV-2 et poseur identifié -- matrice ELN-1/LCK-*/BRD-3
- [x] `app/server/images.ts` + route `/api/images/search` -- couture fournisseur selon décision OQ-1 ; message d'erreur propre si échec -- IMG-1
- [x] `app/web/src/views/CanvasBoard.tsx` (+ composants dédiés si besoin : toolbar, panneau image) -- rendu éléments dans `.world`, création/édition texte coloré, forme, drag en coordonnées monde, verrous UX -- TXT-1/SHP-1/LCK-*
- [x] `app/web/src/api.ts` -- méthodes clients elements/images
- [x] `app/server/tests/elements.test.ts` -- tests API des cas TXT-1 (validation), SHP-1, IMG-1 (avec fournisseur bouchonné), LCK-1, INV-2 (403 serveur + poseur nommé), ELN-1, BRD-3 -- preuve de la matrice
- [x] `app/docs/manual-tests.md` -- gestes manuels : posage texte/forme/image, drag zoomé, verrous, rechargement -- vérification OKR-2 Passable
- [x] Retravails revue quick (F9a/Q2-A) -- `createImageStore` + montage `/assets`, téléchargement au posage dans le POST image, store injectable en test ; correctifs P1–P9 du Review Triage Log appliqués.

**Acceptance Criteria:**
- CAP-2: WHEN un membre ajoute un texte coloré, une forme et une image trouvée via la recherche puis recharge le board, THEN les éléments apparaissent identiques aux positions posées.
- OKR-2 (Passable): WHEN un utilisateur recopie une semaine réelle avec uniquement textes enrichis, formes et images, THEN chaque geste d'édition est faisable sans ouvrir Miro.

## Implementation Notes

- Implémentation directe (pas de sous-agent d'implémentation disponible) ; plan + PRD chargés en contexte avant de coder.
- **Lecture retenue d'INV-2 (à valider en revue)** : un élément protégé reste modifiable/supprimable par SON poseur (le manager peut délier ses propres blocs figés, UJ-A/UJ-C) ; tous les autres membres sont refusés 403 avec le pseudo du poseur. La matrice gelée (cas B ≠ A) est satisfaite telle quelle.
- Verrou simple = garde client douce + état visible avec poseur ; serveur permissif dessus (décision Design Notes), protégé = enforcement serveur strict (`app/server/elements-routes.ts` → `refusesProtected`).
- Routes éléments extraites dans `server/elements-routes.ts` (~350 lignes) pour ne pas gonfler `app.ts` ; `requireAuth` passé par contexte (pas de cycle d'import runtime).
- Fournisseur images injectable (`createApp({ imageSearch })`) : tests sans réseau — stub normal, fournisseur qui lève → 502, absence de clé → 503 message de configuration. Cache mémoire 24 h dans le provider Pixabay (condition d'usage documentée), borné à 500 entrées.
- Pas de redimensionnement d'éléments en E02 : formes aux tailles par défaut serveur (SHAPE_DEFAULTS, source unique) ; images bornées 360 px côté max. La matrice ne l'exige pas.
- Posage : toolbar « T Texte » / ▭ ◯ ◇ puis clic sur le canvas (l'outil est consommé au clic) ; double-clic fond = texte direct ; image posée au centre du viewport avec jitter anti-empilement.
- Bug attrapé par les tests pendant l'implémentation : `validatePayload` retournait tôt quand `payload` absent → défauts de type non appliqués à la création (corrigé, racine).
- `App.tsx` reçoit un prop supplémentaire `pseudo` vers CanvasBoard (distinction « mon verrou protégé » vs autrui) — hors liste Code Map mais strictement additif ; flux hash-routing inchangé.
- Documentation : README (env `PIXABAY_API_KEY`, tests E02, notes architecture), docs/manual-tests.md étendu section E02 + preuve OKR-2 Passable.

--- Lot de correctifs post-revue quick (décisions demandeur Q1-A / Q2-A du 2026-12-08) :

- F2b résolu : clarification « le poseur est maître de son bloc » inscrite dans le bloc gelé (renégociation humaine) — `refusesProtected` confirmé sans changement.
- P1 (F1) : toast nommé au geste sur élément verrouillé + branche barre d'actions « protégé par X — modification refusée » ; plus aucun échec muet pour B.
- P2 (F3+F4) : rollback local `(startX, startY)` quand le PATCH de drag échoue même hors-ligne ; `onPointerCancel` sur les trois vues d'éléments ; position finale tenue dans la ref de drag (fin de la lecture état-React).
- P3 (F5, high) : `.element-text { width: max-content }` — le containing block 1×1 de `.world` n'écrase plus les textes en colonne.
- P4 (F6c) : auto-hauteur textarea recalculée à chaque frappe (`onInput`).
- P5 (F7) : coupe du losange déplacée sur un calque interne `.diamond-fill` — outline et badges de verrou visibles.
- P6 (F8) : sélecteur générique des boutons exclus pour `.swatch`/`.image-hit`.
- P7 (F10) : tri des éléments par `rowid` — ordre de pose déterministe au rechargement.
- P8 (F12a) : double-clic stoppé sur formes et images.
- P9 (F13) + F9a : tests — déverrouillage protégé refusé à B explicitement, cycle API complet d'un élément image (téléchargement au posage → chemin local → relecture → service `/assets` réel), URL invalide 400 avant téléchargement, store en échec 502 / absent 503 ; `createImageStore` avec plafond 8 Mo et contrôle content-type ; normalisation Pixabay filtrée aux URLs http(s) et webformat(640 px) préféré.
- Bug attrapé par le nouveau test : montage `/assets` ≠ sous-répertoire d'écriture — unify sous `<assetDir>/images/` (production et stub).
- Vérification finale du lot : `cd app && npm test` → 37/37 verts ; `npm run build` OK.

## Plan Change Log

- 2026-12-08 — déclencheur : F9a (bad_plan, quick) — URLs Pixabay persistées brutes cassent IMG-1 (« rechargée plus tard », validité 24 h documentée + hotlink permanent interdit) et contredisent « Données détenues par l'outil ». Amendement des sections non gelées : Code Map (`images.ts` + nouveau stockage d'assets), Design Notes (téléchargement au posage, orphelins assumés, webformat 640 px préféré car affichage borné à 360 px), tâches ajoutées. Décision demandeur confirmée (Q2-A). État nuisible évité : images de board mortes après 24 h + violation des conditions Pixabay.
- KEEP : modèle polymorphe `elements` et ses tests ; enforcement INV-2 serveur (`refusesProtected`) — confirmé correct par la clarification Q1-A du demandeur sur le bloc gelé ; couture `ImageSearchProvider` injectable en test ; maths viewport E01 intacts ; pipeline blur→suppression pour les textes vides (TXT-1).

## Review Triage Log

Quick Lens exécutée par le demandeur en session externe, constats collés puis vérifiés un à un contre le code (baseline `d1c5bfb`, HEAD du dépôt). Verdicts : `high`/`medium`/`low` = réel, `false` = réfuté, `maybe-false` = non tranché. Numérotation = ordre des constats collés (F1…F13).

- F1 — INV-2 muet côté UI pour un membre B sur un élément protégé autrui — **medium**, patch. Vérifié : la barre d'actions n'a aucune branche `foreignProtected` (CanvasBoard.tsx ~L471) ; le badge `.lock-badge` est en `pointer-events:none` (title inaccessible) ; drag/double-clic/couleur/Supprimer échouent sans message — seul Delete atteint le 403 nommé. La matrice gelé exige « refus avec message nommant le poseur » sur ces gestes → correctif : branche d'affichage « 🛡 protégé par X » + refus nommé aux gestes.
- F2a — Suppression d'un élément au verrou simple sans lever le verrou (bouton/Delete) — **false**. Réfutation : LCK-1 gelé ne dit « non déplaçable/éditable via l'UI » et ne mentionne pas la suppression ; la politique serveur permissive sur les verrous simples est la décision Design Notes assumée. L'incohérence drag-bloqué/suppression-autorisée est absorbée par le passage de cohérence du correctif F1.
- F2b — Le poseur A peut éditer/supprimer/lever SON propre verrou protégé (contre la lecture littérale d'INV-2 « IF a member tries… ») — **intent_gap** (loopback demandeur). Le bloc gelé est en tension interne : l'invariant partagé dit « un membre », la matrice I/O ne concretise que le cas B ≠ A ; lire au literal verrouille définitivement les blocs du manager depuis l'UI (aucune issue, UJ-A/UJ-C deviennent absurdes). Question humaine posée — pas de déduction d'intent possible car deux lectures plausibles.
- F3 — Échec réseau en fin de drag : `refreshElements()` échoue aussi hors-ligne et avale l'erreur → position non persistée affichée quand même — **medium**, patch. Vérifié : seule la voie du drag est optimiste ; `patchAndReplace` ne peut pas revenir en arrière sans réseau. Correctif direct : restaurer `(startX, startY)` quand le PATCH échoue.
- F4 — `onPointerCancel` absent sur les éléments + position finale lue dans la closure `elements` — **medium**, patch (cancel) / **low** absorbé (closure). Vérifié : aucun cancel handler → ref de drag sale possible, puis survol qui « drague » sans clic (réel, peu fréquent mais perturbe l'état ELN-1) ; pour la closure React : les événements discrets rendent avant le suivant en pratique — risque négligeable, éliminé au passage en stockant la dernière position dans `dragRef`.
- F5 — Textes hors édition écrasés en colonne ~48 px : `.world` fait 1×1 px et sert de containing block au shrink-to-fit des éléments absolus — **high**, patch. Vérifié (maths CSS §10.3.5) : largeur dispo ≈ max(0, 1px − x) → retour à la ligne mot-à-mot/lettre-à-lettre pour tout texte posé ; cœur du livrable TXT-1/CAP-2 visuellement cassé depuis E02 (E01 n'avait aucun élément). Correctif : largeur explicite `max-content` bornée.
- F6a — Élément texte vide fantôme si rechargement avant blur + course blur/click sur la barre d'actions — **low**, rejeté. Vérifié : réel mais conséquence = désordre récupérable à la main / toast 404 transitoire ; l'exigence gelée « saisie vide → élément supprimé » est tenue par le commit au blur ; un correctif honnête (cycle de vie brouillon côté client ou hook unload) ajoute complexity disproportionnée.
- F6b — `deleteAndRemove` vidant la sélection inconditionnellement — **false**. Réfutation : tous les chemins d'appel (bouton, touche Delete sur l'élément sélectionné ; commit au blur qui sélectionne l'élément édité au pointerdown préalable) ont déjà l'élément supprimé en cours de sélection ou une désélection fond déjà effectuée — aucune troisième sélection observable n'existe (un seul `editingId` à la fois).
- F6c — Textarea non contrôlée : hauteur calculée une seule fois (callback ref), puis `overflow:hidden; resize:none` → saisie multiligne masquée pendant la frappe — **medium**, patch. Vérifié : aucune recalculation à la saisie ; le rendu final après blur est correct mais la frappe multiligne est invisible — geste quotidien de planning. Correctif direct : recalcul au `onInput`.
- F7 — `clip-path: polygon(...)` posé sur le conteneur `.element-diamond` rogne l'outline de sélection et les badges 🔒/🛡 hors boîte — **medium**, patch. Vérifié : clip-path rogne descendants et contour → losange verrouillé sans indicateur visible (LCK-1 « poseur affiché » compromise pour cette forme). Correctif : structure interne non rognée (coupe sur un calque enfant).
- F8 — Spécificité `button:not(.primary):not(.tab)` = (0,2,1) > `.swatch`/`.image-hit` → pastilles et vignettes mal stylées, anneau actif perdu — **low**, patch. Vérifié : calcul de spécificité exact ; consécutif visuel quotidien mais fonctionnel conservé. Correctif : sélecteurs de surcharge plus spécifiques.
- F9a — URLs Pixabay persistées brutes : `webformatURL` « valid for 24 hours », hotlink permanent interdit (« download them to your server first »), `largeImageURL` réservé aux comptes full-API ([docs officielles](https://pixabay.com/api/docs/)) → images cassées au rechargement ultérieur — **high**, bad_plan. Vérifié : contredit le gel IMG-1 « persistée et rechargée plus tard », Always « Données détenues par l'outil » et les conditions Pixabay ; la correction (télécharger les octets côté serveur au posage + servir localement) n'est pas triviale ni sans surface publique → hors patch. Sous-point 9b (hits sans URL non filtrés) : **false** — la chaîne de repli `largeImageURL ?? webformatURL` couvre les champs documentés ; durcissement à inclure dans le retravail anyway.
- F9c — « Couplage Pixabay dans app.ts » — **false**. Réfutation : app.ts ne fait que câblage (factory + env) derrière l'interface `ImageSearchProvider`, injectable en test (`options.imageSearch`) ; changer de fournisseur = un appel de factory, la couture annoncée tient.
- F10 — Ordre d'empilement non déterministe au rechargement : tri par `datetime(created_at)` (précision seconde) puis id UUID aléatoire → deux éléments posés dans la même seconde peuvent s'inverser — **low**, patch. Vérifié : vrai en SQL ; impact limité aux chevauchements mais tri par insertion direct (`rowid`).
- F11 — Validation asymétrique POST/PATCH sur w/h, clés payload acceptées hors type, `w:null` effaçant les dimensions d'une forme — **low**, rejeté (groupe). Vérifié : inatteignable depuis l'UI (qui n'émet jamais ces formes) ; surface API directe uniquement ; le durcissement = gardes éparses non demandées par la matrice — à reprendre quand E05 réutilisera cette API.
- F12a — Double-clic sur forme/image non stoppé → crée un texte par-dessus (même verrouillé) — **medium**, patch. Vérifié : `onDoubleClick` stoppé uniquement pour les textes ; le geste existe et l'élément fantôme qui en résulte ne s'auto-nettoie que s'il reste vide. Correctif direct.
- F12b — useEffect clavier sans tableau de dépendances (ré-abonnement à chaque rendu, y compris pendant un drag) — **low**, rejeté. Vérifié : aucun tort utilisateur mesurable à cette échelle (~20 personnes, listener re-rattaché quelques dizaines de fois par seconde au pire) ; le correctif propre exige de retravailler les closures capturées → pas une correction directe.
- F13 — Manques de couverture tests : tentative de déverrouillage protégé par B jamais testée (cœur d'INV-2), cycle API d'un élément image non testé, chemin « aucune clé » court-circuité par injection — **medium**, patch. Vérifié : vrai ; les deux premiers sont des correctifs de test directs ; le troisième sera reprise avec le retravail F9a.

Survivants au routage : 1 entry intent_gap (F2b), 1 entry bad_plan (F9a), 8 entries patch (P1=F1 · P2=F3+F4 · P3=F5 · P4=F6c · P5=F7 · P6=F8 · P7=F10 · P8=F12a · P9=F13-tests-API-courantes) — aucun defer. Le loopback intent_gap prime : les patchs ne sont appliqués qu'après la décision du demandeur sur F2b et l'arbitrage F9a.

## Design Notes

- **Un seul modèle d'élément polymorphe** : colonne `type` + `payload` JSON (couleur/taille/forme/url source). E03 ajoutera la réservation par-dessus, E04 snapshotera le même format ; pas de tables distinctes par type.
- **INV-2 gardée serveur d'abord** : l'API refuse déverrouillage/suppression/édition protégés (403 + `lockedBy` pseudo) ; l'UI ne fait que refléter ce refus — jamais l'inverse.
- **Verrou simple** : même mécanique de pose, mais le serveur autorise n'importe quel membre authentifié à lever/éditer après lecture du verrou par l'UI (blocage client doux), conforme au modèle Miro retenu (option B = seule la protection est dure).
- **Drag d'élément vs pan** : pointerdown sur un élément marque « drag element », `stopPropagation` ; le pan reste réservé aux pointers sur fond. Coordonnées via `toWorld` existant.
- **Couture images isolée** (`images.ts`) — l'OQ porte justement sur ce fournisseur ; changer de provider ne doit toucher aucun autre fichier.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tests E01 + nouveaux elements.test.ts verts
- `cd app && npm run build` -- expected: typecheck + build esbuild sans erreur

**Manual checks:**
- Ouvrir un board : poser texte (2 couleurs), rectangle, losange ; image via recherche ; drag chacun zoomé à 50 % puis 400 % ; verrou simple levé par un autre compte ; verrou protégé → refus nommant le poseur ; rechargement = tout est toujours là.