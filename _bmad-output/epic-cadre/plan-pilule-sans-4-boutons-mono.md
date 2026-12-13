---
title: 'Piller mono post-it/texte/forme sans Verrouiller, Protéger, Créer un cadre ni Supprimer'
type: bugfix
ticket: '' # retouche demandeur 2026-12-13 sur les stories S2/S3/S4 de epic-toolbar-contextuel-element (pas d entrée de ticket dédiée)
created: '2026-12-13'
status: built
baseline_revision: '4665208'
route: oneshot
route_source: auto
risk: low # suppression UI pure, actions déjà câblées dans le menu ⋮ ; moteur et mutateurs intacts
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/tests-e2e/pilule-contextuelle.spec.ts
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** (retouche demandeur sur REQ-01, REQ-06, REQ-08, REQ-09 / OKR-2 ; invariants INV-T1, INV-T2, INV-T3)

**Problem:** Les pilules mono post-it, texte et forme gardent le squelette S1 avec « 🔒 Verrouiller », « 🛡 Protéger », « Créer un cadre » et « Supprimer » en surface (décision Q1=B provisoire de S2). Le demandeur les veut absents sur ces trois types : seul le menu ⋮ doit porter ces actions, comme Miro.

**Approach:** Retirer conditionnellement les quatre blocs du rendu mono quand `mono.type` est `sticky`, `text` ou `shape` ; aucune logique d'action ne change — Supprimer, Verrouiller (simple) et Créer un cadre restent dispatchables via le menu ⋮ déjà câblé (`handleCtxAction` : delete / lock / create-frame).

**Decision (demandeur 2026-12-13):** Option A — seuls les 4 boutons de la capture sont retirés ; l'affichage d'état de verrou (« 🔒 verrou posé par X », refus) et « Lever le verrou » / « Retirer la protection » ne sont PAS touchés, sur aucun type.

**Success signal:** Sélectionner un post-it, un texte ou une forme n'affiche plus ces quatre boutons dans la pilule ; les mêmes actions fonctionnent depuis le menu ⋮ ; cadre et multi-sélection inchangés.

## Boundaries & Constraints

**Always:** INV-T1 (canvas/viewport intacts), INV-T2 (matrice verrous E02 inchangée — l'affichage d'état « 🔒 verrou posé par X » / « 🛡 protégé par X — modification refusée » et le bouton « Lever le verrou » / « Retirer la protection » subsistent sur TOUS les types, y compris post-it/texte/forme : c'est l'interface de l'état E02, pas un des 4 boutons visés), INV-T3 (chrome sans fantôme sous zoom).

**Never:** Toucher au mode groupe, aux pilules d'autres types (cadre, image, connector…), au registre du menu ⋮ (`CONTEXT_MENU_GROUPS`), au planner `planContextMenu`, ni aux handlers du board. Ne pas retirer « Lever le verrou » ni les libellés d'état de verrou.

</frozen-after-approval>

## Code Map

- `app/web/src/components/SelectionActionBar.tsx` -- rendu mono : ~938-1000 (blocs Verrous `lockLevel==='none'`, « Créer un cadre », « Supprimer »), commentaires des variantes à mettre à jour (~874-880, ~905-926 mentionnant la décision Q1=B « squelette inchangé »). Le bloc état verrouillé (`simple`/`protected`) et le menu ⋮ (~1005+) restent tels quels. `handleCtxAction` ~483-487 : delete/lock/create-frame déjà câblés — rien à ajouter côté actions.
- `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- assertions S2 ligne ~346-347 (« Créer un cadre » visible sur post-it → à retourner en absent) ; « Lever le verrou » lignes ~460, 614, 822 doivent rester verts (INV-T2/E02).
- `app/web/tests/selection.test.ts` -- tests du PLANNER menu ⋮ : inchangés (le registre ne bouge pas).

## Tasks & Acceptance

**Execution:**
- [ ] `app/web/src/components/SelectionActionBar.tsx` -- encapsuler les 4 blocs (`lockLevel==='none'` Verrouiller+Protéger, Créer un cadre, Supprimer) dans une condition « type hors sticky/texte/shape » et mettre à jour les commentaires de variante qui citent la décision Q1=B (périmée pour ces types).
- [ ] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- remplacer l'assertion S2 par un check d'absence des 4 boutons sur post-it ; ajouter le même check absent sur texte et forme ; laisser intacts « Lever le verrou » et les tests menu ⋮.

**Acceptance Criteria:**
- WHEN la mono-sélection est un post-it, un texte ou une forme THEN la pilule shall afficher aucun bouton Verrouiller, Protéger, Créer un cadre ni Supprimer.
- WHEN l'élément sticky/texte/forme est déjà verrouillé THEN la pilule shall continuer d'afficher le nom du poseur et « Lever le verrou » / « Retirer la protection », actifs comme en E02.
- WHEN une action Supprimer, Verrouiller ou Créer un cadre est déclenchée depuis le menu ⋮ sur ces types THEN le board shall exécuter l'effet existant sans changement.
- WHILE sélectionnant un cadre ou une multi-sélection THEN la pilule shall conserver ses boutons actuels (aucune régression).

## Implementation Notes

Route oneshot : suppression conditionnelle < 100 lignes, fichier + spec e2e uniquement ; aucune logique métier touchée.

- Décision implémentation : garde unique `hideSkeletonActions` (sticky/texte/shape) devant les blocs Verrouiller+Protéger (`lockLevel==='none'`), Créer un cadre et Supprimer — l'affichage d'état verrouillé (« Lever le verrou », refus autrui) n'est pas conditionné (Option A).
- Surprise : deux autres specs e2e cliquaient « Supprimer » sur une pilule mono FORME → reroutées via le menu ⋮ (déjà câblé, miroir exact du disabled protégé-autrui conservé dans `planContextMenu`) : `pilule-regression.spec.ts` (×2) et `versions-restauration.spec.ts` (×1).
- Ajouts de preuve : boucle d'absence des 4 boutons sur les 3 types + entrée ⋮ active ; non-régression pilule CADRE qui conserve tout.

## Plan Change Log

## Review Triage Log

- F1 « Protéger » sans surface mono — `defer`. Réel et vérifié (aucun id protect dans WIRED_ENTRIES ni runWiredEntry), mais le retrait est l'instruction explicite du demandeur (« ne touche qu'aux boutons de ma capture, rien d'autre ») et ajouter une entrée ⋮ viole le Never « registre figé capture Miro ». Tracé dans deferred-work.md pour arbitrage.
- F2 pilule-regression.spec.ts reroutages hors diff — `defer`. Vérifié : fichier untracked depuis la story S5 (jamais versionné) ; le committer ici embarquerait toute la suite S5 → à porter par la story S5. Tracé dans deferred-work.md.
- F3 docstrings « squelette S1 inchangé » (~L467-478) périmées — `low`, patch immédiat (3 commentaires mis à jour).
- F4 AC#3 démontrée à ~⅓ — `maybe-false`→ résolu par patch : ajout e2e « Verrouiller via ⋮ applique lockLevel simple serveur » dans la boucle Retouche 2026-12-13 (les 3 types), verts.
- F5 diff au-delà du context frontmatter (versions-restauration) — rejeté `low` : écart purement documentaire, déjà tracé dans les Implementation Notes (« Surprise »).

## Verification

<!-- Open Questions résolue : demandeur 2026-12-13 — « Tu ne touches qu'aux boutons affichés dans ma capture d'écran. Tu ne touches à rien d'autre. » → Option A consignée ci-dessus. -->

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur
- `cd app && npm test` -- expected: suite unitaire verte (selection.test.ts inclus)
- `cd app && npx playwright test tests-e2e/pilule-contextuelle.spec.ts` -- expected: tous les specs verts, dont les nouveaux checks d'absence sur post-it/texte/forme
