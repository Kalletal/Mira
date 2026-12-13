---
id: 7
type: story
title: "L'édition riche du contenu depuis les trois barres"
parent: epic-toolbar-contextuel-element
covers: [REQ-14, REQ-15, REQ-16, REQ-17]
okrs: [OKR-2]
invariants: [INV-T1, INV-T2]
context: [app/web/src/components/SelectionActionBar.tsx, app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/elements-routes.ts, app/web/tests-e2e/pilule-contextuelle.spec.ts]
after: [6]
refined: true
hitl: false
risk: high
---

# L'édition riche du contenu depuis les trois barres

## Description

Les contrôles riches des trois barres passent de « bientôt » à fonctionnels : gras/italique/souligné/barré, alignements, puces/listes, interligne, surligneur et liens s'appliquent au passage sélectionné — ou à tout le contenu sans sélection — du post-it, du texte et de la forme. C'est la story risquée de l'activation : elle crée le format de persistance structuré du contenu (chaîne plate aujourd'hui) sur lequel S6 a posé lettrage et taille.

## Requirements

- **Format riche persisté :** WHEN un formatage est appliqué, Mira shall le stocker côté serveur attaché au contenu de post-it, texte ET forme — PAS en chaîne plate.
- **[REQ-14] — Caractères sur sélection :** IF gras/italique/souligné/barré est actionné avec une portion sélectionnée THEN Mira shall ne formatter QUE cette portion.
- **[REQ-14] — Sans sélection :** IF l'un de ces contrôles est actionné sans sélection THEN Mira shall formatter tout le contenu de l'élément.
- **Toggle :** WHEN un format déjà actif sur la sélection est re-actionné, Mira shall le retirer de cette sélection et persister le retrait.
- **[REQ-15] — Paragraphes :** WHEN alignement, puces/liste ou interligne est actionné, Mira shall l'appliquer au(x) paragraphe(s) concerné(s) et le persister pour les trois types.
- **[REQ-16] — Surligneur :** IF surligner est actionné sur une portion THEN Mira shall appliquer le surlignage à cette portion seule, persisté et rendu pour les trois types.
- **Palette surligneur :** WHILE le sélecteur de surlignage est ouvert, Mira shall proposer un jeu de couleurs de surlignage cohérent avec la palette existante (pas de couleur inventée au clic).
- **[REQ-17] — Lien :** WHEN un lien est appliqué à une portion sélectionnée, Mira shall y associer l'URL saisie et l'afficher distinctement (style lien) après rechargement.
- **[REQ-14..17] verrous (INV-T2) :** WHILE l'élément est verrouillé ou protégé par autrui, TOUS ces contrôles shall rester désactivés ; refus nommés E02 inchangés.
- **Compatibilité legacy :** IF un élément porte un contenu plat antérieur THEN Mira shall le rendre tel quel sans formatage et l'éditer sans perte.

## Invariants & Boundaries

- Binding invariants : `INV-T1` (moteur canvas/viewport/gestes pointeur inchangés), `INV-T2` (matrice verrous E02).
- Must not change : boucle d'édition E02 au double-clic — elle doit rester intacte et préserver le formatage non touché ; lettrage/taille livrés en S6 ; menu ⋮ ; multi-sélection.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-14]/[REQ-16] | Post-it : sélectionner « deux », appliquer gras + surligné jaune | Seule « deux » porte le formatage ; reload → tenu | Test e2e `pilule-contextuelle.spec.ts` |
| [REQ-15] | Texte : aligner à droite + liste à puces sur 2 paragraphes | Rendu conforme et persisté après rechargement | Test e2e |
| [REQ-14]/[REQ-16] | Contenu interne d'une forme sélectionnée (mode édition) | Formatage appliqué, rendu dans la forme, reload → tenu | Test e2e |
| [REQ-17] | Appliquer un lien à une portion ; recharger | Style lien visible ; clic ouvre la cible | Test e2e + manuel |
| Compat legacy | Élément créé avant ce build (payload plat) | Rendu identique à aujourd'hui ; édition sans perte | Test unitaire payload + manuel |
| INV-T2 | Élément verrouillé protégé autrui sélectionné | Gras/alignement/surligneur/lien désactivés, aucun PATCH émis | Test e2e + unitaire planner |

Verify: sur un post-it, un texte et une forme : gras sur une portion seulement, liste et alignement, surlignage jaune, lien ; recharger le board — tout est là ; double-clic pour éditer le texte autour sans perdre les formats.

## References

- parent — _bmad-output/epic-toolbar-contextuel-element/epic-toolbar-contextuel-element.md (section Requirements, REQ-14..REQ-17)
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png · miro-barre-contextuelle-texte-2026-12-12.png · miro-barre-contextuelle-forme-2026-12-12.png
- code — app/server/elements-routes.ts (payload `content` aujourd'hui chaîne plate), app/web/src/views/CanvasBoard.tsx (rendu contenu + édition E02), épopée voisine _bmad-output/epic-temps-reel-equipe/ (payload partagé)

## Notes

- Assumption: le formatage vit dans un champ payload structuré ADDITIF à côté de `content` plat (legacy rendu tel quel) ; la forme exacte des « runs » est laissée au plan de build (candidat Winston si besoin d'un arbitrage).
- Assumption: activer une portion linkée ouvre sa cible dans un nouvel onglet (comportement Miro) — affichage distinct contractuel, l'ouverture est le geste attendu.