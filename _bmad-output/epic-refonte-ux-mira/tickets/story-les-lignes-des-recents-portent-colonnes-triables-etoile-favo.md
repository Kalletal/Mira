---
id: 10
type: story
title: "Les lignes des récents portent colonnes triables, étoile favori et menu ⋮ fonctionnel"
parent: epic-refonte-ux-mira
covers: [REQ-26, REQ-27, REQ-28, REQ-29, REQ-30, REQ-31, REQ-32, REQ-33, REQ-36]
okrs: [OKR-2]
invariants: [INV-2]
context: [_bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png, app/web/src/views/HomeView.tsx, app/server/app.ts]
after: [8]
refined: true
hitl: false
risk: medium
---

# Les lignes des récents portent colonnes triables, étoile favori et menu ⋮ fonctionnel

## Description

Le tableau des récents de l'accueil devient actionnable comme chez Miro : trois informations par ligne (Nom + pastille couleur, Dernière ouverture, Propriétaire), une étoile favori persistée côté serveur, et un menu ⋮ en fin de ligne dont les cinq entrées fonctionnent dès cette story. « Dupliquer » et « Partager » sont hors périmètre (Boundaries epic).

## Requirements

- **REQ-26 — Colonnes récents :** WHEN l'accueil affiche la liste des récents, l'app shall présenter par ligne Nom (+ pastille couleur), Dernière ouverture (date) et Propriétaire (pseudo du créateur).
- **REQ-27 — Tri en-têtes :** WHEN l'utilisateur clique un en-tête de colonne, l'app shall trier les lignes sur cette colonne ; IF recliqué THEN inverser le sens.
- **REQ-28 — Menu ⋮ de ligne :** WHEN l'utilisateur active le menu ⋮ en fin de ligne, l'app shall proposer Ouvrir dans un nouvel onglet · Renommer · Détails du tableau · Copier le lien du tableau · Supprimer ; Échap et clic-hors ferment avec focus restitué.
- **REQ-29 — Modal renommer :** WHEN « Renommer » est choisi, l'app shall ouvrir le modal centré de la capture au nom pré-sélectionné dans un champ focussable.
  - Si Enregistrer est validé, l'app shall persister le nouveau nom côté serveur et afficher le nouveau nom sur la ligne ; IF le PATCH échoue THEN afficher le toast de refus nommé en gardant l'ancien nom (INV-2).
  - WHEN Annuler, Échap ou la croix sont activés, le modal shall se fermer sans rien persister.
- **REQ-30 — Modal détails :** WHEN « Détails du tableau » est choisi, l'app shall afficher Nom avec crayon, Propriétaire, Date de création et Dernière modification dans un modal fermé par Échap ou clic-hors.
  - WHEN le crayon à côté du nom est activé, l'app shall ouvrir le même flux de renommage puis afficher le nouveau nom dans les détails.
- **REQ-31 — Copier le lien :** WHEN « Copier le lien du tableau » est choisi, l'app shall copier l'URL du board et afficher un toast « Lien copié » en haut de fenêtre ; IF la copie échoue THEN afficher un toast d'erreur nommé (INV-2).
- **REQ-32 — Suppression irréversible :** WHEN « Supprimer » est choisi, l'app shall ouvrir le modal « Supprimer le tableau ? » de la capture avec « Cette action est irréversible. » et le nom du board en gras ; Annuler ferme sans rien supprimer.
  - WHEN la confirmation Supprimer est validée, l'app shall supprimer définitivement le board côté serveur et retirer sa ligne des récents.
- **REQ-32 bis — Tableau supprimé :** IF un board supprimé est ouvert ensuite, THEN l'app shall afficher « Tableau introuvable. » (REQ-24).
- **REQ-33 — Étoile favori :** WHEN l'utilisateur bascule l'étoile en fin de ligne, l'app shall persister ce favori côté serveur pour son utilisateur ; un rechargement restaura l'état rempli/vide de chaque étoile.
- **REQ-36 — Contrôles au survol :** WHILE le pointeur ou le focus clavier survole une ligne des récents, l'app shall afficher l'étoile et le menu ⋮ en fin de ligne ; hors survol ils restent masqués (captures repos/survol 2026-12-12).

## Invariants & Boundaries

- Binding invariants : `INV-2` — refus nommés préservés (échec serveur → toast nommé, état visuel restauré)
- Must not change : la bascule liste/tuiles et le clic ligne ouvrant le board de la story 8 ; le menu ⋮ dans la pilule du board ouvert (REQ-08) ; le moteur canvas.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-26] | Des boards récents existent, vue liste affichée | Colonnes Nom (+ pastille), Dernière ouverture et Propriétaire remplies par ligne | Test navigateur |
| [REQ-27] | Clic sur l'en-tête « Dernière ouverture », puis reclique | Lignes triées date croissante, puis ordre inversé au second clic | Test navigateur |
| [REQ-28] | Ouverture du ⋮ de ligne ; Échap | Cinq entrées proposées dans l'ordre donné ; fermeture avec focus rendu sur le bouton ⋮ | Test navigateur + clavier |
| [REQ-29] | Renommer → nouveau nom → Enregistrer ; puis annulation | Nouveau nom persisté après rechargement ; Annuler/Échap laissent l'ancien nom | Test navigateur + GET serveur |
| [REQ-29 refus] | PATCH de renommage forcé en échec | Toast nommé affiché, ancien nom restauré sur la ligne (INV-2) | Negative test |
| [REQ-30] | Détails du tableau ; clic crayon → renommer | Nom/crayon, Propriétaire, Date de création, Dernière modification affichés ; renommage abouti reflété dans le modal | Test navigateur |
| [REQ-31] | Copier le lien du tableau | Press-papier = URL du board, toast « Lien copié » haut de fenêtre ; refus presse-papier → toast d'erreur nommé | Test navigateur |
| [REQ-32] | Supprimer → confirmation ; puis Annuler sur une autre ligne | Board définitivement absent côté serveur et des récents ; Annuler laisse le board intact | Test navigateur + GET /api/boards |
| [REQ-32 bis] | Ouvrir l'URL d'un board supprimé | Carte « Tableau introuvable. » avec retour accueil | Test navigateur |
| [REQ-33] | Basculer une étoile puis recharger la page | État rempli persistant par utilisateur, indépendamment des autres lignes | Test navigateur + GET serveur |
| [REQ-36] | Pointeur sur une ligne, puis retrait ; Tab sur la ligne | Étoile et ⋮ apparaissent au survol/focus, masqués sinon ; menu accessible au clavier | Test navigateur + clavier |

Verify: depuis l'accueil — trier par Dernière ouverture, renommer un board via son ⋮, étoiler un autre board, supprimer un troisième après confirmation, puis recharger : colonnes triées, nouveau nom affiché, étoile allumée, ligne disparue.

## References

- parent — _bmad-output/epic-refonte-ux-mira/epic-refonte-ux-mira.md, sections Requirements (REQ-26…REQ-33) + Notes (décisions 2026-12-12)
- capture — _bmad-output/epic-refonte-ux-mira/miro-modal-renommer-tableau-2026-12-12.png, miro-modal-details-tableau-2026-12-12.png, miro-modal-supprimer-tableau-2026-12-12.png (modals cibles)
- capture — _bmad-output/epic-refonte-ux-mira/miro-lignes-recents-repos-2026-12-12.png, miro-lignes-recents-survol-2026-12-12.png (lignes récents : état repos vs survol)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (Board-row)
- code — app/server/app.ts (GET/PATCH /api/boards existants ; lastOpenedAt déjà exposé au DTO)

## Notes

- Decision: 2026-12-12 — « Propriétaire » = pseudo du créateur dérivé de boards.user_id ; aucune notion d'espace ni de classification n'existe dans l'app.