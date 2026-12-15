---
id: 1
type: story
title: "Onglets dans Paramètres et liste alphabétique compacte des comptes"
parent: epic-gestion-comptes-admin
covers: [REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-20, REQ-21]
okrs: [OKR-1]
invariants: [INV-1, INV-8]
context:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/EXPERIENCE.md
  - _bmad-output/epic-gestion-comptes-admin/ux-epic-gestion-comptes-admin/mockups/key-settings-accounts.html
  - _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md
after: []
refined: true
hitl: false
risk: medium
---

# Onglets dans Paramètres et liste alphabétique compacte des comptes

## Description

L'administrateur ouvre `Paramètres` sur deux onglets (`Comptes` actif par défaut, `Redémarrage` intact sans saut vertical) et parcourt tous les autres comptes triés A→Z dans une zone scrollable compacte avec filtre, états vides explicites et `Promouvoir`/`Rétrograder`. Cette story prépare aussi la coque à onglets, le focus de recherche séparé et le rafraîchissement de liste préservant la bannière d'erreur consommés par la story 2.

## Requirements

- **REQ-01 — Navigation par onglets :** WHEN un `Administrateur` ouvre `Paramètres`, `Paramètres` shall afficher les onglets `Comptes` et `Redémarrage` avec `Comptes` actif par défaut.
- **REQ-02 — Hauteur compacte bornée :** `Paramètres` shall borner la liste d'`Onglet Comptes` dans une zone scrollable à hauteur fixe (`240 px`) sans saut vertical entre onglets.
- **REQ-03 — Chargement initial alphabétique :** WHEN un `Administrateur` ouvre `Onglet Comptes` ou vide la recherche, le serveur shall renvoyer tous les autres `Compte` triés A→Z insensible à la casse.
- **REQ-04 — Filtrage par pseudo :** WHEN un `Administrateur` saisit une recherche dans `Onglet Comptes`, le serveur shall renvoyer les `Compte` correspondants triés A→Z insensible à la casse.
- **REQ-05 — Exclusion du compte courant :** Le serveur shall exclure le `Compte` de l'`Administrateur` appelant des résultats d'`Onglet Comptes`, avec ou sans filtre de recherche.
- **REQ-06 — Maintien des actions de rang :** WHILE `Onglet Comptes` affiche un `Compte`, `Onglet Comptes` shall afficher les actions `Promouvoir` ou `Rétrograder` sur sa ligne.
- **REQ-20 — États vides explicites :** IF la liste complète ou filtrée d'`Onglet Comptes` est vide après réponse, THEN `Onglet Comptes` shall afficher le message d'état vide attendu.
- **REQ-21 — Préservation de l'onglet Redémarrage :** WHEN un `Administrateur` ouvre `Onglet Redémarrage`, `Paramètres` shall afficher le redémarrage 30 s, la planification horaire et les retours serveur intacts.

## Invariants & Boundaries

- Binding invariants: `INV-1` (enforcement serveur administrateur), `INV-8` (préservation du redémarrage planifié).
- Must not change: contrats API et retours serveur du redémarrage dans `Onglet Redémarrage` ; règles de promotion/rétrogradation et refus du dernier administrateur ; masquage de `Paramètres` aux non-administrateurs ; jetons globaux de `DESIGN.md`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| `REQ-01` | Ouverture de `Paramètres` par un `Administrateur`, puis bascule clic et `←`/`→` | Deux onglets ARIA (`Comptes` actif par défaut, `Redémarrage` voisin), filtres et états de redémarrage conservés au changement d'onglet | Test E2E Playwright |
| `REQ-02` | Base comptant plus de 8 autres comptes (ex. 12), bascule `Comptes` ↔ `Redémarrage`, thèmes clair et sombre | Les 12 comptes sont tous accessibles dans la boîte scrollable fixe `240 px` (aucune troncature à 8, aucun débordement) avec `0 px` de saut vertical entre onglets | Test E2E Playwright + revue visuelle maquette |
| `REQ-03` | Ouverture d'`Onglet Comptes` avec pseudos à casse mixte, puis saisie et effacement du filtre | Chargement initial avec 4 lignes skeleton sans flash d'état vide, puis liste complète A→Z insensible à la casse ; vider la recherche recharge toute la liste A→Z | Test d'intégration serveur + E2E Playwright |
| `REQ-04` | Saisie d'un fragment de pseudo (casse libre) ou de caractères `%` / `_` | Seuls les `Compte` correspondants (échappement littéral) reviennent triés A→Z insensible à la casse ; une réponse lente antérieure n'écrase jamais la plus récente | Test d'intégration serveur + E2E Playwright |
| `REQ-05` / `INV-1` | Lecture de la liste par un admin (avec/sans filtre), par un non-admin, et sans session | Le compte courant de l'admin n'apparaît jamais ; un non-admin reçoit `403` « Réservé aux administrateurs. » et ne voit pas `Paramètres` ; sans session reçoit `401` « Non authentifié. » | Test d'intégration serveur + E2E Playwright |
| `REQ-06` | Clic `Promouvoir` / `Rétrograder` sur une ligne ; tentative de rétrograder le dernier admin | Le rang et la pastille `Administrateur` se mettent à jour avec verrouillage des boutons en vol ; le refus serveur `409` « Au moins un administrateur est requis. » s'affiche tel quel | Test d'intégration serveur + E2E Playwright |
| `REQ-20` | Aucun autre compte en base ; recherche sans correspondance | Affiche respectivement « Aucun autre compte enregistré. » et « Aucun compte ne correspond à « {recherche} ». » sans bannière d'erreur | Test E2E Playwright |
| `REQ-21` / `INV-8` | Ouverture d'`Onglet Redémarrage`, déclenchement immédiat 30 s, planification horaire valide et heure passée | Bouton 30 s, champ heure, bouton `Planifier` et retours serveur verbatim (succès, mode manuel, refus `400`/`403`) fonctionnent sans régression | Test d'intégration serveur + E2E Playwright |
| Couture `AD-12` (vers story 2) | Navigation `Tab`/`Échap` dans `Paramètres`, focus initial, rafraîchissement avec préservation d'erreur | Focus initial sur la recherche dissocié de l'écouteur clavier, `Tab` confiné, `Échap` ferme la fenêtre sans fuite vers le canvas, rafraîchissement préservant une bannière d'erreur active | Test E2E Playwright |

Verify: Un administrateur ouvre Paramètres avec plus de 8 autres comptes, voit Comptes actif par défaut avec tous les autres comptes (hors le sien) triés A→Z dans la boîte scrollable compacte, filtre puis vide la recherche, vérifie les états vides et Promouvoir/Rétrograder, puis bascule sur Redémarrage où le redémarrage 30 s et la planification horaire restent intacts sans saut vertical.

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
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#component-and-state-flows
- architecture — _bmad-output/epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin/arch-epic-gestion-comptes-admin.md#invariants-and-decisions (AD-12)

## Notes

- Decision: 2026-12-15 — REQ-06 lu avec l'utilisateur : chaque ligne de compte porte un bouton bascule unique (`Promouvoir` / `Rétrograder`, libellé selon le rang) et le bouton unitaire `Supprimer` ; la formulation PRD « les boutons Promouvoir et Rétrograder » signifie que les deux actions de rang restent disponibles, pas deux boutons côte à côte. Comportement existant (`SettingsDialog`) conservé tel quel.
