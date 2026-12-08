# Prompt de revue — Quick Lens (session autonome)

Tu es un relecteur de code indépendant, sans contexte préalable. Tu ne modifies aucun fichier et tu ne lances aucun sous-agent : tu relis et tu rends tes constats en texte dans ton message final.

## Ton prompt original (placeholders résolus par inlining — les fichiers pointés sont reproduits intégralement plus bas)

Read the plan below (the plan holding the acceptance criteria and intent), then its frontmatter `context:` files (inlined too). There are no agent instruction files (`AGENTS.md`, `CLAUDE.md`) at the repository root or in any touched directory — verified absent, so there are no extra rules beyond the plan. Then read the unified diff below — it is the change under review: E02 « édition riche » built on top of E01 (accounts/boards/canvas), baseline commit `d1c5bfb`.

Report unmet requirements, invariants, OKR measurement checks, or acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Return your findings as text in your final message.

NB pour la relecture : seuls les fichiers du diff sont sous revue ; le code E01 préexistant autour d'eux est fourni tel quel par les hunks de contexte. Les chemins des fichiers sources (pour situer) sont relatifs à `app/` côté code applicatif.

================================================================
SECTION 1 — PLAN FILE: _bmad-output/plan-e02-edition-riche.md
================================================================
---
title: 'E02 — Édition riche complète (texte enrichi, formes, images, verrous)'
type: feature
ticket: ''
created: '2026-12-08'
status: in-review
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
- [ ] `app/server/db.ts` -- table `elements` (+ index board_id) dans SCHEMA -- persistance E02 sans migration cassante
- [ ] `app/server/app.ts` -- routes éléments (liste, création, PATCH move/edit/style, DELETE) + verrous simple/protégé avec enforcement serveur INV-2 et poseur identifié -- matrice ELN-1/LCK-*/BRD-3
- [ ] `app/server/images.ts` + route `/api/images/search` -- couture fournisseur selon décision OQ-1 ; message d'erreur propre si échec -- IMG-1
- [ ] `app/web/src/views/CanvasBoard.tsx` (+ composants dédiés si besoin : toolbar, panneau image) -- rendu éléments dans `.world`, création/édition texte coloré, forme, drag en coordonnées monde, verrous UX -- TXT-1/SHP-1/LCK-*
- [ ] `app/web/src/api.ts` -- méthodes clients elements/images
- [ ] `app/server/tests/elements.test.ts` -- tests API des cas TXT-1 (validation), SHP-1, IMG-1 (avec fournisseur bouchonné), LCK-1, INV-2 (403 serveur + poseur nommé), ELN-1, BRD-3 -- preuve de la matrice
- [ ] `app/docs/manual-tests.md` -- gestes manuels : posage texte/forme/image, drag zoomé, verrous, rechargement -- vérification OKR-2 Passable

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

## Plan Change Log

## Review Triage Log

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
================================================================
SECTION 2 — CONTEXT FILE: _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
================================================================
---
title: "PRD initiative — whiteboard collaboratif de planning, sans IA (nom de travail)"
sources:
  - ../research-miro-teardown-planning-sans-ia/research-miro-teardown-planning-sans-ia.md
template: prd
label: "Initiative PRD"
version: 1.5.0
description: "Outcomes, guardrails and the epic map for work with several capabilities."
not_for: "Multi-initiative programs (`prd-program`); one capability's detailed requirements (`prd-epic`); deciding whether to build (`opportunity`) or writing down why (`brief`); a hobby project, or an idea to try before committing (`prototype-plan`); a regulated or contracted baseline (`srs`); what a business signs for when the builder is a separate party (`brd`)."
agents: [bmad-agent-pm]
facilitation_order: [problem-and-users, journeys, scope-and-non-goals, okrs, invariants, shared-nouns-and-seams, capabilities-matrix, epic-map, deferred-decisions-and-risks]
guidance: /home/gilles/Documents/ProjetsIA/Miro/.agents/skills/bmod-method/doc-templates/guidance-method.md
rubric: /home/gilles/Documents/ProjetsIA/Miro/.agents/skills/bmod-method/doc-templates/rubric-planning.md
forbid_id_prefixes: [FR, REQ]
lint: uv run "{project-root}/_bmad/method/scripts/spec_lint.py" "{doc}"
status: final
created: 2026-12-07
updated: 2026-12-07
view: offer
mode: freeform
---

<!-- The template, from /home/gilles/Documents/ProjetsIA/Miro/.agents/skills/bmod-method/doc-templates/template-prd.md. -->

<!-- purpose: The contract several epics build under: what the work is for, how success is graded, what none of them may break, and how it splits. People, architects and coding agents read it in ten to fifteen minutes. -->

<!-- stance: This document stays thin. Sort every detail by how far a change to it would reach: what several epics must agree on belongs here, and what touches one epic is saved for that epic and kept out of every other section. In the read-back, before any section is worked, propose provisional epics — the cohesive capabilities in the journey the user just walked, each a name and a line — and let the user confirm or reshuffle them; they stay open while scope, OKRs, invariants and seams settle and are finalized second-to-last in the Epic map. From then on, when the user gives a detail that belongs to one epic, never turn it away and never expand it here: write it in their words under that epic's `Saved for this epic` in the Epic map and say where it went. When only one capability comes out, or the user says this is for one epic, say so and offer `prd-epic` in its place. When the capabilities share no outcome, invariant or noun, say this looks like more than one initiative and ask which to take first, or offer `prd-program` when they belong together under one multi-initiative program. Journeys are captured, not authored: the user narrates and you structure. Stop when the document is ready to slice; going deeper is each epic's job. -->

<!-- opening: Whether this is a new product or a change to an existing one, which decides how much of what exists the document must respect. The brain dump runs uninterrupted: why this exists, who it is for and the rough arc from start to finish, with any brief, research, notes or code to read. -->

<!-- inputs: Under a program, read its `prd-program` first and ask only for what differs here. For a change to an existing product, read the code or its architecture document before asking anything it answers. A business requirements document among the sources: keep its ids. Only the user knows who it is for, what is out and what success looks like. -->

<!-- writing: Outcomes, capabilities and guardrails, not granular behavior (`FR` and `REQ` belong in each epic's `prd-epic`, never here). Global ids (`OKR-N`, `INV-N`, `CAP-N`, `UJ-N`, `OQ-N`, and `E01`, `E02` for epics) carry a short bold handle where defined. Write invariants in EARS Ubiquitous/Unwanted syntax and follow `guidance-method.md` ASD-STE100 rules across prose. Shape cues: Problem and users half a page, an epic three to five lines. Padding to look thorough is the failure. -->

<!-- done when: The document is ready to slice, not complete: the OKRs are agreed, each with its three bands and how production measures it; the invariants and shared nouns are settled enough that the first epic will not corner the second; the Capabilities Matrix maps every `CAP-N` to owning `E01..` epics and `OKR-N` targets; every decision put off names the epic or person who will make it; the epic map is agreed and the first epic is chosen. The user remembers making every decision in it, and nothing was invented to fill a section. -->

# PRD initiative — Whiteboard collaboratif de planning, sans IA (nom de travail)

## Table of Contents

- [Problem and users](#problem-and-users)
- [OKRs](#okrs)
- [Scope and non-goals](#scope-and-non-goals)
- [Invariants](#invariants)
- [Shared nouns and seams](#shared-nouns-and-seams)
- [Journeys](#journeys)
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map)
- [Deferred decisions and risks](#deferred-decisions-and-risks)

## Problem and users
<!-- Half a page at most. One line on who reads this and the inputs it builds on, with where they live. Then the problem and who has it, what this is, why it matters, and why now when timing matters; and who it serves, with their jobs, and the non-users when the boundary is not obvious. Ask who has the problem worst and what it costs them. -->

- Inputs : recherche competitive ([teardown Miro](../research-miro-teardown-planning-sans-ia/research-miro-teardown-planning-sans-ia.md)) + vécu direct de l'équipe.
- Le problème réel vient d'abord du besoin interne : une équipe d'environ 20 personnes planifie ses semaines sur des boards Miro type « grille hebdomadaire » (colonnes Lundi→Vendredi, lignes par personne ; blocs colorés Congé / Repos / Formation / missions ; notes de compte rendu à côté).
- Miro est devenu payant pour l'usage de l'équipe ; Notion a été essayé et rejeté : pas assez graphique ni maniable.
- Besoins explicites : édition de texte riche (couleurs), insertion d'images via Google Images, formes, zoom paramétrable (molette) — « reprendre tout ce qui touche à l'édition de textes et d'images » au niveau Miro.
- Nature du produit : outil interne pour cette équipe (~20 personnes), construit par l'équipe et hébergé par le demandeur ; aucune notion de prix, gratuité totale ; pas de positionnement marché visé (la partie « pricing/packaging » de la recherche est hors périmètre).
- Équipe de construction : deux personnes (le demandeur + agent IA), projet perso/pro sans date butoire, au rythme choisi.
- Collaboration : édition temps réel obligatoire, comptes individuels distincts avec pseudo ; chaque personne vient travailler sur son planning quand elle veut.

## OKRs
<!-- What the delivery must prove, graded before anything is built. Ask what the user wants shown or proven when this ships, and who will judge it, in a message that proposes nothing, so their answer is not anchored on yours. Once they have answered, propose the key results with all three bands filled in, grounded in this domain and in what the journeys and epics suggest, each marked as your proposal for the user to react to and sharpen: most people freeze when asked for graded numbers from a blank page. A key result is a business outcome, or a quality the product must show, such as speed, reliability, accuracy, cost or adoption. One to three objectives, each an outcome in a sentence, with its key results in a table: OKR-N, the measure, where it stands today when known, then a column for each of three bands, Passable (the floor to ship: below it the release is held or rolled back), Good (the target for this delivery) and Excellent (the long-horizon stretch, which shows where the design must leave room), how production will measure it and when it is read, and the epics that move it. No key result stands until it names how it will be measured; one nobody can measure is cut or becomes an open question. A band the user has not reacted to stays tagged as yours. Press when the three sit so close they are one target, when Passable is where things already stand, or when every key result counts output shipped and none counts what changed for the user. Then the counter-metrics, each naming the key result it keeps honest. Done when the user could grade the finished delivery Passable, Good or Excellent from this table alone. -->

**Formulations proposées par John, validées globalement par le demandeur le 2026-12-07 (« on finalise ») ; les seuils fins restent affûtibles à la première lecture réelle.**

Objectif O-1 : l'équipe planifie ses semaines entièrement dans l'outil, sans retour à Miro ni Notion pour ça.

| ID | Mesure | Aujourd'hui | Passable | Good | Excellent | Comment on mesure |
|---|---|---|---|---|---|---|
| OKR-1 — Migration complète | Grids hebdo tenus dans l'outil vs Miro | 0 % / 100 % | 1 board (celui du manager) tient la semaine sans retour à Miro pendant 2 semaines | Tous les boards migrés ; plus aucun board de planning ouvert sur Miro pendant 1 mois | 3 mois d'usage continu, personne ne redemande Miro pour le planning | Observation directe (outil interne, même équipe) |
| OKR-2 — Parité gestuelle « semblable à Miro » | Chaque geste quotidien du jour (texte coloré, forme, image Google, verrouillage, zoom molette, commentaire/@mention) faisable dans l'outil | 0 geste disponible hors Miro | Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition | Un manager refait la grid hebdo de A à Z dans l'outil en moins de temps que sur Miro | L'équipe utilise des réglages (zoom, verrous protégés) sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante |

Contre-metriques (ce qui garde OKR-2 honnête) :
- Restaurations depuis l'historique dues à un problème d'outil : doivent décroître avec le temps, pas grossir.
- Perte silencieuse de travail en édition simultanée : zéro toléré — toute perte compterait comme un échec de la parité gestuelle.

## Scope and non-goals
<!-- Crisp bullets, settled before the metrics and seams drift: in now; later, each with what would bring it in; and never, what this is not and will not become, so no epic adds the nearby thing. Ask what a builder or a stakeholder would assume is in and is not, and which request the user expects in the first review and will turn down. When the work changes an existing product, add a table of what stays as it is, what changes, what is added and what must not change, and ask what users of the current product rely on that nobody wrote down. Then weigh the epic map against the team and the date: when it looks ambitious, say so in your own words, name the epics that could wait and why, and make the case for a first release small enough to finish, test fully and win with. Press hardest on an idea being tested and ease off where a mandate or regulation fixes the scope. The call is the user's: what they keep stays. Headless, list the candidates as an open question and cut nothing. -->

**Dans (mots du demandeur) :**
- Tableau blanc vierge au départ : liberté totale de créer ce qu'on veut ; les boards actuels ont été créés à partir de rien.
- Verrouillage par élément, à l'image de Miro.
- Édition texte riche (couleurs), images via Google Images, formes, zoom paramétrable (molette).
- Voting et timer intégrés (utilisés aujourd'hui).
- Historique des versions avec restauration d'une version antérieure.
- Édition temps réel multi-comptes ; pas de restriction d'accès par ligne ni par board : tout le monde construit et peut tout supprimer — l'historique avec restauration est le filet de sécurité. Le flux réel : le manager construit et tient la grid, les membres posent leurs éléments par-dessus.
- Verrouillage à deux niveaux (décidé) : verrou simple anti-accident (déverrouillable par tous) + verrou « protégé » que seul celui qui l'a posé peut déverrouiller — utilisé notamment par le manager sur la grid.
- Commentaires et @mentions sur le tableau ; curseurs/avatar pour voir qui édite où en direct.
- Import unidirectionnel Smartsheet/Teams → outil, avec paramétrage de ce qu'on importe (feuilles/colonnes) ; détails au niveau de l'épopée.
- Comptes propres à l'outil (pseudo + mot de passe gérés par l'outil), pas de SSO ni de comptes Microsoft 365 / Google.

**Hors périmètre :** couche IA Miro ; pricing/packaging/marché ; socle admin enterprise (SSO, audit) ; APIs publiques ; formats natifs structurés (Tables de données, Timeline/Gantt, Kanban, Doc, Slide, Diagrams — les grids sont dessinés à la main sur le canvas libre) ; visio intégrée ; export et upload de fichiers (Google Images seulement) ; partage hors équipe interne.

## Invariants
<!-- Binary pass or fail rules inherited by every epic, written in EARS Ubiquitous or Unwanted syntax: `- **INV-N — <short handle>:** <Subject> shall <rule>.` or `- **INV-N — <short handle>:** IF <unwanted condition>, THEN <Subject> shall <response>.` Coach it as a workout: ask what must always or never hold before you propose any, and never open with a drafted list. A quality that can be better or worse is an OKR, not an invariant: when it also needs a floor, the invariant cites the OKR by handle and id and takes its Passable band, so each number lives in one place. No generic non-functional list. A rule from a `brd` or a parent document keeps its id. -->

- **INV-1a — Réservation à l'édition :** WHEN a member edits or moves an element, THEN the tool shall reserve that element for this member.
- **INV-1b — Refus du second éditeur :** IF another member tries to edit a reserved element, THEN the tool shall refuse and show who holds it.
- **INV-1c — Libération à la coupure :** WHEN the editor's connection drops, THEN the tool shall free the reservation within seconds.
- **INV-2 — Verrou protégé :** IF a member tries to unlock or delete an element carrying the protected lock, THEN the tool shall refuse and show who set the lock.

## Shared nouns and seams
<!-- A table of the five to fifteen nouns more than one epic touches: what each is, its major states, and which system holds its record. Draft it from what the user has said and ask which are wrong, missing or owned elsewhere; a noun only one epic uses is left to that epic. diagram: er, when three or more of the nouns relate; state, for a noun whose lifecycle several epics move. Then the seams: each system or contract outside this work that it touches, what crosses, and who owns the other side. diagram: flowchart of those systems and what moves between them. -->

| Nom | C'est quoi | États principaux | Détenu par |
|---|---|---|---|
| Compte | Identité d'un membre de l'équipe (~20) : pseudo + mot de passe gérés par l'outil, pas de SSO | Actif | L'outil (hébergement du demandeur) |
| Board | Surface de travail créée à partir du vide ; contient éléments et versions | Créé, en usage | L'outil |
| Élément | Objet posé sur le board : texte, forme, image… | Libre · Verrou simple · Verrou protégé · Réservé (édition en cours) | L'outil |
| Verrou | Protection d'un élément ; son poseur est identifié | Simple / Protégé | L'outil |
| Version | Instantané restaurable du board | Disponible, Restaurée | L'outil |
| Commentaire | Fil ancré sur le board avec @mentions | Ouvert, Résolu | L'outil |
| Source d'import | Feuille Smartsheet ou tâches Teams | Lecture seule pendant l'import | Smartsheet Inc. / Microsoft |

Coutures (systèmes externes touchés) :
- **Google Images** — ce qui passe : requête de recherche, images récupérées ; propriétaire : Google (API sous quotas/conditions → OQ-1).
- **Smartsheet** — lignes lues en lecture seule via accès à fournir ; propriétaire : Smartsheet Inc. (OQ-3).
- **Teams** — tâches importées, surface exacte à préciser ; propriétaire : Microsoft (OQ-2).

```mermaid
flowchart LR
  SS[Smartsheet] -->|lignes en lecture seule| OUT[Outil interne]
  TM[Teams / Microsoft] -->|tâches importées| OUT
  GI[Google Images] -->|images| OUT
  HOST[(Votre hébergement)] --- OUT
```

## Journeys
<!-- The few end-to-end flows, UJ-N, each with a named person, where they start, what they get, and the steps between at the level of capabilities, with the epic that carries each step. No screens, filters or error messages, which belong to the epics. Structure them from the user's own telling and confirm. diagram: a flowchart for a journey that branches or passes between people or systems, in place of walking it in prose. -->

- **UJ-A — La semaine ordinaire** : le manager ouvre son board, construit la grid de la semaine (colonnes Lundi→Vendredi, lignes par personne) et protège les blocs figés ; chaque membre se connecte de son côté et pose textes colorés, formes et images sur sa ligne ; curseurs et avatars montrent qui édite où ; un composant en cours d'édition est réservé à son éditeur (INV-1a). Sortie : la semaine du département entière est lisible dans le board. → E01→E02→E03
- **UJ-B — L'atelier d'équipe** : pendant un point, on place un élément vote ou un timer dans la grid comme une forme ; les 20 participent et voient l'avancer en direct depuis leur poste. → E06 (s'appuie sur E03)
- **UJ-C — Le rattrapage** : une manipulation maladroite supprime des éléments ; on ouvre l'historique, on choisit la version d'avant et on restaure ; les verrous protégés du manager restent intacts (INV-2). → E04
- **UJ-D — L'import planning** : un import Smartsheet/Teams paramétré (feuille/colonnes choisies) fait arriver des lignes comme éléments sur le board, dans un seul sens. → E05

## Capabilities Matrix
<!-- Map durable product capabilities (`CAP-1`, `CAP-2`, ...) to shippable delivery epics (`E01`..) and `OKR-N` targets using table columns `| ID | Capability | Owning Epics | OKRs Moved |`. Support 1:1, 1:many (e.g., an MVP epic plus a later hardening epic sharing one `CAP-N`), and many:1 mappings so epics stay shippable while capabilities stay durable. -->

| ID | Capability | Owning Epics | OKRs Moved |
|---|---|---|---|
| CAP-1 | Espace de travail & comptes : board vierge, navigation, zoom molette | E01 | OKR-2 (fondation) |
| CAP-2 | Édition riche : texte coloré, formes, images Google, verrous simple + protégé | E02 | OKR-2 |
| CAP-3 | Collaboration temps réel : sync multi-éditeurs avec exclusion d'édition (INV-1a à 1c), curseurs/avatar, commentaires & @mentions | E03 | OKR-1, OKR-2 |
| CAP-4 | Éléments d'atelier plaçables dans la grid : vote, timer | E06 | OKR-1 |
| CAP-5 | Historique & restauration de versions | E04 | OKR-1 |
| CAP-6 | Import Smartsheet/Teams paramétré | E05 | Aucun pour l'instant (V2) |

## Epic map
<!-- Proposed provisionally in the read-back and confirmed here once scope, OKRs, invariants, seams, and Capabilities Matrix settle. The epics are this initiative's shippable vertical slices, taken from the journey the user walked: each is something a person could see working by itself. When describing one takes an "and" that joins two things which each stand alone, it is two. Put a split the user brings to the same test. Each gets a `### E01: <Name>` heading, then three to five lines: the `CAP-N` IDs it owns, what it delivers and for whom, one outcome someone could check when it is done, the `OKR-N` IDs it moves, and what it needs from another epic. No requirement list. Under it, `Saved for this epic:` holds the single-epic details the user gave, in their words, one line each. Name the epic to take up first and why, and ask which the user is least sure of. Done when the user would defend the split and the first epic is chosen. -->

Ordre de construction proposé : E01 → E02 → E03 → E04 → E06 → E05. Première tranche : **E01** — sans comptes ni board, aucune autre édition n'a de surface où s'afficher.

### E01: Espace de travail & premiers comptes
- CAP-1 ; livre des comptes maison (pseudo + mot de passe) et la création d'un board à partir du vide avec navigation.
- Pour : toute l'équipe — chacun se connecte et travaille sur son planning quand il veut.
- Résultat vérifiable : créer un compte, ouvrir un board, s'y déplacer fluidement à la molette.
- Déplace : prépare OKR-2 ; besoin d'une autre édition : aucune (c'est la première).

Saved for this epic :
- « le board en lui-même a été créé à partir de rien » — départ vierge obligatoire
- zoom paramétrable à la molette
- comptes propres à l'outil, pas de SSO ni Microsoft 365 / Google

### E02: Édition riche complète
- CAP-2 ; texte enrichi avec couleurs, formes, images via Google Images, verrouillage par élément en deux niveaux (simple + protégé avec identification du poseur).
- Pour : le manager et chaque membre qui annotent leurs journées.
- Résultat vérifiable : recopier une semaine réelle existante à l'identique — les gestes quotidiens tiennent sans ouvrir Miro (OKR-2 Passable).
- Déplace : OKR-2 ; besoin d'une autre édition : E01.

Saved for this epic :
- « reprendre tout ce qui touche à l'édition de textes et d'images »
- verrouillage à l'image de Miro, option B retenue (bouclier protégé)
- Google Images seulement — pas d'upload ni d'export pour l'instant

### E03: Temps réel d'équipe
- CAP-3 ; synchronisation multi-éditeurs respectant les invariants d'exclusion INV-1a à 1c (réservation à l'édition, refus du second éditeur, libération à la coupure), curseurs/avatar et commentaires avec @mentions.
- Pour : les ~20 membres travaillant en même temps sur les mêmes grids.
- Résultat vérifiable : deux personnes travaillent dans la même grid en direct sans aucune perte silencieuse (UJ-A).
- Déplace : OKR-1, OKR-2 ; besoin d'une autre édition : E02 (des éléments à partager).

Saved for this epic :
- « quand quelqu'un édite un composant il est verrouillé pendant la durée de l'édition — deux personnes ne peuvent pas travailler sur le même élément »
- réservation libérée automatiquement dès que la connexion tombe
- curseurs/avatar pour voir qui édite où ; commentaires et @mentions ; visio exclue

### E04: Historique restaurable
- CAP-5 ; versions du board, consultation et restauration d'une version antérieure.
- Pour : toute l'équipe — le filet de sécurité qui autorise « tout le monde peut supprimer ».
- Résultat vérifiable : après une suppression maladroite, retrouver l'état d'avant en quelques clics (UJ-C).
- Déplace : OKR-1 ; besoin d'une autre édition : E03 (les versions capturent l'état vivant du board).

Saved for this epic :
- « tout le monde peux supprimer, c'est pour ça qu'il y a l'historique et la restauration »

### E06: Vote & Timer plaçables
- CAP-4 ; le vote et le timer deviennent des éléments plaçables dans la grid, comme une forme — interactifs en direct pendant l'usage.
- Pour : l'animeur de réunion qui les pose dans son board, et les 20 participants.
- Résultat vérifiable : mener un vrai point d'équipe dedans sans ouvrir Miro (UJ-B).
- Déplace : OKR-1 ; besoin d'une autre édition : E03 (participation en direct des 20), E02 (modèle d'éléments du board).

Saved for this epic :
- « votes/timers doivent être intégrés car nous les utilisons »
- « ce sont des éléments à placer dans la grid comme les formes », pas un mode réunion à part

### E05: Import Smartsheet & Teams
- CAP-6 ; connecteur unidirectionnel paramétrable (choix des feuilles/colonnes), lignes arrivant comme éléments sur le board.
- Pour : celui qui prépare la semaine depuis Smartsheet ou Teams.
- Résultat vérifiable : des lignes d'un vrai Smartsheet apparaissent en éléments sur le board, configurées comme choisi.
- Déplace : aucun OKR pour l'instant (V2 assumée) ; besoin d'une autre édition : E02 (savoir créer des éléments).

Saved for this epic :
- « importer des lignes avec un paramétrage sur ce qu'on veut importer (feuilles/colonnes) »
- sens unique Smartsheet/Teams → outil uniquement, pas de sync retour

## Deferred decisions and risks
<!-- This is the section for open questions. A table of what is deliberately not decided here: each decision or question (OQ-N), the epic that will settle it or the person who owns it, and when it is needed. Then the risks to the whole, each with what is being done; a risk inside one epic is saved for that epic. When several teams, a dated launch or users who must move are involved, the gates, each with an owner and a needed-by date. diagram: gantt, when the user gave the dates. -->

| ID | Question ou décision reportée | Qui tranche / quand |
|---|---|---|
| OQ-1 — Accès Google Images : quotas, conditions d'usage de l'API et plan B éventuel | À trancher avant le lancement de E02 (demandeur + agent) |
| OQ-2 — Quelle surface Teams importer (Planner ? To Do ? tâches de canal ?) | À trancher au lancement de E05 |
| OQ-3 — Credentials d'accès Smartsheet et éventuelle politique IT | Fournis avant le lancement de E05 |
| OQ-4 — Granularité et durée de conservation des versions (un instantané par action ? des copies périodiques ? profondeur ?) | À trancher au lancement de E04 |

Risques portés par l'ensemble :
- **Dépendance Google Images** (OQ-1) — service tiers sous quotas et conditions ; mitigation : isolé derrière une seule couture (E02), plan B identifié tôt.
- **Accès Smartsheet/Teams possiblement bloqués** (OQ-2, OQ-3) — E05 peut ne jamais décoller ; mitigation : placée en dernier, les cinq autres éditions tiennent debout sans elle.
- **Qualité temps réel à ~20 éditeurs simultanés** — mitigation : l'exclusion d'édition (INV-1a à 1c) réduit fortement la contention ; valider sur un vrai board de grid avant UJ-A complet.

================================================================
SECTION 3 — CONTEXT FILE: _bmad-output/plan-e01-espace-travail-et-comptes.md (plan de référence E01)
================================================================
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

================================================================
SECTION 4 — UNIFIED DIFF depuis baseline d1c5bfbbe26c82b89535f64d20f9bb8989d1c4e93 (fichiers suivis + nouveaux)
================================================================
diff --git a/_bmad-output/plan-e02-edition-riche.md b/_bmad-output/plan-e02-edition-riche.md
new file mode 100644
index 0000000..2adf48a
--- /dev/null
+++ b/_bmad-output/plan-e02-edition-riche.md
@@ -0,0 +1,120 @@
+---
+title: 'E02 — Édition riche complète (texte enrichi, formes, images, verrous)'
+type: feature
+ticket: ''
+created: '2026-12-08'
+status: in-review
+baseline_revision: 'd1c5bfbbe26c82b89535f64d20f9bb8989d1c4e93' # HEAD au 2026-12-08 (E01 built)
+route: full
+route_source: auto
+risk: medium # touche le canvas quotidien + première couture externe ; additif et couvert par tests existants
+review: quick
+review_source: pinned
+lenses_ran:
+  - quick
+review_loop_iteration: 0
+context:
+  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
+  - _bmad-output/plan-e01-espace-travail-et-comptes.md # plan de référence E01 (structure, revues F1–F15)
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** CAP-2 ; INV-2 ; OKR-2 (bande Passable)
+
+**Problem:** Le canvas E01 est vierge et navigable, mais on ne peut rien y poser : l'équipe (~20 personnes) doit encore ouvrir Miro pour chaque geste d'édition quotidien.
+
+**Approach:** Deuxième édition du PRD : sur un board ouvert, un membre ajoute des textes enrichis (couleurs), des formes et des images cherchées dans une banque d'images libres de droits (voir décision OQ-1), les déplace et les verrouille — verrou simple (réversible par tous via l'UI) ou protégé (poser/lever/supprimer refusés, poseur identifié). Les éléments sont persistés côté serveur sur le board.
+
+**Signal de succès :** recopier une semaine réelle existante à l'identique dans un board — chaque geste quotidien d'édition faisable sans ouvrir Miro (OKR-2 Passable : « chaque membre peut tenir SA journée dedans »).
+
+## Boundaries & Constraints
+
+**Always:**
+- **INV-2 :** IF un membre tente de déverrouiller ou supprimer un élément au verrou protégé, THEN l'outil refuse et affiche qui a posé le verrou.
+- Données détenues par l'outil ; éléments et verrous persistés en SQLite, survivant rechargement/redémarrage.
+- Pas de restriction d'accès par board (cohérent E01 : tout membre authentifié édite).
+- Le schéma `elements` reste compatible avec les éditions futures sans migration cassante (E03 réservation sur éléments ; E04 versions = snapshots du même modèle).
+- Décision OQ-1 (demandeur, 2026-12-08) : images via **banque d'images libres de droits** — API Pixabay en fournisseur par défaut (clé `PIXABAY_API_KEY` fournie par le demandeur ; Openverse sans clé comme repli documenté). Pas de scraping Google Images, pas de SERP payant. La couture unique `app/server/images.ts` reste interchangeable ; si aucune clé n'est configurée, la recherche d'images se désactive proprement (message clair, board inchangé).
+
+**Never:**
+- Pas de synchronisation temps réel multi-éditeurs ni réservation d'édition — c'est E03 (INV-1a/1b/1c hors périmètre ici) ; l'API stateful ne doit pas l'interdire.
+- Pas d'historique/restauration (E04), pas de vote/timer (E06), pas d'import (E05).
+- Pas d'upload de fichiers ni d'export : les images viennent uniquement de la recherche (décision demandeur « Google Images seulement »).
+- Pas de rôles/permissions beyond INV-2.
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| TXT-1 | Texte enrichi posé et édité | Action « texte » + double-clic pour saisir ; couleur choisie dans la palette | Élément texte rendu sur le canvas, couleur appliquée, persisté au rechargement | IF saisie vide THEN l'élément vide est supprimé, rien de fantôme créé |
+| SHP-1 | Formes posées | Panneau formes (rectangle, ellipse, losange) + clic/posage sur le canvas | Forme rendue à la position du pointeur en coordonnées monde (zoom 25–400 % inclus), persistée | Aucun attendu |
+| IMG-1 | Image via recherche (banque libre de droits) | Requête texte dans le panneau image ; grille de résultats Pixabay ; clic = posage | Image affichée sur le board, persistée et rechargée plus tard | IF échec réseau/API THEN message clair dans le panneau, board inchangé ; résultat vide = « aucun résultat » |
+| LCK-1 | Verrou simple | Pose du verrou simple sur un élément (poseur identifié) | Élément non déplaçable/éditable via l'UI ; n'importe quel membre peut lever le verrou simple, poseur affiché | Aucun attendu |
+| INV-2 | Verrou protégé | Membre B tente de déplacer / éditer / supprimer / lever le verrou protégé posé par A | Refus avec message nommant le poseur (A) ; élément inchangé côté serveur ET client | IF requête hors UI (API directe) THEN refus serveur 403 aussi — l'UI n'est pas seule gardienne |
+| ELN-1 | Déplacement et persistance | Glisser un élément libre sur le canvas zoomé/panné | Position monde mise à jour, exacte quel que soit le viewport ; rechargement = position identique | Échec réseau : retour visuel de l'état précédent, pas d'erreur silencieuse |
+| BRD-3 | Éléments d'un board inexistant | Créer/éditer un élément sur board 404 | Refus propre | 404 « Board introuvable », aucun orphan element créé |
+
+</frozen-after-approval>
+
+## Code Map
+
+- `app/server/db.ts` -- schéma SQLite (`SCHEMA`, `openDb`) ; commentaire prévoyant déjà une table `elements`. Ajouter `CREATE TABLE elements (id TEXT PK, board_id FK→boards, type 'text'|'shape'|'image', x REAL, y REAL, w/h optionnels, payload JSON [couleur/taille/forme/url], lock_level 'none'|'simple'|'protected', locked_by INT NULL REFERENCES users, updated_at)`.
+- `app/server/app.ts` -- Express 5 ; motif réutilisable : `requireAuth`, validation `typeof req.body…`, réponses `{ error }` + statuts 400/403/404/409. Y ajouter (ou extraire dans `routes-elements.ts` si le fichier grossit trop) : GET/POST `/api/boards/:id/elements`, PATCH/DELETE `/api/elements/:id`, verrouillage via PATCH ; **INV-2 appliquée côté serveur**.
+- `app/server/images.ts` (nouveau) -- la couture unique vers le fournisseur d'images, **Pixabay** par défaut (`searchType=image`, clé via env `PIXABAY_API_KEY`) : requête → normalisation des résultats ; route `/api/images/search`. Isoler pour pouvoir changer de fournisseur sans toucher au reste.
+- `app/web/src/views/CanvasBoard.tsx` -- canvas existant : `.world` vide, listeners wheel/pointer de pan (attention : le pan écoute sur le conteneur — les pointer events des éléments doivent `stopPropagation`), refetch board au montage. Rendu des éléments en divs absolus dans `.world` + toolbar d'édition dans le topbar.
+- `app/web/src/viewport.ts` -- `toWorld`/`toScreen` déjà présents et testés : sert au posage/dragging d'éléments ; ne pas modifier les maths de zoom.
+- `app/web/src/api.ts` -- motif `request<T>` + methods typées ; ajouter elements/images.
+- `app/server/tests/helpers.ts` -- harness HTTP avec jar cookie ; étendre `Client` pour les éléments. Tests E01 : `server/tests/*.test.ts` (node:test) — même pattern pour els nouveaux cas.
+- Ne pas changer : maths viewport (revues F2/F10 d'E01 corrigées), authentification, flux hash-routing (`App.tsx`).
+
+## Tasks & Acceptance
+
+**Execution:**
+- [ ] `app/server/db.ts` -- table `elements` (+ index board_id) dans SCHEMA -- persistance E02 sans migration cassante
+- [ ] `app/server/app.ts` -- routes éléments (liste, création, PATCH move/edit/style, DELETE) + verrous simple/protégé avec enforcement serveur INV-2 et poseur identifié -- matrice ELN-1/LCK-*/BRD-3
+- [ ] `app/server/images.ts` + route `/api/images/search` -- couture fournisseur selon décision OQ-1 ; message d'erreur propre si échec -- IMG-1
+- [ ] `app/web/src/views/CanvasBoard.tsx` (+ composants dédiés si besoin : toolbar, panneau image) -- rendu éléments dans `.world`, création/édition texte coloré, forme, drag en coordonnées monde, verrous UX -- TXT-1/SHP-1/LCK-*
+- [ ] `app/web/src/api.ts` -- méthodes clients elements/images
+- [ ] `app/server/tests/elements.test.ts` -- tests API des cas TXT-1 (validation), SHP-1, IMG-1 (avec fournisseur bouchonné), LCK-1, INV-2 (403 serveur + poseur nommé), ELN-1, BRD-3 -- preuve de la matrice
+- [ ] `app/docs/manual-tests.md` -- gestes manuels : posage texte/forme/image, drag zoomé, verrous, rechargement -- vérification OKR-2 Passable
+
+**Acceptance Criteria:**
+- CAP-2: WHEN un membre ajoute un texte coloré, une forme et une image trouvée via la recherche puis recharge le board, THEN les éléments apparaissent identiques aux positions posées.
+- OKR-2 (Passable): WHEN un utilisateur recopie une semaine réelle avec uniquement textes enrichis, formes et images, THEN chaque geste d'édition est faisable sans ouvrir Miro.
+
+## Implementation Notes
+
+- Implémentation directe (pas de sous-agent d'implémentation disponible) ; plan + PRD chargés en contexte avant de coder.
+- **Lecture retenue d'INV-2 (à valider en revue)** : un élément protégé reste modifiable/supprimable par SON poseur (le manager peut délier ses propres blocs figés, UJ-A/UJ-C) ; tous les autres membres sont refusés 403 avec le pseudo du poseur. La matrice gelée (cas B ≠ A) est satisfaite telle quelle.
+- Verrou simple = garde client douce + état visible avec poseur ; serveur permissif dessus (décision Design Notes), protégé = enforcement serveur strict (`app/server/elements-routes.ts` → `refusesProtected`).
+- Routes éléments extraites dans `server/elements-routes.ts` (~350 lignes) pour ne pas gonfler `app.ts` ; `requireAuth` passé par contexte (pas de cycle d'import runtime).
+- Fournisseur images injectable (`createApp({ imageSearch })`) : tests sans réseau — stub normal, fournisseur qui lève → 502, absence de clé → 503 message de configuration. Cache mémoire 24 h dans le provider Pixabay (condition d'usage documentée), borné à 500 entrées.
+- Pas de redimensionnement d'éléments en E02 : formes aux tailles par défaut serveur (SHAPE_DEFAULTS, source unique) ; images bornées 360 px côté max. La matrice ne l'exige pas.
+- Posage : toolbar « T Texte » / ▭ ◯ ◇ puis clic sur le canvas (l'outil est consommé au clic) ; double-clic fond = texte direct ; image posée au centre du viewport avec jitter anti-empilement.
+- Bug attrapé par les tests pendant l'implémentation : `validatePayload` retournait tôt quand `payload` absent → défauts de type non appliqués à la création (corrigé, racine).
+- `App.tsx` reçoit un prop supplémentaire `pseudo` vers CanvasBoard (distinction « mon verrou protégé » vs autrui) — hors liste Code Map mais strictement additif ; flux hash-routing inchangé.
+- Documentation : README (env `PIXABAY_API_KEY`, tests E02, notes architecture), docs/manual-tests.md étendu section E02 + preuve OKR-2 Passable.
+
+## Plan Change Log
+
+## Review Triage Log
+
+## Design Notes
+
+- **Un seul modèle d'élément polymorphe** : colonne `type` + `payload` JSON (couleur/taille/forme/url source). E03 ajoutera la réservation par-dessus, E04 snapshotera le même format ; pas de tables distinctes par type.
+- **INV-2 gardée serveur d'abord** : l'API refuse déverrouillage/suppression/édition protégés (403 + `lockedBy` pseudo) ; l'UI ne fait que refléter ce refus — jamais l'inverse.
+- **Verrou simple** : même mécanique de pose, mais le serveur autorise n'importe quel membre authentifié à lever/éditer après lecture du verrou par l'UI (blocage client doux), conforme au modèle Miro retenu (option B = seule la protection est dure).
+- **Drag d'élément vs pan** : pointerdown sur un élément marque « drag element », `stopPropagation` ; le pan reste réservé aux pointers sur fond. Coordonnées via `toWorld` existant.
+- **Couture images isolée** (`images.ts`) — l'OQ porte justement sur ce fournisseur ; changer de provider ne doit toucher aucun autre fichier.
+
+## Verification
+
+**Commands:**
+- `cd app && npm test` -- expected: tests E01 + nouveaux elements.test.ts verts
+- `cd app && npm run build` -- expected: typecheck + build esbuild sans erreur
+
+**Manual checks:**
+- Ouvrir un board : poser texte (2 couleurs), rectangle, losange ; image via recherche ; drag chacun zoomé à 50 % puis 400 % ; verrou simple levé par un autre compte ; verrou protégé → refus nommant le poseur ; rechargement = tout est toujours là.
\ No newline at end of file
diff --git a/app/README.md b/app/README.md
index d330a19..d1a059a 100644
--- a/app/README.md
+++ b/app/README.md
@@ -1,8 +1,10 @@
-# Whiteboard planning — E01 Espace de travail & premiers comptes
+# Whiteboard planning — E01 comptes & navigation · E02 édition riche
 
-Première édition du PRD (E01) : comptes maison (pseudo + mot de passe hashé, sessions
-cookie httpOnly), création et liste de boards persistés (SQLite), canvas strictement
-vierge avec zoom molette centré pointeur (25 %–400 %) et pan au glisser.
+E01 : comptes maison (pseudo + mot de passe hashé, sessions cookie httpOnly), création et liste
+de boards persistés (SQLite), canvas avec zoom molette centré pointeur (25 %–400 %) et pan.
+E02 : édition riche sur le board — textes enrichis (palette couleurs), formes
+(rectangle/ellipse/losange), images via recherche dans une banque libres de droits (Pixabay),
+déplacement en coordonnées monde, verrous simple + protégé avec identification du poseur.
 
 ## Stack
 
@@ -19,8 +21,13 @@ npm run build   # typecheck TypeScript complet + bundle de la SPA dans dist/web
 npm start       # http://localhost:3000 (API + SPA)
 ```
 
-Configuration par variables d'environnement : `PORT` (défaut 3000), `DB_PATH`
-(défaut `data/app.db`).
+Configuration par variables d'environnement :
+
+- `PORT` (défaut 3000) ;
+- `DB_PATH` (défaut `data/app.db`) ;
+- `PIXABAY_API_KEY` — clé gratuite de l'API [Pixabay](https://pixabay.com/api/docs/) pour la
+  recherche d'images E02 (décision OQ-1 : banques libres de droits, pas d'API Google).
+  Sans clé, le panneau image affiche un message clair et le board reste utilisable.
 
 ## Tests
 
@@ -30,16 +37,17 @@ cd app && npm test
 
 - [server/tests/accounts.test.ts](server/tests/accounts.test.ts) — ACC-1 à ACC-4 (création de compte, connexion, identifiants invalides avec délai anti-force brute croissant après 5 échecs, déconnexion/reconnexion) ;
 - [server/tests/boards.test.ts](server/tests/boards.test.ts) — BRD-1 à BRD-2 (création depuis le vide, nom vide refusé, noms non uniques autorisés, liste avec nom+date, « introuvable » propre) ;
+- [server/tests/elements.test.ts](server/tests/elements.test.ts) — matrice E02 : TXT-1, SHP-1, IMG-1 (fournisseurs bouchonnés, aucune requête réseau), LCK-1, INV-2 (refus serveur 403 nommant le poseur), ELN-1, BRD-3 ;
 - [web/tests/viewport.test.ts](web/tests/viewport.test.ts) — calculs ZOM-1/PAN-1 (bornes 25 %–400 %, zoom centré pointeur, pan libre).
 
-Le rendu navigateur des gestes de navigation est vérifié par le test manuel documenté :
-[docs/manual-tests.md](docs/manual-tests.md) (ZOM-1 / PAN-1).
+Le rendu navigateur des gestes de navigation et d'édition est vérifié par le test manuel
+documenté : [docs/manual-tests.md](docs/manual-tests.md) (ZOM-1 / PAN-1 puis édition riche E02).
 
 ## Notes d'architecture (prêtes pour les éditions suivantes)
 
 - **E03 (temps réel)** : API stateful propre avec sessions en base — des WebSocket viendront s'y brancher sans refonte.
 - **E04 (historique/versions)** : le schéma SQLite laissera place à une table `versions` sans migration cassante ; chaque board est déjà identifié par un id interne stable.
-- Aucun élément n'est dessiné sur le canvas en E01 — la couche « monde » (`.world`, transformation GPU) est la surface d'accueil des éléments de E02.
+- **Éléments (E02)** : modèle polymorphe unique (`type` + `payload` JSON, position monde, verrou simple/protégé avec poseur) — E03 posera la réservation d'édition par-dessus ces lignes sans refonte ; la recherche d'images est isolée derrière [server/images.ts](server/images.ts), interchangeable (fournisseur injectable).
 
 ## Déploiement
 
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index a411052..53d6c83 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -48,4 +48,61 @@ npm start       # sert API + SPA sur http://localhost:3000
 | Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
 | Glisser-déposer fond | Pan libre latéral/vertical, curseur approprié (PAN-1) |
 | Trackpad | Glisser pointeur = pan, pincement = zoom |
-| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |
\ No newline at end of file
+| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |
+
+---
+
+# Test manuel — édition riche (E02 : TXT-1, SHP-1, IMG-1, LCK-1, INV-2, ELN-1)
+
+Les comportements d'API sont couverts automatiquement par
+`server/tests/elements.test.ts` ; ce document couvre les gestes réels dans un navigateur —
+c'est la preuve OKR-2 (bande Passable) : **recopier une semaine réelle à l'identique**.
+
+## Prérequis
+
+```bash
+cd app && npm install && npm run build && npm start   # http://localhost:3000
+# Optionnel pour la recherche d'images (sinon le panneau affiche un message clair) :
+export PIXABAY_API_KEY=...   # clé gratuite https://pixabay.com/api/docs/
+```
+
+## TXT-1 — texte enrichi posé et édité
+
+1. Bouton « T Texte » puis clic sur le canvas → curseur dans une saisie vide ;
+   taper du texte, cliquer ailleurs : il est persisté. (Double-clic direct sur le fond = même geste.)
+2. Sélectionner le texte, changer de couleur dans la palette de la barre d'actions → appliqué aussitôt.
+3. Double-clic sur un texte libre → saisie directe ; vider complètement puis cliquer ailleurs
+   → **l'élément disparaît** (saisie vide = rien de fantôme créé).
+
+## SHP-1 — formes posées
+
+1. Bouton ▭ / ◯ / ◇ puis clic sur le canvas → forme aux tailles par défaut, au point cliqué ;
+2. Zoomer à 400 % puis reposer une forme : elle tombe exactement sous le curseur ;
+   zoomer à 25 % et déplacer le board : position conservée (coordonnées monde).
+
+## IMG-1 — image via recherche d'images
+
+1. « 🖼 Image » ouvre le panneau → saisir une requête, « Rechercher » → grille de vignettes ;
+2. Cliquer une vignette → l'image est posée au centre du board visible (jitter anti-empilement) ;
+3. Sans `PIXABAY_API_KEY` : message clair « recherche non configurée », board inchangé ;
+   couper le réseau pendant une recherche → message d'erreur dans le panneau, rien sur le board.
+
+## ELN-1 — déplacement et persistance
+
+1. Glisser un élément libre (texte/forme/image) : il suit le pointeur quel que soit zoom/pan ;
+2. Recharger la page (F5) → **positions identiques** ; redémarrer le serveur aussi, idem ;
+3. Éteindre le réseau puis relâcher un drag → retour visuel de l'état précédent + toast d'erreur.
+
+## LCK-1 / INV-2 — verrous simple et protégé (deux comptes : Alice = manager, Bob = membre)
+
+1. Alice sélectionne un bloc figé, « 🛡 Protéger » → badge bouclier visible ;
+2. Bob tente de déplacer / éditer / supprimer le bloc → **refus avec toast nommant Alice**
+   (« verrouillé (protégé) par alice »), bouton Supprimer désactivé côté UI *et* refus serveur 403 ;
+3. Verrou simple (🔒) : personne ne peut déplacer/éditer via l'UI tant qu'il est posé,
+   mais n'importe quel membre peut « Lever le verrou » — poseur affiché ;
+4. Alice (poseuse) peut retirer sa propre protection.
+
+## Vérification OKR-2 (Passable) — la semaine réelle
+
+Recopier une vraie semaine de planning dans un board : colonnes/lignes en formes, tâches en
+textes colorés, visuels en images cherchées ; chaque geste doit tenir sans ouvrir Miro.
diff --git a/app/server/app.ts b/app/server/app.ts
index a0925fd..13d21b1 100644
--- a/app/server/app.ts
+++ b/app/server/app.ts
@@ -3,6 +3,8 @@ import express, { type NextFunction, type Request, type Response } from 'express
 import bcrypt from 'bcryptjs';
 import type { DatabaseSync } from 'node:sqlite';
 import { findByPseudo, openDb, type BoardRow } from './db';
+import { registerElementRoutes } from './elements-routes';
+import { createPixabayProvider, IMAGE_SEARCH_NOT_CONFIGURED, type ImageSearchProvider } from './images';
 import { LoginLockout } from './lockout';
 
 /** node:sqlite renvoie des lignes faiblement typées ; centralisé ici. */
@@ -15,6 +17,9 @@ export interface CreateAppOptions {
   lockoutBaseMs?: number;
   /** Dossier servi en statique (SPA construite) s'il est fourni. */
   staticDir?: string;
+  /** Fournisseur de recherche d'images (E02, décision OQ-1). Sans clé Pixabay,
+   *  la route renvoie un message de configuration clair ; injectable en test. */
+  imageSearch?: ImageSearchProvider | null;
 }
 
 export interface SessionUser {
@@ -27,6 +32,7 @@ const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
 const MIN_PASSWORD_LENGTH = 8; // ACC-1
 const MAX_PSEUDO_LENGTH = 64;
 const MAX_BOARD_NAME_LENGTH = 200;
+const MAX_IMAGE_QUERY_LENGTH = 200;
 
 /**
  * Hash factice comparé quand le pseudo est inconnu : parité de temps avec un
@@ -232,6 +238,50 @@ export function createApp(options: CreateAppOptions = {}) {
     res.json({ board: boardDto(row) });
   });
 
+  // ---------- Éléments et verrous (E02 : matrice TXT/SHP/IMG/LCK/INV-2/ELN/BRD-3) ----------
+
+  registerElementRoutes(app, { db, requireAuth });
+
+  // ---------- Recherche d'images (E02 — couture isolée, décision OQ-1 : banques libres de droits) ----------
+
+  const imageSearch: ImageSearchProvider | null =
+    options.imageSearch !== undefined
+      ? options.imageSearch
+      : (() => {
+          try {
+            return createPixabayProvider(process.env.PIXABAY_API_KEY);
+          } catch {
+            // Pas de clé configurée → désactivation propre (message clair côté panneau).
+            return null;
+          }
+        })();
+
+  app.get('/api/images/search', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
+    if (!query) {
+      res.status(400).json({ error: 'La requête de recherche est vide.' });
+      return;
+    }
+    if (query.length > MAX_IMAGE_QUERY_LENGTH) {
+      res.status(400).json({ error: `La requête ne doit pas dépasser ${MAX_IMAGE_QUERY_LENGTH} caractères.` });
+      return;
+    }
+    if (!imageSearch) {
+      // IMG-1 : désactivation propre — board inchangé, message clair dans le panneau.
+      res.status(503).json({ error: IMAGE_SEARCH_NOT_CONFIGURED });
+      return;
+    }
+    imageSearch
+      .search(query)
+      .then((results) => res.json({ results }))
+      .catch(() => {
+        // Fournisseur en échec (réseau, quota, panne) : message clair, rien côté board.
+        res.status(502).json({ error: "Recherche d'images indisponible pour le moment. Réessayez plus tard." });
+      });
+  });
+
   // ---------- SPA construite (servie par le même processus) ----------
 
   if (options.staticDir) {
diff --git a/app/server/db.ts b/app/server/db.ts
index 30fa4a7..21214ed 100644
--- a/app/server/db.ts
+++ b/app/server/db.ts
@@ -16,13 +16,34 @@ export interface BoardRow {
   created_at: string;
 }
 
+/** E02 — un élément posé sur un board (texte enrichi, forme, image). */
+export type ElementType = 'text' | 'shape' | 'image';
+export type LockLevel = 'none' | 'simple' | 'protected';
+
+export interface ElementRow {
+  id: string;
+  board_id: string;
+  type: ElementType;
+  x: number;
+  y: number;
+  w: number | null;
+  h: number | null;
+  /** JSON sérialisé ; déjà validé à l'écriture (routes éléments). */
+  payload: string;
+  lock_level: LockLevel;
+  locked_by: number | null;
+  created_at: string;
+  updated_at: string;
+}
+
 /**
  * E01 — comptes, sessions, boards.
  *
  * Le schéma est gardé simple et prêt pour les éditions futures sans rien
  * implémenter ici :
+ * - E02 : la table `elements` (édition riche + verrous) vit désormais ici ;
  * - E03 (temps réel) s'y branchera via des WebSocket sur ce socle stateful
- *   propre (sessions déjà en base) + une future table `elements` ;
+ *   propre (sessions déjà en base, éléments posés par-dessus) ;
  * - E04 (historique/versions) ajoutera une table
  *   `versions(id, board_id, snapshot, created_at)` sans migration cassante.
  */
@@ -54,6 +75,26 @@ CREATE TABLE IF NOT EXISTS boards (
 
 -- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
 CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id);
+
+-- E02 — éléments posés sur les boards : modèle polymorphe unique (type + payload JSON),
+-- pensé pour E03 (réservation à l'édition par-dessus ces lignes) et E04 (versions = snapshots
+-- du même format) sans migration cassante.
+CREATE TABLE IF NOT EXISTS elements (
+  id TEXT PRIMARY KEY,
+  board_id TEXT NOT NULL REFERENCES boards(id),
+  type TEXT NOT NULL CHECK (type IN ('text', 'shape', 'image')),
+  x REAL NOT NULL,
+  y REAL NOT NULL,
+  w REAL,
+  h REAL,
+  payload TEXT NOT NULL DEFAULT '{}',
+  lock_level TEXT NOT NULL DEFAULT 'none' CHECK (lock_level IN ('none', 'simple', 'protected')),
+  locked_by INTEGER REFERENCES users(id),
+  created_at TEXT NOT NULL DEFAULT (datetime('now')),
+  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
+);
+
+CREATE INDEX IF NOT EXISTS idx_elements_board ON elements(board_id);
 `;
 
 export function openDb(dbPath: string): DatabaseSync {
diff --git a/app/server/elements-routes.ts b/app/server/elements-routes.ts
new file mode 100644
index 0000000..4c9d089
--- /dev/null
+++ b/app/server/elements-routes.ts
@@ -0,0 +1,356 @@
+import crypto from 'node:crypto';
+import type { Express, Request, Response } from 'express';
+import type { DatabaseSync } from 'node:sqlite';
+import type { ElementRow, ElementType, LockLevel } from './db';
+import type { SessionUser } from './app';
+
+/**
+ * E02 — routes des éléments de board (texte enrichi, formes, images) et verrous.
+ *
+ * INV-2 est gardée ICI, côté serveur : l'UI ne fait que refléter le refus.
+ * Lecture retenue du bloc gelé (« refuse… et affiche qui a posé le verrou »,
+ * cas membre B ≠ poseur A) : un élément protégé reste modifiable/supprimable
+ * par SON poseur — sinon aucun manager ne pourrait délier ses propres blocs
+ * figés (UJ-A/UJ-C) ; tous les autres membres sont refusés avec 403.
+ */
+
+export interface ElementsContext {
+  db: DatabaseSync;
+  requireAuth(req: Request, res: Response): SessionUser | null;
+}
+
+const ELEMENT_TYPES: readonly ElementType[] = ['text', 'shape', 'image'];
+const LOCK_LEVELS: readonly LockLevel[] = ['none', 'simple', 'protected'];
+const SHAPES = ['rectangle', 'ellipse', 'diamond'] as const;
+type ShapeKind = (typeof SHAPES)[number];
+
+/** Tailles par défaut des formes posées d'un clic (pas de redimensionnement en E02). */
+const SHAPE_DEFAULTS: Record<ShapeKind, { w: number; h: number }> = {
+  rectangle: { w: 180, h: 120 },
+  ellipse: { w: 150, h: 150 },
+  diamond: { w: 170, h: 170 },
+};
+
+const DEFAULT_COLOR = '#1f2328'; // encre
+const MAX_TEXT_LENGTH = 4000;
+const MIN_FONT_SIZE = 8;
+const MAX_FONT_SIZE = 96;
+const DEFAULT_FONT_SIZE = 16;
+const MIN_DIMENSION = 16;
+const MAX_DIMENSION = 4096;
+const MAX_URL_LENGTH = 2000;
+
+const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
+const HTTP_URL_RE = /^https?:\/\//i;
+
+type Row<T> = Record<string, unknown> & T;
+
+function isFiniteNumber(value: unknown): value is number {
+  return typeof value === 'number' && Number.isFinite(value);
+}
+
+function clampDim(value: unknown): number | null {
+  if (!isFiniteNumber(value)) return null;
+  return Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, value));
+}
+
+/** payload brut reçu → payload validé, ou message d'erreur. */
+function validatePayload(
+  type: ElementType,
+  existing: Record<string, unknown>,
+  incoming: unknown,
+): { payload?: Record<string, unknown>; error?: string } {
+  if (incoming !== undefined && (typeof incoming !== 'object' || incoming === null || Array.isArray(incoming))) {
+    return { error: 'Le champ payload doit être un objet.' };
+  }
+  // Payload absent traité comme vide : les valeurs par défaut du type s'appliquent quand même
+  // (création sans payload → texte avec content ''/couleur/taille, forme validée).
+  const patch = (incoming ?? {}) as Record<string, unknown>;
+  const merged = { ...existing };
+
+  if ('content' in patch) {
+    if (type !== 'text') return { error: '« content » ne concerne que les textes.' };
+    if (typeof patch.content !== 'string' || patch.content.length > MAX_TEXT_LENGTH) {
+      return { error: `Le texte doit contenir au plus ${MAX_TEXT_LENGTH} caractères.` };
+    }
+    merged.content = patch.content;
+  }
+  if ('color' in patch) {
+    if (typeof patch.color !== 'string' || !HEX_COLOR_RE.test(patch.color)) {
+      return { error: 'Couleur invalide : format #rrggbb attendu.' };
+    }
+    merged.color = patch.color;
+  }
+  if ('fontSize' in patch) {
+    if (type !== 'text') return { error: '« fontSize » ne concerne que les textes.' };
+    if (!isFiniteNumber(patch.fontSize)) return { error: 'Taille de texte invalide.' };
+    merged.fontSize = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, patch.fontSize));
+  }
+  if ('shape' in patch) {
+    if (type !== 'shape') return { error: '« shape » ne concerne que les formes.' };
+    if (typeof patch.shape !== 'string' || !(SHAPES as readonly string[]).includes(patch.shape)) {
+      return { error: `Forme invalide : attendu ${SHAPES.join(', ')}.` };
+    }
+    merged.shape = patch.shape;
+  }
+  if ('url' in patch) {
+    if (type !== 'image') return { error: '« url » ne concerne que les images.' };
+    if (
+      typeof patch.url !== 'string' ||
+      patch.url.length > MAX_URL_LENGTH ||
+      !HTTP_URL_RE.test(patch.url)
+    ) {
+      return { error: 'URL d’image invalide : http(s) attendu.' };
+    }
+    merged.url = patch.url;
+  }
+  for (const key of ['previewUrl', 'sourcePage'] as const) {
+    if (key in patch && patch[key] !== undefined && patch[key] !== null) {
+      if (typeof patch[key] !== 'string' || !HTTP_URL_RE.test(String(patch[key]))) {
+        return { error: `Champ « ${key} » invalide.` };
+      }
+      merged[key] = patch[key];
+    }
+  }
+  for (const key of ['width', 'height'] as const) {
+    if (key in patch && patch[key] !== undefined && patch[key] !== null) {
+      if (!isFiniteNumber(patch[key]) || patch[key] <= 0) return { error: `Champ « ${key} » invalide.` };
+      merged[key] = patch[key];
+    }
+  }
+
+  // Obligations par type, vérifiées sur le payload fusionné.
+  if (type === 'text') {
+    merged.content ??= '';
+    merged.color ??= DEFAULT_COLOR;
+    merged.fontSize ??= DEFAULT_FONT_SIZE;
+  } else if (type === 'shape') {
+    if (!merged.shape) return { error: `Forme requise : attendu ${SHAPES.join(', ')}.` };
+    merged.color ??= DEFAULT_COLOR;
+  } else if (type === 'image') {
+    if (!merged.url) return { error: 'URL d’image requise.' };
+  }
+
+  return { payload: merged };
+}
+
+function elementDto(row: Row<ElementRow>, lockedByPseudo: string | null) {
+  let payload: Record<string, unknown> = {};
+  try {
+    const parsed = JSON.parse(row.payload);
+    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
+      payload = parsed as Record<string, unknown>;
+    }
+  } catch {
+    // Ligne corrompue : on renvoie un payload vide plutôt que de casser le board.
+  }
+  return {
+    id: row.id,
+    boardId: row.board_id,
+    type: row.type,
+    x: row.x,
+    y: row.y,
+    w: row.w,
+    h: row.h,
+    payload,
+    lockLevel: row.lock_level,
+    lockedBy: lockedByPseudo,
+    updatedAt: String(row.updated_at).replace(' ', 'T') + 'Z',
+  };
+}
+
+function loadElement(ctx: ElementsContext, id: string): Row<ElementRow> | undefined {
+  return ctx.db.prepare('SELECT * FROM elements WHERE id = ?').get(id) as unknown as Row<ElementRow> | undefined;
+}
+
+function lockedByPseudo(ctx: ElementsContext, row: ElementRow): string | null {
+  if (row.locked_by === null || row.locked_by === undefined) return null;
+  const user = ctx.db.prepare('SELECT pseudo FROM users WHERE id = ?').get(row.locked_by) as
+    | { pseudo: string }
+    | undefined;
+  return user?.pseudo ?? null;
+}
+
+/** INV-2 : vrai quand la modification doit être refusée (protégé + demandeur ≠ poseur). */
+function refusesProtected(
+  ctx: ElementsContext,
+  res: Response,
+  row: Row<ElementRow>,
+  user: SessionUser,
+): boolean {
+  if (row.lock_level !== 'protected' || row.locked_by === user.id) return false;
+  const pseudo = lockedByPseudo(ctx, row);
+  res.status(403).json({
+    error: `Élément verrouillé (protégé) par ${pseudo ?? 'un membre de l’équipe'}.`,
+    lockedBy: pseudo,
+  });
+  return true;
+}
+
+export function registerElementRoutes(app: Express, ctx: ElementsContext): void {
+  const { db } = ctx;
+
+  // ---------- Lecture des éléments d'un board ----------
+
+  app.get('/api/boards/:boardId/elements', (req, res) => {
+    const user = ctx.requireAuth(req, res);
+    if (!user) return;
+    const board = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
+    if (!board) {
+      // BRD-3 : pas d'éléments orphelins — 404 propre.
+      res.status(404).json({ error: 'Board introuvable.' });
+      return;
+    }
+    const rows = db
+      .prepare('SELECT * FROM elements WHERE board_id = ? ORDER BY datetime(created_at) ASC, id ASC')
+      .all(req.params.boardId) as unknown as Row<ElementRow>[];
+    res.json({ elements: rows.map((row) => elementDto(row, lockedByPseudo(ctx, row))) });
+  });
+
+  // ---------- Création d'un élément ----------
+
+  app.post('/api/boards/:boardId/elements', (req, res) => {
+    const user = ctx.requireAuth(req, res);
+    if (!user) return;
+    const board = db.prepare('SELECT id FROM boards WHERE id = ?').get(req.params.boardId);
+    if (!board) {
+      // BRD-3 : refus propre, aucun élément orphelin créé.
+      res.status(404).json({ error: 'Board introuvable.' });
+      return;
+    }
+
+    const body = (req.body ?? {}) as Record<string, unknown>;
+    const rawType = body.type;
+    if (typeof rawType !== 'string' || !(ELEMENT_TYPES as readonly string[]).includes(rawType)) {
+      res.status(400).json({ error: `Type d’élément invalide : attendu ${ELEMENT_TYPES.join(', ')}.` });
+      return;
+    }
+    const type = rawType as ElementType;
+    if (!isFiniteNumber(body.x) || !isFiniteNumber(body.y)) {
+      res.status(400).json({ error: 'Position (x, y) requise en coordonnées monde.' });
+      return;
+    }
+
+    const validated = validatePayload(type, {}, body.payload);
+    if (validated.error) {
+      res.status(400).json({ error: validated.error });
+      return;
+    }
+
+    let w = clampDim(body.w);
+    let h = clampDim(body.h);
+    if (type === 'shape') {
+      // Forme posée d'un clic : tailles par défaut si non fournies (pas de redimensionnement en E02).
+      const size = SHAPE_DEFAULTS[validated.payload!.shape as ShapeKind];
+      w ??= size.w;
+      h ??= size.h;
+    }
+
+    const id = crypto.randomUUID();
+    db.prepare(
+      'INSERT INTO elements (id, board_id, type, x, y, w, h, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
+    ).run(id, req.params.boardId, type, body.x, body.y, w, h, JSON.stringify(validated.payload));
+
+    const row = loadElement(ctx, id);
+    res.status(201).json({ element: elementDto(row!, lockedByPseudo(ctx, row!)) });
+  });
+
+  // ---------- Modification / verrouillage (PATCH) et suppression ----------
+
+  app.patch('/api/elements/:id', (req, res) => {
+    const user = ctx.requireAuth(req, res);
+    if (!user) return;
+    const row = loadElement(ctx, req.params.id);
+    if (!row) {
+      res.status(404).json({ error: 'Élément introuvable.' });
+      return;
+    }
+    // INV-2 : refus serveur (y compris hors UI) avec identification du poseur.
+    if (refusesProtected(ctx, res, row, user)) return;
+
+    const body = (req.body ?? {}) as Record<string, unknown>;
+    let x = row.x;
+    let y = row.y;
+    if ('x' in body || 'y' in body) {
+      // ELN-1 : mouvement exact en coordonnées monde — les deux axes validés ensemble.
+      const nx = 'x' in body ? body.x : row.x;
+      const ny = 'y' in body ? body.y : row.y;
+      if (!isFiniteNumber(nx) || !isFiniteNumber(ny)) {
+        res.status(400).json({ error: 'Position (x, y) invalide.' });
+        return;
+      }
+      x = nx;
+      y = ny;
+    }
+
+    let w = row.w;
+    let h = row.h;
+    if ('w' in body || 'h' in body) {
+      if ('w' in body && body.w !== null) {
+        const nw = clampDim(body.w);
+        if (nw === null) { res.status(400).json({ error: 'Largeur invalide.' }); return; }
+        w = nw;
+      } else if ('w' in body) {
+        w = null;
+      }
+      if ('h' in body && body.h !== null) {
+        const nh = clampDim(body.h);
+        if (nh === null) { res.status(400).json({ error: 'Hauteur invalide.' }); return; }
+        h = nh;
+      } else if ('h' in body) {
+        h = null;
+      }
+    }
+
+    let currentPayload: Record<string, unknown> = {};
+    try {
+      const parsed = JSON.parse(row.payload);
+      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
+        currentPayload = parsed as Record<string, unknown>;
+      }
+    } catch { /* payload corrompu : repart de vide */ }
+
+    let payloadJson = row.payload;
+    if ('payload' in body) {
+      const validated = validatePayload(row.type, currentPayload, body.payload);
+      if (validated.error) {
+        res.status(400).json({ error: validated.error });
+        return;
+      }
+      payloadJson = JSON.stringify(validated.payload);
+    }
+
+    let lockLevel: LockLevel = row.lock_level;
+    let lockedBy: number | null = row.locked_by;
+    if ('lockLevel' in body) {
+      if (typeof body.lockLevel !== 'string' || !(LOCK_LEVELS as readonly string[]).includes(body.lockLevel)) {
+        res.status(400).json({ error: `Verrou invalide : attendu ${LOCK_LEVELS.join(', ')}.` });
+        return;
+      }
+      lockLevel = body.lockLevel as LockLevel;
+      // Le poseur du verrou est identifié (INV-2 / LCK-1 « poseur affiché »).
+      lockedBy = lockLevel === 'none' ? null : user.id;
+    }
+
+    db.prepare(
+      `UPDATE elements SET x = ?, y = ?, w = ?, h = ?, payload = ?, lock_level = ?, locked_by = ?, updated_at = datetime('now') WHERE id = ?`
+    ).run(x, y, w, h, payloadJson, lockLevel, lockedBy, row.id);
+
+    const updated = loadElement(ctx, row.id)!;
+    res.json({ element: elementDto(updated, lockedByPseudo(ctx, updated)) });
+  });
+
+  app.delete('/api/elements/:id', (req, res) => {
+    const user = ctx.requireAuth(req, res);
+    if (!user) return;
+    const row = loadElement(ctx, req.params.id);
+    if (!row) {
+      res.status(404).json({ error: 'Élément introuvable.' });
+      return;
+    }
+    // INV-2 : la suppression d'un élément protégé est refusée hors de son poseur.
+    if (refusesProtected(ctx, res, row, user)) return;
+    db.prepare('DELETE FROM elements WHERE id = ?').run(row.id);
+    res.status(204).end();
+  });
+}
\ No newline at end of file
diff --git a/app/server/images.ts b/app/server/images.ts
new file mode 100644
index 0000000..44372d5
--- /dev/null
+++ b/app/server/images.ts
@@ -0,0 +1,105 @@
+/**
+ * E02 — couture unique vers le fournisseur de recherche d'images.
+ *
+ * Décision OQ-1 (demandeur, 2026-12-08) : banque d'images libres de droits,
+ * API **Pixabay** par défaut ; l'API officielle Google (Custom Search JSON) est
+ * fermée aux nouveaux clients et supprimée au 01/01/2027 — le scraping est de
+ * toute façon interdit par ses conditions. Changer de fournisseur doit se faire
+ * ici uniquement : le reste du code ne voit que `ImageSearchProvider`.
+ *
+ * Règles Pixabay appliquées : requêtes mises en cache 24 h avant tout nouvel
+ * appel (politique d'usage documentée), plafond d'entrées borné.
+ */
+
+export interface ImageSearchResult {
+  id: string;
+  /** URL de l'image à poser sur le board. */
+  url: string;
+  /** Vignette légère pour la grille de résultats du panneau. */
+  previewUrl: string | null;
+  /** Page source sur le fournisseur (attribution facultative). */
+  sourcePage: string | null;
+  width: number | null;
+  height: number | null;
+}
+
+export interface ImageSearchProvider {
+  search(query: string): Promise<ImageSearchResult[]>;
+}
+
+const PIXABAY_API_URL = 'https://pixabay.com/api/';
+const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // cache 24 h exigé par les conditions Pixabay
+const CACHE_MAX_ENTRIES = 500;
+
+interface CacheEntry {
+  results: ImageSearchResult[];
+  storedAt: number;
+}
+
+/**
+ * Fournisseur Pixabay. `apiKey` absente → le fournisseur ne doit pas être créé :
+ * la route renvoie alors un message de configuration clair (désactivation propre).
+ */
+export function createPixabayProvider(apiKey: string | undefined): ImageSearchProvider {
+  if (!apiKey) throw new Error('createPixabayProvider : clé API manquante.');
+
+  // Cache mémoire requête → résultats (24 h), borné avec purge simple.
+  const cache = new Map<string, CacheEntry>();
+
+  function cached(query: string): ImageSearchResult[] | null {
+    const entry = cache.get(query);
+    if (!entry) return null;
+    if (Date.now() - entry.storedAt > CACHE_TTL_MS) {
+      cache.delete(query);
+      return null;
+    }
+    return entry.results;
+  }
+
+  function store(query: string, results: ImageSearchResult[]): void {
+    cache.set(query, { results, storedAt: Date.now() });
+    if (cache.size > CACHE_MAX_ENTRIES) {
+      // Purge FIFO : la Map itère dans l'ordre d'insertion.
+      const oldest = cache.keys().next().value;
+      if (oldest !== undefined) cache.delete(oldest);
+    }
+  }
+
+  return {
+    async search(query: string): Promise<ImageSearchResult[]> {
+      const hit = cached(query);
+      if (hit) return hit;
+
+      const params = new URLSearchParams({
+        key: apiKey,
+        q: query,
+        image_type: 'photo',
+        safesearch: 'true',
+        per_page: '20',
+        lang: 'fr',
+      });
+
+      const res = await fetch(`${PIXABAY_API_URL}?${params}`, {
+        signal: AbortSignal.timeout(10_000),
+      });
+      if (!res.ok) throw new Error(`Pixabay a répondu ${res.status}.`);
+
+      const data = (await res.json()) as { hits?: Array<Record<string, unknown>> };
+      const results: ImageSearchResult[] = (data.hits ?? []).map((hit) => ({
+        id: String(hit.id),
+        url: String(hit.largeImageURL ?? hit.webformatURL ?? ''),
+        previewUrl: typeof hit.previewURL === 'string' ? hit.previewURL : null,
+        sourcePage: typeof hit.pageURL === 'string' ? hit.pageURL : null,
+        width: typeof hit.imageWidth === 'number' ? hit.imageWidth : null,
+        height: typeof hit.imageHeight === 'number' ? hit.imageHeight : null,
+      }));
+
+      store(query, results);
+      return results;
+    },
+  };
+}
+
+/** Message renvoyé (503) quand aucune clé n'est configurée — IMG-1 « désactivation propre ». */
+export const IMAGE_SEARCH_NOT_CONFIGURED =
+  "La recherche d'images n'est pas configurée : fournissez une clé PIXABAY_API_KEY.";
\ No newline at end of file
diff --git a/app/server/tests/elements.test.ts b/app/server/tests/elements.test.ts
new file mode 100644
index 0000000..141492c
--- /dev/null
+++ b/app/server/tests/elements.test.ts
@@ -0,0 +1,266 @@
+import assert from 'node:assert/strict';
+import { after, before, describe, it } from 'node:test';
+import { newClient, startTestServer, type TestServer } from './helpers';
+import type { ImageSearchProvider, ImageSearchResult } from '../images';
+
+/**
+ * Cas de la matrice E02 : TXT-1, SHP-1, IMG-1, LCK-1, INV-2, ELN-1, BRD-3.
+ * La recherche d'images est testée via des fournisseurs bouchonnés injectés —
+ * aucune requête réseau réelle n'est émise.
+ */
+
+const STUB_HITS: ImageSearchResult[] = [
+  { id: 'h1', url: 'https://cdn.example/big-1.jpg', previewUrl: 'https://cdn.example/prev-1.jpg', sourcePage: null, width: 800, height: 600 },
+  { id: 'h2', url: 'https://cdn.example/big-2.jpg', previewUrl: null, sourcePage: null, width: null, height: null },
+];
+
+const okProvider: ImageSearchProvider = { search: async () => STUB_HITS };
+const brokenProvider: ImageSearchProvider = {
+  search: async () => {
+    throw new Error('fournisseur HS');
+  },
+};
+
+const emptyProvider: ImageSearchProvider = { search: async () => [] };
+
+/** Un serveur de test avec deux comptes (A pose, B tente) et un board partagé. */
+interface Fixture {
+  alice: ReturnType<typeof newClient>;
+  bob: ReturnType<typeof newClient>;
+  boardId: string;
+}
+
+async function loginFixture(server: TestServer, pseudoA: string, pseudoB: string): Promise<Fixture> {
+  const alice = newClient(server.baseURL);
+  await alice.register(pseudoA, 'motdepassevalide');
+  const bob = newClient(server.baseURL);
+  await bob.register(pseudoB, 'motdepassevalide');
+  const board = await alice.createBoard(`Grid ${pseudoA}-${pseudoB}`);
+  return { alice, bob, boardId: board.body.board.id };
+}
+
+describe('Éléments — matrice E02 (API)', () => {
+  let server: TestServer;
+  let brokenServer: TestServer;
+  let emptyServer: TestServer;
+  let unconfiguredServer: TestServer;
+
+  before(async () => {
+    server = await startTestServer(60_000, { imageSearch: okProvider });
+    brokenServer = await startTestServer(60_000, { imageSearch: brokenProvider });
+    emptyServer = await startTestServer(60_000, { imageSearch: emptyProvider });
+    // Fournisseur absent (aucune clé PIXABAY_API_KEY) : injection explicite de null.
+    unconfiguredServer = await startTestServer(60_000, { imageSearch: null });
+  });
+
+  after(async () => {
+    await server.close();
+    await brokenServer.close();
+    await emptyServer.close();
+    await unconfiguredServer.close();
+  });
+
+  // ---------- TXT-1 : texte enrichi avec couleurs ----------
+
+  it('TXT-1 : création d\'un texte coloré, puis édition et persistance', async () => {
+    const f = await loginFixture(server, 'gina', 'hugo');
+
+    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 120, y: 80, payload: { color: '#e03131' } });
+    assert.equal(created.status, 201);
+    assert.equal(created.body.element.type, 'text');
+    assert.deepEqual(created.body.element.payload.color, '#e03131', 'couleur demandée conservée');
+
+    const edited = await f.alice.patchElement(created.body.element.id, { payload: { content: 'Lundi — Alice' } });
+    assert.equal(edited.status, 200);
+    assert.equal(edited.body.element.payload.content, 'Lundi — Alice', 'saisie persistée');
+
+    // Relu dans la liste : l'état survit à une nouvelle lecture (rechargement).
+    const list = await f.bob.listElements(f.boardId);
+    assert.equal(list.status, 200);
+    const text = list.body.elements.find((el: { id: string }) => el.id === created.body.element.id);
+    assert.equal(text.payload.content, 'Lundi — Alice');
+    assert.deepEqual(text.payload.color, '#e03131');
+  });
+
+  it('TXT-1 : couleur invalide refusée', async () => {
+    const f = await loginFixture(server, 'ike', 'jane');
+    const bad = await f.alice.createElement(f.boardId, { type: 'text', x: 0, y: 0, payload: { color: 'rouge' } });
+    assert.equal(bad.status, 400);
+    assert.match(bad.body.error, /couleur/i);
+
+    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 10, y: 10 });
+    const patch = await f.alice.patchElement(created.body.element.id, { payload: { color: '#GGGGGG' } });
+    assert.equal(patch.status, 400);
+  });
+
+  it('TXT-1 : saisie vide — le serveur accepte la création puis autorise la suppression (aucun fantôme côté client)', async () => {
+    const f = await loginFixture(server, 'kate', 'leo');
+    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 5, y: 5 }); // content '' par défaut
+    assert.equal(created.status, 201);
+    const removed = await f.alice.deleteElement(created.body.element.id);
+    assert.equal(removed.status, 204);
+    const list = await f.alice.listElements(f.boardId);
+    assert.deepEqual(list.body.elements, [], 'plus aucun élément : rien de fantôme créé');
+  });
+
+  // ---------- SHP-1 : formes posées ----------
+
+  it('SHP-1 : rectangle et ellipse avec tailles par défaut', async () => {
+    const f = await loginFixture(server, 'mia', 'noe');
+    const rect = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle' } });
+    assert.equal(rect.status, 201);
+    assert.deepEqual([rect.body.element.w, rect.body.element.h], [180, 120]);
+
+    const ell = await f.alice.createElement(f.boardId, { type: 'shape', x: 300.5, y: -40.25, payload: { shape: 'ellipse' } });
+    assert.deepEqual([ell.body.element.w, ell.body.element.h], [150, 150]);
+    assert.equal(ell.body.element.x, 300.5, 'position monde exacte');
+  });
+
+  it('SHP-1 : forme inconnue ou position absente refusées', async () => {
+    const f = await loginFixture(server, 'omar', 'paul');
+    const badShape = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'triangle' } });
+    assert.equal(badShape.status, 400);
+    assert.match(badShape.body.error, /forme/i);
+
+    const noPos = await f.alice.createElement(f.boardId, { type: 'shape', payload: { shape: 'rectangle' } });
+    assert.equal(noPos.status, 400);
+    assert.match(noPos.body.error, /position/i);
+  });
+
+  // ---------- IMG-1 : recherche d'images (couture fournisseur) ----------
+
+  it('IMG-1 : résultats normalisés renvoyés par la route de recherche', async () => {
+    const f = await loginFixture(server, 'quinn', 'ruth');
+    const res = await f.alice.searchImages('semaine');
+    assert.equal(res.status, 200);
+    assert.equal(res.body.results.length, 2);
+    assert.ok(res.body.results[0].url.startsWith('http'));
+
+    // Requête vide refusée — aucune recherche émise.
+    const empty = await f.alice.searchImages('');
+    assert.equal(empty.status, 400);
+  });
+
+  it('IMG-1 : fournisseur en échec → erreur claire 502, board inchangé', async () => {
+    const brokenClient = newClient(brokenServer.baseURL);
+    await brokenClient.register('sam', 'motdepassevalide');
+    const res = await brokenClient.searchImages('n' + 'importe quoi'.repeat(3));
+    assert.equal(res.status, 502);
+    assert.match(res.body.error, /indisponible/i);
+
+    // Rien n'a bougé côté board.
+    const board = await brokenClient.createBoard('Grid intacte');
+    const list = await brokenClient.listElements(board.body.board.id);
+    assert.deepEqual(list.body.elements, []);
+  });
+
+  it('IMG-1 : fournisseur non configuré → message de configuration clair (désactivation propre)', async () => {
+    const client = newClient(unconfiguredServer.baseURL);
+    await client.register('tess', 'motdepassevalide');
+    const res = await client.searchImages('logo');
+    assert.equal(res.status, 503);
+    assert.match(res.body.error, /PIXABAY_API_KEY/);
+  });
+
+  it('IMG-1 : résultat vide → liste vide propre (le panneau affiche « aucun résultat »)', async () => {
+    const client = newClient(emptyServer.baseURL);
+    await client.register('uma', 'motdepassevalide');
+    const res = await client.searchImages('zrqufzkdqjflzkdf'); // requête sans aucun hit
+    assert.equal(res.status, 200);
+    assert.deepEqual(res.body.results, []);
+  });
+
+  it('IMG-1 : recherche non authentifiée refusée', async () => {
+    const anon = newClient(server.baseURL);
+    const res = await anon.searchImages('test');
+    assert.equal(res.status, 401);
+  });
+
+  // ---------- LCK-1 : verrou simple ----------
+
+  it('LCK-1 : verrou simple posé avec poseur identifié ; levable par un autre membre', async () => {
+    const f = await loginFixture(server, 'victor', 'wendy');
+    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 0, y: 0 });
+    const id = created.body.element.id;
+
+    const locked = await f.alice.patchElement(id, { lockLevel: 'simple' });
+    assert.equal(locked.status, 200);
+    assert.equal(locked.body.element.lockLevel, 'simple');
+    assert.equal(locked.body.element.lockedBy, 'victor', 'poseur identifié (LCK-1 / INV-2 « affiche qui »)');
+
+    // Un autre membre peut lever le verrou simple.
+    const unlocked = await f.bob.patchElement(id, { lockLevel: 'none' });
+    assert.equal(unlocked.status, 200);
+    assert.equal(unlocked.body.element.lockedBy, null);
+  });
+
+  it('LCK-1 : niveau de verrou invalide refusé', async () => {
+    const f = await loginFixture(server, 'yuri', 'zoe');
+    const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'diamond' } });
+    const bad = await f.alice.patchElement(created.body.element.id, { lockLevel: 'secret' });
+    assert.equal(bad.status, 400);
+    assert.match(bad.body.error, /verrou/i);
+  });
+
+  // ---------- INV-2 : verrou protégé (refus serveur, poseur nommé) ----------
+
+  it('INV-2 : déplacement, édition et suppression d\'un élément protégé refusés à un autre membre', async () => {
+    const f = await loginFixture(server, 'alice-protege', 'bob-intrus');
+    const created = await f.alice.createElement(f.boardId, { type: 'text', x: 10, y: 20 });
+    const id = created.body.element.id;
+    const protect = await f.alice.patchElement(id, { lockLevel: 'protected' });
+    assert.equal(protect.status, 200);
+
+    // Membre B tente tout — refus serveur (y compris hors UI), poseur nommé.
+    for (const patch of [{ x: 999, y: 999 }, { payload: { content: 'piraté' } }]) {
+      const refused = await f.bob.patchElement(id, patch);
+      assert.equal(refused.status, 403);
+      assert.match(refused.body.error, /alice-protege/, 'le refus nomme le poseur');
+      assert.equal(refused.body.lockedBy, 'alice-protege');
+    }
+    const deleteRefused = await f.bob.deleteElement(id);
+    assert.equal(deleteRefused.status, 403);
+    assert.match(deleteRefused.body.error, /alice-protege/);
+
+    // L'élément est inchangé côté serveur.
+    const list = await f.alice.listElements(f.boardId);
+    const el = list.body.elements.find((e: { id: string }) => e.id === id);
+    assert.deepEqual([el.x, el.y], [10, 20]);
+    assert.equal(el.payload.content, '');
+
+    // Le poseur, lui, reste maître de son bloc (lecture retenue du bloc gelé — UJ-A/UJ-C).
+    const mine = await f.alice.patchElement(id, { lockLevel: 'none' });
+    assert.equal(mine.status, 200);
+  });
+
+  // ---------- ELN-1 : déplacement et persistance exacts ----------
+
+  it('ELN-1 : position monde mise à jour exactement, quel que soit le viewport', async () => {
+    const f = await loginFixture(server, 'carl', 'dora');
+    const created = await f.alice.createElement(f.boardId, { type: 'shape', x: 0, y: 0, payload: { shape: 'rectangle' } });
+    const id = created.body.element.id;
+
+    const moved = await f.bob.patchElement(id, { x: 57.5, y: -3.25 }); // tout membre édite (pas de restriction par board)
+    assert.equal(moved.status, 200);
+    assert.deepEqual([moved.body.element.x, moved.body.element.y], [57.5, -3.25]);
+
+    const list = await f.alice.listElements(f.boardId); // « rechargement » : position identique relue
+    const el = list.body.elements.find((e: { id: string }) => e.id === id);
+    assert.deepEqual([el.x, el.y], [57.5, -3.25]);
+
+    const badMove = await f.alice.patchElement(id, { x: 'ici', y: 0 });
+    assert.equal(badMove.status, 400);
+  });
+
+  // ---------- BRD-3 : board inexistant ----------
+
+  it('BRD-3 : créer ou lire des éléments d\'un board inexistant → 404 propre, aucun orphelin', async () => {
+    const f = await loginFixture(server, 'eli', 'freud');
+    const created = await f.alice.createElement('board-inexistant', { type: 'text', x: 0, y: 0 });
+    assert.equal(created.status, 404);
+    assert.match(created.body.error, /introuvable/i);
+
+    const listed = await f.alice.listElements('board-inexistant');
+    assert.equal(listed.status, 404);
+  });
+});
\ No newline at end of file
diff --git a/app/server/tests/helpers.ts b/app/server/tests/helpers.ts
index b2cc478..2622194 100644
--- a/app/server/tests/helpers.ts
+++ b/app/server/tests/helpers.ts
@@ -4,7 +4,7 @@ import os from 'node:os';
 import path from 'node:path';
 import { once } from 'node:events';
 import type { AddressInfo } from 'node:net';
-import { createApp } from '../app';
+import { createApp, type CreateAppOptions } from '../app';
 
 export interface TestServer {
   baseURL: string;
@@ -12,9 +12,12 @@ export interface TestServer {
 }
 
 /** Démarre l'app sur un port éphémère avec une base SQLite temporaire dédiée. */
-export async function startTestServer(lockoutBaseMs = 60_000): Promise<TestServer> {
+export async function startTestServer(
+  lockoutBaseMs = 60_000,
+  appOptions: Partial<CreateAppOptions> = {},
+): Promise<TestServer> {
   const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-test-'));
-  const app = createApp({ dbPath: path.join(dir, 'test.db'), lockoutBaseMs });
+  const app = createApp({ dbPath: path.join(dir, 'test.db'), lockoutBaseMs, ...appOptions });
   const server = http.createServer(app);
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
@@ -86,6 +89,28 @@ export class Client {
   getBoard(id: string) {
     return this.request('GET', `/boards/${id}`);
   }
+
+  // ---------- E02 : éléments et recherche d'images ----------
+
+  listElements(boardId: string) {
+    return this.request('GET', `/boards/${boardId}/elements`);
+  }
+
+  createElement(boardId: string, body: unknown) {
+    return this.request('POST', `/boards/${boardId}/elements`, body);
+  }
+
+  patchElement(id: string, body: unknown) {
+    return this.request('PATCH', `/elements/${id}`, body);
+  }
+
+  deleteElement(id: string) {
+    return this.request('DELETE', `/elements/${id}`);
+  }
+
+  searchImages(query: string) {
+    return this.request('GET', `/images/search?q=${encodeURIComponent(query)}`);
+  }
 }
 
 export function newClient(baseURL: string): Client {
diff --git a/app/web/src/App.tsx b/app/web/src/App.tsx
index f65471c..f37e123 100644
--- a/app/web/src/App.tsx
+++ b/app/web/src/App.tsx
@@ -44,7 +44,7 @@ export function App() {
 
   if (boardMatch) {
     const boardId = decodeURIComponent(boardMatch[1]);
-    return <CanvasBoard key={boardId} boardId={boardId} onBack={() => { window.location.hash = ''; }} />;
+    return <CanvasBoard key={boardId} boardId={boardId} pseudo={pseudo} onBack={() => { window.location.hash = ''; }} />;
   }
 
   return (
diff --git a/app/web/src/api.ts b/app/web/src/api.ts
index 9eda359..e5cd026 100644
--- a/app/web/src/api.ts
+++ b/app/web/src/api.ts
@@ -4,6 +4,46 @@ export interface Board {
   createdAt: string;
 }
 
+/** E02 — élément posé sur un board (miroir du DTO serveur). */
+export type ElementType = 'text' | 'shape' | 'image';
+export type LockLevel = 'none' | 'simple' | 'protected';
+
+export interface ElementPayload {
+  content?: string;
+  color?: string;
+  fontSize?: number;
+  shape?: 'rectangle' | 'ellipse' | 'diamond';
+  url?: string;
+  previewUrl?: string | null;
+  sourcePage?: string | null;
+  width?: number | null;
+  height?: number | null;
+}
+
+export interface BoardElement {
+  id: string;
+  boardId: string;
+  type: ElementType;
+  x: number;
+  y: number;
+  w: number | null;
+  h: number | null;
+  payload: ElementPayload;
+  lockLevel: LockLevel;
+  /** Pseudo du poseur du verrou (INV-2 / LCK-1 « poseur affiché »). */
+  lockedBy: string | null;
+}
+
+/** Résultat normalisé de la recherche d'images (banque libre de droits — OQ-1). */
+export interface ImageHit {
+  id: string;
+  url: string;
+  previewUrl: string | null;
+  sourcePage: string | null;
+  width: number | null;
+  height: number | null;
+}
+
 export class ApiError extends Error {
   constructor(readonly status: number, message: string) {
     super(message);
@@ -69,4 +109,43 @@ export const api = {
   getBoard(id: string) {
     return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
   },
+
+  // ---------- E02 : éléments et verrous ----------
+
+  async listElements(boardId: string): Promise<BoardElement[]> {
+    const res = await request<{ elements: BoardElement[] }>(
+      `/boards/${encodeURIComponent(boardId)}/elements`,
+    );
+    return res.elements;
+  },
+  createElement(
+    boardId: string,
+    body: { type: ElementType; x: number; y: number; w?: number | null; h?: number | null; payload?: ElementPayload },
+  ) {
+    return request<{ element: BoardElement }>(`/boards/${encodeURIComponent(boardId)}/elements`, {
+      method: 'POST',
+      body: JSON.stringify(body),
+    });
+  },
+  patchElement(
+    id: string,
+    patch: { x?: number; y?: number; payload?: ElementPayload; lockLevel?: LockLevel },
+  ) {
+    return request<{ element: BoardElement }>(`/elements/${encodeURIComponent(id)}`, {
+      method: 'PATCH',
+      body: JSON.stringify(patch),
+    });
+  },
+  deleteElement(id: string) {
+    return request<void>(`/elements/${encodeURIComponent(id)}`, { method: 'DELETE' });
+  },
+
+  // ---------- E02 : recherche d'images (couture fournisseur — OQ-1) ----------
+
+  async searchImages(query: string): Promise<ImageHit[]> {
+    const res = await request<{ results: ImageHit[] }>(
+      `/images/search?q=${encodeURIComponent(query)}`,
+    );
+    return res.results;
+  },
 };
\ No newline at end of file
diff --git a/app/web/src/components/ImageSearchPanel.tsx b/app/web/src/components/ImageSearchPanel.tsx
new file mode 100644
index 0000000..a653759
--- /dev/null
+++ b/app/web/src/components/ImageSearchPanel.tsx
@@ -0,0 +1,81 @@
+import { useState } from 'react';
+import { ApiError, api, type ImageHit } from '../api';
+
+interface Props {
+  /** Posage de l'image choisie (coordonnées monde calculées par le parent). */
+  onPick: (hit: ImageHit) => void;
+  onClose: () => void;
+}
+
+/**
+ * E02 / IMG-1 — panneau de recherche d'images : requête → grille de résultats
+ * (banque libre de droits via la couture serveur), clic = posage.
+ * Les erreurs du fournisseur s'affichent ici ; le board n'est jamais modifié en cas d'échec.
+ */
+export function ImageSearchPanel({ onPick, onClose }: Props) {
+  const [query, setQuery] = useState('');
+  const [results, setResults] = useState<ImageHit[] | null>(null);
+  const [error, setError] = useState<string | null>(null);
+  const [busy, setBusy] = useState(false);
+
+  async function search(event: React.FormEvent) {
+    event.preventDefault();
+    const q = query.trim();
+    if (!q || busy) return;
+    setBusy(true);
+    setError(null);
+    try {
+      const hits = await api.searchImages(q);
+      setResults(hits);
+    } catch (err) {
+      // Fournisseur indisponible ou non configuré : message clair, rien côté board.
+      setResults(null);
+      setError(err instanceof Error ? err.message : 'Recherche impossible.');
+      if (!(err instanceof ApiError)) setError('Recherche d’images impossible pour le moment.');
+    } finally {
+      setBusy(false);
+    }
+  }
+
+  return (
+    <aside className="image-panel" aria-label="Recherche d'images">
+      <header>
+        <strong>Images libres de droits</strong>
+        <button type="button" onClick={onClose} aria-label="Fermer le panneau image">✕</button>
+      </header>
+
+      <form onSubmit={search}>
+        <input
+          value={query}
+          onChange={(e) => setQuery(e.target.value)}
+          placeholder="Rechercher une image…"
+          autoFocus
+        />
+        <button type="submit" disabled={busy || !query.trim()}>
+          {busy ? '…' : 'Rechercher'}
+        </button>
+      </form>
+
+      {error && <p className="error">{error}</p>}
+      {results !== null && results.length === 0 && <p className="muted">Aucun résultat.</p>}
+
+      <div className="image-grid">
+        {results?.map((hit) => (
+          <button
+            key={hit.id}
+            type="button"
+            className="image-hit"
+            title={hit.sourcePage ?? undefined}
+            onClick={() => onPick(hit)}
+          >
+            {hit.previewUrl ? (
+              <img src={hit.previewUrl} alt="" loading="lazy" />
+            ) : (
+              <span className="muted">aperçu indisponible</span>
+            )}
+          </button>
+        ))}
+      </div>
+    </aside>
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index afcbbc0..17dc6ab 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -189,6 +189,7 @@ button:not(.primary):not(.tab) {
   height: 100%;
   display: flex;
   flex-direction: column;
+  position: relative; /* ancre de la barre d'actions et du toast (E02) */
 }
 
 .canvas-container {
@@ -208,7 +209,7 @@ button:not(.primary):not(.tab) {
   cursor: grabbing;
 }
 
-/* Couche du monde : future surface des éléments (E02), transformée par le GPU. */
+/* Couche du monde : surface des éléments (E02), transformée par le GPU. */
 .world {
   position: absolute;
   top: 0;
@@ -217,4 +218,212 @@ button:not(.primary):not(.tab) {
   height: 1px;
   transform-origin: 0 0;
   will-change: transform;
+}
+
+/* ===================== E02 — édition riche ===================== */
+
+.topbar-e02 {
+  gap: 16px;
+}
+
+.edit-toolbar {
+  display: flex;
+  align-items: center;
+  gap: 4px;
+}
+
+.edit-toolbar .tool.active {
+  background: #0f172a;
+  color: #fff;
+  border-color: #0f172a;
+}
+
+/* Zone canvas + panneau image côte à côte. */
+.canvas-area {
+  flex: 1;
+  display: flex;
+  min-height: 0;
+  position: relative;
+}
+
+.canvas-container.placing {
+  cursor: crosshair;
+}
+
+/* Barre d'actions flottante de l'élément sélectionné (couleurs, verrous, suppression).
+   Juste sous le topbar (haute ~46 px). */
+.element-actionbar {
+  position: absolute;
+  top: 54px;
+  left: 50%;
+  transform: translateX(-50%);
+  z-index: 40;
+  display: flex;
+  align-items: center;
+  gap: 8px;
+  background: #fff;
+  border: 1px solid #e2e8f0;
+  border-radius: 10px;
+  padding: 6px 10px;
+  box-shadow: 0 4px 14px rgb(15 23 42 / 0.12);
+}
+
+.element-actionbar button.danger {
+  color: #b91c1c;
+}
+
+.swatches {
+  display: inline-flex;
+  gap: 4px;
+}
+
+.swatch {
+  width: 20px;
+  height: 20px;
+  padding: 0;
+  border-radius: 50%;
+  border: 2px solid transparent;
+}
+
+.swatch.active,
+.swatch:hover {
+  border-color: #0f172a;
+}
+
+/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur). */
+.toast {
+  position: absolute;
+  bottom: 16px;
+  left: 50%;
+  transform: translateX(-50%);
+  z-index: 50;
+}
+
+/* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */
+
+.element {
+  position: absolute;
+  user-select: none;
+  touch-action: none;
+}
+
+.element.selected {
+  outline: 2px solid #1971c2;
+  outline-offset: 2px;
+}
+
+.element.locked {
+  cursor: default;
+}
+
+.element-text {
+  max-width: 360px;
+  padding: 4px 6px;
+  line-height: 1.35;
+  min-width: 48px;
+}
+
+.element .text-content {
+  white-space: pre-wrap;
+  word-break: break-word;
+}
+
+.text-input {
+  font: inherit;
+  color: inherit;
+  border: none;
+  outline: 1px dashed #94a3b8;
+  background: transparent;
+  padding: 0;
+  margin: 0;
+  resize: none;
+  overflow: hidden;
+  width: 26ch;
+  min-width: 100%;
+}
+
+.element-ellipse {
+  border-radius: 50%;
+}
+
+.element-diamond {
+  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
+}
+
+.element-image img {
+  width: 100%;
+  height: 100%;
+  object-fit: contain;
+  display: block;
+  pointer-events: none; /* le drag se fait depuis la boîte parente */
+}
+
+.lock-badge {
+  position: absolute;
+  top: -12px;
+  right: -8px;
+  font-size: 13px;
+  background: #fff;
+  border: 1px solid #cbd5e1;
+  border-radius: 999px;
+  padding: 0 3px;
+  pointer-events: none;
+}
+
+/* ---------- Panneau de recherche d'images (IMG-1, OQ-1 : banque libre de droits) ---------- */
+
+.image-panel {
+  width: 280px;
+  border-left: 1px solid #e2e8f0;
+  background: #fff;
+  display: flex;
+  flex-direction: column;
+  gap: 10px;
+  padding: 12px;
+}
+
+.image-panel > header {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+}
+
+.image-panel form {
+  display: flex;
+  gap: 6px;
+}
+
+.image-panel input {
+  flex: 1;
+  min-width: 0;
+  padding: 8px 10px;
+}
+
+.image-grid {
+  overflow-y: auto;
+  display: grid;
+  grid-template-columns: 1fr 1fr;
+  gap: 6px;
+}
+
+.image-hit {
+  padding: 0;
+  border: 1px solid #e2e8f0;
+  border-radius: 8px;
+  overflow: hidden;
+  aspect-ratio: 4 / 3;
+  display: flex;
+  align-items: center;
+  justify-content: center;
+}
+
+.image-hit:hover {
+  outline: 2px solid #1971c2;
+}
+
+.image-hit img {
+  width: 100%;
+  height: 100%;
+  object-fit: cover;
+  display: block;
 }
\ No newline at end of file
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 33bd4d4..0152b55 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -1,33 +1,87 @@
 import { useCallback, useEffect, useRef, useState } from 'react';
-import { ApiError, api, type Board } from '../api';
-import { pan, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
+import { ApiError, api, type BoardElement, type ImageHit } from '../api';
+import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
+import { ImageSearchPanel } from '../components/ImageSearchPanel';
 
 interface Props {
   boardId: string;
+  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
   onBack: () => void;
 }
 
+type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };
+
+/** Palette texte/forme — Miro-like : encre + six couleurs. */
+const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];
+
+type ShapeKind = NonNullable<BoardElement['payload']['shape']>;
+
+/** Image posée sans dimensions connues : boîte par défaut. */
+const IMAGE_FALLBACK = { w: 240, h: 180 };
+const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid
+
+interface DragState {
+  pointerId: number;
+  id: string;
+  /** Décalage entre le pointeur (monde) et le coin haut-gauche de l'élément. */
+  grabX: number;
+  grabY: number;
+  startX: number;
+  startY: number;
+}
+
 /**
- * Canvas strictement vierge (BRD-1) avec navigation (ZOM-1, PAN-1).
- * Le rendu passe par une transformation CSS GPU (`transform` sur .world,
- * `will-change: transform`) : zoom et pan ne déclenchent aucun re-layout.
+ * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
+ * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
+ * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
+ * une div absolue en coordonnées monde.
  */
-export function CanvasBoard({ boardId, onBack }: Props) {
-  const [board, setBoard] = useState<Board | null>(null);
+export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
+  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
   const [loadError, setLoadError] = useState<string | null>(null);
   const [missing, setMissing] = useState(false);
   const [zoomPercent, setZoomPercent] = useState(100);
 
+  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
+  const [elements, setElements] = useState<BoardElement[]>([]);
+  const [selectedId, setSelectedId] = useState<string | null>(null);
+  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
+  const [editingId, setEditingId] = useState<string | null>(null);
+  const [imagePanelOpen, setImagePanelOpen] = useState(false);
+  const [toast, setToast] = useState<string | null>(null);
+
   const containerRef = useRef<HTMLDivElement | null>(null);
   const worldRef = useRef<HTMLDivElement | null>(null);
   const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
   const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
+  const elementDragRef = useRef<DragState | null>(null);
   const [dragging, setDragging] = useState(false);
 
+  function showToast(message: string) {
+    setToast(message);
+    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
+  }
+
+  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
+  const refreshElements = useCallback(async () => {
+    try {
+      setElements(await api.listElements(boardId));
+    } catch {
+      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
+    }
+  }, [boardId]);
+
   useEffect(() => {
     api
       .getBoard(boardId)
-      .then((res) => setBoard(res.board))
+      .then(async (res) => {
+        setBoard(res.board);
+        try {
+          setElements(await api.listElements(boardId));
+        } catch {
+          setLoadError('Éléments du board indisponibles.');
+        }
+      })
       .catch((err) => {
         // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
         if (err instanceof ApiError && err.status === 404) {
@@ -54,9 +108,113 @@ export function CanvasBoard({ boardId, onBack }: Props) {
     setZoomPercent(Math.round(vp.scale * 100));
   }, []);
 
-  // ZOM-1 — zoom molette centré sur la position du pointeur, bornes 25 %–400 %.
-  // L'effet dépend de `board` : le conteneur n'existe qu'une fois le board chargé,
-  // sans quoi le listener ne serait jamais rattaché (revue F1).
+  /** Coordonnées monde du pointeur (relatif au conteneur). */
+  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
+    const rect = containerRef.current!.getBoundingClientRect();
+    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
+  }
+
+  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------
+
+  async function placeTextAt(world: { x: number; y: number }) {
+    try {
+      const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
+      setElements((list) => [...list, res.element]);
+      setSelectedId(res.element.id);
+      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
+    } catch (err) {
+      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
+    }
+  }
+
+  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind) {
+    try {
+      // Taille par défaut laissée au serveur (source de vérité unique SHAPE_DEFAULTS) ;
+      // le point cliqué devient le coin haut-gauche stocké.
+      const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
+      setElements((list) => [...list, res.element]);
+      setSelectedId(res.element.id);
+    } catch (err) {
+      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
+    }
+  }
+
+  /** IMG-1 : clic sur un résultat → posage au centre du viewport (jitter anti-empilement). */
+  async function placeImageHit(hit: ImageHit) {
+    const container = containerRef.current;
+    if (!container) return;
+    const rect = container.getBoundingClientRect();
+    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
+    let w: number | null = null;
+    let h: number | null = null;
+    if (hit.width && hit.height) {
+      const factor = Math.min(1, IMAGE_MAX_SIDE / Math.max(hit.width, hit.height));
+      w = Math.round(hit.width * factor);
+      h = Math.round(hit.height * factor);
+    } else {
+      ({ w, h } = IMAGE_FALLBACK);
+    }
+    try {
+      const res = await api.createElement(boardId, {
+        type: 'image',
+        x: center.x - (w ?? 0) / 2,
+        y: center.y - (h ?? 0) / 2,
+        w,
+        h,
+        payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
+      });
+      setElements((list) => [...list, res.element]);
+      setSelectedId(res.element.id);
+    } catch (err) {
+      showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
+    }
+  }
+
+  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------
+
+  function replaceElement(next: BoardElement) {
+    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
+  }
+
+  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
+    try {
+      const res = await api.patchElement(id, patch);
+      replaceElement(res.element);
+      return true;
+    } catch (err) {
+      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
+      showToast(err instanceof Error ? err.message : 'Modification refusée.');
+      await refreshElements();
+      return false;
+    }
+  }
+
+  async function deleteAndRemove(id: string) {
+    try {
+      await api.deleteElement(id);
+      setElements((list) => list.filter((el) => el.id !== id));
+      setSelectedId(null);
+      if (editingId === id) setEditingId(null);
+    } catch (err) {
+      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
+      await refreshElements();
+    }
+  }
+
+  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1). */
+  async function commitText(id: string, content: string) {
+    setEditingId((current) => (current === id ? null : current));
+    if (!content.trim()) {
+      await deleteAndRemove(id); // « saisie vide → rien de fantôme créé »
+      return;
+    }
+    const el = elements.find((e) => e.id === id);
+    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
+    await patchAndReplace(id, { payload: { content } });
+  }
+
+  // ---------- Navigation E01 : zoom molette au pointeur + pan fond ----------
+
   useEffect(() => {
     const el = containerRef.current;
     if (!el || !board) return;
@@ -73,9 +231,20 @@ export function CanvasBoard({ boardId, onBack }: Props) {
     return () => el.removeEventListener('wheel', onWheel);
   }, [board, applyViewport]);
 
-  // PAN-1 — déplacement du canvas par glisser-déposer (fond) ou trackpad.
+  /** PAN-1 — pan réservé aux pointers sur le fond ; les éléments stoppropagent. */
   function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
     if (!event.isPrimary || event.button !== 0) return;
+
+    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
+    const tool = pendingTool;
+    if (tool) {
+      setPendingTool(null);
+      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
+      else void placeShapeAt(pointerWorld(event), tool.shape);
+      return; // pas de pan au clic de posage
+    }
+
+    setSelectedId(null); // clic sur le fond = désélection
     dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
     event.currentTarget.setPointerCapture(event.pointerId);
     setDragging(true);
@@ -97,6 +266,92 @@ export function CanvasBoard({ boardId, onBack }: Props) {
     }
   }
 
+  // Double-clic sur le fond : geste Miro « texte ici » direct.
+  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
+    if (pendingTool) return;
+    void placeTextAt(pointerWorld(event));
+  }
+
+  // ---------- Drag des éléments (ELN-1) — coordonnées monde, zoom/pan quels qu'ils soient ----------
+
+  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
+    event.stopPropagation(); // jamais de pan déclenché depuis un élément
+    if (!event.isPrimary || event.button !== 0) return;
+
+    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé.
+    const tool = pendingTool;
+    if (tool) {
+      setPendingTool(null);
+      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
+      else void placeShapeAt(pointerWorld(event), tool.shape);
+      return;
+    }
+
+    setSelectedId(el.id);
+    if (editingId === el.id) return; // en cours de saisie : le caret doit vivre sans drag
+
+    // LCK-1 : verrou (simple comme protégé) = non déplaçable via l'UI ; sélection autorisée.
+    if (el.lockLevel !== 'none') return;
+
+    const world = pointerWorld(event);
+    elementDragRef.current = {
+      pointerId: event.pointerId,
+      id: el.id,
+      grabX: world.x - el.x,
+      grabY: world.y - el.y,
+      startX: el.x,
+      startY: el.y,
+    };
+    event.currentTarget.setPointerCapture(event.pointerId);
+  }
+
+  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
+    const drag = elementDragRef.current;
+    if (!drag || drag.pointerId !== event.pointerId) return;
+    const world = pointerWorld(event);
+    const nx = Math.round(world.x - drag.grabX);
+    const ny = Math.round(world.y - drag.grabY);
+    setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: nx, y: ny } : el)));
+  }
+
+  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
+    const drag = elementDragRef.current;
+    if (!drag || drag.pointerId !== event.pointerId) return;
+    elementDragRef.current = null;
+    const current = elements.find((el) => el.id === drag.id);
+    if (!current) return;
+    // Persisté seulement si réellement déplacé (ELN-1 : position monde exacte).
+    if (current.x !== drag.startX || current.y !== drag.startY) {
+      await patchAndReplace(drag.id, { x: current.x, y: current.y });
+    } else {
+      // Aucune movement net : on revient à la position serveur.
+      setElements((list) => list.map((el) => (el.id === drag.id ? { ...el, x: drag.startX, y: drag.startY } : el)));
+    }
+  }
+
+  // ---------- Raccourcis clavier ----------
+
+  useEffect(() => {
+    if (!board) return;
+    const onKeyDown = (event: KeyboardEvent) => {
+      const target = event.target as HTMLElement | null;
+      const inField = target && ['INPUT', 'TEXTAREA'].includes(target.tagName);
+      if (event.key === 'Escape') {
+        setPendingTool(null);
+        setImagePanelOpen(false);
+        setSelectedId(null);
+        return;
+      }
+      if (!inField && event.key === 'Delete' && selectedId) {
+        void deleteAndRemove(selectedId);
+      }
+    };
+    window.addEventListener('keydown', onKeyDown);
+    return () => window.removeEventListener('keydown', onKeyDown);
+  });
+
+  // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------
+
   if (missing) {
     return (
       <div className="screen centered">
@@ -127,25 +382,236 @@ export function CanvasBoard({ boardId, onBack }: Props) {
     );
   }
 
+  const selected = elements.find((el) => el.id === selectedId) ?? null;
+  // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
+  const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);
+
   return (
     <div className="canvas-page">
-      <header className="topbar">
+      <header className="topbar topbar-e02">
         <button type="button" onClick={onBack}>← Mes boards</button>
         <strong>{board.name}</strong>
+
+        {/* Toolbar d'édition E02 */}
+        <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">
+          <button
+            type="button"
+            className={pendingTool?.kind === 'text' ? 'tool active' : 'tool'}
+            onClick={() => setPendingTool(pendingTool?.kind === 'text' ? null : { kind: 'text' })}
+            title="Poser un texte (puis cliquer sur le canvas)"
+          >
+            T Texte
+          </button>
+          {([['rectangle', '▭'], ['ellipse', '◯'], ['diamond', '◇']] as const).map(([shape, glyph]) => (
+            <button
+              key={shape}
+              type="button"
+              className={pendingTool?.kind === 'shape' && pendingTool.shape === shape ? 'tool active' : 'tool'}
+              onClick={() =>
+                setPendingTool(
+                  pendingTool?.kind === 'shape' && pendingTool.shape === shape ? null : { kind: 'shape', shape },
+                )
+              }
+              title={`Poser un ${shape === 'rectangle' ? 'rectangle' : shape === 'ellipse' ? 'cercle' : 'losange'}`}
+            >
+              {glyph}
+            </button>
+          ))}
+          <button
+            type="button"
+            className={imagePanelOpen ? 'tool active' : 'tool'}
+            onClick={() => setImagePanelOpen((open) => !open)}
+            title="Rechercher une image (banque libre de droits)"
+          >
+            🖼 Image
+          </button>
+        </div>
+
         <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
       </header>
 
-      {/* Canvas strictement vide : la surface + pan/zoom, aucun élément dessiné (E02 viendra). */}
+      {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
+      {selected && (
+        <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
+          {(selected.type === 'text' || selected.type === 'shape') && (
+            <span className="swatches">
+              {PALETTE.map((color) => (
+                <button
+                  key={color}
+                  type="button"
+                  aria-label={`Couleur ${color}`}
+                  className={selected.payload.color === color ? 'swatch active' : 'swatch'}
+                  style={{ background: color }}
+                  disabled={foreignProtected || selected.lockLevel !== 'none'}
+                  onClick={() => void patchAndReplace(selected.id, { payload: { color } })}
+                />
+              ))}
+            </span>
+          )}
+
+          {/* Verrous */}
+          {selected.lockLevel === 'none' && (
+            <>
+              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'simple' })}>
+                🔒 Verrouiller
+              </button>
+              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'protected' })}>
+                🛡 Protéger
+              </button>
+            </>
+          )}
+          {selected.lockLevel === 'simple' && (
+            <>
+              <span className="muted">🔒 verrou posé par {selected.lockedBy ?? '—'}</span>
+              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
+                Lever le verrou
+              </button>
+            </>
+          )}
+          {selected.lockLevel === 'protected' && !foreignProtected && (
+            <>
+              <span className="muted">🛡 protégé par {selected.lockedBy ?? pseudo}</span>
+              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
+                Retirer la protection
+              </button>
+            </>
+          )}
+
+          <button type="button" className="danger" disabled={foreignProtected} onClick={() => void deleteAndRemove(selected.id)}>
+            Supprimer
+          </button>
+        </div>
+      )}
+
+      {toast && (
+        <div className="toast error" role="status">
+          {toast}
+        </div>
+      )}
+
+      <div className="canvas-area">
+        <div
+          ref={containerRef}
+          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}`}
+          onPointerDown={onPointerDown}
+          onPointerMove={onPointerMove}
+          onPointerUp={endDrag}
+          onPointerCancel={endDrag}
+          onDoubleClick={onDoubleClickBackground}
+        >
+          <div ref={worldRef} className="world">
+            {elements.map((el) => (
+              <ElementView
+                key={el.id}
+                el={el}
+                selected={el.id === selectedId}
+                editing={el.id === editingId}
+                onPointerDown={(event) => onElementPointerDown(event, el)}
+                onPointerMove={onElementPointerMove}
+                onPointerUp={onElementPointerUp}
+                onStartEdit={() => {
+                  // Saisie directe : double-clic sur un texte libre (LCK-1 bloque sinon).
+                  if (el.lockLevel === 'none') setEditingId(el.id);
+                }}
+                commitText={(content) => void commitText(el.id, content)}
+              />
+            ))}
+          </div>
+        </div>
+
+        {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
+      </div>
+    </div>
+  );
+}
+
+/** Rendu d'un élément du board (texte enrichi, forme, image). */
+function ElementView({
+  el,
+  selected,
+  editing,
+  onPointerDown,
+  onPointerMove,
+  onPointerUp,
+  onStartEdit,
+  commitText,
+}: {
+  el: BoardElement;
+  selected: boolean;
+  editing: boolean;
+  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
+  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
+  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
+  onStartEdit: () => void;
+  commitText: (content: string) => void;
+}) {
+  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}`;
+
+  if (el.type === 'text') {
+    return (
       <div
-        ref={containerRef}
-        className={`canvas-container${dragging ? ' dragging' : ''}`}
+        className={base}
+        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
         onPointerDown={onPointerDown}
         onPointerMove={onPointerMove}
-        onPointerUp={endDrag}
-        onPointerCancel={endDrag}
+        onPointerUp={onPointerUp}
+        onDoubleClick={(event) => {
+          event.stopPropagation();
+          onStartEdit();
+        }}
       >
-        <div ref={worldRef} className="world" />
+        {editing ? (
+          <textarea
+            className="text-input"
+            defaultValue={String(el.payload.content ?? '')}
+            autoFocus
+            onBlur={(event) => commitText(event.currentTarget.value)}
+            onKeyDown={(event) => {
+              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
+              event.stopPropagation();
+            }}
+            ref={(node) => {
+              // Auto-hauteur : le cadre grandit avec le texte, en coordonnées monde.
+              if (node) {
+                node.style.height = 'auto';
+                node.style.height = `${node.scrollHeight}px`;
+              }
+            }}
+          />
+        ) : (
+          <span className="text-content">{String(el.payload.content ?? '')}</span>
+        )}
+        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
       </div>
+    );
+  }
+
+  if (el.type === 'shape') {
+    const shape = String(el.payload.shape ?? 'rectangle');
+    return (
+      <div
+        className={`${base} element-${shape}`}
+        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, background: String(el.payload.color ?? '#1f2328') }}
+        onPointerDown={onPointerDown}
+        onPointerMove={onPointerMove}
+        onPointerUp={onPointerUp}
+      >
+        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
+      </div>
+    );
+  }
+
+  // image
+  return (
+    <div
+      className={base}
+      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
+      onPointerDown={onPointerDown}
+      onPointerMove={onPointerMove}
+      onPointerUp={onPointerUp}
+    >
+      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
+      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
     </div>
   );
 }
\ No newline at end of file
