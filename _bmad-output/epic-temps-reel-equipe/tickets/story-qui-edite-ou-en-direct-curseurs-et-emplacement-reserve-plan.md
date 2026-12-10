---
title: 'Qui édite où en direct : curseurs et emplacement réservé'
type: feature
ticket: '2'
created: '2026-12-10'
status: built
baseline_revision: '6aab75f'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran:
  - adversarial
  - edge-case-hunter
  - verification-gap
review_loop_iteration: 0
context:
  - _bmad-output/epic-temps-reel-equipe/arch-epic-e03/arch-epic-e03.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** REQ-10, REQ-11, REQ-12 — OKR-1 (aucun invariant direct : INV-1a/b/c sont portées par S1, cette story affiche leur état)

**Problem :** Sur le fondement WS de S1, aucun signal visuel ne montre qui édite où : les deux éditeurs avancent à l'aveugle et le refus nommé bloquant (INV-1b) arrive toujours trop tard. Demande demandeur 2026-12-10 : UX de conflit « comme Miro » — rendre visible la présence AVANT le geste pour que le refus devienne rare.

**Approach :** Présence éphémère agrégée côté serveur (AD-6) : chaque client émet sa position monde à une frame près ; le serveur fusionne la room et diffuse UN `presence.cursors` par fenêtre ~100 ms, expéditeur exclu ; rendu DOM en calque sur `.world` avec expiration 5 s. Emplacement réservé : anneau `{colors.primary}` + pseudo du détenteur affiché chez les autres clients via un motif additif symétrique d'`edit.released`. Palette de présence dédiée façon Miro validée par le demandeur (2026-12-10) : **20 teintes** vives et distinguables — dimensionnées pour ~20 utilisateurs simultanés, affectation déterministe `userId mod 20`, consignées comme token `presence-palette` dans DESIGN.md.

## Boundaries & Constraints

**Always:**
- Toute clause EARS du story intacte : émission ≤1/frame animée avec mouvement en delta (REQ-10a) ; agrégat unique ~100 ms expéditeur exclu (REQ-10b) ; curseur+pseudo en couleur d'avatar (REQ-10c) ; retrait à 5 s sans rafraîchissement (REQ-11) ; anneau `{colors.primary}` + nom pendant la réservation, retiré à la libération/refus (REQ-12a/b).
- AD-6 : aucune persistance des positions de pointeur — jamais en base, registre éphémère mémoire uniquement.
- L'état persisté `elements` reste vierge de toute donnée de présence (doctrine AD-3/S1) ; les anneaux lisent le registre WS receveur, pas `setElements`.

**Never:**
- Ne pas toucher au moteur canvas ni `viewport.ts` (gelés) — réutiliser `toWorld`, la transformation GPU `.world` et l'astuce d'échelle inverse du marquee.
- Pas de renégociation INV-1a/b : refus nommé reste le comportement ; last-write-wins serait une décision demandeur consciente, hors périmètre.
- Pas de polling côté client pour les curseurs ; pas de timer serveur par curseur (une fenêtre d'agrégation par room).
- Commentaires/@mentions/notifications : story 3 du même epic (`E03/S3`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-10a | Émission curseur | Pointeur A bouge sur le canvas, socket ouverte | `presence.cursor {x,y}` monde ≤ 1 par frame animée avec mouvement, rien si position inchangée ; jamais émis sans connexion ouverte | WS fermée : emission ignorée silencieusement (reconnexion gérée par S1) |
| REQ-10b | Agrégation serveur | Positions de A et B dans la room, rafales > 100 ms | UN `presence.cursors {users:[{userId,pseudo,colorIndex,x,y}]}` par fenêtre ~100 ms ; chaque destinataire ne reçoit que sa propre ligne exclue (agrégat filtré) | Payload malformé (`x`/`y` non numériques, users absent) : ligne ignorée, connexion survit |
| REQ-10c | Rendu multi-éditeurs | `presence.cursors` reçu chez B | Curseur de A peint sur le canvas (calque monde) + pseudo, couleur = `CURSOR_COLORS[colorIndex]` ; A ne se voit jamais lui-même | colorIndex hors palette : repli index 0 déterministe |
| REQ-11 | Expiration 5 s | A cesse de bouger ; > CURSOR_TIMEOUT_MS sans rafraîchissement | Le curseur de A est retiré du rendu chez B (aucun ghost figé) ; sortie immédiate si la socket de A ferme (ligne retirée + re-flush) | Timer client pur testable hors DOM |
| REQ-12a | Anneau réservé par un autre | A obtient `edit.granted` sur un élément ; serveur notifie les autres (`edit.reserved {elementId, pseudo}`) | Chez B et C : anneau d'édition `{colors.primary}` + nom de A affichés sur l'emplacement pendant la réservation | Élément supprimé/rechargé entre-temps : registre nettoyé au `resource.changed` deleted / reset connexion |
| REQ-12b | Retrait du ring | `edit.released {elementId, byPseudo}` (libération ou coupure INV-1c) | L'anneau et le nom disparaissent de l'emplacement chez les autres clients | Doublon d'événement : suppression idempotente |

</frozen-after-approval>

## Code Map

- `app/server/realtime.ts` — hub S1 : `sendToBoard(boardId, msg, exceptConn)`, `handleReserve()` (grant/denied nommé), `releaseReservation()` → broadcast `edit.released` sortant, `leave()` libère réservations à la fermeture. Y greffer : buffer de présence par room + flush agrégé, motif `presence.cursor`, annonce `edit.reserved` au grant, sortie du curseur dans `leave()`.
- `app/web/src/presence.ts` — module pur S1 (doctrine `selection.ts`) ; ajouter la section curseurs : constante d'expiration 5 s, garde « émettre seulement si déplacé », agrégation/merge daté, purge expirée. Ne pas modifier les fonctions de réservation/drag existantes.
- `app/web/tests/presence.test.ts` — harnais tests purs web existant (S1) ; compléter pour la section curseurs.
- `app/server/tests/realtime.test.ts` — tests WS serveur avec clients `ws` + cookie jar S1 (rooms, 4401, grant/denied) ; compléter matrice agrégation/anneau.
- `app/web/src/views/CanvasBoard.tsx` — `pointerWorld()` (l. ~493) convertit écran→monde via `toWorld(vpRef)` ; `onPointerMove` (l. ~779) point d'accroche emission ; dispatch WS unique `socket.onmessage` (switch l. ~386, `edit.released` y est un no-op commenté « l'anneau arrive en S2 ») ; calques monde dans `.world` : preview drag (l. ~1359) et marquee avec échelle inverse (`borderWidth / vpRef.current.scale`, l. ~1380) = pattern réutilisable ; `applyViewport()` (l. ~473) mute le transform GPU sans re-render.
- `app/web/src/styles.css` — tokens DESIGN.md en variables CSS ; ajouter classes curseur + anneau d'édition.
- `_bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md` State Patterns « Édition en cours » : l'anneau `{colors.primary}` + nom de l'éditeur est la spec visuelle du ring. Palette encre actuelle : `PALETTE` dans `app/web/src/components/SelectionActionBar.tsx` (l. 42).

## Tasks & Acceptance

**Execution:**
- [x] `app/server/realtime.ts` -- motif `presence.cursor {x,y}` validé (nombres finis), buffer « dernière position par userId » par room, flush UNIQUE agrégat `presence.cursors` par fenêtre ~100 ms (`PRESENCE_FLUSH_MS`) avec `colorIndex = userId mod n` déterministe ; chaque destinataire reçoit la variante sans sa propre ligne ; `leave()` retire le curseur et re-flush ; au grant, annonce additionnelle `edit.reserved {elementId, pseudo}` aux autres -- AD-6/REQ-10a-b/REQ-12a
- [x] `app/web/src/presence.ts` -- section pure « curseurs » : `CURSOR_TIMEOUT_MS = 5000`, garde d'émission delta (rien si inchangé), merge daté de l'agrégat, purge `>= timeout` testable hors DOM ; export `CURSOR_COLORS` (les 20 teintes épinglées en Design Notes) — la taille pinne le `userId mod 20` serveur -- REQ-10c/REQ-11
- [x] `app/web/src/views/CanvasBoard.tsx` -- emission rAF-coalescée du pointeur monde (une fois par frame avec mouvement, delta) sur le calque conteneur existant ; dispatch `presence.cursors` → état React + purge périodique 5 s ; calque curseurs dans `.world` en coordonnées monde avec compensation d'échelle via variable CSS posée par `applyViewport()` ; registre receveur `reservedBy` alimenté par `edit.reserved`/`edit.released` (+ nettoyages `resource.changed` deleted, reset/déconnexion), anneau + nom rendus sur l'emplacement -- REQ-10→12b
- [x] `app/web/src/styles.css` + `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- classes `.remote-cursor` (glyph pointeur couleur avatar + pastille pseudo `{typography.ui-sm}`) et `.edit-ring` (contour 2 px `{colors.primary}`, offset) + puce nom de l'éditeur ; token `presence-palette` (les 20 hex) consigné dans la section colors de DESIGN.md -- REQ-10c/EXPERIENCE.md
- [x] `app/web/tests/presence.test.ts` -- garde delta, merge daté d'agrégat, expiration ≥ 5 s exacte et purge idempotente ; taille palette pinée à 20 (dérive client↔serveur impossible) -- matrice REQ-10a/b-c/REQ-11
- [x] `app/server/tests/realtime.test.ts` -- trois sockets : rafale de curseurs → UN agrégat par fenêtre reçu par chaque autre, ligne expéditeur exclue, pseudo+colorIndex présents ; payload malformé ignoré sans tuer la connexion ; fermeture socket du porteur → curseur retiré (re-flush) ; `edit.reserved` vu par les autres au grant puis anneau levé via `edit.released` existant à la libération -- matrice REQ-10b/REQ-12a/b

**Acceptance Criteria:**
- OKR-1 (mesure directe) : deux navigateurs sur le même board voient chacun bouger en direct le curseur nommé de l'autre, avec expiration après 5 s d'inactivité — vérification manuelle ci-dessous.
- REQ-12a/b : WHEN la réservation d'un élément est accordée puis libérée (y compris par coupure INV-1c), THEN les autres clients shall afficher puis retirer l'anneau nommé sans rechargement ni ghost.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Revue du 2026-12-10 (constats collés par le demandeur depuis une session autonome — lentilles adversarial, edge-case-hunter, verification-gap ; le quick lens inliné n'a pas été la forme rendue). Vérification de chaque affirmation faite contre le code réel avant verdict.

| # | Verdict | Preuve / route |
|---|---------|----------------|
| 1 | high — patch | CONFIRMÉ : `PresenceRow` ne porte aucun horodatage ; chaque flush ré-inclut la ligne figée du membre immobile et le client re-horodate à réception (`seenAt: now`) → l'expiration 5 s de REQ-11 n'arrive jamais tant qu'un tiers émet. Ghost visible au quotidien = contrat violé en usage courant. Correctif : horodater côté serveur (`at`), exclure les lignes ≥ CURSOR_TIMEOUT_MS au flush + purge lazy, helper pur testable. |
| 2 | low — patch | CONFIRMÉ : un départ sans ligne de curseur (else-if) supprime la fenêtre d'agrégation armée par un autre membre → livraison du curseur différée sine die si plus personne n'émet. Impact quotidien faible (le prochain mouvement réarme), correctif direct = suppression de la branche erronée (flushPresence se décrémentie déjà via clearPresenceTimer). |
| 3 | low — patch | CONFIRMÉ : buffer indexé par userId ; le premier onglet qui ferme efface la ligne d'un membre encore connecté, sans re-émission possible (garde delta client) → perte du curseur jusqu'au prochain mouvement. Dégât borné à un clignotant mais cas réaliste et correctif trivial (compter les sockets restantes du membre avant retrait). |
| 4 | medium — patch | CONFIRMÉ par calcul WCAG : contraste blanc/teinte sous AA sur #F2CE0D (1.54), #CAF20D (1.29), #36CBE2 (1.94), #06EF90 (1.53), #06EFDE (1.46) ; la pastille nommée porte l'identité quand les teintes se réutilisent — plancher AA d'EXPERIENCE.md manqué sur texte porteur d'information. Correctif pur : premier-plan choisi par luminance (`cursorLabelForeground`), testé propriété sur toute la palette. |
| 5 | false | RÉFUTÉ : le bloc gelé prescrit lui-même ce comportement — colonne erreur de REQ-12a : « registre nettoyé au resource.changed deleted / reset connexion ». Aucun motif snapshot des réservations n'existe dans le contrat arch ; rétablir l'anneau après blip serait une renégociation d'intention, pas un défaut du diff. (Piste d'amélioration hors build : snapshot de room à l'upgrade — à porter au demandeur si il en veut.) |
| 6 | low — patch | CONFIRMÉ : le commentaire de `replaceCursors` promet une identité de référence que `new Map(current)` ne tient pas ; aucun défaut runtime, piège documentaire réel pour une future mémoization. Correctif direct = réaligner le commentaire sur le comportement (la purge idempotente vit dans purgeExpiredCursors). |
| 7 | low — patch | CONFIRMÉ : l'assertion `flushes.length === 1` sur trois sockets dépend de la boucle événement tenant la fenêtre de 100 ms ; flake possible sous charge. Correctif direct côté test uniquement : comptage STRICT déterministe sur un émetteur seul (un timer, jamais réarmé → exact) + assertions de contenu exact par destinataire tolérantes au nombre d'agrégats sur le cas multi-émitters. |
| 8 | low — patch | CONFIRMÉ : les branches `edit.reserved`/`edit.released` et nettoyages reservedBy vivent inline dans le composant, hors harnais node:test (doctrine du repo = modules purs) ; une régression des nettoyages passerait silencieusement. Correctif conforme à la doctrine : extraire les réducteurs (`applyPresenceReservation`, `purgeReservedIds`) dans presence.ts et les pinner unitairement. |
| 9 | low — patch | CONFIRMÉ (gap de vérification) : rien ne pinne serveur le vieillissement des lignes (1), la survie de fenêtre au départ sans curseur (2) ni le multi-onglets même userId (3). Livré avec les correctifs : helper pur `isCursorRowFresh` testé aux bornes 4999/5000 ms + deux cas socket déterministes. |

## Design Notes

- **Exclusion de l'expéditeur côté serveur, doctrine S1 :** `/api/me` n'expose que `pseudo` (pas d'userId client) ; à chaque flush, chaque connexion reçoit donc la variante de l'agrégat sans SA ligne — même principe que le relais drag brut (`sendToBoard(except)`), « l'expéditeur ne se voit jamais » au niveau socket. Un message agrégé par fenêtre PAR destinataire : pas de tempête N×N, un seul format `presence.cursors` côté client (remplacement d'état complet, pas de merge incrémental). Coût borné : ≤ 20 membres × quelques octets × 10 Hz sur LAN (budget arch AD-6).
- **Motif additif `edit.reserved` :** la table de contrat arch liste `edit.released` (« ring retiré chez les autres ») sans motif d'apparition ; l'annonce au grant est le mécanisme symétrique minimal et sûr — « tout motif inconnu est ignoré des deux côtés » protège le déploiement mixte. À recopier dans la table de contrat arch (note au demandeur, hors build — les docs d'arch ne se modifient pas en build).
- **Palette présence « comme Miro », 20 teintes (demandeur 2026-12-10) :** aucune valeur hex d'avatars Miro n'est documentée publiquement (auto-générées — community.miro.com/ask-the-community-45/username-color-24021) ; on calque le REGISTRE : 20 teintes vives, hautement distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyph pour les claires), disjointes des 6 encres du board. Set épinglé dans `CURSOR_COLORS` (presence.ts) + token `presence-palette` consigné dans DESIGN.md ; affectation serveur déterministe `userId mod 20`, test pinne la taille à 20. Au-delà de 20 simultanés les teintes se réutilisent — la pastille pseudo nommée lève toute ambiguïté (Miro fait pareil). Pas de stockage, pas de table avatars en base (AD-6/AD-2).
- **Rendu curseurs :** calque DOM dans `.world` en coordonnées monde comme la preview drag ; glyph flèche simple rempli avec la couleur avatar + pastille pseudo. Taille écran constante malgré le zoom via `transform: scale(var(--cursor-inv-scale))`, variable posée en mutation directe par `applyViewport()` (aucun re-render React par frame — doctrine peinture GPU). Émission : rAF-coalescé sur les pointermove du conteneur existant, gated par la garde delta pure.
- **Lissage client du curseur distant (2026-12-10, post-build) :** l'agrégat serveur ~10 Hz figé par AD-6 saccade le rendu ; contournement 100 % client sans renégocier le contrat : interpolation exponentielle `stepToward` (`CURSOR_LERP_TAU_MS = 90`, snap sous `CURSOR_SNAP_PX`) dans une boucle rAF qui peint les translations par mutation directe DOM (doctrine peinture GPU) ; l'état React ne porte plus que la membranie des pairs (positions cibles en ref), donc pas de re-render par frame. Tests purs sur `stepToward`.
- **Anneau :** contour via classe CSS sur le div élément existant (`outline: 2px solid var(--color-primary)` + offset) plus une puce nom ancrée au bord haut de l'emplacement — aucun recalage géométrique ; la sélection et les verrous E02 restent inchangés (lisibilité additive).

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: SUCCESS sans erreur TS
- `cd app && node --import tsx --test server/tests/realtime.test.ts web/tests/presence.test.ts` -- expected: matrice S1 inchangée + nouveaux tests curseurs/anneau verts
- `cd app && npm test` -- expected: suite E01/E02 complète inchangée + nouveaux tests
- `cd app && npm run build` -- expected: bundle SPA OK

**Manual checks (if no CLI):**
- Deux navigateurs connectés au même board : chaque éditeur voit le curseur nommé de l'autre bouger en direct ; l'arrêt du pointeur fait disparaître le curseur après ~5 s ; un geste d'édition réservé affiche l'anneau `{colors.primary}` + nom chez l'autre, retiré à la libération et à la coupure réseau (ligne Verify du story).