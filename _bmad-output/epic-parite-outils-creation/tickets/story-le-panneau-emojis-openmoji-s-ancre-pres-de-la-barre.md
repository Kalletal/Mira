---
id: 5
type: story
title: "Le panneau Émojis OpenMoji s'ancre près de la barre"
parent: epic-parite-outils-creation
covers: [REQ-13, REQ-14, REQ-15]
okrs: [OKR-2]
invariants: [INV-2]
context: [app/web/src/components/ImageSearchPanel.tsx, app/web/src/components/ToolRail.tsx, app/web/src/views/CanvasBoard.tsx]
after: []
refined: true
hitl: false
risk: medium # nouveau type d'élément (émoji posé), assets externes embarqués sous licence CC BY-SA et index de recherche à produire
---

# Le panneau Émojis OpenMoji s'ancre près de la barre

## Description

L'entrée émojis du rail ouvre un panneau ancré près de la barre (recherche + grille) alimenté par les visuels OpenMoji embarqués ; un émoji cliqué se pose sur le board en élément redimensionnable persisté ; le crédit CC BY-SA 4.0 s'affiche dans Profil / À propos.

## Requirements

- **REQ-13 — Panneau ancré près de la barre :** WHEN l'entrée émojis du rail est ouverte, THEN Mira shall afficher un panneau avec champ de recherche et grille d'émojis, ancré près de la tool-rail côté gauche.
- **REQ-15 — Pose d'un émoji :** WHEN un émoji du panneau est cliqué, THEN Mira shall le poser au centre du viewport visible en élément redimensionnable persisté.
- **REQ-15 — (persistance) :** WHEN le board est rechargé après la pose d'un émoji, THEN Mira shall restituer l'émoji posé à l'identique (charge additive).
- **REQ-14 — Visuels OpenMoji embarqués :** WHILE la grille d'émojis est affichée, THEN Mira shall dessiner chaque émoji depuis les assets OpenMoji servis localement par l'app.
- **REQ-14 — Zéro réseau pour la grille :** WHILE le panneau émojis fonctionne, THEN Mira shall n'effectuer aucun appel réseau externe pour afficher ou rechercher des émojis.
- **REQ-14 — Crédit visible :** WHEN le menu Profil / À propos est ouvert, THEN Mira shall mentionner OpenMoji et sa licence CC BY-SA 4.0 avec le lien du projet.

## Invariants & Boundaries

- INV-2 — Refus nommé : pose d'émoji refusée côté serveur → toast nommé, aucun élément fantôme.
- Must not change : gestes de resize existants (poignées coins) — l'émoji posé s'y conforme comme forme/image ; palette d'encre et chrome inchangés.
- Non-goal v1 : autocollants illustrés et GIFs abandonnés (aucun dépôt libre pérenne côté stickers — décision demandeur 2026-12-11) ; l'onglet « Autocollants » de la capture Miro n'est donc pas reconduit.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-13] — ouverture + position | Cliquer l'entrée émojis du rail sur un board | Panneau ouvert près de la barre à gauche (pas de drawer droit), champ « Rechercher un émoji » focusable, grille visible immédiatement sans réseau | Test manuel navigateur |
| [REQ-13/REQ-14] — recherche | Saisir « soleil », puis « SOLEIL », puis « zertyu » | Les deux premières requêtes rendent l'émoji attendu et similaires ; la dernière affiche un état vide sobre (« Aucun émoji trouvé pour … »), grille intacte | Test automatisé (filtrage index) + test manuel |
| [REQ-14] — origines des visuels | Inspecter le chargement de la grille (onglet réseau navigateur) | Zéro requête externe ; assets OpenMoji servis par l'app ; rendu identique aux deux thèmes si applicable chrome | Test manuel navigateur (network) + revue du diff d'assets embarqués |
| [REQ-15] — pose et persistance | Cliquer un émoji, recharger ×2, session suivante | Émoji posé au centre du viewport visible, redimensionnable par ses poignées ; restitué à l'identique après rechargement | Test automatisé serveur (payload additive) + test manuel |
| [REQ-14] — crédit | Ouvrir le menu Profil / À propos | Mention « OpenMoji — CC BY-SA 4.0 » avec lien openmoji.org, visible sans console | Test manuel |
| [INV-2] | Pose refusée côté serveur simulée | Toast nommé, aucun émoji fantôme sur le canvas | Test automatisé + test manuel |

Verify: rechercher « soleil », poser l'émoji au clic, recharger deux fois — il tient et se redimensionne ; réseau navigateur muet pendant la navigation dans la grille ; crédit OpenMoji visible dans Profil.

## References

- parent — _bmad-output/epic-parite-outils-creation/epic-parite-outils-creation.md (REQ-13..REQ-15)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns « ⑨ Émojis » ; retrait du drawer image documenté)
- url — https://openmoji.org/ (source des visuels, CC BY-SA 4.0) ; capture demandeur `9/image.png` (panneau Miro de référence)

## Notes

- Decision: 2026-12-11 — émojis uniquement, visuels OpenMoji choisis par le demandeur (« prends la même bibliothèque partout »).
- Assumption: index de recherche FR + EN produit au build à partir des mots-clés du jeu de données OpenMoji complétés d'une table FR pour les entrées courantes ; l'état vide et la requête « zertyu » suivent le contrat existant du sélecteur vignette (même UX que story-vignette-emoji-recherche).