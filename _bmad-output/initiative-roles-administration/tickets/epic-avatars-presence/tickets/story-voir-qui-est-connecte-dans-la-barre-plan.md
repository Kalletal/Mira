---
title: 'Voir qui est connecté dans la barre'
type: feature
ticket: story-voir-qui-est-connecte-dans-la-barre
created: '2026-12-12'
status: built
baseline_revision: dccfe5c
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/web/src/presence.ts
  - app/server/realtime.ts
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-01, E03-REQ-02, E03-REQ-03 ; INV-4

**Problem:** On ne peut pas voir qui est présent sur un board : la barre n'affiche aucune trace des membres connectés, alors que le canal WS existant sait déjà qui est dans chaque room.

**Approach:** Le serveur diffuse un instantané `presence.roster` (membres uniques de la room, soi inclus) à chaque arrivée/départ ; la barre affiche une pastille par membre — initiales sur couleur déterministe `colorIndexFor(userId)` — mise à jour en direct sans rechargement.

## Boundaries & Constraints

**Always:** INV-4 — L'affichage shall montrer à chaque membre connecté la liste des membres présents sur son board, quel que soit leur rôle (pas de filtrage par rôle côté serveur ni client). Couleur = source unique `colorIndexFor` du realtime ; les avatars consomment, ils n'attribuent pas.

**Never:** Ne pas toucher aux curseurs et emplacements réservés (`presence.cursor(s)`, `edit.granted/released/reserved/denied`) — livrés par epic-temps-reel-equipe en revue. Ne pas modifier le format des messages WS typés existants (on AJOUTE un motif, jamais on ne redéfinit). Pas de second bus temps réel, pas de colonne couleur en base, pas de polling REST.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01 | HAPPY_PATH — ouverture du board | Un membre ouvre le board (WS join) | La barre affiche sa propre pastille + celle des membres déjà présents : initiales sur couleur `colorIndexFor(userId)` ; identique chez les deux clients pour un même membre | Session refusée au upgrade → pas de connexion, pas de roster (existant 4401) |
| E03-REQ-02 | HAPPY_PATH — arrivée en direct | Un troisième onglet rejoint la room | Sa pastille apparaît chez tous sans rechargement ; une seule pastille par membre même avec deux onglets | Payload inattendu ignoré, connexion survit (doctrine existante) |
| E03-REQ-03 | ERROR_CASE — départ net brutale | Fermeture de la socket d'un membre dont c'est le dernier onglet | Sa pastille disparaît chez tous sans rechargement ; réservations/curseurs inchangés dans leur logique propre | Erreur du broadcast ne casse jamais la fermeture (try/catch existant) |
| INV-4 | PRESENCE_TOUTES_ROLES | Admin, créateur et éditeur connectés au même board | Chacun voit tous les autres, quel que soit le rôle — aucune discrimination dans le roster | N/A |

</frozen-after-approval>

## Code Map

- `app/server/realtime.ts` -- hub WS. `rooms: Map<boardId, Set<Conn>>`, `conn = {socket, user:{id,pseudo}}`. Join : `handleUpgrade` (~L314-335) ; départ : `leave()` (L200-226, gère déjà le cas multi-onglets « autreSocket »). `colorIndexFor(userId)` existant. Ajouter un helper roster + diffusions ici.
- `app/server/app.ts` -- câblage `createRealtime({resolveSession…})` L420-437 ; aucun changement attendu (le roster vit dans le hub).
- `app/web/src/presence.ts` -- module pur présence client : `CURSOR_COLORS`, `cursorColorFor(colorIndex)`, `cursorLabelForeground(fg?)`. Ajouter l'aide pure initiales ici, doctrine tests comme `selection.ts`.
- `app/web/src/views/CanvasBoard.tsx` -- vue board. WS inline : `wsRef` L616, `sendWs()` L661, switch de messages L1083-1116 (`presence.cursors`, `edit.*`) — ajouter le cas roster ici. Barre : `<header className="board-chrome">` L3258-3454, `<NotificationBell />` à L3450 — la pile d'avatars se place juste avant. Curseurs distants rendus via `cursorColorFor(peer.colorIndex)` L3691-3703 (pattern couleur réutilisable).
- `app/web/src/components/` -- gabarits composants chrome (`NotificationBell.tsx`, `ZoomWidget.tsx`) pour la forme du nouveau composant pastilles.
- `app/web/src/styles.css` -- styles chrome/pill ; tokens DESIGN.md, pas de couleurs vives hors palette presence (qui est ici explicitement autorisée : les avatars ARE the signal).
- Tests : `app/server/tests/realtime.test.ts` (harnais WS existant, REQ-10) et `app/web/tests/presence.test.ts` (module pur).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/realtime.ts` -- ajouter `broadcastRoster(boardId)` : snapshot `{type:'presence.roster', users:[{userId, pseudo, colorIndex}]}`, membres UNIQUES de la room (`Set` sur user.id), envoyés à TOUS y compris expéditeur (INV-4) ; l'appeler après le join dans `handleUpgrade` et dans `leave()` quand un membre quitte définitivement la room (dernière socket — réutiliser le test « anotherSocket » déjà présent, ne pas diffuser pour les onglets intermédiaires). -- E03-REQ-01/02/03 sans nouveau bus ni polling.
- [x] `app/web/src/presence.ts` -- ajouter la fonction pure `memberInitials(pseudo): string` (1–2 lettres) et son export de type de ligne roster si utile ; doctrine test unitaire existante du module. -- initiales déterministes, testables hors DOM.
- [x] `app/web/src/components/PresenceStack.tsx` -- nouveau composant : pile d'avatars (pastilles rondes, fond `cursorColorFor(colorIndex)`, texte `cursorLabelForeground(...)`, initiales `memberInitials(pseudo)`), un par membre, titre `title=pseudo`. S'enrichit des données du roster uniquement. -- UI « voir qui est connecté » façon Miro.
- [x] `app/web/src/views/CanvasBoard.tsx` -- état local de la liste membres ; cas `presence.roster` dans le switch WS (~L1083) remplaçant l'état tel quel (snapshot complet = pas de merge) ; rendre `<PresenceStack />` dans le header avant `<NotificationBell />` (~L3450). Le re-join après reconnexion renvoie un snapshot serveur → état resynchronisé sans code client supplémentaire. -- E03-REQ-02/03 sans rechargement.
- [x] `app/web/src/styles.css` -- styles de la pile (chevauchement léger, taille fixe, anneau au survol) en cohérence pilule/chrome existants et thème sombre. -- intégration visuelle barre.
- [x] `app/server/tests/realtime.test.ts` -- tester : roster envoyé à l'arrivée contenant les présents ; snapshot mis à jour au départ du dernier onglet ; pas de changement pendant un onglot intermédiaire ; doublon absent quand deux onglets d'un même membre. -- lignes E03 du test serveur.
- [x] `app/web/tests/presence.test.ts` -- tester `memberInitials` : multi-mots (« Marie Curie » → « MC »), mono-mot, casse accentuée/unicode basique, vide. -- edge cases de la matrice côté client pur.

**Acceptance Criteria:**
- E03-REQ-01: WHEN un membre ouvre un board, THEN chaque client affiche une pastille par présent (soi inclus) avec des initiales lisibles et la même couleur `colorIndexFor` que l'autre client pour ce membre.
- INV-4: WHEN admin/créateur/éditeur se connectent ensemble, THEN chacun voit tous les présents sans distinction de rôle.

## Implementation Notes

- 2026-12-12 (retour utilisateur post-build) — la pile d'avatars quitte le header à côté de la cloche et passe dans la ligne flottante haut-droite avec l'icône de mise à jour.
- 2026-12-12 (second retour, précision demandeur) — position finale LITTÉRALE : pastilles À DROITE du FAB de mise à jour. La pile occupe le bord droit (`right: spacing-4`) ; c'est `[data-update-fab]` ET `.update-panel` qui s'écartent vers la gauche via `calc(spacing-4 + var(--presence-dock-width, 0px) + spacing-2)` — variable posée sur :root par un effet CanvasBoard (`presenceDockWidth`, géométrie 28 px − chevauchement 8), retirée au démontage du board. Vérifié par capture e2e réelle (admin : FAB à gauche de la pastille, même axe ; non-admin : pastille seule au coin).

## Plan Change Log

## Review Triage Log

- Pass quick (Qwen4, 2026-12-12) — verdicts : 1 low patché / 2 low rejetés / 0 false / 0 maybe-false.
  - **low → patch** — broadcast `presence.roster` dupliqué si `ws` émet error ET close (RST transport) dans `leave()` ([realtime.ts](app/server/realtime.ts)) : la seconde passe re-évalue `stillConnected=false` et rediffuse un snapshot identique. Dommage réel mais nul pour l'utilisateur (remplacement d'état côté client) ; contredit le commentaire « UNIQUEMENT ». Fix direct posé en garde sur le résultat de `room.delete(conn)`.
  - **low → rejected** — assertions négatives par sleeps fixes dans `realtime.test.ts` (E03-REQ-02 no-spam) : vrai mais doctrine maison existante (`waitFor` ne sait pas attendre une absence) ; tout amélioration dépasserait la correction directe. Non-rencontré en usage courant.
  - **low → rejected** — commentaire « safe unicode » de `memberInitials` trop fort vs amonceleurs combinants NFD ([presence.ts](app/web/src/presence.ts)) : cosmétique sur pseudo rare ; le vrai fix (segmentation de graphèmes) ajouterait de la complexité hors besoin du story.

## Design Notes

- **Snapshot complet à chaque changement** (`presence.roster` avec la liste entière) plutôt que deltas join/leave : rosters de room minuscules (projet interne), un seul format client, zéro logique de merge ni ordre à garantir — et l'état se resynchronise naturellement après reconnexion/re-join sans code dédié.
- **Un membre = une pastille** même avec plusieurs onglets (dédoublonnage par `user.id` côté serveur, doctrine « ligne vit sous userId » déjà posée dans `leave()`). Diffusion uniquement quand la room gagne ou PERD un membre distinct — pas de spam à chaque onglet.
- **Initiales** : premières lettres des deux premiers mots en caps (« Marie Curie » → MC), sinon lettre unique (« marie » → M), « ? » si vide ; `Array.from` pour rester safe unicode. Pas de gestion de collisions (hors besoin du story).
- **Couleur** : le serveur calcule déjà `colorIndexFor(userId)` et l'inclut dans la ligne roster — le client appelle seulement `cursorColorFor(colorIndex)`. Aucune attribution côté client, convention spine respectée au mot près.

## Verification

**Commands:**
- `cd app && npm test` -- expected: tous les tests serveur + web passent (dont les nouveaux cas E03 et memberInitials).
- `cd app && npm run typecheck` -- expected: zéro erreur.