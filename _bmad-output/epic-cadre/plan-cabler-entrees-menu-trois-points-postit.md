---
title: 'Câbler toutes les entrées restantes du menu ⋮ (post-it et éléments)'
type: feature
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '863462721aec48597af3bc32e4944dddad92face'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/server/db.ts
  - app/server/elements-routes.ts
  - app/web/src/api.ts
  - app/web/src/selection.ts
  - app/web/src/components/SelectionActionBar.tsx
  - app/web/src/components/ToolRail.tsx
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/styles.css
  - _bmad-output/epic-toolbar-contextuel-element/releves-live/miro-sticky-bar-releve-complet-2026-12-14.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Dans le menu contextuel `⋮` de la barre post-it (et des éléments sélectionnés), 6 entrées principales et les 5 entrées du sous-menu « Organiser » affichent encore le badge grisé « bientôt » et restent inertes : « Copier en tant qu'image (PNG) », « Copier le style », « Coller le style », « Organiser › » (`Avancer`, `Mettre au premier plan`, `Reculer`, `Mettre à l'arrière-plan`, `Déplacer vers le calque ›`), « Enregistrer comme modèle », « Exporter au format .csv (Excel) » et « Info › ».

**Approach:** Câbler l'intégralité de ces entrées (et leurs raccourcis clavier Miro) sur le modèle exact de Miro, avec zéro marqueur « bientôt » résiduel dans le menu `⋮` et son sous-menu « Organiser », tout en conservant le grisage logique Miro des actions contextuellement indisponibles (presse-papiers style vide, élément déjà au premier/arrière-plan ou verrouillé).

**Success signal:** Aucune entrée « bientôt » n'apparaît dans le menu `⋮` ni dans « Organiser › » ; chacune des 7 fonctionnalités (PNG, Copier/Coller style, Z-order + Déplacer vers le calque, Enregistrer/Insérer modèle, Export .csv Excel, panneau Info avec dates/auteurs) passe les tests unitaires, serveur, E2E et le contrôle visuel/fonctionnel en direct sur `http://localhost:3000`.

## Boundaries & Constraints

**Always:** Conserver l'absence définitive de « Convertir en » ; préserver les verrous/protections E02 (refus 403 autrui sur z-order, style, calque) ; préserver le lot gelé `TEMPLATE_CARDS` (`templates.ts` / `templates.test.ts` intacts) ; garder les cadres peints sous les autres éléments (`epic-cadre`) ; reconstruire `app/dist/web` (`cd app && npm run build`) et redémarrer `mira.service` avant la vérification en direct.

**Never:** Ne pas casser les variantes Forme, Texte, Cadre, Tableau ou Multi-sélection ; ne pas injecter de HTML brut dans le contenu ou le panneau Info ; ne pas supprimer de tests de non-régression existants (`pilule-regression.spec.ts`, `templates.test.ts`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| M-1 | Zéro « bientôt » dans `⋮` et « Organiser › » | Ouverture de `⋮` puis de « Organiser › » sur un post-it | Aucun badge `.ctx-soon` (« bientôt ») dans le DOM ; les actions indisponibles (`Coller le style` avant copie, bornes z-order, mutations sous verrou) restent `disabled` sans badge « bientôt » | Clic forcé sur entrée `disabled` = no-op |
| M-2 | Copier / Coller le style (`Ctrl+Alt+C` / `Ctrl+Alt+V`) | Post-it A stylé (couleur, police, taille, B/I/U/S, align, vAlign, listes) → Copier le style → post-it B → Coller le style | `Coller le style` passe actif après copie ; applique les styles compatibles sur B sans écraser son texte/étiquettes/auteur/lien ; annulable via `Ctrl+Z` et persiste au reload | Cible verrouillée : `Coller le style` désactivé |
| M-3 | Copier en tant qu'image PNG (`Ctrl+Shift+C`) | Post-it (ou forme/texte/tableau) sélectionné → clic « Copier en tant qu'image (PNG) » | Rendu `<canvas>` 2× fidèle exporté en Blob `image/png`, écrit dans `navigator.clipboard.write` + toast confirmé | Si `ClipboardItem` indisponible/refusé : téléchargement automatique `.png` + toast explicite |
| M-4 | Organiser (`PgUp`/`Shift+PgUp`/`PgDn`/`Shift+PgDn` + Calque) | Deux post-its qui se chevauchent + un cadre sur le board | `Avancer`/`Premier plan`/`Reculer`/`Arrière-plan` mettent à jour `payload.zIndex` côté serveur, inversent l'empilement DOM réel, persistent au reload, s'annulent via `Ctrl+Z`, et grisent les bornes ; « Déplacer vers le calque › » liste `Tableau (hors cadre)`, les cadres déverrouillés (attache/détache `frameId`) et `Nouveau cadre` | Élément verrouillé ou cible protégée autrui : refus 403 / grisé |
| M-5 | Enregistrer comme modèle + réinsertion | Post-it stylé → `⋮` → « Enregistrer comme modèle » → nom saisi → Enregistrer | Modèle sauvegardé (`localStorage` `mira-custom-templates`) + toast ; visible dans ToolRail « Modèles » sous « Mes modèles » ; clic insère le modèle au centre du viewport (+ bouton suppression `×`) | Nom vide refusé en inline ; `TEMPLATE_CARDS` gelé intact |
| M-6 | Exporter au format `.csv` (Excel) | Post-it avec texte multiligne/accents/étiquettes (ou Tableau `rows`) → « Exporter au format .csv (Excel) » | Téléchargement `.csv` UTF-8 avec BOM (`\uFEFF`) et délimiteur `;` échappé RFC 4180 (`Type;Contenu;Étiquettes;Auteur;Couleur;Lien` ou matrice `rows`) + toast confirmé | Aucune erreur |
| M-7 | Panneau `Info ›` | Post-it sélectionné → `⋮` → « Info › » | Panneau Info affiché dans `.canvas-container` (sans chevaucher le widget zoom, fermable via `×` / `Échap`) avec avatar/pseudo créateur et éditeur, dates FR « Créé » & « Dernière modification » (serveur), type, taille `W × H`, position `(x, y)` et état verrou | Lignes anciennes sans `created_by` : repli propre `payload.author` ou `—` |

</frozen-after-approval>

## Code Map

- `app/server/db.ts` -- Ajouter via migration additive idempotente (`PRAGMA table_info(elements)`) les colonnes `created_by INTEGER REFERENCES users(id)` et `updated_by INTEGER REFERENCES users(id)` sur `elements` (et dans `ELEMENTS_DDL` / `ElementRow`).
- `app/server/elements-routes.ts` -- Valider `payload.zIndex` (entier fini borné, tous types d'éléments, préservé lors des conversions) ; enregistrer `created_by` au `POST` et `updated_by` au `PATCH` ; exposer `createdAt`, `createdBy`, `updatedAt`, `updatedBy` dans `elementDto` ; trier le `GET` par ordre stable (`rowid ASC` conservé, `zIndex` lu côté client/planificateur).
- `app/web/src/api.ts` -- Ajouter `zIndex?: number` sur `ElementPayload` et `createdAt?: string`, `updatedAt?: string`, `createdBy?: string | null`, `updatedBy?: string | null` sur `BoardElement`.
- `app/web/src/element-export.ts` *(nouveau module pur/utilitaire)* -- Regrouper : (1) `extractStyleSnapshot` / `stylePatchForTarget` (Copier/Coller le style par type), (2) `buildCsvExport` + `triggerFileDownload` (export CSV Excel UTF-8 BOM `;`), (3) `renderElementToPngBlob` + `copyElementAsPng` (rendu `<canvas>` 2× haute netteté + `ClipboardItem` avec repli téléchargement), (4) `loadCustomTemplates` / `saveCustomTemplate` / `deleteCustomTemplate` (`localStorage` `mira-custom-templates`, schémas validés).
- `app/web/src/selection.ts` --
  - Passer toutes les entrées de `CONTEXT_MENU_GROUPS` et `ORGANIZER_ENTRIES` en `wired: true` (zéro « bientôt »).
  - Enrichir `planContextMenu(selection, pseudo, opts?)` avec `hasCopiedStyle`, `zOrder: { canForward, canBackward }` (calculés par le nouveau helper pur `planZOrder(elements, targetId, action)`).
  - Étendre `boardKeyAction` avec `copy-style` (`Ctrl+Alt+C`), `paste-style` (`Ctrl+Alt+V`), `copy-png` (`Ctrl+Shift+C`), `z-front` (`PageUp`), `z-forward` (`Shift+PageUp`), `z-back` (`PageDown`), `z-backward` (`Shift+PageDown`).
- `app/web/src/components/SelectionActionBar.tsx` --
  - Câbler les 7 nouvelles actions dans `runWiredEntry`, le sous-menu « Organiser › » (entrées actives/désactivées sans « bientôt », plus 3e niveau « Déplacer vers le calque › » listant `Tableau (hors cadre)`, les cadres disponibles et `Nouveau cadre`), le popover « Enregistrer comme modèle » (saisie nom + Enregistrer) et le déclencheur `Info ›`.
  - Affiner `paintCtxPlacement` si `!fitsRight` afin que le menu `⋮` ne recouvre pas la barre d'actions au-dessus de l'élément quand assez de place existe dessous/à côté.
- `app/web/src/components/ToolRail.tsx` -- Afficher la section optionnelle « Mes modèles » sous `TEMPLATE_CARDS` dans le popover Modèles (clic = insertion centrée au viewport, bouton `×` = suppression du modèle personnel) sans toucher `TEMPLATE_CARDS`.
- `app/web/src/views/CanvasBoard.tsx` --
  - Trier `renderOrderElements` avec `payload.zIndex` (cadres par `(nestDepth, zIndex, idx)`, non-cadres par `(zIndex, idx)`).
  - Implémenter `barCopyStyle`, `barPasteStyle`, `barCopyPng`, `barZOrder`, `barMoveToLayer`, `barSaveTemplate`, `barInsertCustomTemplate`, `barExportCsv`, l'état/panneau `infoElementId` (ancré bas-droite au-dessus du `ZoomWidget`, fermable `×`/`Échap`) et les raccourcis clavier correspondants dans `onKeyDown`.
- `app/web/src/styles.css` -- Styles Miro propres pour le 3e sous-menu « Calque », le popover « Enregistrer comme modèle », le panneau `Info` (clair + sombre), et la section « Mes modèles » dans le rail.
- `app/server/tests/elements.test.ts` + `app/web/tests/selection.test.ts` + `app/web/tests/element-export.test.ts` + `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- Mettre à jour les anciens tests `bientôt` du menu `⋮` et couvrir intégralement M-1 à M-7.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/db.ts` + `app/server/elements-routes.ts` + `app/server/tests/elements.test.ts` -- ajouter `created_by`/`updated_by` (migration idempotente), exposer `createdAt`/`createdBy`/`updatedBy` dans `elementDto`, valider `payload.zIndex` et tester contrats/403 -- fournit persistance z-order et métadonnées Info réelles.
- [x] `app/web/src/api.ts` + `app/web/src/element-export.ts` + `app/web/tests/element-export.test.ts` -- implémenter et tester unitairement style clipboard, export CSV UTF-8 BOM, rendu PNG `<canvas>` et store de modèles personnels -- isole la logique pure hors vues.
- [x] `app/web/src/selection.ts` + `app/web/tests/selection.test.ts` -- câbler toutes les entrées `⋮` et « Organiser › » (zéro « bientôt »), ajouter `planZOrder` et les raccourcis clavier dans `boardKeyAction` -- garantit un planning pur testable.
- [x] `app/web/src/components/SelectionActionBar.tsx` + `app/web/src/components/ToolRail.tsx` + `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- brancher les 7 actions, sous-menu Calque, popover Modèle, panneau Info, tri `renderOrderElements`, section « Mes modèles » et raccourcis -- livre l'expérience complète façon Miro.
- [x] `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- adapter le test REQ-05 (zéro « bientôt » + inertie des entrées désactivées) et ajouter la suite E2E couvrant M-1 à M-7, puis rebuild + redémarrage `mira.service` + vérification visuelle/fonctionnelle en direct -- verrouille chaque entrée contre toute régression.

**Acceptance Criteria:**
- M-1: WHEN l'utilisateur ouvre le menu `⋮` ou « Organiser › » sur un post-it, Mira shall n'afficher aucun badge « bientôt » et garder uniquement le grisage logique Miro des actions contextuellement indisponibles.
- M-2: WHEN l'utilisateur déclenche « Copier le style » puis « Coller le style » (menu ou `Ctrl+Alt+C`/`Ctrl+Alt+V`), Mira shall transférer le style visuel compatible sans modifier le contenu, avec annulation `Ctrl+Z`.
- M-3: WHEN l'utilisateur déclenche « Copier en tant qu'image (PNG) » (menu ou `Ctrl+Shift+C`), Mira shall copier l'image PNG de l'élément dans le presse-papiers (ou la télécharger en repli) avec confirmation.
- M-4: WHEN l'utilisateur utilise « Organiser › » (`Avancer`, `Mettre au premier plan`, `Reculer`, `Mettre à l'arrière-plan`, `Déplacer vers le calque ›` ou `PgUp`/`PgDn`), Mira shall persister l'ordre d'empilement et le rattachement au cadre/calque cible avec persistance au rechargement et `Ctrl+Z`.
- M-5: WHEN l'utilisateur clique « Enregistrer comme modèle », Mira shall mémoriser le modèle nommé et permettre de le réinsérer (ou supprimer) depuis « Modèles » dans le rail sans altérer le lot gelé.
- M-6: WHEN l'utilisateur clique « Exporter au format .csv (Excel) », Mira shall télécharger un fichier `.csv` UTF-8 avec BOM ouvrable directement dans Excel contenant les données de l'élément.
- M-7: WHEN l'utilisateur clique « Info › », Mira shall afficher un panneau Info lisible présentant auteur/créateur, dates de création et dernière modification, type, dimensions, position et verrou.

## Implementation Notes

- Migration SQLite idempotente `created_by`/`updated_by` couverte dans `app/server/tests/db-migration.test.ts` (reconstruction complète + `ALTER TABLE` incrémental).
- Helper `awaitCancelledClickReservation` dans `CanvasBoard.tsx` pour éviter qu'un raccourci clavier immédiatement après un clic de sélection ne rencontre une réservation de clic en cours d'acquittement.
- Contrôle visuel et fonctionnel final effectué sur `http://localhost:3000` après `npm run build` et `systemctl --user restart mira.service` : M-1..M-7 tous validés, zéro badge « bientôt », zéro erreur HTTP.

## Plan Change Log

## Review Triage Log

Verdicts (quick): 1 high, 4 medium, 1 low, 0 false, 0 maybe-false.

| # | Location | Verdict | Route | Evidence |
|---|----------|---------|-------|----------|
| 1 | `app/web/src/views/CanvasBoard.tsx:3522-3526`, `4170` | `medium` | `patch` | Vérifié : le gestionnaire `Escape` teste `infoElementId !== null` au lieu de `infoElement !== null` ; si l'élément affiché dans Info a été supprimé localement ou à distance, `infoElementId` reste non nul et avale le premier `Échap` au lieu de désélectionner. |
| 2 | `app/web/src/views/CanvasBoard.tsx:4051-4075`, `app/web/src/presence.ts:61-65` | `high` | `patch` | Vérifié : `decideGesture` renvoie `proceed` dès qu'au moins un id est accordé ; en cas d'accord partiel sur un lot `planZOrder` multi-éléments, `barZOrder` patche des pairs non sélectionnés ou fait sauter `target` au-delà d'un pair non décalé. Exiger l'accord complet du lot `patches` (sinon relâcher et annuler avec le toast nommé déjà émis). |
| 3 | `app/web/src/components/SelectionActionBar.tsx:889-895`, `919-936` | `medium` | `patch` | Vérifié : `Math.max(0, cb.bottom - CTX_FLIP_PAD - parentTop - height)` empêche de remonter `.ctx-sub`/`.ctx-sub-layer` au-dessus de son parent quand `minTop < 0`, provoquant un débordement bas ; `row.offsetTop - scrollTop + 6` compte deux fois le padding haut de `.ctx-menu` ; le repli `below`/`above` de `.ctx-sub-layer` ne borne pas son `maxHeight` à l'espace disponible. |
| 4 | `app/web/src/styles.css:1646-1650`, `1315-1318` | `low` | `patch` | Vérifié : `--color-brand` n'existe pas dans `:root` (remplacer par `--color-primary`) et `#c92a2a` sur `.rail-custom-template-delete:hover` est un hex hors jeton (utiliser `var(--color-danger)` sans fallback divergent). |
| 5 | `app/web/src/element-export.ts:427-438`, `588-608`, `810-821` | `medium` | `patch` | Vérifié : pour un élément `text` auto-dimensionné (`w: null, h: null`), `computePngCanvasSize` borne la largeur à 640 px mais estime la hauteur sur les paragraphes non enveloppés (`split(/\r?\n/).length`), tronquant verticalement les lignes enveloppées au `ctx.clip()` dans le PNG généré. |
| 6 | `app/web/src/selection.ts:1394`, `app/web/src/element-export.ts:983-997`, `app/server/elements-routes.ts:361-370` | `medium` | `patch` | Vérifié : les images posées portent `payload.url = '/assets/images/...'`, refusé en 400 (`http(s) attendu`) au `POST` lors de la réinsertion d'un modèle. Désactiver logiquement `save-template` sur `type === 'image'` dans `planContextMenu` (`wired: true, enabled: false`) et refuser les images sans URL `http(s)` dans `saveCustomTemplate` (sans relâcher la garde URL serveur). |

## Design Notes

- **Z-order sans migration de table risquée** : `payload.zIndex` (entier fini) s'intègre nativement dans `PATCH /api/elements/:id`, les snapshots `versions`, la diffusion WebSocket et `recordPatchGesture` (undo/redo) tout en conservant la partition cadres-dessous-éléments (`epic-cadre`).
- **« Déplacer vers le calque › » adapté au modèle Mira** : Mira modélise les conteneurs par Cadres (`payload.frameId`, validé anti-cycle serveur) plutôt que des calques séparés ; le 3e sous-menu expose donc « Tableau (hors cadre) », chaque cadre déverrouillé du board (avec coche sur le courant) et « Nouveau cadre ».
- **Modèles personnels (`localStorage`)** : même choix léger que les couleurs personnalisées (`mira-sticky-custom-colors`), affiché dans une section dédiée « Mes modèles » sous `TEMPLATE_CARDS` dans `ToolRail.tsx` pour respecter le lot gelé (`templates.test.ts`).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm run build && npm test` -- expected: 0 erreur TS, `dist/web` reconstruit, 100 % des tests unitaires et serveur verts
- `cd app && npx playwright test web/tests-e2e/pilule-contextuelle.spec.ts web/tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: 100 % des tests E2E verts (M-1 à M-7 + non-régression)

**Manual checks (if no CLI):**
- Après `cd app && npm run build` et `systemctl --user restart mira.service`, contrôler visuellement et fonctionnellement chaque entrée du menu `⋮` et de « Organiser › » en direct sur `http://localhost:3000` (captures réelles : zéro « bientôt », sous-menu Organiser + Calque, panneau Info, Copier/Coller style, PNG, Modèle dans ToolRail, Export CSV).
