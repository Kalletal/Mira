---
title: 'Le rail affiche l'ordre Miro avec « Formats & Flux » et main levée réservés grisés'
type: feature
ticket: 4
created: '2026-12-11'
status: built
baseline_revision: '30edb78'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/ToolRail.tsx
  - app/docs/manual-tests.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-12 · INV-1 · OKR-2

**Problem:** La tool-rail de Mira ne reprend pas encore l'inventaire et l'ordre de la doc officielle Miro Toolbars : « Formats & Flux » et « Dessin à main levée » n'existent pas comme entrées réservées, alors que le demandeur a acté qu'elles restent visibles grisées inertes « bientôt » sans implantation v1.

**Approach:** Ajouter les deux boutons réservés au pattern déjà livré (bouton `disabled` + infobulle « Bientôt — … », aria-label, zéro emoji), insérés à leur position EXPERIENCE.md ①–⑨ : Formats & Flux entre Sélection et Modèles, dessin à main levée entre Formes et lignes. Modèles reste fonctionnel, le segment bas Undo/Redo garde son grisage « bientôt » ; l'entrée Image existante occupe temporairement la place d'Émojis tant que S5/B6 ne sont pas livrés (note du ticket). Aucun geste, posage ni modèle de données touché — rail toujours en overlay absolu.

</frozen-after-approval>

## Implementation Notes

- Route oneshot : changement purement présentation < 100 lignes — deux boutons réservés réutilisant le pattern `rail-soon`/`:disabled` existant (aucune nouvelle règle CSS attendue) + mise à jour de la doctrine RAIL de `manual-tests.md`.
- Aucun déplacement d'entrée n'était nécessaire : l'existant respectait déjà l'ordre cible une fois les deux réserves insérées (l'Image occupe la place provisoire d'Émojis — note ticket). Les boutons réservés sont `disabled` → jamais focusables au Tab, inertes au clic ET clavier sans logique additionnelle.
- Icônes nouvelles dessinées dans le système outline existant (`IconFlow` deux blocs + connecteur coudé, `IconPencil` crayon) — vérifiées visuellement hors app avant intégration ; zéro emoji/glyphe décoratif.
- Vérification : `npm run typecheck` propre, `npm test` 225/225 verts (baseline et après corrections de revue).
- Revue Quick en session sous-agent autonome Qwen4 (`session_control`, modèle imposé par les règles projet 2026-12-11) — 3 findings : 2 patchés, 1 différé.

## Plan Change Log

- 2026-12-11 — Renégociation demandeur post-build (instruction directe « Enlève les séparateurs dans le rail ») : tous les `.rail-sep` retirés du JSX et leurs règles CSS supprimées, remplacés par une `gap: var(--spacing-1)` homogène sur `.tool-rail`. Écart assumé avec la ligne de vérification du ticket (« séparateurs par filet conservés », fichier ticket non modifiable depuis un build) ; doctrine RAIL-1 alignée. KEEP : ordre Miro, réserves inertes, microcopy « Bientôt — … » inchangés.

- 2026-12-11 (bis) — Demande demandeur sur capture (« sépare Undo/Redo dans un rail à part juste en dessous avec un petit espacement ») : la pile devient une carte pill dédiée sous le rail principal (`tool-rail-stack` transparent centré, `gap: --spacing-2` ; chaque carte `.pill-floating.tool-rail` relative pour que les popovers restent ancrés sur leur carte). Doctrine RAIL-1 et prérequis alignés.

## Review Triage Log

Passe Quick (lentille `quick` lancée en session sous-agent autonome sans contexte partagé ; chaque finding vérifié contre le code puis jugé ci-dessous).

- **Commentaire périmé « popover ② » sur `onInsertTemplate` (ToolRail.tsx L50)** — verdict : `low`, route patch. Réel et causé par ce changement : Modèles était bien segment ② avant l'insertion de Formats & Flux en ② ; la référence numérotée est devenue fausse. Corrigé en « popover Modèles » (suppression du numéro fragile).
- **Justification périmée « pas de bouton Hand dédié (ordre du rail = story S4) » sur le bouton Sélection** — verdict : `low`, route patch. Réel : cette story livre précisément l'ordre final, la parenthèse citait un chantier en attente. Corigé vers son autorité réelle (renégociation 2026-12-11, EXPERIENCE.md ①).
- **Contradiction interne d'EXPERIENCE.md (L38 « segment ② » vs table ①–⑨ L59)** — verdict : `medium`, route defer. Réelle mais pré-existante et le correctif édite une spine design normative → consigné dans `_bmad-output/epic-cadre/deferred-work.md` ; le plan retient la table ①–⑨ (L59) comme autorité d'ordre — L38 sera alignée hors de cette story.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests verts, aucun cas régressé (INV-1 — rail en overlay, moteurs intacts).
- `cd app && npm run typecheck` -- expected: aucune erreur tsc.

**Manual checks (CLI non applicable) :**
- Ouvrir un board et relever le rail de haut en bas : ordre Sélection ⇄ Hand · Formats & Flux · Modèles · Pense-bête · Texte · Formes et lignes · Dessin à main levée · Cadre · Image (provisoire Émojis) · Commentaire, colonne sans filets (renégociation post-build 2026-12-11 — cf. Plan Change Log).
- Cliquer « Formats & Flux » et « Dessin à main levée » (+ Tab/Espace dessus si focus atteignable) : aucun armement, aucun popover ; infobulle/aria-label « Bientôt — … ».
- Popover Modèles inchangé (vierge + Grille hebdomadaire), undo/redo toujours grisés en bas.