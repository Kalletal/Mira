---
id: 2
type: story
title: "Le drawer de navigation latéral relie accueil, board et compte comme Miro"
parent: epic-refonte-ux-mira
covers: [REQ-03, REQ-04]
okrs: []
invariants: []
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/App.tsx, app/web/src/views/HomeView.tsx]
after: [1]
refined: true
hitl: false
risk: medium # composant partagé aux deux surfaces + sortie de session ; une régression bloque l'accès aux boards
---

# Le drawer de navigation latéral relie accueil, board et compte comme Miro

## Description

Un drawer de 280 px partagé s'ouvre depuis ☰ sur le board ou le burger sur l'accueil : c'est la navigation arrière de référence une fois la flèche « ← Mes boards » retirée par la story 3. Il porte les entrées v1 convenues et le menu compte.

## Requirements

- **REQ-03 — Ouverture :** WHEN l'utilisateur active ☰ (board) ou le burger (accueil), THEN l'app shall ouvrir un drawer de 280 px au-dessus du contenu, fond `{colors.surface-page}`.
- **REQ-03 — Fermeture Échap :** WHILE le drawer est ouvert, IF l'utilisateur appuie sur Échap, THEN l'app shall le fermer et rendre le focus à l'élément d'ouverture.
- **REQ-03 — Fermeture clic-hors :** WHEN l'utilisateur clique hors du drawer pendant qu'il est ouvert, THEN l'app shall le fermer sans autre effet.
- **REQ-04 — Entrées v1 :** WHEN rendu, le drawer shall présenter Accueil · Mes tableaux · Rechercher avec icônes outline, sans Favoris/Parcourir/Espaces.
- **REQ-04 — Navigation :** WHEN l'utilisateur choisit une entrée, THEN l'app shall naviguer vers la surface correspondante (Rechercher = accueil, champ recherche focussé).
- **REQ-04 — Compte :** WHEN rendu, le drawer shall ancrer le compte utilisateur en bas ouvrant un menu Profil · Se déconnecter.
- **REQ-04 — Déconnexion :** WHEN l'utilisateur choisit Se déconnecter, THEN l'app shall fermer la session et afficher l'écran d'authentification existant.
- **REQ-04 — Nouveau tableau :** WHEN l'utilisateur clique le bouton « + » en haut du drawer, THEN l'app shall créer un tableau vierge (action E01) et l'ouvrir.

## Invariants & Boundaries

- Binding invariants : aucun invariant propre ; les refus nommés INV-2 ne sont pas touchés par ce ticket.
- Must not change : le flux d'authentification existant (il est réutilisé, pas redessiné) ; le canvas et ses gestes.
- Non-goal v1 : Favoris / Parcourir / Espaces (minimalisme acté 2026-12-08), outils IA ni Marketplace — hors contrat produit.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-03] | ☰ sur un board ; burger sur l'accueil | Drawer 280 px superposé au contenu, focus visible | Test navigateur manuel |
| [REQ-03] | Échap puis réouverture + clic hors | Fermeture dans les deux cas, focus rendu à l'origine | Test navigateur manuel |
| [REQ-04] | Clic sur chaque entrée | Accueil et Mes tableaux ouvrent la bonne surface ; Rechercher focuse le champ de recherche | Test navigateur manuel |
| [REQ-04] | Menu compte → Se déconnecter | Session fermée, écran d'authentification affiché | Test navigateur manuel + reconnexion possible ensuite |
| [REQ-04] | Bouton « + » | Nouveau board vierge créé et ouvert (comportement E01) | Test navigateur manuel |

Verify: depuis un board, ☰ ouvre le drawer ; les trois entrées naviguent, Rechercher focuse la recherche de l'accueil ; le menu compte déconnecte proprement ; Échap et clic-hors ferment avec focus rendu.

## References

- parent — _bmad-output/epic-refonte-ux-mira/epic-refonte-ux-mira.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, section Information Architecture (Drawer panneau latéral)
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (Panneau latéral)

## Notes

- Assumption: « Mes tableaux » pointe vers l'accueil existant (la liste des récents y vit) tant que la story 8 ne le sépare pas — à trancher au raffinage de la story 8 si l'accueil se scinde.