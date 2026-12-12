---
title: 'Planifier le redémarrage averti'
type: feature
ticket: '2'
created: '2026-12-12'
status: built
baseline_revision: '7e444deb2a42cdf659250e0c2282563134d14f5c'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
context:
  - app/server/realtime.ts
  - _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-07, E02-REQ-08, E02-REQ-09 / INV-1, INV-4

**Problem:** Après l'installation d'une mise à jour (story 2.1), rien ne remet en service le nouveau code ni ne prévient les membres : l'admin doit couper/relever le serveur à la main et personne n'est averti — arrêt silencieux qui coupe les sessions sans prévenir (AD-6).

**Approach:** Un module serveur `restart-routes.ts` derrière LA porte admin unique planifie le redémarrage — immédiat avec compte à rebours 30 s ou heure exacte — puis déclenche `systemctl --user restart mira.service` ; l'avertissement part avant l'arrêt sur le canal WS existant via un motif typé additif (AD-6, pas de second bus). Hors unité systemd (dev) : message « redémarrage manuel », aucun appel systemctl. La planification se planche dans un bloc « Redémarrage » de la Fenêtre Paramètres admins.

## Boundaries & Constraints

**Always:**
- INV-1 / AD-1 — les routes restart passent par `createRoleGuard({ requireAuth })('admin')` ; refus nommé 403 avant tout effet de bord (pas de timer, pas d'annonce).
- Convention spine `{ error: "<message nommé en français>" }` ; messages serveur affichés TELS QUELS côté client (leçon F4 story 2.1 — jamais de texte inventé masquant l'erreur nommée).
- E02-REQ-07b prouvé par horloge injectée : la logique de planification est un module PUR reçoit `now`/timer/sender en options, comme `versions.ts` (`opts.nowMs`) et l'injection git d'`update-routes.ts`.
- Un seul plan de redémarrage à la fois, réservé SYNCHRONEMENTAVEC avant tout await (doctrine TOCTOU F2 story 2.1).
- Décision demandeur 2026-12-12 (OQ1→a) : l'avertissement vise uniquement les clients connectés à des boards via `announce` sur le canal WS existant ; aucun poll HomeView — un membre à l'accueil retombe sur OfflineBanner/échecs nommés après redémarrage.
- Décision demandeur 2026-12-12 (OQ2→a) : la planification est autorisée À TOUT MOMENT, sans exiger d'update installé au préalable ; l'écran indique que le redémarrage met en service le nouveau code.

**Never:**
- Pas de modification des motifs WS existants ni du registre de présence/verrous — `announce` est ADDITIF sur le même hub et le même canal (INV-4 préservée, « pas de nouveau bus »).
- Pas de sudo ni règle privilégiée (AD-5) ; jamais `systemctl` si l'unité n'est pas chargée — détection d'abord.
- Pas de staging multi-répertoires ni persistance du plan en base : job mémoire unique, le repos d'après-redémarrage est naturel (doctrine 2.1).
- Pas de bouton « annuler » ni replanification multiple — hors périmètre du ticket ; un POST remplace le plan existant.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-07 | HAPPY_PATH | Admin « immédiat », unité `mira.service` chargée, clients connectés | 202 + motif `system.restart_warning` diffusé à tous les membres, puis restart après 30 s (horloge injectée en test) | systemctl KO → message nommé d'échec journalisé ; serveur reste vivant jusqu'au signal |
| E02-REQ-07b | HAPPY_PATH | Admin planifie une heure exacte future valide | Timer armé à l'instant calculé ; à l'échéance annonce puis restart (test horloge factice) | Heure passée/invalide → 400 nommé « L'heure choisie est déjà passée… » (libère la réservation) |
| E02-REQ-09 | EDGE_CASE | Dev hors systemd : `systemctl --user` absent ou unité non chargée | Réponse nommée « redémarrage manuel », AUCUN appel systemctl, aucune annonce trompeuse de countdown | Enchaînement sans crash ; état repassable au repos |
| INV-1 | ERROR_CASE | Non-admin appelle POST restart | 403 nommé via la porte unique — aucun timer armé ni annonce émise (zéro effet de bord) | Réponse seule, hub intact |
| E02-REQ-08 | HAPPY_PATH | Redémarrage imminent, membres sur boards connectés | Chaque client reçoit le motif avant l'arrêt et affiche la popup/compte à rebours via l'affichage existant (toast/pill) | Payload inattendu ignoré sans casser la socket (doctrine motifs inconnus) |

</frozen-after-approval>

## Code Map

**Garde, montage, hub (réutiliser — ne pas dupliquer):**
- `app/server/role-gate.ts` L86–103 — `createRoleGuard({requireAuth})('admin')`, LA porte unique ; gabarit d'usage dans `update-routes.ts`.
- `app/server/update-routes.ts` — module autonome de référence : montage `registerUpdateRoutes(app, { requireAuth, ...options.updateOverrides })` `app/app.ts` L452 ; hub accessible via `app.realtime` (`CreatedApp`, app.ts L36) ; messages nommés exportés en consts.
- `app/server/realtime.ts` — hub WS PAR ROOM de board (`/boards/:id/ws`) ; il n'existe AUCUN motif serveur→client global aujourd'hui : ajouter une méthode additive type `announce(message)` qui parcourt toutes les rooms SANS exclusion d'expéditeur (l'avertissement vise tout le monde, admin compris). Ne rien changer à `handleMessage`/présence/réservations.
- Client WS : `app/web/src/views/CanvasBoard.tsx` switch de motifs ~L1052–1135 — un seul `case 'system.restart_warning'` additionnel ; affichage via le pattern toast (`showToast`, L333) ou pill fixe type `OfflineBanner`. HomeView N'OUVRE PAS de WS (constat).
- Fenêtre Paramètres admins : `app/web/src/components/SettingsDialog.tsx` — bloc « Comptes » existant ; commentaire L176 annonçant déjà d'autres paramètres admin → nouveau bloc « Redémarrage » à côté. Ouverture gardée admin via NavDrawer L305 precedent.
- Horloge injectée serveur : `app/server/versions.ts` L158 `opts.nowMs`; tests API : `app/server/tests/helpers.ts` (fixtures + app ephémère), gabarit `update.test.ts`.
- Doc gestes : `app/docs/manual-tests.md` — série UPD-* de la story 2.1 (hitl), à étendre RST-*.

## Tasks & Acceptance

**Execution:**
- [x] `app/server/restart-scheduler.ts` -- module PUR de planification : reçoit now/timer/annoncer/redemarrer en options ; arme immédiat (30 s) ou heure exacte, réservation synchrone unique, remplace un plan existant, détecte l'unité (`systemctl --user show mira.service --property=LoadState`, exec injectable) -- cœur E02-REQ-07/07b/09 testable horloge factice.
- [x] `app/server/restart-routes.ts` + montage `app/app.ts` -- POST /api/admin/update/restart derrière la porte admin unique : valide le corps (mode immédiat | at ISO), délègue au scheduler, 202 + message nommé ; 400/403 nommés sinon -- E02-REQ-07, INV-1.
- [x] `app/server/realtime.ts` -- méthode additive `announce(message: Record<string, unknown>)` diffusée à toutes les rooms sans exclusion ; motifs existants intacts -- E02-REQ-08, INV-4 préservée.
- [x] `app/web/src/views/CanvasBoard.tsx` + `app/web/src/styles.css` -- case `system.restart_warning` : popup/compte à rebours 30 s via affichage existant (pill/toast), aria-live conservé -- E02-REQ-08.
- [x] `app/web/src/components/SettingsDialog.tsx` -- bloc « Redémarrage » admin : bouton immédiat + champ heure, POST du choix, messages serveur affichés tels quels -- E02-REQ-07.
- [x] `app/scripts/mira.service.example` + `app/docs/manual-tests.md` (RST-*) -- unité utilisateur de référence AD-5 + procédures hitl : restart réel sous service actif, heure choisie spot manuel, dev hors systemd → message manuel -- E02-REQ-09.
- [x] `app/server/tests/restart.test.ts` -- matrice complète : 403 sans effet de bord, immédiat (annonce avant restart), heure future exacte à horloge factice, heure passée → 400 nommé, hors systemd zéro systemctl, remplacement du plan existant.

**Acceptance Criteria:**
- INV-1: WHEN un non-admin appelle POST /api/admin/update/restart, THEN le serveur répond le 403 nommé de la porte unique ET aucun timer n'est armé ni annonce émise.
- E02-REQ-09: WHEN l'unité systemd utilisateur est absente (dev), THEN le serveur nomme un redémarrage manuel sans jamais appeler systemctl et continue de servir.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Revue quick (sous-agent Qwen4, itération 0) — comptes : high 0 / medium 2 / low 5 / false 2 / maybe-false 0. Trois entrées patch routées vers le sous-agent d'implémentation step-03 ; aucune boucle bad_plan/intent_gap.

- **F1 (quick) — « pilule d'avertissement jamais effacée après retour en ligne » (`app/web/src/views/CanvasBoard.tsx`)** — verdict `medium` → routé **patch** (groupe A avec F2, même cause racine : cycle de vie client non géré). Vérifié : aucun chemin ne remet `restartWarning` à null — onclose vide curseurs/réservations mais pas la pilule ; onopen ne rafraîchit que éléments/commentaires ; le décompte n'efface rien. Après le restart réel et la reconnexion silencieuse (prisé par RST-2), chaque onglet board garde « Redémarrage du serveur dans 30 secondes… » indéfiniment — trompeur une fois le serveur revenu, non refermable (`pointer-events: none`). Correctif direct : remise à null sur reconnexion WS + arrêt au décompte zéro.
- **F2 (quick) — « intervalle de compte à rebours qui court pendant la coupure » (`CanvasBoard.tsx` L353–365)** — verdict `low`, GROUPÉ avec F1 (entrée A, plus haut verdict = medium → patch). Vérifié : l'intervalle local n'est pas lié à l'état de la socket ; après une coupure longue le client revient avec « 0 s » affosté au texte d'arrêt imminent. Mêmement purgé par le correctif A (reset sur onopen).
- **F3 (quick) — « délai négatif si la détection d'unité dépasse l'instant choisi » (`app/server/restart-scheduler.ts`)** — verdict `low` → routé **patch**. Vérifié : le contrôle « future » précède l'await de détection mais le délai est calculé après ; un delay négatif ferait tirer setTimeout au tick suivant, alors que le client vient de recevoir 202 « planifié pour <future> ». Atteignable seulement si `systemctl --user show` prend des dizaines de secondes (irréel en pratique) MAIS le correctif est direct et trivial — recontrôle synchrone après détection avec refus nommé : gardé comme patch plutôt que rejet (fix = correction directe, pas une complexity ajoutée).
- **F4 (quick) — « un POST à heure invalide supersede un plan valide en vol » (`restart-scheduler.ts` L179–186)** — verdict `medium` → routé **patch**. Vérifié : `++generation` s'exécute pour TOUTES les requêtes avant la validation synchrone ; une requête invalide (heure passée/invalide) incrémente donc la génération et fait retomber un plan concurrent valide sur « superseded » alors qu'elle ne désarme rien ni n'arme rien — message nommé mentongeur + perte silencieuse du geste valide. Le test TOCTOU ne couvre que valide-vs-valide (`restart.test.ts`). Correctif direct : incrémenter la génération APRÈS le contrôle de validité synchrone (la réservation reste synchrone pour les deux modes valides avant tout await).
- **F5 (quick) — « `{at:""}` route vers un 400 différent de la matrice » (`restart-routes.ts`)** — verdict `false` → REJETÉ sur sa réfutation. La matrice E02-REQ-07b exige un refus NOMMÉ pour heure passée/invalide ; les DEUX branches émettent bien un 400 `{ error: <message nommé> }`. Classer une chaîne vide/blanche en « corps hors contrat » (ce n'est pas une heure du tout) est la lecture défendable du contrat, codifiée dans « corps hors contrat → 400 nommé » ; aucun mauvais résultat utilisateur : same statut, même famille de réponse nommée. Aucun défaut au emplacement cité.
- **F6 (quick) — « live region role=status qui annonce chaque seconde » (`CanvasBoard.tsx` L3509–3518)** — verdict `low` → routé **patch**. Vérifié : le nœud `role="status"` porte aussi le `<strong>` décompté ; chaque tick mute la région → lecteur d'écran bavarde ~30 s au lieu d'annoncer l'avertissement une fois. Correctif direct en UN attribut : `aria-hidden="true"` sur le compteur — la mutation cachée ne déclenche pas d'annonce, le message serveur reste annoncé.
- **F7 (quick) — « exemple d'unité contradictoire avec son commentaire / PATH nvm » (`app/scripts/mira.service.example`)** — verdict `low` → routé **patch**. Vérifié : le commentaire exige la résolution ABSOLUE de npm (`which npm`) alors qu'ExecStart utilise `/usr/bin/env npm` (lookup) et que le PATH fixé exclut `~/.nvm/...`, `/snap/bin` ; sur un tel poste l'unité échoue au démarrage tout en restant « loaded » → restart dans une boucle d'échec, sans étape de vérification documentée. Correctif direct : aligner commentaire + ExecStart (chemin absolu résolu) et noter la vérification `systemctl --user status` après installation.
- **F8 (quick) — « announce remplaçable via restartOverrides » (`app/server/app.ts` L463)** — verdict `false` → REJETÉ sur sa réfutation. Le spread n'est alimenté que par le harnais de test typé (`RestartOverrides`) qui n'omet pas `announce` dans AUCUN appel existant ; la production passe par le défaut réel du hub. Protéger d'un futur misuse hypotétique = garder un état non démontré — hors patch ; aucun mauvais résultat n'arrive au location cité aujourd'hui.
- **F9 (quick) — « cases à cocher du plan jamais cochées » (`story-planifier-le-redemarrage-averti-plan.md`)** — verdict `low`, finding sur le FICHIER DE PLAN sans défaut de code → REJETÉ selon la règle (les imperfections de plan qui ne causent aucune dérive de code ne se routent pas) ; hygiène corrigée directement par le facilitateur : tâches cochées `[x]` au fil du triage.

## Design Notes

- **Pas de notifier WS « existant » pour ça** : `notifier.ts` est un seam e-mail Graph (mentions) ; le seul canal membre est la room-board WS d'`realtime.ts`. AD-6 (« même canal que la présence », pas de second bus) → méthode additive `announce` + motif typé nouveau ; les motifs existants et la logique présence sont intacts, ce qui satisfait « consommé tel quel ».
- **Portée popup (décision OQ1→a)** : seuls les clients sur un board ont une socket ; les membres à l'accueil ne seront pas warnés — après redémarrage ils retomberont sur OfflineBanner / échecs d'appels nommés.
- **Heure exacte = horloge serveur** : le client envoie un ISO (offset local inclus) ; le serveur convertit en instant ; passé → refus nommé, pas de repli « lendemain » non demandé.
- **Unité non embarquée dans le runtime** : seul un `.example` + doc — l'installation Linger/units reste déploiement (AD-5), le code ne présume jamais l'unité sans la vérifier d'abord.

## Verification

**Commands:**
- `cd app && npm run typecheck` -- expected: clean
- `cd app && node --import tsx --test server/tests/restart.test.ts` -- expected: vert (gate, deux modes, horloge factice, hors systemd)
- `cd app && npm test` -- expected: suites complètes vertes (non-régression realtime/update/governance)

**Manual checks:**
- hitl poste serveur sous `mira.service` : immédiat → popup membres puis app de retour en ligne ~30 s ; heure choisie spot ; dev hors systemd → message manuel, serveur stable (RST-* dans manual-tests.md).