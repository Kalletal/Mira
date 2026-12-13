---
title: 'Icône Type d''élément = grille de formes identique à Miro (12 + Plus de formes) ; « Convertir en » retiré pour toujours'
type: bugfix
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: '2029319'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - _bmad-output/epic-toolbar-contextuel-element/miro-barre-contextuelle-post-it-2026-12-12.png
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-06/REQ-09 (barres Miro), parité capture demandeur ; annule la surface UI « Convertir en » livrée par 2029319. Retour demandeur 2026-12-13 : « ce bouton n'est pas dans la barre de Mira et n'y sera jamais !!!!! » (rappelé 3 fois — décision épopée réaffirmée).

**Problem:** L'icône tout à gauche des barres ouvre un menu libellé « Texte/Forme » qui n'existe PAS chez Miro, et aucune trace du menu de formes Miro. Le demandeur veut l'icône type IDENTIQUE aux captures fournies : grille SANS TEXTE de 12 formes + bouton « Plus de formes » dépliant ~15 nouvelles (captures aa947f10/ec429b70, tooltip « Autres formes » sur le déclencheur).

**Approach:** Supprimer TOUTE surface « Convertir en » des barres (popover 2029319 → remplacé) ; l'icône element-type ouvre la grille Miro : 12 glyphes outline sans libellé + footer « Plus de formes » qui déplie l'étendu avec son contrôle bas (« Afficher toutes les formes… »). Chaque entrée PLACE RÉELLEMENT sa forme dans Mira dès aujourd'hui — extension de la matrice serveur SHAPES (~27 kinds), silhouettes CSS `.shape-g-*`, glyphes SVG tracés depuis les captures. Sur post-it/texte : conversion-via-shape (surface barConvert réutilisée INVISIBLEMENT) ; sur forme : PATCH payload.shape existant.

**Décisions de design posées (veto en une passe — aucune question ouverte) :**
- **D1** — « Convertir en » : aucun contrôle NI libellé visible dans les trois barres, jamais plus ; le popover Texte/Forme de 2029319 disparaît du DOM. Le moteur serveur PATCH {type} est conservé (plomberie invisible réutilisée par la grille).
- **D2** — Grille : 3 colonnes d'icônes outline sans texte, ordre et silhouettes repris des captures demandeur ; footer « Plus de formes » → lignes supplémentaires + bouton bas (« Afficher toutes les formes… », tronqué comme capture s'il dépasse) ; ancrage sous l'icône (recette anchorPopoverLeftToTrigger), actif = anneau Miro, tooltip déclencheur « Autres formes ».
- **D3** — Toutes les entrées sont tracées et fonctionnelles (aucune grisée « bientôt » dans cette grille) : matrix SHAPES élargie côté serveur, silhouettes CSS + glyphes menu/rail pour chaque nouveau kind ; sélection depuis n'importe laquelle des trois barres = élément de CE type posé sur place.

## Boundaries & Constraints

**Always:** Identité visuelle aux captures miro-menu-formes-* (référentiel validé demandeur) ; INV-T1 — rendu canvas, viewport.ts et gestes pointeur inchangés (la silhouette vit dans .shape-frame/.shape-paint comme les 7 kinds existants) ; INV-T2 verrous E02 intacts.

**Never:** Réintroduire « Convertir en » sous une forme ou autre dans les barres — décision demandeur 2026-12-13, définitive (« n'y sera jamais ») ; toucher au menu ⋮ ni aux autres grisées « bientôt » ; changer les glyphes/positions des AUTRES contrôles des rangées.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 | RENDU barre | post-it/texte/forme sélectionné (mono) | icône type en tête SANS libellé visible de conversion ; clic ⇒ grille 12 formes sans texte + « Plus de formes » ancrée sous l'icône | — |
| REQ-09+ | HAPPY_PATH picker | clic sur une des formes de la grille (dépliée ou non) | élément POSÉ avec cette silhouette, contenu éditable ; persisté au reload ; barre suit la nouvelle variante | — |
| INV-T2 | ERROR_CASE verrou | élément verrouillé/protégé autrui | icône type coupée comme les autres contrôles (disabled), grille jamais ouverte | pipeline E02 inchangée |

</frozen-after-approval>

## Code Map

- `app/server/elements-routes.ts` -- `SHAPES` (~ligne 56, source du CHECK payload + SHAPE_DEFAULTS + validation PATCH) : ÉLARGIR au set complet Miro ; DEFAULTS par kind (w/h raisonables). Pas de migration DB (le type 'shape' existe déjà en CHECK).
- `app/web/src/api.ts` -- union `ShapeKind` miroir du serveur — élargie.
- `app/web/src/views/CanvasBoard.tsx` -- rendu shape (~4183-4245) : `.shape-frame/.shape-paint.shape-g-<kind>` + contenu interne déjà généralisés ; AUCUNE modification attendue au-delà des classes portées par le nouveau kind.
- `app/web/src/styles.css` -- silhouettes existantes `.shape-g-*` (clip-path/masques) : AJOUTER une règle silhouette par nouveau kind (~20).
- `app/web/src/components/ToolRail.tsx` -- glyphes outline existants + `SHAPE_ICONS` : étendre aux nouveaux kinds (source unique des icônes menu ET rail ; ordre du registre = captures).
- `app/web/src/components/SelectionActionBar.tsx` -- SUPPRIMER le popover convert (`sticky-convert-popover`, rows libellées, onConvert/barConvert UI) et brancher element-type sur la NOUVELLE grille : 3 colonnes sans texte (recette CSS `.shape-shape-popover` déjà en grille 4×32px → recalage 3 col + footer), état « déplié » local du picker, footer « Plus de formes »/« Afficher toutes les formes… », actif = anneau ; réutiliser anchorPopoverLeftToTrigger. SelectionActionsProps.onConvert remplacé par onPickShape(kind) câblé côté board : shape → PATCH payload.shape (barShapeChange existant) ; sticky/texte → conversion via surface barConvert (PATCH {type:'shape'}) PUIS payload.shape — atomique si possible, sinon deux patches enchaînés.
- `app/web/tests-e2e/pilule-contextuelle.spec.ts` -- tests convert 2029319 à RÉÉCRIRE en tests picker (grille sans texte, Plus de formes déplie, pose+persistance par kind, refus verrou) ; attentes DOM rangée inchangées (element-type en tête).
- `app/server/tests/elements.test.ts` -- validation SHAPES élargie : kinds Miro acceptés au POST/PATCH, hors-set refusé nommé.
- Captures demandeur à recopier dans l'épopée pour référence : scratchpad session → `_bmad-output/epic-toolbar-contextuel-element/miro-menu-formes-{initiale,etendue}-2026-12-13.png`.

## Tasks & Acceptance

**Execution:**
- [x] captures + registre -- copier les 2 captures demandeur dans le dossier épopée ; étendre `SHAPES` serveur (set Miro des captures) + SHAPE_DEFAULTS + miroir client api.ts.
- [x] silhouettes + glyphes -- styles.css `.shape-g-*` par nouveau kind (clip-path outline fidèle capture) + ToolRail icônes SVG (source unique rail/menu).
- [x] grille picker -- SelectionActionBar : popover grille 3 col sans texte + footer « Plus de formes » dépliant ; suppression COMPLÈTE du popover convert libellé ; branchement board onPickShape (shape direct / sticky-texte conversion→kind) via surfaces PATCH existantes.
- [x] tests -- unit serveur (matrice SHAPES élargie), réécriture e2e convert→picker (grille, dépliage, pose par kind persistée au reload, verrou coupé), non-régression pilule-regression.

**Acceptance Criteria:**
- WHEN un élément est sélectionné et l'icône type cliquée, Mira shall afficher la grille de formes des captures — SANS AUCUN texte « Convertir en » dans les barres ni dans le menu.
- WHEN une forme de la grille (y compris dépliée) est choisie, Mira shall poser cet élément avec cette silhouette, éditable et persistée au reload.

## Implementation Notes

Reprise du plan bloqué plan-parite-visuelle-convertir-en.md (supprimé non commité) : ses clarifications OQ vivent ici en Intent/Décisions. La frustration demandeur porte sur la surface UI « Convertir en » — D1 l'annule ; le moteur serveur 2029319 reste, invisible.

## Plan Change Log

## Review Triage Log

- Pass quick (session a34d2d22, modèle épinglé Qwen4) — 7 findings : A/F1+F2 MEDIUM / B/F3 MEDIUM / C/F4 false / D/F5 low / E/F6+F7 low.
- Entrée A « silhouettes brace-left/brace-right pixel-identiques ; card/table/note retombent sur rectangles arrondis sans marques » — verdict MEDIUM. Vérifié : règle groupée .shape-g-brace-* identique pour les deux ; D3 exigeait des silhouettes fidèles capture. Route PATCH.
- Entrée B « popover ▢ = 27 entrées sans max-height/défilement alors que rail-popover et shape-grid l'ont » — verdict MEDIUM. Vérifié : .shape-shape-popover sans garde, débord possible près des bords viewport. Route PATCH (recette sœurs).
- C « IconEllipse modifié (ellipse→cercle), hors étendue annoncée » — verdict FALSE. Réfutation : D2 gelé impose l'identité visuelle aux captures ; la capture demandeur montre un rond outline — le changement EST la parité exigée, commentaire d'intention en place.
- Entrée D « garde w/h serveur ne se déclenche que si NI w NI h au body (w seul absent → shape à w=null) » — verdict LOW. Vérifié : trou réel mais inatteignable depuis barPickShape (aucun w/h envoyé). Route PATCH (condition par dimension + test).
- Entrée E « paramètre label mort de wiredShapeGridButton + chaînes Autres/Plus de formes hors registre ; commentaires obsolètes (barConvert, 7 formes) » — verdict LOW. Vérifié : oui partout. Route PATCH (nettoyage direct, pas d'ajout de surface).

## Verification

**Commands:**
- `cd app && npm run typecheck && npm test` -- expected: 0 erreur TS, tests verts
- `cd app && npx playwright test tests-e2e/pilule-contextuelle.spec.ts tests-e2e/pilule-regression.spec.ts --reporter=line` -- expected: specs entières vertes (picker épinglé)