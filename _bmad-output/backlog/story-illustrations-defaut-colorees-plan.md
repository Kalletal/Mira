---
title: 'Illustration colorée par défaut sur les tuiles des récents'
type: feature
ticket: 'story-illustrations-defaut-colorees'
created: '2026-12-11'
status: built
baseline_revision: '26dc9a3'
route: 'full'
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [adversarial, edge-case-hunter, verification-gap]
review_loop_iteration: 0
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, OKR-2

**Problem:** Les tuiles « éléments récents » affichent le quadrillage fin du board comme aperçu par défaut ; le demandeur veut, comme Miro (vignettes = illustrations colorées, jamais le contenu réel), une composition colorée dans l'esprit de marque sur chaque tuile sans vignette personnalisée.

**Approach:** Générer une composition géométrique colorée en SVG inline, choisie de façon déterministe à partir de l'identité du board (hash de `board.id`) — stable entre rechargements sans stockage, conforme aux couleurs de marque et aux deux thèmes.

## Boundaries & Constraints

**Always:** Aucune invariant INV-N déclarée par la ticket ; les règles d'invariant viennent de `story-tuiles-recents-miro` (done) : vue liste `{components.board-row}`, ouverture des boards (`#/board/{id}`), préférence d'affichage persistée — tout doit rester intact.

**Never:** Ne pas rendre le contenu réel du board (non-goal validé 2026-12-11). Ne pas toucher à la vignette personnalisée / zone upload — c'est la story sœur `story-vignettes-personnalisees-miro`, qui réinitialisera vers l'illustration livrée ici. Ne pas modifier la recette grille fine partagée de `.template-preview` (cartes templates inchangées).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | HAPPY_PATH | Vue tuiles, board sans vignette personnalisée | Composition colorée (SVG inline, couleurs de marque) sur toute la surface `.tile-thumb` ; plus aucun quadrillage vide seul ; badge pastille conservé | Aucune erreur attendue |
| REQ-02 | STABILITY | Même `board.id` rechargé / revisité | Même hash → même composition et mêmes teintes à chaque affichage (fonction pure, sans stockage) | — |
| REQ-01/Edge | EDGE_CASE | `board.id` quelconque : vide, long, caractères spéciaux/unicode | Hash défini pour toute chaîne ; rendu jamais de crash ni SVG invalide | Aucune exception propagée au rendu des tuiles |
| REQ-03 | SKELETON | Chargement en cours (`boards === null`) en vue tuiles | Le squelette garde le gabarit `.recent-tile` complet, aperçu 16/9 identique à la tuile peuplée → zéro re-layout au peuplement | — |

</frozen-after-approval>

## Code Map

- `app/web/src/views/HomeView.tsx` -- Tuiles récents vers ligne 300 : `.tile-thumb` ne porte aujourd'hui que le badge (l'aperçu vient du fond CSS). Squelettes lignes ~254–268 — géométrie intouchable. Pattern SVG inline existant : vignette template `.template-thumb-grid` (toujours donner width/height explicites au svg).
- `app/web/src/styles.css` -- Recette grille PARTAGÉE `.template-preview, .tile-thumb` vers ligne 368 : sortir `.tile-thumb` du sélecteur partagé. Tokens `:root` lignes 9–24 et `[data-theme='dark']` lignes 78–89 (primary/brand-yellow traversent les thèmes). Tuiles lignes ~485–530.
- `app/web/src/tileArt.ts` -- NOUVEAU module pur (convention src/, importable sans DOM comme `theme.ts`) : hash + données de compositions.
- `app/web/tests/theme.test.ts` -- Gabarit du test node:test sur module pur (+ garde « hors DOM »).
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- Palette : bleu `#4262FF`, jaune `#FFD302`+pâle `#FFF6C9`, encre `#1A1B1E` ; cartes aplaties.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/tileArt.ts` -- CRÉER un module pur : hash stable de chaîne (type FNV-1a, arithmétique 32-bit) + fonction `tileArtFor(boardId)` retournant `{ composition: number, paletteIndex: number }` ; données des compositions en tableaux primitifs purs (rects/cercles/path avec références de jetons couleur), N≥4 compositions variées et palettes dérivées de la marque. Aucune dépendance DOM/React.
- [x] `app/web/src/views/HomeView.tsx` -- RENDRE dans `.tile-thumb` un SVG inline 16/9 piloté par `tileArtFor(board.id)` : formes colorées plein cadre, fills en `var(--tile-art-*)`, badge pastille existant conservé tel quel ; listes et squelettes inchangés.
- [x] `app/web/src/styles.css` -- DÉTOURER `.tile-thumb` de la recette grille partagée (`.template-preview` seul), lui donner bordure + rayon + fond neutre surface-base existants, ajouter les jetons `--tile-art-*` dans `:root` et ajustements lisibles sous `[data-theme='dark']` ; géométrie (aspect-ratio 16/9) strictement inchangée pour REQ-03.
- [x] `app/web/tests/tileArt.test.ts` -- TESTER le module : déterminisme (même id → même sortie, ×2 appels), unicité des compositions couvrant tous les indices/palette valides sur un échantillon d'ids, ids limites (`''`, unicode, long) sans exception ni NaN ; suivre le gabarit `theme.test.ts`.

**Acceptance Criteria:**
- REQ-01: WHEN un board sans vignette personnalisée s'affiche en tuile THEN il montre une composition colorée aux couleurs de marque lisible sur les thèmes clair et sombre, jamais le quadrillage vide seul.
- OKR-2 (mesure) : WHEN la vérification manuelle des deux cas du table est rejouée THEN les critères « plus aucun quadrillage vide seul » et « illustration stable entre rechargements » sont observés à l'identique sans outil supplémentaire.

## Implementation Notes

- Implémenté directement (pas de sous-agent d'implémentation disponible dans cette session).
- Fichiers : nouveau module pur `tileArt.ts` (hash FNV-1a 32 bits + lot GELÉ de 5 compositions × 3 fonds) ; composant exporté `TileThumbArt` rendu dans `.tile-thumb` depuis HomeView ; recette grille partagée scindée — `.template-preview` seule la conserve, `.tile-thumb` prend bordure/overflow propres ; jetons `--tile-art-*` ajoutés en `:root` et `[data-theme='dark']`.
- Décision : teintes de marque traversantes (bleu/jaune sans -dark) ; fonds pastel remplacés par des tons profonds en sombre — le JS ne connaît que les jetons.
- Tests : 8 nouveaux cas dans `web/tests/tileArt.test.ts` dont rendu statique via react-dom/server (pattern déjà utilisé hors DOM) et liaison CSS anti-régression à la manière de theme.test.ts. Correction en cours de route : regex du test qui attrapait `.recent-tile:hover .tile-thumb`, jeton bg double-préfixé.
- Vérification : `npm run typecheck` OK ; suite complète 181/181 au vert (dont tile-art).

## Plan Change Log

## Review Triage Log

### Itération 0 — rapport des lentilles collé par l'opérateur (2026-12-11)

Lenses adversarial / edge-case-hunter / verification-gap, inspection seule ; invites externalisées (aucun sous-agent relecteur dans la session de build). Verdicts rendus après vérification contre le code réel du dépôt. Aucun `intent_gap` ni `bad_plan` → pas de loopback.

| Constat | Verdict | Preuve / route |
| --- | --- | --- |
| ADV-1 + ECG-E1 (garde non-string `tileArtFor`) | false — rejeté | `board.id` est toujours un `crypto.randomUUID()` serveur (`app/server/app.ts:276`) persisté en colonne SQL `id TEXT PRIMARY KEY` NOT NULL (`db.ts:74`) : aucun chemin atteignable ne donne un id non-string ; la promesse gelée porte sur « toute chaîne », tenue et testée. Refusé par réfutation, pas de garde ajoutée. |
| ADV-2 + ECG-E2 (rotate ignoré sur cercle) | false — rejeté | Faire tourner un cercle parfait autour de son centre est une identité géométrique pour un aplaplats sans stroke : le « divergence silencieuse » décrite produirait un rendu au pixel identique ; aucune asymétrie n'existe dans le modèle `TileShape` (fills pleins). Refusé par réfutation. |
| ADV-3 + VG-V3 (SVG sans width/height, classe non pinnée) | low → **patch** | Constat exact : le dimensionnement ne repose que sur la classe `.tile-thumb-art` et l'exemple du plan porte des dimensions explicites ; retirer la classe ferait régresser REQ-03 sans test rouge. Patch appliqué : attributs `width/height` alignés sur l'exemple du plan + pin de la classe dans le test markup + pin CSS absolute/inset. |
| ADV-4 (hex dupliquant des jetons existants) | low → **patch** (groupe avec ADV-5) | Règle « source de vérité unique » bien présente en tête de `styles.css` ; `#fbfaf8`/`#303134` recopiaient surface-page / sunken-dark sans lien. Patch : références `var()` exactes (et cf. A6 qui redéfinit aussi la valeur). |
| ADV-5 (couplage au jeton badge + double indirection -dark) | low → **patch** (même groupe que ADV-4, même cause racine : câblage ad-hoc des jetons décoratifs) | Constat exact : re-styler les badges repeindrait toutes les tuiles. Patch : valeurs dédiées `#fff6c9` / `#4a3f10` commentées « dérivations de marque, volontairement non câblées au jeton badge » ; le test de comptage (2 définitions) reste valide tel quel. |
| A6 (formes paper quasi invisibles sur fond bg-warm clair) | medium → **patch** | Constat exact et utilisateur-fréquent : ~1/3 des fonds tirés rendait blanc-sur-blanc cassé (`#ffffff` vs `#fbfaf8`) ; FLOW_BARS se dégradait le plus. Patch : `--tile-art-bg-warm` clair := `var(--color-surface-sunken)` (#f4f3f0) — la hiérarchie « carte blanche > section creuse » est précisément le pattern DESIGN.md (carte flottante sur sunken), lisible aux deux thèmes ; sombre reste sunken-dark via jeton. |
| ADV-7 (Change Log vide, compteurs frontmatter) | rejeté — porteur aucun défaut de code | Rejeté selon la règle « finding sur le plan nommant aucun défaut dans le code » ; la tenue du log est faite mécaniquement par cette section et `lenses_ran` mis à jour. |
| ADV-8 (couverture conjointe 5×3 jamais assertée) | low → **patch** | Exact : seuls les marges étaient assertées. Vérifié hors test : FNV-1a couvre les 15/15 couples sur l'échantillon `board-${i}` ET sur des ids type UUID (simulation). Patch : assertion des 15 couples entiers dans le test Diversité. |
| ADV-9 (test qui importe toute HomeView) | false — rejeté | L'import est vérifié sain aujourd'hui (suite 181/181 avec ce test au vert) ; un futur effet de bord au chargement d'un module importé casserait bruyamment la suite entière, pas une dérive silencieuse propre à ce test. Extraction = refactor hors correctif minimal ; couplage accepté et documenté en note. |
| ADV-10 (coquille « repliqat » dans l'invitation) | rejeté — artefact de process, pas code | Corrigé quand même dans le fichier d'invite (« intégré inline ») pour propreté documentaire ; aucune conséquence sur le livrable. |
| VG-V1 (adoption non prouvée : retirer `<TileThumbArt/>` de la vue ne casse aucun test) | medium → **patch** | Gap pré-vérifié accepté tel que filing : grep tests confirme qu'aucun assert ne couvre l'insertion dans la vue. Patch : lecture du source `HomeView.tsx` à la manière des tests de liaison CSS/index.html du repo + regex d'adoption `span.tile-thumb … TileThumbArt`. |
| VG-V2 (regex anti-régression CSS contournable au reformattage ; conservation grille `.template-preview` non vérifiée) | low → **patch** | Exact : le motif figeait « virgule + saut de ligne ». Patch : parcours format-tolérant des règles CSS — toute règle dont le sélecteur cite `.template-preview` doit CONSERVER `grid-canvas` et ne doit JAMAIS citer `.tile-thumb`. |
| VG-V3 (classe de dimensionnement non pinnée) | low → **patch** | Fusionné au groupe ADV-3+VG-V3 même cause racine (câblage de dimensionnement du SVG non garanti) ; patch unique ci-dessus. |

Étapes sans constat : edge-case-hunter steps 3–4 (retrait `.tile-thumb` compensé, claims recoupés ✓) et verification-gap steps 4–6 (OKR-2 manuel = convention repo, données gelées/sélection bornées observent bien les sorties changées).

Patches appliqués directement par l'agent de build — pas de sous-agent d'implémentation reprenable dans cette session (même situation que story-multi-selection-canvas). Aucun finding `maybe-false` → rien à deférer.

## Design Notes

- **SVG inline généré, aucune image binaire** (précédent template-card) : le hash de `board.id` choisit une composition et un accent ; les fills référencent des jetons CSS (`var(--tile-art-*)`) donc le thème sombre s'ajuste sans JS. Rendu type :

```tsx
const art = tileArtFor(board.id);
<svg width={320} height={180} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
  {COMPOSITIONS[art.composition].map((shape, i) => <TileShape key={i} shape={shape} />)}
</svg>
```

- **Déterminisme sans stockage** : hash pur de `board.id` (décision demandeur 2026-12-11) — REQ-02 tient par construction, testée unitairement.
- Couleurs = déclinaisons décoratives des teintes de marque uniquement ; sur fond sombre les teintes pâles restent portées.

## Verification

**Commands:**
- `npm --prefix app run typecheck` -- expected: aucune erreur TypeScript
- `npm --prefix app test 2>&1 | tail -5` -- expected: tous les tests passent, dont le nouveau fichier tile-art

**Manual checks (if no CLI):**
- Accueil en vue tuiles : composition colorée sur chaque carte sans vignette, badge conservé ; Clair/Sombre lisibles ; recharger ×2 et changer d'onglet : même illustration par tableau. Captures des deux thèmes pour la ticket.