---
title: 'Le drawer de navigation latéral relie accueil, board et compte comme Miro'
type: feature
ticket: '2'
created: '2026-12-09'
status: built
baseline_revision: '7a3ef87'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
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
- [x] `app/web/src/components/NavDrawer.tsx` -- nouveau composant drawer : overlay + panneau 280 px, état ouvert piloté par le parent, Échap → onClose avec restitution du focus au déclencheur (réf. stockée à l'ouverture), clic sur la couche hors-panel → fermeture sans effet ; entrées Accueil/Mes tableaux/Rechercher en icônes outline SVG inline (aucune dépendance d'icône ajoutée), « + » charbon rond créant « Tableau sans titre » puis ouvrant le board, compte pseudo ancré bas ouvrant le menu Profil (grisée « bientôt », inerte) · Se déconnecter -- REQ-03/REQ-04
- [x] `app/web/src/App.tsx` -- extraire le handler de logout existant en variable partagée et le passer à HomeView ET CanvasBoard (même fonction : `api.logout()` best-effort puis `setPseudo(null)`) -- réutiliser le flux auth sans le redessiner
- [x] `app/web/src/views/HomeView.tsx` -- burger ☰ en tête de topbar ouvrant NavDrawer ; câblage des entrées (Accueil/Mes tableaux → accueil, Rechercher → champ recherche) ; pose du champ de recherche minimal au-dessus de la liste (`placeholder « Rechercher un tableau »`, ref exposée pour le focus — aucun filtrage, S8) ; « Se déconnecter » de la topbar existante conservé tel quel (pas de régression accueil)
- [x] `app/web/src/views/CanvasBoard.tsx` -- bouton ☰ en tête de la topbar e02 ouvrant le NavDrawer partagé, câblage des entrées (navigation = hash uniquement) ; logique canvas/gestes non touchée
- [x] `app/web/src/styles.css` -- styles `.nav-drawer*` exclusivement en variables `:root` S1 : panneau 280 px fond `--color-surface-page`, couche overlay, entrées avec hover doux `--color-surface-sunken`, « + » charbon rond (`--color-ink`, radius full), menu compte -- REQ-01 épopée
- [x] `app/docs/manual-tests.md` -- section « Drawer de navigation » reprenant la table de vérification de la story (ouverture des deux surfaces, Échap/clic-hors + focus rendu, trois entrées, déconnexion + reconnexion, bouton « + »)

**Acceptance Criteria:**
- REQ-03: WHEN le drawer est ouvert depuis l'une ou l'autre surface et que l'utilisateur appuie sur Échap ou clique hors du panneau, l'app shall fermer le drawer et rendre le focus au déclencheur, sans réduire le canvas.
- REQ-04: WHEN l'utilisateur choisit Se déconnecter dans le menu compte du drawer, l'app shall terminer la session via le flux existant et afficher AuthView ; une reconnexion ultérieure must fonctionner.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Revue quick exécutée par session externe (prompt autonome quick-lens-prompt.md), 10 findings. Verdicts rendus contre le code au baseline du run ; tous traités en `patch` appliqué dans la foulée (pas de sous-agent step-03 à ré-engager — correctifs posés directement, vérification relancée : npm test 51/51 + build OK).

| # | Finding (résumé) | Verdict | Route | Preuve / traitement |
|---|---|---|---|---|
| 1 | REQ-03 « focus visible à l'intérieur » : panneau focalisé avec `outline: none`, anneau absent à l'ouverture | low — réel pour la navigation clavier | patch | Confirmé dans styles.css (règle `outline:none` supprimée du panneau). Corrigé : `.nav-drawer-panel:focus-visible { outline: 2px solid var(--color-primary) }`. |
| 2 | Raccourcis canvas actifs derrière le drawer modal (`Suppr` supprime, `Ctrl+A`, Espace arme le pan) | **high** — suppression serveur possible sans intention visible | patch (groupe avec #5) | Confirmé : listener window de CanvasBoard ne teste pas l'état du drawer. Corrigé SANS toucher CanvasBoard (boundary Never) : keydown capture de NavDrawer fait `stopPropagation()` inconditionnel tant que le drawer est ouvert — activation native des boutons du panneau préservée. |
| 3 | Déconnexion depuis un board : hash résiduel sur AuthView + montage transitoire de CanvasBoard/getBoard à la reconnexion | low — flash + fetch obsolète, récupération correcte ensuite | patch | Confirmé dans App.tsx (`hash` d'état jamais vidé). Corrigé : handleLogout vide `window.location.hash` ET `setHash('')`. |
| 4 | Menu compte : DOM inversé (Tab sort du drawer), `role="menu"` sans `menuitem` possédés | low — a11y tabulation/ARIA | patch | Confirmé. Corrigé : déclencheur d'abord dans le DOM (+ `.nav-drawer-menu { order: -1 }` pour l'ordre visuel) ; `role="menu"`/`aria-haspopup` retirés au profit d'une disclosure simple, Tab suit trigger → Profil → Se déconnecter. |
| 5 | `aria-modal` sans confinement du focus : Tab/Maj+Tab sortent derrière le voile | **high** (même groupe que #2 — racine commune « modal non confiné ») | patch | Confirmé : rien n'inertait l'arrière-plan. Corrigé dans NavDrawer : cycle Tab borné aux focusables du panneau (`FOCUSABLE_SELECTOR`), tout focus extérieur ramené au panneau. |
| 6 | `document.activeElement`Capturé en effet → non fiable au clic souris Safari/Firefox mac ; restitution du déclencheur absente | low — clavier non affecté, souris oui sur ces navigateurs | patch | Réel (comportement historique documenté). Corrigé : les deux vues font `e.currentTarget.focus()` avant d'ouvrir ; la capture activeElement reste le filet. |
| 7 | États `error`/`menuOpen` non purgés à la fermeture → flash + ré-annonce `role="alert"` à la réouverture | low — visuel/audio transitoire | patch | Confirmé (reset seulement dans l'effet d'ouverture, après commit). Corrigé : `dismiss()` purge error+menuOpen sur tous les chemins de fermeture. |
| 8 | `font-size: 18px` hardcodé sur « + » — enfreint la contrainte Always « jetons :root uniquement » (REQ-01 épopée) | low — dérive de design-system, déviation directe d'une contrainte gelée | patch | Confirmé. Corrigé : glyphe texte remplacé par icône SVG outline inline (`IconPlus`), aucune typo posée. |
| 9 | Course `onCreateBoard` : navigation/setError après fermeture ou déconnexion pendant l'await | low — nécessite réseau lent + action rapide | patch | Réel (aucune garde post-await). Corrigé : garde `if (!wasOpenRef.current) return;` avant hash et setError. |
| 10 | Pseudo long (≤ 64 car.) comprime IconUser et déborde du panneau 280 px sans troncature | low — cosmétique, pseudo adversarial | patch | Réel. Corrigé : `.nav-drawer-pseudo` ellipsis + `.nav-drawer-item > svg { flex-shrink: 0 }`. |

Aucun finding `false`/`maybe-false`, aucune route intent_gap/bad_plan (boundary « canvas non touchée » respectée par tous les correctifs : confinement 100 % côté NavDrawer).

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
- Section « Drawer de navigation » de `app/docs/manual-tests.md` jouée depuis les deux surfaces : ouverture ☰/burger, Échap et clic-hors avec focus rendu au déclencheur, trois entrées dont Rechercher focuse la recherche de l'accueil, menu compte → déconnexion puis reconnexion, « + » crée et ouvre un tableau vierge.