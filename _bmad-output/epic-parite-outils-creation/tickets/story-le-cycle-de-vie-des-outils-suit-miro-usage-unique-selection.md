---
id: 1
type: story
title: "Le cycle de vie des outils suit Miro : usage unique, Sélection ⇄ Hand, pan clic droit"
parent: epic-parite-outils-creation
covers: [REQ-01, REQ-02, REQ-03, REQ-04]
okrs: [OKR-2]
invariants: [INV-1, INV-2]
context: [app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx, app/web/tests/selection.test.ts]
after: []
refined: true
hitl: false
risk: medium # touche le cycle de vie figé par S4 REQ-10 (déjà livré) — une régression ici casse tous les posages du board
---

# Le cycle de vie des outils suit Miro : usage unique, Sélection ⇄ Hand, pan clic droit

## Description

Après un posage texte ou forme, Mira revient à Sélection comme la doc officielle Miro ; la flèche bascule en mode main au recliquic ou H, et le drag bouton droit panse sans jamais toucher aux éléments. Annule explicitement la « persistance outil » de S4 REQ-10 (renégociation demandeur 2026-12-11).

## Requirements

- **REQ-01 — Outils à usage unique :** WHEN un texte est posé depuis l'outil Texte armé, THEN Mira shall revenir au mode Sélection dès le posage.
- **REQ-01 — (suite forme) :** WHEN une forme est posée depuis son outil armé, THEN Mira shall revenir au mode Sélection dès le posage.
- **REQ-02 — Échap désarme sans toucher la sélection :** WHILE un outil est armé, IF Échap est pressé hors zone de saisie, THEN Mira shall désarmer l'outil en laissant la sélection inchangée.
- **REQ-03 — Bascule Sélection ⇄ Hand :** WHEN le bouton Sélection actif est recliqué, THEN Mira shall activer le mode Hand avec curseur grab.
- **REQ-03 — (clavier H) :** WHEN H est pressé hors zone de saisie et sans modificateur, THEN Mira shall activer le mode Hand.
- **REQ-03 — (retour clavier V) :** WHILE le mode Hand est actif, WHEN V est pressé hors zone de saisie, THEN Mira shall revenir à Sélection sans effacer la sélection.
- **REQ-04 — Pan au clic droit :** WHEN un drag démarre au bouton droit sur le canvas, THEN Mira shall panser le board jusqu'au relâchement sans déplacer ni modifier aucun élément.
- **REQ-04 — (suite menu natif) :** WHILE le geste de pan bouton droit est en cours sur le canvas, THEN Mira shall supprimer le menu contextuel natif du navigateur.

## Invariants & Boundaries

- INV-1 — Moteur canvas intact : coordonnées monde, zoom molette au pointeur 25–400 %, marquee et pan existants (Espace+drag, bouton central) rigoureusement préservés ; les tests ZOM/PAN restent verts.
- INV-2 — Refus nommé : un posage refusé côté serveur affiche son toast nommé (chemin existant conservé).
- Must not change : marquee clic-glisser sur le fond en mode Sélection, gestures de drag d'éléments, cycle de vie du commentaire livré E03.
- Non-goal v1 : modes Hand/lasso additionnels ; le commenté reste consommé au posage comme livré (doc Miro l'exempte — écart connu, non renégocié ici).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Armer T, cliquer deux endroits du fond | Un texte posé par clic ; après CHAQUE posage le rail revient à Sélection (bouton inactif) ; idem pour une forme armée puis posée | Test manuel navigateur + check automatisé pur du cycle `pendingTool` consommé au posage |
| [REQ-02] | Outil armé → Échap ; puis Échap de nouveau | Premier appui : outil désarmé, sélection inchangée (revue quick S3 « une couche par appui » préservée) | Test manuel + régression des tests clavier existants |
| [REQ-03] | Recliquer la flèche Sélection ; presser H puis V hors champ de saisie | Hand activé (curseur grab partout, marquee désarmé) ; V revient à Sélection sans vider la sélection ; dans un champ : aucun bascule | Test manuel + cas purs mapping clavier dans `selection.test.ts` |
| [REQ-04] | Drag bouton droit depuis le fond ; drag bouton droit depuis un élément (sans relâcher sur lui) | Le board panse, aucun élément déplacé ni persisté, menu contextuel natif absent ; marquee non déclenché | Test manuel + régression tests ZOM/PAN (`viewport.ts` lecture seule) |
| [INV-1] | Suite complète `npm test` avant/après la story | Tous les tests verts (dont ZOM/PAN/marquee) — aucun moteur touché | Test automatisé |

Verify: poser deux textes de suite (retour Sélection entre chaque clic), basculer V/H et au recliquic, panser au bouton droit depuis le fond ET depuis un élément, Échap qui désarme sans vider la sélection ; recharger — rien n'a bougé côté données.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-01..REQ-04)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns « Outils à usage unique », #interaction-primitives Pan/Raccourcis)
- url — https://help.miro.com/hc/en-us/articles/360017730553-Toolbars (usage unique ; Select ⇄ Hand V/H ; pan clic droit)

## Notes

- Decision: 2026-12-11 — « usage unique » choisi par le demandeur sur citation de la doc officielle Miro.
- Assumption: un posage REFUSÉ côté serveur consomme aussi l'outil (retour Sélection après toast INV-2) — cohérent avec « one-time use », à confirmer au build.