---
id: 11
type: story
title: "Le drawer propose « Favoris » et sa page liste les tableaux favorisés"
parent: epic-refonte-ux-mira
covers: [REQ-34, REQ-35]
okrs: [OKR-2]
context: [_bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png, app/web/src/views/HomeView.tsx, app/server/app.ts]
after: [8, 10]
refined: true
hitl: false
risk: low
---

# Le drawer propose « Favoris » et sa page liste les tableaux favorisés

## Description

La star posée sur les récents (story 10) reçoit sa destination : une entrée « Favoris » dans le drawer, juste après « Accueil », ouvrant la page des tableaux favorisés — mêmes colonnes triables, état vide conforme à la capture Miro. Cette entrée réinstaurée du 2026-12-12 prime sur l'écartement de la spine EXPERIENCE.md (décision demandeur tracée dans les Notes de l'épic).

## Requirements

- **REQ-34 — Entrée drawer :** WHEN le drawer est ouvert, il shall présenter l'entrée « Favoris » immédiatement après « Accueil », avant Paramètres/Mes tableaux ; son clic navigue vers la page Favoris et ferme le drawer (comportement REQ-03).
  - IF l'utilisateur n'est pas admin et que Paramètres est masqué THEN l'entrée « Favoris » shall rester positionnée juste après « Accueil ».
- **REQ-35 — Page Favoris :** WHEN la page Favoris s'affiche, l'app shall lister les boards favorisés de l'utilisateur avec colonnes Nom · Dernière ouverture · Propriétaire.
  - IF aucun board n'est favorisé THEN l'app shall afficher le message « Vous n'avez pas encore de tableaux favoris. ».
- **REQ-35 bis — Tri page Favoris :** WHEN l'utilisateur clique un en-tête de colonne de la page Favoris, l'app shall trier ses lignes sur cette colonne ; IF recliqué THEN inverser le sens (REQ-27).
- **REQ-28 (Favoris) — Menu identique :** chaque ligne Favoris shall porter le même menu ⋮ que les récents : Ouvrir dans un nouvel onglet · Renommer · Détails du tableau · Copier le lien du tableau · Supprimer, mêmes modals.
- **REQ-33 (Favoris) — Dé-favoriser :** WHEN l'utilisateur clique l'étoile pleine d'une ligne Favoris, l'app shall retirer ce favori et faire disparaître sa ligne de la page ; un rechargement confirme la disparition.
- **REQ-36 (Favoris) — Survol identique :** WHILE le pointeur ou le focus survole une ligne Favoris, l'app shall afficher étoile + ⋮ comme sur les récents ; hors survol masqués.

## Invariants & Boundaries

- Binding invariants : aucun invariant local au-delà de ceux de l'épic
- Must not change : les autres entrées du drawer et leur ordre hors insertion « Favoris » ; la persistance des favoris posée par la story 10.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-34] | Ouverture du drawer depuis Accueil et depuis un board | « Favoris » affiché juste après « Accueil » ; clic → page Favoris, drawer fermé | Test navigateur |
| [REQ-35] | Au moins un étoilé posé côté story 10 | Page liste uniquement les boards favorisés avec les trois colonnes remplies | Test navigateur |
| [REQ-35 vide] | Aucun favori posé | Message exact « Vous n'avez pas encore de tableaux favoris. » affiché au centre | Test navigateur |
| [REQ-35 bis] | Clic sur l'en-tête « Dernière ouverture », puis reclique | Lignes triées puis ordre inversé au second clic | Test navigateur |
| [REQ-28 Favoris] | Ouvrir le ⋮ d'une ligne Favoris | Menu identique aux récents, cinq entrées fonctionnelles avec leurs modals (voir story 10) | Test navigateur |
| [REQ-33 Favoris] | Cliquer l'étoile pleine d'une ligne Favoris ; recharger | Ligne retirée de la page et favori disparu côté serveur après rechargement | Test navigateur + GET serveur |
| [REQ-36 Favoris] | Pointeur sur une ligne, puis retrait | Étoile + ⋮ au survol/focus seulement (captures 2026-12-12) | Test navigateur |

Verify: étoiler deux boards depuis l'accueil (story 10), ouvrir Favoris depuis le drawer — les deux boards y figurent avec étoile et ⋮ au survol ; dé-favoriser un board depuis la page Favoris, recharger — il a disparu ; sans favori le message d'état vide s'affiche.

## References

- parent — _bmad-output/epic-refonte-ux-mira/epic-refonte-ux-mira.md, sections Requirements (REQ-34, REQ-35) + Notes (décisions 2026-12-12)
- capture — _bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png (page Favoris Miro : état vide)
- capture — _bmad-output/epic-refonte-ux-mira/miro-ligne-favoris-repos-2026-12-12.png, miro-ligne-favoris-survol-2026-12-12.png (ligne Favoris : repos vs survol — ⋮ en fin de ligne)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#information-architecture (drawer ; note : la décision 2026-12-12 de l'épic réinstauré Favoris)

## Notes

- Decision: 2026-12-12 — confirmé par le demandeur : lignes Favoris avec étoile dé-favoriser + menu ⋮ identique aux récents, contrôles au survol ; colonnes « En ligne » et « Espace » écartées.