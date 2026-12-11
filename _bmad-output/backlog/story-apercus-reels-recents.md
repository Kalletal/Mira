---
type: story
title: "Aperçus réels des boards dans les tuiles et vignettes « Revenir aux éléments récents »"
okrs: [OKR-2]
invariants: []
context: []
refined: false
hitl: false
risk: medium
---

# Aperçus réels des boards dans les tuiles et vignettes « Revenir aux éléments récents »

## Description

Stub de périmètre — à affiner avant build. Les tuiles Miro-like affichent aujourd'hui un placeholder sobre (`story-tuiles-recents-miro`). Cette story brancherait le **vrai contenu** : miniature générée du board (éléments posés) pour les tuiles des récents et, par ricochet, les vignettes de la tool-rail/segment Modèles si besoin. Travail serveur + rendu → couplé au moteur, volontairement séquencé APRÈS la stabilisation de l'E03 temps réel (décision demandeur 2026-12-10).

## Requirements

À rédiger lors du affinage (candidate : snapshot monde → image côté serveur ; fraîcheur à la dernière modification ; fallback placeholder pour boards vides ou non chargés).

## Invariants & Boundaries

- Doit venir après `story-tuiles-recents-miro` (gabarit livré) et de préférence après stabilisation E03.
- Aucune décision de design prise : DESIGN.md template-card mentionne « miniaturisation du contenu réel OU illustration sobre » — arbitrage à faire.

## References

- story — _bmad-output/backlog/story-tuiles-recents-miro.md (prédécesseur graphique)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/imports/recents-tuiles-miro-reference.png

## Notes

- Note: 2026-12-10 — créé comme stub lors de la découpe graphique demandeur ; périmètre et REQ à détailler via Sofia (bmad-agent-po) quand le moment viendra.
- Decision: 2026-12-11 — affinage Sofia : prémisse « aperçu réel automatique » écartée par le demandeur après vérification du comportement Miro (vignettes par défaut = illustrations colorées ; vignette réelle uniquement en sélection manuelle ou upload). Périmètre repris en deux stories affinées : `story-illustrations-defaut-colorees` (défaut coloré) et `story-vignettes-personnalisees-miro` (parité Miro complète, mécanique de choix manuel). Stub fermé en conséquence.