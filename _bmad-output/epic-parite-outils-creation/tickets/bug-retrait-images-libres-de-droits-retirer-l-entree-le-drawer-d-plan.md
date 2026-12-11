---
title: "Retrait « Images libres de droits » : retirer l'entrée, le drawer droit et la recherche Pixabay"
type: bugfix
ticket: '6'
created: 2026-12-11
status: built
baseline_revision: 5229417a22353e5cec3e24602fb7c9bbe86a2bee
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/epic-parite-outils-creation/tickets/bug-retrait-images-libres-de-droits-retirer-l-entree-le-drawer-d.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-16, INV-2

**Problem:** La recherche d'images Pixabay (« Images libres de droits ») est une impasse : la clé `PIXABAY_API_KEY` n'est pas provisionnée et le panneau affiche une erreur sans issue. Décision demandeur 2026-12-11 : suppression définitive du chemin d'ajout, non conforme à Miro — plus de correction de clé attendue.

**Approach:** Décommissionnement complet (suppression réelle, pas masquage) : entrée rail « Image », composant `ImageSearchPanel`, drawer droit, route serveur `/api/images/search` et fournisseur Pixabay ; les tests IMG-1 de la recherche disparaissent avec la fonctionnalité. Les images déjà posées sur les boards — éléments du board dont l'URL est téléchargée en local au posage via le store d'images — ne sont jamais touchées.

**Critères (verbatims du ticket) :**
- **BUG-01 — Entrée retirée :** WHEN un board Mira est ouvert, THEN Mira shall retirer toute entrée « Images libres de droits » et tout drawer droit atteignable depuis l'interface.
- **BUG-02 — Chemins morts absents :** WHEN le client est chargé et parcouru entièrement, THEN Mira shall supprimer le composant de recherche d'images et ses routes cliente — suppression réelle, pas masquage.
- **BUG-03 — Contenu préservé :** WHILE un board existant contient des images posées, THEN Mira shall les afficher et les redimensionner exactement comme avant le retrait.
- **BUG-04 — Régression serveurs/clients :** WHEN la suite de tests complète s'exécute, THEN Mira shall rester verte sur tous les cas hors recherche retirée, ces derniers sont supprimés avec la fonctionnalité.

INV-2 : IF un posage ou une modification est refusé côté serveur, THEN afficher un toast nommant le motif et son auteur, jamais d'échec muet — inchangé par ce retrait (le pipeline de posage d'éléments n'est pas touché).
</frozen-after-approval>

## Implementation Notes

Route oneshot : suppression mécanique balisée par la carte ci-dessous ; aucune nouvelle logique, aucun nouveau chemin public. Fichiers à retirer/modifier :

**Serveur** — `app/server/images.ts` : supprimer `ImageSearchResult`, `ImageSearchProvider`, `createPixabayProvider`, `IMAGE_SEARCH_NOT_CONFIGURED`, `MAX_IMAGE_QUERY_LENGTH` et le cache 24 h ; **conserver `createImageStore`/`ImageStore`** (posage local des images, utilisé par `elements-routes.ts`). — `app/server/app.ts` : supprimer l'import fournisseur, l'option `AppOptions.imageSearch`, le bloc « Recherche d'images » (~l. 377-415) et la route `GET /api/images/search`.

**Client** — supprimer `app/web/src/components/ImageSearchPanel.tsx` ; `app/web/src/api.ts` : retirer l'interface `ImageHit` (~l. 63) et `searchImages()` (~l. 215) ; `app/web/src/views/CanvasBoard.tsx` : retirer l'import `ImageSearchPanel` + type `ImageHit`, l'état `imagePanelOpen` (~l. 231), `placeImageHit()` (~l. 1097), la branche Échap `imagePanelOpen` (~l. 2135) et le rendu du panneau (~l. 2784) ; **conserver** `IMAGE_FALLBACK` (l. 86/3002, rendu des images posées) ; `app/web/src/components/ToolRail.tsx` : retirer la props `imagePanelOpen`/`onToggleImage`, `IconImage` et le bouton Image du rail (~l. 309-321), mettre à jour les commentaires qui évoquent « jusqu'à B6 » ; `app/web/src/styles.css` : supprimer le bloc drawer (~l. 1367-1493, `.image-panel*`, `.image-grid`, `.image-hit`) et nettoyer les mentions mortes dans les sélecteurs/commentaires partagés (`:not(.image-hit)`, `[data-image-drawer]`, ~l. 270-280).

**Tests** — `app/server/tests/elements.test.ts` : supprimer le bloc « IMG-1 recherche » (les 5 tests l. ~286-330), les providers stub (`okProvider`/`brokenProvider`/`emptyProvider`, `STUB_HITS`) et les fixtures dédiées (`brokenServer`, `emptyServer`, `unconfiguredServer`) ; **conserver** le test CAP-2/F9a (image posée téléchargée/servie en local — preuve BUG-03) ; `app/server/tests/helpers.ts` : retirer la méthode `searchImages()` (~l. 130).

**Docs** — `app/README.md` : retirer la mention de la recherche d'images et la variable `PIXABAY_API_KEY` (l. 6, 28) ; `app/docs/manual-tests.md` : supprimer les sections dédiées à la recherche Pixabay (l. ~86, 139-140, 643-655), en conservant le scénario « images posées » s'il existe séparément.

Surprises éventuelles : annotations dans `app/web/src/boardThumbArt.ts` et vignettes ne référencent que le type d'élément `image` — rien à changer. La suppression du type exporté `ImageHit` casse la compilation si un site est oublié ; `npm run typecheck` attrape tout.

### Réalisé (2026-12-11)

- Retrait complet : `images.ts` réécrit (store local seul), route `/api/images/search` + option `imageSearch` retirées de `app.ts`, `ImageSearchPanel.tsx` supprimé, états/props/cascade Échap démontés dans `CanvasBoard.tsx`, bouton Image + props retirés de `ToolRail.tsx`, `searchImages`/`ImageHit` retirés d'`api.ts`, bloc drawer (~125 lignes) et exclusions CSS mortes nettoyés.
- Tests : 5 cas IMG-1 recherche supprimés avec la fonctionnalité (providers stub, fixtures brokenServer/emptyServer/unconfiguredServer), helper `searchImages()` retiré ; CAP-2/F9a (posage local) conservé tel quel — preuve BUG-03. Une occurrence résiduelle de l'option `imageSearch` dans un fixture isolé attrapée par le typecheck, corrigée.
- Docs : `README.md` et `docs/manual-tests.md` purgés des références Pixabay ; section manuelle « Images posées — BUG-03 » ajoutée (vérification de préservation) ; aucun `.env` ne portait la clé.
- Vérification : `npm run typecheck` propre, `npm test` 240/240 vert ; après corrections de revue, re-passage complet vert également.

## Plan Change Log

## Review Triage Log

Passe unique — lentille `quick` sous-session Bionic autonome (Qwen4 épinglé), diff depuis `5229417`. Vrais constats confirmés sur place, aucun rejet ni defer :

- **styles.css L270** — commentaire F8 citant encore `.image-hit`, classe supprimée par ce changement dans le bloc lui-même édité → verdict `low` (commentaire), route **patch** : mention retirée (`suppression simple`).
- **elements.test.ts L10** — en-tête de matrice traçant « IMG-1 (posage) » alors qu'aucun test IMG-1 ne subsiste → verdict `low` (commentaire/traçabilité), route **patch** : remplacé par « CAP-2/F9a (posage d'image local) », cohérent avec README et tests.

Critères BUG-01..04 et INV-2 vérifiés satisfaits par la lentille ; pipeline de posage (`createImageStore`, CAP-2/F9a) intact.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite serveur + web entièrement verte, aucun test IMG-1 de recherche restant, CAP-2/F9a toujours vert (BUG-03/BUG-04)
- `cd app && npm run typecheck` -- expected: zéro erreur TS (aucune référence résiduelle à la recherche retirée — BUG-02)