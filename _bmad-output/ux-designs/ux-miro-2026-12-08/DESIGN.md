---
name: Mira
description: Système visuel du whiteboard collaboratif de planning interne (~20 personnes). Posture « même thème que Miro » : chrome flottant sur canvas plein cadre, thèmes clair et sombre (calqués sur Miro), icônes fines monochromes, bleu d'action unique et accent jaune. Références capturées dans imports/ (captures Miro réelles fournies par le demandeur, 2026-12-08).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - imports/accueil-miro-reference.png
  - imports/sidebar-navigation-menu-profil-reference.png
  - imports/board-canvas-chrome-reference.png
  - imports/topbar-pill-board-titre-reference.png
  - imports/menu-tableau-preferences-undo-reference.png
created: 2026-12-08
updated: 2026-12-13
colors:
  # Chrome et surfaces — blanc cassé Miro, jamais de gris pur en fond de page.
  surface-base: '#FFFFFF'      # pilules, cartes, panneaux flottants
  surface-canvas: '#FFFFFF'    # fond du board (le canvas est blanc)
  surface-page: '#FBFAF8'      # accueil/auth — blanc chaud très légèrement teinté
  surface-sunken: '#F4F3F0'    # sections en creux (bandeau « Commencer de zéro », hover doux)
  ink: '#1A1B1E'               # texte principal + boutons charbon (« Inviter des membres »)
  ink-muted: '#6B7280'         # texte secondaire, métadonnées, placeholders
  line: '#E5E4E0'              # filets et bordures chauds sur surfaces claires
  grid-canvas: '#EBEAE6'       # grille/pointillés du canvas infini — doit rester sous le seuil d'attention
  # Marque — deux couleurs, c'est tout.
  primary: '#4262FF'           # bleu Miro-like : CTA (« Partager »), sélection d'éléments, focus clavier
  brand-yellow: '#FFD302'      # jaune de marque (logo Mira) ; badges type « Interne » en déclinaison pâle
  badge-soft-bg: '#FFF6C9'     # fond des badges pastille (« Interne », états) sur texte ink
  danger: '#DE3541'            # suppression, erreurs — uniquement pour cela
  lock-simple: '#8A8F98'       # verrou simple (anti-accident), discret
  lock-protected: '#B08900'    # verrou protégé, relié au jaune de marque en version lisible
  # Thème sombre — calqué sur le thème dark de Miro : gris-noyeux, jamais noir pur ;
  # accents et couleurs d'encre des éléments inchangés.
  surface-base-dark: '#232427'      # pilules, popovers, panneaux flottants
  surface-canvas-dark: '#16171A'    # fond du board en thème sombre
  surface-page-dark: '#1B1C1E'      # accueil/auth sombre
  surface-sunken-dark: '#303134'    # sections creuses / hover / outil actif, sombre
  ink-on-dark: '#F2F2EF'            # texte/icônes sur surfaces sombres (équivalent de {colors.ink})
  line-dark: '#3A3B3E'              # filets et bordures sombres
  grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
  badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
  # Présence temps réel E03/S2 (AD-6) — curseurs des autres éditeurs : 20 teintes vives et hautement
  # distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyphe pour les claires),
  # disjointes des 6 encres du board ; affectation déterministe userId mod 20 côté serveur.
  # Source d'exécution unique : CURSOR_COLORS dans app/web/src/presence.ts — le build ne dérive jamais
  # de cette liste (taille pinée par les tests client ET serveur). Validée par le demandeur 2026-12-10.
  presence-palette:
    - '#7D11D4'
    - '#F2CE0D'
    - '#36CBE2'
    - '#EF068C'
    - '#48D411'
    - '#0F0DF2'
    - '#E26A36'
    - '#06EF90'
    - '#BE11D4'
    - '#CAF20D'
    - '#3692E2'
    - '#EF063E'
    - '#11D41B'
    - '#5C0DF2'
    - '#E2A436'
    - '#06EFDE'
    - '#D411AA'
    - '#7DF20D'
    - '#3658E2'
    - '#EF1C06'
typography:
  ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: 14px
    lineHeight: 1.45
  ui-sm: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 12px }
  greeting:                      # titre d'accueil « Belle soirée, Mira » — le moment éditorial
    fontFamily: "'Source Serif Pro', Georgia, serif"   # serif éditorial calqué sur la home Miro (substitut libre)
    fontSize: 44px
    fontWeight: '500'
    lineHeight: 1.1
    letterSpacing: '-0.01em'
  board-title: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14px, fontWeight: '600' }
rounded:
  sm: 4px          # inputs, petits contrôles
  md: 8px          # boutons, vignettes template
  lg: 12px         # cartes, popovers menus
  xl: 16px         # pilules flottantes (topbar board, barre zoom), panneaux latéraux
  full: 9999px     # boutons icônes ronds dans la tool-rail, swatches, badges
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  gutter-page: 40px    # marge latérale accueil/auth (plein écran large)
components:
  pill-floating:               # la pièce maîtresse du chrome : topbar board, barre zoom, tool-rail segmentée
    background: '{colors.surface-base}'
    radius: '{rounded.xl}'
    border: '1px solid {colors.line}'
    shadow: '0 2px 12px rgba(26,27,30,0.08)'   # ombre douce « pose sur le canvas », jamais dure
    padding: '{spacing.2} {spacing.3}'
  icon-button-rail:            # bouton icône de la tool-rail verticale
    size: 40px
    radius: '{rounded.full}'
    foreground: '{colors.ink}'
    background-active: '{colors.surface-sunken}'   # outil actif : fond en creux, PAS un remplissage noir
  button-primary-charcoal:     # « Inviter des membres », actions globales
    background: '{colors.ink}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '10px 20px'
  button-action-blue:          # « Partager » et CTA d'action sur contenu
    background: '{colors.primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '8px 16px'
  template-card:               # vignette du carrousel « Commencer de zéro »
    background: '{colors.surface-base}'
    border: '1px solid {colors.line}'
    radius: '{rounded.lg}'
    preview-height: 96px       # aperçu miniature du contenu, label sous la carte
  board-row:                   # ligne du tableau « Revenir aux éléments récents »
    background: transparent
    hover: '{colors.surface-sunken}'
    padding: '12px {spacing.4}'
    divider-bottom: '1px solid {colors.line}'
  swatch-palette:              # couleur d'encre/forme (barre de contexte)
    size: 20px
    radius: '{rounded.full}'
    ring-active: '2px solid {colors.primary} (offset 2px)'
  selection-frame:             # cadre de sélection sur élément du canvas — recette Miro (décision demandeur 2026-12-13)
    stroke: 'fin liseré ~1px {colors.primary} (épaisseur écran constante, offset 1px)'
    handles: petits cercles blancs Ø9px cerclés primary aux coins
    single-ligne: 'un seul cadre visible — l’outline propre est masqué sous la boîte à poignées'
---

## Brand & Style

Mira est l'outil de planning hebdomadaire d'une équipe interne d'environ 20 personnes : grids dessinées à la main sur un canvas infini, blocs colorés, verrous, images. Le produit n'a pas de vocation marché — il doit surtout **disparaître derrière le travail** : quand quelqu'un ouvre Mira, ce qu'il voit c'est son tableau, pas l'outil.

La posture visuelle est celle que le demandeur a posée sans ambiguïté : « vraiment similaire à Miro ». Cela se traduit par trois discipline :

1. **Le canvas est le produit.** Toute la chrome (pilules de titre, tool-rail, contrôles de zoom) flotte au-dessus d'un fond blanc plein cadre avec sa grille discrète. Aucun bandeau applicatif massif, aucune barre système opaque : les panneaux flottants laissent voir le travail autour d'eux.
2. **Deux couleurs de marque, c'est tout.** Le bleu `{colors.primary}` signifie « action et sélection » ; le jaune `{colors.brand-yellow}` est la signature de la marque (logo). Tout le reste est une échelle neutre chaude — blanc cassé, encre charbon, filets gris-beige. Les couleurs vives n'appartiennent qu'aux **éléments du board** (palette d'encre des textes/formes), jamais au chrome.
3. **Les icônes sont un système, pas des décorations.** Trait fin 1,5–2 px, monochrome `{colors.ink}`, dessin géométrique sobre — l'équivalent visuel de la police d'icônes Miro. Zéro emoji dans le chrome (les emoji actuels ▭ ◯ ◇ 🔒 🛡 🖼 sont bannis du rendu cible).

Moment éditorial unique : le **titre d'accueil** (« Belle soirée, {pseudo} ») en serif `{typography.greeting}` — la seule place où Mira ose une voix d'éditorialiste. Partout ailleurs, la police UI neutre parle.

Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboard planning ») ; le renommage effectif dans l'app et la documentation est une tâche d'implémentation, pas un sujet de design.

## Colors

- **Encre `#1A1B1E`** — texte, icônes, boutons charbon globaux (« Inviter des membres », « + » nouveau board). Le charbon remplace le noir pur : plus doux sur blanc cassé.
- **Blanc surface `#FFFFFF` / page `#FBFAF8` / creux `#F4F3F0` (sunken)** — trois niveaux de blanc chaud qui hiérarchisent sans bordures : carte flottante > page > section creuse. Le « sunken » sert aussi au hover doux des lignes et à l'état actif des boutons-icônes.
- **Filet `#E5E4E0`** — la bordure par défaut ; tiède, presque invisible. Ne pas refroidir vers le gris bleuté (tromperait avec du Tailwind default).
- **Grille canvas `#EBEAE6`** — la grille du monde infini doit être perçue comme texture, jamais comme contenu : mêmes valeurs que les filets, densité fine (~28 px monde), suit zoom/pan. Grille de **fines lignes 1 px** (et non des points), comme le Miro actuel — elle donne la lecture « tableau blanc ».
- **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
- **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
- **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.
- **Présence `{colors.presence-palette}`** — les 20 teintes de présence temps réel (E03/S2) peignent uniquement les curseurs distants : jamais le chrome, jamais des éléments. La pastille pseudo nommée porte l'identité quand les teintes se réutilisent au-delà de ~20 éditeurs simultanés (registre Miro). L'emplacement réservé par un autre éditeur reste `{colors.primary}` — anneau + nom d'éditeur (State Patterns EXPERIENCE.md) : le bleu de marque dit « en cours d'édition », la palette de présence dit « qui est où ».

**Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.

## Typography

Une seule voix UI — `{typography.ui}` 14 px/1.45 (12 px en métadonnées) : menus, boutons, labels de colonnes, toasts. Le canvas rend le **contenu des éléments** dans la couleur et la taille choisies par l'auteur (palette d'encre), en police UI. Une variante « manuscrite » type post-it reste une candidate lointaine, hors du présent contrat.

Le serif du `{typography.greeting}` apparaît **uniquement** dans le titre d'accueil et l'écran vide « aucun board ». C'est la ponctuation, pas une voix — le serif ne descend jamais en dessous d'un usage-titre et ne quitte pas ces deux surfaces.

## Layout & Spacing

Échelle 4/8/12/16/24/32. Accueil et auth : contenu centré, `gutter-page` 40 px, sections empilées (salutation → recherche → carrousel templates → tableau des récents), largeur utile ~1200 px avec aération généreuse — l'accueil respire comme la home Miro, dense uniquement dans le tableau.

Board : composition **plein cadre** — `.canvas-container` occupe tout l'espace sous-jacent ; chaque élément de chrome est un overlay flottant ancré (top-left pilule titre, left-middle tool-rail, bottom-right zoom). Le panneau latéral de navigation remplace/chevauche le canvas quand il est ouvert (drawer 280 px : il chevauche le contenu, au lieu de réduire le canvas — comme Miro).

Breakpoints : la cible est **desktop/laptop** ; sous 1024 px la tool-rail devient icônes seules resserrée et le panneau latéral un drawer (détail comportemental → EXPERIENCE.md Responsive & Platform).

## Elevation & Depth

Une seule ombre de chrome : `0 2px 12px rgba(26,27,30,0.08)` sur toute pilule flottante — douce, diffuse, « posée sur le canvas ». Aucune élévation par dégradé ni bordure épaisse. Les cartes templates et lignes du tableau sont **aplaties** (bordure `{colors.line}` seule) : l'élévation est réservée à ce qui flotte au-dessus du travail — chrome, popovers, toasts.

## Shapes

Rayons en cascade : `sm` 4 (inputs), `md` 8 (boutons standards, vignettes), `lg` 12 (popovers, cartes), `xl` 16 (**pilules flottantes** — c'est le rayon signature du chrome Miro-like), `full` pour tout ce qui est bouton-icône rond ou pastille. Les pilules de chrome portent presque toujours le rayon `{rounded.xl}` : un coin à 8 px sur une barre flottante trahirait le prototype.

## Components

- **Pill floating (topbar board)** — ancre haut-gauche avec `{spacing.2} {spacing.3}`, contenu : ☰ ouverture du panneau latéral → logo Mira → pastille couleur du board + nom (édition inline au clic) → badge « Interne » (`{colors.badge-soft-bg}` sur `{typography.ui-sm}`) → ⋮ menu. Séparateurs verticaux `line` entre groupes, comme la capture de référence.
- **Tool-rail verticale** — carte blanche flottante ancrée à gauche (margin 12 px du bord), boutons-icônes `{components.icon-button-rail}` empilés, regroupements par filet : [sélection · modèles · texte · formes et lignes · cadre · image/autocollant · commentaire] puis segment séparé **undo/redo en bas**. Outil actif = fond `{colors.surface-sunken}`, jamais noir plein. Inventaire détaillé → EXPERIENCE.md Component Patterns ; exclusions IA/média/intégrations notées là aussi.
- **Contrôles de zoom (bottom-right)** — pilule flottante : ajuster-au-contenu, − , pourcentage cliquable (reset 100 % via chevron menu), + . Le pourcentage est un contrôle, pas une étiquette grise muette — c'est la correction n°1 de l'existant.
- **Barre d'actions contextuelle** — popover flottante ancrée **près de l'élément sélectionné** (au-dessus par défaut, repliée sous si near-edge) : palette `{components.swatch-palette}`, verrouiller 🔒→icône cadenas `lock-simple`, protéger → bouclier `lock-protected` avec nom du poseur, supprimer en `danger`. Fin de l'ancrage « collé au topbar » actuel.
- **Template-card** — vignette 16/9 `{components.template-card}`, aperçu miniature real-ish (miniaturisation du contenu réel ou illustration sobre aux couleurs du produit), label `{typography.ui-sm}` sous la carte ; première carte = « + Créer un tableau vierge », puis les templates internes dont **Grille hebdomadaire** (décision demandeur 2026-12-08 ; pré-assemblage en éléments simples, conforme au PRD — voir EXPERIENCE.md Information Architecture).
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas de colonne éditeur ni « En ligne » en v1 : le dashboard réel de Miro ne les affiche pas ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294)) et la donnée serveur n'existe pas ; bascule grille/liste à droite comme la home Miro.
- **Panneau latéral** — 280 px, fond `{colors.surface-page}`, logo + bouton « + » charbon rond en haut ; entrées Accueil / Mes tableaux / Rechercher avec icônes outline (minimalisme acté — Favoris/Parcourir/Espaces écartés) ; compte utilisateur ancré en bas → menu profil (Profil, Se déconnecter — sans IA ni Marketplace).
- **Toast** — pilule `lg` centrée bas-canvas, fond `{colors.ink}` texte blanc pour confirmations discrètes ; variante rouge `danger` réservée aux refus serveur (les messages INV-2 nommant le poseur passent par là).

## Do's and Don'ts

| À faire | À éviter |
|---|---|
| Faire flotter tout le chrome sur un canvas plein cadre (`xl`, ombre douce) | Bandeaux/topbars opaques pleine largeur ; chrome massif |
| Deux couleurs de marque (bleu action/sélection, jaune signature) + neutres chauds | Couleurs vives dans le chrome ; plus d'une CTA bleue par écran |
| Icônes fines monochromes en système cohérent | Emoji comme icônes ; glyphes Unicode bricolés |
| Réserver la couleur vive aux éléments du board (palette d'encre) | Colorer les textes/forms avec les couleurs de marque |
| Serif `{typography.greeting}` sur accueil + écran vide uniquement | Étendre le serif aux titres UI, menus ou boards |
| Barre d'actions ancrée près de l'élément sélectionné | Barre contextuelle ancrée à un bord quelconque déconnecté du sujet |
| Zoom = widget bottom-right avec −/%/+ cliquables | Zoom affiché en texte muet non contrôlable |
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |