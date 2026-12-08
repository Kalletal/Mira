---
type: story
title: "L'app s'appelle Mira partout où l'utilisateur la voit"
okrs: []
invariants: []
context:
  - app/web/src/views/AuthView.tsx
  - app/web/src/views/HomeView.tsx
  - README.md
refined: true
hitl: false
risk: low
---

# L'app s'appelle Mira partout où l'utilisateur la voit

## Description

Le nom « Whiteboard planning » cède la place à **Mira**, confirmé par le demandeur le 2026-12-08 (DESIGN.md, Brand & Style). Renommage des surfaces visibles et de la documentation ; aucune donnée ni route touchée.

## Requirements

- **REQ-01 — Nom affiché :** WHEN l'utilisateur ouvre n'importe quelle surface (onglet navigateur, auth, accueil, chrome du board), THEN l'app shall afficher « Mira » au lieu de l'ancien nom produit.
- **REQ-02 — Documentation à jour :** WHEN on lit la documentation du dépôt (README inclus), THEN elle shall nommer le produit « Mira » sans mention résiduelle de l'ancien nom comme identité.

## Invariants & Boundaries

- Must not change : hash-routes existantes (`#/`, `#/board/{id}`) — gelées, EXPERIENCE.md Foundation ; identifiants techniques (boards, comptes) inchangés.
- Non-goal : logo dessiné au-delà du nomage texte ; l'identité visuelle vit dans DESIGN.md (jaune `{colors.brand-yellow}` signature).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Parcours auth → accueil → board | Le nom « Mira » partout où l'ancien apparaissait, aucun libellé résiduel | Test manuel + grep automatisé des strings produit |
| [REQ-02] | Lecture README et docs | Produit nommé « Mira » ; routes `#/` et `#/board/{id}` toujours valides après renommage | Relecture + test de navigation |

Verify: ouvrir l'app, vérifier l'onglet du navigateur et chaque surface ; recharger un board existant via son lien — tout s'ouvre, tout est nommé Mira.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Brand & Style
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, section Foundation (routes gelées)

## Notes

- Decision: 2026-12-08 — nom « Mira » confirmé par le demandeur ; l'hypothèse memlog est devenue décision, renommage relevé au ticketing.