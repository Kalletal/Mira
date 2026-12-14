# Écarts restants — parité barre post-it vs Miro (relevé live 2026-12-14)

Source du comparatif : `releves-live/miro-sticky-bar-releve-complet-2026-12-14.md`.
Traité dans cette série de commits : preset taille **4** ajouté (`dba8485`) ; menu ⋮ **« Ajouter un commentaire »** et
**« Effacer le contenu »** câblés (`2abd687`).

## Analyse projet effectuée AVANT tout ticket (ce qui était déjà décidé/écrit dans le repo)

- **Traduire → HORS PÉRIMÈTRE, décision PRD déjà écrite.** Le PRD de l'initiative s'intitule
  « Whiteboard collaboratif de planning, SANS IA » et liste explicitement « Hors périmètre : couche IA Miro ».
  Le contrôle Traduire n'est donc PAS à répliquer ; aucun choix de fournisseur n'est nécessaire.
- **Sélecteur émoji → déjà planifié ET largement construit.** La story raffinée
  `epic-parite-outils-creation` id=5 (« Le panneau Émojis OpenMoji s'ancre près de la barre », REQ-13/14/15)
  impose des visuels OpenMoji embarqués, zéro réseau, recherche locale — et le code existe déjà :
  `app/web/src/components/EmojiPanel.tsx` (panneau rail avec champ « Rechercher un émoji » + grille locale) et
  `app/web/src/emoji-search.ts`. L'écart restant est uniquement le PICKER D'INSERTION dans la barre post-it :
  il doit réutiliser l'index/recherche existants, pas de nouvelle dépendance.

## À câbler (faisable sans aucune décision produit) — prochain lot
1. **Picker émoji dans la barre post-it** : champ recherche + grille alimentés par `emoji-search.ts` / assets
   EmojiPanel existants ; clic = insertion en fin de contenu (handler `barInsertEmoji` déjà câblé).
2. **Menu ⋮ — entrées encore « bientôt »** : Copier le lien, PNG, Copier/Coller le style, Lier,
   Enregistrer comme modèle (`app/web/src/templates.ts` existe !), Exporter .csv (import CSV vient d'atterrir),
   Info (panneau métadonnées), sous-menu Organiser (exige un ordre d'empilement persisté — engine à créer).
3. **Palette remplissage — « Couleurs personnalisées »** : section persistée avec bouton **+**.
4. **« Masquer le nom de l'auteur »** : toggle barre post-it (+ Info ⋮ pour les métadonnées auteur/création).

## Point non décidé nulle part dans le repo (une seule vraie question)
5. **Cellule « Carte » grisée de la grille Autres formes** : aucun élément type « Carte » n'existe dans Mira et
   aucune décision ne couvre ce point (le PRD ne mentionne pas les Cards). Recommandation : l'implémenter comme
   ticket dédié (parité Miro) ; alternatives si priorité ailleurs : retirer la cellule, ou laisser en attente.

## Détail relevé divergent — déjà tranché par le demandeur, clos
6. **Polices post-it** : Miro live n'expose que 2 polices sur un post-it ; Mira en expose 45 via le sous-menu
   validé dans la story « Le lettrage » (`epic-toolbar-contextuel-element`). Décision antérieure du demandeur
   (sous-menu police complet) conservée — pas d'action.