---
tracker_id: ""
id: 2
type: story
title: "Planifier le redémarrage averti"
parent: "epic-mises-a-jour-admin"
covers: ["E02-REQ-07", "E02-REQ-08", "E02-REQ-09"]
okrs: []
invariants: ["INV-1"]
context: ["app/server/notifier.ts", "app/server/realtime.ts", "_bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md"]
after: [1]
assignee: ""
refined: true
hitl: true
risk: medium
---

# Planifier le redémarrage averti

## Description

Après installation, l'administrateur planifie la mise en service depuis l'écran paramètres des administrateurs : redémarrage immédiat avec compte à rebours de 30 s ou heure exacte choisie. Les membres connectés reçoivent une popup d'avertissement via le notifier WS existant avant l'arrêt ; hors unité systemd (dev), le serveur annonce un redémarrage manuel sans planter.

## Requirements

- **E02-REQ-07 — Redémarrage planifié:** WHEN l'administrateur planifie un redémarrage (immédiat ou heure choisie) après build réussi, THEN le serveur shall déclencher `systemctl --user restart mira.service`.
- **E02-REQ-08 — Avertissement des membres:** WHEN un redémarrage est imminent, THEN le notifier WS shall afficher une popup d'avertissement à chaque membre connecté avant l'arrêt.
- **E02-REQ-09 — Hors systemd:** IF aucune unité systemd utilisateur n'est disponible (dev), THEN le serveur shall indiquer un redémarrage manuel sans tenter `systemctl`.

## Invariants & Boundaries

- Binding invariants: `INV-1` ; `INV-4` préservée (la popup passe par l'affichage existant, sans toucher au realtime)
- Must not change: le notifier WS et son format de message typé — consommé tel quel, pas de second bus.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-07/08 | Planification « immédiat » avec un client connecté | Popup reçue avant l'arrêt ; compte à rebours 30 s puis relance `systemctl --user` | Test manuel poste serveur (service actif) — hitl |
| E02-REQ-07b | Planification à heure choisie | Redémarrage déclenché à l'heure exacte, popup envoyée avant | Automated test (horloge factice) + spot manuel |
| E02-REQ-09 | Planification hors unité systemd (dev) | Message « redémarrage manuel », aucun appel systemctl, serveur stable | Negative test environnement dev |

Verify: en service systemd, planifier un redémarrage immédiat depuis les paramètres admins ; le navigateur connecté affiche la popup puis l'app revient en ligne après ~30 s.

## References

- parent — _bmad-output/initiative-roles-administration/tickets/epic-mises-a-jour-admin/epic-mises-a-jour-admin.md, section Requirements
- architecture — _bmad-output/initiative-roles-administration/arch-spine-roles-administration/arch-spine-roles-administration.md (AD-5 systemd utilisateur, AD-6 redémarrage averti)

## Notes

- hitl: la vérification du restart réel exige l'unité `mira.service` active sur le poste serveur — une personne conduit ce test.