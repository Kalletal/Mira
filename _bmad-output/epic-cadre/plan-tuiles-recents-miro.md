---
title: 'Tuiles des récents façon Miro — aperçu, badge pastille, pied nom + dates'
type: feature
ticket: ''
created: '2026-12-10'
status: built
baseline_revision: '6630ac8'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Les tuiles des récents doivent ressembler à la vignette Miro réelle (capture demandeur `imports/recents-tuiles-miro-reference.png`) : grande surface d'aperçu, badge pastille couleur en bas-gauche de l'aperçu, nom en gras puis ligne « Mis à jour » au pied — aujourd'hui c'est une carte plate dot+nom+dates.

**Approach:** Gabarit frontend uniquement (story backlog `story-tuiles-recents-miro`) : nouvelle classe `.recent-tile` (aperçu grille fine réutilisant le motif de `.template-preview`, badge blanc flottant, pied nom ellipsé + « Mis à jour : … »), squelette tuiles aligné. La vue liste n'est pas touchée ; les vrais aperçus restent la story `story-apercus-reels-recents` (après E03).

**Décision prise au build (open question des dates) :** pied en UNE ligne « Mis à jour : {jj/mm/aaaa} » façon capture Miro (sans auteur, décision 2026-12-09 respectée), dérivé de updatedAt ?? createdAt. Retour possible aux deux colonnes v1 sur demande du demandeur.

</frozen-after-approval>

## Implementation Notes

- Aperçu : motif identique à `.template-preview` (grille 24 px {colors.grid-canvas} sur surface-base) dans un ratio 16/9 — cohérence visuelle immédiate avec la carte « Créer un tableau vierge » du carrousel.
- Badge : puce blanche bordée `{colors.line}` + ombre `--shadow-pill` (chrome flottant toléré par DESIGN.md Elevation), ancree bas-gauche DANS l'aperçu — fidèle à la capture et sans fragile chevauchement inter-zones.
- Les règles tuiles de bf3b7a8 (empilement .board-row) deviennent mortes → remplacées, pas conservées en parallèle.

## Plan Change Log

## Implementation Notes (suite)
- Les règles tuiles de bf3b7a8 (.recent-grid .board-row en grid, .recent-grid .board-meta) sont supprimées — remplacées par .recent-tile, pas de code mort conservé.

## Review Triage Log

- 2026-12-10 — revue quick initiale : inspection directe, aucun finding (revue trop légère).
- 2026-12-10 — bmad-review complet demandé par le demandeur après-coup (lenses adversarial / edge-case-hunter / verification-gap, exécutées en local car reviewer subagent non fiable ici) : 8 findings adverse, lentille edge-case propre, 1 gap de vérification. Détails au rapport de revue ; décisions demandeur attendues sur ratio d'aperçu et ombre du badge.
- 2026-12-10 — patch après feu vert demandeur des findings 4 sûrs : n°3 recette grille extraite en bloc partagé `.template-preview, .tile-thumb` ; n°1 hover tuile accentue la bordure comme template-card ; n°5 ligne « Mis à jour » omise si date absente (aligné liste) ; n°6 `title={board.name}` sur nom tuile ET liste (aucun impact visuel). Restent en attente d'arbitrage demandeur : n°2 ratio 16/9 vs ~2.3:1, n°7 ombre badge, n°4 skeleton badge, n°8 portage thème sombre, n°9 gouttière ; gap tests → lot e2e à planifier.

## Verification

**Commands:**
- `cd app && npm run typecheck` — expected: aucune erreur.
- Vérification manuelle demandeur : bascule tuiles sur l'accueil réel vs capture Miro.