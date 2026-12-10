---
type: story
title: "Tuiles des récents façon Miro : surface d'aperçu, badge pastille, pied nom + dates"
okrs: [OKR-2]
invariants: [INV-1]
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
refined: true
hitl: false
risk: low
---

# Tuiles des récents façon Miro : surface d'aperçu, badge pastille, pied nom + dates

## Description

En vue tuiles de « Revenir aux éléments récents », la carte Mira actuelle (rangée dot+nom puis dates empilées) ne ressemble pas à la vignette Miro réelle que le demandeur veut reproduire (capture `imports/recents-tuiles-miro-reference.png`, 2026-12-10). Cette story redessine **le gabarit graphique de la tuile**, sans serveur : surface d'aperçu pleine largeur en haut — placeholder sobre à la `{components.template-card}` (motif grille sunken) en attendant les vrais aperçus (`story-apercus-reels-recents`) —, badge blanc arrondi portant la pastille couleur ancré bas-gauche de l'aperçu, puis pied de carte : nom du tableau en gras + ligne de dates. La vue liste et la persistance du choix ne changent pas.

## Requirements

- **REQ-01 — Gabarit de tuile :** WHEN les récents s'affichent en tuiles, THEN chaque carte shall employer l'ordre vertical suivant — surface d'aperçu pleine largeur (placeholder grille sobre tant que le contenu réel n'existe pas), puis nom du tableau (+ pastille couleur dans le badge bas-gauche de l'aperçu), puis la ligne des dates ; bordure `{colors.line}` seule, tuile aplaties (DESIGN.md « Elevation & Depth »).
- **REQ-02 — Ouverture inchangée :** WHEN l'utilisateur clique une tuile, THEN le board linked shall s'ouvrir exactement comme en vue liste (hash `#/board/{id}`).
- **REQ-03 — Vue liste préservée :** WHEN la bascule reste sur « liste », THEN les lignes denses existantes {components.board-row} shall être inchangées.
- **REQ-04 — Pas de saut au peuplement :** WHILE les boards se chargent, THEN le skeleton en mode tuiles shall adopter le même gabarit que la carte pleine (aperçu + nom + dates), afin qu'aucun re-layout ne se produise au peuplement (esprit REQ-22/S9).
- **REQ-05 — Responsive :** WHEN la fenêtre rétrécit, THEN les tuiles shall conserver `minmax(260px, 1fr)` (ou mieux si le demandeur tranche autrement) sans débordement de texte : nom ellipsé, dates repliables.

## Invariants & Boundaries

- Must not change : **aucune modification serveur** — l'aperçu reste un placeholder graphique ; les vrais aperçus du contenu des boards appartiennent à `story-apercus-reels-recents`.
- Must not change : la bascule liste/tuiles et sa persistance localStorage (`mira.home.view-mode`).
- Must not change : les colonnes v1 (Nom, Ouvert / Modifié) — la colonne « par {auteur} » visible chez Miro reste écartée (décision 2026-12-09).
- INV-1 : couleurs/espacements/rayons exclusivement via les jetons `:root` de S1 ; aucune ombre supplémentaire sur les tuiles (une seule ombre de chrome, et les cartes restent aplaties).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Accueil avec ≥ 2 boards, bascule tuiles | Cartes : aperçu placeholder plein largeur + badge pastille bas-gauche, nom en gras, dates dessous — comparable à recents-tuiles-miro-reference.png | Test manuel + capture comparée |
| [REQ-02] | Clic sur une tuile | Navigation vers le board cliqué | Test automatisé bout-en-bout existant (inchangé) ou manuel |
| [REQ-03] | Bascule liste | Lignes denses identiques avant/après la story | Comparaison visuelle / snapshot CSS |
| [REQ-04] | Chargement lent (throttle réseau) en mode tuiles | Skeleton au gabarit pleine carte, aucun saut visuel au peuplement | Test manuel réseau ralenti |
| [REQ-05] | Fenêtre < 1280 px et > 3 tuiles par rangée | Aucun texte hors carte ; ellipsis/wrap corrects | Test manuel + resize |

Verify: basculer en tuiles sur un compte réel — chaque vignette doit présenter l'aperçu, le badge couleur, le nom et les dates sans rien déborder, au regard de la capture Miro.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/imports/recents-tuiles-miro-reference.png (capture demandeur 2026-12-10)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Layout & Spacing + Components (board-row, template-card) + Elevation & Depth
- plan — _bmad-output/epic-cadre/plan-home-center-elements.md (centrage accueil + correctifs tuiles 2026-12-10 du même jour)

## Notes

- Decision: 2026-12-10 — découpe validée par le demandeur : lot GRAPHIQUE frontend d'abord (cette story, parallélisable avec l'E03 temps réel qui ne touche pas ces fichiers), vrais aperçus ensuite dans `story-apercus-reels-recents` (couplage moteur → séquence après E03).
- Open question: format des dates au pied de tuile — les deux colonnes v1 « Ouvert … / Modifié … » sur une ou deux lignes, OU ligne unique « Mis à jour : … » façon capture Miro ? À trancher au build avec le demandeur.
- Note: le gabarit actuel (commit `bf3b7a8` + `56b9d7b`, 2026-12-10) corrige déjà le débordement des dates ; cette story part de là et en change l'agencement visuel.
- Build: 2026-12-10 — implémenté frontend-only selon `_bmad-output/epic-cadre/plan-tuiles-recents-miro.md` : `.recent-tile` (aperçu grille fine 16/9 à la .template-preview, badge pastille bas-gauche avec ombre pill, pied nom ellipsé + « Mis à jour : jj/mm/aaaa »), squelette tuiles au même gabarit. Open question dates tranchée au build par défaut Miro (« Mis à jour », une ligne) — réversible sur demande.
- Note: REQ-01/04/05 tenus ; REQ-02 (clic ouvre le board) inchangé par construction (même href qu'avant).