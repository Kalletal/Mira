---
type: story
title: "Le propriétaire choisit un emoji comme vignette du board, cherchable en français"
okrs: [OKR-2]
invariants: []
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md
refined: true
hitl: false
risk: low # cosmétique sur les aperçus ; si faux, gêne visuelle sans perte de données
---

# Le propriétaire choisit un emoji comme vignette du board, cherchable en français

## Description

Troisième source de vignette façon Miro (décision demandeur 2026-12-11, parité v1) : depuis le même point d'entrée que `story-vignettes-personnalisees-miro` (menu ⋮ tuile + puce barre), un sélecteur « Modifier la vignette » ouvre une grille d'emojis catégorisée avec **recherche par mots-clés français** (« soleil » → ☀️). Le choix remplace toute source précédente et persiste côté serveur. Contrat UX de foi : `_bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md` (#selecteur-vignette, #etats-microcopy) + maquette `mockups/vignette-flux.html` (écran 2).

## Requirements

- **REQ-01 — Sélecteur « Modifier la vignette » :** WHEN l'action est choisie pour un board personnalisable THEN Mira shall ouvrir une grille d'emojis catégorisée (~48–64 affichés par catégorie).
- **REQ-02 — Recherche en français :** WHEN une requête est saisie dans « Rechercher un emoji » THEN Mira shall filtrer sur l'index de mots-clés, sans accents ni casse.
- **REQ-03 — Aucun résultat :** IF aucune entrée ne correspond THEN Mira shall afficher « Aucun emoji trouvé pour “…” », sans envoi serveur.
- **REQ-04 — Vignette intacte à l'état vide :** IF la recherche ne rend aucun emoji THEN la vignette existante shall rester inchangée.
- **REQ-05 — Application immédiate :** WHEN un emoji est cliqué THEN Mira shall l'appliquer comme vignette du board et persister le choix entre sessions.
- **REQ-06 — Permissions héritées :** WHILE le board n'est pas personnalisable par le membre, Mira shall omettre « Modifier la vignette » des deux points d'entrée.

## Invariants & Boundaries

- Must not change : règles de créateur et stockage posés par `story-vignettes-personnalisees-miro` (socle) — cette story n'y ajoute qu'une source ; aucun aperçu automatique du contenu ; hash-routes gelées.
- Non-goal v1 : recherche multi-langue, emoji clavier/shortcuts, personnalisation de couleur de fond associée à l'emoji.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Sélecteur ouvert depuis ⋮ tuile puis depuis la puce barre (créateur) | Grille catégorisée conforme au contrat (#selecteur-vignette) et à la maquette écran 2, aux deux entrées | Test manuel + test automatisé serveur (persistance) |
| [REQ-02, REQ-03, REQ-04] | Recherches « soleil », « SOLEIL », « zertyu » | « soleil »/« SOLEIL » retournent ☀️ et similaires ; « zertyu » affiche l'état vide exact, vignette inchangée | Test automatisé (filtrage) + test manuel |
| [REQ-05] | Clic sur un emoji puis rechargement ×2 / session suivante | Emoji affiché en tuile de façon stable (même mécanique que REQ-09 du socle), toast « Vignette mise à jour. » | Test automatisé serveur + test manuel |
| [REQ-06] | Menu ⋮ / puce barre pour un non-créateur | Action absente, comme au socle | Test automatisé serveur + test manuel |

Verify: choisir un emoji par recherche (« soleil »), recharger deux fois — la tuile montre l'emoji ; chercher « zertyu » — message d'état vide exact, rien ne casse ; non-créateur — action invisible.

## References

- ux — _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md (#selecteur-vignette, #etats-microcopy) — contrat de foi du sélecteur
- ux — _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/mockups/vignette-flux.html — écran 2 : grille + recherche fonctionnelle (démo mots-clés)
- url — https://community.miro.com/ask-the-community-45/lost-thumbnails-and-where-to-change-them-29391 — sélecteur emoji réel observé par le demandeur (captures 2026-12-11)
- story — _bmad-output/backlog/story-vignettes-personnalisees-miro.md — socle : entrées, stockage multi-sources, permissions

## Notes

- Decision: 2026-12-11 — recherche d'emoji dans la v1 (« Oui ça serait bien d'implémenter la recherche d'emoji en v1 »), découpe après le socle acceptée (« Ok pour la a »).
- Open question: sourcing de l'index de mots-clés FR (table curatée manuelle vs noms Unicode/CLDR embarqués) — technique, à trancher au build avec Winston ; impacte seulement la couverture de REQ-02.
- Assumption: ~48–64 emojis affichés par catégorie avec 3–4 catégories — lot display distinct de l'index recherche (hypothèse contrat UX).