---
title: "Gestion et suppression des comptes dans les paramètres administrateur"
template: prd-epic
label: "Epic PRD"
version: 1.2.0
status: final
created: "2026-12-15"
updated: "2026-12-15"
sources:
  - app/web/src/components/SettingsDialog.tsx
  - app/server/governance-routes.ts
  - app/server/db.ts
  - app/server/versions.ts
  - app/server/realtime.ts
  - app/server/images.ts
  - _bmad-output/initiative-roles-administration/initiative-roles-administration.md
---

# Gestion et suppression des comptes dans les paramètres administrateur

## Table of Contents

- [Context](#context) — problème, objectif, non-goals, enjeux et résultat clé
- [Invariants](#invariants) — règles binaires de sécurité, d'intégrité et de non-régression
- [Journeys and flows](#journeys-and-flows) — parcours administrateur et flux de suppression
- [Requirements](#requirements) — exigences atomiques EARS
- [Rules, edge cases and failure modes](#rules-edge-cases-and-failure-modes) — cas limites, garde-fous et modes d'échec
- [Instrumentation](#instrumentation) — vérification mesurable de l'OKR
- [Seams](#seams) — points de contact avec les capacités existantes
- [Chunky story slice map](#chunky-story-slice-map) — découpage en stories et matrice de couverture 100 %
- [Open questions](#open-questions) — questions ouvertes

## Context

**Problème :** Les sessions de conception et de test accumulent des comptes fantômes (dont certains ont créé des tableaux ou des éléments dans des tableaux existants). Dans la popup `Paramètres` actuelle, aucun compte n'apparaît sans recherche préalable par pseudo, les résultats sont tronqués à 8 lignes et aucune action de suppression n'existe ; seul le pseudo permet d'identifier un compte fantôme, chaque utilisateur réel devant utiliser son propre nom.

**Objectif :** Réorganiser la popup `Paramètres` en onglets (`Comptes` et `Redémarrage`) pour maintenir une hauteur compacte et évolutive, afficher la liste alphabétique complète des autres comptes dans une zone scrollable à hauteur bornée avec filtre par pseudo, et permettre la suppression unitaire d'un compte avec confirmation « Supprimer définitivement » et purge optionnelle du contenu collaboratif — tout en préservant intégralement la planification de redémarrage existante.

**Hors périmètre (Non-goals) :**
- Suppression en lot ou sélection multiple par cases à cocher (suppression unitaire uniquement).
- Annuaire pleine hauteur ou page dédiée hors de la popup `Paramètres`.
- Détection ou filtrage automatique des comptes fantômes (ex. critère « sans tableau » ou inactivité).
- Double confirmation par saisie manuelle d'un mot-clé (ex. recopier `SUPPRIMER`).
- Corbeille ou restauration après suppression (suppression définitive).
- Nettoyage spéculatif des fichiers images sur disque (doctrine existante de conservation sur disque).
- Modification du moteur ou des modes de redémarrage existants (« Redémarrer maintenant (30 s) » et heure exacte).

**Enjeux :** Usage interne / personnel (cohérent avec [initiative-roles-administration.md](../../initiative-roles-administration/initiative-roles-administration.md)).

**Résultat clé (cible de cet epic : `OKR-1 -> Good`) :**
- **OKR-1 — Nettoyage autonome des comptes fantômes (`OKR-1 -> Good`) :**
  - *Passable :* un `Administrateur` repère et supprime un `Compte` fantôme depuis `Paramètres` sans intervention directe en base.
  - *Good (cible) :* chaque suppression laisse zéro `Session` active, zéro connexion temps réel active, zéro `Tableau` possédé orphelin et zéro `Verrou` bloquant sur les tableaux d'autrui, sans casser la restauration d'historique.
  - *Excellent :* l'`Administrateur` identifie et supprime un `Compte` fantôme en moins de 10 secondes dans une popup `Paramètres` de hauteur compacte et constante.
  - *Mesure :* vérifié par les tests d'intégration serveur, les tests E2E Playwright (`REQ-22`, `REQ-23`) et la recette directe dans `Paramètres`.

**Noms partagés et systèmes touchés :** `Administrateur`, `Compte`, `Paramètres`, `Onglet Comptes`, `Onglet Redémarrage`, `Popup de confirmation`, `Contenu collaboratif`, `Tableau`, `Verrou`, `Session`, `Version` — adossés à la gouvernance des comptes ([initiative-roles-administration.md](../../initiative-roles-administration/initiative-roles-administration.md)), aux tableaux/éléments/commentaires/verrous/versions et aux sessions temps réel.

## Invariants

- **INV-1 — Enforcement serveur (hérité) :** Hérité de [initiative-roles-administration.md — Invariants](../../initiative-roles-administration/initiative-roles-administration.md#invariants) (`INV-1`) ; le serveur shall refuser toute lecture ou suppression de `Compte` par un non-administrateur.
- **INV-5 — Protection du compte courant et du dernier administrateur :** IF une suppression cible le `Compte` appelant ou le dernier `Administrateur`, THEN le serveur shall refuser la demande sans modifier aucun `Compte`.
- **INV-6 — Atomicité et coupure de session :** Le serveur shall supprimer un `Compte` et ses données liées dans une transaction atomique et couper toutes ses `Session` et connexions temps réel.
- **INV-7 — Confirmation avant suppression définitive :** `Paramètres` shall afficher un `Popup de confirmation` portant « Supprimer définitivement » avant d'émettre toute requête de suppression de `Compte`.
- **INV-8 — Préservation du redémarrage planifié :** `Onglet Redémarrage` shall conserver les actions existantes de redémarrage immédiat (30 s) et de planification à heure exacte.

## Journeys and flows

```mermaid
flowchart TD
    A["Menu latéral → Paramètres"] --> B["Onglet Comptes (actif par défaut)"]
    A --> R["Onglet Redémarrage (existant intact)"]
    B --> C["Liste alphabétique A→Z scrollable à hauteur fixe + filtre pseudo"]
    C --> D["Clic sur Supprimer sur une ligne Compte"]
    D --> E["Popup de confirmation (mention « Supprimer définitivement »)"]
    E --> F{"Case « Supprimer le contenu collaboratif » ?"}
    E -- "Annuler / Échap / clic hors popup" --> C
    F -- "Décochée (défaut)" --> G["Suppression atomique : Compte, Sessions/WS, ses Tableaux, levée des Verrous ; contributions sur Tableaux d'autrui conservées (« Compte supprimé »)"]
    F -- "Cochée" --> H["Purge intégrale atomique : idem + suppression de ses éléments/commentaires sur Tableaux d'autrui (détachement des enfants d'autrui / racine anonymisée si réponses d'autrui)"]
    G --> I["Compte retiré de la liste"]
    H --> I
```

### UJ-1 — Repérer et purger intégralement un compte fantôme dans une popup compacte
- **Protagoniste :** Gilles (`Administrateur`).
- **Point de départ :** Menu latéral → entrée `Paramètres`.
- **Étapes :**
  1. La popup `Paramètres` s'ouvre en mode onglets avec l'`Onglet Comptes` actif par défaut et l'`Onglet Redémarrage` disponible à côté, en conservant une hauteur compacte qui ne s'étire jamais sur tout l'écran (`REQ-01`, `REQ-02`).
  2. Dans l'`Onglet Comptes`, tous les autres `Compte` (hors compte courant de Gilles, sans troncature à 8 résultats) s'affichent immédiatement triés de A à Z dans un conteneur à hauteur fixe à défilement interne, avec le champ de recherche par pseudo au-dessus (`REQ-03`, `REQ-04`, `REQ-05`).
  3. Gilles repère `verif-ctx` (en défilant ou en tapant `verif`, puis en effaçant pour retrouver la liste complète), voit les actions `Promouvoir` / `Rétrograder` toujours disponibles et clique sur le bouton unitaire `Supprimer` de cette ligne (`REQ-04`, `REQ-06`, `REQ-07`).
  4. Le `Popup de confirmation` s'ouvre en indiquant le pseudo `verif-ctx`, la case « Supprimer le contenu collaboratif » décochée par défaut et le bouton « Supprimer définitivement » (`REQ-08`, `REQ-09`).
  5. Gilles coche « Supprimer le contenu collaboratif » puis clique sur « Supprimer définitivement » : le serveur exécute la purge intégrale atomique (compte, sessions/WS, tableaux propres, verrous, notifications et contenu collaboratif sur tableaux d'autrui), ferme le `Popup de confirmation` et retire `verif-ctx` de la liste (`REQ-10`, `REQ-11`, `REQ-13`, `REQ-14`, `REQ-22`).

### UJ-2 — Supprimer un compte en conservant ses contributions sur les tableaux d'autres membres
- **Protagoniste :** Gilles (`Administrateur`).
- **Point de départ :** Même parcours que `UJ-1` jusqu'au `Popup de confirmation` pour le compte `ancien-membre`.
- **Étapes :**
  1. Gilles laisse « Supprimer le contenu collaboratif » décochée et clique sur « Supprimer définitivement » (`REQ-09`).
  2. Le serveur supprime atomiquement le `Compte`, coupe ses `Session` et connexions temps réel, supprime tous ses `Tableau` et lève tous ses `Verrou` partout (`REQ-10`, `REQ-11`).
  3. Les éléments (y compris l'auteur affiché sur post-it et dans Info) et commentaires créés par `ancien-membre` dans des `Tableau` appartenant à d'autres utilisateurs restent présents sous « Compte supprimé » (`REQ-12`).
  4. `ancien-membre` disparaît de la liste ; une restauration ultérieure d'une `Version` d'un `Tableau` tiers contenant un ancien verrou de `ancien-membre` reste fonctionnelle (`REQ-15`, `REQ-22`).

### UJ-3 — Planifier un redémarrage depuis l'onglet dédié sans régression
- **Protagoniste :** Gilles (`Administrateur`).
- **Point de départ :** Popup `Paramètres` ouverte.
- **Étapes :**
  1. Gilles clique sur l'`Onglet Redémarrage` (`REQ-01`).
  2. Il retrouve à l'identique le bouton « Redémarrer maintenant (30 s) », le sélecteur d'heure exacte, le bouton « Planifier » et l'affichage verbatim du message serveur (`REQ-21`).

### Flux alternatifs et droits
- **Annulation :** Annuler, presser `Échap` ou cliquer hors du `Popup de confirmation` ferme uniquement ce popup et ramène Gilles sur l'`Onglet Comptes` sans déclencher de suppression (`REQ-16`).
- **Erreur serveur :** En cas de refus ou d'erreur (403/404/409/500), le `Popup de confirmation` se ferme, le message serveur s'affiche tel quel dans la bannière d'`Onglet Comptes` et la liste se rafraîchit en cas de compte introuvable (`REQ-17`, `REQ-18`, `REQ-19`).
- **Non-administrateur :** L'entrée `Paramètres` reste masquée côté interface et tout appel direct est refusé par `roleGate` (`INV-1`, `REQ-17`).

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

## Rules, edge cases and failure modes

| Cas | Comportement du produit | Exigence |
| --- | --- | --- |
| Appel de suppression par un non-administrateur | Refus 403 « Réservé aux administrateurs. » via `roleGate` (`INV-1`), aucune écriture. | `REQ-17` |
| Appel API direct ciblant soi-même | Refus 409 nommé (« Impossible de supprimer votre propre compte. »), aucune écriture (`INV-5`). | `REQ-17` |
| Appel API direct ciblant le dernier administrateur | Refus 409 « Au moins un administrateur est requis. » (`INV-5`), aucune écriture. | `REQ-17` |
| Compte déjà supprimé (concurrence / double-clic) | Bouton désactivé en vol ; sur 404 « Utilisateur introuvable. », fermeture du popup, bannière d'erreur dans `Onglet Comptes` et rafraîchissement de la liste. | `REQ-17`, `REQ-18`, `REQ-19` |
| Compte supprimé connecté sur un board | `Session` supprimées en base + connexions WebSocket fermées immédiatement (libération présence et réservations d'édition, `INV-6`). | `REQ-10`, `REQ-11` |
| Compte supprimé détient un verrou simple ou protégé sur le tableau d'autrui | Verrou remis à `none` dans la transaction, que la case collaborative soit cochée ou non. | `REQ-11` |
| Notifications émises (`actor`) ou reçues par le compte supprimé | Nettoyées/supprimées dans la transaction sans erreur de contrainte référentielle ni entrée fantôme chez autrui. | `REQ-10` |
| Élément d'autrui modifié en dernier par le compte supprimé | Attribution de dernière édition détachée proprement sans l'attribuer par erreur à un autre membre ni bloquer la suppression. | `REQ-10`, `REQ-12` |
| Case collaborative décochée (défaut) | Ses propres `Tableau` sont détruits ; ses éléments (y compris post-it) et commentaires sur les `Tableau` d'autrui restent visibles avec auteur « Compte supprimé ». | `REQ-10`, `REQ-12` |
| Case collaborative cochée — cadre ou fil de commentaires sur tableau d'autrui | Ses éléments et commentaires sur `Tableau` d'autrui sont supprimés (y compris si verrouillés) ; les éléments d'autrui dans un cadre supprimé sont détachés sur le tableau, et une racine de fil ayant des réponses d'autrui est anonymisée en « Compte supprimé » plutôt que de détruire les réponses d'autrui. | `REQ-13`, `REQ-14` |
| Restauration ultérieure d'une `Version` contenant un verrou du compte supprimé | L'élément restauré revient déverrouillé sans erreur de contrainte référentielle. | `REQ-15` |
| Aucun autre compte sur l'installation / recherche sans résultat | `Onglet Comptes` affiche respectivement « Aucun autre compte enregistré. » ou « Aucun compte ne correspond à « … ». » ; vider la recherche recharge toute la liste alphabétique. | `REQ-03`, `REQ-20` |
| Touche `Échap` / Annuler / clic extérieur sur `Popup de confirmation` | Ferme uniquement `Popup de confirmation` (ni `Paramètres`, ni fuite clavier vers le canvas). | `REQ-16` |
| Échec inattendu / rollback transactionnel | Rollback SQLite atomique (`INV-6`), fermeture de `Popup de confirmation` et message d'erreur visible dans `Onglet Comptes`. | `REQ-18` |
| Bascule `Comptes` ↔ `Redémarrage` | Conserve la popup ouverte ; les contrôles de redémarrage immédiat (30 s) et planifié restent intacts (`INV-8`). | `REQ-01`, `REQ-21` |

## Instrumentation

- **Validation de `OKR-1 -> Good` (couverte par `REQ-22` et `REQ-23`) :**
  - **Tests serveur (`server/tests`) :** vérifient l'atomicité transactionnelle, la coupure des sessions HTTP et WebSocket (présence + réservations), la levée des verrous sur tableaux tiers, la suppression des tableaux possédés et notifications, les deux modes collaboratifs (conservation sous « Compte supprimé » vs purge avec détachement des enfants d'autrui et préservation des réponses d'autrui), la restauration de `Version` après suppression d'un verrouilleur, et les refus nommés 403/404/409 (`INV-1`, `INV-5`, `INV-6`).
  - **Tests E2E Playwright (`web/tests-e2e`) :** vérifient les onglets `Comptes` / `Redémarrage`, la hauteur bornée scrollable sans troncature à 8 comptes, l'ordre alphabétique initial/filtré/après vidage de recherche, les états vides, le `Popup de confirmation` (case décochée par défaut, « Supprimer définitivement », annulation `Échap`, affichage d'erreur), la disparition immédiate du compte supprimé et la non-régression de l'`Onglet Redémarrage` (`INV-7`, `INV-8`).
  - **Lecture :** logs CI et recette directe de l'`Administrateur` dans `Paramètres`.

## Seams

| Autre système / module | Ce que cet epic consomme ou expose | Propriétaire | Comportement en cas d'indisponibilité / erreur |
| --- | --- | --- | --- |
| Gouvernance des comptes (`initiative-roles-administration`, E01) | Réutilise `roleGate` (`INV-1`), l'exclusion serveur du compte courant et les actions `Promouvoir` / `Rétrograder`. | Existant (E01) | Refus 401/403 affiché tel quel dans `Onglet Comptes` ; aucune action mutante exécutée. |
| Planification de redémarrage (`initiative-roles-administration`, E02) | Héberge les contrôles existants dans `Onglet Redémarrage` sans modifier leurs contrats API ni messages serveur. | Existant (E02) | Refus 400/403 et mode « redémarrage manuel » inchangés (`INV-8`). |
| Tableaux, éléments, commentaires, verrous et versions | Supprime en cascade les tableaux possédés (sans balayage spéculatif des images sur disque), lève les verrous, gère le mode collaboratif (détachement ou purge) et tolère les anciens verrous à la restauration de `Version`. | Existant (E01/E02/E03) | Rollback transactionnel complet en cas d'erreur SQLite ; erreur remontée dans `Onglet Comptes`. |
| Sessions et présence temps réel | Supprime les sessions en base et ferme les connexions WebSocket actives du compte supprimé (libérant présence et réservations d'édition). | Existant (E01/epic-temps-reel-equipe) | Rejet 401 immédiat et déconnexion WS active ; aucune session ni réservation résiduelle. |

## Chunky story slice map

### Story 1 — Onglets dans Paramètres et liste alphabétique compacte des comptes
- **Outcome :** L'`Administrateur` ouvre une popup `Paramètres` structurée en deux onglets (`Comptes` actif par défaut, `Redémarrage` conservant intégralement le redémarrage 30 s et la planification), consulte immédiatement tous les autres comptes triés de A à Z dans une zone scrollable à hauteur bornée sans troncature à 8 lignes, filtre et réinitialise la recherche par pseudo, voit les états vides explicites et continue de promouvoir/rétrograder.
- **Parcours livrés :** `UJ-1` (étapes 1–3), `UJ-3` (complet).

### Story 2 — Suppression unitaire d'un compte, popup de confirmation et purge transactionnelle
- **Outcome :** L'`Administrateur` supprime un compte fantôme depuis sa ligne via un `Popup de confirmation` (« Supprimer définitivement » + case « Supprimer le contenu collaboratif » décochée par défaut) qui exécute côté serveur une suppression atomique gardée (`INV-1`, `INV-5`..`INV-7`), coupe ses sessions et connexions temps réel, supprime ses tableaux et notifications, lève ses verrous partout, conserve (« Compte supprimé ») ou purge son contenu collaboratif sans détruire les contributions d'autrui, et garantit la restauration sûre des `Version` historiques.
- **Parcours livrés :** `UJ-1` (étapes 3–5), `UJ-2` (complet), annulation et gestion d'erreurs.

### Matrice de couverture 100 % des exigences et invariants

| ID | Exigence / Invariant | Story propriétaire |
| --- | --- | --- |
| `INV-1` | Enforcement serveur (hérité) | Story 1, Story 2 |
| `INV-5` | Protection du compte courant et du dernier administrateur | Story 2 |
| `INV-6` | Atomicité et coupure de session | Story 2 |
| `INV-7` | Confirmation avant suppression définitive | Story 2 |
| `INV-8` | Préservation du redémarrage planifié | Story 1 |
| `REQ-01` | Navigation par onglets | Story 1 |
| `REQ-02` | Hauteur compacte bornée | Story 1 |
| `REQ-03` | Chargement initial alphabétique | Story 1 |
| `REQ-04` | Filtrage par pseudo | Story 1 |
| `REQ-05` | Exclusion du compte courant | Story 1 |
| `REQ-06` | Maintien des actions de rang | Story 1 |
| `REQ-07` | Suppression unitaire uniquement | Story 2 |
| `REQ-08` | Ouverture du popup de confirmation | Story 2 |
| `REQ-09` | Option collaborative décochée par défaut | Story 2 |
| `REQ-10` | Suppression atomique et coupure temps réel | Story 2 |
| `REQ-11` | Coupure temps réel et levée des verrous | Story 2 |
| `REQ-12` | Conservation du contenu collaboratif | Story 2 |
| `REQ-13` | Purge du contenu collaboratif | Story 2 |
| `REQ-14` | Préservation du contenu d'autrui en purge | Story 2 |
| `REQ-15` | Restauration sûre des versions historiques | Story 2 |
| `REQ-16` | Annulation sûre du popup | Story 2 |
| `REQ-17` | Refus serveur nommés | Story 2 |
| `REQ-18` | Gestion client des erreurs de suppression | Story 2 |
| `REQ-19` | Verrouillage en vol anti double-clic | Story 2 |
| `REQ-20` | États vides explicites | Story 1 |
| `REQ-21` | Préservation de l'onglet Redémarrage | Story 1 |
| `REQ-22 (OKR-1)` | Retrait immédiat de la liste | Story 2 |
| `REQ-23 (OKR-1)` | Preuve d'intégrité après suppression | Story 2 |

Couverture vérifiée : 23/23 exigences (`REQ-01` à `REQ-23`, y compris `OKR-1 -> Good`) et 5/5 invariants (`INV-1`, `INV-5`..`INV-8`) affectés — zéro élément non couvert.

## Open questions

Aucune question ouverte bloquante.
