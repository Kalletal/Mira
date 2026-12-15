---
type: epic
title: "Gestion et suppression des comptes dans les paramètres administrateur"
okrs: [OKR-1]
invariants: [INV-1, INV-5, INV-6, INV-7, INV-8]
sources:
  - _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md
  - _bmad-output/initiative-roles-administration/initiative-roles-administration.md
companions:
  - _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
after: []
refined: true
risk: high
---

# Gestion et suppression des comptes dans les paramètres administrateur

## Description

Réorganiser la popup `Paramètres` administrateur en deux onglets (`Comptes` et `Redémarrage`) pour maintenir une hauteur compacte, afficher la liste alphabétique complète des autres comptes dans une zone scrollable à hauteur bornée avec filtre par pseudo, et permettre la suppression unitaire définitive d'un compte fantôme avec purge optionnelle du contenu collaboratif — tout en préservant intégralement la planification de redémarrage existante. Dérivé du PRD final [prd-epic-gestion-comptes-admin.md](prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md) et adossé à la gouvernance des comptes ([initiative-roles-administration.md](../initiative-roles-administration/initiative-roles-administration.md)).

## Outcome

Un `Administrateur` repère et supprime de manière autonome tout `Compte` fantôme depuis une popup `Paramètres` compacte à onglets, avec zéro session, connexion temps réel, tableau possédé ou verrou résiduel et sans casser la restauration d'historique (`OKR-1 -> Good`).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Nettoyage autonome des comptes fantômes sans résidu ni casse d'historique | Aucun compte listé sans recherche, résultats tronqués à 8 lignes, aucune suppression UI/API | Un `Administrateur` repère et supprime un `Compte` fantôme depuis `Paramètres` sans intervention directe en base | Chaque suppression laisse zéro `Session` active, zéro connexion temps réel active, zéro `Tableau` possédé orphelin et zéro `Verrou` bloquant sur les tableaux d'autrui, sans casser la restauration d'historique | L'`Administrateur` identifie et supprime un `Compte` fantôme en moins de 10 s dans une popup `Paramètres` de hauteur compacte et constante | Tests d'intégration serveur (`server/tests`), tests E2E Playwright (`web/tests-e2e`, `REQ-22`, `REQ-23`) et recette directe dans `Paramètres` | S1, S2 |

## Invariants

- **INV-1 — Enforcement serveur (hérité) :** Le serveur shall refuser toute lecture ou suppression de `Compte` par un non-administrateur (hérité de `initiative-roles-administration`).
- **INV-5 — Protection du compte courant et du dernier administrateur :** IF une suppression cible le `Compte` appelant ou le dernier `Administrateur`, THEN le serveur shall refuser la demande sans modifier aucun `Compte`.
- **INV-6 — Atomicité et coupure de session :** Le serveur shall supprimer un `Compte` et ses données liées dans une transaction atomique et couper toutes ses `Session` et connexions temps réel.
- **INV-7 — Confirmation avant suppression définitive :** `Paramètres` shall afficher un `Popup de confirmation` portant « Supprimer définitivement » avant d'émettre toute requête de suppression de `Compte`.
- **INV-8 — Préservation du redémarrage planifié :** `Onglet Redémarrage` shall conserver les actions existantes de redémarrage immédiat (30 s) et de planification à heure exacte.

## Requirements

- **REQ-01 — Navigation par onglets :** WHEN un `Administrateur` ouvre `Paramètres`, `Paramètres` shall afficher deux onglets `Comptes` et `Redémarrage` avec `Comptes` actif par défaut.
- **REQ-02 — Hauteur compacte bornée :** `Paramètres` shall borner `Onglet Comptes` dans une zone scrollable à hauteur fixe permettant de parcourir tous les comptes sans troncature ni débordement d'écran.
- **REQ-03 — Chargement initial alphabétique :** WHEN un `Administrateur` ouvre `Onglet Comptes` ou vide la recherche, le serveur shall renvoyer tous les autres `Compte` triés par ordre alphabétique insensible à la casse.
- **REQ-04 — Filtrage par pseudo :** WHEN un `Administrateur` saisit une recherche dans `Onglet Comptes`, le serveur shall renvoyer les `Compte` correspondants triés par ordre alphabétique insensible à la casse.
- **REQ-05 — Exclusion du compte courant :** Le serveur shall exclure le `Compte` de l'`Administrateur` connecté des résultats d'`Onglet Comptes` avec ou sans filtre.
- **REQ-06 — Maintien des actions de rang :** WHILE `Onglet Comptes` affiche un `Compte`, `Onglet Comptes` shall conserver les boutons `Promouvoir` et `Rétrograder` sur sa ligne.
- **REQ-07 — Suppression unitaire uniquement :** WHILE `Onglet Comptes` affiche un `Compte`, `Onglet Comptes` shall afficher un bouton unitaire `Supprimer` sans case à cocher ni suppression en lot.
- **REQ-08 — Ouverture du popup de confirmation :** WHEN un `Administrateur` clique `Supprimer` sur un `Compte`, `Paramètres` shall ouvrir `Popup de confirmation` avec le pseudo cible et « Supprimer définitivement ».
- **REQ-09 — Option collaborative décochée par défaut :** WHEN `Popup de confirmation` s'ouvre, `Popup de confirmation` shall afficher la case « Supprimer le contenu collaboratif » décochée par défaut.
- **REQ-10 — Suppression atomique et coupure temps réel :** WHEN un `Administrateur` confirme dans `Popup de confirmation`, le serveur shall supprimer atomiquement le `Compte`, ses `Session`, ses `Tableau`, favoris, mentions et notifications liées.
- **REQ-11 — Coupure temps réel et levée des verrous :** WHEN le serveur supprime un `Compte`, le serveur shall fermer ses connexions temps réel et lever chaque `Verrou` et réservation détenus partout.
- **REQ-12 — Conservation du contenu collaboratif :** WHILE « Supprimer le contenu collaboratif » est décochée, le serveur shall conserver ses contributions dans les `Tableau` d'autrui et les afficher sous « Compte supprimé ».
- **REQ-13 — Purge du contenu collaboratif :** WHILE « Supprimer le contenu collaboratif » est cochée, le serveur shall supprimer les éléments et commentaires créés par ce `Compte` dans les `Tableau` d'autrui.
- **REQ-14 — Préservation du contenu d'autrui en purge :** WHILE « Supprimer le contenu collaboratif » est cochée, le serveur shall détacher les éléments d'autrui des cadres supprimés et anonymiser tout fil avec réponses d'autrui.
- **REQ-15 — Restauration sûre des versions historiques :** IF une `Version` restaurée référence un `Verrou` posé par un `Compte` supprimé, THEN le serveur shall restaurer l'élément déverrouillé sans erreur.
- **REQ-16 — Annulation sûre du popup :** WHEN un `Administrateur` annule `Popup de confirmation` par bouton, `Échap` ou clic extérieur, `Paramètres` shall fermer seul ce popup sans rien supprimer.
- **REQ-17 — Refus serveur nommés :** IF une suppression viole le rôle admin, vise soi-même, le dernier `Administrateur` ou un `Compte` inconnu, THEN le serveur shall renvoyer un refus nommé.
- **REQ-18 — Gestion client des erreurs de suppression :** IF une requête de suppression échoue, THEN `Paramètres` shall fermer `Popup de confirmation`, afficher l'erreur serveur dans `Onglet Comptes` et rafraîchir sur compte introuvable.
- **REQ-19 — Verrouillage en vol anti double-clic :** WHILE une requête de suppression est en cours, `Popup de confirmation` shall désactiver l'action « Supprimer définitivement » jusqu'à la réponse serveur.
- **REQ-20 — États vides explicites :** IF la liste filtrée ou complète d'`Onglet Comptes` est vide, THEN `Onglet Comptes` shall afficher un message d'état vide sans erreur.
- **REQ-21 — Préservation de l'onglet Redémarrage :** WHEN un `Administrateur` ouvre `Onglet Redémarrage`, `Paramètres` shall conserver le redémarrage 30 s, la planification à heure exacte et les retours serveur.
- **REQ-22 (OKR-1) — Retrait immédiat de la liste :** WHEN le serveur valide une suppression, `Onglet Comptes` shall retirer immédiatement le `Compte` supprimé de la liste affichée.
- **REQ-23 (OKR-1) — Preuve d'intégrité après suppression :** WHEN un test automatisé supprime un `Compte`, la suite de tests shall vérifier zéro `Session`, zéro `Tableau` possédé et zéro `Verrou` résiduel.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Onglets dans Paramètres et liste alphabétique compacte des comptes (`UJ-1` étapes 1–3, `UJ-3`) | REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-20, REQ-21 | INV-1, INV-8 | OKR-1 |
| **S2** | Suppression unitaire d'un compte, popup de confirmation et purge transactionnelle (`UJ-1` étapes 3–5, `UJ-2`, annulation et erreurs) | REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, REQ-19, REQ-22, REQ-23 | INV-1, INV-5, INV-6, INV-7 | OKR-1 |

## Done when

- Un `Administrateur` ouvre `Paramètres` sur deux onglets (`Comptes` actif par défaut, `Redémarrage` intact selon `INV-8`), parcourt sans troncature la liste alphabétique complète des autres comptes dans une zone scrollable compacte, filtre/efface la recherche et conserve `Promouvoir` / `Rétrograder`.
- La suppression unitaire passe obligatoirement par `Popup de confirmation` (« Supprimer définitivement », case collaborative décochée par défaut, `INV-7`), retire immédiatement le compte supprimé de la liste (`REQ-22`) et gère annulation (`Échap`/clic hors) et erreurs serveur nommées (`INV-1`, `INV-5`).
- Les tests d'intégration serveur (`server/tests`) prouvent `OKR-1 -> Good` (`REQ-23`, `INV-6`) : suppression atomique, zéro `Session`, zéro connexion WS active, zéro `Tableau` possédé, zéro `Verrou` résiduel, deux modes collaboratifs (conservation sous « Compte supprimé » vs purge préservant les éléments/réponses d'autrui), restauration sûre de `Version` (`REQ-15`) et refus nommés 403/404/409.
- Les tests E2E Playwright (`web/tests-e2e`) et une recette directe dans `Paramètres` confirment le parcours complet (`UJ-1`, `UJ-2`, `UJ-3`) sans régression sur `Onglet Redémarrage`.

## Boundaries

- Non-goal : suppression en lot ou sélection multiple par cases à cocher (suppression unitaire uniquement).
- Non-goal : annuaire pleine hauteur ou page dédiée hors de la popup `Paramètres`.
- Non-goal : détection ou filtrage automatique des comptes fantômes (critère « sans tableau » ou inactivité).
- Non-goal : double confirmation par saisie manuelle d'un mot-clé (ex. recopier `SUPPRIMER`).
- Non-goal : corbeille ou restauration après suppression d'un compte (suppression définitive).
- Non-goal : nettoyage spéculatif des fichiers images sur disque (conservation sur disque conservée).
- Non-goal : modification du moteur ou des modes de redémarrage existants (« Redémarrer maintenant (30 s) » et heure exacte).
- Touch point : Gouvernance des comptes (`roleGate`, exclusion du compte courant, `Promouvoir` / `Rétrograder`) — réutilisation et extension ; owner : `initiative-roles-administration` (`epic-roles-gouvernance-comptes`).
- Touch point : Planification de redémarrage (`Onglet Redémarrage`) — hébergement UI sans modification des contrats API ni messages serveur ; owner : `initiative-roles-administration` (`epic-mises-a-jour-admin`).
- Touch point : Tableaux, éléments, commentaires, verrous et versions — suppression en cascade des tableaux possédés, levée des verrous, conservation/purge collaborative et tolérance de restauration `Version` ; owner : socle existant (`E01`/`E02`/`E03`/`E04`).
- Touch point : Sessions et présence temps réel — suppression des sessions et fermeture immédiate des connexions WebSocket (libération présence et réservations) ; owner : `epic-temps-reel-equipe`.

## References

- prd — _bmad-output/epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin/prd-epic-gestion-comptes-admin.md, sections Context, Invariants, Journeys and flows, Requirements, Rules, edge cases and failure modes, Instrumentation, Seams, Chunky story slice map
- initiative — _bmad-output/initiative-roles-administration/initiative-roles-administration.md, sections Invariants (`INV-1`) et Capabilities (`CAP-1`, `CAP-2`)
- arch-epic — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md, sections Story seam contracts, Data schema and migrations, Component and state flows, Invariants and decisions (`AD-7`..`AD-12`)
- ux-epic — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin.md, sections Screens and IA, Component and visual deltas, Mockups and visual references
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md, sections Information Architecture, Key Flows, State Patterns, Component Patterns, Voice and Tone, Accessibility Floor
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, jetons visuels hérités en lecture seule (clair et sombre)
- mockup — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html, maquette interactive 1:1 (onglets Comptes et Redémarrage, états, Popup de confirmation, aperçu Compte supprimé)

## Notes

- Decision: 2026-12-15 — risque de l'epic confirmé à `high` (suppression définitive de comptes, purge collaborative optionnelle, migration SQLite sur `comments.author_id` et restauration de versions) ; vérification complémentaire au-delà des critères unitaires retenue : rejouer la migration et les deux modes de suppression + restauration de version sur une copie d'une base SQLite existante avant mise en service.
- Decision: 2026-12-15 — lancer une passe architecture (`arch-epic`) avec Winston (`bmad-agent-architect`) avant la découpe en stories ; choix UX (`ux-epic` avec Sally) laissé ouvert à l'issue de la passe Winston.
- Decision: 2026-12-15 — livrables finaux `arch-epic` (Winston) et `ux-epic` (`EXPERIENCE.md`, `DESIGN.md` hérité, maquette HTML — Sally) adoptés comme companions de l'epic (clôture le choix UX laissé ouvert ci-dessus) ; découpe verbatim du PRD en 2 stories validée (`1` puis `2` en lane partagée `SettingsDialog` / `governance-routes` / `api` / `styles`, story `2` après `1`), risques confirmés (`1` = `medium`, `2` = `high`), points d'arrêt build autonome déclinés (`plan_checkpoint` et `done_checkpoint` non activés), raffinement détaillé des 2 stories retenu dès l'inception.
