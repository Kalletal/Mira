---
type: epic
title: "La barre contextuelle d'élément à la Miro remplace la barre d'actions courante"
covers: []
okrs: [OKR-2]
invariants: [INV-T1, INV-T2, INV-T3]
sources:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
companions:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-toolbar-contextuel-element/miro-menu-plus-element-2026-12-12.png
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-texte-2026-12-12.png
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-forme-2026-12-12.png
after: []
refined: true
risk: medium
---

# La barre contextuelle d'élément à la Miro remplace la barre d'actions courante

## Description

Aujourd'hui, cliquer un élément affiche une barre plate unique (Verrouiller · Protéger · Créer un cadre · Supprimer — `SelectionActionBar.tsx`, E02/S6). Le demandeur demande sa substitution par le toolbar contextuel de Miro : une pilule ancrée près de l'élément dont les contrôles dépendent du type (post-it, texte, forme), se terminant par un menu ⋮ repris à l'identique de la capture `miro-menu-plus-element-2026-12-12.png` (copie demandeur 2026-12-12). Porté en épopée autonome validée par le demandeur le 2026-12-12 (« j'épèle, 5 stories »), hors carte E01→E06 du PRD comme epic-cadre ; consomme les acquis verrous E02 (INV-2) et cadres (REQ-06/REQ-13 epic-cadre).

## Outcome

Un membre édite ses post-its, textes et formes depuis la barre qui suit l'élément — comme dans Miro au quotidien — sans perdre aucun comportement existant (verrous nommés, créer un cadre, multi-sélection) ; cible OKR-2 (parité gestuelle Miro).

## Requirements

Format EARS maison (cf. epic-cadre / epic-refonte-ux-mira) : WHEN / WHILE / IF…THEN suivi de `shall`, voix active, sujet nommé. Les IDs sont stables et cités par les stories via `covers`.

- **REQ-01 — Remplacement :** WHEN l'utilisateur sélectionne un élément en mono-sélection, Mira shall afficher la pilule ancrée près de l'élément, en remplacement de `.element-actionbar`.
- **REQ-02 — Menu ⋮ identique :** WHEN le ⋮ terminal est ouvert sur une mono-sélection, Mira shall afficher le menu de `miro-menu-plus-element`, entrées, ordre et sous-menus conformes.
- **REQ-03 — Raccourcis affichés :** WHILE le menu ⋮ est ouvert, Mira shall afficher à chaque entrée son raccourci quand la capture en porte un.
- **REQ-04 — Actions existantes câblées :** WHEN une entrée du menu ou de la barre correspond à une fonctionnalité Mira existante, Mira shall exécuter l'action depuis cette surface.
- **REQ-05 — Entrées sans engine grisées :** IF une entrée n'a pas de fonctionnalité Mira derrière elle, THEN Mira shall l'afficher visible mais désactivée avec la mention « bientôt », sans effet au clic.
- **REQ-06 — Variante post-it :** WHEN un pense-bête est sélectionné, la pilule shall afficher les contrôles de `miro-barre-contextuelle-post-it-2026-12-12.png`, dont le sélecteur de couleur de remplissage câblé.
- **REQ-07 — Verrous et protection préservés :** WHILE l'élément est verrouillé ou protégé, la pilule shall refléter cet état (cadenas/bouclier, lever/retrait nommés).
- **REQ-08 — Variante texte :** WHEN un texte est sélectionné, la pilule shall afficher les contrôles de `miro-barre-contextuelle-texte`, dont le stepper taille câblé et l'encre via pastille-palette.
- **REQ-09 — Variante forme :** WHEN une forme est sélectionnée, la pilule shall afficher les contrôles de `miro-barre-contextuelle-forme`, sélecteur des 7 formes PATCH-able inclus.
- **REQ-10 — Cadre et multi-sélection :** WHEN un cadre ou plusieurs éléments sont sélectionnés, la pilule shall afficher sa variante propre (ratio cadre inclus) sans régression des comportements actuels.
- **REQ-11 — Taille sur tout type :** WHEN le stepper de taille est actionné depuis la barre d'un post-it ou d'une forme, Mira shall appliquer et persister la taille du contenu.
- **REQ-12 — Police en sous-menu :** IF l'utilisateur ouvre le contrôle Police des trois barres THEN Mira shall dérouler un sous-menu de polices appliqué au contenu de l'élément sélectionné et persisté.
- **REQ-13 — Catalogue 41 polices :** WHILE le sous-menu Police est ouvert, Mira shall lister au moins quarante et une polices nommées applicables aux trois types.
- **REQ-14 — Formatage riche des caractères :** IF gras/italique/souligné/barré est actionné sur une sélection THEN Mira shall formatter ce passage ; sans sélection, tout le contenu.
- **REQ-15 — Mise en forme des paragraphes :** WHEN alignement, puces/listes ou interligne est actionné depuis une des trois barres, Mira shall l'appliquer au contenu concerné et le persister.
- **REQ-16 — Surligneur :** IF surligner est actionné sur une portion THEN Mira shall n'appliquer le surlignage qu'à cette portion, persisté pour les trois types.
- **REQ-17 — Lien dans le contenu :** WHEN un lien est appliqué à une portion sélectionnée depuis la barre, Mira shall l'y associer, l'afficher distinctement et le conserver après rechargement.
- **REQ-18 — Trait des formes :** WHEN épaisseur ou style du trait est réglé depuis la barre d'une forme, Mira shall appliquer ce tracé de contour et le persister après rechargement.
- **REQ-19 — Opacité du remplissage :** IF l'opacité du remplissage est réglée depuis la barre d'une forme THEN Mira shall appliquer cet alpha au remplissage rendu et le persister.
- **REQ-20 — Panneau de commentaires :** IF Commenter est actionné depuis une des trois barres THEN Mira shall ouvrir un fil de commentaires ancré sur l'élément sélectionné.
- **REQ-21 — Fil persisté par élément :** WHEN un membre publie un message ou une réponse, Mira shall l'enregistrer attaché à l'élément avec son auteur et sa date.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| (OKR-2) | Chaque geste quotidien du jour faisable dans l'outil — édition depuis la barre de l'élément sélectionné, comme Miro | Barre plate générique unique, peu de contrôles accessibles | Chaque membre édite post-it/texte/forme depuis sa barre contextuelle sans ouvrir Miro | Un manager refait une session d'édition courante sans quitter Mira | L'équipe utilise la barre sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante (PRD, section OKRs) | S1–S5 |

## Invariants

- **INV-T1 — Moteur intact :** les travaux de cette épopée shall laisser le rendu canvas, `viewport.ts` et les gestes pointeur inchangés.
- **INV-T2 — Verrous E02 préservés :** IF un élément protégé est déplacé ou supprimé par un membre autre que son poseur, THEN Mira shall refuser avec toast nommé (matrice E02 inchangée).
- **INV-T3 — Chrome sans fantôme :** WHEN la sélection est hors cadre visible, la pilule shall rester cachée ; les gestes canvas traversent la barre comme en S6 (inchangé).

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Pilule contextuelle ancrée remplaçant `.element-actionbar`, avec menu ⋮ identique et entrées câblées/grisées | REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-07 | INV-T1, INV-T2, INV-T3 | OKR-2 |
| **S2** | Barre contextuelle du post-it conforme capture, couleur de remplissage câblée — pose le routage par type | REQ-06 | INV-T2 | OKR-2 |
| **S3** | Barre contextuelle du texte : stepper taille → `fontSize`, encre via pastille-palette ; swatches inline retirés | REQ-08 | INV-T1, INV-T3 | OKR-2 |
| **S4** | Barre contextuelle de la forme : sélecteur des 7 formes PATCH-able, couleurs câblées | REQ-09 | INV-T1 | OKR-2 |
| **S5** | Variantes cadre et multi-sélection + suite de régression bout-en-bout E02/Cadre/copier-coller | REQ-10 | INV-T1, INV-T2 | OKR-2 |
| **S6** | Lettrage : sous-menu Police (≥ 41 polices) et stepper taille actifs sur post-it/texte/forme, persistés et rendus | REQ-11, REQ-12, REQ-13 | INV-T1, INV-T2 | OKR-2 |
| **S7** | Édition riche du contenu depuis les trois barres : B/I/U/S, alignements, puces/listes, interligne, surligneur, lien — formatage persisté et rendu pour les trois types | REQ-14, REQ-15, REQ-16, REQ-17 | INV-T1, INV-T2 | OKR-2 |
| **S8** | Forme : épaisseur/style du trait + opacité/remplissage câblés, persistés et rendus | REQ-18, REQ-19 | INV-T1 | OKR-2 |
| **S9** | Commentaires depuis la barre : fil ancré par élément, publication/réponses persistées et visibles après rechargement | REQ-20, REQ-21 | INV-T2 | OKR-2 |

## Done when

- Sélectionner n'importe quel élément affiche la pilule contextuelle du type — plus aucune trace de l'ancienne barre plate.
- Le menu ⋮ reprend la capture demandeur à l'identique (entrées, ordre, séparateurs, raccourcis affichés) ; les entrées sans engine sont grisées « bientôt » et inertes.
- Post-it, texte et forme éditent depuis leur barre ce qui existe côté Mira (couleurs, taille, type de forme) ; le tout survit au rechargement du board.
- Vérification intégrée : verrous nommés E02, Créer un cadre et ratio cadre, multi-sélection et gestes canvas — aucune régression (INV-T1/T2/T3).
- Lettrage : le contrôle Police ouvre un sous-menu listant au moins 41 polices nommées ; police et taille s'appliquent aux post-its, textes et formes depuis leur barre et survivent au rechargement (REQ-11..REQ-13).
- Contenu riche : gras/italique/souligné/barré, alignements, puces/listes, interligne, surligneur et liens appliqués depuis les trois barres ; formatage persistant et rendu pour les trois types (REQ-14..REQ-17).
- Forme : épaisseur/style du trait et opacité/remplissage réglables depuis sa barre, persistés et rendus (REQ-18/REQ-19).
- Commentaires : le bouton Commenter ouvre un fil ancré sur l'élément ; publication et réponses persistées, visibles après rechargement par tous les membres ; toute modification reste coupée par les verrous E02 (REQ-20/REQ-21).

## Boundaries

- Périmètre activé le 2026-12-13 (décision demandeur) : toutes les grises « bientôt » des rangées post-it/texte/forme deviennent fonctionnelles DANS cette épopée — engine texte riche inclus (REQ-11..REQ-19) ; l'ancien non-goal « engine de texte riche » est levé.
- Non-goal différé : menu ⋮ inchangé — z-order/calques (« Organiser », « Déplacer vers le calque »), Copier le lien, copie PNG, Copier/Coller le style, Lier, Enregistrer comme modèle, Export .csv, Info restent grisés « bientôt » (décision demandeur 2026-12-13 : « on y reviendra après »).
- Non-goal commentaires v1 : édition, suppression et résolution de messages hors périmètre — publication et réponses seulement ; actualisation au rechargement ou à la réouverture du board.
- Hors périmètre : import/upload de polices (catalogue embarqué ≥ 41 polices figé par cette épopée) ; conversion de type d'élément (« Convertir en »), demeurée retirée des barres à la demande du demandeur 2026-12-13.
- Touch point: `SelectionActionBar.tsx` remplacé — owner: cette épopée ; `.element-actionbar` retirée de `styles.css`.
- Touch point: verrous E02 et cadre epic-cadre (REQ-06/REQ-13) consommés tels quels via le menu ⋮ et les variantes.

## References

- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-menu-plus-element-2026-12-12.png (menu ⋮ Miro réel, fourni 2026-12-12 ; la reprise « à l'identique » est exigée par le demandeur)
- capture-demandeur — _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png · miro-barre-contextuelle-texte-2026-12-12.png · miro-barre-contextuelle-forme-2026-12-12.png (toolbars contextuelles Miro des trois types)
- capture-etat-actuel — _bmad-output/epic-toolbar-contextuel-element/mira-barre-actuelle-postit-2026-12-12.png (barre plate courante remplacée)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Component Patterns + Interaction Primitives (« barre contexte »)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Components (pill-floating) + Colors
- parent-prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, section OKRs (OKR-2 parité gestuelle)

## Notes

- Decision: 2026-12-12 — épopée autonome validée par le demandeur : découpe en 5 stories, ordre de build S1→S5 séquentiel (lane partagée `SelectionActionBar.tsx`/`CanvasBoard.tsx`/`styles.css`).
- Decision: 2026-12-12 — Assumption A1 confirmée par le demandeur (« oui ok pour tout ») : « à l'identique » = mise en forme, libellés et raccourcis de la capture ; les entrées sans engine Mira (liste exhaustive dans Boundaries) restent visibles mais désactivées avec « bientôt », sur le precedent tool-rail 2026-12 (« garder le bouton, non implémenté pour l'instant »).
- Decision: 2026-12-12 — Assumption A2 confirmée par le demandeur : Protéger/Retirer la protection et le ratio cadre (acquis INV-2 + epic-cadre REQ-06/REQ-13) vivent dans le menu ⋮ / les variantes, pour ne rien perdre de l'existant.
- Parked: candidates épopées futures — engine texte riche ; z-order/calques ; copier-le-lien/CSV/modèle d'élément. Le demandeur affinera au fil de l'eau (« on affinera au fur et à mesure », 2026-12-12). - Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review de ce conteneur passent à done sans revue supplémentaire.
- Decision: 2026-12-13 — replan demandé par le demandeur (chat Sofia) : activer TOUTES les grises « bientôt » des trois barres post-it/texte/forme dans cette épopée ; sources = captures demandeur du dossier de l'épopée, aucune nouvelle capture requise (« je ne vais pas tous refaire — recherche-les »).
- Decision: 2026-12-13 — « Commenter » est mis en place DANS cette épopée (volonté d'avancer plus vite sur les fonctionnalités) ; le menu ⋮ n'est PAS touché pour l'instant (« on y reviendra après »).
- Decision: 2026-12-13 — catalogue polices « complet » : au moins 41 polices différentes doivent être disponibles à la fin de cette épopée.
- Assumption: commentaires v1 = publication et réponses seulement, actualisation au rechargement (pas de live garanti) ; édition/suppression/résolution plus tard.
- Note: les reviews S3–S5 restent ouvertes — le demandeur traite les revues en cours et câble ce qui ne l'a pas été dans la même passe.
