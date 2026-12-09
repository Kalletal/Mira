# Prompt relecteur — Quick lens (story 2, epic-refonte-ux-mira)

> Session autonome : ce prompt se passe dans une session séparée (idéalement un autre LLM),
> sans contexte partagé. Tous les fichiers référencés sont inclus en dessous ; aucune lecture
> de fichier n'est nécessaire. Colle l'intégralité du bloc ci-dessous au relecteur, puis
> rapporte sa réponse telle quelle à la session bmad-build d'origine.
>
> **Instruction du relecteur (lentille Quick, verbatim — les chemins cités correspondent aux
> sections « FICHIER — » et « DIFF SOUS REVUE » de ce document) :**
>
> Read the plan below (§ FICHIER — plan …-plan.md) — the plan holding the acceptance criteria and
> intent — and the files its frontmatter `context:` lists (sections § FICHIER : EXPERIENCE.md,
> DESIGN.md, App.tsx, HomeView.tsx ; complétés par NavDrawer.tsx, CanvasBoard.tsx, api.ts et
> manual-tests.md touchés par le diff). Agent instruction files (AGENTS.md, CLAUDE.md) were checked
> at the repository root and in every touched directory: none exist. Then read the unified diff at
> § DIFF SOUS REVUE — it is the change under review.
>
> Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria
> (citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes
> wrong, and evidence checked against the surrounding code. Output a Markdown list of findings only
> — no severity, priority, or ranking.
>
> Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates. Do
> not invoke any skill, and do not spawn subagents of your own — you are the reviewer.

---

## FICHIER — plan (story-le-drawer-…-plan.md)
```markdown
---
title: 'Le drawer de navigation latéral relie accueil, board et compte comme Miro'
type: feature
ticket: '2'
created: '2026-12-09'
status: in-review
baseline_revision: '7a3ef87'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md, _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/App.tsx, app/web/src/views/HomeView.tsx]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-03, REQ-04

**Problem:** L'app n'a aucune navigation arrière Miro-like : le board ne se quitte que par « ← Mes boards » (retiré en story 3), l'accueil n'expose ni menu latéral ni compte, et depuis un board on ne peut pas déconnecter. Une fois la flèche retirée (S3), il faudra bien un ☰/drawer pour relier accueil, board et compte.

**Approach:** Un composant drawer partagé de 280 px (`surface-page`, par-dessus le contenu sans réduire le canvas) monté sur les deux surfaces : déclenché par ☰ dans la topbar du board ou le burger de l'accueil ; il porte Accueil · Mes tableaux · Rechercher (icônes outline, pas de Favoris/Parcourir/Espaces), un « + » créant directement un tableau vierge nommé « Tableau sans titre », et le compte utilisateur ancré en bas avec menu Profil (grisée « bientôt ») · Se déconnecter réutilisant le flux d'auth existant. Décisions demandeur 2026-12-09 : nom par défaut fixe pour « + » ; champ de recherche minimal pré-posé sur l'accueil dès cette story pour que « Rechercher focuse la recherche » soit vérifiable (filtrage et `/` restent à S8) ; Profil grisée « bientôt » selon la doctrine des entrées réservées.

## Boundaries & Constraints

**Always:** Aucun invariant lie cette story (les refus nommés INV-2 hors périmètre) ; toute couleur/typo du drawer puise dans les variables `:root` de S1 (REQ-01 épopée : surfaces refondues = jetons DESIGN.md uniquement) ; le flux d'authentification existant est réutilisé tel quel (`api.logout()` + retour AuthView), pas redessiné.

**Never:** Ne pas toucher canvas, viewport.ts, gestes ni logique E02 (INV-1 épopée) ; ne pas retirer « ← Mes boards » (c'est la story 3 / REQ-05) ; ne pas câbler les entrées Favoris/Parcourir/Espaces, outils IA ni Marketplace (non-goal v1 acté 2026-12-08) ; ne pas implémenter le filtrage des tableaux, les résultats de recherche ni le raccourci `/` (story 8 / REQ-19) — seule la pose du champ minimal et sa focalisation sont couvertes ici ; ne pas rebâtir la pilule titre top-left ni la tool-rail (stories 3/4).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-03 | Drawer ouvert depuis le board | ☰ activé dans la topbar du board | Drawer 280 px superposé au contenu (canvas non réduit), fond `{colors.surface-page}`, focus visible à l'intérieur | Aucun attendu |
| REQ-03 | Drawer ouvert depuis l'accueil | Burger activé sur l'accueil | Idem ci-dessus | Aucun attendu |
| REQ-03 | Fermeture Échap | Drawer ouvert, touche Échap | Drawer fermé, focus rendu à l'élément d'ouverture (☰/burger) | Aucun attendu |
| REQ-03 | Fermeture clic-hors | Drawer ouvert, clic hors du panneau sur le contenu | Drawer fermé sans autre effet (aucune navigation ni sélection déclenchée) | Aucun attendu |
| REQ-04 | Rendu des entrées v1 | Drawer rendu | Accueil · Mes tableaux · Rechercher avec icônes outline — uniquement celles-là ; compte utilisateur ancré en bas ouvrant le menu Profil (grisée « bientôt », inerte) · Se déconnecter | Aucun attendu |
| REQ-04 | Navigation par entrée | Clic sur une entrée du drawer | « Mes tableaux » et « Accueil » ouvre la surface accueil (liste des récents) ; « Rechercher » = accueil avec le champ de recherche minimal focussé (filtrage/`/` hors périmètre, S8) | Échec API de liste : l'accueil existant affiche déjà son erreur, non régénérée ici |
| REQ-04 | Déconnexion | Menu compte → Se déconnecter | Session fermée (`api.logout()`), écran d'authentification existant affiché ; reconnexion possible ensuite | Repli identique à l'existant : logout best-effort puis retour AuthView |
| REQ-04 | Nouveau tableau | Clic « + » en haut du drawer | Tableau vierge créé (action E01, `api.createBoard`, nom fixe « Tableau sans titre ») et ouvert (`#/board/…`) ; échec serveur : refus nommé visible, pas de navigation |

</frozen-after-approval>

## Code Map

- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- L145 (drawer chevauche sans réduire le canvas), L165 « Panneau latéral » : 280 px, fond `surface-page`, logo + bouton « + » charbon rond en haut, entrées outline, compte ancré bas
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` -- L32 : ☰ dans la pilule du board / burger accueil ; Échap + clic-hors ferment ; compte → Profil · Se déconnecter
- `app/web/src/App.tsx` -- session (`api.me()`), routage hash, `onLogout` inline pour HomeView (L46–50) à extraire/partager avec le board ; rendu AuthView/HomeView/CanvasBoard
- `app/web/src/views/HomeView.tsx` -- topbar L51–56 (« Mes boards » + pseudo + Se déconnecter) : le burger s'y ajoute ; création via `api.createBoard(name)` → hash `#/board/<id>` (L43) ; champ recherche absent avant S8
- `app/web/src/views/CanvasBoard.tsx` -- topbar `.topbar.topbar-e02` L627–629 (« ← Mes boards » + nom) : ☰ s'y ajoute en tête ; props `boardId/pseudo/onBack` ; ne pas toucher au reste (canvas/gestes E01/E02 gelés)
- `app/web/src/api.ts` -- `me()` L89, `createBoard(name)` L102, `logout` dans l'objet api — aucune modification serveur attendue ; POST /api/boards exige un nom non vide (app/server/app.ts L215–232) d'où OQ-1
- `app/web/src/styles.css` -- jetons S1 en `:root` à consommer exclusivement ; patterns existants réutilisables (`.pill-floating`, hover sunken, overlay `.canvas-page`)

## Tasks & Acceptance

**Execution:**
- [ ] `app/web/src/components/NavDrawer.tsx` -- nouveau composant drawer : overlay + panneau 280 px, état ouvert piloté par le parent, Échap → onClose avec restitution du focus au déclencheur (réf. stockée à l'ouverture), clic sur la couche hors-panel → fermeture sans effet ; entrées Accueil/Mes tableaux/Rechercher en icônes outline SVG inline (aucune dépendance d'icône ajoutée), « + » charbon rond créant « Tableau sans titre » puis ouvrant le board, compte pseudo ancré bas ouvrant le menu Profil (grisée « bientôt », inerte) · Se déconnecter -- REQ-03/REQ-04
- [ ] `app/web/src/App.tsx` -- extraire le handler de logout existant en variable partagée et le passer à HomeView ET CanvasBoard (même fonction : `api.logout()` best-effort puis `setPseudo(null)`) -- réutiliser le flux auth sans le redessiner
- [ ] `app/web/src/views/HomeView.tsx` -- burger ☰ en tête de topbar ouvrant NavDrawer ; câblage des entrées (Accueil/Mes tableaux → accueil, Rechercher → champ recherche) ; pose du champ de recherche minimal au-dessus de la liste (`placeholder « Rechercher un tableau »`, ref exposée pour le focus — aucun filtrage, S8) ; « Se déconnecter » de la topbar existante conservé tel quel (pas de régression accueil)
- [ ] `app/web/src/views/CanvasBoard.tsx` -- bouton ☰ en tête de la topbar e02 ouvrant le NavDrawer partagé, câblage des entrées (navigation = hash uniquement) ; logique canvas/gestes non touchée
- [ ] `app/web/src/styles.css` -- styles `.nav-drawer*` exclusivement en variables `:root` S1 : panneau 280 px fond `--color-surface-page`, couche overlay, entrées avec hover doux `--color-surface-sunken`, « + » charbon rond (`--color-ink`, radius full), menu compte -- REQ-01 épopée
- [ ] `app/docs/manual-tests.md` -- section « Drawer de navigation » reprenant la table de vérification de la story (ouverture des deux surfaces, Échap/clic-hors + focus rendu, trois entrées, déconnexion + reconnexion, bouton « + »)

**Acceptance Criteria:**
- REQ-03: WHEN le drawer est ouvert depuis l'une ou l'autre surface et que l'utilisateur appuie sur Échap ou clique hors du panneau, l'app shall fermer le drawer et rendre le focus au déclencheur, sans réduire le canvas.
- REQ-04: WHEN l'utilisateur choisit Se déconnecter dans le menu compte du drawer, l'app shall terminer la session via le flux existant et afficher AuthView ; une reconnexion ultérieure must fonctionner.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

- Drawer auto-porté par chaque surface (composant unique `NavDrawer` monté deux fois) plutôt que porté par App : le déclencheur vit dans la topbar de chaque vue et le focus doit revenir à cet élément précis ; App ne fournit que le handler logout partagé.
- « Mes tableaux » pointe vers l'accueil existant (assumption story, tant que S8 ne sépare pas) — les deux entrées Accueil/Mes tableaux naviguent donc au même endroit en v1, chacune conservée comme entrée distincte pour la cible Miro.
- Icônes : SVG outline inline 20 px (`stroke: currentColor`) dessinés à la main dans NavDrawer (accueil = maison, tableaux = grille, rechercher = loupe) ; aucune librairie ajoutée — cohérent avec les glyphes texte actuels et la charte « icônes fines monochromes ».
- Logo drawer : le mot de marque textuel existant (« Whiteboard planning ») en attendant `story-renommage-mira` du backlog ; pas d'invention de logo.

## Verification

**Commands:**
- `cd app && npm test` -- expected : 51/51, gestes et serveur inchangés
- `cd app && npm run build` -- expected : typecheck + build web sans erreur

**Manual checks (if no CLI):**
- Section « Drawer de navigation » de `app/docs/manual-tests.md` jouée depuis les deux surfaces : ouverture ☰/burger, Échap et clic-hors avec focus rendu au déclencheur, trois entrées dont Rechercher focuse la recherche de l'accueil, menu compte → déconnexion puis reconnexion, « + » crée et ouvre un tableau vierge.```

## FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
```
---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-09
---

## Foundation

Web applicatif **desktop/laptop d'abord** (session unique par onglet, hash-routes existantes conservées : `#/`, `#/board/{id}`). L'identité visuelle vit dans [`DESIGN.md`](./DESIGN.md) — tokens `{colors.*}`, `{typography.*}`, pilules flottantes `pill-floating` ; cette spine ne redéfinit que le comportemental. Aucune système de composants externe aujourd'hui (CSS maison, React 19) : les spec visuelles de DESIGN.md.Components sont la cible à atteindre, l'existant E02 est la base à rechromer, pas à réécrire (le moteur canvas GPU — `.world` transformée, coordonnées monde, zoom molette au pointeur 25–400 % — est gelé et inchangé).

Exclusions produit assumées, héritées du PRD et confirmées par le demandeur : **aucun outil IA** (pas de « Par quoi on commence ? », pas de questions en langage naturel dans la recherche, pas de Sidekicks), **ni Marketplace/intégrations tiers**, ni médias vidéo/audios. Toute surface qui tenterait ces contours est hors contrat.

## Information Architecture

```
Auth (connexion / inscription — comptes maison pseudo+mot de passe)
  └─ Accueil  #/            ← titre d'accueil, recherche, « Commencer de zéro », tableaux récents
       ├─ [drawer] Panneau latéral   (Accueil · Favoris* · Rechercher* · compte → menu profil → déconnexion)
       └─ Board    #/board/{id}      ← canvas plein cadre + chrome flottant
```

| Surface | Atteinte depuis | Rôle |
|---|---|---|
| Auth — Connexion / Inscription | Ouverture sans session ; sortie du menu profil | Une carte centrée sur `{colors.surface-page}`, tab Connexion/Inscription, messages d'erreur explicites (ACC-3 : jamais détailler un échec de connexion) |
| Accueil | Après auth ; « Accueil » dans le drawer | Salutation serif `{typography.greeting}` (« Belle soirée, {pseudo} ») · recherche (voir Voice below — pas de question IA) · carrousel « Commencer de zéro » · tableau « Revenir aux éléments récents » avec bascule liste/tuiles, colonnes Nom (+ Modifié par), Dernière ouvert |
| Drawer panneau latéral | ☰ dans la pilule du board ; burger accueil | 280 px en drawer au-dessus du contenu (ferme Échap/clic-hors) : entrées nav + compte en bas → menu **Profil** · **Se déconnecter**. *Entrées « Favoris », « Parcourir », « Espaces » de la capture Miro écartées : v1 = Accueil / Mes tableaux / Rechercher (minimalisme confirmé par le demandeur, 2026-12-08) — l'équipe de 20 n'a pas besoin d'espaces imbriqués* |
| Board — canvas + chrome | Ligne du tableau récents ; lien direct | Voir la section dédiée ci-dessous |

Le menu « ⋮ » de la pilule du board ouvre le contexte tableau, calqué sur la capture `imports/menu-tableau-preferences-undo-reference.png` mais élagué au périmètre : **Renommer** (édition inline du nom), **Préférences** (thème **Clair / Sombre**, grille visible/cachée, densité) ; hors périmètre v1 : états, écrans interactifs, attribution de statut. Undo/Rétablir restent visibles ici ET en bas de tool-rail avec leurs raccourcis (`Ctrl+Z` / `Ctrl+Y`) — portés par E04 (voir Interaction Primitives).

Les **templates proposés** (carrousel « Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set) : première carte « Créer un tableau vierge », puis des templates internes dont **« Grille hebdomadaire »** en tête — pré-assemblés en éléments simples sur le canvas, sans aucun format structuré (maximum conforme au PRD). Le premier lot exact s'affine au ticketing.

## Voice and Tone

Microcopy française, verbes concrets, zéro exclamation decorative. Le ton Miro (« Par quoi on commence ? ») est séduisant mais glisse vers l'IA : Mira reste factual et chaleureux sobrement.

| À faire | À éviter |
|---|---|
| « Belle soirée, Gilles » (salutation serif, seule exception lyrique) | « Bien ouais, on retourne travailler ! 🚀 » |
| Refus verrou : « Élément protégé par Cédric — modification refusée » (INV-2 : le poseur est nommé, tel quel depuis E02) | « Action impossible » sans sujet ni auteur |
| « Tableau introuvable. ← Retour à mes tableaux » | Écran 404 technique / vue bloquée |
| Recherche : placeholder « Rechercher un tableau » — tableaux seuls en v1, comme le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959)) ; membres = @mentions E03 | « Rechercher ou poser une question » (contour IA, exclu) |
| Toast réseau : « Position restaurée — la modification n'a pas abouti. » | Silencieux par échec (ELN-1 l'interdit déjà côté code) |

## Component Patterns

Comportements ; le visuel vit dans `DESIGN.md.Components`. Inventaire du chrome, dérivé des captures du demandeur avec les exclusions notées :

| Composant | Emplacement | Règles de comportement |
|---|---|---|
| Pilule titre board | top-left flottante | ☰ ouvre le drawer · nom = édition inline au clic (Entrée valide, Échap annule ; PATCH serveur) · badge « Interne » non cliquable · ⋮ → menu contexte tableau ci-dessus. Le bouton « ← Mes boards » quitte la pilule : la navigation arrière passe par ☰/drawer et le logo (comme Miro), plus de flèche texte |
| Tool-rail gauche | flottante, bord gauche | Haut→bas, segments séparés par filet : **① Sélection** (V — outil par défaut permanent) · **② Modèles/templates** (popover léger ; v1 acté — « tableau vierge » en première carte puis templates internes dont « Grille hebdomadaire », voir Information Architecture) · **③ Texte** (T) · **④ Formes et lignes** (popover rectangle / ellipse / losange — périmètre E02 ; flèches et lignes = candidate ultérieure, hors v1) · **⑤ Cadre** — regroupe visuellement des éléments : cadre délimité + titre court, regroupement simple non imbriqué en v1 (profondeur d'implémentation à fixer au ticketing) · **⑥ Image (autocollant)** → panneau recherche images libres de droits · **⑦ Commentaire** (E03 — réservé grisé « bientôt » tant qu'E03 n'est pas livré). Segment bas séparé : **Undo / Redo** — visibles mais grisés « bientôt (E04) » jusqu'à la livraison de l'historique, puis actifs. *Exclus définitivement : Formats et flux IA, stylo/pen, emojis & gif, médias, intégrations.* |
| Outils persistants | global board | Contrairement à l'existant (outil consommé au 1er clic), un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le geste Miro. Clic suivant = poser un autre élément du même type |
| Barre d'actions contextuelle | ancrée près de l'élément sélectionné | Apparaît au-dessus de la sélection (sous si near-edge) : swatches palette encre+6, verrouiller / protéger (nom du poseur affiché), supprimer. Se replie sur une pastille « ⋯ » si écran étroit. Multi-sélection (actée) : mêmes actions appliquées au groupe — couleur, verrou, suppression |
| Contrôles zoom | bottom-right flottante | − · % cliquable (menu : 25/50/100/200/400) · + · ajuster-au-contenu et « zoom sur la sélection ». Molette = zoom au pointeur (gelé E01, inchangé) |
| Panneau recherche images | drawer droit 320 px | Comportement IMG-1 conservé (requête → grille Pixabay → clic posage) ; améliorations : posage **au clic dans le panneau** conservé mais l'image arrive au centre du viewport visible avec jitter (existant, OK) ; ajout depuis URL écarté (upload hors périmètre PRD) |
| Toasts refus/erreur | bas-canvas centré | Refus INV-2 et ELN-1 affichés tels quels, nommant le poseur ; variante danger `DESIGN.md`. Jamais d'échec muet (déjà garanti côté code E02 — conservé) |

## State Patterns

| État | Surface | Traitement |
|---|---|---|
| Chargement accueil / board | global | Skeletons sobres aux couleurs `{colors.surface-sunken}` (lignes du tableau, pilule+tool-rail en gris) — jamais de spinner centré seul ; le canvas charge vide puis peuplé |
| Accueil sans board | Accueil | Écran vide serif : « Rien pour l'instant. » + une seule action « Créer un tableau vierge ». Pas d'illustration bruyante |
| Board 404 / supprimé (BRD-2) | Board | Carte propre « Tableau introuvable » + retour accueil — conservé de l'existant, re-charté |
| Éléments en cours de chargement | Canvas | Le chrome (pilule, rail, zoom) est **immédiatement interactif** ; le canvas affiche la grille puis les éléments — aucun état bloqué |
| Refus serveur (INV-1b/INV-2, ELN-1) | Toast + rollback | Message nommé → l'élément revient visuellement à son état serveur (existant E02 : conservé tel quel, c'est un acquis de parité) |
| Hors-ligne / réseau coupé | global | Bandeau pilule haut-centre ambre `{colors.badge-soft-bg}` « Hors connexion — vos actions reprendront au retour » ; le canvas reste navigable (pan/zoom sont locaux) |
| Verrous | Élément + barre contexte | Badge cadenas `lock-simple` / bouclier `lock-protected` sur l'élément ; drag ou double-clic refusé → toast nommé ; la sélection reste toujours autorisée (matrice E02, inchangée) |
| Édition en cours (futur E03) | Élément | Anneau `{colors.primary}` + curseur/nom de l'éditeur (INV-1a/b) — la spine réserve le emplacement visuel dès maintenant pour que E03 se greffe sans refonte |

## Interaction Primitives

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Renégociation demandeur 2026-12-09 : le drag gauche sur le fond quitte le pan pour tracer la box de sélection — parité Miro d'origine. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris — gestes principaux de navigation depuis la renégociation 2026-12-09. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — livrée (story `backlog/story-multi-selection-canvas`, implémentée + testée, validation demandeur en attente) : clic gauche + glisse sur le fond trace une box de sélection contour bleu foncé / intérieur bleu clair qui capture tout élément traversé ou contenu dans le rectangle ; la box remplace la sélection au relâcher (parité Miro), `Maj+clic` ajoute/retire un à un ; drag groupé des éléments sélectionnés — les verrous restent en place avec toast nommé. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable).
- **Redimensionnement** — acté par le demandeur (2026-12-08) : poignées aux coins de la sélection ; texte auto-largeur conservé, formes/images redimensionnables par glisse de coin ; Alt = proportions verrouillées. *Même renégociation de scope au ticketing.*
- **Undo / Redo** — portage acté par le demandeur (2026-12-08) : c'est **E04, Historique & restauration**, qui porte l'implémentation. D'ici là, boutons rail/menu ⋮ et raccourcis `Ctrl+Z`/`Ctrl+Y` affichés grisés « bientôt » ; une fois E04 livré, le geste se comporte comme celui de Miro.
- **Raccourcis clavier board** : V sélection · T texte · R rectangle / O ellipse / D losange · Suppr suppression (existant) · Échap = désarme outil, ferme panneaux, désélectionne (ordre décroissant comme Miro) · `Ctrl+A` tout sélectionner.
- **Tactile/multitouch** : écarté — confirmé non nécessaire par le demandeur (2026-12-08) ; l'équipe travaille sur poste. Le code actuel ignore le multi-pointeur par design, on le laisse ainsi.

**Clavier global :** `/` focuse le champ de recherche de l'accueil, Entrée ouvre le premier résultat (pas de palette/commande en v1) ; Tab suit l'ordre de lecture partout.

## Accessibility Floor

Comportemental (contraste et tokens vivent dans DESIGN.md) : cible **WCAG 2.2 AA** sur chrome et contrôles — atteignable avec les tokens actuels `{colors.ink}`/`{colors.primary}` ; la grille canvas et le jaune badge restent sous contrôle de ratio car non porteurs d'information seule (le verrou protégé est aussi nommé textuellement dans sa barre/toast). Focus visible `{colors.primary}` partout, y compris sur éléments du canvas — le Tab-y focus un élément revient à le sélectionner (v1). Toasts et refus en `aria-live=polite` (déjà le cas zoom/lock en E02 — étendu aux confirmations). Rôles `toolbar` conservés ; menus ⋮ = popovers fermés par Échap avec restitution du focus.

## Responsive & Platform

| Breakpoint | Comportement chrome |
|---|---|
| ≥ 1280 px | Chrome complet : drawer accessible, tool-rail étiquetée au hover (tooltips), barre contextuelle complète |
| 1024–1279 px | Tool-rail icônes seules resserrées ; panneau image en overlay plein écran plutôt que colonne |
| < 1024 px | Non vise — Mira est un outil poste de travail (tactile écarté, décision demandeur) ; en dessous, simple dégradation consultative sans garantie |

## Inspiration & Anti-patterns

- **Lifté de Miro (références du demandeur) :** le chrome flottant plein cadre ; pilule titre top-left + tool-rail gauche + zoom bottom-right ; drawer latéral avec compte en bas ; accueil salutation-serif + carrousel templates + tableau des récents ; outils persistants jusqu'Échap ; undo/redo au bas du rail et via `Ctrl+Z/Y`.
- **Conservé de l'existant E01/E02 (acquis, ne pas régresser) :** zoom molette au pointeur 25–400 %, fond pointillé/grille qui suit le viewport, double-clic → texte ici, refus nommés INV-1/INV-2 avec rollback visuel ELN-1, jamais de vue bloquée.
- **Rejeté — IA sous quelque forme que ce soit** (question en langage naturel, generateurs, sidekick) : hors périmètre PRD et exclusion explicite du demandeur ; la recherche ne reste que tableaux/membres.
- **Rejeté — Marketplace, intégrations tierces, médias vidéo/audio** : idem (hors-périmètre PRD).
- **Rejeté — structures natives lourdes** (Tables, Timeline/Gantt gérés comme objets) : le PRD exclut les formats structurés ; la grille hebdo reste dessinée à main nue sur canvas libre `[NOTE]` un template « Grille hebdomadaire » pré-assemblé en éléments est le maximum autorisé sans renégociation.

## Key Flows

### Flow 1 — La semaine ordinaire (UJ-A du PRD, protagonistes : Cédric le manager puis l'équipe)

1. Cédric ouvre Mira ; accueil : « Belle soirée, Cédric », tableau « Revenir aux éléments récents » en tête avec *Daily DEP*.
2. Il clique la ligne — chrome flottant apparaît sur canvas vierge ; il arme Formes → rectangle et trace au clic-glissé les colonnes Lundi→Vendredi de sa grid (drag-to-size), puis ajuste un bloc d'un drag de poignée.
3. Il double-clique le fond : un curseur texte surgit, il tape « CÉDRIC », choisit sa couleur d'encre dans la barre contextuelle ancrée au-dessus du bloc, arme le bouclier → **protégé** sur les blocs figés.
4. Pendant ce temps, Sam arme Texte (T) et pose ses missions colorées sur sa ligne ; l'outil reste armé, elle enchaîne les posages sans re-cliquer l'icône — comme chez Miro.
5. **Climax :** la grid entière de la semaine est posée : Cédric zoome à 25 % avec la molette au pointeur pour lire tout le département d'un coup (zoom widget affichant « 25 % »), ajuste un bloc mal placé d'un drag, `Ctrl+Z` annule un mot mal frappé. Personne n'a ouvert Miro ; chaque geste quotidien est le geste attendu.

Défaillance : Sam tente de déplacer un bloc protégé → toast « Élément protégé par Cédric — modification refusée », le bloc reste intact (INV-2) ; réseau coupé pendant son drag → retour visuel à la position serveur + toast (ELN-1).

### Flow 2 — Le rattrapage (UJ-C du PRD, protagoniste : Sam après une fausse manœuvre) `[surface E04 — conçue maintenant, livrée plus tard]`

1. Sam sélectionne trop d'éléments et supprime par erreur plusieurs blocs.
2. Menu ⋮ de la pilule → **Historique** (emplacement réservé dès v1 du menu, entrée désactivée « bientôt »).
3. `[E04]` Il choisit la version d'avant dans le temps-ligne des versions, restaure ; les verrous protégés de Cédric reviennent intacts (INV-2), son propre travail d'heures est conservé tant que la version choisie le contient.
4. **Climax :** en quelques clics, le board redevient celui d'avant l'accident — c'est ce filet qui autorise « tout le monde peut supprimer » (PRD).

### Flow 3 — L'atelier d'équipe (UJ-B) `[surface E06/E03 — greffe réservée]`

Pendant un point, on arme Commentaire/vote depuis la tool-rail (entrées « bientôt » → actives en E03/E06) ; les curseurs et avatars des éditeurs apparaissent sur le canvas sans qu'aucune autre surface n'ait à être refondue — l'emplacement visuel est réservé dès maintenant dans State Patterns.

---
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*```

## FICHIER — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
```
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

## FICHIER — app/web/src/App.tsx
```
import { useEffect, useState } from 'react';
import { api } from './api';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { CanvasBoard } from './views/CanvasBoard';

const BOARD_ROUTE = /^#\/board\/(.+)$/;

export function App() {
  const [pseudo, setPseudo] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    // Persistance de session au rechargement (cookie httpOnly).
    api
      .me()
      .then((user) => setPseudo(user?.pseudo ?? null))
      .catch(() => setPseudo(null))
      .finally(() => setReady(true));
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (!ready) {
    return <div className="screen centered">Chargement…</div>;
  }

  // Handler de logout partagé (story S2) : même flux pour HomeView ET CanvasBoard —
  // api.logout() best-effort puis retour à AuthView, jamais redessiné.
  const handleLogout = async () => {
    await api.logout().catch(() => undefined);
    setPseudo(null);
  };

  const boardMatch = BOARD_ROUTE.exec(hash);

  if (!pseudo) {
    return (
      <AuthView
        onAuthenticated={(p) => {
          // ACC-1/ACC-2 : après authentification on atterrit sur l'accueil boards ;
          // un éventuel hash #/board/… hérité de l'URL ne doit pas en détourner la navigation.
          if (window.location.hash) window.location.hash = '';
          setPseudo(p);
        }}
      />
    );
  }

  if (boardMatch) {
    const boardId = decodeURIComponent(boardMatch[1]);
    return (
      <CanvasBoard
        key={boardId}
        boardId={boardId}
        pseudo={pseudo}
        onBack={() => { window.location.hash = ''; }}
        onLogout={handleLogout}
      />
    );
  }

  return <HomeView pseudo={pseudo} onLogout={handleLogout} />;
}```

## FICHIER — app/web/src/views/HomeView.tsx
```
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, type Board } from '../api';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';

interface Props {
  pseudo: string;
  onLogout: () => void | Promise<void>;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Accueil « mes boards » — liste persistée, création d'un board à partir du vide (BRD-1, BRD-2). */
export function HomeView({ pseudo, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  // S2 : burger ☰ ouvrant le drawer partagé ; champ de recherche minimal (filtrage/`/` → S8).
  const [drawerOpen, setDrawerOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
      searchRef.current?.focus();
    }
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      // BRD-1 : refus côté client, confirmé par le serveur.
      setError('Le nom du board est requis.');
      return;
    }
    try {
      const board = await api.createBoard(name.trim());
      setName('');
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  return (
    <div className="screen">
      <header className="topbar">
        <button
          type="button"
          aria-label="Ouvrir la navigation"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          ☰
        </button>
        <strong>Mes boards</strong>
        <span className="muted">{pseudo}</span>
        <button type="button" onClick={() => void onLogout()}>Se déconnecter</button>
      </header>

      <main className="home-main">
        <form className="new-board" onSubmit={onCreate}>
          <input placeholder="Nom du nouveau board" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="primary" type="submit">Nouveau board</button>
        </form>

        {/* BRD-1 : un nom vide ou un échec API doivent être visibles, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* S2 : pose du champ minimal au-dessus de la liste — aucun filtrage (S8). */}
        <input
          ref={searchRef}
          type="search"
          placeholder="Rechercher un tableau"
          aria-label="Rechercher un tableau"
        />

        {loadError && <p className="error">{loadError}</p>}
        {boards === null && !loadError && <p className="muted">Chargement…</p>}
        {boards !== null && boards.length === 0 && (
          <p className="empty muted">Aucun board pour l&apos;instant. Créez le premier ci-dessus — il démarrera strictement vide.</p>
        )}

        <ul className="board-list">
          {(boards ?? []).map((board) => (
            <li key={board.id}>
              <a href={`#/board/${encodeURIComponent(board.id)}`}>{board.name}</a>
              <span className="muted">{formatDate(board.createdAt)}</span>
            </li>
          ))}
        </ul>
      </main>

      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ minimal ci-dessus. */}
      <NavDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
      />
    </div>
  );
}```

## FICHIER — app/web/src/components/NavDrawer.tsx
```
import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';

/** Clé sessionStorage : « Rechercher » depuis le board demande le focus du champ recherche de l'accueil. */
export const FOCUS_SEARCH_SESSION_KEY = 'mira:focus-search';

/** Nom par défaut fixe des tableaux créés via « + » (décision demandeur 2026-12-09). */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

interface Props {
  /** État ouvert piloté par le parent — un NavDrawer est monté par surface (accueil et board). */
  open: boolean;
  onClose: () => void;
  pseudo: string | null;
  onLogout: () => void | Promise<void>;
  /** Entrée « Rechercher » — l'accueil focuse son champ minimal ; défaut : accueil avec demande de focus. */
  onSearch?: () => void;
}

/** Icônes outline 20 px dessinées à la main (aucune librairie d'icônes ajoutée — Design Notes du plan). */
function IconHome() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V21h13V9.5" />
    </svg>
  );
}

function IconBoards() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
  );
}

function IconUser() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c1.2-3.2 3.9-4.5 7-4.5s5.8 1.3 7 4.5" />
    </svg>
  );
}

/** Navigation accueil par défaut : hash vide en v1 (« Mes tableaux » et « Accueil » pointent au même endroit). */
function goHome() {
  if (window.location.hash) window.location.hash = '';
}

/** « Rechercher » depuis le board : retour à l'accueil avec demande de focus du champ recherche. */
export function goHomeRequestingSearch() {
  window.sessionStorage.setItem(FOCUS_SEARCH_SESSION_KEY, '1');
  if (window.location.hash) window.location.hash = '';
}

/**
 * REQ-03/REQ-04 — drawer de navigation latéral partagé de 280 px, monté sur les deux surfaces.
 * Il chevauche le contenu sans réduire le canvas (DESIGN.md Layout & Spacing) ; Échap et clic-hors
 * ferment avec restitution du focus au déclencheur ; compte utilisateur ancré en bas.
 */
export function NavDrawer({ open, onClose, pseudo, onLogout, onSearch }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  /** Élément à l'origine de l'ouverture (☰/burger) — focus rendu ici aux fermetures. */
  const triggerRef = useRef<HTMLElement | null>(null);
  /** Garde de transition : capture/focus initiaux uniquement au false→true, jamais sur un
   *  simple ré-execute d'effet (identité de onClose volatile côté parent). */
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      // Capturé avant que le focus ne rejoigne le panneau : c'est encore le déclencheur.
      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setError(null);
      setMenuOpen(false);
      panelRef.current?.focus();
    }

    const closeAndRestoreFocus = () => {
      onClose();
      // Le déclencheur reste monté côté parent ; s'il a démonté (navigation), focus() est inerte.
      triggerRef.current?.focus();
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        // Phase capture + stopPropagation : Échap ne ferme QUE le drawer — la sélection du
        // canvas derrière reste préservée (même principe qu'ImageSearchPanel, E02 REQ-06).
        event.stopPropagation();
        wasOpenRef.current = false;
        closeAndRestoreFocus();
      }
    };
    const stop = () => {
      window.removeEventListener('keydown', onKey, true);
    };
    window.addEventListener('keydown', onKey, true);
    return stop;
  });

  // Fermeture sur clic-hors : la couche intercepte le geste — aucune navigation ni sélection dessous.
  function closeWithoutEffect() {
    setMenuOpen(false);
    onClose();
    triggerRef.current?.focus();
  }

  async function onCreateBoard() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME);
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      // Échec serveur : refus nommé visible, pas de navigation (REQ-04 / E01).
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  function entry(label: string, icon: React.ReactNode, action: () => void) {
    return (
      <button key={label} type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => { onClose(); action(); }}>
        {icon}
        <span>{label}</span>
      </button>
    );
  }

  async function onLogoutClicked() {
    await onLogout();
    setMenuOpen(false);
    onClose();
  }

  return (
    <>
      <div className="nav-drawer-overlay" onClick={closeWithoutEffect} />
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Navigation" className="nav-drawer-panel">
        <header className="nav-drawer-header">
          {/* Mot de marque textuel existant en attendant story-renommage-mira (Design Notes du plan). */}
          <span className="nav-drawer-brand">Whiteboard planning</span>
          <button
            type="button"
            data-nav-drawer=""
            className="nav-drawer-add"
            onClick={() => void onCreateBoard()}
            disabled={busy}
            title="Nouveau tableau"
            aria-label="Créer un nouveau tableau"
          >
            +
          </button>
        </header>

        {error && <p className="error nav-drawer-error" role="alert">{error}</p>}

        <nav className="nav-drawer-nav" aria-label="Navigation principale">
          {entry('Accueil', <IconHome />, goHome)}
          {entry('Mes tableaux', <IconBoards />, goHome)}
          {entry('Rechercher', <IconSearch />, () => (onSearch ? onSearch() : goHomeRequestingSearch()))}
        </nav>

        {/* Compte utilisateur ancré en bas — menu Profil · Se déconnecter (EXPERIENCE.md). */}
        <div className="nav-drawer-account">
          {menuOpen && (
            <div className="nav-drawer-menu" role="menu" aria-label="Menu du compte">
              {/* Entrée réservée : doctrine « bientôt », inerte (plan story 2). */}
              <button type="button" data-nav-drawer="" className="nav-drawer-item is-disabled" disabled aria-disabled="true">
                Profil <span className="muted">(bientôt)</span>
              </button>
              <button type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => void onLogoutClicked()}>
                Se déconnecter
              </button>
            </div>
          )}
          <button
            type="button"
            data-nav-drawer=""
            className="nav-drawer-item nav-drawer-account-trigger"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <IconUser />
            <span>{pseudo ?? '—'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}```

## FICHIER — app/web/src/views/CanvasBoard.tsx
```
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { NavDrawer } from '../components/NavDrawer';
import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
}

type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };

/** Palette texte/forme — Miro-like : encre + six couleurs. */
const PALETTE = ['#1f2328', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5'];

type ShapeKind = NonNullable<BoardElement['payload']['shape']>;

/** Image posée sans dimensions connues : boîte par défaut. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid

/** Entrée d'un drag groupé : alias du type pur partagé avec la persistance testable (selection.ts). */
type DragEntry = CommitEntry;

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  entries: DragEntry[];
  /** Toast nommé des verrous laissés en place — différé au premier mouvement confirmé
   *  (revue ADV-1) : un clic sans déplacement ne doit produire aucun bruit. */
  lockNote: string | null;
  warned: boolean;
  /** Décalage monde courant — source fiable au relâcher, y compris après un
   *  pointercancel (F4 : pas de lecture dans la closure React). */
  lastDx: number;
  lastDy: number;
}

/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
 *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
interface MarqueeState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
  moved: boolean;
}

/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
const MARQUEE_THRESHOLD_PX = 4;

/** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
function fitTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = 'auto';
  node.style.height = `${node.scrollHeight}px`;
}

/**
 * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
 * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
 * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
 * une div absolue en coordonnées monde.
 */
export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  /** Pan actif (bouton central ou Espace maintenu) — logique PAN-1 préservée. */
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const groupDragRef = useRef<GroupDragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [dragging, setDragging] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
  }

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      const list = await api.listElements(boardId);
      setElements(list);
      // Réconciliation sélection ↔ ids réellement présents : un élément supprimé par un tiers ne
      // doit plus gonfler le compteur multi ni laisser la barre mono muette après resync (revue ADV-5/EDGE-3).
      const alive = new Set(list.map((element) => element.id));
      setSelectedIds((prev) => {
        let stale = false;
        for (const id of prev) if (!alive.has(id)) { stale = true; break; }
        return stale ? new Set(Array.from(prev).filter((id) => alive.has(id))) : prev;
      });
    } catch {
      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
    }
  }, [boardId]);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then(async (res) => {
        setBoard(res.board);
        try {
          setElements(await api.listElements(boardId));
        } catch {
          setLoadError('Éléments du board indisponibles.');
        }
      })
      .catch((err) => {
        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
        if (err instanceof ApiError && err.status === 404) {
          setMissing(true);
        } else {
          // Erreur non-404 (session expirée, réseau, serveur) : jamais de vue bloquée.
          setLoadError(err instanceof Error ? err.message : 'Erreur inattendue.');
        }
      });
  }, [boardId]);

  const applyViewport = useCallback(() => {
    const vp = vpRef.current;
    // Transformation GPU uniquement : pas de re-layout.
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
    }
    const container = containerRef.current;
    if (container) {
      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
    }
    setZoomPercent(Math.round(vp.scale * 100));
  }, []);

  /** Coordonnées monde du pointeur (relatif au conteneur). */
  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = containerRef.current!.getBoundingClientRect();
    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
  }

  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------

  async function placeTextAt(world: { x: number; y: number }) {
    try {
      const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
    }
  }

  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind) {
    try {
      // Taille par défaut laissée au serveur (source de vérité unique SHAPE_DEFAULTS) ;
      // le point cliqué devient le coin haut-gauche stocké.
      const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
    }
  }

  /** IMG-1 : clic sur un résultat → posage au centre du viewport (jitter anti-empilement). */
  async function placeImageHit(hit: ImageHit) {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
    let w: number | null = null;
    let h: number | null = null;
    if (hit.width && hit.height) {
      const factor = Math.min(1, IMAGE_MAX_SIDE / Math.max(hit.width, hit.height));
      w = Math.round(hit.width * factor);
      h = Math.round(hit.height * factor);
    } else {
      ({ w, h } = IMAGE_FALLBACK);
    }
    try {
      const res = await api.createElement(boardId, {
        type: 'image',
        x: center.x - (w ?? 0) / 2,
        y: center.y - (h ?? 0) / 2,
        w,
        h,
        payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
      });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
    }
  }

  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------

  function replaceElement(next: BoardElement) {
    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
  }

  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
    try {
      const res = await api.patchElement(id, patch);
      replaceElement(res.element);
      return true;
    } catch (err) {
      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
      showToast(err instanceof Error ? err.message : 'Modification refusée.');
      await refreshElements();
      return false;
    }
  }

  async function deleteAndRemove(id: string) {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
    }
  }

  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1). */
  async function commitText(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    if (!content.trim()) {
      await deleteAndRemove(id); // « saisie vide → rien de fantôme créé »
      return;
    }
    const el = elements.find((e) => e.id === id);
    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
    await patchAndReplace(id, { payload: { content } });
  }

  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !board) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      // deltaMode normalisé (pixels/lignes/pages selon le navigateur — revue F10).
      const pixels = wheelPixelDelta(event.deltaY, event.deltaMode, el.clientHeight || 800);
      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(pixels));
      applyViewport();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board, applyViewport]);

  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
  function elementWorldBox(el: BoardElement): Rect & { id: string } {
    let w = el.w;
    let h = el.h;
    if (w == null || h == null) {
      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
      w ??= node?.offsetWidth ?? 0;
      h ??= node?.offsetHeight ?? 0;
    }
    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
  }

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan réservé au bouton central et
   *  à Espace maintenu ; le drag gauche sur le fond trace désormais le marquee REQ-01. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;

    // Pan : bouton central de la souris ou Espace maintenu (moteur PAN-1 inchangé).
    if (event.button === 1 || (event.button === 0 && spacePan)) {
      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      return;
    }
    if (event.button !== 0) return;

    // Outil en attente (Texte/Formes) : le prochain clic sur le canvas pose l'élément.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return; // pas de marquee au clic de posage
    }

    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
    const world = pointerWorld(event);
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWX: world.x,
      startWY: world.y,
      moved: false,
    };
    setMarqueeRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyViewport();
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
    if (marquee.moved) {
      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
    }
  }

  /** Relâcher fond : pan terminé ; marquee capturé (REQ-02) ou clic simple = vidage. */
  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarqueeRect(null);

    if (!marquee.moved) {
      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
      return;
    }
    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
  }

  /** Geste fond interrompu (perte de focus, geste système, perte de capture pointeur — branché
   *  aussi sur lostpointercapture ; no-op après un relâcher normal) : rien n'est capturé ni pan négligé.
   *  Sans ce câblage un drag/marquee collait après une perte de capture sans pointercancel (menu
   *  contextuel…) — revue ADV-12/EDGE-8. */
  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
    if (marqueeRef.current?.pointerId === event.pointerId) {
      marqueeRef.current = null;
      setMarqueeRect(null);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool || spacePan) return; // Espace maintenu = pan, jamais un texte fantôme créé au double-clic (revue EDGE-6)
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (bouton central
    // ou Espace maintenu) — l'évènement doit remonter au conteneur sans être avalé
    // (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 1 || (event.button === 0 && spacePan)) return;
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil en attente : clic sur un élément = posage quand même, l'outil est consommé —
    // décision demandeur 2026-12-09 (Q3) : l'outil armé prime sur la bascule Maj+clic
    // (parité Miro « l'outil est consommé »), y compris avec Maj maintenue.
    const tool = pendingTool;
    if (tool) {
      setPendingTool(null);
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    // En cours de saisie : le caret doit vivre sans drag — et un Maj+clic dans la zone texte ne
    // doit pas retirer l'élément édité de la sélection (revue ADV-4/EDGE-2).
    if (editingId === el.id) return;

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
    // jamais un échec silencieux ; la sélection reste autorisée.
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour déplacer ou éditer.`,
      );
      return;
    }

    // Drag groupé : partition déverrouillés/verrous + toast nommé agrégé dans le pur planGroupDrag()
    // (décision demandeur 2026-12-08 ; testable hors DOM — revue VG-3). Positions de départ rondies
    // ici : « positions monde entières » tenue même après un posage à coordonnées flottantes
    // (REQ-04, revue ADV-7/EDGE-11).
    const plan = planGroupDrag(elements, new Set(idsToMove));
    if (plan.moving.length === 0) return;

    const world = pointerWorld(event);
    groupDragRef.current = { pointerId: event.pointerId, startWX: world.x, startWY: world.y, entries: plan.moving, lastDx: 0, lastDy: 0, lockNote: plan.lockNote, warned: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const dx = Math.round(world.x - drag.startWX);
    const dy = Math.round(world.y - drag.startWY);
    if (dx === drag.lastDx && dy === drag.lastDy) return; // delta arrondi inchangé : aucun re-render utile (revue ADV-12)
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    if (!drag.warned && drag.lockNote !== null && (dx !== 0 || dy !== 0)) {
      showToast(drag.lockNote); // premier mouvement confirmé : le toast nommé des verrous part ici
      drag.warned = true;
    }
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );
  }

  /** Remet les éléments donnés à leurs positions de départ (rollback local, jamais réseau-dépendant — F3).
   *  Reçoit également la queue d'entrées non persistées après un échec de commit (revue ADV-1). */
  function restoreElements(entries: ReadonlyArray<DragEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
      }),
    );
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
    // pas dans l'état React (F4).
    if (drag.lastDx === 0 && drag.lastDy === 0) {
      restoreElements(drag.entries);
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; politique
    // « premier refus → arrêt » testable hors DOM via le pur commitGroupDrag() (revue VG-2).
    // Persistance partielle assumée en cas d'échec intermédiaire — décision demandeur 2026-12-09 (Q1a) :
    // les éléments déjà patchés gardent leur nouvelle position, refreshElements() realigne l'affichage.
    const result = await commitGroupDrag(drag.entries, drag.lastDx, drag.lastDy, (id, position) => patchAndReplace(id, position));
    if (!result.ok) {
      // Repli ELN-1/F3 hors ligne : tout élément JAMAIS parvenu au serveur reprend visuellement sa
      // position de départ — refreshElements() ne peut pas realigner sans réseau ; sans ce repli local
      // l'écran afficherait des positions non persistées jusqu'au rechargement (revue ADV-1/EDGE-10/VG-5).
      restoreElements(drag.entries.slice(result.persisted));
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    restoreElements(drag.entries);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size });
      if (action === 'clear-selection') {
        // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
        // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
        if (groupDragRef.current) {
          restoreElements(groupDragRef.current.entries);
          groupDragRef.current = null;
          return;
        }
        if (marqueeRef.current) {
          marqueeRef.current = null;
          setMarqueeRect(null);
          return;
        }
        // 2) panneau image ou outil armé : Échap les referme SANS toucher à la sélection ;
        if (imagePanelOpen || pendingTool) {
          setImagePanelOpen(false);
          setPendingTool(null);
          return;
        }
        // 3) rien à annuler ni à fermer : la sélection se vide.
        setSelectedIds(new Set());
        return;
      }
      if (action === 'delete-selection') {
        // Never « pas de suppression groupée au clavier » (revue VG-1) : boardKeyAction ne renvoie
        // cette action que pour EXACTEMENT un élément — la garde vit dans le pur, plus inline ici.
        const [onlyId] = Array.from(selectedIds);
        void deleteAndRemove(onlyId);
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements)); // REQ-05 : tout, verrous compris (revue VG-4 — la pure reçoit les éléments)
      }
      // Pan Espace : jamais depuis un contrôle focusable — l'activation clavier native d'un bouton
      // (Tab → Espace) doit survivre (plancher accessibilité EXPERIENCE.md, revue ADV-6/EDGE-5) ;
      // ni avec Ctrl/Meta/Alt maintenus (raccourcis système type Ctrl+Space préservés).
      const onControl = Boolean(target?.closest('button, a[href], select, input, textarea, [contenteditable="true"], [role="button"]'));
      if (!onControl && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    const onBlurWindow = () => setSpacePan(false); // Alt+Tab / raccourci OS peuvent perdre le keyup Espace — l'arme de pan ne doit jamais rester collée (revue ADV-4/EDGE-1)
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
    };
  });

  // ---------- Rendus de garde (inchangés d'E01 : jamais de vue bloquée, revue F4) ----------

  if (missing) {
    return (
      <div className="screen centered">
        <div className="card">
          <p>Board introuvable.</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="screen centered">
        <div className="card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" onClick={onBack}>← Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="screen centered">
        <div className="card"><p>Chargement du board…</p></div>
      </div>
    );
  }

  // La barre d'actions E02 ne s'affiche que pour exactement un élément sélectionné.
  const selected = selectedIds.size === 1 ? (elements.find((el) => selectedIds.has(el.id)) ?? null) : null;
  // Un verrou protégé posé par un autre membre ne se lève pas depuis cette UI (refus serveur INV-2).
  const foreignProtected = Boolean(selected?.lockLevel === 'protected' && selected.lockedBy !== pseudo);

  return (
    <div className="canvas-page">
      <header className="topbar topbar-e02">
        {/* S2 : ☰ en tête de la topbar — navigation arrière Miro-like (REQ-03/REQ-04). */}
        <button
          type="button"
          aria-label="Ouvrir la navigation"
          aria-expanded={navDrawerOpen}
          onClick={() => setNavDrawerOpen(true)}
        >
          ☰
        </button>
        <button type="button" onClick={onBack}>← Mes boards</button>
        <strong>{board.name}</strong>

        {/* Toolbar d'édition E02 */}
        <div className="edit-toolbar" role="toolbar" aria-label="Outils d'édition">
          <button
            type="button"
            className={pendingTool?.kind === 'text' ? 'tool active' : 'tool'}
            onClick={() => setPendingTool(pendingTool?.kind === 'text' ? null : { kind: 'text' })}
            title="Poser un texte (puis cliquer sur le canvas)"
          >
            T Texte
          </button>
          {([['rectangle', '▭'], ['ellipse', '◯'], ['diamond', '◇']] as const).map(([shape, glyph]) => (
            <button
              key={shape}
              type="button"
              className={pendingTool?.kind === 'shape' && pendingTool.shape === shape ? 'tool active' : 'tool'}
              onClick={() =>
                setPendingTool(
                  pendingTool?.kind === 'shape' && pendingTool.shape === shape ? null : { kind: 'shape', shape },
                )
              }
              title={`Poser un ${shape === 'rectangle' ? 'rectangle' : shape === 'ellipse' ? 'cercle' : 'losange'}`}
            >
              {glyph}
            </button>
          ))}
          <button
            type="button"
            className={imagePanelOpen ? 'tool active' : 'tool'}
            onClick={() => setImagePanelOpen((open) => !open)}
            title="Rechercher une image (banque libre de droits)"
          >
            🖼 Image
          </button>
        </div>

        <span className="muted" aria-live="polite">Zoom {zoomPercent} %</span>
      </header>

      {/* Barre d'actions de l'élément sélectionné : couleur, verrous (LCK-1 / INV-2), suppression */}
      {selected && (
        <div className="element-actionbar" role="toolbar" aria-label="Actions sur l’élément">
          {(selected.type === 'text' || selected.type === 'shape') && (
            <span className="swatches">
              {PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Couleur ${color}`}
                  className={selected.payload.color === color ? 'swatch active' : 'swatch'}
                  style={{ background: color }}
                  disabled={foreignProtected || selected.lockLevel !== 'none'}
                  onClick={() => void patchAndReplace(selected.id, { payload: { color } })}
                />
              ))}
            </span>
          )}

          {/* Verrous */}
          {selected.lockLevel === 'none' && (
            <>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'simple' })}>
                🔒 Verrouiller
              </button>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'protected' })}>
                🛡 Protéger
              </button>
            </>
          )}
          {selected.lockLevel === 'simple' && (
            <>
              <span className="muted">🔒 verrou posé par {selected.lockedBy ?? '—'}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Lever le verrou
              </button>
            </>
          )}
          {selected.lockLevel === 'protected' && !foreignProtected && (
            <>
              <span className="muted">🛡 protégé par {selected.lockedBy ?? pseudo}</span>
              <button type="button" onClick={() => void patchAndReplace(selected.id, { lockLevel: 'none' })}>
                Retirer la protection
              </button>
            </>
          )}
          {/* F1/INV-2 (matrice) : verrou protégé autrui → refus affiché nominativement,
              pas d'échec muet ; les gestes de drag/double-clic déclenchent aussi le toast nommé. */}
          {selected.lockLevel === 'protected' && foreignProtected && (
            <span className="muted">🛡 verrou protégé par {selected.lockedBy ?? '—'} — modification refusée</span>
          )}

          <button type="button" className="danger" disabled={foreignProtected} onClick={() => void deleteAndRemove(selected.id)}>
            Supprimer
          </button>
        </div>
      )}

      {toast && (
        <div className="toast error" role="status">
          {toast}
        </div>
      )}

      <div className="canvas-area">
        {/* Retour utilisateur de l'état multi (revue ADV-2) : la barre d'actions reste mono-sélection,
            le compteur garantit que ≥ 2 éléments sélectionnés n'est jamais un état sans signal. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className={selectedIds.size >= 2 ? 'selection-count' : 'sr-only'} role="status" aria-live="polite">
          {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
        </div>
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
          onLostPointerCapture={onBackgroundCancel}
          onDoubleClick={onDoubleClickBackground}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                editing={el.id === editingId}
                onPointerDown={(event) => onElementPointerDown(event, el)}
                onPointerMove={onElementPointerMove}
                onPointerUp={onElementPointerUp}
                onPointerCancel={onElementPointerCancel}
                onLostPointerCapture={onElementPointerCancel}
                onStartEdit={() => {
                  // Saisie directe : double-clic sur un texte libre (LCK-1 bloque sinon — refus nommé).
                  if (el.lockLevel === 'none') setEditingId(el.id);
                  else {
                    const owner = el.lockedBy ?? '—';
                    showToast(
                      el.lockLevel === 'protected'
                        ? `Élément verrouillé (protégé) par ${owner}.`
                        : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
                    );
                  }
                }}
                commitText={(content) => void commitText(el.id, content)}
              />
            ))}
            {marqueeRect && (
              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
              <div
                className="marquee"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                  // Épaisseur d'écran ~constante malgré le scale du .world (revue ADV-10/ZOM-1 :
                  // 1px monde ≈ invisible à 25 %, gonflé à 4px à 400 %).
                  borderWidth: `${1.5 / vpRef.current.scale}px`,
                }}
              />
            )}
          </div>
        </div>

        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
        <NavDrawer
          open={navDrawerOpen}
          onClose={() => setNavDrawerOpen(false)}
          pseudo={pseudo}
          onLogout={onLogout}
        />

        {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
      </div>
    </div>
  );
}

/** Rendu d'un élément du board (texte enrichi, forme, image). */
function ElementView({
  el,
  selected,
  editing,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onStartEdit,
  commitText,
}: {
  el: BoardElement;
  selected: boolean;
  editing: boolean;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** Perte de capture pointeur sans pointercancel : même annulation propre (revue ADV-12/EDGE-8). */
  onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) => void;
  onStartEdit: () => void;
  commitText: (content: string) => void;
}) {
  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}`;

  if (el.type === 'text') {
    return (
      <div
        className={base}
        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {editing ? (
          <textarea
            className="text-input"
            defaultValue={String(el.payload.content ?? '')}
            autoFocus
            onBlur={(event) => commitText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
              event.stopPropagation();
            }}
            onInput={(event) => fitTextarea(event.currentTarget)} // F6c : le cadre grandit à chaque frappe
            ref={fitTextarea}
          />
        ) : (
          <span className="text-content">{String(el.payload.content ?? '')}</span>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? 'rectangle');
    // F7 : la coupe du losange vit sur un calque interne — le conteneur garde
    // contour de sélection et badge 🔒/🛡 visibles.
    const isDiamond = shape === 'diamond';
    return (
      <div
        className={`${base} element-${shape}`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => event.stopPropagation()} // F12a : jamais de texte fantôme derrière une forme
      >
        {isDiamond && <span className="diamond-fill" style={{ background: String(el.payload.color ?? '#1f2328') }} />}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      </div>
    );
  }

  // image — payload.url est un chemin local servi par l'outil (stockage au posage, F9a)
  return (
    <div
      className={base}
      data-element-id={el.id}
      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
    </div>
  );
}```

## FICHIER — app/web/src/api.ts
```
export interface Board {
  id: string;
  name: string;
  createdAt: string;
}

/** E02 — élément posé sur un board (miroir du DTO serveur). */
export type ElementType = 'text' | 'shape' | 'image';
export type LockLevel = 'none' | 'simple' | 'protected';

export interface ElementPayload {
  content?: string;
  color?: string;
  fontSize?: number;
  shape?: 'rectangle' | 'ellipse' | 'diamond';
  url?: string;
  previewUrl?: string | null;
  sourcePage?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface BoardElement {
  id: string;
  boardId: string;
  type: ElementType;
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  payload: ElementPayload;
  lockLevel: LockLevel;
  /** Pseudo du poseur du verrou (INV-2 / LCK-1 « poseur affiché »). */
  lockedBy: string | null;
}

/** Résultat normalisé de la recherche d'images (banque libre de droits — OQ-1). */
export interface ImageHit {
  id: string;
  url: string;
  previewUrl: string | null;
  sourcePage: string | null;
  width: number | null;
  height: number | null;
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : 'Erreur inattendue.';
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export const api = {
  register(pseudo: string, password: string) {
    return request<{ user: { pseudo: string } }>('/register', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  login(pseudo: string, password: string) {
    return request<{ user: { pseudo: string } }>('/login', {
      method: 'POST',
      body: JSON.stringify({ pseudo, password }),
    });
  },
  logout() {
    return request<void>('/logout', { method: 'POST' });
  },
  /** Session au rechargement : null si pas connecté. */
  async me(): Promise<{ pseudo: string } | null> {
    try {
      const res = await request<{ user: { pseudo: string } }>('/me');
      return res.user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      throw err;
    }
  },
  async listBoards(): Promise<Board[]> {
    const res = await request<{ boards: Board[] }>('/boards');
    return res.boards;
  },
  async createBoard(name: string): Promise<Board> {
    const res = await request<{ board: Board }>('/boards', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return res.board;
  },
  getBoard(id: string) {
    return request<{ board: Board }>(`/boards/${encodeURIComponent(id)}`);
  },

  // ---------- E02 : éléments et verrous ----------

  async listElements(boardId: string): Promise<BoardElement[]> {
    const res = await request<{ elements: BoardElement[] }>(
      `/boards/${encodeURIComponent(boardId)}/elements`,
    );
    return res.elements;
  },
  createElement(
    boardId: string,
    body: { type: ElementType; x: number; y: number; w?: number | null; h?: number | null; payload?: ElementPayload },
  ) {
    return request<{ element: BoardElement }>(`/boards/${encodeURIComponent(boardId)}/elements`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  patchElement(
    id: string,
    patch: { x?: number; y?: number; payload?: ElementPayload; lockLevel?: LockLevel },
  ) {
    return request<{ element: BoardElement }>(`/elements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  deleteElement(id: string) {
    return request<void>(`/elements/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // ---------- E02 : recherche d'images (couture fournisseur — OQ-1) ----------

  async searchImages(query: string): Promise<ImageHit[]> {
    const res = await request<{ results: ImageHit[] }>(
      `/images/search?q=${encodeURIComponent(query)}`,
    );
    return res.results;
  },
};```

## FICHIER — app/docs/manual-tests.md
```
# Test manuel — ZOM-1 et PAN-1

Preuve manuelle des gestes de navigation du canvas (E01). Les calculs sous-jacents
(zoom centré pointeur, bornes 25 %–400 %, pan libre) sont couverts automatiquement
par `web/tests/viewport.test.ts` ; ce document couvre le rendu réel dans un navigateur.

## Prérequis

```bash
cd app
npm install
npm run build   # construit la SPA (dist/web)
npm start       # sert API + SPA sur http://localhost:3000
```

## ZOM-1 — Zoom molette au pointeur

1. Se connecter (ou créer un compte), créer un board « Nouveau board » → le canvas s'ouvre strictement vide.
2. Poser le pointeur **au centre** de l'écran et tourner la molette vers le haut :
   - le zoom augmente, centré sur le pointeur (le point du monde sous le curseur ne bouge pas) ;
   - l'indicateur « Zoom N % » dans la barre du haut suit en direct.
3. Tourner la molette très longtemps vers le haut : le zoom **s'arrête exactement à 400 %**, sans erreur, sans blocage.
4. Pareil vers le bas jusqu'à l'arrêt : plancher exact à **25 %**.
5. Zoomer puis déplacer le pointeur dans un coin de l'écran et refaire le zoom : il est toujours centré sur la nouvelle position du pointeur.

## PAN-1 — Déplacement du canvas (geste renégocié 2026-12-09)

> Le drag gauche sur le fond trace désormais la box de sélection (parité Miro d'origine,
> voir « Multi-sélection » ci-dessous) ; le pan vit sur **Espace maintenu + drag** et
> **bouton central de la souris** — moteur `pan()` E01 inchangé.

1. Maintenir **Espace** (curseur passe à `grab`) puis cliquer-glisser n'importe où :
   le plan se déplace latéralement et verticalement sans borne, `grabbing` pendant le glisser ;
2. Cliquer-glisser avec le **bouton central** : même pan, sans Espace ;
3. Relâcher Espace : curseur flèche au repos (le drag gauche redevient marquee).

> Note E01 : ZOM-1 impose molette = zoom ; le défilement continu n'est donc pas un geste de pan.
> Un mode « défilement deux doigts = pan » type Figma n'est pas livré en E01 ; à renégocier
> avec le demandeur si ce geste devient nécessaire.

## Fluidité (rendu GPU, pas de re-layout)

1. Dans les outils de développement → onglet Performance / Rendering, activer « Paint flashing » ou observer le layout :
   - pendant zoom/pan, aucun **reflow** du document : seuls la transformation (`transform` + `will-change: transform`) et la peinture de la grille sont mises à jour ;
2. Le zoom reste fluide (aucun saccadement lié au re-layout) aux bornes 25 % et 400 %.

## Grille canvas — fines lignes 1 px (REQ-02, story S1 epic-refonte-ux-mira)

1. Ouvrir un board : le plan infini se présente en **fines lignes 1 px** (jamais de points), couleur discret `{colors.grid-canvas}` sur fond blanc plein cadre ;
2. Zoomer/dézoomer à 25 %, 100 % puis 400 % et paner Espace+drag : les lignes suivent le viewport, leur **épaisseur reste constante à 1 px** quel que soit le scale (seule la maille s'étire/comprime). Tolérance acceptée : aux scales fractionnaires et pendant le pan, un léger adoucissement d'anti-aliasing peut apparaître (décalage de tuile sub-pixel dans la peinture CSS background — comportement navigateur attendu) ; l'épaisseur géométrique reste 1 px, seule la netteté perçue varie — ce n'est pas un défaut REQ-02 ;
3. Vérifier qu'aucun reflow n'est déclenché pendant ces gestes (même check « Fluidité » ci-dessus).

## Charte DESIGN.md — chrome re-charté (REQ-01, story S1)

Ouvrir auth/accueil puis un board : surfaces en blanc chaud Miro (`{colors.surface-*}`), filets tièdes `{colors.line}`, accent bleu `{colors.primary}` — aucune teinte slate résiduelle ; barre d'actions, toast et compteur de sélection portent la pilule flottante (rayon 16 px, ombre douce unique).

## Résultat attendu récapitulatif

| Geste | Attendu |
|---|---|
| Molette sur canvas | Zoom centré pointeur, clamp silencieux à 25 % / 400 % (ZOM-1) |
| Espace+drag ou bouton central | Pan libre latéral/vertical, curseurs grab/grabbing (PAN-1 renégocié 2026-12-09) |
| Drag gauche fond | Box de sélection (marquee), pas de pan — voir Multi-sélection |
| Trackpad | Pincement = zoom |
| Rendu | Transformation GPU uniquement — pas de re-layout pendant la navigation |

---

# Test manuel — édition riche (E02 : TXT-1, SHP-1, IMG-1, LCK-1, INV-2, ELN-1)

Les comportements d'API sont couverts automatiquement par
`server/tests/elements.test.ts` ; ce document couvre les gestes réels dans un navigateur —
c'est la preuve OKR-2 (bande Passable) : **recopier une semaine réelle à l'identique**.

## Prérequis

```bash
cd app && npm install && npm run build && npm start   # http://localhost:3000
# Optionnel pour la recherche d'images (sinon le panneau affiche un message clair) :
export PIXABAY_API_KEY=...   # clé gratuite https://pixabay.com/api/docs/
```

## TXT-1 — texte enrichi posé et édité

1. Bouton « T Texte » puis clic sur le canvas → curseur dans une saisie vide ;
   taper du texte, cliquer ailleurs : il est persisté. (Double-clic direct sur le fond = même geste.)
2. Sélectionner le texte, changer de couleur dans la palette de la barre d'actions → appliqué aussitôt.
3. Double-clic sur un texte libre → saisie directe ; vider complètement puis cliquer ailleurs
   → **l'élément disparaît** (saisie vide = rien de fantôme créé).

## SHP-1 — formes posées

1. Bouton ▭ / ◯ / ◇ puis clic sur le canvas → forme aux tailles par défaut, au point cliqué ;
2. Zoomer à 400 % puis reposer une forme : elle tombe exactement sous le curseur ;
   zoomer à 25 % et déplacer le board : position conservée (coordonnées monde).

## IMG-1 — image via recherche d'images

1. « 🖼 Image » ouvre le panneau → saisir une requête, « Rechercher » → grille de vignettes ;
2. Cliquer une vignette → l'image est posée au centre du board visible (jitter anti-empilement).
   L'octet est téléchargé côté serveur au posage et servi en local sous `/assets/images/` :
   recharger le board **le lendemain** affiche toujours l'image (URLs Pixabay éphémères 24 h) ;
3. Sans `PIXABAY_API_KEY` : message clair « recherche non configurée », board inchangé ;
   couper le réseau pendant une recherche → message d'erreur dans le panneau, rien sur le board.

## ELN-1 — déplacement et persistance

1. Glisser un élément libre (texte/forme/image) : il suit le pointeur quel que soit zoom/pan ;
2. Recharger la page (F5) → **positions identiques** ; redémarrer le serveur aussi, idem ;
3. Éteindre le réseau puis relâcher un drag → retour visuel de l'état précédent + toast d'erreur.

## LCK-1 / INV-2 — verrous simple et protégé (deux comptes : Alice = manager, Bob = membre)

1. Alice sélectionne un bloc figé — y compris un losange ◇, badge visible malgré la forme —,
   « 🛡 Protéger » → badge bouclier visible ;
2. Bob tente de déplacer / éditer / supprimer le bloc → **refus nommé** : toast
   (« verrouillé (protégé) par alice ») au geste, barre d'actions affichant
   « 🛡 verrou protégé par alice — modification refusée », bouton Supprimer désactivé,
   *et* refus serveur 403 même hors UI ;
3. Verrou simple (🔒) : personne ne peut déplacer/éditer via l'UI tant qu'il est posé,
   mais n'importe quel membre peut « Lever le verrou » — poseur affiché ;
4. Alice (poseuse) peut retirer sa propre protection.

## Vérification OKR-2 (Passable) — la semaine réelle

Recopier une vraie semaine de planning dans un board : colonnes/lignes en formes, tâches en
textes colorés, visuels en images cherchées ; chaque geste doit tenir sans ouvrir Miro.

---

# Test manuel — multi-sélection et drag groupé (REQ-01 → REQ-07)

La logique de capture est couverte automatiquement par `web/tests/selection.test.ts` ;
ce document couvre les gestes réels dans un navigateur. Cadre de sélection : chaque élément
sélectionné est encadré `2px #4262FF` (DESIGN.md selection-frame).

## Prérequis

```bash
cd app && npm install && npm run build && npm start   # http://localhost:3000
```

## REQ-01 / REQ-02 — marquee tracé et capture

1. Poser une demi-grille d'éléments (formes/textes) ;
2. Clic gauche + glisser depuis le fond : un rectangle **contour bleu foncé, intérieur
   bleu clair** se trace en coordonnées monde (il suit zoom/pan pendant le geste) ;
3. Relâcher sur une demi-grille → **la sélection devient** tout élément traversé OU contenu,
   chacun encadré primary ; tracer à l'envers (bas-droite → haut-gauche) donne le même résultat ;
   avec `Ctrl+A` préalable puis un petit marquee : la sélection est **remplacée** par la capture
   (décision demandeur 2026-12-09, arbitrage Q2 — l'ajout unitaire passe par `Maj+clic`) ;
4. Clic simple sans glisser sur le fond → la sélection se vide ; double-clic fond → « texte ici » toujours posable.

## REQ-03 — ajustement Maj+clic

1. `Maj+clic` sur un élément non sélectionné → il s'ajoute seul, le reste est intact ;
2. `Maj+clic` sur un élément sélectionné → il sort de la sélection seul ;
3. Un verrou reste sélectionnable au `Maj+clic` (la sélection est toujours autorisée).
4. Outil armé (T Texte / forme) + `Maj+clic` sur un élément → **l'élément est posé, pas basculé** :
   l'outil armé consomme le prochain clic même avec Maj maintenue (parité Miro « l'outil est
   consommé » — décision demandeur 2026-12-09, arbitrage Q3) ; la bascule REQ-03 s'entend hors outil armé.
5. Avec ≥ 2 éléments sélectionnés : une pastille « N éléments sélectionnés » apparaît en haut du canvas
   (retour utilisateur de l'état multi — revue ADV-2).

## REQ-04 — drag groupé d'un seul geste

1. Marquee sur une demi-grille hebdo, retirer une case au `Maj+clic` ;
2. Glisser depuis n'importe quel élément de la sélection → **tous les éléments suivent**,
   sans décalage relatif, positions monde entières (vérifier en zoomant 25 % et 400 %) ;
3. Relâcher puis recharger la page (F5) → toutes les nouvelles positions sont persistées ;
4. Groupe contenant un verrou : **au premier mouvement confirmé** du glisser seulement, le bloc protégé
   reste en place et le reste avance avec un toast nommé citant son poseur (« laissé(s) en place pendant
   le déplacement ») ; un simple clic sans mouvement ne déclenche aucun toast (revue ADV-1) ;
5. Couper le réseau puis relâcher le drag → retour visuel de l'état précédent + toast du serveur ;
6. Échec PATCH en milieu de séquence (verrou posé entre-temps par un tiers, quota serveur…) : la
   persistance partielle est **assumée** — les éléments déjà patchés gardent leur nouvelle position,
   `refreshElements()` realigne l'affichage sur le serveur et le toast nomme le poseur ; pas de rollback
   compensateur (décision demandeur 2026-12-09, arbitrage Q1a).
7. Maintenir Espace puis Alt+Tab sans relâcher Espace : au retour sur l'onglet, un drag gauche trace
   encore le marquee — l'arme de pan a été réinitialisée par la perte de focus (revue ADV-4).

## REQ-05 / REQ-06 — clavier (et revues itération 1 : Échap, pan sur élément, accessibilité)

1. `Ctrl+A` (hors zone de saisie) → tous les éléments sélectionnés, verrous compris ;
2. Échap sans panneau ouvert → toute la sélection se vide ;
3. `Suppr` avec exactement 1 élément sélectionné → suppression ; avec ≥ 2 éléments → **aucune action**
   (contrainte Never « pas de suppression groupée au clavier » — garde testée dans selection.test.ts, revue VG-1).
4. Pendant un marquee tracé ou un drag groupé en cours, `Échap` **annule le geste** : rien n'est capturé
   ni persisté au relâcher, et la sélection n'est pas vidée par cet appui ; un second `Échap`, hors geste,
   vide bien la sélection (revue ADV-8/EDGE-4).
5. Avec le panneau image ouvert (y compris focus dans son champ de recherche) : `Échap` ne ferme que le
   panneau — la multi-sélection en cours est **préservée** (REQ-06 « sans panneau à fermer ») ; idem pour
   désarmer un outil armé sans toucher à la sélection.
6. Focus clavier (`Tab`) sur un bouton de la barre d'outils ou de la barre d'actions : `Espace` active le
   bouton normalement — le pan Espace ne s'arme pas depuis un contrôle, et `Ctrl`/`Meta`/`Alt`+`Espace`
   n'arme jamais le pan (revue ADV-6/EDGE-5).
7. Panner au **bouton central** ou à `Espace` maintenu en démarrant le geste **sur un élément** : le plan
   se déplace, l'élément n'est ni déplacé ni persisté (« cliquer-glisser n'importe où », PAN-1 — revue ADV-2/EDGE-1).
8. Avec un outil armé (`T Texte`, forme…) et `Espace` maintenu : le curseur reste `grab` (le pan prime sur
   le `crosshair` de posage) ; à 25 % comme à 400 %, la bordure du marquee reste visible (~1,5 px écran,
   revue ADV-10).

---

# Test manuel — Drawer de navigation (REQ-03/REQ-04, story S2 epic-refonte-ux-mira)

Aucun test automatisé ne pilote le DOM React ici (`web/tests` couvre viewport et sélection) ; ce
document est la preuve manuelle des lignes REQ-03/REQ-04 de la matrice d'entrée/sortie du plan.

## Prérequis

```bash
cd app && npm install && npm run build && npm start   # http://localhost:3000
```

## NAV-1 — Ouverture des deux surfaces (REQ-03)

1. Sur l'**accueil** : le burger **☰** en tête de topbar ouvre un drawer 280 px par la gauche ;
2. Dans un **board** : la ☰ placée **avant « ← Mes boards »** dans la topbar e02 ouvre le même drawer ;
3. Dans les deux cas le drawer **chevauche le contenu sans réduire le canvas** (le board derrière ne
   se recompose pas), fond `{colors.surface-page}`, focus visible à l'intérieur du panneau,
   voile léger au-dessus du reste de la page.

## NAV-2 — Fermetures Échap / clic-hors + restitution du focus (REQ-03)

1. Drawer ouvert depuis le board : appuyer sur **Échap** → le drawer se ferme et le **focus revient
   sur la ☰** d'ouverture ; un élément sélectionné derrière reste sélectionné (Échap ne fait que
   fermer le drawer, comme pour le panneau image — E02 REQ-06) ;
2. Idem depuis l'accueil avec le burger : Échap rend le focus au burger ;
3. Ouvrir puis **cliquer hors du panneau** sur la couche : fermeture immédiate **sans autre effet** —
   aucun élément n'est créé ni désélectionné dessous, aucune navigation déclenchée ; le focus revient
   au déclencheur.

## NAV-3 — Entrées v1 (REQ-04)

Le drawer ne présente **que** : « + », **Accueil**, **Mes tableaux**, **Rechercher**, puis le compte
ancré en bas — ni Favoris, ni Parcourir, ni Espaces, ni outil IA, ni Marketplace.

1. **« Accueil »** et **« Mes tableaux »** depuis un board → navigation vers l'accueil (liste des récents) ;
2. **« Rechercher »** depuis l'accueil → fermeture du drawer et **focus sur le champ « Rechercher un tableau »**
   posé au-dessus de la liste (aucun filtrage n'est attendu — S8) ; depuis un board → retour à l'accueil
   avec ce même champ focussé ;
3. Échec API de liste : l'accueil existant affiche déjà son erreur — rien de régénéré ici.

## NAV-4 — Menu compte : déconnexion puis reconnexion (REQ-04)

1. Ouvrir le drawer → cliquer le **pseudo en bas** → menu : **Profil grisée « bientôt » (inerte)** ·
   **Se déconnecter** ;
2. **« Se déconnecter »** → session terminée via le flux existant (`api.logout()` best-effort), écran
   d'authentification affiché — depuis l'accueil comme depuis un board ;
3. Se reconnecter ensuite avec le même compte : accueil atteint, boards listés (reconnexion OK).

## NAV-5 — Bouton « + » nouveau tableau (REQ-04)

1. Depuis un board, drawer ouvert → cliquer le **« + »** charbon rond en tête du drawer ;
2. Un **board vierge nommé « Tableau sans titre »** est créé et **ouvert** (`#/board/…`, canvas vide) ;
3. Échec serveur simulé (API arrêtée puis bouton re-cliqué) : un **refus nommé s'affiche dans le
   drawer**, aucune navigation n'a lieu.

## Résultat attendu récapitulatif

| Case | Attendu |
|---|---|
| Ouverture ☰ board + burger accueil | Drawer 280 px superposé, canvas non réduit (NAV-1) |
| Échap / clic-hors | Fermeture + focus rendu au déclencheur, sans effet de bord (NAV-2) |
| Trois entrées v1 uniquement | Accueil · Mes tableaux · Rechercher ; Rechercher focuse la recherche (NAV-3) |
| Compte en bas | Profil grisée « bientôt » · Se déconnecter → AuthView puis reconnexion OK (NAV-4) |
| « + » charbon rond | Crée « Tableau sans titre » et ouvre le board ; échec = refus nommé, pas de navigation (NAV-5) |
```

## DIFF SOUS REVUE (unifié depuis baseline 7a3ef87)
```diff
diff --git a/app/docs/manual-tests.md b/app/docs/manual-tests.md
index d0334d1..0fbb8a8 100644
--- a/app/docs/manual-tests.md
+++ b/app/docs/manual-tests.md
@@ -199,3 +199,70 @@ cd app && npm install && npm run build && npm start   # http://localhost:3000
 8. Avec un outil armé (`T Texte`, forme…) et `Espace` maintenu : le curseur reste `grab` (le pan prime sur
    le `crosshair` de posage) ; à 25 % comme à 400 %, la bordure du marquee reste visible (~1,5 px écran,
    revue ADV-10).
+
+---
+
+# Test manuel — Drawer de navigation (REQ-03/REQ-04, story S2 epic-refonte-ux-mira)
+
+Aucun test automatisé ne pilote le DOM React ici (`web/tests` couvre viewport et sélection) ; ce
+document est la preuve manuelle des lignes REQ-03/REQ-04 de la matrice d'entrée/sortie du plan.
+
+## Prérequis
+
+```bash
+cd app && npm install && npm run build && npm start   # http://localhost:3000
+```
+
+## NAV-1 — Ouverture des deux surfaces (REQ-03)
+
+1. Sur l'**accueil** : le burger **☰** en tête de topbar ouvre un drawer 280 px par la gauche ;
+2. Dans un **board** : la ☰ placée **avant « ← Mes boards »** dans la topbar e02 ouvre le même drawer ;
+3. Dans les deux cas le drawer **chevauche le contenu sans réduire le canvas** (le board derrière ne
+   se recompose pas), fond `{colors.surface-page}`, focus visible à l'intérieur du panneau,
+   voile léger au-dessus du reste de la page.
+
+## NAV-2 — Fermetures Échap / clic-hors + restitution du focus (REQ-03)
+
+1. Drawer ouvert depuis le board : appuyer sur **Échap** → le drawer se ferme et le **focus revient
+   sur la ☰** d'ouverture ; un élément sélectionné derrière reste sélectionné (Échap ne fait que
+   fermer le drawer, comme pour le panneau image — E02 REQ-06) ;
+2. Idem depuis l'accueil avec le burger : Échap rend le focus au burger ;
+3. Ouvrir puis **cliquer hors du panneau** sur la couche : fermeture immédiate **sans autre effet** —
+   aucun élément n'est créé ni désélectionné dessous, aucune navigation déclenchée ; le focus revient
+   au déclencheur.
+
+## NAV-3 — Entrées v1 (REQ-04)
+
+Le drawer ne présente **que** : « + », **Accueil**, **Mes tableaux**, **Rechercher**, puis le compte
+ancré en bas — ni Favoris, ni Parcourir, ni Espaces, ni outil IA, ni Marketplace.
+
+1. **« Accueil »** et **« Mes tableaux »** depuis un board → navigation vers l'accueil (liste des récents) ;
+2. **« Rechercher »** depuis l'accueil → fermeture du drawer et **focus sur le champ « Rechercher un tableau »**
+   posé au-dessus de la liste (aucun filtrage n'est attendu — S8) ; depuis un board → retour à l'accueil
+   avec ce même champ focussé ;
+3. Échec API de liste : l'accueil existant affiche déjà son erreur — rien de régénéré ici.
+
+## NAV-4 — Menu compte : déconnexion puis reconnexion (REQ-04)
+
+1. Ouvrir le drawer → cliquer le **pseudo en bas** → menu : **Profil grisée « bientôt » (inerte)** ·
+   **Se déconnecter** ;
+2. **« Se déconnecter »** → session terminée via le flux existant (`api.logout()` best-effort), écran
+   d'authentification affiché — depuis l'accueil comme depuis un board ;
+3. Se reconnecter ensuite avec le même compte : accueil atteint, boards listés (reconnexion OK).
+
+## NAV-5 — Bouton « + » nouveau tableau (REQ-04)
+
+1. Depuis un board, drawer ouvert → cliquer le **« + »** charbon rond en tête du drawer ;
+2. Un **board vierge nommé « Tableau sans titre »** est créé et **ouvert** (`#/board/…`, canvas vide) ;
+3. Échec serveur simulé (API arrêtée puis bouton re-cliqué) : un **refus nommé s'affiche dans le
+   drawer**, aucune navigation n'a lieu.
+
+## Résultat attendu récapitulatif
+
+| Case | Attendu |
+|---|---|
+| Ouverture ☰ board + burger accueil | Drawer 280 px superposé, canvas non réduit (NAV-1) |
+| Échap / clic-hors | Fermeture + focus rendu au déclencheur, sans effet de bord (NAV-2) |
+| Trois entrées v1 uniquement | Accueil · Mes tableaux · Rechercher ; Rechercher focuse la recherche (NAV-3) |
+| Compte en bas | Profil grisée « bientôt » · Se déconnecter → AuthView puis reconnexion OK (NAV-4) |
+| « + » charbon rond | Crée « Tableau sans titre » et ouvre le board ; échec = refus nommé, pas de navigation (NAV-5) |
diff --git a/app/web/src/App.tsx b/app/web/src/App.tsx
index f37e123..08fcee5 100644
--- a/app/web/src/App.tsx
+++ b/app/web/src/App.tsx
@@ -27,6 +27,13 @@ export function App() {
     return <div className="screen centered">Chargement…</div>;
   }
 
+  // Handler de logout partagé (story S2) : même flux pour HomeView ET CanvasBoard —
+  // api.logout() best-effort puis retour à AuthView, jamais redessiné.
+  const handleLogout = async () => {
+    await api.logout().catch(() => undefined);
+    setPseudo(null);
+  };
+
   const boardMatch = BOARD_ROUTE.exec(hash);
 
   if (!pseudo) {
@@ -44,16 +51,16 @@ export function App() {
 
   if (boardMatch) {
     const boardId = decodeURIComponent(boardMatch[1]);
-    return <CanvasBoard key={boardId} boardId={boardId} pseudo={pseudo} onBack={() => { window.location.hash = ''; }} />;
+    return (
+      <CanvasBoard
+        key={boardId}
+        boardId={boardId}
+        pseudo={pseudo}
+        onBack={() => { window.location.hash = ''; }}
+        onLogout={handleLogout}
+      />
+    );
   }
 
-  return (
-    <HomeView
-      pseudo={pseudo}
-      onLogout={async () => {
-        await api.logout().catch(() => undefined);
-        setPseudo(null);
-      }}
-    />
-  );
+  return <HomeView pseudo={pseudo} onLogout={handleLogout} />;
 }
\ No newline at end of file
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index 045432b..664ffca 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -204,8 +204,10 @@ button {
 }
 
 /* F8 : les boutons « icônes » de l'édition riche (pastilles, vignettes) gardent leur
-   style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit. */
-button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
+   style dédié — exclus du habillage générique dont la spécificité écrasait .swatch/.image-hit.
+   S2 : même sort pour les boutons du drawer de navigation ([data-nav-drawer]) qui portent leur
+   propre habillage .nav-drawer-*. */
+button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer]) {
   background: var(--color-surface-base);
   border: 1px solid var(--color-line);
   border-radius: var(--radius-md);    /* boutons standards : rayon md */
@@ -606,4 +608,132 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit) {
   clip: rect(0, 0, 0, 0);
   white-space: nowrap;
   border: 0;
+}
+
+/* ===================== Drawer de navigation (REQ-03/REQ-04, story S2) ===================== */
+
+/* Panneau latéral 280 px : il chevauche le contenu sans réduire le canvas (DESIGN.md Layout &
+   Spacing). Couche au-dessus du chrome existant (les overlays canvas vivent à z-index ≤ 50).
+   Toutes les valeurs puient dans les jetons :root de S1 — aucune valeur hors charte. */
+
+.nav-drawer-overlay {
+  position: fixed;
+  inset: 0;
+  z-index: 60;
+  /* Voile encre dilué — dérivé du jeton --color-ink uniquement, pas de gris pur. */
+  background: color-mix(in srgb, var(--color-ink) 32%, transparent);
+}
+
+.nav-drawer-panel {
+  position: fixed;
+  top: 0;
+  left: 0;
+  bottom: 0;
+  z-index: 61;
+  width: 280px; /* DESIGN.md « Panneau latéral » */
+  display: flex;
+  flex-direction: column;
+  gap: var(--spacing-3);
+  padding: var(--spacing-4) var(--spacing-3);
+  background: var(--color-surface-page); /* fond page, jamais de blanc pur */
+  border-right: 1px solid var(--color-line);
+  box-shadow: var(--shadow-pill); /* unique ombre de chrome (Elevation & Depth) */
+  outline: none; /* le focus du panneau est un passage clavier interne, pas un anneau visible */
+}
+
+.nav-drawer-header {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: var(--spacing-2);
+  padding: var(--spacing-1) var(--spacing-2) 0;
+}
+
+/* Mot de marque textuel en attendant story-renommage-mira — pas d'invention de logo. */
+.nav-drawer-brand {
+  font-size: var(--font-size-ui-sm);
+  font-weight: var(--font-weight-board-title);
+  color: var(--color-ink-muted);
+}
+
+/* « + » charbon rond : bouton-icône radius full ({colors.ink}, {rounded.full}). */
+.nav-drawer-add {
+  display: flex;
+  align-items: center;
+  justify-content: center;
+  width: 32px;
+  height: 32px;
+  padding: 0;
+  background: var(--color-ink);
+  color: var(--color-surface-base);
+  border: none;
+  border-radius: var(--radius-full);
+  font-size: 18px; /* glyphe « + » seul, pas une échelle typo — hors jetons de texte */
+  line-height: 1;
+}
+
+.nav-drawer-add:disabled {
+  opacity: 0.6;
+  cursor: default;
+}
+
+.nav-drawer-error {
+  padding-inline: var(--spacing-2);
+}
+
+.nav-drawer-nav {
+  display: flex;
+  flex-direction: column;
+  gap: 2px; /* resserrement volontaire des entrées — sous l'échelle d'espacement */
+}
+
+/* Entrée du drawer : ligne icône + label, transparent au repos, hover doux sunken. */
+.nav-drawer-item {
+  display: flex;
+  align-items: center;
+  gap: var(--spacing-3);
+  width: 100%;
+  padding: var(--spacing-2) var(--spacing-3);
+  background: transparent;
+  border: none;
+  border-radius: var(--radius-md);
+  color: var(--color-ink);
+  text-align: left;
+}
+
+.nav-drawer-item:hover:not(:disabled) {
+  background: var(--color-surface-sunken); /* hover doux — jeton existant */
+}
+
+/* Entrée réservée (Profil « bientôt ») : grisée et inerte, jamais cliquable. */
+.nav-drawer-item.is-disabled,
+.nav-drawer-item:disabled {
+  color: var(--color-ink-muted);
+  cursor: default;
+}
+
+/* Compte utilisateur ancré en bas (EXPERIENCE.md Drawer). */
+.nav-drawer-account {
+  margin-top: auto;
+  display: flex;
+  flex-direction: column;
+  gap: var(--spacing-1);
+  padding-top: var(--spacing-3);
+  border-top: 1px solid var(--color-line);
+}
+
+/* Menu compte : popover carte aplatie (radius lg « popovers menus » + ombre de chrome). */
+.nav-drawer-menu {
+  display: flex;
+  flex-direction: column;
+  gap: 2px;
+  padding: var(--spacing-1);
+  background: var(--color-surface-base);
+  border: 1px solid var(--color-line);
+  border-radius: var(--radius-lg);
+  box-shadow: var(--shadow-pill);
+}
+
+.nav-drawer-menu .nav-drawer-item {
+  padding: var(--spacing-2);
 }
\ No newline at end of file
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 924da47..3b7900e 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -2,12 +2,14 @@ import { useCallback, useEffect, useRef, useState } from 'react';
 import { ApiError, api, type BoardElement, type ImageHit } from '../api';
 import { pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type Viewport } from '../viewport';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
+import { NavDrawer } from '../components/NavDrawer';
 import { boardKeyAction, captureIds, commitGroupDrag, normalizeRect, planGroupDrag, selectAllIds, toggleId, type CommitEntry, type Rect } from '../selection';
 
 interface Props {
   boardId: string;
   pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
   onBack: () => void;
+  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
 }
 
 type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: NonNullable<BoardElement['payload']['shape']> };
@@ -69,7 +71,7 @@ function fitTextarea(node: HTMLTextAreaElement | null): void {
  * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
  * une div absolue en coordonnées monde.
  */
-export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
+export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
   const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
   const [loadError, setLoadError] = useState<string | null>(null);
   const [missing, setMissing] = useState(false);
@@ -82,6 +84,8 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
   const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
   const [editingId, setEditingId] = useState<string | null>(null);
   const [imagePanelOpen, setImagePanelOpen] = useState(false);
+  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
+  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
   const [toast, setToast] = useState<string | null>(null);
 
   const containerRef = useRef<HTMLDivElement | null>(null);
@@ -625,6 +629,15 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
   return (
     <div className="canvas-page">
       <header className="topbar topbar-e02">
+        {/* S2 : ☰ en tête de la topbar — navigation arrière Miro-like (REQ-03/REQ-04). */}
+        <button
+          type="button"
+          aria-label="Ouvrir la navigation"
+          aria-expanded={navDrawerOpen}
+          onClick={() => setNavDrawerOpen(true)}
+        >
+          ☰
+        </button>
         <button type="button" onClick={onBack}>← Mes boards</button>
         <strong>{board.name}</strong>
 
@@ -794,6 +807,14 @@ export function CanvasBoard({ boardId, pseudo, onBack }: Props) {
           </div>
         </div>
 
+        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
+        <NavDrawer
+          open={navDrawerOpen}
+          onClose={() => setNavDrawerOpen(false)}
+          pseudo={pseudo}
+          onLogout={onLogout}
+        />
+
         {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
       </div>
     </div>
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index c53cf52..e77826e 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -1,5 +1,6 @@
-import { useEffect, useState, type FormEvent } from 'react';
+import { useEffect, useRef, useState, type FormEvent } from 'react';
 import { ApiError, api, type Board } from '../api';
+import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
 
 interface Props {
   pseudo: string;
@@ -17,6 +18,9 @@ export function HomeView({ pseudo, onLogout }: Props) {
   const [loadError, setLoadError] = useState<string | null>(null);
   const [name, setName] = useState('');
   const [error, setError] = useState<string | null>(null);
+  // S2 : burger ☰ ouvrant le drawer partagé ; champ de recherche minimal (filtrage/`/` → S8).
+  const [drawerOpen, setDrawerOpen] = useState(false);
+  const searchRef = useRef<HTMLInputElement>(null);
 
   async function refresh() {
     try {
@@ -29,6 +33,11 @@ export function HomeView({ pseudo, onLogout }: Props) {
 
   useEffect(() => {
     void refresh();
+    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
+    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
+      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
+      searchRef.current?.focus();
+    }
   }, []);
 
   async function onCreate(event: FormEvent) {
@@ -51,6 +60,14 @@ export function HomeView({ pseudo, onLogout }: Props) {
   return (
     <div className="screen">
       <header className="topbar">
+        <button
+          type="button"
+          aria-label="Ouvrir la navigation"
+          aria-expanded={drawerOpen}
+          onClick={() => setDrawerOpen(true)}
+        >
+          ☰
+        </button>
         <strong>Mes boards</strong>
         <span className="muted">{pseudo}</span>
         <button type="button" onClick={() => void onLogout()}>Se déconnecter</button>
@@ -65,6 +82,14 @@ export function HomeView({ pseudo, onLogout }: Props) {
         {/* BRD-1 : un nom vide ou un échec API doivent être visibles, jamais silencieux. */}
         {error && <p className="error" role="alert">{error}</p>}
 
+        {/* S2 : pose du champ minimal au-dessus de la liste — aucun filtrage (S8). */}
+        <input
+          ref={searchRef}
+          type="search"
+          placeholder="Rechercher un tableau"
+          aria-label="Rechercher un tableau"
+        />
+
         {loadError && <p className="error">{loadError}</p>}
         {boards === null && !loadError && <p className="muted">Chargement…</p>}
         {boards !== null && boards.length === 0 && (
@@ -80,6 +105,15 @@ export function HomeView({ pseudo, onLogout }: Props) {
           ))}
         </ul>
       </main>
+
+      {/* Drawer partagé — sur l'accueil, « Rechercher » focuse le champ minimal ci-dessus. */}
+      <NavDrawer
+        open={drawerOpen}
+        onClose={() => setDrawerOpen(false)}
+        pseudo={pseudo}
+        onLogout={onLogout}
+        onSearch={() => searchRef.current?.focus()}
+      />
     </div>
   );
 }
\ No newline at end of file
diff --git a/app/web/src/components/NavDrawer.tsx b/app/web/src/components/NavDrawer.tsx
new file mode 100644
index 0000000..bed9c41
--- /dev/null
+++ b/app/web/src/components/NavDrawer.tsx
@@ -0,0 +1,218 @@
+import { useEffect, useRef, useState } from 'react';
+import { ApiError, api } from '../api';
+
+/** Clé sessionStorage : « Rechercher » depuis le board demande le focus du champ recherche de l'accueil. */
+export const FOCUS_SEARCH_SESSION_KEY = 'mira:focus-search';
+
+/** Nom par défaut fixe des tableaux créés via « + » (décision demandeur 2026-12-09). */
+const UNTITLED_BOARD_NAME = 'Tableau sans titre';
+
+interface Props {
+  /** État ouvert piloté par le parent — un NavDrawer est monté par surface (accueil et board). */
+  open: boolean;
+  onClose: () => void;
+  pseudo: string | null;
+  onLogout: () => void | Promise<void>;
+  /** Entrée « Rechercher » — l'accueil focuse son champ minimal ; défaut : accueil avec demande de focus. */
+  onSearch?: () => void;
+}
+
+/** Icônes outline 20 px dessinées à la main (aucune librairie d'icônes ajoutée — Design Notes du plan). */
+function IconHome() {
+  return (
+    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
+      <path d="M3 10.5 12 3l9 7.5" />
+      <path d="M5.5 9.5V21h13V9.5" />
+    </svg>
+  );
+}
+
+function IconBoards() {
+  return (
+    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
+      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
+      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
+      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
+      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
+    </svg>
+  );
+}
+
+function IconSearch() {
+  return (
+    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
+      <circle cx="11" cy="11" r="7" />
+      <path d="m20 20-3.8-3.8" />
+    </svg>
+  );
+}
+
+function IconUser() {
+  return (
+    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
+      <circle cx="12" cy="8" r="3.5" />
+      <path d="M5 20c1.2-3.2 3.9-4.5 7-4.5s5.8 1.3 7 4.5" />
+    </svg>
+  );
+}
+
+/** Navigation accueil par défaut : hash vide en v1 (« Mes tableaux » et « Accueil » pointent au même endroit). */
+function goHome() {
+  if (window.location.hash) window.location.hash = '';
+}
+
+/** « Rechercher » depuis le board : retour à l'accueil avec demande de focus du champ recherche. */
+export function goHomeRequestingSearch() {
+  window.sessionStorage.setItem(FOCUS_SEARCH_SESSION_KEY, '1');
+  if (window.location.hash) window.location.hash = '';
+}
+
+/**
+ * REQ-03/REQ-04 — drawer de navigation latéral partagé de 280 px, monté sur les deux surfaces.
+ * Il chevauche le contenu sans réduire le canvas (DESIGN.md Layout & Spacing) ; Échap et clic-hors
+ * ferment avec restitution du focus au déclencheur ; compte utilisateur ancré en bas.
+ */
+export function NavDrawer({ open, onClose, pseudo, onLogout, onSearch }: Props) {
+  const [menuOpen, setMenuOpen] = useState(false);
+  const [busy, setBusy] = useState(false);
+  const [error, setError] = useState<string | null>(null);
+  const panelRef = useRef<HTMLElement | null>(null);
+  /** Élément à l'origine de l'ouverture (☰/burger) — focus rendu ici aux fermetures. */
+  const triggerRef = useRef<HTMLElement | null>(null);
+  /** Garde de transition : capture/focus initiaux uniquement au false→true, jamais sur un
+   *  simple ré-execute d'effet (identité de onClose volatile côté parent). */
+  const wasOpenRef = useRef(false);
+
+  useEffect(() => {
+    if (!open) {
+      wasOpenRef.current = false;
+      return;
+    }
+    if (!wasOpenRef.current) {
+      wasOpenRef.current = true;
+      // Capturé avant que le focus ne rejoigne le panneau : c'est encore le déclencheur.
+      triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
+      setError(null);
+      setMenuOpen(false);
+      panelRef.current?.focus();
+    }
+
+    const closeAndRestoreFocus = () => {
+      onClose();
+      // Le déclencheur reste monté côté parent ; s'il a démonté (navigation), focus() est inerte.
+      triggerRef.current?.focus();
+    };
+
+    const onKey = (event: KeyboardEvent) => {
+      if (event.key === 'Escape') {
+        event.preventDefault();
+        // Phase capture + stopPropagation : Échap ne ferme QUE le drawer — la sélection du
+        // canvas derrière reste préservée (même principe qu'ImageSearchPanel, E02 REQ-06).
+        event.stopPropagation();
+        wasOpenRef.current = false;
+        closeAndRestoreFocus();
+      }
+    };
+    const stop = () => {
+      window.removeEventListener('keydown', onKey, true);
+    };
+    window.addEventListener('keydown', onKey, true);
+    return stop;
+  });
+
+  // Fermeture sur clic-hors : la couche intercepte le geste — aucune navigation ni sélection dessous.
+  function closeWithoutEffect() {
+    setMenuOpen(false);
+    onClose();
+    triggerRef.current?.focus();
+  }
+
+  async function onCreateBoard() {
+    if (busy) return;
+    setBusy(true);
+    setError(null);
+    try {
+      const board = await api.createBoard(UNTITLED_BOARD_NAME);
+      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
+    } catch (err) {
+      // Échec serveur : refus nommé visible, pas de navigation (REQ-04 / E01).
+      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
+    } finally {
+      setBusy(false);
+    }
+  }
+
+  if (!open) return null;
+
+  function entry(label: string, icon: React.ReactNode, action: () => void) {
+    return (
+      <button key={label} type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => { onClose(); action(); }}>
+        {icon}
+        <span>{label}</span>
+      </button>
+    );
+  }
+
+  async function onLogoutClicked() {
+    await onLogout();
+    setMenuOpen(false);
+    onClose();
+  }
+
+  return (
+    <>
+      <div className="nav-drawer-overlay" onClick={closeWithoutEffect} />
+      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Navigation" className="nav-drawer-panel">
+        <header className="nav-drawer-header">
+          {/* Mot de marque textuel existant en attendant story-renommage-mira (Design Notes du plan). */}
+          <span className="nav-drawer-brand">Whiteboard planning</span>
+          <button
+            type="button"
+            data-nav-drawer=""
+            className="nav-drawer-add"
+            onClick={() => void onCreateBoard()}
+            disabled={busy}
+            title="Nouveau tableau"
+            aria-label="Créer un nouveau tableau"
+          >
+            +
+          </button>
+        </header>
+
+        {error && <p className="error nav-drawer-error" role="alert">{error}</p>}
+
+        <nav className="nav-drawer-nav" aria-label="Navigation principale">
+          {entry('Accueil', <IconHome />, goHome)}
+          {entry('Mes tableaux', <IconBoards />, goHome)}
+          {entry('Rechercher', <IconSearch />, () => (onSearch ? onSearch() : goHomeRequestingSearch()))}
+        </nav>
+
+        {/* Compte utilisateur ancré en bas — menu Profil · Se déconnecter (EXPERIENCE.md). */}
+        <div className="nav-drawer-account">
+          {menuOpen && (
+            <div className="nav-drawer-menu" role="menu" aria-label="Menu du compte">
+              {/* Entrée réservée : doctrine « bientôt », inerte (plan story 2). */}
+              <button type="button" data-nav-drawer="" className="nav-drawer-item is-disabled" disabled aria-disabled="true">
+                Profil <span className="muted">(bientôt)</span>
+              </button>
+              <button type="button" data-nav-drawer="" className="nav-drawer-item" onClick={() => void onLogoutClicked()}>
+                Se déconnecter
+              </button>
+            </div>
+          )}
+          <button
+            type="button"
+            data-nav-drawer=""
+            className="nav-drawer-item nav-drawer-account-trigger"
+            aria-haspopup="menu"
+            aria-expanded={menuOpen}
+            onClick={() => setMenuOpen((v) => !v)}
+          >
+            <IconUser />
+            <span>{pseudo ?? '—'}</span>
+          </button>
+        </div>
+      </aside>
+    </>
+  );
+}
\ No newline at end of file
```
