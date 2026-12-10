---
title: 'Centrer les éléments de la page d''accueil'
type: feature
ticket: ''
created: '2026-12-10'
status: built
baseline_revision: '6821238621ac27ee83bb1648f0fca8cb0b89ad38'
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

**Problem:** Le demandeur demande de centrer les éléments de la page d'accueil (« au niveau de l'accueil il faudrait centrer les elements dans la page »). État actuel : le panneau de navigation est fixe en colonne gauche (directive du 2026-12-10) et `.home-main` est centré par `margin: 0 auto` **dans l'espace restant à droite du panneau**, ce qui décale visuellement le contenu vers la droite sur grand écran.

**Approach:** Réponse du demandeur : « centré de la même façon que Miro » — calqué sur la référence `imports/accueil-miro-reference.png` (déjà en projet) : salutation recentrée, champ de recherche plus étroit et centré ; les sections (carrousel, récents) restent alignées à gauche dans la colonne ~1200 px, comme Miro. CSS uniquement.

</frozen-after-approval>

## Code Map — investigation (rappel avant oneshot, non figée)

Le template oneshot supprime cette section ; l'essentiel est consigné ici pour la reprise.

## Implementation Notes

- 2026-12-10 : question d'ambiguïté posée ; réponse « comme Miro » → lecture retenue = capture `accueil-miro-reference.png` (salutation + recherche centrés, sections inchangées).
- Fichier touché : uniquement `app/web/src/styles.css`, bloc S8 accueil (~l. 276–294) — loin du hunk E03 non commité (.drag-preview, ~l. 901) ; hunk isolé staged via patch pour ne commiter que mes modifs (directive demandeur).
- Décision : recentrage sur l'axe de la colonne `.home-main` (espace libre à droite du panneau fixe), pas vis-à-vis de la fenêtre entière — cohérent avec les sections en dessous et sans chevauchement possible avec le panneau 280 px.
- Commit partiel : hunk home seul staged via patch (`git apply --cached`) pour exclure le hunk E03 `.drag-preview` non commité du même fichier (directive demandeur « ne commite que ce que tu as modifié »).
- 2026-12-10 (bug affichage signalé par le demandeur, mode tuiles) : `.recent-grid .board-row` passe en grid interne — nom ellipsé sur minmax(0,1fr), métas pleine largeur dessous avec wrap. Cause racine : préexistant au centrage (rangiée flex unique + dates nowrap plus larges que la carte ~260 px). Silhouette skeleton alignée sur le même empilement (`recent-grid.home-skeleton .skeleton-meta`).
- 2026-12-10 (suite, débordement toujours visible) : cause racine réelle côté markup — `formatWhen` renvoyait des textes bruts ; deux nœuds texte adjacents fusionnent en UN item flex nowrap, le wrap CSS ne pouvait pas s'appliquer. Corrigé dans HomeView.tsx : un élément par date (retour ReactNode), gap/walk hérités de .board-meta. Feature « récents liste/tuiles » bien implémentée (REQ-21/S8) — rien à coder de neuf.
- 2026-12-10 (suite, demande demandeur) : centrage vertical ajouté — `margin: auto` sur `.home-main` dans le flex `.screen-home`; les marges retombent à 0 quand le contenu dépasse l'écran (scroll normal). Leçon VCS : `git commit -- <paths>` commite la version worktree du fichier ; utiliser un commit sans pathspec avec index partiel.
- 2026-12-10 : tentative de verrou en haut (`bc83119`, `margin: 0 auto`) — jugée trop haute par le demandeur (« aligné sur le top de la page »), puis annulation immédiate à sa demande (« reviens en arrière ») : RETOUR au centrage vertical (`margin: auto`). L'écart de position liste↔tuiles subsiste comme compromis accepté pour l'instant ; une alternative serait de réserver une hauteur minimale stable à la zone récents.
- 2026-12-10 (verrou final, demande demandeur) : ancrage haut par PROPORTION du viewport — `padding: clamp({spacing.6}, 12vh, 3×{gutter-page})` sur `.home-main`. La position ne dépend plus de la hauteur des récents : rien ne bouge au changement liste↔tuiles (ni même au peuplement/skeleton), seul le gabarit de la zone varie en dessous. Rendu ≈ capture tuiles validée.

## Plan Change Log

## Review Triage Log

- 2026-12-10 — revue quick (lens unique, reviewer subagent context-free) : le reviewer a retourné une vérification d'inputs sans liste de findings. Classé par inspection directe à la place : aucun finding (règle `.home-search > input` unique dans la feuille, pas de conflit ; jetons conservés ; responsive sûr — max-width s'efface sous 760 px disponibles). Aucun différé.

## Verification

**Commands:**
- `cd app && npx tsc --noEmit` (ou script build du repo) — expected: aucune erreur.