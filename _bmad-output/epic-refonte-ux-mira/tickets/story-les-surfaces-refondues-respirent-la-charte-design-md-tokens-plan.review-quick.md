# Prompt de revue Quick — BMad `bmad-build`, story S1 « Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes) », épopée epic-refonte-ux-mira

À exécuter tel quel dans une session reviewer fraîche, sans contexte partagé (idéal : un autre LLM). Tout ce que le prompt lit est incrusté plus bas : le plan avec ses critères d'acceptation et son intent gelé (`<PLAN>`), les fichiers de son frontmatter `context:` — DESIGN.md et styles.css courant (`<CONTEXTE>`), puis le diff unifié sous revue depuis la baseline 92921a3 (`<DIFF>`). Aucun fichier `AGENTS.md` / `CLAUDE.md` n'existe à la racine du dépôt ni dans les directories touchés par le diff — aucune règle d'agent additionnelle ne s'applique.

---

## <PLAN> — _bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md
```markdown
---
title: 'Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes)'
type: feature
ticket: '1'
created: '2026-12-09'
status: in-review
baseline_revision: '92921a3'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/styles.css]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, INV-1

**Problem:** Les surfaces existantes de l'app sont habillées en couleurs Tailwind-slate hardcodées (topbar plate, cartes, barre d'actions) et le plan infini est rendu en pointillés — ni la charte DESIGN.md ni sa grille « fines lignes 1 px » ne sont appliquées. Ce socle visuel manque aux huit stories suivantes de l'épopée qui s'appuient sur des tokens CSS uniques et la primitive `pill-floating`.

**Approach:** Traduire les jetons `{colors.*}` / `{typography.*}` (+ rounded/spacing/elevation) de DESIGN.md en variables CSS dans `:root`, recharter le chrome existant avec ces seules variables, poser la classe `.pill-floating` pour les pièces flottantes, et transformer le fond pointillé du canvas en grille de fines lignes 1 px peinture seule.

## Boundaries & Constraints

**Always:** INV-1 — Moteur gelé : coordonnées monde et zoom molette au pointeur 25–400 % rigoureusement intacts (gestes gelés PRD/E01) ; la grille suit zoom/pan par peinture uniquement, jamais par re-layout.

**Never:** Ne pas toucher `app/web/src/viewport.ts`, le rendu GPU `.world`, les calculs `zoomAt`/clamp ni la logique drag/marquee — ce ticket est apparence pure ; ne pas rebâtir la forme du chrome (pilule titre top-left, tool-rail, drawer…) : stories S2–S9 de l'épopée ; ne pas câbler le thème sombre (story backlog `story-theme-sombre`) ; ne pas recharter la palette d'encre des éléments du board (`PALETTE` dans CanvasBoard.tsx — couleur de contenu, pas chrome).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Auth, accueil et board rendus | Ouvrir l'app, se connecter, ouvrir un board | Toutes les couleurs/typos viennent des variables `:root` ; zéro valeur hex hardcodée hors du bloc `:root` dans styles.css | Aucun attendu — une valeur hors jeton est rejetée en revue comme dérive |
| REQ-01 | Composants flottants rendus | Élément sélectionné (actionbar), toast d'erreur, compteur de sélection | Rayon `{rounded.xl}` 16 px et ombre douce `0 2px 12px rgba(26,27,30,.08)` homogènes via la primitive `.pill-floating`, surface blanche | Aucun attendu |
| REQ-02 | Canvas rendu puis zoom/pan | Zoom molette 25 % / 100 % / 400 %, pan Espace/bouton central | Grille en fines lignes 1 px, maille ~28 px monde suivant le viewport, jamais de points ; épaisseur de ligne constante quel que soit le scale | Aucun attendu |
| INV-1 | Gestes existants rejoués | Suite ZOM-1 / PAN-1 / marquee / drag des manual-tests.md | Comportement et tests inchangés (`npm test`, `npm run build` passent) | — |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- source des jetons : frontmatter `colors:` / `typography:` / `rounded:` / `spacing:`, composant `pill-floating`, section Elevation (ombre unique `0 2px 12px rgba(26,27,30,.08)`), Do's (« fines lignes 1 px »)
- `app/web/src/styles.css` -- feuille actuelle : ~30 valeurs hardcodées slate (`#0f172a`, `#f1f5f9`, `#cbd5e1`…), `.canvas-container` en radial-gradient pointillé `#94a3b8` (~L168), chrome à recharter (`.topbar`, `.card`, `.element-actionbar`, `.toast`, `.selection-count`, `.swatch`, `.board-list`, `.tab`, `.primary`, inputs)
- `app/web/src/views/CanvasBoard.tsx` -- L150–153 `applyViewport()` : peinture du fond (`backgroundSize = 28*scale px`, `backgroundPosition`) à préserver telle quelle ; commentaire « Fond pointillé » à réaligner. L16 `PALETTE` : encre d'éléments, hors périmètre chrome
- `app/web/src/viewport.ts` -- GELÉ (INV-1), lecture seule
- `app/docs/manual-tests.md` -- mentionne la « peinture du fond pointillé » (~L44) ; wording grille à aligner + check manuel grille 25/100/400 %
- `app/package.json` -- scripts `test`, `build`, `typecheck` (à exécuter depuis `app/`)

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/styles.css` -- ajouter le bloc `:root` reprenant fidèlement les jetons DESIGN.md (couleurs claires + variantes `-dark`, typo ui/ui-sm/greeting/board-title, rayons sm→full, espacements 1–6 + gutter-page, ombre pill), puis remplacer chaque couleur/typo hardcodée du chrome par ces variables -- REQ-01 : une seule source de vérité, diff revuable contre la charte
- [x] `app/web/src/styles.css` -- poser `.pill-floating` (background `{colors.surface-base}`, border 1px `{colors.line}`, radius var radius-xl, ombre elevation pill, padding spacing-2/3) et l'appliquer aux pièces flottantes existantes (`.element-actionbar`, `.toast`, `.selection-count`) -- primitive attendue par S2–S9
- [x] `app/web/src/styles.css` -- `.canvas-container` : fond blanc `{colors.surface-canvas}` + grille en deux couches `linear-gradient(... var(--color-grid-canvas) 1px, transparent 1px)` (stops de couleur fixes en px pour que l'épaisseur ne scale pas) ; conserver le pilotage JS de background-size/position inchangé -- REQ-02
- [x] `app/web/src/views/CanvasBoard.tsx` -- réaligner les commentaires « pointillé » → « grille lignes 1 px » ; aucune logique touchée -- préserver INV-1 sans diff fonctionnel
- [x] `app/docs/manual-tests.md` -- « fond pointillé » → « grille fines lignes 1 px », ajout du check visuel grille aux zooms 25/100/400 % -- preuve manuelle REQ-02

**Acceptance Criteria:**
- REQ-01: WHEN le CSS est inspecté, l'app shall ne contenir aucune valeur couleur ou typographie hardcodée hors des variables `:root` issues de DESIGN.md (grep hex = zéro hors bloc).
- REQ-01: WHEN une pièce flottante se rend, l'app shall utiliser la primitive `.pill-floating` (rayon 16 px, ombre douce unique) plutôt qu'un style ad hoc.
- REQ-02: WHILE zoom ou pan, la grille shall rester des lignes fines 1 px suivant zoom et décalage sans re-layout du document.

## Implementation Notes

<!-- Append-only during implementation. -->

- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session) ; contexte `DESIGN.md` et `styles.css` chargés avant édition.
- Jetons `-dark` définis dans `:root`, non consommés (story-theme-sombre). Typo : le body passe à `{typography.ui}` 14 px/1.45 — changement d'échelle assumé par la charte (« toute l'app »).
- Toast : matrice gelée exigeant pilule blanche + rayon xl sur les trois pièces flottantes → habillage primitif commun ; la variante rouge plein DESIGN.md des refus est renvoyée à S9 (états) — tracé en commentaire CSS.
- `.error` inline (auth/accueil) : texte danger seul, sans fond — aucun jeton de fond rouge doux n'existe dans la charte. `.primary:hover` slate supprimé (valeur hors jeton) ; pas de hover défini par DESIGN.md pour le bouton charbon.
- Marquee : tint intérieur via `color-mix(in srgb, var(--color-primary) 16%, transparent)` — dérivé du jeton primary, aucune couleur inventée (cible desktop moderne, cf. breakpoints DESIGN.md).
- Cartes aplaties (`.card`) : ombre retirée conformément à Elevation & Depth (« cartes aplaties »). Inputs passés au rayon `{rounded.sm}` 4 px.
- Vérifs : `npm test` 51/51 ✔ (dont les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, grep hex hors `:root` = zéro ✔.
- Audit matrice I/O : ligne INV-1 couverte automatiquement (viewport.test.ts exécuté et passé) ; lignes REQ-01/REQ-02 sans harnais DOM/CSS dans ce projet — couvertes par le grep CLI de Verification + les checks manuels ajoutés à `app/docs/manual-tests.md` (sections « Grille canvas » et « Charte DESIGN.md »). Pas de test automatisé ajouté : créer un harnais CSS dépasserait le périmètre d'une story à risque low.

## Plan Change Log

<!-- Append-only; populated by step-04 review loops. -->

## Review Triage Log

<!-- Append-only; populated by step-04 on every review pass. -->

## Design Notes

- Nommage des variables : kebab-case calqué sur la charte — `--color-surface-base`, `--color-grid-canvas`, `--radius-xl`, `--spacing-2`, `--font-ui`, `--shadow-pill`… Les jetons `-dark` sont définis dans `:root` dès maintenant (ils font partie des tokens DESIGN.md) mais aucun sélecteur sombre ne les consomme : le basculement appartient à `story-theme-sombre`.
- Grille 1 px non scalable : les color-stops des dégradés sont en pixels absolus (`var(--color-grid-canvas) 1px, transparent 1px`) alors que seul `background-size` scale via JS (28 × vp.scale). Exemple de rendu visé pour `.canvas-container` :

```css
background-color: var(--color-surface-canvas);
background-image:
  linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
  linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
```

- Rechartage en place : seules les valeurs changent (couleur de surface → blanc Miro, filets → `{colors.line}`, accent sombre slate → `{colors.primary}`/ink), jamais la structure ni le layout — les formes nouvelles viennent de S2–S9.
- L'ombre de pill est extraite en variable (`--shadow-pill`) pour que la primitive et toute future chrome partagent exactement l'élévation DESIGN.md (cartes/templates restent aplatis).

## Verification

**Commands:**
- `cd app && npm test` -- expected : tous les tests viewport/serveur passent, gestes inchangés (INV-1)
- `cd app && npm run build` -- expected : typecheck + build web sans erreur
- `awk '/:root/{r=1} /^}/{if(r)r++} r<=1 && /#[0-9a-fA-F]{3,8}/ {print FNR": "$0}' app/web/src/styles.css | head` -- expected : aucune sortie (zéro hex hors bloc `:root`)

**Manual checks (if no CLI):**
- Ouvrir un board existant puis auth/accueil : chrome re-charté blanc chaud Miro-like, aucune teinte slate résiduelle.
- Zoom molette 25 % / 100 % / 400 % et pan Espace : grille en fines lignes 1 px suivant le viewport, épaisseur constante, aucun pointillé ; gestes ZOM-1/PAN-1 de `app/docs/manual-tests.md` rigoureusement inchangés.```

## <CONTEXTE> 1/2 — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
```markdown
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
updated: 2026-12-08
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
  selection-frame:             # cadre de sélection sur élément du canvas
    stroke: '2px {colors.primary}'
    handles: 8px carrés blancs bordés primary aux coins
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
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |```

## <CONTEXTE> 2/2 — app/web/src/styles.css (état courant, après le diff)
```css
/* ===================== Jetons DESIGN.md — source de vérité unique (REQ-01) ===================== */

/* Reproduction fidèle du frontmatter de _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md.
   Toute valeur couleur ou typo du chrome doit puiser dans ces variables ; une valeur hors
   jeton est une dérive rejetée en revue. Les jetons -dark sont posés dès maintenant mais
   aucun sélecteur sombre ne les consomme : le basculement clair/sombre appartient à la
   story backlog story-theme-sombre. */
:root {
  /* Couleurs — chrome et surfaces (blanc chaud Miro, jamais de gris pur en fond) */
  --color-surface-base: #ffffff;      /* pilules, cartes, panneaux flottants */
  --color-surface-canvas: #ffffff;    /* fond du board : le canvas est blanc */
  --color-surface-page: #fbfaf8;      /* accueil/auth — blanc chaud très légèrement teinté */
  --color-surface-sunken: #f4f3f0;    /* sections en creux, hover doux, outil actif */
  --color-ink: #1a1b1e;               /* texte principal + boutons charbon */
  --color-ink-muted: #6b7280;         /* texte secondaire, métadonnées, placeholders */
  --color-line: #e5e4e0;              /* filets et bordures chauds sur surfaces claires */
  --color-grid-canvas: #ebeae6;       /* grille du canvas infini — sous le seuil d'attention */

  /* Marque — deux couleurs, c'est tout */
  --color-primary: #4262ff;           /* CTA, sélection d'éléments, focus clavier */
  --color-brand-yellow: #ffd302;      /* jaune de marque (logo) */
  --color-badge-soft-bg: #fff6c9;     /* fond des badges pastille (« Interne ») */
  --color-danger: #de3541;            /* suppression, erreurs — uniquement pour cela */
  --color-lock-simple: #8a8f98;       /* verrou simple (anti-accident), discret */
  --color-lock-protected: #b08900;    /* verrou protégé, relié au jaune de marque */

  /* Thème sombre — posés, non consommés (story-theme-sombre) */
  --color-surface-base-dark: #232427;
  --color-surface-canvas-dark: #16171a;
  --color-surface-page-dark: #1b1c1e;
  --color-surface-sunken-dark: #303134;
  --color-ink-on-dark: #f2f2ef;
  --color-line-dark: #3a3b3e;
  --color-grid-canvas-dark: #26272a;
  --color-badge-soft-bg-dark: #4a3f10;

  /* Typographie — {typography.ui} parle partout ; le serif est la ponctuation éditoriale */
  --font-ui: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --font-size-ui: 14px;
  --line-height-ui: 1.45;
  --font-size-ui-sm: 12px;
  --font-greeting: 'Source Serif Pro', Georgia, serif;
  --font-size-greeting: 44px;         /* usage accueil/écran vide uniquement — story S8 */
  --weight-greeting: 500;
  --line-height-greeting: 1.1;
  --letter-spacing-greeting: -0.01em;
  --font-weight-board-title: 600;

  /* Rayons en cascade — {rounded.*} */
  --radius-sm: 4px;                   /* inputs, petits contrôles */
  --radius-md: 8px;                   /* boutons standards, vignettes */
  --radius-lg: 12px;                  /* cartes, popovers menus */
  --radius-xl: 16px;                  /* pilules flottantes — rayon signature du chrome */
  --radius-full: 9999px;              /* boutons-icônes ronds, swatches, badges */

  /* Espacements — échelle {spacing.*} + gouttière page */
  --spacing-1: 4px;
  --spacing-2: 8px;
  --spacing-3: 12px;
  --spacing-4: 16px;
  --spacing-5: 24px;
  --spacing-6: 32px;
  --gutter-page: 40px;

  /* Élévation — une seule ombre de chrome, « posée sur le canvas » (Elevation & Depth) */
  --shadow-pill: 0 2px 12px rgba(26, 27, 30, 0.08);
}

/* ===================== Primitive pill-floating (DESIGN.md Components) ===================== */

/* La pièce maîtresse du chrome Miro-like : surface blanche, filet tiède, rayon {rounded.xl},
   ombre douce unique. Les pièces flottantes existantes s'y branchent dès maintenant ; les
   stories S2–S9 de l'épopée (pilule titre, tool-rail, zoom…) réutiliseront cette classe. */
.pill-floating,
.element-actionbar,
.selection-count,
.toast {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-pill);
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  height: 100%;
  margin: 0;
}

body {
  font-family: var(--font-ui);
  font-size: var(--font-size-ui);
  line-height: var(--line-height-ui);
  color: var(--color-ink);
  background: var(--color-surface-page);
}

.screen {
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.centered {
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.muted {
  color: var(--color-ink-muted);
}

/* Erreur inline : texte danger seul — la charte n'a pas de fond rouge doux ; la surface
   reste celle de la page (Do's : couleur vive strictement fonctionnelle). */
.error {
  color: var(--color-danger);
  padding: 8px 12px;
  margin: 0;
}

/* Carte aplaties (DESIGN.md Elevation) : bordure {colors.line} seule, pas d'ombre —
   l'élévation est réservée à ce qui flotte au-dessus du travail. */
.card {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  padding: 24px;
}

.auth-card {
  width: 100%;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Titre auth : police UI, graisse de titre board ({typography.board-title} 600) — le serif
   greeting reste réservé à l'accueil et à l'écran vide (story S8). */
.auth-card h1 {
  margin: 0;
  font-size: var(--font-size-ui);
  font-weight: var(--font-weight-board-title);
}

.tabs {
  display: flex;
  gap: 6px;
}

.tab {
  flex: 1;
  padding: 8px;
  border: 1px solid var(--color-line);
  background: transparent;
  color: var(--color-ink);
  border-radius: var(--radius-md);
  cursor: pointer;
}

.tab.active {
  background: var(--color-ink);       /* bouton charbon global ({components.button-primary-charcoal}) */
  color: var(--color-surface-base);
  border-color: var(--color-ink);
}

label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: var(--font-size-ui);
}

input {
  padding: 10px 12px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-sm);    /* {rounded.sm} : les inputs portent le petit rayon */
  font-size: var(--font-size-ui);
}

button {
  font: inherit;
  cursor: pointer;
}

.primary {
  background: var(--color-ink);       /* bouton charbon global — jamais de survol hors jeton */
  color: var(--color-surface-base);
  border: none;
  border-radius: var(--radius-full);
  padding: 10px 20px;                 /* {components.button-primary-charcoal} */
}

/* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
   style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit. */
button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-md);    /* boutons standards : rayon md */
  padding: 6px 12px;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--color-surface-base);
  border-bottom: 1px solid var(--color-line);
}

.topbar > :last-child {
  margin-left: auto;
}

.home-main {
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.new-board {
  display: flex;
  gap: 8px;
}

.new-board input {
  flex: 1;
}

.empty {
  padding: 24px;
  text-align: center;
}

.board-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Ligne de liste : carte aplatie en attendant le tableau des récents re-charté (story S8,
   {components.board-row}). */
.board-list li {
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.board-list a {
  color: var(--color-ink);
  font-weight: var(--font-weight-board-title);
  text-decoration: none;
}

.board-list a:hover {
  text-decoration: underline;
}

.canvas-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative; /* ancre de la barre d'actions et du toast (E02) */
}

/* Fond du board : blanc plein cadre {colors.surface-canvas}. Grille REQ-02 : fines lignes
   1 px (jamais des points), couleur discret {colors.grid-canvas}. Les stops sont en pixels
   ABSOLUS pour que l'épaisseur reste 1 px quel que soit le zoom ; seul background-size/position
   scale via JS dans applyViewport() — peinture uniquement, aucun re-layout (ZOM-1, INV-1). */
.canvas-container {
  flex: 1;
  position: relative;
  overflow: hidden;
  background-color: var(--color-surface-canvas);
  background-image:
    linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
  background-size: 28px 28px; /* maille ~28 px monde ; écrasée par applyViewport() à l'exécution */
  /* Le drag gauche fond trace le marquee (REQ-01) : curseur flèche par défaut.
     Pan = Espace maintenu (.pan-ready → grab) ou bouton central. */
  cursor: default;
  touch-action: none;
}

.canvas-container.pan-ready {
  cursor: grab;
}

.canvas-container.dragging {
  cursor: grabbing;
}

/* Couche du monde : surface des éléments (E02), transformée par le GPU. */
.world {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  transform-origin: 0 0;
  will-change: transform;
}

/* ===================== E02 — édition riche ===================== */

.topbar-e02 {
  gap: 16px;
}

.edit-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* Outil actif : fond en creux {colors.surface-sunken}, encre ink — PAS un remplissage noir
   ({components.icon-button-rail}) ; la tool-rail flottante de S4 héritera de cet état. */
.edit-toolbar .tool.active {
  background: var(--color-surface-sunken);
  color: var(--color-ink);
  border-color: var(--color-line);
}

/* Zone canvas + panneau image côte à côte. */
.canvas-area {
  flex: 1;
  display: flex;
  min-height: 0;
  position: relative;
}

.canvas-container.placing {
  cursor: crosshair;
}

/* Barre d'actions flottante de l'élément sélectionné (couleurs, verrous, suppression).
   Juste sous le topbar (haute ~46 px) ; habillage pill-floating via la primitive commune. */
.element-actionbar {
  position: absolute;
  top: 54px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule {components.pill-floating} */
}

.element-actionbar button.danger {
  color: var(--color-danger);
}

.swatches {
  display: inline-flex;
  gap: 4px;
}

/* Swatch : pastille 20 px, anneau d'actif/hover en bleu de marque ({components.swatch-palette}). */
.swatch {
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: var(--radius-full);
  border: 2px solid transparent;
}

.swatch.active,
.swatch:hover {
  border-color: var(--color-primary);
}

/* Compteur de sélection multi (revue ADV-2) : la barre d'actions reste mono-sélection ;
   cette pastille garantit qu'un état ≥ 2 éléments n'est jamais sans retour utilisateur.
   Re-chartée en pilule blanche flottante (primitive commune). */
.selection-count {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  padding: var(--spacing-1) var(--spacing-3);
  color: var(--color-ink);
  font-size: var(--font-size-ui-sm);
  pointer-events: none; /* purement indicatif : ne capture aucun geste canvas */
}

/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : pilule
   flottante, texte danger. La variante rouge plein réservée aux refus sera posée par S9
   (états). L'habillage pill-floating vient de la liste commune en tête de feuille. */
.toast {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
}

/* Le toast est rendu <div class="toast error"> : la pilule lui vient de la liste commune en
   tête de feuille ; on n'ajoute ici que son padding de pilule. */
.toast.error {
  padding: var(--spacing-2) var(--spacing-3);
}

/* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */

.element {
  position: absolute;
  user-select: none;
  touch-action: none;
}

/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary}. */
.element.selected {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

/* Box de sélection tracée au drag gauche fond (REQ-01, décision demandeur 2026-12-09) :
   contour et linteau dérivés du bleu {colors.primary} — le tint intérieur est un mélange
   colorimétrique du jeton, pas une couleur inventée. Coordonnées monde dans .world. */
.marquee {
  position: absolute;
  border: 1px solid var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 16%, transparent);
  pointer-events: none;
}

.element.locked {
  cursor: default;
}

.element-text {
  /* F5 (high) : .world fait 1×1 px et sert de containing block — sans largeur
     explicite, le shrink-to-fit des éléments absolus écrase tout texte en colonne.
     max-content mesure le vrai contenu, borné par max-width comme Miro. */
  width: max-content;
  max-width: 360px;
  padding: 4px 6px;
  line-height: 1.35;
  min-width: 48px;
}

.element .text-content {
  white-space: pre-wrap;
  word-break: break-word;
}

.text-input {
  font: inherit;
  color: inherit;
  border: none;
  outline: 1px dashed var(--color-ink-muted);
  background: transparent;
  padding: 0;
  margin: 0;
  resize: none;
  overflow: hidden;
  width: 26ch;
  min-width: 100%;
}

.element-ellipse {
  border-radius: 50%;
}

/* F7 : la coupe du losange est sur le calque interne .diamond-fill — le conteneur
   (.element-diamond) reste entier pour l'outline de sélection et les badges. */
.element-diamond > .diamond-fill {
  position: absolute;
  inset: 0;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}

.element-image img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none; /* le drag se fait depuis la boîte parente */
}

.lock-badge {
  position: absolute;
  top: -12px;
  right: -8px;
  font-size: var(--font-size-ui-sm);
  background: var(--color-surface-base);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-full);
  padding: 0 3px;
  pointer-events: none;
}

/* ---------- Panneau de recherche d'images (IMG-1, OQ-1 : banque libre de droits) ---------- */

.image-panel {
  width: 280px;
  border-left: 1px solid var(--color-line);
  background: var(--color-surface-base);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
}

.image-panel > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.image-panel form {
  display: flex;
  gap: 6px;
}

.image-panel input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
}

.image-grid {
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.image-hit {
  padding: 0;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-md);
  overflow: hidden;
  aspect-ratio: 4 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-hit:hover {
  outline: 2px solid var(--color-primary);
}

.image-hit img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Feedback PAN-1 prioritaire (revue ADV-10) : quand le pan est armé (.pan-ready) ou actif
   (.dragging), grab/grabbing l'emporte sur crosshair (.placing, déclaré plus haut à spécificité
   égale) et sur cursor:default des éléments verrouillés — ce bloc clôt la feuille pour gagner
   la cascade quelle que soit la combinaison d'états ; le sélecteur descendant force aussi le
   curseur de navigation au-dessus des éléments survolés pendant un pan. */
.canvas-container.pan-ready,
.canvas-container.pan-ready .world * {
  cursor: grab;
}

.canvas-container.dragging,
.canvas-container.dragging .world * {
  cursor: grabbing;
}

/* Région aria-live toujours montée dans le DOM mais visuellement masquée sous 2 éléments
   sélectionnés (revue ADV-11 : les lecteurs d'écran n'annoncent pas l'insertion brutale d'une
   live region — on ne change que son texte). */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}```

## <DIFF> — unified diff depuis la baseline 92921a3 (fichiers non suivis inclus)
```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index 5061255..4902415 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -41,9 +41,19 @@ npm start       # sert API + SPA sur http://localhost:3000
 ## Fluidité (rendu GPU, pas de re-layout)
 
 1. Dans les outils de développement → onglet Performance / Rendering, activer « Paint flashing » ou observer le layout :
-   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture du fond pointillé sont mises à jour ;
+   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture de la grille sont mises à jour ;
 2. Le zoom reste fluide (aucun saccadement lié au re-layout) aux bornes 25 % et 400 %.
 
+## Grille canvas — fines lignes 1 px (REQ-02, story S1 epic-refonte-ux-mira)
+
+1. Ouvrir un board : le plan infini se présente en **fines lignes 1 px** (jamais de points), couleur discret `{colors.grid-canvas}` sur fond blanc plein cadre ;
+2. Zoomer/dézoomer à 25 %, 100 % puis 400 % et paner Espace+drag : les lignes suivent le viewport, leur **épaisseur reste constante à 1 px** quel que soit le scale (seule la maille s'étire/comprime) ;
+3. Vérifier qu'aucun reflow n'est déclenché pendant ces gestes (même check « Fluidité » ci-dessus).
+
+## Charte DESIGN.md — chrome re-charté (REQ-01, story S1)
+
+Ouvrir auth/accueil puis un board : surfaces en blanc chaud Miro (`{colors.surface-*}`), filets tièdes `{colors.line}`, accent bleu `{colors.primary}` — aucune teinte slate résiduelle ; barre d'actions, toast et compteur de sélection portent la pilule flottante (rayon 16 px, ombre douce unique).
+
 ## Résultat attendu récapitulatif
 
 | Geste | Attendu |
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 9156ba9..f02a314 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -1,3 +1,86 @@
+/* ===================== Jetons DESIGN.md — source de vérité unique (REQ-01) ===================== */
+
+/* Reproduction fidèle du frontmatter de _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md.
+   Toute valeur couleur ou typo du chrome doit puiser dans ces variables ; une valeur hors
+   jeton est une dérive rejetée en revue. Les jetons -dark sont posés dès maintenant mais
+   aucun sélecteur sombre ne les consomme : le basculement clair/sombre appartient à la
+   story backlog story-theme-sombre. */
+:root {
+  /* Couleurs — chrome et surfaces (blanc chaud Miro, jamais de gris pur en fond) */
+  --color-surface-base: #ffffff;      /* pilules, cartes, panneaux flottants */
+  --color-surface-canvas: #ffffff;    /* fond du board : le canvas est blanc */
+  --color-surface-page: #fbfaf8;      /* accueil/auth — blanc chaud très légèrement teinté */
+  --color-surface-sunken: #f4f3f0;    /* sections en creux, hover doux, outil actif */
+  --color-ink: #1a1b1e;               /* texte principal + boutons charbon */
+  --color-ink-muted: #6b7280;         /* texte secondaire, métadonnées, placeholders */
+  --color-line: #e5e4e0;              /* filets et bordures chauds sur surfaces claires */
+  --color-grid-canvas: #ebeae6;       /* grille du canvas infini — sous le seuil d'attention */
+
+  /* Marque — deux couleurs, c'est tout */
+  --color-primary: #4262ff;           /* CTA, sélection d'éléments, focus clavier */
+  --color-brand-yellow: #ffd302;      /* jaune de marque (logo) */
+  --color-badge-soft-bg: #fff6c9;     /* fond des badges pastille (« Interne ») */
+  --color-danger: #de3541;            /* suppression, erreurs — uniquement pour cela */
+  --color-lock-simple: #8a8f98;       /* verrou simple (anti-accident), discret */
+  --color-lock-protected: #b08900;    /* verrou protégé, relié au jaune de marque */
+
+  /* Thème sombre — posés, non consommés (story-theme-sombre) */
+  --color-surface-base-dark: #232427;
+  --color-surface-canvas-dark: #16171a;
+  --color-surface-page-dark: #1b1c1e;
+  --color-surface-sunken-dark: #303134;
+  --color-ink-on-dark: #f2f2ef;
+  --color-line-dark: #3a3b3e;
+  --color-grid-canvas-dark: #26272a;
+  --color-badge-soft-bg-dark: #4a3f10;
+
+  /* Typographie — {typography.ui} parle partout ; le serif est la ponctuation éditoriale */
+  --font-ui: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
+  --font-size-ui: 14px;
+  --line-height-ui: 1.45;
+  --font-size-ui-sm: 12px;
+  --font-greeting: 'Source Serif Pro', Georgia, serif;
+  --font-size-greeting: 44px;         /* usage accueil/écran vide uniquement — story S8 */
+  --weight-greeting: 500;
+  --line-height-greeting: 1.1;
+  --letter-spacing-greeting: -0.01em;
+  --font-weight-board-title: 600;
+
+  /* Rayons en cascade — {rounded.*} */
+  --radius-sm: 4px;                   /* inputs, petits contrôles */
+  --radius-md: 8px;                   /* boutons standards, vignettes */
+  --radius-lg: 12px;                  /* cartes, popovers menus */
+  --radius-xl: 16px;                  /* pilules flottantes — rayon signature du chrome */
+  --radius-full: 9999px;              /* boutons-icônes ronds, swatches, badges */
+
+  /* Espacements — échelle {spacing.*} + gouttière page */
+  --spacing-1: 4px;
+  --spacing-2: 8px;
+  --spacing-3: 12px;
+  --spacing-4: 16px;
+  --spacing-5: 24px;
+  --spacing-6: 32px;
+  --gutter-page: 40px;
+
+  /* Élévation — une seule ombre de chrome, « posée sur le canvas » (Elevation & Depth) */
+  --shadow-pill: 0 2px 12px rgba(26, 27, 30, 0.08);
+}
+
+/* ===================== Primitive pill-floating (DESIGN.md Components) ===================== */
+
+/* La pièce maîtresse du chrome Miro-like : surface blanche, filet tiède, rayon {rounded.xl},
+   ombre douce unique. Les pièces flottantes existantes s'y branchent dès maintenant ; les
+   stories S2–S9 de l'épopée (pilule titre, tool-rail, zoom…) réutiliseront cette classe. */
+.pill-floating,
+.element-actionbar,
+.selection-count,
+.toast {
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-xl);
+  box-shadow: var(--shadow-pill);
+}
+
 * {
   box-sizing: border-box;
 }
@@ -10,9 +93,11 @@ body,
 }
 
 body {
-  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
-  color: #0f172a;
-  background: #f1f5f9;
+  font-family: var(--font-ui);
+  font-size: var(--font-size-ui);
+  line-height: var(--line-height-ui);
+  color: var(--color-ink);
+  background: var(--color-surface-page);
 }
 
 .screen {
@@ -28,23 +113,24 @@ body {
 }
 
 .muted {
-  color: #64748b;
+  color: var(--color-ink-muted);
 }
 
+/* Erreur inline : texte danger seul — la charte n'a pas de fond rouge doux ; la surface
+   reste celle de la page (Do's : couleur vive strictement fonctionnelle). */
 .error {
-  color: #b91c1c;
-  background: #fee2e2;
-  border-radius: 8px;
+  color: var(--color-danger);
   padding: 8px 12px;
   margin: 0;
 }
 
+/* Carte aplaties (DESIGN.md Elevation) : bordure {colors.line} seule, pas d'ombre —
+   l'élévation est réservée à ce qui flotte au-dessus du travail. */
 .card {
-  background: #fff;
-  border: 1px solid #e2e8f0;
-  border-radius: 12px;
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-lg);
   padding: 24px;
-  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
 }
 
 .auth-card {
@@ -55,9 +141,12 @@ body {
   gap: 14px;
 }
 
+/* Titre auth : police UI, graisse de titre board ({typography.board-title} 600) — le serif
+   greeting reste réservé à l'accueil et à l'écran vide (story S8). */
 .auth-card h1 {
   margin: 0;
-  font-size: 1.4rem;
+  font-size: var(--font-size-ui);
+  font-weight: var(--font-weight-board-title);
 }
 
 .tabs {
@@ -68,30 +157,31 @@ body {
 .tab {
   flex: 1;
   padding: 8px;
-  border: 1px solid #cbd5e1;
-  background: #f8fafc;
-  border-radius: 8px;
+  border: 1px solid var(--color-line);
+  background: transparent;
+  color: var(--color-ink);
+  border-radius: var(--radius-md);
   cursor: pointer;
 }
 
 .tab.active {
-  background: #0f172a;
-  color: #fff;
-  border-color: #0f172a;
+  background: var(--color-ink);       /* bouton charbon global ({components.button-primary-charcoal}) */
+  color: var(--color-surface-base);
+  border-color: var(--color-ink);
 }
 
 label {
   display: flex;
   flex-direction: column;
   gap: 4px;
-  font-size: 0.9rem;
+  font-size: var(--font-size-ui);
 }
 
 input {
   padding: 10px 12px;
-  border: 1px solid #cbd5e1;
-  border-radius: 8px;
-  font-size: 1rem;
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-sm);    /* {rounded.sm} : les inputs portent le petit rayon */
+  font-size: var(--font-size-ui);
 }
 
 button {
@@ -100,23 +190,19 @@ button {
 }
 
 .primary {
-  background: #0f172a;
-  color: #fff;
+  background: var(--color-ink);       /* bouton charbon global — jamais de survol hors jeton */
+  color: var(--color-surface-base);
   border: none;
-  border-radius: 8px;
-  padding: 10px 16px;
-}
-
-.primary:hover {
-  background: #1e293b;
+  border-radius: var(--radius-full);
+  padding: 10px 20px;                 /* {components.button-primary-charcoal} */
 }
 
 /* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
    style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit. */
 button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
-  background: #fff;
-  border: 1px solid #cbd5e1;
-  border-radius: 8px;
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-md);    /* boutons standards : rayon md */
   padding: 6px 12px;
 }
 
@@ -125,8 +211,8 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   align-items: center;
   gap: 12px;
   padding: 10px 16px;
-  background: #fff;
-  border-bottom: 1px solid #e2e8f0;
+  background: var(--color-surface-base);
+  border-bottom: 1px solid var(--color-line);
 }
 
 .topbar > :last-child {
@@ -166,10 +252,12 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   gap: 8px;
 }
 
+/* Ligne de liste : carte aplatie en attendant le tableau des récents re-charté (story S8,
+   {components.board-row}). */
 .board-list li {
-  background: #fff;
-  border: 1px solid #e2e8f0;
-  border-radius: 10px;
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-lg);
   padding: 14px 16px;
   display: flex;
   align-items: center;
@@ -178,8 +266,8 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
 }
 
 .board-list a {
-  color: #0f172a;
-  font-weight: 600;
+  color: var(--color-ink);
+  font-weight: var(--font-weight-board-title);
   text-decoration: none;
 }
 
@@ -194,15 +282,19 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   position: relative; /* ancre de la barre d'actions et du toast (E02) */
 }
 
+/* Fond du board : blanc plein cadre {colors.surface-canvas}. Grille REQ-02 : fines lignes
+   1 px (jamais des points), couleur discret {colors.grid-canvas}. Les stops sont en pixels
+   ABSOLUS pour que l'épaisseur reste 1 px quel que soit le zoom ; seul background-size/position
+   scale via JS dans applyViewport() — peinture uniquement, aucun re-layout (ZOM-1, INV-1). */
 .canvas-container {
   flex: 1;
   position: relative;
   overflow: hidden;
-  background-color: #f8fafc;
-  /* Monde infini : fond pointillé dont la position et l'échelle suivent zoom/pan.
-     Mise à jour par peinture uniquement — aucun re-layout (ZOM-1). */
-  background-image: radial-gradient(circle, #94a3b8 1.2px, transparent 1.2px);
-  background-size: 28px 28px;
+  background-color: var(--color-surface-canvas);
+  background-image:
+    linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
+    linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
+  background-size: 28px 28px; /* maille ~28 px monde ; écrasée par applyViewport() à l'exécution */
   /* Le drag gauche fond trace le marquee (REQ-01) : curseur flèche par défaut.
      Pan = Espace maintenu (.pan-ready → grab) ou bouton central. */
   cursor: default;
@@ -240,10 +332,12 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   gap: 4px;
 }
 
+/* Outil actif : fond en creux {colors.surface-sunken}, encre ink — PAS un remplissage noir
+   ({components.icon-button-rail}) ; la tool-rail flottante de S4 héritera de cet état. */
 .edit-toolbar .tool.active {
-  background: #0f172a;
-  color: #fff;
-  border-color: #0f172a;
+  background: var(--color-surface-sunken);
+  color: var(--color-ink);
+  border-color: var(--color-line);
 }
 
 /* Zone canvas + panneau image côte à côte. */
@@ -259,7 +353,7 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
 }
 
 /* Barre d'actions flottante de l'élément sélectionné (couleurs, verrous, suppression).
-   Juste sous le topbar (haute ~46 px). */
+   Juste sous le topbar (haute ~46 px) ; habillage pill-floating via la primitive commune. */
 .element-actionbar {
   position: absolute;
   top: 54px;
@@ -269,15 +363,11 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   display: flex;
   align-items: center;
   gap: 8px;
-  background: #fff;
-  border: 1px solid #e2e8f0;
-  border-radius: 10px;
-  padding: 6px 10px;
-  box-shadow: 0 4px 14px rgb(15 23 42 / 0.12);
+  padding: var(--spacing-2) var(--spacing-3); /* padding de pilule {components.pill-floating} */
 }
 
 .element-actionbar button.danger {
-  color: #b91c1c;
+  color: var(--color-danger);
 }
 
 .swatches {
@@ -285,36 +375,38 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   gap: 4px;
 }
 
+/* Swatch : pastille 20 px, anneau d'actif/hover en bleu de marque ({components.swatch-palette}). */
 .swatch {
   width: 20px;
   height: 20px;
   padding: 0;
-  border-radius: 50%;
+  border-radius: var(--radius-full);
   border: 2px solid transparent;
 }
 
 .swatch.active,
 .swatch:hover {
-  border-color: #0f172a;
+  border-color: var(--color-primary);
 }
 
 /* Compteur de sélection multi (revue ADV-2) : la barre d'actions reste mono-sélection ;
-   cette pastille garantit qu'un état ≥ 2 éléments n'est jamais sans retour utilisateur. */
+   cette pastille garantit qu'un état ≥ 2 éléments n'est jamais sans retour utilisateur.
+   Re-chartée en pilule blanche flottante (primitive commune). */
 .selection-count {
   position: absolute;
   top: 12px;
   left: 50%;
   transform: translateX(-50%);
   z-index: 40;
-  padding: 4px 12px;
-  border-radius: 999px;
-  background: #eef1ff;
-  color: #24419e;
-  font-size: 13px;
+  padding: var(--spacing-1) var(--spacing-3);
+  color: var(--color-ink);
+  font-size: var(--font-size-ui-sm);
   pointer-events: none; /* purement indicatif : ne capture aucun geste canvas */
 }
 
-/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur). */
+/* Toast d'erreur (refus serveur affiché tel quel — INV-2 nomme le poseur) : pilule
+   flottante, texte danger. La variante rouge plein réservée aux refus sera posée par S9
+   (états). L'habillage pill-floating vient de la liste commune en tête de feuille. */
 .toast {
   position: absolute;
   bottom: 16px;
@@ -323,6 +415,12 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   z-index: 50;
 }
 
+/* Le toast est rendu <div class="toast error"> : la pilule lui vient de la liste commune en
+   tête de feuille ; on n'ajoute ici que son padding de pilule. */
+.toast.error {
+  padding: var(--spacing-2) var(--spacing-3);
+}
+
 /* ---------- Éléments du monde (coordonnées monde, transformation GPU héritée) ---------- */
 
 .element {
@@ -331,18 +429,19 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   touch-action: none;
 }
 
-/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary} #4262FF. */
+/* REQ-07 — cadre de sélection DESIGN.md selection-frame : 2px {colors.primary}. */
 .element.selected {
-  outline: 2px solid #4262ff;
+  outline: 2px solid var(--color-primary);
   outline-offset: 2px;
 }
 
 /* Box de sélection tracée au drag gauche fond (REQ-01, décision demandeur 2026-12-09) :
-   contour bleu foncé, intérieur bleu clair — coordonnées monde dans .world. */
+   contour et linteau dérivés du bleu {colors.primary} — le tint intérieur est un mélange
+   colorimétrique du jeton, pas une couleur inventée. Coordonnées monde dans .world. */
 .marquee {
   position: absolute;
-  border: 1px solid #24419e;
-  background: rgba(66, 98, 255, 0.16);
+  border: 1px solid var(--color-primary);
+  background: color-mix(in srgb, var(--color-primary) 16%, transparent);
   pointer-events: none;
 }
 
@@ -370,7 +469,7 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   font: inherit;
   color: inherit;
   border: none;
-  outline: 1px dashed #94a3b8;
+  outline: 1px dashed var(--color-ink-muted);
   background: transparent;
   padding: 0;
   margin: 0;
@@ -404,10 +503,10 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   position: absolute;
   top: -12px;
   right: -8px;
-  font-size: 13px;
-  background: #fff;
-  border: 1px solid #cbd5e1;
-  border-radius: 999px;
+  font-size: var(--font-size-ui-sm);
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-full);
   padding: 0 3px;
   pointer-events: none;
 }
@@ -416,8 +515,8 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
 
 .image-panel {
   width: 280px;
-  border-left: 1px solid #e2e8f0;
-  background: #fff;
+  border-left: 1px solid var(--color-line);
+  background: var(--color-surface-base);
   display: flex;
   flex-direction: column;
   gap: 10px;
@@ -450,8 +549,8 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
 
 .image-hit {
   padding: 0;
-  border: 1px solid #e2e8f0;
-  border-radius: 8px;
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-md);
   overflow: hidden;
   aspect-ratio: 4 / 3;
   display: flex;
@@ -460,7 +559,7 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
 }
 
 .image-hit:hover {
-  outline: 2px solid #1971c2;
+  outline: 2px solid var(--color-primary);
 }
 
 .image-hit img {
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 195662e..924da47 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -147,7 +147,8 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
     }
     const container = containerRef.current;
     if (container) {
-      // Fond pointillé du plan infini : position et maille suivent zoom/pan.
+      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
+      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
       container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
       container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
     }
diff --git a/_bmad-output/epic-cadre/walkthrough-e02-log.md b/_bmad-output/epic-cadre/walkthrough-e02-log.md
new file mode 100644
index 0000000..fb08b19
--- /dev/null
+++ b/_bmad-output/epic-cadre/walkthrough-e02-log.md
@@ -0,0 +1,21 @@
+# Review log: walkthrough-e02
+
+Target: épopée E02 — commits 1e9d260 (édition riche) + f76c280 (multi-sélection), plage `git diff 1e9d260^..f76c280 -- app/`
+
+## 1 — Orientation — lecture des tickets et de la cible
+
+Session: unavailable · Timestamp: 2026-12-09T18:40:13+01:00
+
+- Action: lecture pleine du plan `_bmad-output/plan-e02-edition-riche.md` (statut built, revue quick bouclée) et du ticket `_bmad-output/backlog/story-multi-selection-canvas.md`; messages de commits 1e9d260/f76c280 lus.
+- Result: intent known — E02 = édition riche (texte/formes/images Pixabay persistés, verrous simple/protégé INV-2 serveur) + multi-sélection canvas; périmètre : uniquement les commits feat(e02), docs/ticketing hors revue. Aucune question humaine restante.
+- Evidence: plan L19–47 (intent gelé), story REQ-01..07, `git log 1e9d260^..f76c280`.
+- Open: rien.
+
+## 2 — Narrative — création et vérification des références
+
+Session: unavailable · Timestamp: 2026-12-09T18:40:13+01:00
+
+- Action: narrative créée (7 blocs : intention, traits larges, 4 slices serveur/couture images/canvas/multi-sélection, périphérie) ; références file:line vérifiées contre le HEAD via grep avant rédaction.
+- Result: toutes les refs pointent du code existant à HEAD `f76c280`; aucune incohérence détectée; aucun finding de revue ouvert (le log de revue Quick existe déjà côté plan, hors cible de ce walkthrough).
+- Evidence: `walkthrough-e02.md`; greps sur elements-routes.ts L178/193/289, images.ts L53/147, selection.ts L38–145, CanvasBoard.tsx L60/72/299/506/803, app.ts L262–304, db.ts L82.
+- Open: aucun bloc accepté par l'utilisateur pour l'instant; démarrage de la visite au bloc 1.
diff --git a/_bmad-output/epic-cadre/walkthrough-e02.md b/_bmad-output/epic-cadre/walkthrough-e02.md
new file mode 100644
index 0000000..b1f6504
--- /dev/null
+++ b/_bmad-output/epic-cadre/walkthrough-e02.md
@@ -0,0 +1,91 @@
+# Revue — Épopée E02 : édition riche du whiteboard + multi-sélection
+
+Cible : commits `1e9d260` (édition riche) et `f76c280` (multi-sélection), soit la plage
+`git diff 1e9d260^..f76c280 -- app/`. Tickets de référence :
+[plan-e02-edition-riche.md](../plan-e02-edition-riche.md) et
+[story-multi-selection-canvas.md](../backlog/story-multi-selection-canvas.md).
+
+Aucun bloc modifié pendant la revue. Bloc courant : 1 (Intention), en cours.
+
+---
+
+## [~] Bloc 1 — Intention *(en cours)*
+
+**Source :** intention gelée du plan E02 (« frozen-after-approval ») + ticket multi-sélection, recopiée ci-dessous ; les commits intermédiaires (UX Miro `feb26f0`, ticketing `73712f1`) sont hors périmètre de revue.
+
+Le canvas E01 était vierge et navigable : impossible d'y poser quoi que ce soit, l'équipe (~20 personnes) ouvrait encore Miro pour chaque geste d'édition quotidien (CAP-2, OKR-2 « Passable »).
+
+E02 répond à ça en deux volets sur un board ouvert :
+
+1. **Édition riche** (`1e9d260`) — textes enrichis (couleurs), formes (rectangle/ellipse/losange) et images cherchées via une banque libre de droits (décision OQ-1, Pixabay), déplacement en coordonnées monde exactes, verrous simple (réversible par tous via l'UI) ou protégé (INV-2 : refus serveur nommant le poseur ; le poseur reste maître de son propre bloc). Persistance SQLite côté outil.
+2. **Multi-sélection** (`f76c280`, geste « recopier une semaine réelle » acté par renégociation de scope) — marquee sur le fond, `Maj+clic` pour ajuster, drag groupé en coordonnées monde ; les éléments verrouillés restent en place pendant le drag groupé.
+
+Signal de succès gelé : recopier une semaine réelle à l'identique sans ouvrir Miro (OKR-2 Passable).
+
+Hors périmètre assumé : pas de temps réel ni réservation (E03), pas d'historique (E04), pas d'import (E05), pas d'upload — les images viennent uniquement de la recherche.
+
+---
+
+## [ ] Bloc 2 — Traits larges *(non visité)*
+
+Ce que la revue couvre, dans l'ordre où un lecteur devrait ouvrir :
+
+1. [`app/server/db.ts`](../../app/server/db.ts) L82 — table `elements`, le modèle polymorphe unique (type + payload JSON) pensé pour E03/E04 sans migration cassante.
+2. [`app/server/elements-routes.ts`](../../app/server/elements-routes.ts) L193 — tout le CRUD des éléments et l'enforcement serveur de INV-2 (`refusesProtected` L178), hors de `app.ts` pour ne pas le gonfler.
+3. [`app/server/images.ts`](../../app/server/images.ts) — la couture unique vers les fournisseurs d'images (Pixabay L53, injectable en test) et le store local des octets posés (L147).
+4. [`app/web/src/views/CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L72 — la vue canvas : toolbar de pose, rendu des éléments en divs absolues dans `.world`, drag et marquee ; le plus gros fichier touché (~810 lignes ajoutées).
+5. [`app/web/src/selection.ts`](../../app/web/src/selection.ts) — toute la logique pure de multi-sélection (capture, planification du drag groupé, commit), testable hors DOM.
+
+---
+
+## [ ] Bloc 3 — Persistance et verrous côté serveur *(non visité)*
+
+**Mécanisme.** Les éléments vivent dans une seule table `elements` (`type` CHECK text/shape/image + `payload` JSON + `lock_level` none/simple/protected + `locked_by`). Toutes les routes passent par `requireAuth`, vérifient l'existence du board (BRD-3 : 404 propre, aucun orphelin) et appliquent INV-2 côté serveur — jamais via l'UI seule.
+
+Exemples à ouvrir :
+- Création [`elements-routes.ts`](../../app/server/elements-routes.ts) L217 (`POST /api/boards/:boardId/elements`) — validation par type avec défauts serveur (SHAPE_DEFAULTS), téléchargement d'image au posage via `imageStore`.
+- Modification [`elements-routes.ts`](../../app/server/elements-routes.ts) L289 (`PATCH /api/elements/:id`) — mouvement ELN-1 en coordonnées monde, verrouillage via le même PATCH ; garde `refusesProtected` (L178) sur PATCH et DELETE (L380).
+
+Reste du bloc : [`db.ts`](../../app/server/db.ts) L82–97 (schéma + index board_id), câblage [`app.ts`](../../app/server/app.ts) L264.
+
+---
+
+## [ ] Bloc 4 — La couture images *(non visité)*
+
+**Mécanisme.** Décision OQ-1 : banque d'images libres de droits, Pixabay par défaut derrière l'interface `ImageSearchProvider` injectable en test (`createApp({ imageSearch })`). Les URLs fournisseur sont éphémères (24 h) et le hotlink est interdit : les octets sont téléchargés au posage dans un store local borné à 8 Mo, servis même origin sous `/assets`.
+
+- Fournisseur Pixabay [`images.ts`](../../app/server/images.ts) L53 — cache mémoire 24 h borné à 500 entrées (condition d'usage documentée), normalisation http(s).
+- Store local [`images.ts`](../../app/server/images.ts) L147 (`createImageStore`) + montage statique [`app.ts`](../../app/server/app.ts) L262.
+- Route de recherche [`app.ts`](../../app/server/app.ts) L280 — 503 message clair sans clé, 502 si fournisseur en panne : « board inchangé ».
+- Panneau client [`ImageSearchPanel.tsx`](../../app/web/src/components/ImageSearchPanel.tsx).
+
+---
+
+## [ ] Bloc 5 — Posage et édition côté canvas *(non visité)*
+
+**Mécanisme.** Outils consommés au clic (toolbar « T Texte » / ▭ ◯ ◇), rendu des éléments en divs absolues dans `.world` transformée par le viewport E01 intact ; double-clic fond = texte direct. Tous les correctifs de la revue Quick Lens (F1–F13) sont appliqués et tracés dans le plan.
+
+Points d'entrée :
+- Palette et constantes [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L16–22.
+- Textarea auto-hauteur recalculée à la frappe (P4/F6c) [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L60 (`fitTextarea`) + CSS `width: max-content` (P3/F5).
+- Rendu d'un élément [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L803 (`ElementView`) — badges de verrous, refus nommés avec toast (P1/F1), losange sur calque interne pour ne pas rogner outline/badges (P5/F7).
+- Client API [`api.ts`](../../app/web/src/api.ts) L113–150.
+
+---
+
+## [ ] Bloc 6 — Multi-sélection *(non visité)*
+
+**Mécanisme.** Toute la logique est extraite en pur dans `selection.ts` (testée hors DOM, 197 lignes de tests) ; la vue ne fait que câbler les pointeurs. Marquee tracé en coordonnées monde avec seuil anti-clic de 4 px ; à la libération il remplace la sélection (« traversé ou contenu », décision demandeur).
+
+- Logique pure [`selection.ts`](../../app/web/src/selection.ts) — `captureIds` L38, `toggleId` L43, `boardKeyAction` L74 (Ctrl+A ; Échap ; Suppr exclusif au pur clavier), `planGroupDrag` L145 (positions monde entières arrondies, verrous laissés en place + toast nommé du poseur).
+- Gestes dans la vue [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) — pointerdown fond L299, capture au relâcher L371, drag groupé commitant via `commitGroupDrag` L506.
+- Persistance résiliente (`f76c280`) : « premier refus → arrêt », persistance partielle assumée (décision demandeur 2026-12-09 Q1a), éléments jamais persistés restaurés localement via `persisted` ([`selection.ts`](../../app/web/src/selection.ts) L94–104).
+
+---
+
+## [ ] Bloc 7 — Périphérie *(non visité)*
+
+- Tests serveur [`elements.test.ts`](../../app/server/tests/elements.test.ts) (360 l. : matrice TXT/SHP/LCK/INV-2/ELN-1/BRD-3, cycle image complet) ; tests purs [`selection.test.ts`](../../app/web/tests/selection.test.ts).
+- [`manual-tests.md`](../../app/docs/manual-tests.md) — gestes manuels E02 + preuve OKR-2 Passable ; [`README.md`](../../app/README.md) (env `PIXABAY_API_KEY`, notes d'architecture).
+- Styles [`styles.css`](../../app/web/src/styles.css) (+287 l. : éléments, marquee, sélecteurs F5/F6/F7/P6 corrigés).
+- Documents de revue dans `_bmad-output/` (rapports Quick Lens des deux commits, hors code applicatif).
diff --git a/_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md b/_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md
new file mode 100644
index 0000000..9ca3d0b
--- /dev/null
+++ b/_bmad-output/epic-refonte-ux-mira/tickets/story-les-surfaces-refondues-respirent-la-charte-design-md-tokens-plan.md
@@ -0,0 +1,113 @@
+---
+title: 'Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes)'
+type: feature
+ticket: '1'
+created: '2026-12-09'
+status: in-review
+baseline_revision: '92921a3'
+route: full
+route_source: auto
+risk: low
+review: quick
+review_source: pinned
+lenses_ran: []
+review_loop_iteration: 0
+context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/styles.css]
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** REQ-01, REQ-02, INV-1
+
+**Problem:** Les surfaces existantes de l'app sont habillées en couleurs Tailwind-slate hardcodées (topbar plate, cartes, barre d'actions) et le plan infini est rendu en pointillés — ni la charte DESIGN.md ni sa grille « fines lignes 1 px » ne sont appliquées. Ce socle visuel manque aux huit stories suivantes de l'épopée qui s'appuient sur des tokens CSS uniques et la primitive `pill-floating`.
+
+**Approach:** Traduire les jetons `{colors.*}` / `{typography.*}` (+ rounded/spacing/elevation) de DESIGN.md en variables CSS dans `:root`, recharter le chrome existant avec ces seules variables, poser la classe `.pill-floating` pour les pièces flottantes, et transformer le fond pointillé du canvas en grille de fines lignes 1 px peinture seule.
+
+## Boundaries & Constraints
+
+**Always:** INV-1 — Moteur gelé : coordonnées monde et zoom molette au pointeur 25–400 % rigoureusement intacts (gestes gelés PRD/E01) ; la grille suit zoom/pan par peinture uniquement, jamais par re-layout.
+
+**Never:** Ne pas toucher `app/web/src/viewport.ts`, le rendu GPU `.world`, les calculs `zoomAt`/clamp ni la logique drag/marquee — ce ticket est apparence pure ; ne pas rebâtir la forme du chrome (pilule titre top-left, tool-rail, drawer…) : stories S2–S9 de l'épopée ; ne pas câbler le thème sombre (story backlog `story-theme-sombre`) ; ne pas recharter la palette d'encre des éléments du board (`PALETTE` dans CanvasBoard.tsx — couleur de contenu, pas chrome).
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| REQ-01 | Auth, accueil et board rendus | Ouvrir l'app, se connecter, ouvrir un board | Toutes les couleurs/typos viennent des variables `:root` ; zéro valeur hex hardcodée hors du bloc `:root` dans styles.css | Aucun attendu — une valeur hors jeton est rejetée en revue comme dérive |
+| REQ-01 | Composants flottants rendus | Élément sélectionné (actionbar), toast d'erreur, compteur de sélection | Rayon `{rounded.xl}` 16 px et ombre douce `0 2px 12px rgba(26,27,30,.08)` homogènes via la primitive `.pill-floating`, surface blanche | Aucun attendu |
+| REQ-02 | Canvas rendu puis zoom/pan | Zoom molette 25 % / 100 % / 400 %, pan Espace/bouton central | Grille en fines lignes 1 px, maille ~28 px monde suivant le viewport, jamais de points ; épaisseur de ligne constante quel que soit le scale | Aucun attendu |
+| INV-1 | Gestes existants rejoués | Suite ZOM-1 / PAN-1 / marquee / drag des manual-tests.md | Comportement et tests inchangés (`npm test`, `npm run build` passent) | — |
+
+</frozen-after-approval>
+
+## Code Map
+
+- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- source des jetons : frontmatter `colors:` / `typography:` / `rounded:` / `spacing:`, composant `pill-floating`, section Elevation (ombre unique `0 2px 12px rgba(26,27,30,.08)`), Do's (« fines lignes 1 px »)
+- `app/web/src/styles.css` -- feuille actuelle : ~30 valeurs hardcodées slate (`#0f172a`, `#f1f5f9`, `#cbd5e1`…), `.canvas-container` en radial-gradient pointillé `#94a3b8` (~L168), chrome à recharter (`.topbar`, `.card`, `.element-actionbar`, `.toast`, `.selection-count`, `.swatch`, `.board-list`, `.tab`, `.primary`, inputs)
+- `app/web/src/views/CanvasBoard.tsx` -- L150–153 `applyViewport()` : peinture du fond (`backgroundSize = 28*scale px`, `backgroundPosition`) à préserver telle quelle ; commentaire « Fond pointillé » à réaligner. L16 `PALETTE` : encre d'éléments, hors périmètre chrome
+- `app/web/src/viewport.ts` -- GELÉ (INV-1), lecture seule
+- `app/docs/manual-tests.md` -- mentionne la « peinture du fond pointillé » (~L44) ; wording grille à aligner + check manuel grille 25/100/400 %
+- `app/package.json` -- scripts `test`, `build`, `typecheck` (à exécuter depuis `app/`)
+
+## Tasks & Acceptance
+
+**Execution:**
+- [x] `app/web/src/styles.css` -- ajouter le bloc `:root` reprenant fidèlement les jetons DESIGN.md (couleurs claires + variantes `-dark`, typo ui/ui-sm/greeting/board-title, rayons sm→full, espacements 1–6 + gutter-page, ombre pill), puis remplacer chaque couleur/typo hardcodée du chrome par ces variables -- REQ-01 : une seule source de vérité, diff revuable contre la charte
+- [x] `app/web/src/styles.css` -- poser `.pill-floating` (background `{colors.surface-base}`, border 1px `{colors.line}`, radius var radius-xl, ombre elevation pill, padding spacing-2/3) et l'appliquer aux pièces flottantes existantes (`.element-actionbar`, `.toast`, `.selection-count`) -- primitive attendue par S2–S9
+- [x] `app/web/src/styles.css` -- `.canvas-container` : fond blanc `{colors.surface-canvas}` + grille en deux couches `linear-gradient(... var(--color-grid-canvas) 1px, transparent 1px)` (stops de couleur fixes en px pour que l'épaisseur ne scale pas) ; conserver le pilotage JS de background-size/position inchangé -- REQ-02
+- [x] `app/web/src/views/CanvasBoard.tsx` -- réaligner les commentaires « pointillé » → « grille lignes 1 px » ; aucune logique touchée -- préserver INV-1 sans diff fonctionnel
+- [x] `app/docs/manual-tests.md` -- « fond pointillé » → « grille fines lignes 1 px », ajout du check visuel grille aux zooms 25/100/400 % -- preuve manuelle REQ-02
+
+**Acceptance Criteria:**
+- REQ-01: WHEN le CSS est inspecté, l'app shall ne contenir aucune valeur couleur ou typographie hardcodée hors des variables `:root` issues de DESIGN.md (grep hex = zéro hors bloc).
+- REQ-01: WHEN une pièce flottante se rend, l'app shall utiliser la primitive `.pill-floating` (rayon 16 px, ombre douce unique) plutôt qu'un style ad hoc.
+- REQ-02: WHILE zoom ou pan, la grille shall rester des lignes fines 1 px suivant zoom et décalage sans re-layout du document.
+
+## Implementation Notes
+
+<!-- Append-only during implementation. -->
+
+- 2026-12-09 — Implémenté directement (pas de sous-agent de codage disponible dans cette session) ; contexte `DESIGN.md` et `styles.css` chargés avant édition.
+- Jetons `-dark` définis dans `:root`, non consommés (story-theme-sombre). Typo : le body passe à `{typography.ui}` 14 px/1.45 — changement d'échelle assumé par la charte (« toute l'app »).
+- Toast : matrice gelée exigeant pilule blanche + rayon xl sur les trois pièces flottantes → habillage primitif commun ; la variante rouge plein DESIGN.md des refus est renvoyée à S9 (états) — tracé en commentaire CSS.
+- `.error` inline (auth/accueil) : texte danger seul, sans fond — aucun jeton de fond rouge doux n'existe dans la charte. `.primary:hover` slate supprimé (valeur hors jeton) ; pas de hover défini par DESIGN.md pour le bouton charbon.
+- Marquee : tint intérieur via `color-mix(in srgb, var(--color-primary) 16%, transparent)` — dérivé du jeton primary, aucune couleur inventée (cible desktop moderne, cf. breakpoints DESIGN.md).
+- Cartes aplaties (`.card`) : ombre retirée conformément à Elevation & Depth (« cartes aplaties »). Inputs passés au rayon `{rounded.sm}` 4 px.
+- Vérifs : `npm test` 51/51 ✔ (dont les 6 tests ZOM/PAN — INV-1), `npm run build` ✔, grep hex hors `:root` = zéro ✔.
+- Audit matrice I/O : ligne INV-1 couverte automatiquement (viewport.test.ts exécuté et passé) ; lignes REQ-01/REQ-02 sans harnais DOM/CSS dans ce projet — couvertes par le grep CLI de Verification + les checks manuels ajoutés à `app/docs/manual-tests.md` (sections « Grille canvas » et « Charte DESIGN.md »). Pas de test automatisé ajouté : créer un harnais CSS dépasserait le périmètre d'une story à risque low.
+
+## Plan Change Log
+
+<!-- Append-only; populated by step-04 review loops. -->
+
+## Review Triage Log
+
+<!-- Append-only; populated by step-04 on every review pass. -->
+
+## Design Notes
+
+- Nommage des variables : kebab-case calqué sur la charte — `--color-surface-base`, `--color-grid-canvas`, `--radius-xl`, `--spacing-2`, `--font-ui`, `--shadow-pill`… Les jetons `-dark` sont définis dans `:root` dès maintenant (ils font partie des tokens DESIGN.md) mais aucun sélecteur sombre ne les consomme : le basculement appartient à `story-theme-sombre`.
+- Grille 1 px non scalable : les color-stops des dégradés sont en pixels absolus (`var(--color-grid-canvas) 1px, transparent 1px`) alors que seul `background-size` scale via JS (28 × vp.scale). Exemple de rendu visé pour `.canvas-container` :
+
+```css
+background-color: var(--color-surface-canvas);
+background-image:
+  linear-gradient(to right, var(--color-grid-canvas) 1px, transparent 1px),
+  linear-gradient(to bottom, var(--color-grid-canvas) 1px, transparent 1px);
+```
+
+- Rechartage en place : seules les valeurs changent (couleur de surface → blanc Miro, filets → `{colors.line}`, accent sombre slate → `{colors.primary}`/ink), jamais la structure ni le layout — les formes nouvelles viennent de S2–S9.
+- L'ombre de pill est extraite en variable (`--shadow-pill`) pour que la primitive et toute future chrome partagent exactement l'élévation DESIGN.md (cartes/templates restent aplatis).
+
+## Verification
+
+**Commands:**
+- `cd app && npm test` -- expected : tous les tests viewport/serveur passent, gestes inchangés (INV-1)
+- `cd app && npm run build` -- expected : typecheck + build web sans erreur
+- `awk '/:root/{r=1} /^}/{if(r)r++} r<=1 && /#[0-9a-fA-F]{3,8}/ {print FNR": "$0}' app/web/src/styles.css | head` -- expected : aucune sortie (zéro hex hors bloc `:root`)
+
+**Manual checks (if no CLI):**
+- Ouvrir un board existant puis auth/accueil : chrome re-charté blanc chaud Miro-like, aucune teinte slate résiduelle.
+- Zoom molette 25 % / 100 % / 400 % et pan Espace : grille en fines lignes 1 px suivant le viewport, épaisseur constante, aucun pointillé ; gestes ZOM-1/PAN-1 de `app/docs/manual-tests.md` rigoureusement inchangés.
\ No newline at end of file
```

---

Rapporte les exigences, invariants, vérifications de mesure d'OKR ou critères d'acceptation héritités non satisfaits (en citant les IDs tracés quand ils existent), les règles violées et les bugs. Chaque constat : l'emplacement, ce qui ne va pas, et la preuve vérifiée contre le code environnant. En sortie une seule liste Markdown de constats — sans sévérité, priorité ni classement.

Revue par inspection seulement. Ne modifie aucun code, ne lance aucun build ou test, n'invoque aucune porte qualité. N'invoque aucun skill et ne spawn pas de sous-agents à ton tour — tu es le reviewer. Rends tes constats en texte dans ton message final ; ne les route pas via un outil de rapport de constats que l'hôte pourrait offrir.
