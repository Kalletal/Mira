---
type: story
title: "Les smart guides Miro guident et aimantent l'alignement pendant le déplacement"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/selection.ts
  - app/web/tests/selection.test.ts
after: []
refined: true
hitl: false
risk: medium
---

# Les smart guides Miro guident et aimantent l'alignement pendant le déplacement

## Description

Quand on déplace un élément (ou un bloc porté) près d'un voisin, Mira affiche les guidelines bleues d'alignement de Miro — bords et centres partagés — et aiguille l'élément sur ces lignes. C'est l'outil de drag que le demandeur a identifié absent à la revue de la story 5 epic-cadre (décision 2026-12-12, option A : tracé séparé) ; il vise TOUS les glisses livrées, cadres compris, sans toucher au moteur de drag existant.

## Requirements

Critères EARS atomiques (un `shall` par ligne). IDs locaux (`backlog/`, pas d'épopée parente). Le calcul des guides reste un module pur testable hors DOM (calque `planGroupDrag`).

- **REQ-01 — Guides au voisinage :** WHEN le bord ou le centre du déplacé entre dans le seuil nommé, THEN Mira shall afficher la guideline verticale ou horizontale avec le voisin.
- **REQ-02 — Aimantation sur guide :** WHILE une guideline est affichée pendant le geste, l'élément déplacé shall se positionner aligné sur cette ligne plutôt qu'à la coordinate libre du pointeur.
- **REQ-03 — Libération sans aimant :** WHEN aucune cible n'est dans le seuil de détection nommé, THEN Mira shall déplacer l'élément à sa coordinate libre, sans guideline affichée.
- **REQ-04 — Guides effacés au relâcher :** WHEN le geste se termine, THEN Mira shall retirer toutes les guidelines du canvas (aucun résidu visuel).
- **REQ-05 — Cibles verrouillées valides :** IF un élément verrouillé d'autrui est le seul voisin dans le seuil, THEN Mira shall l'utiliser comme cible d'alignement sans tenter de le déplacer.
- **REQ-06 — Persistance inchangée :** WHEN l'aimantation ajuste la position finale, THEN Mira shall persister cette position par le chemin de sauvegarde existant (E02), refus nommé + rollback ELN-1 inchangés.
- **REQ-07 — Guide d'égal espacement :** WHILE le déplacé atteint la position équidistante d'un voisin aligné dans le seuil nommé, THEN Mira shall afficher le guide d'espacement médian.
- **REQ-08 — Aimantation à l'espacement :** WHILE le guide d'espacement est affiché, l'élément déplacé shall se caler sur l'écart médian plutôt qu'à sa coordinate libre.

## Invariants & Boundaries

- Must not change : drag groupé et portage cadre des stories 3–5 livrées (même delta, verrous immobiles toastés) ; zoom molette gelé E01 ; imbrication/détachement story 5 (`settleFrameDrop` évalue sa couverture sur la position FINALE aimantée du geste — géométrie persistée cohérente entre guide et rattachement).
- Boundaries : pas de « snap to grid » Miro et pas de bascule board « Align objects » en v1 — les DEUX sont des candidats v2 enregistrés au Notes (décision demandeur 2026-12-12).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01, REQ-02] | Glisser un post-it jusqu'à l'alignement de bord avec une forme voisine | Guideline affichée ; post-it collé à la ligne avant le relâcher | Test manuel + pur automatisé (calcul de guides/snap) |
| [REQ-03] | Geste loin de tout voisin | Aucun guideline, position libre du pointeur | Pur automatisé (seuil nommé) |
| [REQ-04] | Relâcher le geste | Canvas nettoyé — aucune guideline résiduelle au rechargement ou pendant un second geste | Test manuel |
| [REQ-05] | Voisin seul verrouillé par autrui | Alignement proposé sur le verrou ; l'élément protégé reste IMMOBILE (INV-2) | Négatif test + manuel |
| [REQ-06] | Position aimantée relâchée, puis coupure réseau simulée | Position persistée et rechargée à l'identique ×2 ; en échec : rollback ELN-1 nommé | Test E02 existant + manuel |
| [REQ-07, REQ-08] | Déplacer un bloc entre deux voisins déjà alignés sur le même axe | Guide d'espacement médian affiché à équidistance ; bloc calé sur l'écart médian avant le relâcher | Pur automatisé (géométrie) + manuel |

Verify: recopier une semaine réelle — aligner deux colonnes de la grid d'une glisse chacune : les guidelines bleues surgissent au voisinage, les blocs se collent bord à bord et centre à centre sans réglage manuel ; insérer un troisième bloc entre deux alignés : il se cale sur l'espacement médian ; recharger ×2, tout tient.

## References

- miro-doc — https://help.miro.com/hc/en-us/articles/4403634496402-Miro-for-mapping-diagramming (section « Use Smart guides for alignment », consultée 2026-12-12 : guidelines d'alignement verticale/horizontale + égal espacement, bascule Preferences → Align objects)
- miro-doc — https://help.miro.com/hc/articles/360018109574-Work-Smarter-not-Harder (section « Align objects » ; modération forum : guides au bord et au CENTRE des objets voisins par proximité)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Interaction Primitives + Component Patterns (contrat de parité gestuelle OKR-2)

## Notes

- Decision: 2026-12-12 — le demandeur a différé ce mécanisme de la story 5 epic-cadre (« Option A : smart guides en entrée dédiée »), tracé ici à l'issue du build (plan story-imbrication-des-cadres-a-la-miro-actuelle-plan.md, Boundaries Never).
- Decision: 2026-12-12 — v1 SANS bascule « Align objects » (Mira n'a pas de surface Preferences) ; le remaniement du menu ce portant (bascule board à la Miro) est un point à remanier PLUS TARD, candidat v2 — tracé ici pour ne pas se perdre.
- Decision: 2026-12-12 — l'ÉGAL ESPACEMENT entre objets entre dans la story (REQ-07/REQ-08), décision du demandeur contre la recommandation Sofia de le différer.
- Deferred: « snap to grid » Miro (réglage grille, distinct des guides) — candidat v2 avec la bascule Preferences, même registre que ci-dessus ; à re-tracer en entrée dédiée quand le lot se planifiera.