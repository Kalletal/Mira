---
type: epic
title: "La barre de création Mira se pose, trace et armé comme celle de Miro"
covers: []
okrs: [OKR-2]
invariants: [INV-1, INV-2]
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md          # OKR-2 « parité gestuelle », INV-1/INV-2
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md                 # renégociations posage/outils du 2026-12-11 (contrat de foi comportemental)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md                     # tokens couleurs/chrome pour le rail et les panneaux
  - _bmad-output/ux-designs/ux-miro-2026-12-08/.working/recherche-outils-barre-miro.md   # cartographie help.miro.com par outil (contrats Miro sourcés)
companions:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
after: []
refined: true
risk: medium
---

# La barre de création Mira se pose, trace et armé comme celle de Miro

## Description

Quand cette épopée est livrée, les gestes d'édition quotidiens suivent le contrat officiel documenté par [Miro](https://help.miro.com/hc/en-us/articles/360017730553-Toolbars) : outils à usage unique, bascule Sélection ⇄ Hand et pan au clic droit, formes tracées au drag-to-size posées en fond blanc avec édition texte automatique, pense-bête à menu de couleurs, rail complet calé sur la doc Miro (boutons réservés grisés assumés), et panneau Émojis OpenMoji ancré près de la barre. Source des contrats par outil : [recherche-outils-barre-miro.md](../ux-designs/ux-miro-2026-12-08/.working/recherche-outils-barre-miro.md) ; décisions demandeur 2026-12-11 tracées au memlog des spines.

## Outcome

Chaque membre de l'équipe édite son board sans penser à l'outil : le clic, le glisser et les raccourcis se comportent exactement comme chez Miro (OKR-2), y compris pour les pense-bêtes et émojis qui n'existaient pas.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 — Parité gestuelle « semblable à Miro » | Chaque geste quotidien du jour (texte coloré, forme, image Google, verrouillage, zoom molette, commentaire/@mention) faisable dans l'outil | 0 geste disponible hors Miro | Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition | Un manager refait la grid hebdo de A à Z dans l'outil en moins de temps que sur Miro | L'équipe utilise des réglages (zoom, verrous protégés) sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante | S1, S2, S3, S4, S5 |

## Invariants

Invariants portés par le PRD (_bmad-output/prd-whiteboard-planning/), liés à cette épopée dès son raffinage.

- **INV-1 — Moteur canvas intact :** Mira shall préserver les coordonnées monde, le zoom molette au pointeur 25–400 %, et la rigueur marquee / pan sur tous les gestes de cette épopée (tests ZOM/PAN verts en continu).
- **INV-2 — Refus nommé :** IF un posage ou une modification est refusé côté serveur, THEN Mira shall afficher un toast nommant le motif et son auteur, jamais d'échec muet.

## Requirements

- **REQ-01 (OKR-2) — Outils à usage unique :** WHEN un texte, une forme ou un pense-bête est posé depuis un outil armé, THEN Mira shall revenir automatiquement au mode Sélection (doc officielle Miro ; exception future stylo/gomme/lasso hors périmètre).
- **REQ-02 — Échap désarme sans toucher la sélection :** WHILE un outil est armé, IF Échap est pressé, THEN Mira shall désarmer l'outil en laissant la sélection inchangée.
- **REQ-03 — Bascule Sélection ⇄ Hand :** WHEN le bouton Sélection actif est recliqué ou que H est pressé hors zone de saisie, THEN Mira shall activer le mode Hand (curseur grab) ; V revient à Sélection sans effacer la sélection.
- **REQ-04 — Pan au clic droit :** WHILE le board est ouvert, WHEN un drag au bouton droit parcourt le canvas, THEN Mira shall panser le board sans déplacer ni modifier aucun élément (INV-1 : marquee et zoom inchangés).
- **REQ-05 — Popover formes étendu :** WHEN l'entrée Formes du rail est ouverte, THEN Mira shall proposer rectangle, carré à coins arrondis, cercle/ellipse, losange, étoile, triangle et bulle de dialogue.
- **REQ-06 (OKR-2) — Tracé au drag-to-size :** WHILE une forme est armée, WHEN le pointeur est glissé sur le fond après l'enfoncement, THEN Mira shall prévisualiser la forme à la taille du geste puis la poser à cette taille au relâcher ; un clic sans glissement bascule en REQ-07.
- **REQ-07 — Clic seul paritaire :** WHEN un clic simple pose une forme armée, THEN Mira shall la poser à la taille par défaut Miro avec fond blanc — jamais noir — et activer l'édition de texte automatiquement au centre.
- **REQ-08 — Redimensionnement libre des formes :** WHILE une forme sélectionnée est redimensionnée par ses coins, THEN Mira shall laisser tout ratio libre (carré ↔ rectangle), pense-bêtes exclus (voir REQ-11).
- **REQ-09 — Type « sticky note » persisté :** WHEN un pense-bête est posé, THEN Mira shall créer un élément de type pense-bête portant sa couleur, persisté côté serveur par charge utile additive.
- **REQ-10 (OKR-2) — Pose du pense-bête :** WHEN l'outil Pense-bête est armé (rail ou touche N), THEN Mira shall ouvrir le menu des couleurs figées façon Miro (pas de couleur personnalisée) ; le curseur affiche un mini post-it et le clic pose un carré au fond choisi avec la saisie texte activée en son centre.
- **REQ-11 — Carré verrouillé :** WHILE un pense-bête est redimensionné par ses coins, THEN Mira shall conserver le ratio carré (échelle uniforme).
- **REQ-12 — Rail complet calé sur Miro :** WHEN le board s'ouvre, THEN Mira shall afficher le rail dans l'ordre de la doc officielle avec « Formats & Flux » et « Dessin à main levée » réservés grisés inertes (« bientôt ») et « Modèles » actif fonctionnel.
- **REQ-13 — Panneau Émojis près de la barre :** WHEN l'entrée émojis du rail est ouverte, THEN Mira shall afficher un panneau ancré près de la barre avec recherche et grille OpenMoji.
- **REQ-15 — Posage d'un émoji :** WHEN un émoji du panneau est cliqué, THEN Mira shall le poser sur le board en élément redimensionnable persisté.
- **REQ-16 — Retrait « Images libres de droits » :** WHEN la recherche d'images libre de droits est retirée (décision demandeur 2026-12-11), THEN Mira shall retirer l'entrée rail et le drawer droit, en préservant les images déjà posées.
- **REQ-14 — Visuels OpenMoji attribués :** WHILE des émojis sont affichés (panneau du board et, le jour où elle sera buildée, sélecteur de vignette), THEN Mira shall utiliser les visuels [OpenMoji](https://openmoji.org/) (CC BY-SA 4.0) embarqués localement avec mention de crédit dans le menu Profil / À propos.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** — Cycle de vie des outils + Sélection ⇄ Hand | Poser, tracer et naviguer comme Miro : retour à Sélection après posage, bascule V/H, pan clic droit | REQ-01, REQ-02, REQ-03, REQ-04 | INV-1, INV-2 | OKR-2 |
| **S2** — Posage des formes v1 | Armer une forme la tracer au drag ou la poser d'un clic en fond blanc éditable ; popover étendu | REQ-05, REQ-06, REQ-07, REQ-08 | INV-1, INV-2 | OKR-2 |
| **S3** — Pense-bête v1 | Menu couleurs → curseur post-it → carré posé avec saisie centrale, N, resize carré | REQ-09, REQ-10, REQ-11 (+ REQ-01/REQ-08 appliqués) | INV-1, INV-2 | OKR-2 |
| **S4** — Rail paritaire réservé | Le rail complet dans l'ordre Miro avec deux boutons réservés grisés et Modèles actif | REQ-12 | INV-1 | OKR-2 |
| **S5** — Panneau Émojis OpenMoji | Panneau ancré près de la barre, recherche + grille, pose d'émoji sur le board, crédits affichés | REQ-13, REQ-14, REQ-15 | INV-2 | OKR-2 |
| **B6** — Retrait « Images libres de droits » | Décommissionnement : entrée rail + drawer droit retirés, images posées préservées (la recherche était cassée : PIXABAY_API_KEY absente) | REQ-16 | INV-2 | — |

## Done when

- [ ] Un membre recopie une semaine réelle (grid hebdo) sans ouvrir Miro : formes tracées au drag, pense-bêtes posés au menu couleur, tout geste suit le contrat Miro documenté (OKR-2 Passable, INV-1 intacts — tests ZOM/PAN/marquee verts).
- [ ] Poser deux textes de suite revient l'outil à Sélection après chaque posage ; Échap désarme sans toucher la sélection.
- [ ] Une forme posée d'un clic est blanche avec le curseur texte déjà actif au centre ; tracée au drag elle porte exactement la taille du geste.
- [ ] Le rail affiche l'ordre de la doc Miro, « Formats & Flux » et « Dessin à main levée » grisés inertes, undo/redo toujours portés par E04.
- [ ] Le panneau Émojis remplace le drawer droit ; les émojis posés tiennent au rechargement ; crédit OpenMoji visible dans Profil / À propos.

## Boundaries

- Non-goal : lignes connectées et « Plus de formes » étendu (candidats ultérieurs, EXPERIENCE.md ⑥) ; conversion pense-bête carré → rectangle ; moteur de tracés main levée ; GIFs et autocollants illustrés ; recherche d'images libres de droits (Dropped ci-dessous).
- Touch point : modèle d'éléments serveur — charges additives pour le texte interne porté par les formes, le type `sticky` et le type `emoji`, propriétaire : cette épopée.
- Périmètre voisin intouché ici : segment Cadre (épopée [epic-cadre](../epic-cadre/epic-cadre.md)), undo/redo (E04), cycle de vie du commentaire livré E03.

## References

- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, section OKRs (OKR-2) et invariants INV-1/INV-2
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns, #interaction-primitives)
- ux — _bmad-output/ux-designs/ux-miro-2026-12-08/.working/recherche-outils-barre-miro.md (contrats Miro par outil, sources help.miro.com)

## Notes

- Decision: 2026-12-11 — découpe en 5 stories + 1 bug acceptée par le demandeur après présentation ; outils à usage unique choisis sur la citation de la doc officielle Miro (« Toolbars », Add content by dragging).
- Decision: 2026-12-11 — autocollants illustrés abandonnés (aucun dépôt libre pérenne trouvé) ; émojis uniquement, visuels OpenMoji CC BY-SA 4.0 choisis par le demandeur (« ils ont l'air sympa »).
- Decision: 2026-12-11 — unification : la même bibliothèque OpenMoji sert partout où des émojis sont disponibles, y compris pour `story-vignette-emoji-recherche` au moment de la replanifier (décision demandeur « prends la même bibliothèque partout »).
- Decision: 2026-12-11 — « Formats & Flux » et « Dessin à main levée » : boutons réservés grisés, rien n'est implanté ; « Modèles » conservé fonctionnel tel quel.
- Dropped: GIFs et packs d'autocollants illustrés (hors périmètre Mira, Marketplace exclue du PRD).
- Dropped: recherche d'images « Images libres de droits » (drawer IMG-1 / Pixabay) — décommissionnée par le demandeur 2026-12-11 (« tu peux supprimer définitivement… ce n'était pas conforme à Miro ») ; retrait portés par B6, panneau Émojis par S5.
- Decision: 2026-12-11 — B6 devient un ticket de retrait (plus de correction de clé Pixabay attendue) ; les éléments image déjà posés sur les boards sont préservés (seul le chemin d'ajout disparaît).- Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review de ce conteneur passent à done sans revue supplémentaire.
