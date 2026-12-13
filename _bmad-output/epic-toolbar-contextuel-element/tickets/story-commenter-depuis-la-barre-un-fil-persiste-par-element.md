---
id: 9
type: story
title: "Commenter depuis la barre : un fil persisté par élément"
parent: epic-toolbar-contextuel-element
covers: [REQ-20, REQ-21]
okrs: [OKR-2]
invariants: [INV-T2]
context: [app/web/src/components/SelectionActionBar.tsx, app/web/src/views/CanvasBoard.tsx, app/server/elements-routes.ts, app/web/src/api.ts]
after: [8]
refined: true
hitl: false
risk: medium
---

# Commenter depuis la barre : un fil persisté par élément

## Description

La bulle « Commenter » des trois barres passe de grise à fonctionnelle : elle ouvre un fil ancré sur l'élément où chaque membre publie et répond ; le fil est enregistré côté serveur attaché à l'élément avec son auteur, visible après rechargement par tous les membres. Dernier grisage des rangées — décision demandeur 2026-12-13 : dans cette épopée, pour avancer plus vite sur les fonctionnalités.

## Requirements

- **[REQ-20] — Ouverture du panneau :** IF le membre actionne Commenter depuis une barre post-it, texte ou forme THEN Mira shall ouvrir un panneau de fil ancré près de l'élément sélectionné.
- **Navigation clavier :** WHILE le panneau est ouvert, Escape shall le fermer et rendre le focus à la pilule (doctrine S1).
- **[REQ-21] — Publication :** WHEN un membre publie un message non vide, Mira shall l'enregistrer attaché à l'élément avec pseudo et horodatage.
- **[REQ-21] — Réponses :** WHEN un membre répond à un message du fil, Mira shall l'enregistrer comme réponse rattachée à ce message dans le même fil.
- **Lecture partagée :** WHILE le board est rechargé ou rouvert, Mira shall afficher les messages du fil avec leurs auteurs et horodatages, pour tous les membres authentifiés.
- **Longueur bornée :** IF un message dépasse la borne serveur THEN Mira shall refuser la publication avec une erreur nommée sans rien écrire.
- **[REQ-20] — Élément verrouillé :** WHILE l'élément est verrouillé ou protégé, le fil shall rester LISIBLE et PUBLIABLE (commenter ne modifie pas l'élément) ; les contrôles de modification restent coupés (INV-T2 inchangée).
- **Indicateur de volume :** WHEN un élément porte au moins un message, la pilule shall marquer le bouton Commenter (compteur ou pastille — style DESIGN.md pill-floating).

## Invariants & Boundaries

- Binding invariants : `INV-T2` (matrice verrous E02 — commenter n'y touche pas), `INV-T1` par ricochet (aucun geste canvas nouveau).
- Must not change : édition/suppression/résolution de messages HORS périmètre v1 ; actualisation au rechargement seulement, pas de poussée live garantie (épopée temps réel voisine non concernée en v1) ; menu ⋮ inchangé.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-20] | Clic Commenter sur post-it, texte et forme | Panneau de fil ouvert et ancré ; Escape ferme, focus rendu | Test e2e `pilule-contextuelle.spec.ts` |
| [REQ-21] | Publier « À revoir » puis répondre « noté » ; recharger | Fil affiche les deux messages avec auteurs + horodatages | Test e2e (POST puis reload) |
| Borne serveur | Message vide ou > borne envoyés via API | Refus nommé, aucune ligne écrite | Negative test routes commentaires |
| [REQ-20] verrouillé | Post-it protégé par autrui sélectionné | Fil lisible et publiable ; Verrouiller/couleurs inchangés (refus E02 nommés) | Test e2e + manuel |
| Indicateur | Élément avec 1 message puis rechargement | Bouton Commenter marqué du compteur 1 | Test e2e |

Verify: commenter un post-it d'un compte, répondre depuis un second compte ; recharger les deux boards — le fil des deux messages est visible sur l'élément ; idem rapide depuis une barre texte et une barre forme.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md (section Requirements, REQ-20..REQ-21)
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png (bulle commentaire des trois barres)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns, DESIGN.md (pill-floating)
- code — app/server/elements-routes.ts (pattern routes + auth + refus nommés à réutiliser), app/web/src/api.ts

## Notes

- Assumption: la borne serveur des messages reprend `MAX_TEXT_LENGTH` (4000) — constante déjà en place pour `content`.
- Decision: 2026-12-13 — demandeur : commentaires DANS cette épopée ; édition/suppression/résolution et live reportés plus tard.