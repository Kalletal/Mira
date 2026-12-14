# Relevé live Miro — barre d'action Post-it (board « BMAD UI – Maquettes »)

Date : 2026-12-14. Méthode : captures écran via MCP computer-use-linux, coordonnées RAW (espace de clics),
zoom programmatique Pillow pour chaque popover. Cible : post-it unique, texte « Test texte ».
Rappel décisionnel gravé : **« Convertir en » ne doit JAMAIS être implémenté dans Mira ni cliqué côté Miro** — son menu n'a pas été ouvert (prudence).

## 1. Inventaire des contrôles (ordre gauche → droite, post-it avec texte)

Tous les contrôles observés ; géométrie RAW utile uniquement pour le recliquage ultérieur, pas un contrat UI.

| # | Contrôle | Glyph / libellé | Type de comportement observé |
|---|----------|-----------------|------------------------------|
| 1 | **Autres formes** (icône carte à gauche) | carré stylisé + tooltip « Autres formes » | Popover grille d'icônes SANS texte, 3 colonnes × 4 rangées = **12 formes** : [Carte][T Texte][Note/page] / [Page avec pli-marque][Carré][Rectangle arrondi] / [Cercle][Triangle][Losange] / [Bulle de dialogue][Parallélogramme][Étoile]. Séparateur + lien texte **« Plus de formes »** → ajoute **15 formes** (total 27) : [Flèche droite→][← ][↔ ] / [Pentagone][Hexagone][Octogone arrondi] / [Rect. à bandes verticales][Trapèze][Badge festonné] / [Croix +][Cylindre BDD][{ ] / [} ][Bouclier play][D-arrondi]. Le lien devient alors une **pill grise « Afficher toutes les formes… »** (bibliothèque complète). |
| 2 | ⇄ **Convertir en** | texte + icône flèches | ⛔ INTERDIT — jamais cliqué, jamais implémenté dans Mira. |
| 3 | Police (`A̳a`) | glyphe Aa | Menu popover à **2 entrées seulement**, chacune rendue « Aa » dans la police proposée (1ᵉ sans-serif, 2ᵉ écriture/script). Pas de liste alphabétique, pas de recherche. Application silencieuse + fermeture. |
| 4 | Taille (`32` / `AUTOMATIQUE`) | champ valeur | Clic → popover sous le bouton : titre contexte « Automatique » puis **liste verticale : 4, 8, 10, 12, 14, 18, 24, 32, 48, 64** (défaut produit = **« Automatique »** affiché en majuscules dans le champ ; sélection → valeur numérique affichée). |
| 5 | Stepper ∧ ∨ | chevrons haut/bas à droite du champ | **N'ouvre pas de menu** : chaque clic incrémente/décrément dans la même liste de presets (observé : 24 --∧--> 32 sans popover). |
| 6 | Style (`B̲`) | B souligné | Popover **« Style de la police »** : une rangée [**B**][*I*][U][S barré], chaque glyphe rendu dans son style ; clic → application + fermeture. Aucun cochage visible dans le menu à cette résolution ; l'indicateur d'état vit sur le bouton de la barre. |
| 7 | Alignement `≡` | lignes alignées | Popover **2×3** : rangée 1 = gauche / centre / droite (texte) ; rangée 2 = haut / milieu vertical / bas (position dans l'élément). Aucun marquage d'état visible ; appliqué « Centre » → texte recentré horizontalement ✓. Fermeture après clic. |
| 8 | Liste à puces `≣` | puces + lignes | **Toggle direct** (pas de menu) — tooltip sous la barre : **« Ajouter une liste »** (donc « Supprimer… » quand actif). |
| 9 | Lien 🔗 | maillon chaîne | Sur sélection OBJET (sans plage de texte) : clic sans effet visible, aucun popup. |
| 10 | Taille pense-bête `L` | lettre | Menu **S / M / L** vertical ; la valeur courante est affichée sur le bouton et surlignée (pill grise observée sur « L »). Redimensionne l'élément lui-même. |
| 11 | Remplissage (pastille) | pastille couleur courante | Popover palette : en-tête **« Couleurs par défaut ⌄ »** (+chevron haut = carte scrollable), grille **4×4 = 16 couleurs** avec ✓ sur la couleur active, puis section **« Couleurs personnalisées ⌄ »** avec bouton **+** et pastilles persistées (saumon `#F7B5B5`, blanc cassé observés) + chevron bas de scroll. Clic couleur → application immédiate + fermeture ; la pastille barre prend la nouvelle couleur ✓ (test jaune : note #FEE97B, swatch #FFE86D). |
| 12 | Masquer l'auteur `👥✎` | pers+pencil | **Toggle direct** — tooltip **« Masquer le nom de l'auteur »**. |
| 13 | Étiquette 🏷 | tag | Popover minimal : [pastille couleur][champ « Saisir le nom de l'étiquette… » souligné] ; aucune liste tant qu'aucune étiquette n'existe. Fermé via Escape sans créer ✓. |
| 14 | Réactions 😊+ | smiley + | **Sélecteur d'émoji complet** : champ recherche **« Recherche »** (+ ✕), onglets catégories (🕐 récents, 😀 sourires [actif], animaux/nature, nourriture, activités, objets, symboles…, 2ᵉ rangée cœurs/gestes + drapeaux), section **« Personnes »** avec lien **« 👆 Teinte de peau »**, grille **8 colonnes** scrollable. |
| 15 | Commenter 💬 | bulle (fondu quand actif ?) | Désélectionne l'élément et ouvre une **bulle d'entrée ancrée à côté de l'objet** : placeholder **« Commentaire ou @mention »** + icône d'action + flèche envoi ↑. Fermer vide ne poste aucun brouillon ✓. |
| 16 | Verrouiller 🔒 | cadenas | Non testé par choix (verrouillage = état durable) ; comportement produit attendu : verrouille/déverrouille l'élément, reflet dans ⋮ (« Verrouiller Ctrl+Shift+L »). |
| 17 | **Traduire** `文A✦` | translate IA + étoile | **N'apparaît que si le post-it contient du texte**, positionné entre 🔒 et ⋮. Popover liste de langues : **English, Deutsch, Español, Français, Polski, Português, 日本語, 한국어** + séparateur + **« Voir plus »**. |
| 18 | Menu ⋮ | trois points verticaux | Menu complet ci-dessous (§2). |

Filets verticaux (séparateurs de groupes) observés entre : formes/Convertir · taille/stepper-B? — relevé visuel : après « Convertir en », avant « L », avant la pastille, avant 💬, avant 🔒, avant ⋮. Le registre Mira (`STICKY_BAR_SEPARATORS_AFTER`) place déjà les filets : element-type, font-size, link, color, emoji, comment, lock — cohérent approximativement.

## 2. Menu ⋮ (avec raccourcis ; grisée = désactivée)

1. **Copier** — Ctrl+C
2. **Copier le lien** — Ctrl+Alt+Shift+C
3. **Copier en tant qu'image (PNG)** — Ctrl+Shift+C
4. **Dupliquer** — Ctrl+D
5. **Supprimer** — Delete
   ─── 
6. **Ajouter un commentaire**
7. **Copier le style** — Ctrl+Alt+C
8. **Coller le style** — Ctrl+Alt+V *(grisée : rien de copié)*
9. **Effacer le contenu** — Ctrl+Backspace
   ───
10. **Organiser ›** (sous-menu) → Avancer ⇧PgUp *(grisée)* · Mettre au premier plan PgUp *(grisée)* · Reculer ⇧PgDn *(grisée)* · **Mettre à l'arrière-plan** PgDn · **Déplacer vers le calque ›**
11. **Lier** — Alt+Ctrl+K
12. **Verrouiller** — Ctrl+Shift+L
13. **Créer un cadre**
    ───
14. **Enregistrer comme modèle** + glyphe ⓘ à droite
15. **Exporter au format .csv (Excel)**
    ───
16. **Info ›** — clic → panneau d'info en bas-droite : avatar + nom auteur, « Dernière modification … · aujourd'hui 00:48 », « Créé … déc. 12 23:04 ».

## 3. Patterns comportementaux transverses (contrats Mira)

- **Hover** d'un contrôle de la barre = pilule gris clair arrondie derrière le glyphe ; état actif rendu par surlignage du bouton (ex. « L »).
- Popovers : cartes blanches arrondies sous le bouton, fermeture au clic extérieur / Escape / sélection d'une entrée.
- **Escape** en l'absence de popover ouvert = désélectionne l'élément (la barre disparaît) ; après la plupart des actions de barre, la sélection est conservée.
- Menus avec entrées contextuellement inapplicables : grisage Miro (Coller le style, Avancer…) — contrairement à ce que demandait l'utilisateur pour Mira (« plus d'icône grisée » s'applique aux CONTRÔLES DE BARRE « bientôt », pas au désactivation logique des actions du menu ⋮).
- Valeur courante affichée sur les contrôles-menus : taille (nombre), style S/M/L (lettre), couleur (pastille teintée) ; police et styles n'affichent qu'un glyphe générique.
- Contrôles conditionnels : Traduire uniquement avec contenu texte.

## 4. Palette « Couleurs par défaut » — hex relevés (approximatifs, échantillonnage pixels ±5)

Rangées : `#F3F5F7`(blanc cassé), `#FCF4A1`, `#FEE76C`, `#FCB77B` / `#D0F19C`, `#B5E567`, `#65E08A`, `#87E5DD` /
`#FFD2F2`, rose vif actif `≈#FD9AE7`(valeur réelle post-it avant changement ≈ #F6CDE9), `#B6AAFC`, `#FCA2A1` /
`#B0CFFF`, bleu ciel, `#82B2FA`, noir. — À affiner visuellement dans Mira plutôt que cloner à la virgule.

## 5. Écarts potentiels vs registre Mira (`STICKY_BAR_ENTRIES`, 14 entrées)

Manquants côté Mira d'après ce relevé : **Traduire** (条件 texte), **menu ⋮** complet avec raccourcis/sous-menus/Info,
grille « Autres formes » exacte **12 → +15 → « Afficher toutes les formes »** (à recouper avec l'état actuel de la barre Mira),
taille **avec « Automatique »** + stepper incrémental (Mira a aujourd'hui un stepper [8..96] ?),
menu police **2 polices rendues Aa**, palette **✓ couleur active + couleurs personnalisées persistées + bouton +**,
bulle commentaire placeholder exact, émoji-picker avec recherche/catégories/teintes.