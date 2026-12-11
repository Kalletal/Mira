---
id: 5
type: story
title: "Imbrication des cadres à la Miro actuelle"
parent: epic-cadre
covers: [REQ-15, REQ-16, REQ-17]
okrs: [OKR-2]
invariants: [INV-C1, INV-C2]
context: [app/web/src/views/CanvasBoard.tsx, app/web/src/selection.ts, app/server/db.ts, app/server/elements-routes.ts, app/server/realtime.ts, app/web/tests/selection.test.ts, app/docs/manual-tests.md]
after: [2, 3]
refined: true
hitl: false
risk: medium
---

# Imbrication des cadres à la Miro actuelle

## Description

Les cadres s'empilent dans les cadres sans limite de profondeur, façon Miro actuel : déposer un cadre sur un autre l'y imbrique, Ctrl pendant le dépôt superpose sans imbriquer, et un cadre imbriqué ne montre son titre qu'au survol ou à la sélection. Glisser un parent emporte sa hiérarchie non verrouillée ; les garanties E02 des stories 3–4 (refus nommés, pointeurs fantômes ignorés) couvrent chaque geste sans réinvention.

## Requirements

Critères EARS atomiques (un `shall` par ligne). L'imbrication réutilise le membre-ship story 3 — la garde serveur « frameId refusé sur un élément de type frame » posée comme Never-story-5 est LEVÉE ici, avec ses validations d'existence/même board conservées.

- **Imbrication au dépôt (REQ-15) :** WHEN l'utilisateur dépose un cadre sur un autre cadre déverrouillé, l'app shall imbriquer le déposé dans ce parent.
- **Profondeur illimitée (REQ-15) :** WHILE des cadres sont déjà imbriqués, l'app shall appliquer la même règle de dépôt sans aucune limite de profondeur.
- **Portage du parent (REQ-15/REQ-10) :** WHEN l'utilisateur glisse un cadre parent en Sélection, l'app shall emporter les cadres imbriqués et éléments membres non verrouillés qu'il contient.
- **Échappement Ctrl (REQ-16) :** WHILE Ctrl est maintenu pendant le dépôt d'un cadre sur un autre, l'app shall poser sans imbrication par superposition simple.
- **Titre caché au repos (REQ-17) :** WHILE un cadre est imbriqué, son titre shall rester caché jusqu'au survol ou à la sélection.
- **Contour léger nommé (REQ-17) :** WHEN l'utilisateur survole un cadre imbriqué ou le sélectionne, l'app shall afficher un léger contour sur son rectangle.
- **Verrous laissés en place (INV-C2) :** IF un parent déplacé contient des contenus verrouillés par autrui, THEN l'app shall les laisser immobiles, règle REQ-10 livrée.
- **Imbrication persistée (INV-C1) :** IF le board se recharge après une imbrication, THEN l'app shall restaurer les cadres et leur rattachement parent à leurs positions identiques.
- **Temps réel :** WHEN un second éditeur a le même board ouvert, il shall voir imbrication et portage sans rechargement manuel.

Verify: sur un board réel — déposer un cadre A4 dans un cadre Personnalisé l'imbrique (rattachement visible après rechargement ×2) ; glisser le parent emporte l'enfant non verrouillé pendant que l'enfant verrouillé autrui reste immobile ; Ctrl maintenu au dépôt superpose sans trace d'imbrication (rechargement ×2 identique) ; le titre de l'imbriqué est invisible au repos, apparaît au survol et à la sélection avec un léger contour ; imbrications sur trois niveaux déposés/glisés/persistés ; second onglet voit les gestes sans refresh.

## Invariants & Boundaries

- INV-C1 — l'imbrication survivre au rechargement : rattachement parent persisté côté serveur comme tout élément (payload.frameId étendu aux frames, GET + DTO existants).
- INV-C2 / INV-2 — contenus verrouillés d'autrui jamais déplacés ni perdus sous un parent ; toast E02 nommé, jamais muet.
- La garde « pas de cadre dans un cadre » (story 3) est levée POUR l'imbrication ; refus nommés existants sur cibles fantômes/croisées entre boards restent en place tels quels.
- Hors périmètre : masquer/afficher des cadres, présentation plein écran par cadre, panneau Frames latéral (cf. Boundaries de l'épopée) — la hiérarchie reste purement structurelle.

## References

- parent — _bmad-output/epic-cadre/epic-cadre.md
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md#component-patterns
- miro-doc — https://help.miro.com/hc/en-us/articles/360018261813-Frames

## Notes

- Decision: 2026-12-12 — invariants INV-C1 et INV-C2 rattachés à la story : le portage du parent exercise les verrous (INV-C2) et la persistance de l'imbrication impose le rechargement ×2 (INV-C1), comme aux stories 3–4.
- Note: risque medium maintenu — contrairement aux stories précédentes, cette story touche des chemins serveur qui REFUSAIENT déjà l'imbrication (validatePayload frameId type-frame) et l'expansion de portage doit cascader sur plusieurs niveaux (`withFrameMembers` est plat aujourd'hui).