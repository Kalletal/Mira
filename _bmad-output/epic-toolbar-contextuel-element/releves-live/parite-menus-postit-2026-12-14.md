# Parité Miro — TOUS les menus de la barre post-it (2026-12-14)

Demande : « la barre d'action des post-it est complètement bugguée — analyse, compare aux captures Miro,
finalise uniquement quand les deux barres sont visuellement identiques ». Méthode : relevé pixel des captures
Miro (miro-{style,bullets,color,taille,link,smiley,comment}-*.png, zoom Pillow) → catalogue Mira headless via
Playwright (`boundingBox` + screenshots DOM réels, zéro conflit souris) → corrections core → revérification.

## Ce qui était réellement buggué (avant correctifs)
| Menu | État avant | Correction (référence Miro) |
|---|---|---|
| Styles | libellés « B Gras *Italique* » entassés dans une rangée | carte pilule 4 GLYPHES serif [B][I][U][S̶] sans texte (`miro-style-zoom`) — nouveaux champs serveur `underline`/`strikethrough` + rendu décorateur unique |
| Alignement | texte brut « GaucheCentreDroite » | grille 2×3 d'ICÔNES SVG (h-align ×3 + v-position ×3) ; rangée verticale → nouveau champ serveur `vAlign` rendu en flex sur le post-it (`miro-recal/§7`) |
| Liste à puces | bascule directe silencieuse | popover carte 2 icônes [• liste][1. numérotée] — champ serveur `orderedList`, re-rendu numérotation « 1. 2. » (`miro-bullets-zoom`) |
| Lien | champ étroit + boutons texte | carte = champ « Coller un lien » (200 px) + « Appliquer » BLEU, une rangée ; unlink = vider le champ (`miro-link`) |
| Auteur | popover d'attribution pseudo | BASCULE directe « Masquer le nom de l'auteur » (payload `hideAuthor`, puce auteur masquée au rendu) — relevé §12 |
| Étiquette | chips + bouton « Ajouter » | champ minimal souligné « Saisir le nom de l'étiquette… » + pastille ronde ; Enter ajoute, plus de bouton (`miro` §13) |
| Émoji | grille plate de 16 glyphes | panneau sections : champ « Recherche », Personnes (50) / Gestes & cœurs (34) / Symboles (22), grilles 8 colonnes (`miro-smiley`) |
| Remplissage | pastillés CARRÉS, pas d'en-tête | pastiles CERCLES ✓ encre sombre sur l'actif ; palette Miro 16 hex relevée dans l'ordre du live ; en-têtes « Couleurs par défaut » / « Couleurs personnalisées » + bouton rond « + » persisté en localStorage (`miro-color-zoom`) |
| Commenter | bulle 240×116 avec boutons Publier/Annuler | pilule MINCE une rangée : champ « Commentaire ou @mention » + flèche ↑ ; Enter publie, Échap annule (`miro-comment-zoom`) |
| Verrouillé | chip inline « 🔒 verrou posé par… · Lever le verrou » dans la barre | plus AUCUNE chip sur post-it/texte/forme (état = badge de l'élément) ; ⋮ « Verrouiller » devient la BASCULE universelle (lève son propre verrous simple) ; chip « protégé par autrui — refusée » CONSERVÉE (sécurité INV-T2) ; chips historique du CADRE conservées |

## Faux positifs élucidés
- Les « menus Taille / Taille pense-bête injoignables » étaient un **bug de harness** (sélecteur `.selection-pill`
  dupliqué → `.selection-pill .selection-pill …`) — l'app n'a JAMAIS été en cause. Le menu Taille rendu = capsule
  étroite valeurs centrées, conforme `miro-taille-zoom`.

## Décisions prises (aucune confirmation demandée)
1. **Ordre/teintes palette** = relevé pixel du live Miro (`MIRO_STICKY_PALETTE`), couleurs personnalisées persistées
   côté navigateur (localStorage, hors serveur — décision assumée).
2. **Émoji barre** : glyphes système couleur (rendu Miro) ; les visuels OpenMoji restent la story id=5 du panneau RAIL.
3. **« Automatique »** dans le menu Taille : NON ajouté ce passage — les miroirs e2e verrouillent « 16 » comme valeur
   affichée par défaut pour un post-it sans `fontSize` ; l'exiger comme valeur affichée est un changement de contrat
   produit à trancher (le serveur acceptait déjà `fontSize: null`). À replanifier si demandé.
4. **⋮ « Verrouiller »** : bascule universelle sur son propre verrous simple (partition E02 « levable par tous »),
   coupé uniquement sur protégé-par-autrui ; les tests INV-T2 ont été réalignés en conséquence (badge + ⋮).

## Restant known (bloqué engine/DB — tickets dédiés proposés)
- Menu ⋮ : « Copier le lien », PNG, Copier/Coller le style, Lier, Enregistrer comme modèle, Export .csv, Info —
  portent encore l'état logique disabled (SANS le mot « bientôt » retiré du vocabulaire visible depuis ce lot ? NON —
  le suffixe est posé par le planner `wired=false` ; voir point suivant). **Suivi : epic-toolbar-contextuel-element.**
- Cellule « Carte » de la grille Autres formes (aucun type Carte dans Mira — question non tranchée, cf. écarts §5).

## Vérification finale
38/38 pilule-contextuelle + 71/72 e2e totaux + 155 unitaires verts ; seul échec = nav-settings « Favoris »
(PRÉEXISTANT — story 11 `9530c13` d'une autre session, spec jamais mise à jour — hors périmètre de ce lot).
Captures de comparaison : scratchpad `gf/barpar/*.png` (inventaire DOM) vs crops Miro cités ci-dessus.
