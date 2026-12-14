---
title: 'L''export CSV d''un board Miro s''importe dans Mira avec sa structure intacte'
type: feature
ticket: 2
created: '2026-12-14'
status: built
baseline_revision: '989949fa7fed8f76f908c950d315de4b1bc51d80'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/server/elements-routes.ts
  - _bmad-output/epic-import-tableau-miro/tickets/story-lexport-csv-dun-board-miro-simporte-dans-mira.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-04, REQ-05, REQ-06 · INV-B2 · OKR-1

**Problem:** Le transfert pour lequel toute l'épopée existe manque : le membre charge un CSV exporté depuis Miro et Mira ne sait pas en faire un tableau. Sans lui, les grids hebdo restent dans Miro (OKR-1 bloqué).

**Approach:** Parsing CSV côté client (module pur testable, dialecte virgule ou point-virgule, champs entre guillemets), refus nommés avant toute requête ; un seul POST `table` existant porte la matrice (canal S1 prévu pour ça) — persistance serveur + broadcast INV-B2 gratuits.

## Boundaries & Constraints

**Always:**
- INV-B2 — l'import est un changement comme un autre : persisté côté serveur (POST elements) et diffusé aux membres sans rechargement (`broadcastResource`, générique).
- Le contenu des cellules est repris MOT POUR MOT du fichier ; aucune table partielle ni troncature silencieuse en cas de refus.

**Never:**
- Ne pas changer le tableau posé à la main de S1, son édition cellule/lignes, les six types existants, ni la matrice CONVERTIBLE_TYPES.
- Ne pas toucher l'entrée `export-csv` désactivée de `selection.ts` (propriétaire : epic-toolbar-contextuel-element).
- Pas d'import multipart, pas de nouveau champ payload serveur — le canal `rows` S1 suffit ; pas de parsing côté serveur du fichier brut.
- Pas de gestion BOM exotique au-delà du strip d'un BOM UTF-8 en tête de fichier.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-04 | Import CSV lisible (colonnes ; lignes) | Fichier CSV exporté Miro, ≤ 500×30, cellules ≤ 400 | POST `table` une fois : éléments en-tête compris, chaque cellule affiche le texte du fichier mot pour mot ; table éditable comme S1 (mêmes handlers de rendu/PATCH) | Échec réseau serveur → toast sur l'erreur retournée par le serveur, rien créé côté client |
| REQ-05 | Encodage non UTF-8 ou binaire | Octets invalides en UTF-8 (TextDecoder fatal) | Refus affiché nommant la raison (« illisible — encodage non UTF-8 »), aucune requête émise | — |
| REQ-05 | Structuration incohérente | Lignes de largeurs différentes après parsing, ou aucun délimiteur `,`/`;` détecté | Refus affiché nommant « structuration incohérente », aucune table créée | Guillemets fermés jamais refermés → même refus nommé |
| REQ-06 | Plafond lignes dépassé | CSV de 501 lignes (en-tête compris) | Refus NAMÉ reprenant la limite (« au plus 500 lignes »), zéro POST émis, message identique à celui du validateur serveur | — |
| REQ-06 | Plafond colonnes dépassé | CSV de 31 colonnes | Refus NAMÉ « au plus 30 colonnes », zéro POST émis | — |
| INV-B2 | Import avec second membre connecté | POST import réussi pendant qu'un autre membre est sur le board | La table importée apparaît chez l'autre sans rechargement (broadcast générique) | Échec d'envoi WS non bloquant (comme aujourd'hui) |

</frozen-after-approval>

## Code Map

- `app/web/src/csv-import.ts` -- NOUVEAU module pur : décodage UTF-8 fatal, détection délimiteur (`;` ou `,` sur la première ligne), parseur à champs entre guillemets (calqué sur `parseCsv` de `app/scripts/fetch-openmoji.mjs` L108 — mais ce parser ne gère que la virgule : étendre, pas importer), vérifs plafond avec messages NOMMÉS identiques au serveur (`elements-routes.ts` ~L296-340 : « au plus 500 lignes », « au plus 30 colonnes », cellule ≤ 400). Aucun import React/DOM.
- `app/server/elements-routes.ts` -- À LIRE, PAS À CHANGER : POST accepte déjà `{type:'table', x, y, w?, h?, payload:{rows}}` (validatePayload ~L685 ; bornes MAX_TABLE_ROWS/COLS/CELL existantes avec refus nommés) ; `TABLE_DEFAULTS` 600×250 s'applique seulement si w/h absents.
- `app/web/src/api.ts` -- À LIRE, PAS À CHANGER : `createElement(boardId, {type,x,y,w,h,payload})` (L362) porte déjà tout ce qu'il faut.
- `app/web/src/views/CanvasBoard.tsx` -- branchement : handler d'import (File → bytes → module csv-import → POST → refresh local + toast refus nommé via `showToast` L416), rendu table existant inchangé (`tableRowsOf` L267). Mount du nouvel input fichier selon le pattern caché de `ThumbnailPicker.tsx` (~L205 : `<input type="file" className="sr-only">` déclenché par un bouton visible).
- `app/web/src/components/ToolRail.tsx` -- point d'entrée visible : entrée « Importer un export CSV Miro » dans le popover Modèles (« créer un tableau », ~L347/L548) via une prop optionnelle `onImportCsv?()` — pattern des props `onInsertTemplate`/`onNotify`.
- Tests : `app/web/tests/csv-import.test.ts` (NOUVEAU), `app/server/tests/elements.test.ts` (describe « Éléments tableau » existant — ajouter le cas import bout-en-bout POST). Harness serveur `helpers.ts` (`startTestServer`, `Client`). Commande unique : `npm test` depuis `app/`.

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/csv-import.ts` -- module pur (décodage fatal, délimiteur, parsing guillemets, plafonds nommés) — la seule logique nouvelle de la story.
- [x] `app/web/tests/csv-import.test.ts` -- chaque ligne REQ-05/REQ-06 de la matrice + citation guillemets/double-guillemets + virgule et point-virgule.
- [x] `app/web/src/components/ToolRail.tsx` + `CanvasBoard.tsx` -- entrée « Importer un export CSV Miro » (prop optionnelle) ; handler CanvasBoard : garde client, POST table unique aux dimensions calculées, toast refus nommé ou succès.
- [x] `app/server/tests/elements.test.ts` -- POST avec matrice en-tête+lignes persistée mot pour mot après rechargement (2xx, payload identique).

**Acceptance Criteria:**
- REQ-04: WHEN un membre importe un CSV lisible, THEN la table créée affiche le même nombre de colonnes/lignes que le fichier et chaque cellule contient son texte mot pour mot.
- OKR-1: WHEN l'import réussit, THEN le demandeur peut tenir sa grille hebdo dans Mira sans ressaisie (vérification manuelle contre le vrai board Miro).

## Implementation Notes

- 2026-12-14 : implémentation déléguée au sous-agent session ca328153 (politique bmad-subagent-policy, modèle Qwen4). Fichiers S2 : `app/web/src/csv-import.ts` (NOUVEAU module pur — décodage UTF-8 fatal + BOM, détection délimiteur hors guillemets, parsing à champs cités calqué sur fetch-openmoji.mjs étendu aux deux dialectes, plafonds 500×30/400 NAMÉS miroirs du serveur), entrée « Importer un export CSV Miro » dans le popover Modèles de ToolRail (prop optionnelle onImportCsv) + input fichier sr-only et handler `importMiroCsvFile` dans CanvasBoard (centre viewport, w/h calculés clampés, UN SEUL POST table, toast refus nommé), tests web `csv-import.test.ts` (15) + serveur « Éléments tableau » (+1 POST mot pour MOT).
- Zéro changement serveur et zéro changement api.ts — le canal `rows` S1 a porté l'import sans nouvelle surface.
- Revue Quick (session 6f4be0ae) : 2 low patchés par l'implémenteur relancé (catch de lecture fichier « jamais muet » ; `disabled={busy}` sur l'entrée rail), 1 false rejetée (commande vitest du plan — hygiène doc corrigée). Rejeu complet après patchs : typecheck vert, suite complète 501/501.
- Particularité VCS : la session parallèle « barre contextuelle » a commité `app/web/src/views/CanvasBoard.tsx` (câblage S2 inclus) dans SON commit 2abd687 pendant que le build était en cours — les fichiers restants de S2 ont été commités séparément ; le diff complet vs baseline 989949f reste la référence de revue.
- Reste ouvert (hors CLI, prévu au ticket) : vérification manuelle demandeur — vrai export CSV Miro importé dans Mira, édition cellule ensuite, refus nommé sur fichier trop gros/illisible, et INV-B2 deux navigateurs. Option non planifiée signalée par l'implémenteur : rendre l'import annulable Ctrl+Z via recordPlacement (hors AC).

## Plan Change Log

## Review Triage Log

- Passe 1 (Quick, sous-agent session 6f4be0ae) — verdicts : high 0 · medium 0 · low 2 · false 1 · maybe-false 0.
  - F1 `importMiroCsvFile` sans catch hors POST — **low / patch**. Vérifié au code (CanvasBoard.tsx L1898-1947) : `await file.arrayBuffer()` est dans le try global mais seul le POST a un catch ; une rejection de lecture fichier monte en unhandled rejection via `void importMiroCsvFile(file)` — zéro retour utilisateur, contre la doctrine « jamais muet » du voisinage (insertTemplateAtViewportCenter toaste toute erreur). Cas rare (fichier OS déjà sélectionné) mais correction directe (catch + toast).
  - F2 entrée Import CSV sans `disabled={busy}` — **low / patch**. Vérifié au code (ToolRail.tsx L548-590) : les cartes sœurs portent `disabled={busy}`, la nouvelle entrée non ; pendant un onCreateBlankBoard en vol, le clic ouvre le picker natif vers une vue qui peut naviguer ailleurs. Correction directe (attribut manquant).
  - F3 commande vitest du plan vs harness node:test — **false**. Refutation : aucun défaut de code — `app/package.json` L12 = `node --import tsx --test`, le nouveau test suit la convention repo ; la vérification step-03 a rejeué les vrais gates (typecheck vert, 501/501). Finding sur le fichier plan sans défaut de code → rejeté. La ligne vitest du bloc Verification du plan est corrigée en hygiène documentaire (section non gelée).
  - Traitement : patchs renvoyés au sous-agent d'implémentation ca328153 ; rejeu complet côté chef de file après retour.

## Design Notes

- **Pourquoi un seul POST** : S1 a gelé « UNE écriture remplace la matrice entière — S2 réutilisera ce canal » ; l'import n'est qu'un POST `table` de plus. Le serveur valide déjà les plafonds REQ-06 avec refus nommés → zéro changement serveur ; les gardes client ne font que refuser AVANT la requête pour nommer la limite sans passer par le 400.
- **Détecteur de délimiteur** : `;` ou `,`, celui qui apparaît le plus souvent sur la première ligne non vide (Miro exporte en point-virgule selon locale, virgule sinon). Après parsing, TOUTES les lignes doivent avoir la même largeur que la première — sinon « structuration incohérente ». Strip d'un BOM UTF-8 éventuel avant décodage.
- **En-tête = une ligne comme les autres** : le type `table` n'a pas de concept en-tête ; la première ligne parsée est stockée comme cellule normale (REQ-04 « headers AND rows »). Plafond appliqué au total des lignes parsées (en-tête compris) et au nombre de colonnes.
- **Position/taille à l'import** : pas de clic dans ce geste — pose au centre du viewport courant ; w = clamp(colonnes×120, 600–4096), h = clamp(lignes×50, 250–4096) (cellules ~120×~50 du gabarit S1). Le client envoie donc w/h au POST pour l'import — différence assumée avec le posage clic de S1 (« jamais de w/h » concernait le gabarit 5×5).
- **Émplacement du geste (veto possible)** : popover Modèles de la tool-rail plutôt qu'un bouton dédié — rail déjà dense ; si un pattern canvas plus adapté apparaît à l'implémentation, le builder peut déplacer le déclencheur sans changer la logique.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: vert.
- `cd app && node --import tsx --test web/tests/csv-import.test.ts server/tests/elements.test.ts` -- expected: nouveaux cas passants (le harness du repo est node:test — cf. Review Triage Log F3).
- `cd app && npm test` -- expected: suite complète sans régression (S1 485/485 + nouveaux).

**Manual checks:**
- `cd app && npm run dev` : importer un vrai export CSV Miro → même structure que dans Miro, cellules éditable comme S1 ; second navigateur voit la table sans rechargement (INV-B2) ; importer 501 lignes puis 31 colonnes → refus nommé, aucune table ; fichier binaire → refus « illisible ».