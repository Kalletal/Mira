---
id: 1
type: story
title: "Poser un cadre simple et titré"
parent: epic-cadre
covers: [REQ-04, REQ-05, REQ-07, REQ-08]
okrs: [OKR-2]
invariants: [INV-C1]
context: [app/web/src/api.ts, app/server/db.ts, app/server/elements-routes.ts, app/web/src/views/CanvasBoard.tsx, app/web/src/components/ToolRail.tsx, app/web/src/selection.ts, app/server/realtime.ts]
after: []
refined: true
hitl: false
risk: medium
---

# Poser un cadre simple et titré

## Description

Un utilisateur arme Cadre (tool-rail ou F), pose un cadre au clic ou au tracé, lui donne un titre court éditable — et le tout survit au rechargement du board. C'est la pierre angulaire : un nouveau type d'élément persistant traversé client → serveur → temps réel.

## Requirements

Critères EARS atomiques (un `shall` par ligne). Le menu des neuf formats appartient à la story 2 ; ici Cadre s'arme et pose directement, comme les outils existants.

- **Armement :** WHEN l'utilisateur clique Cadre dans la tool-rail ou appuie sur F, l'app shall armer la pose de cadre sur le canvas.
- **Pose au clic (REQ-04) :** WHEN Cadre est armé et l'utilisateur clique un vide du canvas, l'app shall poser le cadre de taille standard audit point.
- **Tracé au glissé (REQ-05) :** WHEN l'utilisateur clique-glisse avec Cadre armé, l'app shall tracer le cadre à la taille tracée sur le canvas.
- **Trace minuscule ignorée :** IF le glissé trace une zone plus petite que le seuil des formes E02, THEN l'app shall le traiter en simple clic.
- **Retour à Sélection :** WHEN l'utilisateur pose un cadre par clic ou par tracé, l'app shall revenir à l'outil Sélection.
- **Titre court (REQ-07) :** chaque cadre affiché shall porter un titre court sur son en-tête.
- **Édition du titre (REQ-08) :** WHEN l'utilisateur double-clique le titre d'un cadre, l'app shall ouvrir l'édition inline du titre.
- **Validation du titre :** WHEN l'utilisateur appuie sur Entrée pendant l'édition d'un titre, l'app shall enregistrer le nouveau titre court.
- **Annulation du titre :** WHEN l'utilisateur appuie sur Échap pendant l'édition d'un titre, l'app shall annuler l'édition sans modifier le titre.
- **Persistance (INV-C1) :** WHEN le board se recharge après pose et titrage, l'app shall restaurer le cadre à sa position, sa taille et son titre identiques.
- **Temps réel :** WHEN un second éditeur a le même board ouvert, il shall voir apparaître le cadre posé et titré sans rechargement manuel.

Verify: sur un board réel — F arme Cadre ; un clic pose un cadre à taille standard au point cliqué ; un clic-glissé trace sa taille ; double-clic sur le titre saisit « Semaine 50 » (Entrée valide, Échap annule une seconde édition) ; rechargement de la page : position, taille et titre intacts ; un second onglet connecté voit le cadre apparaître sans refresh. Le retour à Sélection suit chaque pose.

## Invariants & Boundaries

- INV-C1 — persistance serveur du regroupage (posée, titrée, restaurée au rechargement).
- Hors périmètre de cette story : menu des formats (story 2), attachement et déplacement porteur (story 3), redimensionnement/ratio/suppression (story 4), imbrication (story 5).
- Les garanties d'échec existantes d'E02 (rollback visuel ELN-1, jamais d'échec muet, refus nommés des verrous) s'appliquent au cadre sans réinvention.

## References

- parent — _bmad-output/epic-cadre/epic-cadre.md
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#interaction-primitives
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
- miro-doc — https://help.miro.com/hc/en-us/articles/360018261813-Frames

## Notes

- Assumption: apparence par défaut du cadre — rectangle blanc à liseré fin, titre court en en-tête, calqué sur Miro (« default color of a frame is white », doc Frames) ; reprise de l'Assumption datée 2026-12-11 des Notes du conteneur (passe visuelle Sally optionnelle non retenue — Decision 2026-12-11).
- L'armement sans menu est l'état transitoire assumé : la story 2 greffe le menu des formats par-dessus le même armement (propriétaire de REQ-01).
- Le seuil « trace minuscule ignorée » réutilise le comportement déjà livré des formes E02 — même geste, même tolérance, aucune invention.
- Outils à usage unique (renégociation EXPERIENCE 2026-12-11) : le retour à Sélection après pose vaut pour tous les outils sauf stylo/gomme/lasso/commentaire.
- Decision: 2026-12-11 — risque medium proposé et acté avec la découpe : nouveau type d'élément de bout en bout (schéma SQLite + whitelist serveur + rendu canvas + sync temps réel) ; si le choix modèle « élément vs calque » se révèle bloquant, c'est un question technique à trancher au build, pas une question produit.