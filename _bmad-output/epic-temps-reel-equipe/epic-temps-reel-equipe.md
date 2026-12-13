---
tracker_id: ""
type: epic
title: "Deux personnes travaillent dans la même grid en direct, sans aucune perte silencieuse"
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
companions:
  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
okrs: [OKR-1, OKR-2]
invariants: [INV-1a, INV-1b, INV-1c, INV-2]
refined: true
risk: high
---

# E03 — Temps réel d'équipe

## Description

Quand cette épopée livre, les ~20 membres de l'équipe travaillent en même temps sur les mêmes grids : chaque édition est réservée à son éditeur avec refus nommé du second éditeur et libération à la coupure (INV-1a à 1c), les curseurs des autres montrent qui édite où, et les commentaires épinglés avec @mentions déclenchent une notification in-app. Capability CAP-3 du [PRD whiteboard-planning](_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md). Les contrats techniques (transport WS, schéma de données, flux d'état) vivent dans le companion [arch-epic-e03](arch-epic-e03/arch-epic-e03.md).

## Outcome

Chaque membre tient sa journée dans une grid partagée en direct : les modifications des autres arrivent sans rechargement, un élément en cours d'édition est réservé et nommé, aucune perte silencieuse n'est tolérée (contre-metrique PRD, zéro tolérance).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 — Migration complète | Grids hebdo tenus dans l'outil vs Miro | 0 % / 100 % | 1 board (celui du manager) tient la semaine sans retour à Miro pendant 2 semaines | Tous les boards migrés ; plus aucun board de planning ouvert sur Miro pendant 1 mois | 3 mois d'usage continu, personne ne redemande Miro pour le planning | Observation directe (outil interne, même équipe) | S1, S2, S3 |
| OKR-2 — Parité gestuelle « semblable à Miro » | Chaque geste quotidien du jour faisable dans l'outil | 0 geste disponible hors Miro | Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition | Un manager refait la grid hebdo de A à Z dans l'outil en moins de temps que sur Miro | L'équipe utilise des réglages sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante ; commentaire/@mention nommés au geste quotidien | S1, S3 |

## Invariants

- **INV-1a — Réservation à l'édition :** WHEN a member edits or moves an element, THEN the tool shall reserve that element for this member.
- **INV-1b — Refus du second éditeur :** IF another member tries to edit a reserved element, THEN the tool shall refuse and show who holds it.
- **INV-1c — Libération à la coupure :** WHEN the editor's connection drops, THEN the tool shall free the reservation within seconds.
- **INV-2 — Verrou protégé :** IF a member tries to unlock or delete an element carrying the protected lock, THEN the tool shall refuse and show who set the lock.

## Requirements

- **REQ-01 — Connexion à la room du board :** WHEN un membre ouvre un board, THEN l'outil shall connecter sa session à la room temps réel de ce board via son authentification existante.
- **REQ-02 — Refus non authentifié :** IF une connexion temps réel arrive sans session valide, THEN le serveur shall fermer cette connexion avec un code nommé 4401.
- **REQ-03 — Réservation à l'édition (INV-1a) :** WHEN un membre édite ou déplace un élément, THEN l'outil shall réserver cet élément pour ce membre jusqu'à la fin du geste.
- **REQ-04 — Refus nommée (INV-1b) :** IF un autre membre tente d'éditer un élément réservé, THEN le serveur shall refuser l'opération en affichant le pseudo du détenteur.
- **REQ-05 — Geste annulé après refus :** IF une réservation est refusée, THEN le client demandeur shall annuler le geste sur cet élément.
- **REQ-06 — Libération à la coupure (INV-1c) :** WHEN la connexion d'un détenteur tombe, THEN l'outil shall libérer immédiatement ses réservations en cours.
- **REQ-07 (OKR-1) — Prévisualisation drag live :** WHILE un éditeur déplace des éléments réservés, THEN les autres clients shall peindre la prévisualisation à chaque frame sans toucher leur état persisté.
- **REQ-08 — Expiration de prévisualisation :** IF un porteur tombe pendant un drag et qu'aucune fin de drag n'arrive sous 3 secondes, THEN les receveurs shall expirer sa prévisualisation orpheline.
- **REQ-09 — Vérité serveur (AD-3) :** WHEN une mutation d'élément via REST réussit, THEN le serveur shall diffuser l'état final aux autres participants du board qui l'appliquent tel quel.
- **REQ-10 — Curseurs multi-éditeurs :** WHILE un membre déplace son pointeur sur un board ouvert, THEN les autres membres shall voir ce curseur bouger en direct sur le canvas.
- **REQ-11 — Expiration des curseurs :** IF la position d'un éditeur n'est pas rafraîchie depuis plus de 5 secondes, THEN le client shall retirer son curseur du rendu.
- **REQ-12 — Emplacement réservé nommé :** WHEN un élément est réservé à un autre membre, THEN l'outil shall afficher sur cet emplacement un anneau d'édition et le nom de l'éditeur.
- **REQ-13 (OKR-2) — Épingle Commentaire libre (AD-4) :** WHEN une auteur épingle un commentaire à une position du board, THEN l'outil shall le stocker avec un corps borné à 2000 caractères.
- **REQ-14 — Fil plat d'un niveau (AD-4) :** WHEN une auteur répond à la racine d'un commentaire, THEN l'outil shall stocker la réponse à la position monde de sa racine et refuser tout niveau plus profond.
- **REQ-15 — Résolution des mentions (AD-4) :** WHEN un corps contient « @pseudo » d'un membre existant, THEN le serveur shall créer une mention vers ce membre en ignorant la casse.
- **REQ-16 — Mentions inconnues listées (AD-4) :** IF un « @pseudo » ne correspond à aucun membre, THEN le serveur shall ne pas le stocker et le lister dans ignoredMentions de la réponse de création.
- **REQ-17 — Notification in-app par mention (AD-5) :** WHEN une mention est créée, THEN l'outil shall créer une notification in-app pour le mentionné et incrémenter son compteur non-lus à la cloche.
- **REQ-18 — Resync live des commentaires :** WHEN un commentaire est créé ou supprimé via REST, THEN le serveur shall diffuser son DTO complet ou son id aux autres participants du board qui l'appliquent tel quel.
- **REQ-19 — Seam notifier Graph (AD-5) :** IF la configuration Office 365 est absente, THEN le serveur shall désactiver l'envoi externe sans échec ; et IF un envoi externe échoue, THEN il shall journaliser le refus nommé sans blocage.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1 — story-live-edition-reservation** | Deux éditeurs collaborent en direct : réservation, refus nommé, libération à la coupure, drag live et vérité serveur (le résultat vérifiable E03 / UJ-A) | REQ-01 → REQ-09 | INV-1a, INV-1b, INV-1c, INV-2 | OKR-1, OKR-2 |
| **S2 — story-curseurs-presence** | Qui édite où en direct : curseurs agrégés et emplacement réservé nommé | REQ-10, REQ-11, REQ-12 | — (INV-1a/b affichées via S1) | OKR-1 |
| **S3 — story-commentaires-mentions** | Commentaires épinglés + @mentions : REST, notifications in-app, cloche, resync live, dégrisage du segment rail | REQ-13 → REQ-19 | INV-2 (suppression protégée refusée) | OKR-1, OKR-2 |

## Done when

- Deux personnes travaillent dans la même grid en direct sans aucune perte silencieuse (UJ-A, contre-metriques PRD) — S1.
- Un élément réservé affiche l'anneau d'édition et le nom de son éditeur ; un second éditeur est refusé avec ce nom (INV-1b visible) — S2 sur S1.
- La coupure réseau d'un éditeur libère ses réservations en secondes (INV-1c mesuré à la main) — S1.
- Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition, commentaire/@mention inclus (OKR-2 Passable, geste quotidien nommé au PRD) — S1+S3 sur board réel de grid avant UJ-A complet.

## Boundaries

- Non-goal : visio intégrée (« visio exclue », mots du demandeur).
- Non-goal : attachage des commentaires aux éléments en v1 — épingles libres seulement, extension actée plus tard (AD-4).
- Non-goal : édition d'un commentaire publié après publication.
- Non-goal : aucune hypothèse de reverse proxy HTTPS encodée — couche transport configurable (décision hébergement 2026-12-10).
- Touch point: verrous E02 (`elements-routes.ts`) — intacts, refus nommés préservés ; owner: epic-refonte-ux-mira / E02.
- Différé hors stories (arch doc) : habillage curseurs/cloche selon DESIGN.md au build ; décision Graph = prérequis d'infra différé à l'hébergement connu.

## References

- parent — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, sections Epic map (E03), Capabilities Matrix (CAP-3), Invariants
- architecture — _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md (contrats WS, schéma, AD-1..AD-6)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md ; EXPERIENCE.md#state-patterns

## Notes

- Decision: 2026-12-10 — découpe en stories demandée par le porteur du doc d'arch ; l'arch doc fournit les contrats, pas le plan de tickets.
- Decision: 2026-12-10 — pas de prd-epic : PRD E03 + arch-epic final (statut: final) + spines UX règlent comportement users, règles métier et paths d'échec ; rien n'est ouvert à risque réel.
- Assumption: borne 2000 caractères par commentaire calquée sur la famille MAX_TEXT_LENGTH E02 sans source PRD — à corriger si le demandeur veut plus long (open question arch n°2).
- Decision: 2026-12-10 — mesure des OKR par observation directe (PRD), pas de télémétrie ajoutée par E03 ; tags (OKR-N) posés sur les clauses porteuses : drag live pour la migration OKR-1, commentaire/@mention nommé au geste quotidien OKR-2.
- Assumption: `tickets.py trace` ne reconnaît pas les ids à suffixe minuscule (`INV-1a/b/c`, tels quels dans le PRD) et signale dangling_invariants sur S1 bien que liés — lacune d'outillage connue, ids gardés verbaux conformément au PRD.
- Decision: 2026-12-10 — découpe validée par le demandeur : S1 live-edition-reservation (REQ-01→09), S2 curseurs-presence (REQ-10→12) et S3 commentaires-mentions (REQ-13→19) ; les trois stories sont refined: true et prêtes à démarrer.
- Parked: activation mail/Teams Graph — owner : demandeur + admin firme, à la première machine d'hébergement connue ; non bloquant pour aucune story (AD-5, open question arch n°1).- Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review de ce conteneur passent à done sans revue supplémentaire.
