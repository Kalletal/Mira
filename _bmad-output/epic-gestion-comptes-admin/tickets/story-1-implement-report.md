# Rapport d'implémentation — Story 1 « Onglets dans Paramètres et liste alphabétique compacte des comptes » (E01-S1)

**Date :** 2026-12-15 · **Baseline :** `98e6224` · **Plan de référence :** [story-onglets-dans-parametres-et-liste-alphabetique-compacte-des-c-plan.md](story-onglets-dans-parametres-et-liste-alphabetique-compacte-des-c-plan.md) (seule source de vérité)

---

## 1. Ce qui a changé, fichier par fichier

### `app/server/governance-routes.ts`

- Les deux `ORDER BY id` de `GET /api/admin/users` — branche avec filtre `?q=` et branche sans filtre — sont remplacés par **`ORDER BY pseudo COLLATE NOCASE ASC, id ASC`**, conforme au contrat epic « Story seam contracts » (annuaire A→Z insensible à la casse, sans troncature).
- Le commentaire de méthode cite désormais le contrat (« seul écart serveur au contrat d'epic », REQ-03) ; l'exclusion so-i-même (`id != self`), l'échappement LIKE et la garde `roleGate('admin')` sont inchangés.
- Aucun autre fichier serveur touché : `api.ts`, `role-gate.ts`, `app.ts` en lecture seule comme prévu par le Code Map (INV-1, INV-8 intacts).

### `app/web/src/components/SettingsDialog.tsx`

Transformation complète selon la matrice I/O et les Design Notes du plan :

- **Coque à onglets ARIA (REQ-01) :** `role="tablist"` (`aria-label="Sections des paramètres"`) avec deux boutons `role="tab"` (`Comptes` actif par défaut, `Redémarrage`), roving tabindex (`tabIndex 0/-1`), panneau unique rendu conditionnellement (`role="tabpanel"`, `aria-labelledby` sur l'onglet actif). Flèches ←/→ gérées dans le `onKeyDown` LOCAL des tabs (activation automatique + focus suivant l'onglet activé) — jamais dans l'écouteur captant global (couture AD-12 respectée). Aucun état réinitialisé au changement d'onglet : `query`, `restartAt`, `restartFeedback` survivent aux bascules.
- **Chargement complet dès l'ouverture (REQ-03) :** l'effet sur `query` appelle toujours `refresh(trimmed)` — immédiat pour q vide (liste complète A→Z au montage et au vidage du filtre), debounced 300 ms pour les saisies non vides. Hint d'indice, constante **`MAX_RESULTS = 8` supprimée** et note de plafond retirées (« sans troncature », exigence architecturale).
- **Skeleton (REQ-03) :** 4 lignes `.settings-skeleton-row` avec largeurs `['46%','34%','58%','40%']` (maquette 1:1) rendues pendant tout le chargement initial (`accounts === null && !error`) — jamais d'état vide en vol. Conteneur `role="status"` + `aria-label="Chargement des comptes"`.
- **États vides distincts (REQ-20) :** liste complète vide → « Aucun autre compte enregistré. » ; recherche sans correspondance → « Aucun compte ne correspond à « {recherche} ». » — aucun des deux ne déclenche de bannière d'erreur. Bannière serveur verbatim conservée, repositionnée dans le panneau Comptes au-dessus de la liste (EXPERIENCE §Component Patterns).
- **Zone bornée (REQ-02) :** liste enveloppée dans `.settings-list-box` (hauteur fixe 240 px, défilement interne) ; plus de `slice(0, MAX_RESULTS)` — la liste complète est rendue.
- **Coutures story 2 préparées :** signature `refresh(q, opts?: { preserveError?: boolean })` (ne remet `error` à `null` au succès que si l'option n'est pas demandée ; comportement S1 inchangé car aucun appelant ne passe l'option) et focus initial sur la recherche extrait dans un **effet de montage dédié** dissocié de l'écouteur captant `keydown`.
- **Redémarrage hébergé intact (INV-8, REQ-21) :** même texte d'aide, mêmes contrôles (« Redémarrer maintenant (30 s) », champ heure exacte, « Planifier » verrouillé à champ vide), même `restartFeedback` (`role="status"`) ; aucun appel `/api/admin/update/restart` modifié.
- **Deux bugs réels corrigés en cours de route** (découverts par la recette E2E puis la revue visuelle, cf. §3) :
  1. Les flèches ←/→ étaient avalées par le `stopPropagation()` inconditionnel de l'écouteur captant global avant d'atteindre le `onKeyDown` des tabs → les deux flèches sont désormais laissées passer (`isTabArrow`) ; tout le reste continue d'être arrêté (rien ne descend au board). Vérifié qu'AUCUN autre consommateur de ces flèches n'existe dans l'app.
  2. L'effet `[tab]` qui focalise la recherche volait le focus du roving-tablist lors d'une bascule clavier → drapeau `tabSwitchViaArrows` : les flèches gardent le focus sur l'onglet activé (EXPERIENCE §barre d'onglets), montage/clics vers Comptes focalisent la recherche.

### `app/web/src/styles.css`

- **`.settings-tabs` / `.settings-tab`** — barre soulignée façon Miro calquée sur la maquette : filet global `1px solid {colors.line}`, onglet actif encre 600 souligné `2px solid {colors.primary}`, inactif encre atténuée 500, survol inactif `{colors.surface-sunken}`, focus visible replié interne (`outline-offset: -2px`).
- **`.settings-tabpanel { min-height: 323px }`** — corps d'onglet à hauteur stabilisée : **0 px de saut vertical** entre Comptes et Redémarrage (REQ-02).
- **`.settings-list-box { height: 240px; min-height: 120px; overflow-y: auto }`** + filets haut/bas `{colors.line}` — zone scrollable bornée à défilement interne ; la règle `.settings-list` perd son `overflow-y` (le défilement appartient désormais à la boîte) ; l'ancienne règle morte `.settings-section` est supprimée.
- **`.settings-empty-state`, `.settings-skeleton-list/-row`, `.skel-bar`, `.skel-bar-action`** — squelettes en `{colors.surface-sunken}`, sans animation (Design Notes : « sans animation requise ») ; les jetons s'inversent seuls en thème sombre.
- **Garde CSS EXPERIENCE.md :** `:not([data-settings-ctl])` ajouté à la règle globale `button:not(…)` (sans quoi sa spécificité blanchissait l'onglet actif) ; attribute `data-settings-ctl=""` posé sur les deux tabs dans le TSX.
- **Correctif revue visuelle (thème sombre)** — voir §4 : `.settings-search-input { background: var(--color-surface-base); color: var(--color-ink) }` + `[data-theme='dark'] .settings-panel { color-scheme: dark }`, conforme au plancher d'accessibilité EXPERIENCE (« les champs `input` de Paramètres utilisent background: var(--color-surface-base) … avec color-scheme: dark »).

### `app/server/tests/governance.test.ts`

- Nouveau test **« Annuaire A→Z : tri pseudo COLLATE NOCASE ASC sans q ni avec q »** : admin appelant + 3 pairs insérés en ordre mélangé à casse variée (`Willy-Up`, `alice-Lower`, `bruce-Mid`). Attendu différemment de l'ordre d'insertion ET du tri binaire (les majuscules ASCII y précéderaient les minuscules). Filtre `?q=R` : correspondances renvoyées triées A→Z de même (`alice-Lower`, `bruce-Mid`) ; so-i-même exclu. Tous les tests existants restent verts (pseudos alice/bob/carole compatibles NOCASE, comme l'annonçait le Code Map).

### `app/web/tests-e2e/settings-onglets-comptes.spec.ts` (nouveau, 8 tests en mode serial)

Couverture de chaque ligne de la matrice :

1. **Gardes serveur verbatim (REQ-05/INV-1)** — fetch brut sans cookie → `401 {error:'Non authentifié.'}` ; session non-admin (cookie capté depuis l'en-tête Set-Cookie, puis compte supprimé) → `403 {error:'Réservé aux administrateurs.'}`.
2. **Seed** — admin inscrit via `/api/register` + promotion SQLite directe (recette nav-settings-entry) ; les résidus de la base éphémère sont nettoyés (`PRAGMA foreign_keys = OFF` sur cette connexion externe uniquement, documenté) puis 15 comptes posés par INSERT direct dont deux jokers LIKE (`joker_underscore`, `pct%sign`).
3. **Ouverture (REQ-03/-02/AD-12)** — route Playwright retardant le premier appel pour rendre le skeleton observable en toutes sécurité : focus initial sur la recherche, 4 lignes `.settings-skeleton-row`, puis annuaire COMPLET de 15 lignes (au-delà de l'ancien plafond de 8) dans l'ordre A→Z attendu strictement, so-i-même exclu ; boîte mesurée à `240 px` avec défilement interne réel (`scrollHeight > clientHeight`, `overflow-y: auto`).
4. **Onglets (REQ-01/-21/AD-12)** — rôles ARIA et `aria-selected` ; bascule au clic vers Redémarrage avec contrôles intacts (« Planifier » désactivé à champ vide) ; **saut vertical mesuré < 1 px** avant/après bascule ; flèche ← : bascule vers Comptes ET focus sur l'onglet activé (`#settings-tab-comptes`) ; conservation de l'état du filtre à travers un voyage Comptes → Redémarrage → Comptes ; confinement Tab sur 6 pressions (focus toujours dans `[data-settings-dialog]`) ; Échap referme sans fuite.
5. **Filtre (REQ-04/-03)** — « % » littéral → seule `pct%sign` ; « _ » littéral → seul `joker_underscore` (pas de joker générique) ; fragment casse libre (`zULU` → `Zulu-13`) ; vidage du filtre → rechargement immédiat des 15 lignes triées A→Z ; anti-course : dernière frappe qui gagne.
6. **Rang (REQ-06)** — bouton bascule unique sur `Kilo-2` : Promouvoir → badge « Administrateur » + libellé « Rétrograder » ; rétrogradation → retour à l'état, rang relu du stock serveur.
7. **Thème sombre (REQ-01/-02)** — préférence `mira.theme=dark` posée avant le script anti-flash : `html[data-theme='dark']`, panneau en `rgb(35, 36, 39)` (`--color-surface-base-dark`), annuaire complet A→Z, boîte 240 px scrollable, bascule d'onglets sans saut.
8. **États vides + dernier admin (REQ-20, INV-1)** — retrait de tous les comptes tiers : « Aucun autre compte enregistré. » sans bannière ; refus `409 {error:'Au moins un administrateur est requis.'}` prouvé au niveau HTTP sur le compte appelant seul (inatteignable par l'UI puisque so-i-même est exclu de la liste — commentaire explicite dans la spec) ; onglet Redémarrage revérifié intact.

---

## 2. Comment j'ai vérifié — commandes et résultats exacts

Toutes les commandes depuis `/home/gilles/Documents/ProjetsIA/Miro/app` (section **Verification** du plan).

### Typecheck

```
$ npm run typecheck
> tsc --noEmit
→ exit 0, 0 erreur TypeScript
```

### Tests serveur (tri A→Z nouveau + non-régression gardes et redémarrage)

```
$ node --import tsx --test server/tests/governance.test.ts server/tests/restart.test.ts
ℹ tests 25
ℹ suites 3
ℹ pass 25
ℹ fail 0
ℹ duration_ms ~1400
→ TOUS VERTS, dont le nouveau test « Annuaire A→Z : tri pseudo COLLATE NOCASE ASC » et
  l'intégralité de server/tests/restart.test.ts (contrat /api/admin/update/restart inchangé).
```

### E2E — recette exacte du plan (les deux specs)

```
$ npx playwright test web/tests-e2e/settings-onglets-comptes.spec.ts web/tests-e2e/nav-settings-entry.spec.ts
settings-onglets-comptes.spec.ts ........ 8/8 ✓  (gardes, seed, skeleton+annuaire, onglets,
                                                   filtre jokers, rang, thème sombre, états vides)
nav-settings-entry.spec.ts test 2 ....... ✓     (non-admin : aucune entrée Paramètres + 403 serveur)
nav-settings-entry.spec.ts test 1 ....... ✘     ← ÉCHEC PRÉEXISTANT, voir §5
9 passed / 1 failed — le seul échec est indépendant de cette story (preuve à l'appui en §5).
```

### Revue visuelle via chrome-devtools-mcp (directive demandeur 2026-12-15)

Boucle itérative exigée par les Implementation Notes, réalisée sur **l'app réelle** :

1. Serveur réel lancé isolément (`PORT=4310 DB_PATH=/tmp/mira-visual.db`), admin `Admin-Visu` (premier compte → admin automatique) + 15 comptes posés en base (dont jokers).
2. Connexion via l'UI dans un onglet dédié Brave, ouverture de `Paramètres`, captures d'écran :
   - **Clair / Onglet Comptes** — conforme maquette : barre `.settings-tabs` avec soulignement primary sous « Comptes », recherche focalisée, liste A→Z (`joker_underscore` en tête) dans la boîte bornée ~6 lignes + ascenseur interne. ✓
   - **Sombre / Onglet Comptes** — BUG TROUVÉ : le champ de recherche rendait un fond BLANC natif sur le thème sombre (le CSS global `input` ne pose aucun background et l'app ne déclare `color-scheme` nulle part), violation du plancher d'accessibilité EXPERIENCE §Accessibilité.
   - **Correctif appliqué** (`styles.css`, cf. §1) puis rebuild + re-revue : champ sombre `{colors.surface-base}` avec placeholder lisible. ✓ (itération bug → correction → re-revue respectée)
   - **Sombre / Onglet Redémarrage** — contrôles intacts et natifs sombres (`color-scheme: dark`), « Planifier » verrouillé, corps de panneau à hauteur identique à Comptes. ✓
3. Nettoyage complet : onglet MCP fermé, serveur 4310 tué (PIDs vérifiés via `/proc/*/environ`, les propres serveurs dev de l'utilisateur intacts), fichiers temporaires supprimés, port re-vérifié libre.

---

## 3. Ce qui reste incomplet ou risqué

### 3.1 Échec PRÉEXISTANT dans `nav-settings-entry.spec.ts` (non causé par cette story) — preuve

- **Symptôme :** le premier test (« l'administrateur la voit entre Accueil et Mes tableaux… ») échoue sur une assertion de liste stricte des entrées du drawer : la spec attend exactement `['Accueil', 'Paramètres', 'Mes tableaux', 'Rechercher']` alors que le rendu contient désormais **« Favoris »** entre « Accueil » et « Paramètres ».
- **Origine :** Story S11 (« navigation vers la page Favoris »,REQ-34) a ajouté l'entrée `Favoris` JUSTE APRÈS Accueil dans les deux surfaces (`app/web/src/components/NavDrawer.tsx`, commentaire « Story S11 — « Favoris » JUSTE APRÈS Accueil … (REQ-34) ») **sans mettre à jour la liste de libellés stricte** de `nav-settings-entry.spec.ts`. Le code S11 fait partie du baseline `98e6224` (commit courant avant mes changements).
- **Preuve d'antériorité :** j'ai retiré temporairement mes seuls changements sources (`git stash push -- app/server/governance-routes.ts app/web/src/components/SettingsDialog.tsx app/web/src/styles.css`, mon arbre de travail ne contenait QUE ces fichiers modifiés + la spec non suivie), puis relancé :

```
$ npx playwright test web/tests-e2e/nav-settings-entry.spec.ts   # SANS mes changements
  ✘ l'administrateur la voit entre Accueil et Mes tableaux …   (échec identique)
  ✓ un compte NON administrateur ne voit aucune entrée « Paramètres » …
1 failed, 1 passed
$ git stash pop   # mes changements restaurés intacts
```

  L'échec est donc strictement identique sur le baseline nu : **préexistant**, hors périmètre de cette story (le plan interdit de toucher au masquage client / à la nav ; corriger la spec S11 relève d'un ticket séparé).
- **Recommandation :** ouvrir un petit ticket « mettre à jour nav-settings-entry.spec.ts pour l'entrée Favoris » avant de traiter la suite e2e comme un signal rouge/vert fiable.

### 3.2 Autres points à connaître

- **Aucun POST réel vers `/api/admin/update/restart` en E2E :** cliquer « Redémarrer maintenant (30 s) » tuerait réellement le serveur de test et enchaînerait des échecs. L'intégrité de l'onglet est prouvée par le DOM/verbatim + la couverture serveur `server/tests/restart.test.ts` — exactement comme l'indiquait le Code Map du plan (« Pas de spec redémarrage E2E existante »). Risque résiduel nul sur INV-8 (contrat testé côté serveur, composant hébergé sans modification logique).
- **Spécificité e2e :** ma spec est en `mode: serial` et effectue un nettoyage volontaire de la table `users` de la base éphémère (connexion externe `PRAGMA foreign_keys = OFF`, documenté dans le fichier). Sans impact pour les autres specs (chacune s'auto-enregistre), mais à savoir si l'on factorise des fixtures partagées un jour.
- **Refus 409 « dernier administrateur » :** inatteignable par l'UI par construction (soi-même exclu de la liste → aucune ligne ne peut viser l'unique admin restant) ; sa verbatimatilité est prouvée au niveau HTTP dans la spec et côté serveur dans `governance.test.ts`. Le scénario « bannière affichant le 409 » de la matrice reste donc couvert fonctionnellement par les deux preuves combinées, pas par un clic utilisateur.
- **Frontmatter du ticket laissée intacte** (`status: in-progress`, champs review vides) : les logs/fields de revue sont possédés par ton workflow BMad (steps 02–04), pas modifiés ici.

### 3.3 Récapitulatif des fichiers livrés

| Fichier | Nature |
| --- | --- |
| `app/server/governance-routes.ts` | tri A→Z NOCASE (+ commentaire contrat) |
| `app/web/src/components/SettingsDialog.tsx` | coque à onglets, chargement complet, skeleton, états vides, coutures S2 |
| `app/web/src/styles.css` | onglets, panneau stabilisé 323 px, boîte 240 px, squelettes, garde `[data-settings-ctl]`, correctif champs sombre |
| `app/server/tests/governance.test.ts` | +1 test tri A→Z (avec et sans q) |
| `app/web/tests-e2e/settings-onglets-comptes.spec.ts` | nouvelle spec E2E, 8 tests serial |

Aucune migration, aucun fichier d'api (`web/src/api.ts`, routes restart/update), aucune règle promotion/rétrogradation ou garde de rôle touchés — conformité aux « Never » du plan vérifiée.