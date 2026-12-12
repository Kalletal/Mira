---
title: "Architecture d'initiative — Rôles et administration"
template: arch-spine
version: 1.0.0
status: final
created: "2026-12-12"
updated: "2026-12-12"
sources:
  - _bmad-output/initiative-roles-administration/initiative-roles-administration.md
  - app/ (serveur Express + SQLite, SPA React esbuild, realtime.ts colorIndexFor)
---

# Architecture d'initiative — Rôles et administration

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-consventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)

## Context and inherited invariants

Ticket porteur : [initiative-roles-administration.md](../initiative-roles-administration.md). Pas d'`arch-enterprise` parent, pas d'OKR numérique (projet perso — réussite binaire via les « Done when » du ticket). Invariants hérités cités par identifiant : **INV-1** enforcement serveur, **INV-2** mises à jour admin-seules, **INV-3** droits créateur bornés, **INV-4** présence pour tous. Noms partagés : rôles (**admin**, **créateur**, **éditeur**), **mise à jour** (tags git), **avatars de présence**.

Conventions brownfield ratées depuis le code vérifié ([app/server/](../../../app/server)) : envelope d'erreur `{ error: "<message nommé en français>" }`, middleware `requireAuth` sur sessions cookie httpOnly, couleur déterministe [`colorIndexFor(userId)`](../../../app/server/realtime.ts) avec ses tests REQ-10, notifier WebSocket existant, timestamps SQLite UTC comparables lexicographiquement.

## Coupling radar

Signaux transversaux relevés (sans dessin de tables ni endpoints — ownership aux `arch-epic`) :

| Signal | Epics touchés | Ce que ça tranche au niveau spine |
| --- | --- | --- |
| Modèle auth/session unique → garde de rôle partagée | E01, E02 | UNE porte d'entrée serveur pour la vérification de rôle (AD-1) ; aucune route ne fabrique son propre gate. |
| Notifier WebSocket réutilisé | E02 (avertissement redémarrage), E03 (présence) | Le canal temps réel existant est LE chemin de diffusion ; pas de second bus. |
| Le dépôt git devient état runtime | E02 | L'identité de version se lit depuis le checkout du serveur (`git describe`) — la procédure de déploiement et la détection de mise à jour sont un même mécanisme (AD-3, AD-4). |

## Design paradigm and boundaries

Paradigme : **monolithe modulaire mono-processus** — on reste dans le gabarit existant, aucune brique distribuée. Trois zones d'évolution : comptes/rôles (schéma + routes), orchestration de mise à jour (nouveau module serveur + script shell), présence/avatars (consommation du realtime existant). Entités cœur : `users` porte désormais un rang global ; créateur = `boards.user_id` existant. Backbonne auth : le middleware session existant s'étend d'une garde de rôle — pas de second système d'identité.

```mermaid
flowchart TD
  SPA[SPA React — barre, paramètres admin] --> API[API Express — garde requireAuth + garde roleGate]
  API --> DB[(SQLite node:sqlite)]
  API --> RT[realtime.ts — présence, colorIndexFor, notifier WS]
  API --> UPD[update.ts — sous-processus scripts/update.sh]
  UPD --> SH[scripts/update.sh — backup db, git fetch/checkout tag, npm ci, build]
  SH --> SYS[systemd --user mira.service — restart planifié]
```

## Invariants and decisions

Chaque `AD-n` est vérifié contre INV-1..INV-4 (aucun OKR numérique à borner — le ticket porte des critères binaires « Done when » ; aucun AD ne les contredit).

| Invariant du ticket | porté par |
| --- | --- |
| **INV-1** enforcement serveur | AD-1 |
| **INV-2** mises à jour admin-seules | AD-1 (garde) + panneau E02 |
| **INV-3** droits créateur bornés | AD-2 |
| **INV-4** présence pour tous | canal unique AD-6 ; affichage porté par la capacité E03 |

### AD-1 — Une seule garde de rôle côté serveur [ADOPTED]
- **Binds:** all
- **Prevents:** chaque epic inventant son propre contrôle d'accès divergent.
- **Rule:** le serveur étend le middleware session existant en une garde `roleGate(user, action)` ; toute route mutationnelle passe par elle et refuse avec un message nommé en français (INV-1). Le masquage côté client est décoratif, jamais la preuve du contrôle.
- **Why:** l'invariant central du ticket est l'enforcement serveur prouvé par tests API.

### AD-2 — Créateur et éditeur dérivés, admin stocké [ADOPTED]
- **Binds:** E01, E02, E03
- **Prevents:** une table de rôles-par-board redondante avec la propriété existante des boards.
- **Rule:** le rang global (`admin`) vit sur le compte utilisateur ; le créateur est `boards.user_id` (déjà en base) ; l'éditeur est dérivé = membre connecté au board, jamais stocké. La promotion/rétrogradation ne touche que le rang global et reste admin-seule (INV-3).

### AD-3 — Les tags git sont la source de vérité des versions [ADOPTED]
- **Binds:** E02
- **Prevents:** un rituel de release parallèle (bump manuel de version, API Releases) non tenu sur un projet perso.
- **Rule:** disponibilité = dernier tag `vX.Y.Z` via `git ls-remote --tags origin` ; identité de la version installée = `git describe --tags` à chaud, repli sur `package.json` hors checkout git (validé par l'utilisateur 2026-12-12).

### AD-4 — Mise à jour = script atomique en sous-processus [ADOPTED]
- **Binds:** E02
- **Prevents:** le processus serveur qui se met à jour lui-même en direct, sans filet ni retour arrière.
- **Rule:** l'API admin lance `scripts/update.sh` (backup horodaté de `data/app.db`, rotation des 5 dernières — validé ; puis `git fetch --tags` → checkout du tag → `npm ci` → `npm run build`). Sortie ≠ 0 = ancienne version intacte, l'ancien processus continue de servir.

### AD-5 — Service systemd utilisateur, auto-redémarrage sans root [ADOPTED]
- **Binds:** E02
- **Prevents:** toute règle sudoers ou tout composant privilégié pour redémarrer l'app.
- **Rule:** déploiement cible = unité systemd utilisateur `mira.service` (`Restart=always`, Linger déjà actif) ; le processus planifié se relance lui-même via `systemctl --user restart mira.service`. En dev hors service, le redémarrage reste manuel (le script ne présume pas l'unité).

### AD-6 — Redémarrage averti : immédiat avec compte à rebours ou heure choisie [ADOPTED]
- **Binds:** E02
- **Prevents:** un arrêt serveur silencieux qui coupe des sessions sans prévenir.
- **Rule:** deux modes validés par l'utilisateur (2026-12-12) — « immédiat » lance un compte à rebours de 30 s, ou une heure exacte planifiée depuis les paramètres admin ; dans les deux cas le notifier WebSocket diffuse l'avertissement aux membres connectés avant l'arrêt (INV-4 préservée : l'avertissement passe par le même canal que la présence).

## Consistency conventions

| Préoccupation | Convention |
| --- | --- |
| Erreurs | `{ error: "<message nommé en français>" }` — refus de rôle nommé à son tour (« Réservé aux administrateurs. » etc.) |
| Rôles | vocabulaire figé : admin (global, stocké), créateur (= `boards.user_id`), éditeur (dérivé) ; aucune synonymie (« owner », « membre senior »…) |
| Horodatage | stamps SQLite UTC `YYYY-MM-DD HH:MM:SS` en base, ISO `…T…Z` public — format existant conservé |
| Temps réel | messages JSON typés sur le canal WS existant ; pas de nouveau bus |
| Couleurs membres | source unique : [`colorIndexFor`](../../../app/server/realtime.ts) — les avatars consomment, ils n'attribuent pas |
| Config | variables d'environnement `PORT`, `DB_PATH` comme aujourd'hui |

## Stack

Versions confirmées depuis le projet live ([package.json](../../../app/package.json), runtime vérifié) :

| Nom | Version |
| --- | --- |
| Node.js | v24 (ligne LTS active) — runtime vérifié sur la machine |
| Express | ^5.3.0 |
| React / react-dom | ^19.3.1 |
| ws | ^8.23.2 |
| TypeScript | ^7.0.2 (`tsc --noEmit`) |
| esbuild (bundle SPA) | ^0.28.2 |
| tsx (exécution serveur dev/start) | ^4.23.15 |
| SQLite natif | `node:sqlite` embarqué, zéro dépendance native |

Aucune nouvelle dépendance n'est requise par l'initiative : rôles en colonnes SQL, mise à jour en script shell + sous-processus Node standard.

## Structural seed and operations

**Déploiement.** Unité systemd utilisateur `mira.service` : `WorkingDirectory=<repo>/app`, `ExecStart=npm start`, `Restart=always`, env `PORT`/`DB_PATH`. Linger=yes déjà actif sur la machine — vérifié. Le poste serveur est aussi le poste de build.

**Procédure de mise à jour (AD-4 + AD-5).** Backup SQLite → checkout tag → `npm ci && npm run build` → l'admin planifie le redémarrage depuis les paramètres (AD-6). La fenêtre courte entre build réussi et restart effectif est assumée, sans répertoire staging (décision utilisateur 2026-12-12) ; le popup de compte à rebours la referme en pratique.

**Envelope opérationnel.** Mono-utilisateur local : pas de scale, pas de SLO chiffré, aucune dépendance metered (seul egress : fetch GitHub). Gates avant restart : `npm run build` embarque le typecheck complet ; le restart n'est déclenché qu'après exit 0 du script. Sauvegardes : 5 dernières copies horodatées de `app.db`, restauration = recopie manuelle.

**Échafaudage minimal.** Nouveau : `scripts/update.sh`, module serveur d'orchestration update, garde de rôle dans le middleware existant. Colonnes/tables rôles et contrat WS d'avertissement : owned par les `arch-epic` respectifs (voir Deferred).

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : ouvre
  USERS ||--o{ BOARDS : cree
  USERS {
    int id
    string pseudo
  }
  BOARDS {
    int id
    int user_id "createur"
  }
```

## Contract index

Contrats partagés prévus — chaque contrat sera posé dans le dossier `arch-epic` de l'epic propriétaire (jamais recopié ici) :

| Contrat | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| Garde de rôle serveur (`roleGate`) + rang admin en base | planned | E01 | à créer dans `tickets/…/arch-epic-*` au découpage |
| Endpoints mise à jour + événement WS « redémarrage annoncé » | planned | E02 | idem |
| Payload de présence enrichi (initiales + couleur) barre top | planned | E03 | idem |

## Capability map

| Capacité / Epic | Emplacement module | Décisions gouvernantes |
| --- | --- | --- |
| CAP-1 Rôles et gouvernance des comptes → **E01** | schéma users/boards + routes paramètres app ([app/server/db.ts](../../../app/server/db.ts)) | AD-1, AD-2 |
| CAP-2 Mises à jour admin → **E02** | nouveau module serveur update + `scripts/update.sh` + unité systemd + écran paramètres admin | AD-1, AD-3, AD-4, AD-5, AD-6 |
| CAP-3 Avatars de présence → **E03** | barre web, consommation du realtime existant ([realtime.ts](../../../app/server/realtime.ts)) | INV-4 ; convention couleur unique (`colorIndexFor`) |

## Explicitly deferred decisions

| Décision différée | Owner | Trigger de revisit |
| --- | --- | --- |
| Schéma exact du rang admin + migration idempotente de la base | E01 (`arch-epic`) | découpage de E01 en stories |
| Payloads des endpoints mise à jour, UX panneau admin, format de l'événement WS redémarrage | E02 (`arch-epic`) | découpage de E02 |
| Forme exacte du broadcast présence (initiales côté serveur ou client) | E03 (`arch-epic`) | découpage de E03 |
| Granularité fine des droits créateur/éditeur | Parké par le ticket (non-goal) | évolution du besoin exprimée par l'utilisateur |