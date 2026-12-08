# Prompt de revue — Quick Lens (session autonome)

Tu es un relecteur de code indépendant, sans contexte préalable. Tu ne modifies aucun fichier et tu ne lances aucun sous-agent : tu relis et tu rends tes constats en texte dans ton message final.

## Ton prompt original (placeholders résolus par inlining — les fichiers pointés sont reproduits intégralement plus bas)

Read the plan below (the plan holding the acceptance criteria and intent), then its frontmatter `context:` file (inlined too). There are no agent instruction files (`AGENTS.md`, `CLAUDE.md`) at the repository root or in any touched directory — verified absent, so there are no extra rules beyond the plan. Then read the unified diff below — it is the change under review (greenfield: every file is new, everything lives under app/).

Report unmet requirements, invariants, OKR measurement checks, or acceptance criteria (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Return your findings as text in your final message.

================================================================
SECTION 1 — PLAN FILE: _bmad-output/plan-e01-espace-travail-et-comptes.md
================================================================
---
title: 'E01 — Espace de travail & premiers comptes'
type: feature
ticket: ''
created: '2026-12-08'
status: in-review
baseline_revision: '' # pas de dépôt git : greenfield, aucun commit de référence
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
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
- [ ] `app/package.json` -- init projet TypeScript (frontend + backend dans un mono-repo simple) -- socle unique déployable sur l'hébergement du demandeur
- [ ] `app/server/` -- API : comptes (création, login/logout avec session), boards (CRUD minimal liste/créer/ouvrir), stockage SQLite -- données détenues par l'outil, schéma prêt pour E03/E04 sans les implémenter
- [ ] `app/web/` -- SPA : pages inscription/connexion, accueil « mes boards », canvas vierge avec zoom molette au pointeur (25–400 %) et pan drag ; persistance de session au rechargement -- surface du PRD E01
- [ ] `app/server/tests/` -- tests des cas ACC-1 à 4, BRD-1 à 2 (API) ; test manuel documenté pour ZOM-1/PAN-1 -- preuve des edge cases de la matrice

**Acceptance Criteria:**
- CAP-1: WHEN un visiteur s'inscrit avec un pseudo libre et un mot de passe valide, THEN le système lui ouvre une session et affiche la liste vide de ses boards.
- OKR-2 (fondation): WHEN l'utilisateur crée puis rouvre un board, THEN le système affiche un canvas vierge navigable au zoom molette centré pointeur.

## Implementation Notes

## Plan Change Log

## Review Triage Log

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
SECTION 2 — FICHIER context: _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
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
SECTION 3 — DIFF UNIFIÉ SOUS REVUE (greenfield, tous les fichiers sont nouveaux sous app/)
================================================================
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
new file mode 100644
index 0000000..bc99962
--- /dev/null
+++ b/app/docs/manual-tests.md
@@ -0,0 +1,45 @@
+# Test manuel — ZOM-1 et PAN-1
+
+Preuve manuelle des gestes de navigation du canvas (E01). Les calculs sous-jacents
+(zoom centré pointeur, bornes 25 %–400 %, pan libre) sont couverts automatiquement
+par `web/tests/viewport.test.ts` ; ce document couvre le rendu réel dans un navigateur.
+
+## Prérequis
+
+```bash
+cd app
+npm install
+npm run build   # construit la SPA (dist/web)
+npm start       # sert API + SPA sur http://localhost:3000
+```
+
+## ZOM-1 — Zoom molette au pointeur
+
+1. Se connecter (ou créer un compte), créer un board « Nouveau board » → le canvas s'ouvre strictement vide.
+2. Poser le pointeur **au centre** de l'écran et tourner la molette vers le haut :
+   - le zoom augmente, centré sur le pointeur (le point du monde sous le curseur ne bouge pas) ;
+   - l'indicateur « Zoom N % » dans la barre du haut suit en direct.
+3. Tourner la molette très longtemps vers le haut : le zoom **s'arrête exactement à 400 %**, sans erreur, sans blocage.
+4. Pareil vers le bas jusqu'à l'arrêt : plancher exact à **25 %**.
+5. Zoomer puis déplacer le pointeur dans un coin de l'écran et refaire le zoom : il est toujours centré sur la nouvelle position du pointeur.
+
+## PAN-1 — Déplacement du canvas
+
+1. Cliquer-glisser n'importe où sur le fond du canvas : le plan se déplace latéralement et verticalement sans borne ;
+   - curseur `grab` au repos, `grabbing` pendant le glisser ;
+2. Trackpad : défilement à deux doigts = pan libre ; pincement (ou molette) = zoom.
+
+## Fluidité (rendu GPU, pas de re-layout)
+
+1. Dans les outils de développement → onglet Performance / Rendering, activer « Paint flashing » ou observer le layout :
+   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture du fond pointillé sont mises à jour ;
+2. Le zoom reste fluide (aucun saccadement lié au re-layout) aux bornes 25 % et 400 %.
+
+## Résultat attendu récapitulatif
+
+| Geste | Attendu |
+|---|---|
+| Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
+| Glisser-déposer fond | Pan libre latéral/vertical, curseur approprié (PAN-1) |
+| Trackpad | Défilement = pan, pincement = zoom |
+| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |
\ No newline at end of file
diff --git a/app/package.json b/app/package.json
new file mode 100644
index 0000000..f1fac2f
--- /dev/null
+++ b/app/package.json
@@ -0,0 +1,28 @@
+{
+  "name": "whiteboard-planning",
+  "version": "0.1.0",
+  "private": true,
+  "type": "module",
+  "description": "Whiteboard collaboratif de planning interne (E01 : espace de travail & comptes)",
+  "scripts": {
+    "typecheck": "tsc --noEmit",
+    "build": "npm run typecheck && node scripts/build-web.mjs",
+    "start": "tsx server/index.ts",
+    "test": "node --import tsx --test server/tests/*.test.ts web/tests/*.test.ts"
+  },
+  "dependencies": {
+    "bcryptjs": "^3.0.3",
+    "express": "^5.3.0",
+    "react": "^19.3.1",
+    "react-dom": "^19.3.1"
+  },
+  "devDependencies": {
+    "@types/express": "^5.0.6",
+    "@types/node": "^26.6.11",
+    "@types/react": "^19.3.3",
+    "@types/react-dom": "^19.3.0",
+    "esbuild": "^0.28.2",
+    "tsx": "^4.23.15",
+    "typescript": "^7.0.2"
+  }
+}
diff --git a/app/README.md b/app/README.md
new file mode 100644
index 0000000..d330a19
--- /dev/null
+++ b/app/README.md
@@ -0,0 +1,48 @@
+# Whiteboard planning — E01 Espace de travail & premiers comptes
+
+Première édition du PRD (E01) : comptes maison (pseudo + mot de passe hashé, sessions
+cookie httpOnly), création et liste de boards persistés (SQLite), canvas strictement
+vierge avec zoom molette centré pointeur (25 %–400 %) et pan au glisser.
+
+## Stack
+
+- **Serveur** : Node.js + TypeScript, Express, SQLite natif (`node:sqlite`, aucune dépendance native), mots de passe hashés bcryptjs — [app/server/](server)
+- **Web** : SPA React + TypeScript bundlée par esbuild — [app/web/](web)
+- Un seul service web : API et frontend servis ensemble par le même processus.
+
+## Démarrer
+
+```bash
+cd app
+npm install
+npm run build   # typecheck TypeScript complet + bundle de la SPA dans dist/web
+npm start       # http://localhost:3000 (API + SPA)
+```
+
+Configuration par variables d'environnement : `PORT` (défaut 3000), `DB_PATH`
+(défaut `data/app.db`).
+
+## Tests
+
+```bash
+cd app && npm test
+```
+
+- [server/tests/accounts.test.ts](server/tests/accounts.test.ts) — ACC-1 à ACC-4 (création de compte, connexion, identifiants invalides avec délai anti-force brute croissant après 5 échecs, déconnexion/reconnexion) ;
+- [server/tests/boards.test.ts](server/tests/boards.test.ts) — BRD-1 à BRD-2 (création depuis le vide, nom vide refusé, noms non uniques autorisés, liste avec nom+date, « introuvable » propre) ;
+- [web/tests/viewport.test.ts](web/tests/viewport.test.ts) — calculs ZOM-1/PAN-1 (bornes 25 %–400 %, zoom centré pointeur, pan libre).
+
+Le rendu navigateur des gestes de navigation est vérifié par le test manuel documenté :
+[docs/manual-tests.md](docs/manual-tests.md) (ZOM-1 / PAN-1).
+
+## Notes d'architecture (prêtes pour les éditions suivantes)
+
+- **E03 (temps réel)** : API stateful propre avec sessions en base — des WebSocket viendront s'y brancher sans refonte.
+- **E04 (historique/versions)** : le schéma SQLite laissera place à une table `versions` sans migration cassante ; chaque board est déjà identifié par un id interne stable.
+- Aucun élément n'est dessiné sur le canvas en E01 — la couche « monde » (`.world`, transformation GPU) est la surface d'accueil des éléments de E02.
+
+## Déploiement
+
+Hébergeur unique (demandeur) : `npm install && npm run build` puis démarrer avec
+`npx tsx server/index.ts` (ou tout runner TypeScript équivalent). Les données
+vivent dans `app/data/app.db`, détenues par l'outil — aucune donnée ne part chez un tiers.
\ No newline at end of file
diff --git a/app/scripts/build-web.mjs b/app/scripts/build-web.mjs
new file mode 100644
index 0000000..b627792
--- /dev/null
+++ b/app/scripts/build-web.mjs
@@ -0,0 +1,22 @@
+import { build } from 'esbuild';
+import fs from 'node:fs';
+import path from 'node:path';
+
+const root = process.cwd();
+
+await build({
+  entryPoints: [path.join(root, 'web/src/main.tsx')],
+  bundle: true,
+  minify: true,
+  sourcemap: false,
+  format: 'esm',
+  target: ['es2022'],
+  jsx: 'automatic',
+  define: { 'process.env.NODE_ENV': '"production"' },
+  outfile: path.join(root, 'dist/web/app.js'),
+  logLevel: 'info',
+});
+
+fs.mkdirSync(path.join(root, 'dist/web'), { recursive: true });
+fs.copyFileSync(path.join(root, 'web/index.html'), path.join(root, 'dist/web/index.html'));
+console.log('Build web : dist/web prêt.');
\ No newline at end of file
diff --git a/app/server/app.ts b/app/server/app.ts
new file mode 100644
index 0000000..8c03ed3
--- /dev/null
+++ b/app/server/app.ts
@@ -0,0 +1,255 @@
+import crypto from 'node:crypto';
+import express, { type NextFunction, type Request, type Response } from 'express';
+import bcrypt from 'bcryptjs';
+import type { DatabaseSync } from 'node:sqlite';
+import { findByPseudo, openDb, type BoardRow } from './db';
+import { LoginLockout } from './lockout';
+
+/** node:sqlite renvoie des lignes faiblement typées ; centralisé ici. */
+type Row<T> = Record<string, unknown> & T;
+
+export interface CreateAppOptions {
+  /** Chemin SQLite ; « :memory: » par défaut (tests). */
+  dbPath?: string;
+  /** Délai de base du verrou anti-force brute (ACC-3), en ms. */
+  lockoutBaseMs?: number;
+  /** Dossier servi en statique (SPA construite) s'il est fourni. */
+  staticDir?: string;
+}
+
+export interface SessionUser {
+  id: number;
+  pseudo: string;
+}
+
+const COOKIE_NAME = 'sid';
+const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
+const MIN_PASSWORD_LENGTH = 8; // ACC-1
+const MAX_PSEUDO_LENGTH = 64;
+
+function parseCookies(req: Request): Record<string, string> {
+  const header = req.headers.cookie;
+  if (!header) return {};
+  const out: Record<string, string> = {};
+  for (const part of header.split(';')) {
+    const idx = part.indexOf('=');
+    if (idx < 0) continue;
+    const key = part.slice(0, idx).trim();
+    const value = part.slice(idx + 1).trim();
+    try {
+      out[key] = decodeURIComponent(value);
+    } catch {
+      out[key] = value;
+    }
+  }
+  return out;
+}
+
+function publicUser(user: SessionUser) {
+  return { pseudo: user.pseudo };
+}
+
+function boardDto(row: BoardRow) {
+  return { id: row.id, name: row.name, createdAt: row.created_at.replace(' ', 'T') + 'Z' };
+}
+
+export function createApp(options: CreateAppOptions = {}) {
+  const app = express();
+  const db: DatabaseSync = openDb(options.dbPath ?? ':memory:');
+  const lockout = new LoginLockout({ baseMs: options.lockoutBaseMs });
+
+  app.use(express.json());
+
+  // ---------- Sessions (cookies httpOnly — pas de JWT en localStorage) ----------
+
+  function createSessionCookie(res: Response, userId: number): void {
+    const token = crypto.randomBytes(32).toString('hex');
+    db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
+    res.setHeader(
+      'Set-Cookie',
+      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}`,
+    );
+  }
+
+  function getSessionUser(req: Request): SessionUser | null {
+    const token = parseCookies(req)[COOKIE_NAME];
+    if (!token) return null;
+    const row = db
+      .prepare(
+        `SELECT u.id, u.pseudo FROM sessions s JOIN users u ON u.id = s.user_id
+         WHERE s.token = ? AND s.expires_at > datetime('now')`,
+      )
+      .get(token) as SessionUser | undefined;
+    return row ?? null;
+  }
+
+  function requireAuth(req: Request, res: Response): SessionUser | null {
+    const user = getSessionUser(req);
+    if (!user) {
+      res.status(401).json({ error: 'Non authentifié.' });
+      return null;
+    }
+    return user;
+  }
+
+  // ---------- Comptes (ACC-1 à ACC-4) ----------
+
+  app.post('/api/register', (req, res) => {
+    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
+    const password = typeof req.body?.password === 'string' ? req.body.password : '';
+
+    if (!pseudo || pseudo.length > MAX_PSEUDO_LENGTH) {
+      res.status(400).json({ error: 'Le pseudo est requis.' });
+      return;
+    }
+    if (password.length < MIN_PASSWORD_LENGTH) {
+      // ACC-1 : refus explicite, aucun compte créé.
+      res.status(400).json({ error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.` });
+      return;
+    }
+
+    const passwordHash = bcrypt.hashSync(password, 10);
+    let userId: number;
+    try {
+      const result = db.prepare('INSERT INTO users (pseudo, password_hash) VALUES (?, ?)').run(pseudo, passwordHash);
+      userId = Number(result.lastInsertRowid);
+    } catch (err) {
+      if (String(err).includes('UNIQUE')) {
+        // ACC-1 : pseudo déjà pris → refus, aucun compte créé.
+        res.status(409).json({ error: 'Ce pseudo est déjà pris.' });
+        return;
+      }
+      throw err;
+    }
+
+    createSessionCookie(res, userId);
+    res.status(201).json({ user: { pseudo } });
+  });
+
+  app.post('/api/login', (req, res) => {
+    const pseudo = typeof req.body?.pseudo === 'string' ? req.body.pseudo.trim() : '';
+    const password = typeof req.body?.password === 'string' ? req.body.password : '';
+    if (!pseudo || !password) {
+      res.status(401).json({ error: 'Identifiants invalides.' });
+      return;
+    }
+
+    // Clé pseudo+IP pour le délai anti-force brute croissant (ACC-3).
+    const key = `${pseudo.toLowerCase()}|${req.ip ?? 'unknown'}`;
+    if (lockout.isLocked(key)) {
+      res.setHeader('Retry-After', String(lockout.retryAfterSeconds(key)));
+      res.status(429).json({ error: 'Trop de tentatives. Réessayez plus tard.' });
+      return;
+    }
+
+    const user = findByPseudo(db, pseudo);
+    const valid = user !== undefined && bcrypt.compareSync(password, user.password_hash);
+    if (!valid) {
+      // ACC-3 : message générique — n'indique pas lequel des deux identifiants est faux.
+      lockout.recordFailure(key);
+      res.status(401).json({ error: 'Identifiants invalides.' });
+      return;
+    }
+
+    lockout.reset(key);
+    createSessionCookie(res, user.id);
+    res.json({ user: { pseudo: user.pseudo } });
+  });
+
+  app.post('/api/logout', (req, res) => {
+    const token = parseCookies(req)[COOKIE_NAME];
+    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
+    res.setHeader(
+      'Set-Cookie',
+      `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
+    );
+    res.status(204).end();
+  });
+
+  app.get('/api/me', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    res.json({ user: publicUser(user) });
+  });
+
+  // ---------- Boards (BRD-1, BRD-2) ----------
+
+  app.get('/api/boards', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    const rows = db
+      .prepare(
+        'SELECT * FROM boards WHERE user_id = ? ORDER BY datetime(created_at) DESC, id ASC',
+      )
+      .all(user.id) as unknown as Row<BoardRow>[];
+    res.json({ boards: rows.map(boardDto) });
+  });
+
+  app.post('/api/boards', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
+    // BRD-1 : nom vide refusé ; noms non uniques autorisés (id interne distinct).
+    if (!name || name.length > 200) {
+      res.status(400).json({ error: 'Le nom du board est requis.' });
+      return;
+    }
+    const id = crypto.randomUUID();
+    db.prepare('INSERT INTO boards (id, user_id, name) VALUES (?, ?, ?)').run(id, user.id, name);
+    const row = db.prepare('SELECT * FROM boards WHERE id = ?').get(id) as unknown as Row<BoardRow>;
+    res.status(201).json({ board: boardDto(row) });
+  });
+
+  app.get('/api/boards/:id', (req, res) => {
+    const user = requireAuth(req, res);
+    if (!user) return;
+    // BRD-2 : board inexistant ou d'un autre compte → « introuvable », sans fuite.
+    const row = db
+      .prepare('SELECT * FROM boards WHERE id = ? AND user_id = ?')
+      .get(req.params.id, user.id) as unknown as Row<BoardRow> | undefined;
+    if (!row) {
+      res.status(404).json({ error: 'Board introuvable.' });
+      return;
+    }
+    res.json({ board: boardDto(row) });
+  });
+
+  // ---------- SPA construite (servie par le même processus) ----------
+
+  if (options.staticDir) {
+    app.use(express.static(options.staticDir));
+    app.use((req, res, next) => {
+      if (req.method === 'GET' && !req.path.startsWith('/api/') && req.path !== '/api') {
+        const indexPath = `${options.staticDir}/index.html`;
+        // Fallback de routage côté client ; renvoie 404 JSON si la SPA n'est pas construite.
+        return res.sendFile(indexPath, (err) => {
+          if (err) next();
+        });
+      }
+      next();
+    });
+  }
+
+  app.use((req, res) => {
+    if (req.path.startsWith('/api')) {
+      res.status(404).json({ error: 'Route API inconnue.' });
+      return;
+    }
+    res.status(404).send('Introuvable.');
+  });
+
+  // Erreurs (parsing JSON, etc.) → réponse JSON propre.
+  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
+    if (res.headersSent) {
+      next(err);
+      return;
+    }
+    const message =
+      err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed'
+        ? 'Corps JSON invalide.'
+        : 'Erreur serveur.';
+    res.status(500).json({ error: message });
+  });
+
+  return app;
+}
\ No newline at end of file
diff --git a/app/server/db.ts b/app/server/db.ts
new file mode 100644
index 0000000..55598fa
--- /dev/null
+++ b/app/server/db.ts
@@ -0,0 +1,72 @@
+import fs from 'node:fs';
+import path from 'node:path';
+import { DatabaseSync } from 'node:sqlite';
+
+export interface UserRow {
+  id: number;
+  pseudo: string;
+  password_hash: string;
+  created_at: string;
+}
+
+export interface BoardRow {
+  id: string;
+  user_id: number;
+  name: string;
+  created_at: string;
+}
+
+/**
+ * E01 — comptes, sessions, boards.
+ *
+ * Le schéma est gardé simple et prêt pour les éditions futures sans rien
+ * implémenter ici :
+ * - E03 (temps réel) s'y branchera via des WebSocket sur ce socle stateful
+ *   propre (sessions déjà en base) + une future table `elements` ;
+ * - E04 (historique/versions) ajoutera une table
+ *   `versions(id, board_id, snapshot, created_at)` sans migration cassante.
+ */
+const SCHEMA = `
+CREATE TABLE IF NOT EXISTS users (
+  id INTEGER PRIMARY KEY AUTOINCREMENT,
+  pseudo TEXT NOT NULL,
+  password_hash TEXT NOT NULL,
+  created_at TEXT NOT NULL DEFAULT (datetime('now'))
+);
+
+-- Pseudo unique sans tenir compte de la casse.
+CREATE UNIQUE INDEX IF NOT EXISTS idx_users_pseudo_nocase ON users(pseudo COLLATE NOCASE);
+
+CREATE TABLE IF NOT EXISTS sessions (
+  token TEXT PRIMARY KEY,
+  user_id INTEGER NOT NULL REFERENCES users(id),
+  expires_at TEXT NOT NULL DEFAULT (datetime('now', '+30 days'))
+);
+
+CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
+
+CREATE TABLE IF NOT EXISTS boards (
+  id TEXT PRIMARY KEY,
+  user_id INTEGER NOT NULL REFERENCES users(id),
+  name TEXT NOT NULL,
+  created_at TEXT NOT NULL DEFAULT (datetime('now'))
+);
+
+-- Noms non uniques autorisés (BRD-1) : l'identifiant interne est distinct.
+CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id);
+`;
+
+export function openDb(dbPath: string): DatabaseSync {
+  if (dbPath !== ':memory:') {
+    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
+  }
+  const db = new DatabaseSync(dbPath);
+  db.exec(SCHEMA);
+  return db;
+}
+
+export function findByPseudo(db: DatabaseSync, pseudo: string): UserRow | undefined {
+  return db
+    .prepare('SELECT * FROM users WHERE pseudo = ? COLLATE NOCASE')
+    .get(pseudo) as UserRow | undefined;
+}
\ No newline at end of file
diff --git a/app/server/index.ts b/app/server/index.ts
new file mode 100644
index 0000000..0703078
--- /dev/null
+++ b/app/server/index.ts
@@ -0,0 +1,16 @@
+import path from 'node:path';
+import { fileURLToPath } from 'node:url';
+import { createApp } from './app';
+
+const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
+const PORT = Number(process.env.PORT ?? 3000);
+
+const app = createApp({
+  dbPath: process.env.DB_PATH ?? path.join(root, 'data', 'app.db'),
+  staticDir: path.join(root, 'dist', 'web'),
+});
+
+app.listen(PORT, () => {
+  console.log(`Whiteboard planning démarré sur http://localhost:${PORT}`);
+  console.log('Construire la SPA au préalable : npm run build');
+});
\ No newline at end of file
diff --git a/app/server/lockout.ts b/app/server/lockout.ts
new file mode 100644
index 0000000..1b63285
--- /dev/null
+++ b/app/server/lockout.ts
@@ -0,0 +1,52 @@
+export interface LoginLockoutOptions {
+  /** Délai de base (ms) appliqué après le seuil d'échecs ; croît ensuite. */
+  baseMs?: number;
+  /** Nombre d'échecs consécutifs avant verrouillage. */
+  maxFailures?: number;
+}
+
+interface Entry {
+  count: number;
+  lockedUntil: number;
+}
+
+/**
+ * ACC-3 — délai anti-force brute croissant : après `maxFailures` échecs de
+ * connexion consécutifs (clé pseudo+IP), chaque nouvelle tentative est refusée
+ * tant que le verrou dure ; la durée du verrou croît avec les échecs suivants.
+ */
+export class LoginLockout {
+  private entries = new Map<string, Entry>();
+  private readonly baseMs: number;
+  private readonly maxFailures: number;
+
+  constructor(options: LoginLockoutOptions = {}) {
+    this.baseMs = options.baseMs ?? 60_000;
+    this.maxFailures = options.maxFailures ?? 5;
+  }
+
+  isLocked(key: string): boolean {
+    return (this.entries.get(key)?.lockedUntil ?? 0) > Date.now();
+  }
+
+  retryAfterSeconds(key: string): number {
+    const until = this.entries.get(key)?.lockedUntil ?? 0;
+    return Math.max(1, Math.ceil((until - Date.now()) / 1000));
+  }
+
+  /** Enregistre un échec ; renvoie true si le verrou est désormais actif. */
+  recordFailure(key: string): boolean {
+    const entry = this.entries.get(key) ?? { count: 0, lockedUntil: 0 };
+    entry.count += 1;
+    if (entry.count >= this.maxFailures) {
+      // Délai croissant : base * (nb échecs au-delà du seuil).
+      entry.lockedUntil = Date.now() + this.baseMs * (entry.count - this.maxFailures + 1);
+    }
+    this.entries.set(key, entry);
+    return entry.lockedUntil > Date.now();
+  }
+
+  reset(key: string): void {
+    this.entries.delete(key);
+  }
+}
\ No newline at end of file
diff --git a/app/server/tests/accounts.test.ts b/app/server/tests/accounts.test.ts
new file mode 100644
index 0000000..3d0a36d
--- /dev/null
+++ b/app/server/tests/accounts.test.ts
@@ -0,0 +1,137 @@
+import assert from 'node:assert/strict';
+import { after, before, describe, it } from 'node:test';
+import { newClient, startTestServer, type TestServer } from './helpers';
+
+/**
+ * Cas de la matrice : ACC-1 à ACC-4 (comptes et sessions).
+ */
+describe('Comptes — ACC-1 à ACC-4', () => {
+  let server: TestServer;
+
+  before(async () => {
+    // Verrou anti-force brute rapide pour tester le délai croissant sans attendre.
+    server = await startTestServer(100);
+  });
+
+  after(async () => {
+    await server.close();
+  });
+
+  it('ACC-1 : création de compte ouvre une session et accès à la liste vide de boards', async () => {
+    const client = newClient(server.baseURL);
+    const res = await client.register('alice', 'motdepassevalide');
+    assert.equal(res.status, 201);
+    assert.deepEqual(res.body.user, { pseudo: 'alice' });
+
+    // Session ouverte immédiatement (pas d'étape login) — cookie httpOnly.
+    const me = await client.me();
+    assert.equal(me.status, 200);
+    assert.deepEqual(me.body.user, { pseudo: 'alice' });
+
+    // Accès à l'accueil : liste des boards vide juste après l'inscription (CAP-1).
+    const boards = await client.boards();
+    assert.equal(boards.status, 200);
+    assert.deepEqual(boards.body.boards, []);
+  });
+
+  it('ACC-1 : pseudo déjà pris → refus explicite, aucun compte créé', async () => {
+    const client = newClient(server.baseURL);
+    const res = await client.register('ALICE', 'un-autre-mot-de-passe');
+    assert.equal(res.status, 409); // unicité sans casse (index NOCASE)
+    assert.match(res.body.error, /déjà pris/);
+
+    // Aucun compte créé : l'original se reconnecte toujours avec son mot de passe.
+    const original = newClient(server.baseURL);
+    const login = await original.login('alice', 'motdepassevalide');
+    assert.equal(login.status, 200);
+  });
+
+  it('ACC-1 : mot de passe trop court (< 8 caractères) → refus explicite', async () => {
+    const client = newClient(server.baseURL);
+    const res = await client.register('bob', 'court');
+    assert.equal(res.status, 400);
+    assert.match(res.body.error, /au moins 8 caractères/);
+
+    // Aucun compte créé : login impossible.
+    const login = await newClient(server.baseURL).login('bob', 'court');
+    assert.equal(login.status, 401);
+  });
+
+  it('ACC-2 : connexion réussie ouvre une session et affiche la liste des boards', async () => {
+    const creator = newClient(server.baseURL);
+    await creator.register('carole', 'motdepassevalide');
+    await creator.createBoard('Board de carole');
+
+    const client = newClient(server.baseURL);
+    const res = await client.login('carole', 'motdepassevalide');
+    assert.equal(res.status, 200);
+    assert.deepEqual(res.body.user, { pseudo: 'carole' });
+
+    const boards = await client.boards();
+    assert.equal(boards.status, 200);
+    assert.equal(boards.body.boards.length, 1);
+    assert.equal(boards.body.boards[0].name, 'Board de carole');
+  });
+
+  it('ACC-3 : identifiants invalides → message générique, sans indiquer lequel est faux', async () => {
+    const existing = newClient(server.baseURL);
+    await existing.register('dave', 'motdepassevalide');
+
+    // Mauvais mot de passe sur un pseudo existant vs pseudo inconnu : mêmes statut/message.
+    const wrongPassword = await newClient(server.baseURL).login('dave', 'mauvais-mot-de-passe');
+    const unknownUser = await newClient(server.baseURL).login('pseudo-inexistant-xyz', 'motdepassevalide');
+    assert.equal(wrongPassword.status, 401);
+    assert.equal(unknownUser.status, wrongPassword.status);
+    assert.equal(unknownUser.body.error, wrongPassword.body.error); // message générique unique
+  });
+
+  it('ACC-3 : après 5 échecs consécutifs, délai anti-force brute croissant', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('eve', 'motdepassevalide');
+
+    for (let i = 0; i < 5; i += 1) {
+      const res = await client.login('eve', 'tenter-beaucoup');
+      assert.equal(res.status, 401);
+    }
+
+    // La 6e tentative pendant le verrou est refusée avec délai annoncé (Retry-After).
+    const blocked = await newClient(server.baseURL).login('eve', 'motdepassevalide');
+    assert.equal(blocked.status, 429);
+    assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
+
+    // Après expiration du verrou (base ms réduite dans le test), la connexion fonctionne.
+    await new Promise((resolve) => setTimeout(resolve, 250));
+    const success = await newClient(server.baseURL).login('eve', 'motdepassevalide');
+    assert.equal(success.status, 200);
+  });
+
+  it('ACC-4 : déconnexion puis reconnexion rouvre la session avec les mêmes boards', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('frank', 'motdepassevalide');
+    const created = await client.createBoard('Planning semaine 1');
+    assert.equal(created.status, 201);
+
+    // Déconnexion.
+    const logout = await client.logout();
+    assert.equal(logout.status, 204);
+
+    // Session fermée : accès refusé proprement.
+    const meAfterLogout = await client.me();
+    assert.equal(meAfterLogout.status, 401);
+
+    // Reconnexion : mêmes boards visibles (persistés).
+    const again = newClient(server.baseURL);
+    const login = await again.login('frank', 'motdepassevalide');
+    assert.equal(login.status, 200);
+    const boards = await again.boards();
+    assert.equal(boards.body.boards.length, 1);
+    assert.equal(boards.body.boards[0].name, 'Planning semaine 1');
+  });
+
+  it('routes boards protégées : visiteur non authentifié → 401', async () => {
+    const anonymous = newClient(server.baseURL);
+    for (const res of [await anonymous.boards(), await anonymous.createBoard('x'), await anonymous.me()]) {
+      assert.equal(res.status, 401);
+    }
+  });
+});
\ No newline at end of file
diff --git a/app/server/tests/boards.test.ts b/app/server/tests/boards.test.ts
new file mode 100644
index 0000000..88cdac0
--- /dev/null
+++ b/app/server/tests/boards.test.ts
@@ -0,0 +1,93 @@
+import assert from 'node:assert/strict';
+import { after, before, describe, it } from 'node:test';
+import { newClient, startTestServer, type TestServer } from './helpers';
+
+/**
+ * Cas de la matrice : BRD-1 à BRD-2 (boards).
+ */
+describe('Boards — BRD-1 et BRD-2', () => {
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
+  it('BRD-1 : création d\'un board à partir du vide, puis ouverture', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('gina', 'motdepassevalide');
+
+    const created = await client.createBoard('Semaine 42');
+    assert.equal(created.status, 201);
+    assert.ok(created.body.board.id, 'identifiant interne présent');
+    assert.equal(created.body.board.name, 'Semaine 42');
+    assert.ok(created.body.board.createdAt, 'date de création présente');
+
+    // Le board persisté s'ouvre et se relit (canvas strictement vide : aucun élément).
+    const fetched = await client.getBoard(created.body.board.id);
+    assert.equal(fetched.status, 200);
+    assert.deepEqual(fetched.body.board, created.body.board);
+  });
+
+  it('BRD-1 : nom vide refusé', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('hugo', 'motdepassevalide');
+    for (const name of ['', '   ']) {
+      const res = await client.createBoard(name);
+      assert.equal(res.status, 400);
+      assert.match(res.body.error, /nom du board est requis/i);
+    }
+  });
+
+  it('BRD-1 : nom non unique autorisé — identifiant interne distinct', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('ike', 'motdepassevalide');
+    const first = await client.createBoard('Doublon');
+    const second = await client.createBoard('Doublon');
+    assert.equal(first.status, 201);
+    assert.equal(second.status, 201);
+    assert.notEqual(first.body.board.id, second.body.board.id);
+  });
+
+  it('BRD-2 : liste des boards avec nom et date', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('jane', 'motdepassevalide');
+    await client.createBoard('Grid équipe A');
+    await client.createBoard('Atelier du point');
+
+    const list = await client.boards();
+    assert.equal(list.status, 200);
+    assert.equal(list.body.boards.length, 2);
+    for (const board of list.body.boards) {
+      assert.ok(typeof board.id === 'string' && board.id.length > 0);
+      assert.ok(typeof board.name === 'string' && board.name.length > 0);
+      assert.ok(!Number.isNaN(Date.parse(board.createdAt)), 'date parseable');
+    }
+  });
+
+  it('BRD-2 : board inexistant → « introuvable » proprement', async () => {
+    const client = newClient(server.baseURL);
+    await client.register('kate', 'motdepassevalide');
+    const res = await client.getBoard('id-qui-n-existe-pas');
+    assert.equal(res.status, 404);
+    assert.match(res.body.error, /introuvable/i);
+  });
+
+  it('BRD-2 : le board d\'un autre compte est introuvable (pas de fuite)', async () => {
+    const owner = newClient(server.baseURL);
+    await owner.register('leo', 'motdepassevalide');
+    const created = await owner.createBoard('Privé de leo');
+
+    const other = newClient(server.baseURL);
+    await other.register('mia', 'motdepassevalide');
+    const res = await other.getBoard(created.body.board.id);
+    assert.equal(res.status, 404);
+
+    // Et il n'apparaît pas dans la liste de l'autre compte.
+    const list = await other.boards();
+    assert.deepEqual(list.body.boards, []);
+  });
+});
\ No newline at end of file
diff --git a/app/server/tests/helpers.ts b/app/server/tests/helpers.ts
new file mode 100644
index 0000000..b2cc478
--- /dev/null
+++ b/app/server/tests/helpers.ts
@@ -0,0 +1,93 @@
+import fs from 'node:fs';
+import http from 'node:http';
+import os from 'node:os';
+import path from 'node:path';
+import { once } from 'node:events';
+import type { AddressInfo } from 'node:net';
+import { createApp } from '../app';
+
+export interface TestServer {
+  baseURL: string;
+  close: () => Promise<void>;
+}
+
+/** Démarre l'app sur un port éphémère avec une base SQLite temporaire dédiée. */
+export async function startTestServer(lockoutBaseMs = 60_000): Promise<TestServer> {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whiteboard-test-'));
+  const app = createApp({ dbPath: path.join(dir, 'test.db'), lockoutBaseMs });
+  const server = http.createServer(app);
+  server.listen(0, '127.0.0.1');
+  await once(server, 'listening');
+  const { port } = server.address() as AddressInfo;
+  return {
+    baseURL: `http://127.0.0.1:${port}`,
+    close: () =>
+      new Promise((resolve) => {
+        server.close(() => resolve());
+      }),
+  };
+}
+
+export interface Response {
+  status: number;
+  body: any;
+  headers: Headers;
+}
+
+/** Petit client HTTP avec gestion du cookie de session (jar simplifié). */
+export class Client {
+  private cookie: string | null = null;
+
+  constructor(private baseURL: string) {}
+
+  async request(method: string, path: string, body?: unknown): Promise<Response> {
+    const res = await fetch(`${this.baseURL}/api${path}`, {
+      method,
+      headers: {
+        'Content-Type': 'application/json',
+        ...(this.cookie ? { Cookie: this.cookie } : {}),
+      },
+      body: body === undefined ? undefined : JSON.stringify(body),
+    });
+    const setCookie = res.headers.getSetCookie?.() ?? [];
+    for (const header of setCookie) {
+      const pair = header.split(';')[0];
+      this.cookie = pair.startsWith('sid=') && !pair.endsWith('=') ? pair : null;
+      if (!this.cookie && pair === 'sid=' && header.includes('Max-Age=0')) break;
+    }
+    const payload = res.status === 204 ? null : await res.json().catch(() => null);
+    return { status: res.status, body: payload, headers: res.headers };
+  }
+
+  register(pseudo: string, password: string) {
+    return this.request('POST', '/register', { pseudo, password });
+  }
+
+  login(pseudo: string, password: string) {
+    return this.request('POST', '/login', { pseudo, password });
+  }
+
+  logout() {
+    return this.request('POST', '/logout');
+  }
+
+  me() {
+    return this.request('GET', '/me');
+  }
+
+  boards() {
+    return this.request('GET', '/boards');
+  }
+
+  createBoard(name: string) {
+    return this.request('POST', '/boards', { name });
+  }
+
+  getBoard(id: string) {
+    return this.request('GET', `/boards/${id}`);
+  }
+}
+
+export function newClient(baseURL: string): Client {
+  return new Client(baseURL);
+}
\ No newline at end of file
diff --git a/app/tsconfig.json b/app/tsconfig.json
new file mode 100644
index 0000000..77f8313
--- /dev/null
+++ b/app/tsconfig.json
@@ -0,0 +1,16 @@
+{
+  "compilerOptions": {
+    "target": "ES2022",
+    "lib": ["ES2023", "DOM", "DOM.Iterable"],
+    "module": "ESNext",
+    "moduleResolution": "Bundler",
+    "jsx": "react-jsx",
+    "strict": true,
+    "noEmit": true,
+    "skipLibCheck": true,
+    "isolatedModules": true,
+    "forceConsistentCasingInFileNames": true,
+    "types": ["node"]
+  },
+  "include": ["server", "web/src", "web/tests"]
+}
\ No newline at end of file
diff --git a/app/web/index.html b/app/web/index.html
new file mode 100644
index 0000000..6c392dc
--- /dev/null
+++ b/app/web/index.html
@@ -0,0 +1,13 @@
+<!doctype html>
+<html lang="fr">
+  <head>
+    <meta charset="utf-8" />
+    <meta name="viewport" content="width=device-width, initial-scale=1" />
+    <title>Whiteboard planning</title>
+    <link rel="stylesheet" href="/app.css" />
+  </head>
+  <body>
+    <div id="root"></div>
+    <script type="module" src="/app.js"></script>
+  </body>
+</html>
\ No newline at end of file
diff --git a/app/web/src/api.ts b/app/web/src/api.ts
new file mode 100644
index 0000000..9eda359
--- /dev/null
+++ b/app/web/src/api.ts
@@ -0,0 +1,72 @@
+export interface Board {
+  id: string;
+  name: string;
+  createdAt: string;
+}
+
+export class ApiError extends Error {
+  constructor(readonly status: number, message: string) {
+    super(message);
+    this.name = 'ApiError';
+  }
+}
+
+async function request<T>(path: string, init?: RequestInit): Promise<T> {
+  const res = await fetch(`/api${path}`, {
+    credentials: 'same-origin',
+    ...init,
+    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
+  });
+  if (res.status === 204) return undefined as T;
+  const data = await res.json().catch(() => null);
+  if (!res.ok) {
+    const message =
+      data && typeof (data as { error?: unknown }).error === 'string'
+        ? (data as { error: string }).error
+        : 'Erreur inattendue.';
+    throw new ApiError(res.status, message);
+  }
+  return data as T;
+}
+
+export const api = {
+  register(pseudo: string, password: string) {
+    return request<{ user: { pseudo: string } }>('/register', {
+      method: 'POST',
+      body: JSON.stringify({ pseudo, password }),
+    });
+  },
+  login(pseudo: string, password: string) {
+    return request<{ user: { pseudo: string } }>('/login', {
+      method: 'POST',
+      body: JSON.stringify({ pseudo, password }),
+    });
+  },
+  logout() {
+    return request<void>('/logout', { method: 'POST' });
+  },
+  /** Session au rechargement : null si pas connecté. */
+  async me(): Promise<{ pseudo: string } | null> {
+    try {
+      const res = await request<{ user: { pseudo: string } }>('/me');
+      return res.user;
+    } catch (err) {
+      if (err instanceof ApiError && err.status === 401) return null;
+      throw err;
+    }
+  },
+  async listBoards(): Promise<Board[]> {
+    const res = await request<{ boards: Board[] }>('/boards');
+    return res.boards;
+  },
+  async createBoard(name: string): Promise<Board> {
+    const res = await request<{ board: Board }>('/boards', {
+      method: 'POST',
+      body: JSON.stringify({ name }),
+    });
+    return res.board;
+  },
+  getBoard(id: string) {
+    return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
+  },
+};
\ No newline at end of file
diff --git a/app/web/src/App.tsx b/app/web/src/App.tsx
new file mode 100644
index 0000000..08a7824
--- /dev/null
+++ b/app/web/src/App.tsx
@@ -0,0 +1,56 @@
+import { useEffect, useState } from 'react';
+import { api } from './api';
+import { AuthView } from './views/AuthView';
+import { HomeView } from './views/HomeView';
+import { CanvasBoard } from './views/CanvasBoard';
+
+const BOARD_ROUTE = /^#\/board\/(.+)$/;
+
+export function App() {
+  const [pseudo, setPseudo] = useState<string | null>(null);
+  const [ready, setReady] = useState(false);
+  const [hash, setHash] = useState(window.location.hash);
+
+  useEffect(() => {
+    // Persistance de session au rechargement (cookie httpOnly).
+    api
+      .me()
+      .then((user) => setPseudo(user?.pseudo ?? null))
+      .catch(() => setPseudo(null))
+      .finally(() => setReady(true));
+    const onHashChange = () => setHash(window.location.hash);
+    window.addEventListener('hashchange', onHashChange);
+    return () => window.removeEventListener('hashchange', onHashChange);
+  }, []);
+
+  if (!ready) {
+    return <div className="screen centered">Chargement…</div>;
+  }
+
+  const boardMatch = BOARD_ROUTE.exec(hash);
+
+  if (!pseudo) {
+    return (
+      <AuthView
+        onAuthenticated={(p) => {
+          setPseudo(p);
+        }}
+      />
+    );
+  }
+
+  if (boardMatch) {
+    const boardId = decodeURIComponent(boardMatch[1]);
+    return <CanvasBoard key={boardId} boardId={boardId} onBack={() => { window.location.hash = ''; }} />;
+  }
+
+  return (
+    <HomeView
+      pseudo={pseudo}
+      onLogout={async () => {
+        await api.logout().catch(() => undefined);
+        setPseudo(null);
+      }}
+    />
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/env.d.ts b/app/web/src/env.d.ts
new file mode 100644
index 0000000..066850b
--- /dev/null
+++ b/app/web/src/env.d.ts
@@ -0,0 +1,2 @@
+// Déclarations pour les imports à effets (CSS) côté bundler esbuild.
+declare module '*.css';
\ No newline at end of file
diff --git a/app/web/src/main.tsx b/app/web/src/main.tsx
new file mode 100644
index 0000000..35b6540
--- /dev/null
+++ b/app/web/src/main.tsx
@@ -0,0 +1,12 @@
+import { StrictMode } from 'react';
+import { createRoot } from 'react-dom/client';
+import { App } from './App';
+import './styles.css';
+
+const container = document.getElementById('root');
+if (!container) throw new Error('#root introuvable');
+createRoot(container).render(
+  <StrictMode>
+    <App />
+  </StrictMode>,
+);
\ No newline at end of file
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
new file mode 100644
index 0000000..afcbbc0
--- /dev/null
+++ b/app/web/src/styles.css
@@ -0,0 +1,220 @@
+* {
+  box-sizing: border-box;
+}
+
+html,
+body,
+#root {
+  height: 100%;
+  margin: 0;
+}
+
+body {
+  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
+  color: #0f172a;
+  background: #f1f5f9;
+}
+
+.screen {
+  min-height: 100%;
+  display: flex;
+  flex-direction: column;
+}
+
+.centered {
+  align-items: center;
+  justify-content: center;
+  padding: 24px;
+}
+
+.muted {
+  color: #64748b;
+}
+
+.error {
+  color: #b91c1c;
+  background: #fee2e2;
+  border-radius: 8px;
+  padding: 8px 12px;
+  margin: 0;
+}
+
+.card {
+  background: #fff;
+  border: 1px solid #e2e8f0;
+  border-radius: 12px;
+  padding: 24px;
+  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
+}
+
+.auth-card {
+  width: 100%;
+  max-width: 380px;
+  display: flex;
+  flex-direction: column;
+  gap: 14px;
+}
+
+.auth-card h1 {
+  margin: 0;
+  font-size: 1.4rem;
+}
+
+.tabs {
+  display: flex;
+  gap: 6px;
+}
+
+.tab {
+  flex: 1;
+  padding: 8px;
+  border: 1px solid #cbd5e1;
+  background: #f8fafc;
+  border-radius: 8px;
+  cursor: pointer;
+}
+
+.tab.active {
+  background: #0f172a;
+  color: #fff;
+  border-color: #0f172a;
+}
+
+label {
+  display: flex;
+  flex-direction: column;
+  gap: 4px;
+  font-size: 0.9rem;
+}
+
+input {
+  padding: 10px 12px;
+  border: 1px solid #cbd5e1;
+  border-radius: 8px;
+  font-size: 1rem;
+}
+
+button {
+  font: inherit;
+  cursor: pointer;
+}
+
+.primary {
+  background: #0f172a;
+  color: #fff;
+  border: none;
+  border-radius: 8px;
+  padding: 10px 16px;
+}
+
+.primary:hover {
+  background: #1e293b;
+}
+
+button:not(.primary):not(.tab) {
+  background: #fff;
+  border: 1px solid #cbd5e1;
+  border-radius: 8px;
+  padding: 6px 12px;
+}
+
+.topbar {
+  display: flex;
+  align-items: center;
+  gap: 12px;
+  padding: 10px 16px;
+  background: #fff;
+  border-bottom: 1px solid #e2e8f0;
+}
+
+.topbar > :last-child {
+  margin-left: auto;
+}
+
+.home-main {
+  max-width: 720px;
+  width: 100%;
+  margin: 0 auto;
+  padding: 24px 16px;
+  display: flex;
+  flex-direction: column;
+  gap: 16px;
+}
+
+.new-board {
+  display: flex;
+  gap: 8px;
+}
+
+.new-board input {
+  flex: 1;
+}
+
+.empty {
+  padding: 24px;
+  text-align: center;
+}
+
+.board-list {
+  list-style: none;
+  margin: 0;
+  padding: 0;
+  display: flex;
+  flex-direction: column;
+  gap: 8px;
+}
+
+.board-list li {
+  background: #fff;
+  border: 1px solid #e2e8f0;
+  border-radius: 10px;
+  padding: 14px 16px;
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px;
+}
+
+.board-list a {
+  color: #0f172a;
+  font-weight: 600;
+  text-decoration: none;
+}
+
+.board-list a:hover {
+  text-decoration: underline;
+}
+
+.canvas-page {
+  height: 100%;
+  display: flex;
+  flex-direction: column;
+}
+
+.canvas-container {
+  flex: 1;
+  position: relative;
+  overflow: hidden;
+  background-color: #f8fafc;
+  /* Monde infini : fond pointillé dont la position et l'échelle suivent zoom/pan.
+     Mise à jour par peinture uniquement — aucun re-layout (ZOM-1). */
+  background-image: radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px);
+  background-size: 28px 28px;
+  cursor: grab;
+  touch-action: none;
+}
+
+.canvas-container.dragging {
+  cursor: grabbing;
+}
+
+/* Couche du monde : future surface des éléments (E02), transformée par le GPU. */
+.world {
+  position: absolute;
+  top: 0;
+  left: 0;
+  width: 1px;
+  height: 1px;
+  transform-origin: 0 0;
+  will-change: transform;
+}
\ No newline at end of file
diff --git a/app/web/src/viewport.ts b/app/web/src/viewport.ts
new file mode 100644
index 0000000..9e1b150
--- /dev/null
+++ b/app/web/src/viewport.ts
@@ -0,0 +1,58 @@
+/**
+ * Calculs du viewport du canvas — pur, testable (ZOM-1, PAN-1).
+ * Le rendu lui-même se fait par transformation CSS/canvas GPU (transform),
+ * sans re-layout : le zoom reste fluide.
+ */
+
+export const MIN_SCALE = 0.25; // ZOM-1 : borne basse 25 %
+export const MAX_SCALE = 4; // ZOM-1 : borne haute 400 %
+
+export interface Viewport {
+  /** Facteur d'échelle du monde (1 = zoom 100 %). */
+  scale: number;
+  /** Décalage en pixels du point (0,0) du monde à l'écran. */
+  x: number;
+  y: number;
+}
+
+export function clampScale(scale: number): number {
+  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
+}
+
+/** Sensibilité de la molette ; deltaY < 0 (vers le haut) = zoom avant. */
+export const WHEEL_SENSITIVITY = 0.0015;
+
+export function wheelFactor(deltaY: number): number {
+  return Math.exp(-deltaY * WHEEL_SENSITIVITY);
+}
+
+/**
+ * ZOM-1 — zoom centré sur le pointeur : après le zoom, le point du monde qui
+ * était sous le curseur reste exactement sous le curseur. Les bornes sont
+ * appliquées par clamp, sans erreur hors bornes.
+ */
+export function zoomAt(viewport: Viewport, pointer: { x: number; y: number }, targetScale: number): Viewport {
+  const scale = clampScale(targetScale);
+  if (scale === viewport.scale) return viewport;
+  const ratio = scale / viewport.scale;
+  return {
+    scale,
+    x: pointer.x - (pointer.x - viewport.x) * ratio,
+    y: pointer.y - (pointer.y - viewport.y) * ratio,
+  };
+}
+
+/** PAN-1 — déplacement libre du canvas (glisser-déposer / trackpad). */
+export function pan(viewport: Viewport, dx: number, dy: number): Viewport {
+  return { scale: viewport.scale, x: viewport.x + dx, y: viewport.y + dy };
+}
+
+/** Coordonnées écran → monde (utile pour placer des éléments dès E02). */
+export function toWorld(vp: Viewport, screenX: number, screenY: number): { x: number; y: number } {
+  return { x: (screenX - vp.x) / vp.scale, y: (screenY - vp.y) / vp.scale };
+}
+
+/** Coordonnées monde → écran. */
+export function toScreen(vp: Viewport, worldX: number, worldY: number): { x: number; y: number } {
+  return { x: worldX * vp.scale + vp.x, y: worldY * vp.scale + vp.y };
+}
\ No newline at end of file
diff --git a/app/web/src/views/AuthView.tsx b/app/web/src/views/AuthView.tsx
new file mode 100644
index 0000000..de3f44b
--- /dev/null
+++ b/app/web/src/views/AuthView.tsx
@@ -0,0 +1,61 @@
+import { useState, type FormEvent } from 'react';
+import { ApiError, api } from '../api';
+
+interface Props {
+  onAuthenticated: (pseudo: string) => void;
+}
+
+/** Inscription et connexion — comptes maison pseudo + mot de passe (ACC-1, ACC-2). */
+export function AuthView({ onAuthenticated }: Props) {
+  const [mode, setMode] = useState<'login' | 'register'>('login');
+  const [pseudo, setPseudo] = useState('');
+  const [password, setPassword] = useState('');
+  const [error, setError] = useState<string | null>(null);
+  const [busy, setBusy] = useState(false);
+
+  async function onSubmit(event: FormEvent) {
+    event.preventDefault();
+    setError(null);
+    setBusy(true);
+    try {
+      const res = mode === 'register' ? await api.register(pseudo, password) : await api.login(pseudo, password);
+      onAuthenticated(res.user.pseudo);
+    } catch (err) {
+      // Messages explicites du serveur ; génériques côté connexion (ACC-3).
+      setError(err instanceof ApiError || err instanceof Error ? err.message : 'Erreur inattendue.');
+    } finally {
+      setBusy(false);
+    }
+  }
+
+  return (
+    <div className="screen centered">
+      <form className="card auth-card" onSubmit={onSubmit}>
+        <h1>Whiteboard planning</h1>
+        <p className="muted">
+          {mode === 'register' ? 'Créer un compte' : 'Se connecter'} — comptes internes de l&apos;équipe.
+        </p>
+        <div className="tabs" role="tablist">
+          <button type="button" className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => { setMode('login'); setError(null); }}>
+            Connexion
+          </button>
+          <button type="button" className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => { setMode('register'); setError(null); }}>
+            Inscription
+          </button>
+        </div>
+        <label>
+          Pseudo
+          <input value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="username" autoFocus />
+        </label>
+        <label>
+          Mot de passe{mode === 'register' ? ' (8 caractères min.)' : ''}
+          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
+        </label>
+        {error && <p className="error" role="alert">{error}</p>}
+        <button className="primary" type="submit" disabled={busy}>
+          {mode === 'register' ? 'Créer mon compte' : 'Se connecter'}
+        </button>
+      </form>
+    </div>
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
new file mode 100644
index 0000000..d5e0bff
--- /dev/null
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -0,0 +1,130 @@
+import { useCallback, useEffect, useRef, useState } from 'react';
+import { ApiError, api, type Board } from '../api';
+import { pan, wheelFactor, zoomAt, type Viewport } from '../viewport';
+
+interface Props {
+  boardId: string;
+  onBack: () => void;
+}
+
+/**
+ * Canvas strictement vierge (BRD-1) avec navigation (ZOM-1, PAN-1).
+ * Le rendu passe par une transformation CSS GPU (`transform` sur .world,
+ * `will-change: transform`) : zoom et pan ne déclenchent aucun re-layout.
+ */
+export function CanvasBoard({ boardId, onBack }: Props) {
+  const [board, setBoard] = useState<Board | null>(null);
+  const [missing, setMissing] = useState(false);
+  const [zoomPercent, setZoomPercent] = useState(100);
+
+  const containerRef = useRef<HTMLDivElement | null>(null);
+  const worldRef = useRef<HTMLDivElement | null>(null);
+  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
+  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
+  const [dragging, setDragging] = useState(false);
+
+  useEffect(() => {
+    api
+      .getBoard(boardId)
+      .then((res) => setBoard(res.board))
+      .catch((err) => {
+        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
+        if (err instanceof ApiError && err.status === 404) setMissing(true);
+      });
+  }, [boardId]);
+
+  const applyViewport = useCallback(() => {
+    const vp = vpRef.current;
+    // Transformation GPU uniquement : pas de re-layout.
+    if (worldRef.current) {
+      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
+    }
+    const container = containerRef.current;
+    if (container) {
+      // Fond pointillé du plan infini : position et maille suivent zoom/pan.
+      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
+      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
+    }
+    setZoomPercent(Math.round(vp.scale * 100));
+  }, []);
+
+  // ZOM-1 — zoom molette centré sur la position du pointeur, bornes 25 %–400 %.
+  useEffect(() => {
+    const el = containerRef.current;
+    if (!el) return;
+    const onWheel = (event: WheelEvent) => {
+      event.preventDefault();
+      const rect = el.getBoundingClientRect();
+      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
+      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(event.deltaY));
+      applyViewport();
+    };
+    el.addEventListener('wheel', onWheel, { passive: false });
+    return () => el.removeEventListener('wheel', onWheel);
+  }, [applyViewport]);
+
+  // PAN-1 — déplacement du canvas par glisser-déposer (fond) ou trackpad.
+  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
+    if (!event.isPrimary || event.button !== 0) return;
+    dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
+    event.currentTarget.setPointerCapture(event.pointerId);
+    setDragging(true);
+  }
+
+  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
+    const drag = dragRef.current;
+    if (!drag || drag.pointerId !== event.pointerId) return;
+    vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
+    drag.lastX = event.clientX;
+    drag.lastY = event.clientY;
+    applyViewport();
+  }
+
+  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
+    if (dragRef.current?.pointerId === event.pointerId) {
+      dragRef.current = null;
+      setDragging(false);
+    }
+  }
+
+  if (missing) {
+    return (
+      <div className="screen centered">
+        <div className="card">
+          <p>Board introuvable.</p>
+          <button type="button" onClick={onBack}>← Retour à mes boards</button>
+        </div>
+      </div>
+    );
+  }
+
+  if (!board) {
+    return (
+      <div className="screen centered">
+        <div className="card"><p>Chargement du board…</p></div>
+      </div>
+    );
+  }
+
+  return (
+    <div className="canvas-page">
+      <header className="topbar">
+        <button type="button" onClick={onBack}>← Mes boards</button>
+        <strong>{board.name}</strong>
+        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
+      </header>
+
+      {/* Canvas strictement vide : la surface + pan/zoom, aucun élément dessiné (E02 viendra). */}
+      <div
+        ref={containerRef}
+        className={`canvas-container${dragging ? ' dragging' : ''}`}
+        onPointerDown={onPointerDown}
+        onPointerMove={onPointerMove}
+        onPointerUp={endDrag}
+        onPointerCancel={endDrag}
+      >
+        <div ref={worldRef} className="world" />
+      </div>
+    </div>
+  );
+}
\ No newline at end of file
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
new file mode 100644
index 0000000..43fa62c
--- /dev/null
+++ b/app/web/src/views/HomeView.tsx
@@ -0,0 +1,82 @@
+import { useEffect, useState, type FormEvent } from 'react';
+import { ApiError, api, type Board } from '../api';
+
+interface Props {
+  pseudo: string;
+  onLogout: () => void | Promise<void>;
+}
+
+function formatDate(iso: string): string {
+  const date = new Date(iso);
+  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
+}
+
+/** Accueil « mes boards » — liste persistée, création d'un board à partir du vide (BRD-1, BRD-2). */
+export function HomeView({ pseudo, onLogout }: Props) {
+  const [boards, setBoards] = useState<Board[] | null>(null);
+  const [loadError, setLoadError] = useState<string | null>(null);
+  const [name, setName] = useState('');
+  const [error, setError] = useState<string | null>(null);
+
+  async function refresh() {
+    try {
+      setBoards(await api.listBoards());
+      setLoadError(null);
+    } catch (err) {
+      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
+    }
+  }
+
+  useEffect(() => {
+    void refresh();
+  }, []);
+
+  async function onCreate(event: FormEvent) {
+    event.preventDefault();
+    setError(null);
+    if (!name.trim()) {
+      // BRD-1 : refus côté client, confirmé par le serveur.
+      setError('Le nom du board est requis.');
+      return;
+    }
+    try {
+      const board = await api.createBoard(name.trim());
+      setName('');
+      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
+    } catch (err) {
+      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
+    }
+  }
+
+  return (
+    <div className="screen">
+      <header className="topbar">
+        <strong>Mes boards</strong>
+        <span className="muted">{pseudo}</span>
+        <button type="button" onClick={() => void onLogout()}>Se déconnecter</button>
+      </header>
+
+      <main className="home-main">
+        <form className="new-board" onSubmit={onCreate}>
+          <input placeholder="Nom du nouveau board" value={name} onChange={(e) => setName(e.target.value)} />
+          <button className="primary" type="submit">Nouveau board</button>
+        </form>
+
+        {loadError && <p className="error">{loadError}</p>}
+        {boards === null && !loadError && <p className="muted">Chargement…</p>}
+        {boards !== null && boards.length === 0 && (
+          <p className="empty muted">Aucun board pour l&apos;instant. Créez le premier ci-dessus — il démarrera strictement vide.</p>
+        )}
+
+        <ul className="board-list">
+          {(boards ?? []).map((board) => (
+            <li key={board.id}>
+              <a href={`#/board/${encodeURIComponent(board.id)}`}>{board.name}</a>
+              <span className="muted">{formatDate(board.createdAt)}</span>
+            </li>
+          ))}
+        </ul>
+      </main>
+    </div>
+  );
+}
\ No newline at end of file
diff --git a/app/web/tests/viewport.test.ts b/app/web/tests/viewport.test.ts
new file mode 100644
index 0000000..3f39864
--- /dev/null
+++ b/app/web/tests/viewport.test.ts
@@ -0,0 +1,67 @@
+import assert from 'node:assert/strict';
+import { describe, it } from 'node:test';
+import { MAX_SCALE, MIN_SCALE, clampScale, pan, toScreen, toWorld, wheelFactor, zoomAt, type Viewport } from '../src/viewport';
+
+/**
+ * ZOM-1 / PAN-1 — calculs du viewport (le rendu navigateur est vérifié par le
+ * test manuel documenté dans docs/manual-tests.md ; ici on prouve les maths).
+ */
+describe('Viewport — zoom molette au pointeur et pan', () => {
+  it('ZOM-1 : bornes 25 %–400 %, hors bornes clamp sans erreur', () => {
+    assert.equal(clampScale(0.01), MIN_SCALE); // 0.25 = 25 %
+    assert.equal(clampScale(MAX_SCALE + 99), MAX_SCALE); // 4 = 400 %
+    assert.equal(MIN_SCALE, 0.25);
+    assert.equal(MAX_SCALE, 4);
+
+    const vp: Viewport = { scale: 1, x: 0, y: 0 };
+    const clampedUp = zoomAt(vp, { x: 300, y: 200 }, 999); // clamp sans erreur
+    assert.equal(clampedUp.scale, MAX_SCALE);
+    const clampedDown = zoomAt(vp, { x: 300, y: 200 }, 0.001);
+    assert.equal(clampedDown.scale, MIN_SCALE);
+  });
+
+  it('ZOM-1 : le point du monde sous le curseur reste sous le curseur après zoom', () => {
+    const viewports: Viewport[] = [
+      { scale: 1, x: 0, y: 0 },
+      { scale: 2.5, x: -120, y: 80 },
+      { scale: MIN_SCALE, x: 44, y: -37 },
+      { scale: MAX_SCALE, x: 0, y: 0 },
+    ];
+    const pointers = [
+      { x: 0, y: 0 },
+      { x: 1280 / 2, y: 720 / 2 },
+      { x: 9999, y: -345 },
+    ];
+    for (const vp of viewports) {
+      for (const pointer of pointers) {
+        const beforeWorld = toWorld(vp, pointer.x, pointer.y);
+        const zoomedIn = zoomAt(vp, pointer, vp.scale * 1.2);
+        const afterIn = toScreen(zoomedIn, beforeWorld.x, beforeWorld.y);
+        assert.ok(Math.abs(afterIn.x - pointer.x) < 1e-9 && Math.abs(afterIn.y - pointer.y) < 1e-9);
+
+        const zoomedOut = zoomAt(vp, pointer, vp.scale / 3.7);
+        const afterOut = toScreen(zoomedOut, beforeWorld.x, beforeWorld.y);
+        assert.ok(Math.abs(afterOut.x - pointer.x) < 1e-9 && Math.abs(afterOut.y - pointer.y) < 1e-9);
+      }
+    }
+  });
+
+  it('ZOM-1 : molette vers le haut = zoom avant, vers le bas = zoom arrière', () => {
+    assert.ok(wheelFactor(-100) > 1, 'deltaY négatif (vers le haut) zoome avant');
+    assert.ok(wheelFactor(100) < 1 && wheelFactor(100) > 0);
+  });
+
+  it('PAN-1 : translation latérale/verticale libre dans le plan infini', () => {
+    const vp: Viewport = { scale: 2, x: 10, y: -5 };
+    const right = pan(vp, 300, 0);
+    assert.deepEqual(right, { scale: 2, x: 310, y: -5 }); // latéral libre (pas de borne)
+    const down = pan(right, 0, -780);
+    assert.deepEqual(down, { scale: 2, x: 310, y: -785 }); // vertical libre
+
+    // La conversion monde↔écran reste cohérente après pan.
+    for (const world of [{ x: 0, y: 0 }, { x: -4200, y: 9001 }]) {
+      const screen = toScreen(down, world.x, world.y);
+      assert.deepEqual(toWorld(down, screen.x, screen.y), world);
+    }
+  });
+});
\ No newline at end of file
