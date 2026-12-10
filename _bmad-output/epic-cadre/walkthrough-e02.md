# Revue — Épopée E02 : édition riche du whiteboard + multi-sélection

Cible : commits `1e9d260` (édition riche) et `f76c280` (multi-sélection), soit la plage
`git diff 1e9d260^..f76c280 -- app/`. Tickets de référence :
[plan-e02-edition-riche.md](../plan-e02-edition-riche.md) et
[story-multi-selection-canvas.md](../backlog/story-multi-selection-canvas.md).

Aucun bloc modifié pendant la revue. Bloc courant : 1 (Intention), en cours.

---

## [~] Bloc 1 — Intention *(en cours)*

**Source :** intention gelée du plan E02 (« frozen-after-approval ») + ticket multi-sélection, recopiée ci-dessous ; les commits intermédiaires (UX Miro `feb26f0`, ticketing `73712f1`) sont hors périmètre de revue.

Le canvas E01 était vierge et navigable : impossible d'y poser quoi que ce soit, l'équipe (~20 personnes) ouvrait encore Miro pour chaque geste d'édition quotidien (CAP-2, OKR-2 « Passable »).

E02 répond à ça en deux volets sur un board ouvert :

1. **Édition riche** (`1e9d260`) — textes enrichis (couleurs), formes (rectangle/ellipse/losange) et images cherchées via une banque libre de droits (décision OQ-1, Pixabay), déplacement en coordonnées monde exactes, verrous simple (réversible par tous via l'UI) ou protégé (INV-2 : refus serveur nommant le poseur ; le poseur reste maître de son propre bloc). Persistance SQLite côté outil.
2. **Multi-sélection** (`f76c280`, geste « recopier une semaine réelle » acté par renégociation de scope) — marquee sur le fond, `Maj+clic` pour ajuster, drag groupé en coordonnées monde ; les éléments verrouillés restent en place pendant le drag groupé.

Signal de succès gelé : recopier une semaine réelle à l'identique sans ouvrir Miro (OKR-2 Passable).

Hors périmètre assumé : pas de temps réel ni réservation (E03), pas d'historique (E04), pas d'import (E05), pas d'upload — les images viennent uniquement de la recherche.

---

## [ ] Bloc 2 — Traits larges *(non visité)*

Ce que la revue couvre, dans l'ordre où un lecteur devrait ouvrir :

1. [`app/server/db.ts`](../../app/server/db.ts) L82 — table `elements`, le modèle polymorphe unique (type + payload JSON) pensé pour E03/E04 sans migration cassante.
2. [`app/server/elements-routes.ts`](../../app/server/elements-routes.ts) L193 — tout le CRUD des éléments et l'enforcement serveur de INV-2 (`refusesProtected` L178), hors de `app.ts` pour ne pas le gonfler.
3. [`app/server/images.ts`](../../app/server/images.ts) — la couture unique vers les fournisseurs d'images (Pixabay L53, injectable en test) et le store local des octets posés (L147).
4. [`app/web/src/views/CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L72 — la vue canvas : toolbar de pose, rendu des éléments en divs absolues dans `.world`, drag et marquee ; le plus gros fichier touché (~810 lignes ajoutées).
5. [`app/web/src/selection.ts`](../../app/web/src/selection.ts) — toute la logique pure de multi-sélection (capture, planification du drag groupé, commit), testable hors DOM.

---

## [ ] Bloc 3 — Persistance et verrous côté serveur *(non visité)*

**Mécanisme.** Les éléments vivent dans une seule table `elements` (`type` CHECK text/shape/image + `payload` JSON + `lock_level` none/simple/protected + `locked_by`). Toutes les routes passent par `requireAuth`, vérifient l'existence du board (BRD-3 : 404 propre, aucun orphelin) et appliquent INV-2 côté serveur — jamais via l'UI seule.

Exemples à ouvrir :
- Création [`elements-routes.ts`](../../app/server/elements-routes.ts) L217 (`POST /api/boards/:boardId/elements`) — validation par type avec défauts serveur (SHAPE_DEFAULTS), téléchargement d'image au posage via `imageStore`.
- Modification [`elements-routes.ts`](../../app/server/elements-routes.ts) L289 (`PATCH /api/elements/:id`) — mouvement ELN-1 en coordonnées monde, verrouillage via le même PATCH ; garde `refusesProtected` (L178) sur PATCH et DELETE (L380).

Reste du bloc : [`db.ts`](../../app/server/db.ts) L82–97 (schéma + index board_id), câblage [`app.ts`](../../app/server/app.ts) L264.

---

## [ ] Bloc 4 — La couture images *(non visité)*

**Mécanisme.** Décision OQ-1 : banque d'images libres de droits, Pixabay par défaut derrière l'interface `ImageSearchProvider` injectable en test (`createApp({ imageSearch })`). Les URLs fournisseur sont éphémères (24 h) et le hotlink est interdit : les octets sont téléchargés au posage dans un store local borné à 8 Mo, servis même origin sous `/assets`.

- Fournisseur Pixabay [`images.ts`](../../app/server/images.ts) L53 — cache mémoire 24 h borné à 500 entrées (condition d'usage documentée), normalisation http(s).
- Store local [`images.ts`](../../app/server/images.ts) L147 (`createImageStore`) + montage statique [`app.ts`](../../app/server/app.ts) L262.
- Route de recherche [`app.ts`](../../app/server/app.ts) L280 — 503 message clair sans clé, 502 si fournisseur en panne : « board inchangé ».
- Panneau client [`ImageSearchPanel.tsx`](../../app/web/src/components/ImageSearchPanel.tsx).

---

## [ ] Bloc 5 — Posage et édition côté canvas *(non visité)*

**Mécanisme.** Outils consommés au clic (toolbar « T Texte » / ▭ ◯ ◇), rendu des éléments en divs absolues dans `.world` transformée par le viewport E01 intact ; double-clic fond = texte direct. Tous les correctifs de la revue Quick Lens (F1–F13) sont appliqués et tracés dans le plan.

Points d'entrée :
- Palette et constantes [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L16–22.
- Textarea auto-hauteur recalculée à la frappe (P4/F6c) [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L60 (`fitTextarea`) + CSS `width: max-content` (P3/F5).
- Rendu d'un élément [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) L803 (`ElementView`) — badges de verrous, refus nommés avec toast (P1/F1), losange sur calque interne pour ne pas rogner outline/badges (P5/F7).
- Client API [`api.ts`](../../app/web/src/api.ts) L113–150.

---

## [ ] Bloc 6 — Multi-sélection *(non visité)*

**Mécanisme.** Toute la logique est extraite en pur dans `selection.ts` (testée hors DOM, 197 lignes de tests) ; la vue ne fait que câbler les pointeurs. Marquee tracé en coordonnées monde avec seuil anti-clic de 4 px ; à la libération il remplace la sélection (« traversé ou contenu », décision demandeur).

- Logique pure [`selection.ts`](../../app/web/src/selection.ts) — `captureIds` L38, `toggleId` L43, `boardKeyAction` L74 (Ctrl+A ; Échap ; Suppr exclusif au pur clavier), `planGroupDrag` L145 (positions monde entières arrondies, verrous laissés en place + toast nommé du poseur).
- Gestes dans la vue [`CanvasBoard.tsx`](../../app/web/src/views/CanvasBoard.tsx) — pointerdown fond L299, capture au relâcher L371, drag groupé commitant via `commitGroupDrag` L506.
- Persistance résiliente (`f76c280`) : « premier refus → arrêt », persistance partielle assumée (décision demandeur 2026-12-09 Q1a), éléments jamais persistés restaurés localement via `persisted` ([`selection.ts`](../../app/web/src/selection.ts) L94–104).

---

## [ ] Bloc 7 — Périphérie *(non visité)*

- Tests serveur [`elements.test.ts`](../../app/server/tests/elements.test.ts) (360 l. : matrice TXT/SHP/LCK/INV-2/ELN-1/BRD-3, cycle image complet) ; tests purs [`selection.test.ts`](../../app/web/tests/selection.test.ts).
- [`manual-tests.md`](../../app/docs/manual-tests.md) — gestes manuels E02 + preuve OKR-2 Passable ; [`README.md`](../../app/README.md) (env `PIXABAY_API_KEY`, notes d'architecture).
- Styles [`styles.css`](../../app/web/src/styles.css) (+287 l. : éléments, marquee, sélecteurs F5/F6/F7/P6 corrigés).
- Documents de revue dans `_bmad-output/` (rapports Quick Lens des deux commits, hors code applicatif).
