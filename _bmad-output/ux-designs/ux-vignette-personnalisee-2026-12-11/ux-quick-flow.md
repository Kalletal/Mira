---
title: "Vignette personnalisée d'un board — choix de zone & upload (façon Miro)"
template: ux-quick
label: "Quick UX Spec"
version: 1.0.0
category: ux-product
description: "Lightweight single-flow UX spec: compact EXPERIENCE.md, states, and interactive mockup or wireframe."
agents: [bmad-agent-ux-designer]
companions: [EXPERIENCE.md]
mode: fast
status: final
created: "2026-12-11"
updated: "2026-12-11"
sources:
  - _bmad-output/backlog/story-vignettes-personnalisees-miro.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - app/web/src/views/HomeView.tsx
view: offer
---

# Vignette personnalisée d'un board — choix de zone & upload (façon Miro)

Contrat complet : [EXPERIENCE.md](EXPERIENCE.md) (il prime en cas de conflit) · Maquette interactive : [mockups/vignette-flux.html](mockups/vignette-flux.html). Story porteuse : `story-vignettes-personnalisees-miro` ; illustration par défaut livrée : `story-illustrations-defaut-colorees`.

## Table of Contents
- [Goal and surfaces](#goal-and-surfaces) · [Key flow](#key-flow) · [States and microcopy](#states-and-microcopy) · [Visual direction and mockups](#visual-direction-and-mockups) · [Open questions](#open-questions)

## Goal and surfaces

Donner au propriétaire une vignette de board façon Miro — **zone du tableau ou image uploadée**, persistée, avec retour à l'illustration par défaut. Desktop/laptop (cible DESIGN.md). Surfaces : carte des récents (menu ⋮) + surface de recadrage dans le board ouvert. Style governed by `ux-miro-2026-12-08/DESIGN.md` ; aucun nouveau jeton inventé.

## Key flow

Protagoniste : le créateur du board. Déclencheur : menu ⋮ d'une tuile → « Choisir une zone ». Étapes 1–6 et branche échec dans [EXPERIENCE.md #flux-choix-zone](EXPERIENCE.md). Climax : validation de la zone → retour accueil, toast « Vignette mise à jour. », tuile transformée. Flux upload parallèle : [#flux-upload](EXPERIENCE.md) (sélecteur natif + gardes client/serveur REQ-04).

## States and microcopy

Tableau complet des états (menu, recadrage, cadre invalide, succès, annulation, refus upload, chargement, non-créateur, retour au défaut) : [EXPERIENCE.md #etats-microcopy](EXPERIENCE.md). Clavier : Échap/Entrée dans le recadrage.

## Visual direction and mockups

Héritage total DESIGN.md : voile de recadrage en `{colors.line}` translucide, barre en pilule flottante `{pill-floating}`, toasts existants ; vignette posée dans `.tile-thumb` par-dessus l'illustration par défaut, même gabarit 16/9. Maquette interactive HTML (menu tuile + mode recadrage draggable) : [mockups/vignette-flux.html](mockups/vignette-flux.html).

## Open questions

1. Parité Miro infalsifiable sur l'instance du demandeur (captures 2026-12-11 : ni menu carte, ni Détails) — vérifier ailleurs ou accepter la parité de mécanisme ? Owner : demandeur.
2. Plafond upload PNG/JPEG ≤ 5 Mo à reconfirmer. Owner : demandeur.
3. Contrat API/mechanismes techniques (marquage session recadrage, stockage `/assets`) — hors UX, pour le build. Owner : Winston/bmad-build.

**Assumptions en attente de validation :** 8 `[HYPOTHÈSE]` taguées dans EXPERIENCE.md (route sessionStorage, ratio libre du cadre, retour auto accueil, sélecteur natif, badge chargement tuile, pas de confirmation d'annulation, toast retour au défaut immédiat, dérivé voile sombre).