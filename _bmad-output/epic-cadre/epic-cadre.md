---
type: epic
title: "Les cadres regroupent visuellement des éléments du canvas"
covers: []
okrs: [OKR-2]
invariants: [INV-C1, INV-C2]
sources:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
companions:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-cadre/miro-menu-formats-cadres-2026-12-11.png
after: []
refined: true
risk: low
---

# Les cadres regroupent visuellement des éléments du canvas

## Description

Le segment ⑧ de la tool-rail (EXPERIENCE.md Component Patterns, renégociation demandeur 2026-12-11 — anciennement segment ⑤) : un cadre délimité avec titre court qui regroupe visuellement des éléments — comme chez Miro, pour nommer un bloc de la grid. Porté en épopée autonome par le demandeur (relève du ticketing, 2026-12-08) ; hors carte d'épopées E01→E06 du PRD, renégociation assumée au même titre que multi-sélection/redimensionnement. Parité avec la doc Miro actuelle fixée par le demandeur le 2026-12-11 : l'imbrication illimitée entre donc (annule le regroupement non imbriqué de 2026-12-08).

## Outcome

Un manager cadre visuellement les blocs figés de sa grid, leur donne un titre court et les déplace d'un seul geste — la lecture d'un coup d'œil remplace l'enfilade d'éléments épars ; cible OKR-2 (parité gestuelle Miro).

## Requirements

Format EARS maison (cf. epic-refonte-ux-mira) : WHEN / WHILE / IF…THEN suivi de `shall`, voix active, sujet nommé. Les IDs sont stables et cités par les stories via `covers`.

- **REQ-01 — Ouverture du menu :** WHEN l'utilisateur arme Cadre (segment ⑧) ou appuie sur F, le menu des formats de cadre shall s'afficher.
- **REQ-02 — Neuf formats :** le menu Cadre shall lister Personnalisé / A4 / Lettre / 16:9 / 4:3 / 1:1 / Mobile / Tablette / Bureau, sans Diapositives ni ligne sous licence Miro.
- **REQ-03 — Armage d'un format :** WHEN l'utilisateur clique un format du menu, le système shall armer ce format pour la pose suivante.
- **REQ-04 — Pose au clic :** WHEN Cadre est armé et l'utilisateur clique le canvas, l'app shall poser le cadre à sa taille standard au point cliqué (OKR-2).
- **REQ-05 — Tracé au clic-glissé :** WHEN l'utilisateur clique-glisse avec Cadre armé, l'app shall tracer le cadre à la taille tracée sur le canvas (OKR-2).
- **REQ-06 — Créer depuis la sélection :** WHEN l'utilisateur choisit « Créer un cadre » dans le menu contextuel d'une sélection, l'app shall poser un cadre englobant les éléments sélectionnés.
- **REQ-07 — Titre court :** chaque cadre shall porter un titre court affiché sur son en-tête.
- **REQ-08 — Renommage :** WHEN l'utilisateur double-clique le titre d'un cadre, l'app shall ouvrir l'édition (Entrée valide, Échap annule).
- **REQ-09 — Attachement :** WHEN un cadre est posé autour d'éléments existants non verrouillés, le système shall faire rejoindre ces éléments au cadre.
- **REQ-10 — Déplacement porteur :** WHEN l'utilisateur glisse la bordure ou le titre d'un cadre en Sélection, l'app shall emporter les éléments et cadres imbriqués non verrouillés qu'il contient (OKR-2).
- **REQ-11 — Verrous respectés :** IF un cadre déplacé contient des éléments protégés, THEN l'app shall les laisser immobiles conformément à INV-2.
- **REQ-12 — Redimensionnement :** WHEN l'utilisateur glisse une bordure d'un cadre sélectionné, l'app shall redimensionner le cadre.
- **REQ-13 — Ratio :** WHEN l'utilisateur choisit un ratio dans le menu contextuel du cadre, l'app shall appliquer ce ratio au cadre.
- **REQ-14 — Suppression libérante :** WHEN l'utilisateur supprime un cadre, l'app shall retirer la délimitation et laisser les éléments contenus sur le board.
- **REQ-15 — Imbrication :** WHEN l'utilisateur dépose un cadre sur un autre, l'app shall imbriquer le déposé dans le parent (le portage du parent suit REQ-10).
- **REQ-16 — Échapper au nesting :** WHEN Ctrl est maintenu pendant le dépôt d'un cadre sur un autre, l'app shall poser sans imbrication (superposition simple).
- **REQ-17 — Titre des imbriqués :** WHILE un cadre est imbriqué, son titre shall rester caché jusqu'au survol ou à la sélection ; un léger contour apparaît alors.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| (OKR-2) | Chaque geste quotidien du jour (texte coloré, forme, image Google, verrouillage, zoom molette, commentaire/@mention) faisable dans l'outil — le cadre y ajoute tracer, titrer, ranger, déplacer d'un bloc | 0 geste disponible hors Miro | Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition | Un manager refait la grid hebdo de A à Z dans l'outil en moins de temps que sur Miro | L'équipe utilise des réglages (zoom, verrous protégés) sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante (PRD, section OKRs) | — |

## Invariants

- **INV-C1** — Un cadre posé, titré et rangé shall survivre au rechargement du board : l'état du regroupement est persisté côté serveur comme les autres éléments.
- **INV-C2** — Conformément à INV-2 du PRD, un élément protégé (bouclier, poseur nommé) shall refuser tout déplacement involontaire, y compris via son cadre parent ; toast nommé d'E02.

## Done when

- Un utilisateur peut tracer un cadre au format souhaité parmi les neuf du menu, lui donner un titre court, et y ranger visuellement des éléments existants (imbrication incluse par décision 2026-12-11 — memlog).
- Déplacer le cadre déplace son contenu non protégé en un seul geste ; supprimer le cadre libère son contenu sans perte.
- Vérification intégrée : tracé → titrage → rangement → déplacement survit au rechargement du board (INV-C1).

## Boundaries

- L'ancien non-goal « cadres imbriqués exclus » est levé : décision 2026-12-11 annule le non-imbrication de 2026-12-08 (memlog, parité avec la doc Miro actuelle demandée par le demandeur).
- Hors périmètre v1 : masquer/afficher des cadres, présentation plein écran par cadre, export PDF par cadre, panneau Frames latéral avec tri/organiser, lien direct vers un cadre, dimensions précises entre frames, duplication intelligente par date (Ctrl+D Miro), coloris du cadre dans la barre contextuelle, verrouillage/groupement de cadres — surfaces Mira inexistantes ou candidates à une épopée ultérieure.
- Touch point: tool-rail segment ⑧ Cadre — inventaire EXPERIENCE.md Component Patterns ; owner: cette épopée.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Information Architecture + Component Patterns (segment ⑧)
- capture-demandeur — miro-menu-formats-cadres-2026-12-11.png (menu Cadre Miro réel fourni par le demandeur 2026-12-11 ; companion copié dans ce dossier)
- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, section Epic map + OKR-2 ligne 72
- miro-doc — https://help.miro.com/hc/en-us/articles/360018261813-Frames (doc officielle Miro Frames, consultée 2026-12-11 : formats prédéfinis, poses clic/drag/clic-glissé, Create frame depuis sélection, move par bordure/titre emportant le contenu non verrouillé, delete libérant le contenu, nesting illimité avec Ctrl-drag pour éviter et titres cachés au repos, resize par bordures + ratio via menu contextuel)

## Notes

- Decision: 2026-12-08 — le demandeur fait du cadre sa propre épopée (« porte-épopée »), conformément à la relève du pied d'EXPERIENCE.md.
- ~~Decision v1 non imbriqué (memlog 2026-12-08)~~ — ANNULÉE par Decision: 2026-12-11 ci-dessous ; l'imbrication illimitée Miro actuelle s'applique.
- Decision: 2026-12-11 — « À l'identique de Miro » pour les comportements, vérifiés via help.miro.com Frames + modérateurs forum : déplacer un cadre emporte son contenu non verrouillé ; supprimer libère le contenu sans perte. Les éléments protégés restent (INV-2) — approbation demandeur des recommandations Sofia.
- Decision: 2026-12-11 — lignes sous licence Miro exclues du menu Cadre : Diapositives, Diagramme, Activités Engage, Prototype sont des produits Miro externes (badge « Licence Accéléré » sur la capture), hors contrat Mira de toute façon.
- Decision: 2026-12-11 — parité avec la doc Miro ACTUELLE demandée (« tout ce qui aurait pu se dire cette année, pas avant ») : l'imbrication illimitée entre dans le périmètre ; les formats prédéfinis sont ceux de la capture demandeur (neuf).
- Decision: 2026-12-11 — rattachement OKR-2 acté par délégation (« pour le reste je suis tes recommendations ») : geste posage F/clic-glissé/drag = parité gestuelle Miro, exactement ce que mesure OKR-2.
- Decision: 2026-12-11 — périmètre v1 sur recommandation Sofia : parité cœur (menu formats, pose, titre, ranger/déplacer avec verrous, suppression libérante, resize+ratio, imbrication) ; le reste va en candidates ultérieures (cf. Boundaries).
- Assumption: profondeur technique du modèle de données (cadre comme type d'élément parmi text/shape/image/sticky/emoji vs calque dédié) laissée au design technique des stories — HOW, pas WHAT produit. La contrainte SQLite `CHECK` existante s'étendra par le pattern `migrate()` déjà en place côté serveur si option « élément » retenue.
- Assumption: l'apparence visuelle du cadre (couleur par défaut blanche, liseré fin) suit la doc Miro « default color of a frame is white » ; pas de spec visuelle dédiée dans DESIGN.md pour l'instant — à affiner au raffinage story si nécessaire.
- Decision: 2026-12-11 — découpe en 5 stories actée par le demandeur : (1) poser un cadre simple et titré [REQ-04/05/07/08, INV-C1], (2) les neuf formats du menu [REQ-01/02/03], (3) ranger et déplacer d'un geste [REQ-06/09/10/11, INV-C2], (4) ajuster et supprimer sans perte [REQ-12/13/14], (5) imbrication [REQ-15/16/17]. Lane partagée CanvasBoard.tsx : construction séquentielle, pas de parallélisme promis.
- Decision: 2026-12-11 — aucun run ux-epic ni arch-epic pour cette épopée : la parité Miro (doc actuelle + capture demandeur) tient lieu de discovery UX ; passe visuelle Sally optionnelle si besoin émergent en story 1. Délégation demandeur (« je suis tes recommendations »).
- Parking: bug recherche images PIXABAY_API_KEY et divers findings E02/E03 tracés dans deferred-work.md ou les épopées voisines ; hors périmètre cadre, référencés pour contexte uniquement.