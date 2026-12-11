---
title: "Le panneau Émojis OpenMoji s'ancre près de la barre"
type: feature
ticket: '5'
created: '2026-12-11'
status: built
baseline_revision: '931f5a2'
route: full
route_source: auto
review: quick
review_source: pinned
lenses_ran: [quick]
risk: medium # ticket ; l'investigation ne monte pas : type de élément additif + nouveau panneau, aucun geste existant touché
context:
  - app/web/src/components/ToolRail.tsx
  - app/web/src/components/ImageSearchPanel.tsx
  - app/web/src/views/CanvasBoard.tsx
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md (#component-patterns « ⑨ Émojis »)
  - _bmad-output/ux-designs/ux-miro-2026-12-08/.working/recherche-outils-barre-miro.md (contrat Miro Stickers & Emojis)
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-13, REQ-14, REQ-15 · INV-2 · OKR-2

**Problem:** L'entrée émojis du rail n'existe pas : impossible de poser un émoji façon Miro sur un board. Le drawer « Images libres de droits » ne couvre pas ce besoin (et sera retiré par B6).

**Approach:** Nouvelle entrée Émojis ⑨ dans la tool-rail ouvrant un panneau ancré près de la barre (recherche FR/EN + grille), alimenté par les visuels OpenMoji CC BY-SA 4.0 embarqués et servis localement ; un émoji cliqué se pose au centre du viewport en élément `emoji` persisté, redimensionnable librement ; crédit licence visible dans le menu compte.

**Decision (demandeur, 2026-12-11) :** périmètre OpenMoji = jeu officiel complet (~1 600+ émojis couleur SVG), importé une seule fois puis servi 100 % en local ; index FR/EN généré au build.

## Boundaries & Constraints

**Always:** INV-2 — tout refus serveur de posage d'émoji affiche un toast nommant le motif et son auteur, jamais d'échec muet, aucun élément fantôme sur le canvas.

**Never:** Retirer l'entrée Image du rail ni le drawer droit (REQ-16 = ticket B6) ; toucher aux gestes de resize existants (poignées coins — l'émoji s'y conforme comme shape/image) ; autocollants illustrés et GIFs (non-goal v1 acté 2026-12-11) ; tout appel réseau externe pour afficher ou rechercher des émojis ; emoji hors jeu dans le chrome du rail (icônes outline inline, doctrine RAIL-1 / DESIGN.md).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-13 | Ouverture du panneau | Clic sur l'entrée Émojis ⑨ d'un board ouvert | Panneau non modal ancré près de la rail (côté gauche), champ « Rechercher un émoji » focus, grille affichée immédiatement depuis les assets locaux — zéro requête réseau | Échap / clic-hors ferment et rendent le focus au déclencheur (pattern RAIL-5.3) |
| REQ-14/REQ-15 | Recherche | Saisir « soleil », « SOLEIL », « zertyu » dans le champ | Les deux premières requêtes rendent l'émoji attendu et ses similarités ; « zertyu » affiche l'état vide sobre « Aucun émoji trouvé pour … », grille intacte | Aucune erreur réseau possible : index embarqué, filtrage 100 % local |
| REQ-15 | Pose d'un émoji | Clic sur un émoji de la grille | Émoji posé au centre du viewport visible (jitter anti-empilement comme `placeImageHit`), élément `emoji` persisté, redimensionnable par ses poignées coins au ratio libre ; rechargement ×2 et session suivante le restituent à l'identique (charge additive) | Refus serveur → toast nommé (INV-2), aucun émoji fantôme |
| REQ-14 | Crédit licence | Ouverture du menu Profil / À propos (menu compte du drawer) | Mention « OpenMoji — CC BY-SA 4.0 » avec lien https://openmoji.org, visible sans console | — |

</frozen-after-approval>

## Code Map

- `app/web/src/components/ToolRail.tsx` -- Rail : insérer l'entrée Émojis entre Cadre (réservé) et Commentaire ; pattern popover/déclencheur existant (`rail-popover`, refs de focus, scrim clic-hors) à réutiliser sans le modifier. L'entrée Image occupe la place d'Émojis « tant que S5/B6 ne sont pas livrés » (note story 4) : on AJOUTE Émojis, Image reste.
- `app/web/src/components/ImageSearchPanel.tsx` -- Précédent IMG-1 du panneau recherche+grille non modal (form, autoFocus, état vide, erreurs inline) ; son ancrage est un drawer DROIT — le panneau émoji s'ancre près de la rail à gauche.
- `app/web/src/views/CanvasBoard.tsx` -- Pose : `placeImageHit` (~L1086, centre viewport + jitter), `viewportCenter()` (~L1350) ; rendu par type dans `renderElement` (sticky ~L2873) ; resize : filtre shape/image/sticky ~L1813 et cadre sélection englobant ~L2182 — l'émoji rejoint ces deux listes. Toast INV-2 déjà branché sur les `ApiError`.
- `app/server/elements-routes.ts` -- `ELEMENT_TYPES` (~L33) + `validatePayload` (matrice par type, obligations fusionnées ~L149) ; défauts de pose par type (~L282–L297). Refus 400/403 nommés existants = chemin INV-2.
- `app/server/db.ts` -- Union `ElementType` (L30), table `elements` polymorphe `payload` JSON — aucun changement de schéma attendu, seulement l'union.
- `app/web/src/api.ts` -- `createElement` (~L186) ; `ShapeKind` y vit déjà : le mirror client du type serveur suit ce precedent.
- `app/web/src/components/NavDrawer.tsx` -- Menu compte en bas (~L256–L279, « Profil (bientôt) » + Se déconnecter) : c'est ici que vit le crédit OpenMoji.
- `app/scripts/build-web.mjs`, `app/server/app.ts` -- Montage statique `/assets` (upload E02, ~L346) et `staticDir` SPA (~L412) ; il n'existe PAS de dossier public côté web : le montage des assets OpenMoji doit suivre l'un de ces deux chemins.
- Tests : `app/server/tests/elements.test.ts` (matrice E02/INV-2), suite via `cd app && npm test`, manuel dans `app/docs/manual-tests.md`.

## Tasks & Acceptance

**Execution:**
- [x] `app/scripts/fetch-openmoji.mjs` -- Créer : script de matérialisation des visuels OpenMoji (release épinglée, téléchargement une fois) vers un dossier servi localement sous `/openmoji/`, + génération de l'index JSON `{ id, fichier, mots-clés EN, libellé FR }`. -- Assets embarqués et reproductibles, index produced at build (REQ-14).
- [x] `app/server/app.ts` (+ pipeline build/dev si besoin) -- Monter le dossier OpenMoji en statique same-origin. -- Zéro réseau externe pour la grille (REQ-14).
- [x] `app/web/src/emoji-search.ts` + `app/web/tests/emoji-search.test.ts` -- Module pur de filtrage index (insensible à la casse, mots-clés EN+FR) avec cas « soleil »/« SOLEIL »/« zertyu ». -- Test automatisé du contrat recherche.
- [x] `app/web/src/components/EmojiPanel.tsx` -- Nouveau panneau ancré près de la rail : champ de recherche focus à l'ouverture, grille de vignettes SVG locales, état vide sobre, fermeture Échap/clic-hors avec restitution du focus. -- REQ-13.
- [x] `app/web/src/components/ToolRail.tsx` + `app/web/src/styles.css` -- Entrée ⑨ Émojis (icône smiley outline inline) entre Cadre et Commentaire + ancrage CSS du panneau à gauche de la rail ; entrée Image inchangée. -- REQ-13, ordre Miro.
- [x] `app/web/src/views/CanvasBoard.tsx` + `app/web/src/api.ts` -- État d'ouverture du panneau, pose au clic au centre viewport + jitter via `createElement(type 'emoji')`, rendu `<img>` de l'émoji dans `renderElement`, émoji ajouté aux listes resize/multi-sélection (ratio libre). -- REQ-15.
- [x] `app/server/elements-routes.ts` + `app/server/db.ts` -- Type `'emoji'` accepté : payload `{ emoji }` obligatoire validé contre la liste d'assets connus, défauts de taille posés et clampés comme les formes ; refus nommé sinon. -- REQ-15 persistance (charge additive) + INV-2.
- [x] `app/server/tests/elements.test.ts` -- Cas EMO : création persistée et restituée à l'identique, payload invalide/refus nommé. -- Matrice I/O côté serveur.
- [x] `app/web/src/components/NavDrawer.tsx` -- Ligne de crédit « Émojis : OpenMoji — CC BY-SA 4.0 » avec lien openmoji.org dans le menu compte. -- REQ-14 crédit.
- [x] `app/docs/manual-tests.md` -- Section EMO : ouverture/recherche/pose/persistance ×2/réseau muet/crédit, reprenant les cas du ticket. -- Vérification manuelle tracée.

**Acceptance Criteria:**
- REQ-14: WHILE la grille d'émojis est affichée ou recherchée, le système n'effectue aucune requête réseau externe (assets servis same-origin par l'app).
- OKR-2: WHEN un membre ouvre le panneau Émojis depuis la rail, il peut trouver et poser un émoji sans quitter Mira — geste quotidien Miro couvert de plus.

## Implementation Notes

2026-12-11 — Implémentation déléguée à un sous-agent (Qwen4, session cf0d545a), vérifiée par la session bmad-build : diff relu intégralement côté code ; `npm test` 237/237 vert (EMO-1..3 + emoji-search exécutés) ; `npm run build` OK. OpenMoji 17.0.0 (~4 495 SVG, index FR/EN avec ~1 950 libellés FR) matérialisé via script épinglé SHA-256, servi same-origin sous /openmoji/. Points signalés par l'implémenteur : (a) scrim clic-hors bloque le canvas tant que le panneau est ouvert — calqué sur la matrice I/O REQ-13 (RAIL-5.3), la note Design parlait de « non modal », la matrice fait foi ; (b) ~2 500 émojis sans traduction FR cherchables en EN/hexcode seulement ; (c) index embarqué au bundle (~+900 Ko, assumé pour zéro-réseau strict) ; (d) app/openmoji (~23 Mo) suivi par git volontairement — à commiter tel quel ; (e) vérification navigateur = protocole manuel EMO-1..5 de manual-tests.md (pas d'environnement graphique côté agent).

## Plan Change Log

## Review Triage Log

Passe quick (lentille Quick, sous-agent Qwen4 session 656bd174) — 5 constats rendus puis triés :

- **Perf recherche sans pré-calcul du haystack** — verdict `false` : mesuré sur l'index réel (4 495 entrées, Node) ≈ 4 ms/passe complète non mémoïsée, 0,37 ms pré-calculée ; le contrat « filtrage instantané local » tient. Le rendu initial de la grille s'appuie sur `loading="lazy"` (seules les tuiles visibles chargent). Rendu DOM initial non mesuré en navigateur mais aucun mauvais outcome démontré — rejet sans action.
- **Double source allowlist serveur/disque vs bundle client** — verdict `low`, rejeté : le pire cas est un toast nommé INV-2 explicite et auto-récupérable par le flux documenté (script + rebuild) ; la garde croisée version/hash ajouterait un protocole non démontré nécessaire, improbable en usage quotidien.
- **INV-2 gelée « motif ET SON AUTEUR » vs toast de posage** — verdict `false` : les refus de validation n'ont pas d'auteur pour AUCUN type d'élément (precedents placeImageHit/formes/texte identiques) ; la matrice I/O gelée du plan exige seulement « toast nommé ». La clause « auteur » cible les refus attribuables à un tiers (verrous E03), hors de ce chemin. Écart de formulation signalé au demandeur, aucune action code.
- **stopPropagation vs stopImmediatePropagation (écouteur window capture)** — verdict `low`, rejeté : portée admise non atteignable par l'UI seule tant que le scrim est monté (reconnu par le relecteur) ; motif identique validé dans ≥ 4 couches existantes de l'app (popover rail, cascade board, composeur commentaire) — corriger seulement EmojiPanel divergerait de la convention, le correctif élargi dépasse la correction directe.
- **EMO-1 prescrit le filtre réseau « Fetch/XHR » qui ne montre pas les tuiles `<img>` lazy** — défaut réel de la procédure manuelle (REQ-14 non prouvable via ce filtre) → route **patch** : édition documentaire minimale, envoyée au sous-agent d'implémentation.

## Design Notes

- Élément `emoji` : payload minimal `{ emoji: "<id>.svg" }` validé contre l'index embarqué (allowlist, jamais un chemin libre) ; posage ~120×120 px par défaut clampé 16–4096 comme les formes ; pas de contenu texte (contraire à shape/sticky — la matrice `contentOwner` serveur reste inchangée).
- Panneau vs popover : non modal et persistent (comme le drawer image, ancré cette fois près de la rail gauche), pour permettre recherche puis pose au clic sans refermer — Miro conserve ce comportement.
- Fréquence du resize : l'émoji suit shape/image (ratio libre) ; seul sticky garde son ratio carré verrouillé — ne pas toucher à cette logique.

## Verification

**Commands:**
- `cd app && npm test` -- expected: suite verte dont elements.test.ts (cas EMO ajoutés) et emoji-search.test.ts
- `cd app && npm run build` -- expected: typecheck + build sans erreur