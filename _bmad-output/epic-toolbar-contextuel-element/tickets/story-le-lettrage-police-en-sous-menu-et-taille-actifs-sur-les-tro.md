---
id: 6
type: story
title: "Le lettrage : police en sous-menu et taille actifs sur les trois barres"
parent: epic-toolbar-contextuel-element
covers: [REQ-11, REQ-12, REQ-13]
okrs: [OKR-2]
invariants: [INV-T1, INV-T2]
context: [app/web/src/components/SelectionActionBar.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/elements-routes.ts, app/web/src/styles.css]
after: [5]
refined: true
hitl: false
risk: high
---

# Le lettrage : police en sous-menu et taille actifs sur les trois barres

## Description

Le contrôle Police cesse d'être un bouton isolé grisé : il ouvre un sous-menu de polices nommées (catalogue embarqué ≥ 41) appliqué au contenu, et le stepper de taille agit enfin sur post-it et forme — rendu immédiat, persistance serveur, survie au rechargement. Premier maillon de l'activation des grises « bientôt » ; il ouvre la matrice serveur (`fontSize`, `fontFamily`) sur laquelle repose la story suivante.

## Requirements

- **REQ-12 — Police en sous-menu :** IF le membre ouvre le contrôle Police des barres post-it, texte ou forme THEN Mira shall dérouler un sous-menu de polices dans la barre (pas de boutons éparpillés).
- **REQ-13 — Catalogue 41 polices :** WHEN le sous-menu Police est ouvert, Mira shall lister au moins quarante et une polices distinctes nommées du catalogue embarqué.
- **[REQ-12] — Application persistée :** WHEN un membre choisit une police, Mira shall l'appliquer au contenu de l'élément sélectionné, la persister côté serveur et la rendre immédiatement.
- **[REQ-13] — Aperçu de chaque entrée :** WHILE le sous-menu est ouvert, chaque ligne shall afficher son nom rendu dans SA propre police (choix visible avant clic).
- **Miroir du rendu réel :** IF un élément n'a pas de police stockée THEN la pilule shall afficher la police réellement rendue, jamais une valeur inventée (doctrine miroirs S2/S3).
- **[REQ-11] — Stepper taille sur les trois types :** WHEN ▴/▾ est actionné depuis n'importe laquelle des trois barres, Mira shall PATCH `payload.fontSize` borné [8, 96].
- **[REQ-11] — Serveur élargi :** IF un POSTIT ou une FORME reçoit `fontSize` THEN le serveur shall l'accepter et le borner comme pour les textes (matrice INV-2/E02 inchangée par ailleurs).
- **Persistance croisée :** WHEN police et taille sont changées depuis n'importe quelle barre, Mira shall les conserver après rechargement du board, pour post-it, texte ET forme.
- **[REQ-13] — Refus hors catalogue :** IF la police demandée figure hors du catalogue embarqué THEN le serveur shall refuser l'écriture avec une erreur nommée et l'UI shall rester sur la police rendue.
- **Verrous E02 (INV-T2) :** WHILE l'élément est verrouillé ou protégé par autrui, la pilule shall garder Police et taille désactivés ; les refus nommés existants ne bougent pas.

## Invariants & Boundaries

- Binding invariants : `INV-T1` (rendu canvas/viewport/gestes inchangés — le rendu du CONTENU change, pas le moteur), `INV-T2` (matrice verrous E02).
- Must not change : menu ⋮ et ses grises (« on y reviendra après ») ; boucle d'édition texte existante au-delà de son preservation du nouveau lettrage ; couleurs/formes déjà câblées en S2–S4.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-13] | Ouvrir le sous-menu Police d'un post-it | ≥ 41 lignes nommées, chacune rendue dans sa police | Test e2e `pilule-contextuelle.spec.ts` (comptage) + revue visuelle |
| [REQ-12]/[REQ-11] | Choisir « Roboto » + taille 32 sur un post-it ; idem texte et forme | Rendu immédiat ; après rechargement, police et taille toujours appliquées aux trois types | Test e2e (PATCH puis reload) |
| [REQ-11] serveur | PATCH `fontSize` sur sticky/shape hors bornes (7 / 99) | Valeur bornée à 8 / 96 acceptée ; type sans rapport rejeté nommé | Test unitaire routes éléments |
| [REQ-13] refus | Écrire une famille hors catalogue via API | Erreur nommée, payload inchangé | Negative test serveur |
| INV-T2 | Post-it verrouillé protégé par autrui sélectionné | Police et taille désactivées ; aucun PATCH émis | Test e2e + unitaire planner |

Verify: poser un post-it, un texte et une forme ; depuis chaque barre, changer la police via le sous-menu et la taille au stepper ; recharger — lettrage tenu sur les trois ; ouvrir le ⋮ : rien n'a bougé.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md (section Requirements, REQ-11..REQ-13)
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png · miro-barre-contextuelle-texte-2026-12-12.png · miro-barre-contextuelle-forme-2026-12-12.png
- code — app/web/src/selection.ts (registres `*_BAR_ENTRIES`, planners), app/server/elements-routes.ts (clamp fontSize, validation payload)

## Notes

- Assumption: le catalogue ≥ 41 polices = polices web sous licence libre embarquées localement dans l'app ; la sélection fine de la liste revient au développeur, le COUNT est contractuel.