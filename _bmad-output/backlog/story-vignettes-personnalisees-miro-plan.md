---
title: 'Vignette personnalisée d''un board : zone du tableau ou image uploadée, façon Miro'
type: feature
ticket: 'story-vignettes-personnalisees-miro'
created: '2026-12-11'
status: built
baseline_revision: 'e6c1218'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['adversarial', 'edge-case-hunter']
review_loop_iteration: 0
context:
  - _bmad-output/backlog/story-vignettes-personnalisees-miro.md
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/mockups/vignette-flux.html
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06, REQ-07, REQ-08, REQ-09, REQ-10, REQ-11, REQ-12, REQ-13, REQ-14 / OKR-2

**Problem:** Les tuiles des récents n'ont qu'une illustration déterministe par défaut ; le propriétaire ne peut pas choisir une zone du tableau ou uploader une image comme vignette, là où Miro le permet (puce icône carte + barre, cadre carré 1:1, upload).

**Approach:** Socle multi-sources côté serveur (colonne `thumbnail` JSON additive : zone monde / asset image servi sous `/assets`, créateur déjà porté par `boards.user_id`) + entrées carte (nouveau menu ⋮ des tuiles) et barre du board ouvert (puce icône), mode recadrage carré 1:1 conforme au contrat UX, upload PNG/JPEG ≤ 5 Mo avec refus explicite serveur.

**Décisions demandeur 2026-12-11 :**
- Vignette « zone » : module pur `boardThumbArt` redessinant schématiquement les éléments dans la vignette carrée (option a) — zéro refonte du code E02.
- Créateur = `boards.user_id` ; REQ-14 codée en branche défensive non atteignable, sa ligne de vérification automatisée « board legacy sans créateur » est documentée comme non applicable (les tests couvrent le refus 403 nommé + l'autorisation créateur).

## Boundaries & Constraints

**Always:**
- Aucun aperçu automatique du contenu des boards — la vignette ne naît que d'une action explicite (décision demandeur 2026-12-11).
- Hash-routes gelées : `#/` et `#/board/{id}` uniquement.
- Couleurs d'encre des éléments inchangées ; gabarit tuile 16/9 de `story-tuiles-recents-miro` et illustration par défaut de `story-illustrations-defaut-colorees` intacts (la vignette se superpose à `.tile-thumb`, zéro re-layout).
- La zone vignette reste un carré, affichage en contain au ratio conservé — jamais recadrée vers le 16/9.

**Never:**
- Pas de sélecteur emoji / recherche FR / onglets catégories dans cette story — périmètre de la sœur `story-vignette-emoji-recherche`.
- Pas de vignettes ailleurs que les tuiles des récents (Rechercher, NavDrawer) ; pas d'édition directe d'une vignette existante hors du flux complet.
- Pas de dépendance npm nouvelle ; pas de multipart : l'upload passe en octets bruts sur une route dédiée.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01, REQ-13 | Menu ⋮ tuile | Board personnalisable par le membre | Items « Choisir une zone » + « Uploader une image », « Revenir à l'illustration par défaut » seulement si vignette active (REQ-10) ; items absents sinon | — |
| REQ-02, REQ-13 | Puce icône barre board ouvert | Créateur vs non-créateur | Puce + mêmes actions pour le créateur ; puce absente du chrome pour le non-créateur | — |
| REQ-03, REQ-04, REQ-05 | Mode recadrage confirmé | Cadre carré déplacé/redimensionné (ratio constant), voile tamisé ~55 %, barre « ✓ Appliquer en tant que vignette » / « Annuler », Échap annule, Entrée valide | Zone mémorisée ; aperçu tuile au format carré conservé ; retour accueil depuis la carte, toast depuis le board | Refus réseau → message nommé existant, vignette inchangée |
| REQ-06, REQ-07, REQ-08 | Upload PNG/JPEG valide puis refusé | Fichier ≤ 5 Mo / format ou taille hors plafond | Valide : vignette affichée dans les tuiles ; refusé : message explicite nommant la raison (format ou taille), vignette précédente intacte | Refus client ET serveur (magic bytes + plafond 5 Mo) |
| REQ-09 | Persistance | Rechargement complet ×2, session suivante | Vignette (zone ou image) reparaît à l'identique via GET /api/boards et GET /assets/thumbnails/* | — |
| REQ-10 | Retour au défaut | Item « Revenir à l'illustration par défaut » choisi avec vignette active | Illustration colorée par défaut rétablie, toast « Illustration par défaut rétablie. », immédiat sans dialogue | — |
| REQ-12 | Refus serveur non-créateur | Membre B demande la vignette d'un board créé par A | 403 avec message explicite nommant la raison ; aucune écriture en base | — |
| REQ-14 | Board sans créateur enregistré | Demande de n'importe quel membre connecté | Personnalisation autorisée (exception v1) | Voir Open Questions n°2 sur le cas non constructibles aujourd'hui |
</frozen-after-approval>

## Code Map

- `app/server/db.ts` — SCHEMA `boards` (~L69–80, `user_id NOT NULL` = créateur déjà porté depuis E01) ; `migrate()` ~L152–166 : pattern ALTER idempotent gardé par `PRAGMA table_info` (précédent S8) — la colonne `thumbnail` suit ce pattern.
- `app/server/app.ts` — `createApp()`, `boardDto()` ~L96, `requireAuth()` ~L142 ; **routeur global `express.json()` L~109 (limite 100 ko)** : la route upload brute doit être enregistrée AVANT lui avec son propre parser ; mount `express.static(assetDir)` sur `/assets` ~L338.
- `app/server/elements-routes.ts` — precedent 403 INV-2 « refus nommé » + modularisation `register*Routes(app, deps)` (cf. comments-routes).
- `app/server/images.ts` — convention écriture asset `<assetDir>/…/<uuid>.<ext>` + validation taille/content-type (`MAX_ASSET_BYTES`) à répliquer pour les vignettes ; testabilité via `CreateAppOptions.imageStore/assetDir`.
- `app/server/tests/helpers.ts` — `startTestServer()` (port éphémère, SQLite temp) + `Client` cookie-jar ; suites dans `server/tests/*.test.ts`, runner Node natif.
- `app/web/src/views/HomeView.tsx` — tuiles grid L~295–338 (`<a.recent-tile>` **sans menu ⋮ aujourd'hui**, à créer) ; `TileThumbArt()` L~345 rendu illustration par défaut ; pattern sessionStorage one-shot L53–60.
- `app/web/src/components/NavDrawer.tsx` — precedent exact du drapeau session (`FOCUS_SEARCH_SESSION_KEY`, L5/L78).
- `app/web/src/views/CanvasBoard.tsx` — chrome top : `.board-chrome > .pill-floating.board-pill` ~L1773+ (la puce s'insère là) ; popover precedent `.board-menu-scrim` + `.board-menu` L~1847 ; toast local `showToast()` L~198 (auto-clear 5 s) ; monde rendu en divs DOM transformés (`worldRef`, applyViewport ~L758) — pas de `<canvas>` : preview recadrage possible en pur CSS/DOM.
- `app/web/src/api.ts` — type `Board` L3–12 (+ champ `thumbnail`) ; helper `request()` force le Content-Type JSON → l'upload aura son propre fetch.
- `app/web/src/styles.css` — tokens `--color-surface-sunken`, `--color-line`, `--radius-lg`, primitive `.pill-floating` L~123–130, `.tile-thumb` 16/9 L~527+, popover `.board-menu` L~709+ à calquer.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` -- ajouter `thumbnail TEXT NULL` au SCHEMA + ALTER idempotent dans `migrate()` (pattern S8), champ sur `BoardRow` -- persistance multi-sources sans migration cassante ; le JSON réserve le kind `emoji` de la story sœur.
- [x] `app/server/app.ts` (+ nouveau `app/server/thumbnails-routes.ts`, modularisation à la elements-routes) -- routes : `PUT /api/boards/:id/thumbnail` (JSON `{zone:{x,y,w,h}|null}` — null = retour défaut REQ-10), `POST /api/boards/:id/thumbnail-image` enregistrée AVANT le parser JSON global avec `express.raw` (~6 Mo) ; validation magic bytes PNG/JPEG + ≤ 5 Mo, écriture `<assetDir>/thumbnails/<uuid>.<ext>` ; contrôle créateur (REQ-12, branche défensive REQ-14) ; enrichir `boardDto` de `thumbnail` (+ permission calculée côté serveur).
- [x] `app/web/src/api.ts` -- type `Board.thumbnail`, méthodes `setThumbnailZone`, `uploadThumbnail` (fetch brut hors helper JSON), reset via zone null.
- [x] `app/web/src/components/ThumbnailPicker.tsx` -- composant popover unique réutilisé aux deux entrées : « Choisir une zone », « Uploader une image » (+ input fichier caché avec garde client PNG/JPEG ≤ 5 Mo), « Revenir à l'illustration par défaut » conditionnel.
- [x] `app/web/src/views/HomeView.tsx` -- menu ⋮ sur les tuiles grid (tuiles personnalisables uniquement, REQ-13) branchant ThumbnailPicker ; rendu vignette dans `.tile-thumb` par-dessus/au lieu de TileThumbArt (image en contain, zone via le module pur ci-dessous) ; toasts locaux calqués sur le pattern CanvasBoard ; drapeau sessionStorage `mira:thumb-crop` avant navigation board.
- [x] `app/web/src/views/CanvasBoard.tsx` -- puce icône dans `.board-pill` (miniature de la vignette courante ou smile fil sobre, absente pour non-personnalisable) ouvrant le ThumbnailPicker ; overlay mode recadrage : voile ~55 %, cadre 1:1 glissable/redimensionnable aux équerres au ratio constant, barre haute flottante « ✓ Appliquer en tant que vignette » / « Annuler », Échap/Entrée ; auto-ouverture du mode si drapeau session présent, POST zone + retour `#/` ou toast.
- [x] `app/web/src/boardThumbArt.ts` (+ `app/web/tests/boardThumbArt.test.ts`) -- module pur : elements (payload texte/forme/image) + rect monde → SVG carré de vignette ; tests unitaires comme tileArt.
- [x] `app/web/src/styles.css` -- classes tuile-vignette, menu ⋮/popover vignette (calque `.board-menu`), overlay recadrage (`crop-*`), barre haute ; tokens existants uniquement.
- [x] `app/server/tests/thumbnails.test.ts` -- couvrir toutes les lignes de la matrice I/O atteignables par serveur : zone pose/lisibilité/reset, 403 non-créateur nommé, upload valide servi sous `/assets`, refus format ET taille nommés avec vignette intacte (REQ-07/08), persistance DTO.

**Acceptance Criteria:**
- REQ-11: WHEN un board est créé, THEN le serveur enregistre son créateur — déjà vrai via `boards.user_id` NOT NULL ; la migration additive ne porte que la colonne vignette.

## Implementation Notes

- 2026-12-11 — Implémenté ; `cd app && npm test` : 198/198 vert (dont `server/tests/thumbnails.test.ts` et `web/tests/boardThumbArt.test.ts`), typecheck 0 erreur, build web OK.
- Écart mineur vs tâche api.ts : l'upload réutilise le helper `request()` existant (ses en-têtes fourcents passent avant le JSON par défaut) plutôt qu'un fetch séparé — même contrat octets bruts, gestion ApiError partagée.
- Les routes de mutation renvoient `{ thumbnail }` (fusionnable côté client) au lieu du DTO complet — évite un cycle d'import app.ts ↔ thumbnails-routes ; la lecture complète passe par les GET existants qui portent `thumbnail` via `boardDto`.
- Ordre des parsers simplifié vs Design Notes : le routeur global `express.json()` saute les types non-JSON sans consommer le flux, donc l'`express.raw` attaché à SA route fonctionne quel que soit l'enregistrement ; garde content-length + contrôle byteLength pour les refus nommés (au-delà de la limite parser 6 Mo : erreur générique — clients honnêtes bornés à 5 Mo client et serveur).
- `GET /api/boards/:id` renvoie désormais `{ board, canCustomizeThumbnail }` ; `boardDto` porte `thumbnail` partout (un test de shape strict de boards.test.ts mis à jour en conséquence — contrat DTO enrichi voulu par REQ-09).
- Mode recadrage : overlay rendu DANS `.canvas-container` (coordonnées cadre = repère monde via toWorld/vpRef), voile par ombre géante façon maquette écran 3. ~~la sélection est vidée à l'ouverture~~ — SUBSUMÉ par le triage post-revue (A1/E2) : la sélection reste éclairée sous le voile et les raccourcis globaux sont coupés pendant cropOpen.
- Fichiers d'assets orphelins d'une vignette remplacée laissés sur place — même sort et même commentaire que les images posées E02.
- 2026-12-11 (post-revue quick) -- Correctifs de triage appliqués : consommation réelle du drapeau session (E1), sélection conservée + raccourcis globaux coupés pendant le recadrage (A1/E2, amende la note « carré imposé client » et la garde clear-selection initiales), toast limité au flux barre (A11), auth avant bufferisation + refus nommé > limite parseur (A8/A5/E3), serveur refuse w≠h (A7/E6 — amende le Design Notes « clamp positif » seul : le carré est désormais imposé des DEUX côtés, l'UI n'émet que des carrés donc ni client ni tests existants ne changent), garde MIME client assouplie (E5), test REQ-14 avec assertions réelles de schéma + branche défensive (A3). Re-vérifié : 199/199 vert, typecheck 0.

## Plan Change Log

## Review Triage Log

Passe 2026-12-11 — revue `quick` épinglée exécutée hors session par le demandeur via `bmad-review` (lentilles adversarial + edge-case-hunter ; le prompt enfant `.review-quick.md` n'a pas servi). Compte rendu : 17 findings, tous vérifiés un à un contre le code. Verdicts par finding :

| Finding | Verdict | Route | Preuve / motif |
| --- | --- | --- | --- |
| A1 sélection vidée vs contrat « éclairée sous le voile » | medium | patch (groupe avec E2) | Vérifié : `startCropMode` appelait `setSelectedIds(new Set())`. Corrigé : sélection conservée ; protection assurée par le garde clavier cropOpen. |
| A2 libellés d'entrée vs « Modifier la vignette » du contrat | false | — | Réfuté : la matrice I/O GELÉE REQ-01 énumère exactement les items implémentés ; l'écrin « Modifier la vignette → sélecteur » du contrat appartient au sélecteur emoji renégocié et délégué à `story-vignette-emoji-recherche` (Décisions story 2026-12-11). L'intention gelée prime. |
| A3 test REQ-14 placeholder | low | patch | Vérifié : `assert.ok(true)` ne gardait rien. Corrigé : INSERT sans user_id doit échouer (prémisse schéma) + branche défensive canCustomizeThumbnail assertionnée. |
| A4 assets orphelins servis éternellement | low | defer | Réel mais précédents E02 assumés en Design Notes ; volume interne négligeable, fix = structure sweep/TTL non directe → entrée deferred-work.md (v2, décision demandeur). |
| A5 refus nommé pas garanti > 6 Mo | medium | patch (avec E3) | Vérifié : PayloadTooLargeError tombait dans l'erreur générique. Corrigé : mapping entity.too.large → THUMBNAIL_SIZE_MESSAGE à la route. |
| A6 writeFileSync sans try/catch = 500 non nommé | false | — | Réfuté : le middleware d'erreur global de app.ts intercepte le throw synchrone et répond déjà JSON `{error:'Erreur serveur.'}` (pas la page Express par défaut) ; REQ-08 intacte. Amélioration cosmétique du message refusée (hors correctif direct). |
| A7+E6 serveur n'impose pas le carré | low | patch | Vérifié : w≠h accepté et stocké. Corrigé : refus 400 nommé post-arrondi + test dédié ; amende la note Design « clamp positif » seul (consignée en Implementation Notes). |
| A8 corps bufferisé avant auth | low | patch | Vérifié : express.raw courait avant tout contrôle de session. Corrigé : pré-garde requireAuth en tête de chaîne d'upload. |
| A9 vignette zone = rendu live, pas instantané | low | defer | Réel et déterministe (la tuile redessine depuis les éléments) ; parité Miro incertaine, décision v2 à trancher → entrée deferred-work.md + note ci-dessus. |
| A10 menu ⋮ sans garde client | low | rejected | Pré-existant structurellement sûr (GET /api/boards filtre user_id — testé) ; le fix ajouterait un champ DTO/filter pour un risque purement latent, et l'hypothèse est commentée dans le JSX. Rejet bas : rencontre quotidienne impossible + correctif non direct. |
| A11 toast mortel flux carte | low | patch | Vérifié : showNotice puis hash='' démontrait CanvasBoard avant paint. Corrigé : toast émis uniquement hors chemin d'origine accueil (conforme à la matrice « toast depuis le board »). |
| E1 drapeau session jamais consommé | medium | patch | Vérifié + reproductible : getItem sans removeItem → recadrage auto-répété au ré-ouverture. Corrigé : removeItem à la consommation. |
| E2 raccourcis canvas actifs sous l'overlay | medium | patch (avec A1) | Vérifié : le handler boardKeyAction (~L1812) ignorait cropOpen — Ctrl+A/Suppr mutaient l'état pendant le modal. Corrigé : garde `if (!board \|\| cropOpen) return` ; Échap du cadre a son listener propre (double-traitement éliminé). |
| E3 limite du parseur non mappée | medium | patch (fusionné avec A5) | Même défaut qu'A5 — même correctif, compté une fois. |
| E4 resize fenêtre pendant recadrage : pas de re-clamp | low | rejected | Rare et transitoire (le prochain geste pointeur re-clampe ; le calcul monde reste valide via vpRef). Fix = cycle de vie ResizeObserver = structure non directe → rejet bas selon la règle. |
| E5 garde client stricte sur MIME vide | low | patch | Vérifié : file.type '' était refusé alors que le serveur trancherait par magic bytes. Corrigé : seuls les types renseignés non conformes sont refusés côté client. |

Groups routés : α E1 (medium, patch) · β A1+E2 (medium, patch) · γ A5+E3 (medium, patch) · δ A8, ε A7/E6, ζ A3, η A11, θ E5 (low, patch — appliqués dans la foulée, pas de sous-agent implémenteur disponible ici) · ι A4 + κ A9 (defer → `_bmad-output/epic-cadre/deferred-work.md`) · rejet : A2/A6 (false), A10/E4 (low non direct). Aucun intent_gap ni bad_plan → pas de loopback. Note hors findings : coquille « shall omette » dans la REQ-13 de la story — fichier ticket gelé, non touché.

## Design Notes

- **Stockage** : une seule colonne `thumbnail TEXT` (JSON) plutôt que deux colonnes typées — la story sœur `story-vignette-emoji-recherche` ajoutera un kind sans migration. Exemple de valeurs : `{"kind":"zone","x":120,"y":-40,"w":300,"h":300}` / `{"kind":"image","url":"/assets/thumbnails/9f….png"}`.
- **Upload** : octets bruts, pas de multipart ni multer — la première vraie écriture serveur justifie le plus simple ; magic bytes (PNG `\x89PNG`, JPEG `\xFF\xD8\xFF`) avant toute confiance au Content-Type. Le parser `express.raw` est monté sur la route AVANT le JSON global pour contourner la limite 100 ko — l'ordre d'enregistrement dans `createApp()` est contraignant, le commenter.
- **Recadrage** : la zone est stockée en coordonnées monde ; le serveur ne recadre jamais (carré imposé client + clamp positif), l'affichage contain au ratio conservé (décision 2026-12-11).
- **Toasts** : duplication assumée du pattern `showToast` de CanvasBoard dans HomeView — extraire un composant partagé est hors périmètre et toucherait le code E03.

## Verification

**Commands:**
- `cd app && npm test` -- expected: toutes les suites vertes, dont nouvelles `server/tests/thumbnails.test.ts` et `web/tests/boardThumbArt.test.ts`.
- `cd app && npm run typecheck` -- expected: 0 erreur (le build web la ré-exécute).

**Manual checks:**
- Par la story : personnaliser deux boards (zone sur l'un, upload sur l'autre), recharger l'accueil ×2 — les vignettes tiennent ; uploader > 5 Mo ou un .gif — message clair nommant la raison, vignette inchangée ; « Revenir à l'illustration par défaut » → illustration revenue ; depuis un board ouvert par un autre compte : puce absente ; le mode recadrage se compare à la capture Miro (écran 3 de la maquette).