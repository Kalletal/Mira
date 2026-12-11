---
id: 6
type: bug
title: "Retrait « Images libres de droits » : retirer l'entrée, le drawer droit et la recherche Pixabay"
parent: epic-parite-outils-creation
covers: [REQ-16]
invariants: [INV-2]
after: []
refined: true
hitl: false
risk: low # retrait de chemin d'ajout uniquement ; le contenu image existant n'est jamais touché
severity: P3   # fonctionnalité morte planifiée pour suppression — aucun impact sur les données ni sur l'édition courante
---

# Retrait « Images libres de droits » : retirer l'entrée, le drawer droit et la recherche Pixabay

## Description

Le panneau image renvoie « La recherche d'images n'est pas configurée : fournissez une clé PIXABAY_API_KEY. » — capture demandeur 2026-12-11. Le comportement actuel est une impasse sans issue ; le comportement requis est la **suppression définitive** de cette fonctionnalité, jugée non conforme à Miro par le demandeur (décision 2026-12-11).

## Reproduction

1. Ouvrir un board Mira (`#/board/{id}`).
2. Cliquer l'entrée de recherche d'images (« Images libres de droits ») dans la tool-rail : le drawer droit s'ouvre à droite du canvas.
3. Saisir « toto » puis cliquer « Rechercher ».
4. Résultat observé : « La recherche d'images n'est pas configurée : fournissez une clé PIXABAY_API_KEY. » — aucune grille, aucun posage possible (capture `10`/`11/image.png`).
5. Attendu au sens de la décision : plus du tout de ce chemin dans l'interface ; à défaut de suppression, le drawer ne devrait jamais exister sur un board Mira.

## Cause Hypothesis

La recherche dépend d'une clé d'environnement `PIXABAY_API_KEY` non provisionnée sur l'instance du demandeur ; côté client le panneau image ouvre un drawer droit dédié. Comme la décision est le retrait (et non la correction), le chemin concerné est l'entrée rail « image », son composant de panneau, et ses routes serveur associées — à supprimer, pas à configurer.

## Acceptance Criteria

- **BUG-01 — Entrée retirée :** WHEN un board Mira est ouvert, THEN Mira shall retirer toute entrée « Images libres de droits » et tout drawer droit atteignable depuis l'interface.
- **BUG-02 — Chemins morts absents :** WHEN le client est chargé et parcouru entièrement, THEN Mira shall supprimer le composant de recherche d'images et ses routes cliente — suppression réelle, pas masquage.
- **BUG-03 — Contenu préservé :** WHILE un board existant contient des images posées, THEN Mira shall les afficher et les redimensionner exactement comme avant le retrait.
- **BUG-04 — Régression serveurs/clients :** WHEN la suite de tests complète s'exécute, THEN Mira shall rester verte sur tous les cas hors recherche retirée, ces derniers sont supprimés avec la fonctionnalité.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-16, Decision 2026-12-11)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns « Recherche d'images — supprimée »)
- screenshots — captures demandeur `10/image.png` (drawer à droite, non conforme Miro) et `11/image.png` (erreur PIXABAY_API_KEY verbatim)

## Notes

- Decision: 2026-12-11 — suppression définitive sur décision du demandeur (« tu peux supprimer définitivement… ce n'était pas conforme à Miro ») ; plus de provisionnement de clé attendu.
- Note: les images déjà posées sont des éléments du board (payload image servi en local) — le retrait ne touche que le chemin d'ajout via recherche Pixabay.