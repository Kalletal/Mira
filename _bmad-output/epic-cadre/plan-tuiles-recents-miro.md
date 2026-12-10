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

- 2026-12-10 — revue quick : le reviewer subagent context-free avait déjà retourné une simple vérification d'inputs sans findings lors du plan précédent (même limite d'outillage) ; classification par inspection directe : aucun finding. Points vérifiés : tokens uniquement (aucune couleur/rayon en dur), .tile-* sans collision, liste inchangée (REQ-03), href identique (REQ-02), skeleton même gabarit que la carte peuplée (REQ-04), tsc --noEmit OK. Aucun différé.

## Verification

**Commands:**
- `cd app && npm run typecheck` — expected: aucune erreur.
- Vérification manuelle demandeur : bascule tuiles sur l'accueil réel vs capture Miro.