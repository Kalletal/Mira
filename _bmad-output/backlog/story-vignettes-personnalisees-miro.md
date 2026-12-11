---
type: story
title: "Le propriétaire personnalise la vignette d'un board : zone du tableau ou image uploadée, façon Miro"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
refined: true
hitl: false
risk: medium # première écriture serveur (asset vignette par board) + upload ; si faux, perte de confiance sur les données des boards
---

# Le propriétaire personnalise la vignette d'un board : zone du tableau ou image uploadée, façon Miro

## Description

Parité complète avec le mécanisme réel de Miro (« change board thumbnail ») : depuis un point d'entrée visible sur la carte des récents, le propriétaire choisit soit une **zone du board** qui devient l'aperçu, soit uploade une **image**. La vignette personnalisée remplace l'illustration par défaut (`story-illustrations-defaut-colorees`) et persiste côté serveur. Rappel vérifié 2026-12 : Miro ne fait PAS d'aperçu automatique du contenu — uniquement sélection manuelle ou upload ([community Miro, oct. 2026](https://community.miro.com/ask-the-community-45/lost-thumbnails-and-where-to-change-them-29391)).

## Requirements

- **REQ-01 — Point d'entrée carte :** WHEN le menu ⋮ d'une tuile des récents s'ouvre THEN il shall proposer « Choisir une zone » et « Uploader une image ».
- **REQ-02 — Sélection d'une zone :** WHEN un rectangle est confirmé sur le board THEN Mira shall mémoriser cette zone comme vignette du board.
- **REQ-03 — Upload d'image :** WHEN une image PNG/JPEG valide est envoyée THEN Mira shall l'afficher comme vignette dans les tuiles des récents.
- **REQ-04 — Refus explicite :** IF un format ou une taille refusés arrive THEN le serveur shall refuser avec un message explicite — vignette existante inchangée.
- **REQ-05 — Persistance :** WHEN l'accueil est rouvert dans une session suivante THEN la vignette personnalisée du board shall s'afficher à nouveau.
- **REQ-06 — Retour au défaut :** WHEN « Revenir à l'illustration par défaut » est choisi THEN la carte shall afficher de nouveau l'illustration colorée par défaut.
- **REQ-07 — Créateur côté serveur :** WHEN un board est créé THEN le serveur shall enregistrer son créateur (migration additive idempotente, précédent S8).
- **REQ-08 — Refus côté serveur :** IF une demande de vignette émane d'un membre non-créateur THEN le serveur shall la refuser avec un message explicite.
- **REQ-09 — Menu réservé au créateur :** WHEN le menu ⋮ d'un board s'ouvre pour un non-créateur THEN Mira shall omettre ses actions de vignette.
- **REQ-10 — Exceptions tableaux existants :** WHILE un board n'a pas de créateur enregistré THEN Mira shall autoriser la personnalisation par tout membre connecté.

## Invariants & Boundaries

- Must not change : aucun aperçu automatique du contenu des boards — la vignette ne naît que d'une action explicite (décision demandeur 2026-12-11) ; hash-routes gelées (`#/`, `#/board/{id}`) ; couleurs d'encre des éléments inchangées.
- Non-goal v1 : choix de zone depuis le tableau ouvert hors accueil, vignettes ailleurs que la liste des récents (Rechercher/NavDrawer), édition/recadrage ultérieur — à re-scoper si le demandeur les réclame.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-06] | Menu ⋮ d'une tuile avec puis sans vignette personnalisée | Les deux actions présentes ; « Revenir à l'illustration par défaut » affiché uniquement si une vignette personnalisée existe | Test manuel |
| [REQ-02, REQ-05] | Choix d'un rectangle → rechargement accueil complet autre session | La zone choisie s'affiche en aperçu de la tuile et persiste au rechargement | Test automatisé serveur (persistance par board) + test manuel |
| [REQ-03, REQ-04] | Upload PNG/JPEG valide puis fichier refusé (format/taille hors plafond) | Valide : vignette affichée ; refusé : message explicite nommant la raison, vignette précédente intacte | Test automatisé serveur (chemins happy path + refus) |
| [REQ-07..REQ-10] | Nouveau board modifié par un non-créateur ; board legacy sans créateur modifié par un autre membre | Refus explicite sur le premier ; accepté sur le second (exception v1) ; actions masquées au menu ⋮ du premier | Test automatisé serveur + test manuel |

Verify: personnaliser deux boards (zone sur l'un, upload sur l'autre), recharger l'accueil — les deux vignettes tiennent ;uploader un fichier hors plafond : message clair, rien ne casse ; réinitialiser l'un des deux → illustration par défaut revenue.

## References

- url — https://help.miro.com/hc/en-us/articles/360017571294-Home-page (menu ⋮ de carte dashboard : « change board thumbnails »)
- url — https://community.miro.com/ask-the-community-45/lost-thumbnails-and-where-to-change-them-29391 (« Select from board » rétabli dans le dialogue, oct. 2026 — sélection de zone + upload)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Components (pill-floating, popovers) et Colors
- story — _bmad-output/backlog/story-tuiles-recents-miro.md (gabarit tuiles où se pose la vignette, done)
- repo — app/README.md, Notes d'architecture (« Images posées » : stockage local + serving /assets — précédent réutilisable pour les vignettes uploadées)

## Notes

- Decision: 2026-12-11 — demandeur confirme la parité complète avec le comportement Miro (vignette personnalisée manuelle) après vérification que Miro n'affiche pas d'aperçu réel automatique ; découpe validée en deux stories (illustrations colorées + vignettes personnalisées), cette story étant la seconde.
- Decision: 2026-12-11 — parité stricte demandée : champ créateur ajouté côté serveur (REQ-07/REQ-08) ; Miro restreint au propriétaire.
- Assumption: upload limité à PNG/JPEG ≤ 5 Mo (demandeur : « 5, peut être ») — reconfirmer pendant le travail ; la REQ-04 garde le comportement générique quel que soit le plafond retenu.
- Decision: 2026-12-11 — « propriété » minimale pour v1 (demandeur) : champ créateur + contrôle dès maintenant, mais les tableaux **existants** sans créateur restent personnalisables par tous en attendant (REQ-10). L'approfondissement de la propriété est explicitement différé à une story/épopée ultérieure — candidats notés pour le ticketing futur : rétro-alimentation des créateurs des tableaux existants, transfert/rôles, fermeture de l'exception REQ-10 pour retrouver la parité stricte Miro.
- Suite possible (hors périmètre v1) : story « propriété profonde des boards » — à créer quand le demandeur le décidera ; elle refermera l'exception de la REQ-10.
- Open question: interaction et design du choix de zone (cadre à drag, aperçu fidèle) — Sally (`bmad-agent-ux-designer`) recommandée en fresh chat avant le build si fidelity Miro visée.
- Dépendance : `story-illustrations-defaut-colorees` (état par défaut vers lequel REQ-06 revient) — construire après.
