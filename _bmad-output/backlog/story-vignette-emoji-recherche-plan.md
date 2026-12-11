---
title: 'Vignette emoji façon Miro : sélecteur « Modifier la vignette » avec recherche FR'
type: feature
ticket: story-vignette-emoji-recherche
created: '2026-12-11'
status: built
baseline_revision: 'f865588'
route: full
route_source: auto
risk: low # additif sur un socle testé ; si faux, gêne visuelle sans perte de données
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/styles.css
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/EXPERIENCE.md (#selecteur-vignette, #etats-microcopy)
  - _bmad-output/ux-designs/ux-vignette-personnalisee-2026-12-11/mockups/vignette-flux.html (écran 2)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-01, REQ-02, REQ-03, REQ-04, REQ-05, REQ-06 / OKR-2

**Problem:** Les tuiles des récents n'offrent que zone ou upload comme vignettes ; le sélecteur emoji façon Miro — grille catégorisée + recherche par mots-clés français (« soleil » → ☀️) attendu depuis les mêmes deux points d'entrée — manque, alors que son socle (stockage multi-sources réservant déjà le kind `emoji`, entrées carte ET barre, permissions créateur) est en place.

**Approach:** Transformer le popover `ThumbnailPicker` existant en sélecteur unique du contrat (#selecteur-vignette) : champ « Rechercher un emoji » filtrant localement l'index OpenMoji FR déjà embarqué (module pur testé `emoji-search.ts`, réutilise les cas de la story), onglets catégories, clic = pose immédiate `{kind:'emoji', file}` validée serveur contre l'allowlist du jeu embarqué ; zone et upload restent accessibles depuis le pied du sélecteur.

**Décision demandeur 2026-12-11 :** « reste avec ce qu'il y a déjà implémenté, réutilise le code actuel » — les onglets du sélecteur réutilisent les catégories CLDR déjà livrées et traduites FR (`visibleCategoryTabs` + `EMOJI_CATEGORY_TABS`, grille lazy-load comme `EmojiPanel`) ; l'hypothèse contrat « 3–4 catégories curatées ~48–64 » est amendée au profit du jeu complet. Même règle de réutilisation maximale partout dans le plan.

## Boundaries & Constraints

**Always:**
- Règles de créateur et stockage posées par `story-vignettes-personnalisees-miro` intactées — cette story n'ajoute qu'un kind au JSON `thumbnail` existant, sans migration (la colonne le réserve déjà).
- Aucun aperçu automatique du contenu des boards ; hash-routes gelées (`#/`, `#/board/{id}`) ; couleurs d'encre inchangées.
- Gabarit tuile 16/9 de `story-tuiles-recents-miro` et illustration par défaut de `story-illustrations-defaut-colorees` intacts — la vignette emoji se superpose à `.tile-thumb`, zéro re-layout ; « Revenir à l'illustration par défaut » ramasse les trois sources sans changement serveur.
- Contrat UX de foi : `EXPERIENCE.md#selecteur-vignette` / `#etats-microcopy` + maquette écran 2 prime en cas de conflit (dont le copy exact : « Rechercher un emoji », « Aucun emoji trouvé pour "…" » à guillemets FR, toast « Vignette mise à jour. »).

**Never:**
- Pas de recherche multi-langue ni d'emoji clavier/shortcuts ; pas de personnalisation de couleur de fond associée à l'emoji (non-goals v1 explicites).
- Pas de table curatée manuelle ni de dépendance npm pour les mots-clés FR — l'index OpenMoji embarqué (`scripts/fetch-openmoji.mjs`, `app/openmoji/index.json`) fait foi.
- Pas de chemin libre accepté côté serveur : le fichier d'émoji passe par la regex + allowlist du jeu embarqué (précédent elements-routes, jamais un visuel hors allowlist).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Sélecteur ouvert depuis ⋮ tuile puis puce barre (créateur) | Item « Modifier la vignette » choisi | Composant unique : en-tête + champ recherche + onglets catégories + grille d'émojis OpenMoji locaux ; le pied mène aux flux zone/upload existants | — |
| REQ-02, REQ-03 | Recherches « soleil », « SOLEIL », « zertyu » dans « Rechercher un emoji » | Saisie live, filtrage local sans envoi serveur | « soleil »/« SOLEIL » retournent ☀️ et similaires (accents/casse ignorés) ; « zertyu » → état vide exact « Aucun emoji trouvé pour "…" », grille sans envoi réseau | Aucune erreur possible : filtrage 100 % local sur index embarqué |
| REQ-04 | Recherche sans résultat avec vignette active | « zertyu » saisie, puis sélecteur refermé sans clic | Vignette existante inchangée (aucune mutation émise) | — |
| REQ-05 | Clic sur un emoji de la grille | PUT thumbnail `{emoji:'2600.svg'}` validé allowlist serveur | Emoji affiché en tuile de façon stable après rechargement ×2 / session suivante, toast « Vignette mise à jour. » ; remplace toute source précédente | Fichier hors jeu → refus nommé 4xx, vignette inchangée (REQ-08 du socle) |
| REQ-06 | Menu ⋮ / puce barre pour un non-créateur | Board non personnalisable par le membre | Action « Modifier la vignette » absente des deux surfaces, comme au socle ; serveur refuse la pose emoji de même (403 nommé hérité) | Garde créateur existante non modifiée |
</frozen-after-approval>

## Code Map

- `app/server/thumbnails-routes.ts` — union `BoardThumbnail`, `parseStoredThumbnail()`, PUT `/api/boards/:id/thumbnail` (exige `{zone}`), guard auth/403 nommé ; le kind emoji s'ajoute ici, sans migration.
- `app/server/elements-routes.ts` — L~67–89 : `EMOJI_FILE_RE` + `knownEmojiFiles()` (allowlist depuis `../openmoji/index.json`, cache paresseux) à EXTRAIRE dans un module partagé, pas dupliquer.
- `app/web/src/api.ts` — type `BoardThumbnail` L3–8 (+kind emoji), méthodes `setThumbnailZone` / `uploadThumbnailImage` L143–161 ; la pose emoji réutilise le PUT existant via une méthode sœur.
- `app/web/src/emoji-search.ts` — module PUR testé (`web/tests/emoji-search.test.ts` couvre déjà « soleil »/« SOLEIL »/« zertyu ») : `searchEmojiIndex`, `filterEmojiEntries`, `visibleCategoryTabs`, `EMOJI_CATEGORY_TABS` (libellés FR). NE PAS réutiliser `emojiSearchEmptyMessage` (copy du panneau messagerie, différé du contrat vignette).
- `app/web/src/components/EmojiPanel.tsx` — precedent d'usage de l'index : import statique `../../../openmoji/index.json`, visuels `/openmoji/emoji/<file>` en `<img loading="lazy">`, Échap en capture ; à calquer, sans le recycler (présentation messagerie différente).
- `app/web/src/components/ThumbnailPicker.tsx` — popover actuel (« Choisir une zone », « Uploader une image », reset conditionnel) à transformer en sélecteur complet du contrat ; réutilisé aux DEUX entrées.
- `app/web/src/views/HomeView.tsx` — menu ⋮ L~405–421 (items directs actuels), rendu vignette `.tile-thumb` L~376–380 (`kind image`/`zone` via `ZoneThumbArt`), toasts + patch local L~78–99 ; la branche emoji s'ajoute au rendu.
- `app/web/src/views/CanvasBoard.tsx` — puce barre L~2266–2383 (miniature courante + `ThumbnailPicker`), toast bar L~299–317 ; drapeau recadrage inchangé.
- `app/server/tests/thumbnails.test.ts` — suite existante à étendre (`startTestServer()` + client cookie-jar) ; runner Node natif via `cd app && npm test`.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/openmoji-files.ts` (nouveau) -- extraire `EMOJI_FILE_RE` + allowlist embarquée de elements-routes.ts dans ce module partagé, les deux importateurs consommant la même source -- éviter deux référentiels divergents du jeu émoji.
- [x] `app/server/thumbnails-routes.ts` -- accepter `{emoji: '2600.svg' | null}` au PUT `/api/boards/:id/thumbnail` (même garde créateur), validation regex + allowlist avec refus nommé, étendre l'union et `parseStoredThumbnail()` du kind emoji -- REQ-05 persisté sans migration.
- [x] `app/web/src/api.ts` -- ajouter `{kind:'emoji'; file: string}` à `BoardThumbnail` + méthode de pose emoji réutilisant le PUT thumbnail -- contrat client miroir serveur.
- [x] `app/web/src/components/ThumbnailPicker.tsx` -- transformer en sélecteur du contrat #selecteur-vignette : en-tête, champ « Rechercher un emoji » (filtrage `filterEmojiEntries`, accent/casse ignorés), onglets catégories FR (`visibleCategoryTabs`), grille `<img lazy>` depuis `/openmoji/emoji/`, état vide au copy exact à guillemets FR sans envoi réseau ; pied : « Sélectionner sur le tableau » / « Charger » branchant les flux zone/upload actuels ; clic émoji = callback de pose -- REQ-01..REQ-04 côté UI, composant unique aux deux entrées.
- [x] `app/web/src/views/HomeView.tsx` + `CanvasBoard.tsx` -- item ⋮ devient « Modifier la vignette » ouvrant le sélecteur (les actions zone/upload vivent désormais dans son pied) ; rendu du kind emoji en tuile (~56 px centré, fond `--color-surface-sunken`) et dans la puce barre ; clic = pose + toast « Vignette mise à jour. », refus nommé → vignette inchangée -- REQ-01/REQ-05 aux deux entrées.
- [x] `app/web/src/styles.css` -- classes sélecteur (recherche, onglets, grille défilante, état vide) calquées des primitives existantes (.board-menu / emoji-panel), vignette emoji en tuile et puce ; tokens existants uniquement.
- [x] `app/server/tests/thumbnails.test.ts` -- étendre : pose + persistance DTO du kind emoji (rechargement ×2 simulé via GET), refus nommé fichier hors allowlist ET chemin douteux avec vignette intacte, 403 non-créateur sur la pose emoji, reset null couvrant le kind emoji.

**Acceptance Criteria:**
- REQ-06: WHILE le board n'est pas personnalisable par le membre, l'entrée « Modifier la vignette » shall rester absente des deux surfaces sans régression des gardes socle (omission UI + 403 serveur déjà testés).

## Implementation Notes

- 2026-12-11 — Implémenté par sous-agent (session Qwen4 épinglée), diff relu à la ligne par le conducteur. `cd app && npm test` : 244/244 vert, typecheck 0 erreur, build web OK.
- Module partagé `app/server/openmoji-files.ts` créé (regex + allowlist + `isKnownEmojiFile`) ; elements-routes consomme l'extraction, messages de refus inchangés. La double garde s'applique AUSSI à la relecture (`parseStoredThumbnail`).
- Corps `{zone}` ET `{emoji}` simultanés : priorité zone, cas non émis par le client — documenté au handler.
- Menu ⋮ en DEUX temps (menu « Modifier la vignette » puis sélecteur) selon maquette écran 1 ; le test de liaison source `web/tests/tileArt.test.ts` a vu sa regex suivre le markup intentionnel de `.tile-thumb` (même intention : TileThumbArt reste le repli).
- Reste manuel (navigateur, hors CLI) : rendu visuel aux deux entrées, rechargement ×2 réel, non-créateur — checks manuels du plan inchangés.
- 2026-12-11 (post-commit, demande demandeur « même système que la sélection des émojis de la rail », capture appui) -- onglets catégories du sélecteur passés de libellés FR texte à LA rangée de symboles outline d'EmojiPanel : CATEGORY_ICONS exporté et consommé tel quel (zéro duplication), classes réutilisées .emoji-tabs/.emoji-tab, titre de section en capitales (.emoji-section-label) au-dessus de la grille hors recherche ; CSS dédié .thumb-picker-tab* supprimé. Re-vérifié : 244/244 vert, typecheck 0, build OK.
- 2026-12-11 (suite même demande) -- tuiles de la grille en habillage bouton par défaut (bordures persistantes, captures demandeur) : remplacées par .emoji-hit RÉUTILISÉES du panneau rail (bordure nulle, contour bleu au survol uniquement — comportement rail identique) ; CSS dédié .thumb-pick-hit* supprimé. Re-vérifié : 244/244 vert, typecheck 0, build OK.

## Plan Change Log

## Review Triage Log

Passe 2026-12-11 — revue `quick` épinglée, lentille lancée en sous-agent dédié (session Qwen4) hors contexte ; findings vérifiés un à un contre le code par le conducteur.

| Finding | Verdict | Route | Preuve / motif |
| --- | --- | --- | --- |
| A commentaire « emoji traité en premier » vs tie-break réel (zone gagne quand les DEUX clés sont présentes) | low | patch | Vérifié : le garde `if ('emoji' in body && !('zone' in body))` exclut tout corps porteur de zone — le commentaire introduit par ce change décrit la precedence inverse. Correctif = réécrire le commentaire pour dire la vérité (corps simultané → zone appliquée ; l'UI n'en émet jamais). |
| B pas de fermeture Échap du sélecteur, alors que EmojiPanel a son listener en capture | low | defer | Vérifié — mais LE POPOVER SOCLE N'A JAMAIS EU DE GESTION ÉCHAP (listener window de CanvasBoard gardé `titleEditing||boardMenuOpen` ; crop a le sien) : le comportement précède ce diff, qui l'a porté sans le changer. Réel pour l'UX mais pas causé par le change → deferred-work.md. |
| C pose émoji sans garde d'envoi unique (contrairement aux flux upload frères) | low | patch | Vérifié : `uploadThumbnailFor`/`uploadBoardThumbnail` posent/clear `thumbBusy*`, pas `setEmojiThumbnailFor`/`pickEmojiThumbnail` — clics rapides = PUT concurrents, boutons grille jamais désactivés. Correctif direct : réutiliser le drapeau busy existant autour de la pose émoji. |
| D état vide qui trime la requête vs « telle que saisie » | false | — | Réfuté : le precedent TESTÉ du panneau Émojis (`emojiSearchEmptyMessage`, web/tests/emoji-search.test.ts) trimme aussi avec le même commentaire « requête TELLE que saisie » ; des espaces sont invisibles à l'écran et la matrice REQ-02 fige le CONTENU du message, pas les blancs. |
| E openmoji-files.ts sans newline de fin | low | patch | Vérifié (`\ No newline at end of file` au diff) — correctif direct : ajouter le newline. |

Groups routés : α A + β C + γ E (low, patch — renvoi à l'implémentateur step-03, même session) · δ B (defer → `_bmad-output/epic-cadre/deferred-work.md`) · rejet D (false). Aucun intent_gap ni bad_plan → pas de loopback.

## Design Notes

- **Sourcing mots-clés FR résolu par l'investigation** (question ouverte de la story) : `app/openmoji/index.json` — 4 495 entrées OpenMoji 17.0.0 produites par script épinglé, portant `label` FR + tags FR ; `emoji-search.ts` est un module pur DÉJÀ testé sur exactement les cas de la story (« soleil »/« SOLEIL » → ☀️, « zertyu » vide), normalisation NFD sans accents. Aucune table manuelle, aucune dépendance npm — la couverture REQ-02 suit celle du panneau messagerie déjà livré.
- **Stockage** : `{"kind":"emoji","file":"2600.svg"}` — le FICHIER, pas le caractère Unicode : même payload et même garde allowlist que les éléments émoji posés (elements-routes), rendered en tuile par `<img>` ~56 px centré sur surface-sunken comme le contraste déjà posé du panneau.
- **Copy d'état vide** : inline au contrat vignette « Aucun emoji trouvé pour "\u00a0…\u00a0" » (guillemets FR, requête telle que saisie) — `emojiSearchEmptyMessage` porte le copy de l'autre story (« émoji », sans guillemets) et n'est pas réutilisé.
- **Le sélecteur remplace, il ne duplique pas** : le popover socle est TRANSFORMÉ (mêmes props callbacks zone/upload remontées au pied du sélecteur), conformément à « un seul composant » du contrat ; le menu ⋮ garde « Revenir à l'illustration par défaut » conditionnel ET le sélecteur affiche son bouton « Retour au défaut » en-tête quand une vignette est active (maquette écrans 1–2).
- **Régression zéro sur la recherche existante** : `searchEmojiIndex`/`filterEmojiEntries` sont consommés tels quels ; si un ajustement s'impose il se fait avec ses tests, pas de fork.
- **Onglets = catégories CLDR déjà implémentées** (décision demandeur 2026-12-11 « réutilise le code actuel ») : `visibleCategoryTabs(EMOJI_INDEX.entries)` sans « Tous », grille lazy-load complète par catégorie comme `EmojiPanel` — pas de lot curaté ~48–64, la recherche couvre déjà l'index large.

## Verification

**Commands:**
- `cd app && npm test` -- expected: toutes les suites vertes dont `server/tests/thumbnails.test.ts` étendu et `web/tests/emoji-search.test.ts`.
- `cd app && npm run typecheck` -- expected: 0 erreur.

**Manual checks:**
- Choisir un emoji par recherche (« soleil »), recharger deux fois — la tuile montre l'emoji ; chercher « zertyu » — message d'état vide exact au guillemets FR, rien ne casse, vignette inchangée ; depuis la puce barre le même sélecteur s'ouvre ; non-créateur — action invisible aux deux entrées.