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
