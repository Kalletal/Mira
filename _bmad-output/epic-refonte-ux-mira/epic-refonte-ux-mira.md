---
tracker_id: ""
type: epic
title: "L'app Mira se présente et se manie comme Miro (refonte UX Accueil + board selon les spines)"
parent: ""
covers: []
okrs: [OKR-2]
invariants: []
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
companions:
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-lignes-recents-repos-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-lignes-recents-survol-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-ligne-favoris-repos-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-ligne-favoris-survol-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-modal-renommer-tableau-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-modal-details-tableau-2026-12-12.png
  - _bmad-output/epic-refonte-ux-mira/miro-modal-supprimer-tableau-2026-12-12.png
after: []
refined: true
risk: medium
---

# L'app Mira se présente et se manie comme Miro (refonte UX Accueil + board selon les spines)

## Description

L'existant E01/E02 porte un canvas fonctionnel mais des surfaces génériques : topbar plate, boutons horizontaux, label zoom, accueil minimal. Les spines finales DESIGN.md + EXPERIENCE.md décrivent la cible : *« l'existant E02 est la base à rechromer, pas à réécrire »*. Cette épopée refond toutes les surfaces de l'app selon les spines — Accueil Miro-like (salutation serif, recherche tableaux/membres, carrousel « Commencer de zéro », tableau des éléments récents liste/tuiles), drawer latéral 280 px partagé, chrome flottant du board (pilule titre top-left avec édition inline du nom + menu ⋮, tool-rail gauche segmentée avec outils persistants, widget zoom bottom-right, barre d'actions ancrée près de la sélection, drawer image droit), états Miro-like (skeletons, bandeau hors-ligne, 404 re-charté) et tokens DESIGN.md — sans toucher au moteur canvas GPU gelé ni aux payloads des stories dédiées du backlog. Demandeur : ticketing acté option A le 2026-12-09 ; périmètre élargi à l'Accueil + drawer le même jour (« si ce n'est pas prévu plus tard, il faut le faire maintenant »).

## Outcome

Les ~20 membres d'équipe ouvrent Mira et retrouvent immédiatement les réflexes Miro — de l'accueil (salutation, recherche, récents) jusqu'au board (chrome flottant, outils persistants, raccourcis V/T/R/O/D) — chaque geste quotidien tient dans l'outil sans retour à Miro (OKR-2).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 — Parité gestuelle « semblable à Miro » | Chaque geste quotidien du jour (texte coloré, forme, image, verrouillage, zoom molette) faisable dans l'outil | 0 geste disponible hors Miro | Chaque membre peut tenir SA journée dedans sans ouvrir Miro pour un besoin d'édition | Un manager refait la grid hebdo de A à Z dans l'outil en moins de temps que sur Miro | L'équipe utilise des réglages (zoom, verrous protégés) sans y penser — maniable « comme chez moi » | Test concret : recopier une semaine réelle existante | À relier au slice |

## Invariants

- **INV-1 — Moteur gelé :** le rechrome shall laisser intacts les coordonnées monde et le zoom molette au pointeur 25–400 %, gestes gelés PRD/E01.
- **INV-2 — Refus nommés préservés (héritité PRD) :** IF un geste touche un verrou protégé ou échoue côté serveur, THEN le board shall afficher le refus nommé tel qu'E02 et restaurer visuellement l'état serveur (ELN-1).

## Requirements

- **REQ-01 — Charte appliquée :** WHEN une surface refondue s'affiche, l'app shall n'utiliser que les tokens `{colors.*}` / `{typography.*}` de DESIGN.md.
- **REQ-02 — Grille fines lignes :** WHEN le canvas s'affiche, la grille shall être des fines lignes 1 px suivant zoom/pan, jamais des points (DESIGN.md).
- **REQ-03 — Drawer ouvert/fermé :** WHEN l'utilisateur active ☰ ou le burger, l'app shall ouvrir un drawer latéral de 280 px au-dessus du contenu ; Échap et clic-hors le ferment.
- **REQ-04 — Drawer entrées :** WHEN ouvert, le drawer shall présenter Accueil · Mes tableaux · Rechercher et le compte en bas menant à Profil / Se déconnecter.
- **REQ-05 — Navigation sans flèche :** WHEN un board est ouvert, l'app shall supprimer le bouton « ← Mes boards » ; la navigation arrière passe par ☰/drawer et le logo.
- **REQ-06 — Renommage inline persisté :** WHEN l'utilisateur édite le nom de la pilule (clic ou ⋮ Renommer) puis valide à Entrée, le board shall persister le nouveau nom côté serveur ; Échap annule.
- **REQ-07 — Refus de renommage :** IF le PATCH de renommage échoue, THEN l'app shall afficher le toast serveur nommé et restaurer le nom affiché (ELN-1).
- **REQ-08 — Menu ⋮ du board :** WHEN ouvert depuis la pilule, le menu ⋮ shall proposer Renommer, Préférences et Historique ; Préférences et Historique grisées « bientôt » ; Échap ferme avec restitution du focus.
- **REQ-09 — Tool-rail flottante :** WHEN un board est ouvert, l'app shall afficher une tool-rail gauche flottante à segments séparés par filet : Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire, puis Undo/Redo en segment bas.
- **REQ-10 — Outils persistants :** WHEN un outil armé pose un élément, l'app shall conserver l'outil actif jusqu'à Échap ou retour Sélection ; le clic suivant pose un autre élément du même type (OKR-2).
- **REQ-11 — Raccourcis d'armement :** WHEN l'utilisateur appuie sur V/T/R/O/D hors zone de saisie, l'app shall armer respectively Sélection / Texte / Rectangle / Ellipse / Losange ; Échap désarme puis ferme les panneaux puis désélectionne (OKR-2).
- **REQ-12 — Entrées réservées :** WHEN une fonctionnalité appartient à une autre édition ou story, l'entrée rail/menu correspondante shall rester visible grisée « bientôt » — Commentaire (E03), Undo/Redo (E04), Cadre (epic-cadre) ; le segment Modèles offre dès maintenant « Créer un tableau vierge ».
- **REQ-13 — Widget zoom borné :** WHEN l'utilisateur utilise − / + ou le menu % du widget bottom-right, le board shall appliquer 25/50/100/200/400 avec clamp 25–400 %, molette au pointeur inchangée (INV-1) ; le zoom reste fluide sans re-layout.
- **REQ-14 — Cadrages du widget :** WHEN l'utilisateur clique « ajuster-au-contenu » ou « zoom sur la sélection », le viewport shall cadrer respectivement tous les éléments ou la sélection courante ; IF aucune sélection, THEN l'entrée « zoom sur la sélection » shall être inactive.
- **REQ-15 — Barre ancrée :** WHEN au moins un élément est sélectionné, la barre d'actions shall s'afficher près de la sélection (au-dessus, en dessous si near-edge) et se replier en pastille ⋯ sur écran étroit.
- **REQ-16 — Actions groupées :** WHEN plusieurs éléments sont sélectionnés, la barre shall appliquer couleur / verrou / suppression au groupe entier ; IF un élément du groupe est verrouillé, THEN l'app shall laisser le reste agir et afficher le toast nommé (INV-2).
- **REQ-17 — Drawer image :** WHEN l'outil Image s'arme ou qu'une recherche d'image est ouverte, l'app shall présenter un drawer droit de 320 px conservant le comportement IMG-1 ; sous 1280 px il passe en overlay plein écran.
- **REQ-18 — Salutation serif :** WHEN l'accueil s'affiche, l'app shall saluer « Bonne soirée/travail/journée/matin, {pseudo} » selon l'heure en `{typography.greeting}`.
- **REQ-19 — Recherche accueil :** WHEN `/` est pressé hors champ, l'app shall focuser le champ de recherche ; Entrée ouvre le premier résultat ; placeholder conforme à la table Voice and Tone.
- **REQ-20 — Carrousel Commencer de zéro :** WHEN l'accueil s'affiche, l'app shall présenter un carrousel dont la première carte crée un tableau vierge (E01) ; les templates internes se branchent via story-premier-lot-templates.
- **REQ-21 — Récents liste/tuiles :** WHEN des boards récents existent, l'accueil shall les lister avec bascule liste/tuiles et clic ligne ouvrant le board ; ses colonnes sont portées par REQ-26.
- **REQ-22 — Skeletons de chargement :** WHILE accueil ou board charge, l'app shall afficher des skeletons sobres `{colors.surface-sunken}` ; le chrome reste immédiatement interactif pendant le peuplement du canvas.
- **REQ-23 — Bandeau hors-ligne :** IF la détection navigateur online/offline signale une coupure, THEN l'app shall afficher un bandeau pilule ambre haut-centre « Hors connexion — vos actions reprendront au retour » et le cacher au retour ; le canvas reste navigable.
- **REQ-24 — 404 re-charté :** IF un board est introuvable ou supprimé (BRD-2), THEN l'app shall afficher la carte propre « Tableau introuvable. » avec retour accueil, re-chartée DESIGN.md.
- **REQ-25 — Focus visible AA :** WHEN l'utilisateur navigue au Tab sur chrome et canvas, l'app shall montrer un focus `{colors.primary}` partout ; le Tab-y sur un élément du canvas shall le sélectionner (v1) ; toasts/refus en aria-live polite (OKR-2).
- **REQ-26 — Colonnes récents :** WHEN la liste des récents affiche des boards, l'accueil shall présenter les colonnes Nom (+ pastille couleur), Dernière ouverture et Propriétaire.
- **REQ-27 — Tri par en-tête :** WHEN l'utilisateur clique un en-tête de colonne du tableau (récents ou Favoris), l'app shall trier ses lignes sur cette colonne ; IF recliqué THEN inverser le sens.
- **REQ-28 — Menu ⋮ de ligne :** WHEN le menu ⋮ en fin de ligne est activé, l'app shall proposer Ouvrir dans un nouvel onglet · Renommer · Détails du tableau · Copier le lien du tableau · Supprimer (Dupliquer et Partager hors périmètre).
- **REQ-29 — Modal renommer :** WHEN « Renommer » est choisi, l'app shall ouvrir un modal centré au nom pré-sélectionné ; valider persiste via PATCH, Annuler/Échap/croix annulent sans sauver.
- **REQ-30 — Modal détails :** WHEN « Détails du tableau » est choisi, l'app shall afficher Nom (crayon → renommage), Propriétaire, Date de création et Dernière modification dans un modal fermé par Échap ou clic-hors.
- **REQ-31 — Copier le lien :** WHEN « Copier le lien du tableau » est choisi, l'app shall copier l'URL du board et afficher un toast « Lien copié » haut de fenêtre ; IF la copie échoue THEN afficher un toast d'erreur nommé (INV-2).
- **REQ-32 — Suppression irréversible :** WHEN la confirmation du modal « Supprimer le tableau ? » (« Cette action est irréversible ») est validée, l'app shall supprimer définitivement le board côté serveur et retirer sa ligne des récents ; Annuler ferme sans supprimer.
- **REQ-33 — Étoile favori :** WHEN l'utilisateur bascule l'étoile d'une ligne de tableau, l'app shall persister ce favori côté serveur pour son utilisateur ; un rechargement restaura l'état rempli/vide.
- **REQ-34 — Entrée drawer Favoris :** WHEN le drawer est ouvert, il shall présenter « Favoris » entre Accueil et Paramètres (réinstauré 2026-12-12) ; son clic navigue vers la page des favoris.
- **REQ-35 — Page Favoris :** WHEN l'entrée « Favoris » est ouverte, l'app shall lister les boards favorisés avec colonnes Nom · Dernière ouverture · Propriétaire ; IF aucun THEN afficher « Vous n'avez pas encore de tableaux favoris. ».
  - Chaque ligne Favoris shall porter l'étoile (dé-favoriser) et le menu ⋮ identique aux récents (REQ-28, REQ-33).
- **REQ-36 — Contrôles au survol :** WHILE le pointeur ou le focus clavier survole une ligne de tableau (récents ou Favoris), l'app shall afficher l'étoile et le menu ⋮ en fin de ligne ; hors survol ils shall rester masqués.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** tokens-charte-base | Toutes les surfaces refondues respirent la charte DESIGN.md (tokens CSS + grille 1 px) | REQ-01, REQ-02 | INV-1 | — |
| **S2** drawer-navigation | Le drawer 280 px partagé ouvre/ferme et navigue entre Accueil/board/compte | REQ-03, REQ-04 | — | — |
| **S3** pilule-titre-board-menu | La pilule top-left porte le nom éditable persisté + menu ⋮ ; la flèche texte disparaît | REQ-05…REQ-08 | INV-2 | — |
| **S4** tool-rail-outils-persistants | La rail gauche remplace la barre plate ; outils Miro persistants + raccourcis V/T/R/O/D | REQ-09…REQ-12 | INV-1, INV-2 | OKR-2 |
| **S5** widget-zoom-bottom-right | Le widget bottom-right pilote zoom/cadrages sans régresser la molette gelée | REQ-13, REQ-14 | INV-1 | OKR-2 |
| **S6** barre-actions-ancree-groupe | La barre d'actions s'ancre près de la sélection et agit au groupe multi-sélection | REQ-15, REQ-16 | INV-1, INV-2 | OKR-2 |
| **S7** drawer-image-droit | La recherche d'image vit dans le drawer droit 320 px / overlay < 1280 px | REQ-17 | — | OKR-2 |
| **S8** accueil-refonte-miro | L'accueil Miro-like : salutation, recherche, carrousel vierge, récents liste/tuiles | REQ-18…REQ-21 | — | OKR-2 |
| **S9** etats-accessibilite | Skeletons, bandeau hors-ligne, 404 re-charté, focus AA dont Tab-sélection canvas | REQ-22…REQ-25 | INV-1, INV-2 | OKR-2 |
| **S10** lignes-recents-favori-actions | Récents : colonnes triables + menu ⋮ fonctionnel par ligne (renommer, détails, copier le lien, supprimer) + étoile favori persistée au survol | REQ-26…REQ-33, REQ-36 | INV-2 | OKR-2 |
| **S11** page-favoris-drawer | Entrée drawer « Favoris » entre Accueil et Paramètres + page liste des tableaux favorisés (étoile dé-favoriser + menu ⋮ par ligne) | REQ-34, REQ-35 | — | OKR-2 |

## Done when

- L'accueil affiche salutation serif, recherche (« Rechercher un tableau », `/` la focuse, Entrée ouvre le premier résultat), carrousel « Commencer de zéro » (première carte « Créer un tableau vierge ») et tableau des récents avec bascule liste/tuiles ; le drawer 280 px s'ouvre depuis ☰/burger et ferme Échap/clic-hors.
- Ouvrir un board affiche le chrome flottant de DESIGN.md : pilule titre top-left (nom éditable inline persisté, ⋮), tool-rail gauche segmentée, widget zoom bottom-right ; plus de bouton « ← Mes boards » texte.
- Un outil armé reste actif jusqu'à Échap ou retour Sélection ; les raccourcis V/T/R/O/D arment les outils comme Miro (OKR-2).
- Recopier une semaine réelle : chrome + gestes suffisent sans ouvrir Miro (OKR-2 Passable), sans régression des acquis E01/E02 énumérés dans EXPERIENCE.md « Inspiration & Anti-patterns ».

## Boundaries

- Non-goal : payloads des stories dédiées du backlog — thème clair/sombre (`story-theme-sombre`), premier lot de templates (`story-premier-lot-templates`), redimensionnement à poignées, renommage app → Mira. Cette épopée construit les emplacements et entrées réservées (segments/menus grisés « bientôt » comme EXPERIENCE.md le spécifie) ; chaque story du backlog branche son payload sur l'emplacement livré.
- Non-goal : curseurs/avatars temps réel et commentaires actifs (E03) ; undo/redo actifs (E04) — emplacements réservés grisés.
- Non-goal : actions « Dupliquer » et « Partager » de tableau — écartées du périmètre par le demandeur le 2026-12-12.
- Non-goal : corbeille de tableaux — la suppression est définitive (décision demandeur 2026-12-12).
- Non-goal : cadres fonctionnels — l'entrée rail ⑤ appartient à `epic-cadre`.
- Touch point: tool-rail segment ⑤ Cadre — ENTRÉE réservée grisée jusqu'à epic-cadre ; owner: epic-cadre.
- Touch point: moteur canvas (viewport.ts, .world) — lecture seule pour ce rechrome ; owner: E01/E02 existants.

## References

- design — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, sections Information Architecture + Component Patterns + State Patterns + Interaction Primitives
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, section Components (pill-floating, tokens)
- prd — _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md, sections OKRs (OKR-2) + Shared invariants
- capture — _bmad-output/epic-refonte-ux-mira/miro-page-favoris-2026-12-12.png (page Favoris Miro)
- capture — _bmad-output/epic-refonte-ux-mira/miro-modal-renommer-tableau-2026-12-12.png, miro-modal-details-tableau-2026-12-12.png, miro-modal-supprimer-tableau-2026-12-12.png (modals cibles 2026-12-12)

## Notes

- Decision: 2026-12-09 — les stories 1 (tokens/grille) et 2 (drawer navigation) sont approuvées par le demandeur (`refined: true`) ; arbitrage des questions story 8 tranché sur pièces internet plus bas.
- Decision: 2026-12-09 — le demandeur acté la renégociation « clic gauche + glisse fond = marquee » (parité Miro d'origine) ; le pan passe à Espace+drag / bouton central. Le rechrome s'appuie sur cette base déjà implémentée et testée (story multi-sélection, en attente de validation du demandeur).
- Decision: 2026-12-09 — conflit de sources résolu par le demandeur : spine EXPERIENCE.md corrigée immédiatement (Interaction Primitives réécrites pour la renégociation marquee + pan Espace/bouton central, multi-sélection marquée livrée en attente validation) ; tracé dans .memlog du run ux-miro-2026-12-08.
- Decision: 2026-12-09 — périmètre élargi par le demandeur : Accueil + drawer inclus (« ce sont des refontes qu'il faudra effectuer… il faut le faire maintenant ») ; conteneur renommé epic-refonte-ux-mira.
- Decision: 2026-12-09 — découpe actée (arbitrage Sofia, relance demandeur « je ne sais pas, refaisons correctement ») : payloads thème-sombre / premier-lot-templates restent des stories backlog dédiées branchées sur les emplacements réservés livrés ici ; l'épopée se slice en stories revues séparément plutôt qu'en monolithe.
- Decision: 2026-12-09 — bandeau « Hors connexion » inclus (spine State Patterns) via détection navigateur online/offline côté client, sans travail serveur.
- Decision: 2026-12-09 — découpe validée par le demandeur en 9 stories (tableau S1→S9 ci-dessus) ; payloads thème-sombre/templates/cadre/undo restent hors périmètre de cette épopée.
- Decision: 2026-12-09 — recherche v1 = tableaux seuls, d'après le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959) : titres/thèmes de contenu, jamais de membres ; les personnes relèvent des @mentions E03). Placeholder « Rechercher un tableau » ; EXPERIENCE.md aligné le même jour sur instruction demandeur « recopie l'UX de Miro, cherche sur internet ».
- Decision: 2026-12-09 — récents sans colonne éditeur : le dashboard réel de Miro n'affiche ni « Modifié par » ni statut en ligne ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294) ; tri last opened / last modified, bascule grid/liste). Colonnes v1 : Nom (+ pastille couleur), Dernière ouvert / Dernière modification ; DESIGN.md Board-row aligné le même jour. La donnée « modifié par » viendra si E03 l'exige.
- Decision: 2026-12-12 — nouveau chantier demandeur (captures Miro en companions) : entrées « Favoris » réinstaurées dans le drawer entre Accueil et Paramètres, page dédiée ; prime sur l'écartement 2026-12-08 d'EXPERIENCE.md, spine non retouchée ici.
- Decision: 2026-12-12 — menu ⋮ de ligne accueilli tout fonctionnel : Ouvrir dans un nouvel onglet · Renommer (modal capture) · Détails du tableau (modal capture) · Copier le lien (+ toast « Lien copié ») · Supprimer (modal capture) ; Dupliquer et Partager écartés.
- Decision: 2026-12-12 — suppression définitive sans corbeille de tableaux (« Cette action est irréversible ») ; la « corbeille 90 jours » Miro n'est pas reprise.
- Decision: 2026-12-12 — modal Détails limité aux données existantes (Nom/crayon, Propriétaire, Date de création, Dernière modification) ; Classification et Emplacement écartés faute d'équivalent dans l'app.
- Decision: 2026-12-12 — colonnes triables par clic sur l'en-tête ; bouton « Trier » Miro hors v1. Colonne « Propriétaire » réintroduite sur décision directe du demandeur, la position 2026-12-09 visant « Modifié par »/statut en ligne.
- Decision: 2026-12-12 — lignes Favoris traitées comme les récents : étoile dé-favoriser + menu ⋮ identique, contrôles visibles au survol de la ligne (captures repos/survol en companions) ; colonnes « En ligne » et « Espace » écartées partout faute d'équivalent.- Decision: 2026-12-13 — acceptation en bloc du demandeur (chat Sofia) : toutes les stories en review passent à done, y compris celles alors non rafinées ; la revue de qualité est assumée comme faite par le propriétaire produit.
