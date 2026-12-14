# Écarts restants — parité barre post-it vs Miro (relevé live 2026-12-14)

Source du comparatif : `releves-live/miro-sticky-bar-releve-complet-2026-12-14.md`.
Traité dans cette série de commits : preset taille **4** ajouté (`dba8485`) ; menu ⋮ **« Ajouter un commentaire »** et
**« Effacer le contenu »** câblés (`2abd687`). reste ci-dessous.

## À câbler (faisable sans décision produit) — tickets proposés
1. **Menu ⋮ — entrées encore « bientôt »** : Copier le lien, Copier en tant qu'image PNG, Copier/Coller le style,
   Lier, Enregistrer comme modèle, Exporter .csv, Info (panneau métadonnées auteur/création), sous-menu Organiser
   (z-order — nécessite un ordre d'empilement persisté côté éléments).
2. **Sélecteur émoji complet** : recherche + onglets catégories + grille 8 colonnes (+ teintes de peau plus tard) —
   actuellement Mira insère une liste plate de 16 émojis.
3. **Palette remplissage — « Couleurs personnalisées »** : section persistée (par workspace/board) avec bouton **+**.
4. **« Masquer le nom de l'auteur »** : toggle sur la barre post-it (+ panneau Info via ⋮).

## Bloqués — décision requise au demandeur
5. **Contrôle Traduire (文A✦)** : Miro s'appuie sur son IA. Mira n'a pas de backend d'IA. Options :
   (a) traduire via un service public gratuit côté serveur (ex. MyMemory, sans clé — limites d'usage), ou
   (b) attendre/un fournisseur AI dédié à préciser. UI liste des langues « Voir plus » faisable dans les deux cas.
6. **Cellule « Carte » grisée de la grille Autres formes** : Mira n'a pas encore d'élément type « Carte ».
   Options : (a) créer l'élément Carte comme ticket complet, ou (b) retirer la cellule (écart mineur vs Miro).
7. **Polices post-it** : le post-it Miro live n'expose que **2 polices** ; Mira en expose 45 (sous-menu validé plus tôt).
   Statut actuel conservé : liste complète (choix antérieur du demandeur prime sur ce détail de relevé).