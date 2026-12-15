---
id: 2
type: story
title: "Suppression unitaire d'un compte, popup de confirmation et purge transactionnelle"
parent: epic-gestion-comptes-admin
covers: [REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14, REQ-15, REQ-16, REQ-17, REQ-18, REQ-19, REQ-22, REQ-23]
okrs: [OKR-1]
invariants: [INV-1, INV-5, INV-6, INV-7]
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
after: [1]
refined: false
hitl: false
risk: high
---

# Suppression unitaire d'un compte, popup de confirmation et purge transactionnelle

## Description

S'appuyant sur la coque à onglets, le focus de recherche séparé et le rafraîchissement préservant la bannière d'erreur livrés par la story 1, l'administrateur supprime définitivement un compte depuis sa ligne après confirmation (option collaborative décochée par défaut) et voit la ligne disparaître immédiatement. Côté serveur, la transaction atomique coupe sessions et connexions temps réel, supprime tableaux possédés et notifications, lève tous les verrous, conserve (« Compte supprimé ») ou purge le contenu collaboratif sans détruire celui d'autrui, et tolère la restauration des versions historiques.

## Requirements

- **REQ-07 — Suppression unitaire uniquement :** WHILE `Onglet Comptes` affiche un `Compte`, `Onglet Comptes` shall afficher un bouton unitaire `Supprimer` sans case à cocher ni sélection multiple.
- **REQ-08 — Ouverture du popup de confirmation :** WHEN un `Administrateur` clique `Supprimer`, `Paramètres` shall ouvrir `Popup de confirmation` affichant le pseudo cible et « Supprimer définitivement ».
- **REQ-09 — Option collaborative décochée par défaut :** WHEN `Popup de confirmation` s'ouvre, `Popup de confirmation` shall initialiser la case « Supprimer le contenu collaboratif » décochée par défaut.
- **REQ-10 — Suppression atomique des données propres :** WHEN un `Administrateur` confirme la suppression, le serveur shall supprimer atomiquement le `Compte`, ses `Session`, ses `Tableau`, favoris, mentions et notifications liées.
- **REQ-11 — Coupure temps réel et levée des verrous :** WHEN le serveur valide une suppression de `Compte`, le serveur shall couper ses connexions temps réel et lever tous ses `Verrou` et réservations.
- **REQ-12 — Conservation du contenu collaboratif :** WHILE « Supprimer le contenu collaboratif » est décochée, le serveur shall conserver ses contributions sur les `Tableau` d'autrui sous « Compte supprimé ».
- **REQ-13 — Purge du contenu collaboratif :** WHILE « Supprimer le contenu collaboratif » est cochée, le serveur shall supprimer ses éléments et commentaires créés sur les `Tableau` d'autrui.
- **REQ-14 — Préservation du contenu d'autrui en purge :** WHILE « Supprimer le contenu collaboratif » est cochée, le serveur shall détacher les éléments d'autrui des cadres supprimés et anonymiser tout fil avec réponses d'autrui.
- **REQ-15 — Restauration sûre des versions historiques :** IF une `Version` restaurée porte un `Verrou` d'un `Compte` supprimé, THEN le serveur shall restaurer l'élément déverrouillé sans erreur.
- **REQ-16 — Annulation sûre du popup :** WHEN un `Administrateur` annule `Popup de confirmation` par bouton, `Échap` ou clic extérieur, `Paramètres` shall fermer seul ce popup sans supprimer le `Compte`.
- **REQ-17 — Refus serveur nommés :** IF une suppression échoue sur rôle, paramètre, soi-même, dernier `Administrateur` ou cible inconnue, THEN le serveur shall renvoyer un refus nommé.
- **REQ-18 — Gestion client des erreurs :** IF une requête de suppression échoue, THEN `Paramètres` shall fermer `Popup de confirmation`, afficher l'erreur serveur dans `Onglet Comptes` et rafraîchir sur `404`.
- **REQ-19 — Verrouillage en vol anti double-clic :** WHILE une requête de suppression est en cours, `Popup de confirmation` shall désactiver ses actions et ignorer `Échap` et le clic extérieur.
- **REQ-22 (OKR-1) — Retrait immédiat de la liste :** WHEN le serveur valide la suppression, `Onglet Comptes` shall retirer immédiatement le `Compte` supprimé de la liste sans réinsertion par requête antérieure.
- **REQ-23 (OKR-1) — Preuve d'intégrité après suppression :** WHEN la suite automatisée supprime un `Compte`, les tests shall vérifier zéro `Session`, zéro connexion temps réel, zéro `Tableau` possédé et zéro `Verrou` résiduel.

## Invariants & Boundaries

- Binding invariants: `INV-1` (enforcement serveur administrateur), `INV-5` (protection du compte courant et du dernier administrateur), `INV-6` (atomicité et coupure de session), `INV-7` (confirmation avant suppression définitive).
- Must not change: onglets, hauteur fixe, tri/filtre et actions de rang de la story 1 ; `Onglet Redémarrage` (`INV-8`) ; conservation des fichiers images sur disque ; restauration des verrous posés par des comptes encore actifs ; droits de suppression d'un commentaire anonymisé (créateur du tableau autorisé, tiers refusé).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| `REQ-07` | Affichage de la liste des comptes dans `Onglet Comptes` | Chaque ligne porte un bouton unitaire `Supprimer` discret (rouge au survol/focus), aucune case à cocher ni action en lot | Test E2E Playwright |
| `REQ-08` / `REQ-09` / `INV-7` | Clic sur `Supprimer` sur une ligne, puis réouverture après avoir coché puis annulé | Aucune requête destructive avant validation ; `Popup de confirmation` empilé affiche le pseudo en gras, `Annuler` focalisé, la case « Supprimer le contenu collaboratif » réinitialisée décochée avec sous-texte dynamique, et « Supprimer définitivement » lisible en thèmes clair et sombre | Test E2E Playwright |
| `REQ-10` / `REQ-11` / `INV-6` | Suppression confirmée d'un compte connecté (WS actif, présence, réservation, sessions, tableaux possédés, favoris, mentions, notifications émises/reçues, verrous simples et protégés sur tableaux tiers) | Réponse `204`, transaction atomique (rollback total sur erreur injectée), connexions WS fermées en `4401` sans double capture fin-de-session, présence/réservations libérées, verrous remis à déverrouillé et diffusés en temps réel aux tableaux tiers | Test d'intégration serveur + temps réel |
| `REQ-12` | Suppression avec case collaborative décochée (défaut) | Tableaux possédés détruits ; post-it, éléments (création et dernière édition) et commentaires sur tableaux tiers conservés sous « Compte supprimé » ; post-it conservé reste éditable, copiable et annulable (`Ctrl+Z`), tandis que les lignes sans auteur historique gardent `—` et toute saisie manuelle de « Compte supprimé » est refusée (`400`) | Test d'intégration serveur + migration + E2E Playwright |
| `REQ-13` / `REQ-14` | Suppression avec case collaborative cochée sur tableaux tiers (cadre contenant des éléments d'autrui, éléments verrouillés par autrui, fil avec réponses d'autrui, fil solo, dernière édition sur élément d'autrui) | Éléments et commentaires du compte supprimés et diffusés en temps réel ; éléments d'autrui détachés des cadres supprimés ; fil racine avec réponses d'autrui anonymisé en « Compte supprimé » sans perdre les réponses d'autrui ; dernière édition sur élément d'autrui attribuée à « Compte supprimé » | Test d'intégration serveur + temps réel |
| `REQ-15` | Restauration d'une `Version` contenant un verrou posé par le compte supprimé et un verrou posé par un compte encore actif | Copie restaurée sans erreur FK : élément du compte supprimé restauré déverrouillé, élément du compte actif restauré avec son verrou intact | Test d'intégration serveur |
| `REQ-16` | Ouverture de `Popup de confirmation` puis clic `Annuler`, clic `✕`, touche `Échap` ou clic sur le voile extérieur | Seul `Popup de confirmation` se ferme (`Paramètres` reste ouvert), aucun appel serveur émis, focus rendu au bouton `Supprimer` source, `Tab` confiné tant qu'ouvert | Test E2E Playwright |
| `REQ-17` / `INV-1` / `INV-5` | Appels directs de suppression : sans session, non-admin, option collaborative invalide, cible inconnue, dernier admin, soi-même (avec ≥ 2 admins) | Refus nommés exacts sans écriture en base : `401` « Non authentifié. », `403` « Réservé aux administrateurs. », `400` « Paramètre « purgeCollaborative » invalide : vrai ou faux attendu. », `404` « Utilisateur introuvable. », `409` « Au moins un administrateur est requis. », `409` « Impossible de supprimer votre propre compte. » | Test d'intégration serveur |
| `REQ-18` / `REQ-19` | Requête de suppression lente puis échec `404` ou `409` ou erreur réseau | En vol : bouton passe à « Suppression… », actions et case désactivées, `Échap` et clic extérieur ignorés ; sur échec : popup fermé, erreur serveur verbatim affichée dans `Onglet Comptes`, et liste rafraîchie sur `404` en conservant la bannière visible | Test E2E Playwright |
| `REQ-22 (OKR-1)` | Validation de suppression (`204`) y compris avec une recherche antérieure lente en vol | `Popup de confirmation` fermé, ligne retirée immédiatement sans réinsertion par une réponse antérieure, focus rendu à la recherche | Test E2E Playwright |
| `REQ-23 (OKR-1)` | Suite d'intégration complète après migration idempotente 12 étapes et suppression dans les deux modes | Vérifie zéro `Session`, zéro connexion WS active, zéro `Tableau` possédé, zéro `Verrou` résiduel, zéro violation d'intégrité référentielle et restauration `Version` réussie | Suite d'intégration et de migration serveur |

Verify: Depuis Onglet Comptes, l'administrateur supprime un compte connecté après confirmation dans les deux modes (case collaborative décochée puis cochée) : la ligne disparaît immédiatement, l'onglet ouvert du compte cible est déconnecté, un tableau tiers affiche les contributions conservées sous « Compte supprimé » ou retire les contributions purgées sans toucher à celles d'autrui, Annuler/Échap ne supprime rien, et les tests serveur prouvent zéro session/WS/tableau possédé/verrou résiduel, la restauration sûre d'une version historique et les refus 403/404/409.

## References

- parent — _bmad-output/epic-gestion-comptes-admin/epic-gestion-comptes-admin.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#information-architecture
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#key-flows
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#state-patterns
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#component-patterns
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#voice-and-tone
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#accessibility-floor
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md#responsive--platform
- design — _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#story-seam-contracts
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#data-schema-and-migrations
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#component-and-state-flows
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#invariants-and-decisions (AD-7..AD-12)

## Notes

- Decision: 2026-12-15 — vérification complémentaire au-delà des critères unitaires (risque `high`, issue des Notes de l'epic) : avant mise en service, rejouer la migration des commentaires et éléments, les deux modes de suppression et une restauration de `Version` sur une copie d'une base SQLite existante (voir `arch-epic`, section Data schema and migrations).
