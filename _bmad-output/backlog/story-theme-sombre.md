---
type: story
title: "Le thème sombre est disponible et mémorisé, calqué sur Miro"
okrs: []
invariants: []
context:
  - app/web/src/styles.css
refined: true
hitl: false
risk: low
---

# Le thème sombre est disponible et mémorisé, calqué sur Miro

## Description

Bascule Clair / Sombre pour toute la chrome, calquée sur le thème dark de Miro : surfaces gris-noyeux, jamais noir pur ; bleu d'action et jaune de marque constants. Rechromme les couleurs existantes vers les tokens `-dark` de DESIGN.md — le moteur canvas n'est pas touché.

## Requirements

- **REQ-01 — Entrée Préférences :** WHEN l'utilisateur ouvre le menu ⋮ du board, THEN la chrome shall proposer Préférences avec un choix de thème Clair / Sombre (OKR-2 parité Miro).
- **REQ-02 — Défaut clair :** WHEN aucune préférence n'existe encore pour l'utilisateur, THEN l'app shall démarrer en thème Clair.
- **REQ-03 — Bascule complète :** WHEN l'utilisateur choisit Sombre, THEN toute la chrome shall basculer sur les tokens `-dark` de DESIGN.md : surfaces, filets, grille canvas, badges, toasts inclus.
- **REQ-04 — Contenu épargné :** WHILE le thème sombre est actif, THEN les couleurs d'encre des éléments du board shall rester inchangées (palette texte/formes = contenu, pas chrome).
- **REQ-05 — Préférence mémorisée :** WHEN l'utilisateur revient à une visite suivante, THEN l'app shall appliquer son dernier choix de thème.

## Invariants & Boundaries

- Must not change : couleurs d'encre des éléments (constante traversant les deux thèmes), `{colors.primary}`, `{colors.brand-yellow}` ; zoom et coordonnées monde gelés.
- Non-goal v1 : les autres réglages du menu Préférences prévus à EXPERIENCE.md (grille visible/cachée, densité) — parkés, hors de cette story.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-03] | Bascule ⋮ → Préférences → Sombre sur un board | Chrome gris-noyeux complète : canvas `{colors.surface-canvas-dark}`, grille feutrée, popovers lisibles | Test manuel + screenshots des deux thèmes |
| [REQ-04] | Éléments colorés présents au moment de la bascule | Encre des éléments strictement identique avant/après | Comparaison screenshot automatisée des pixels d'encre |
| [REQ-02, REQ-05] | Première visite ; puis choix Sombre et rechargement complet | Clair par défaut ; Sombre reappliqué après rechargement (accueil ET board) | Test automatisé du stockage de préférence |

Verify: basculer en Sombre depuis un board ouvert avec éléments colorés, recharger l'app : chrome sombre tenu partout, blocs colorés intacts, retour au Clair propre.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Colors (tokens -dark) + Component Patterns
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Information Architecture (menu ⋮ → Préférences) + Voice and Tone

## Notes

- Decision: 2026-12-08 — le demandeur ajoute le thème sombre au lot de ticketing (« dark mode inclus », decisions gelées), hors liste initiale du pied d'EXPERIENCE.md.