# E05 — entrée demandeur 2026-12-13 (pour John, bmad-agent-pm)

À consommer comme intention brute du demandeur avant de créer/mettre à jour le `prd-epic` E05. Citation mot pour mot d'abord, puis les questions à trancher avec lui.

## Mots du demandeur (2026-12-13)

> « Pour le E05, pour teams, je pensais surtout à de l'export, mais je n'ai pas encore d'idée vraiment structurer sur ce point.
> Pour smartsheet, ça serait de l'import, pour que nos taches, dans nos différentes feuilles soit importer dans les tableaux. Mais pareil, je ne sais pas si c'est possible et par quel moyen. »

## Source conflict

- PRD v1.5.0, CAP-6 / E05 : connecteur **unidirectionnel en import** des deux côtés (« lignes arrivant comme éléments sur le board », UJ-D).
- Demandeur 2026-12-13 : Teams orienté **export** (sens inverse), pas encore structuré ; Smartsheet reste de l'import, faisabilité inconnue.
- Les deux positions sont posées ici ; aucune n'est arbitrée en silence — John tranche avec le demandeur dans son chat.

## Questions à éclaircir avec le demandeur

1. **Teams (OQ-2 élargie)** : export ou import — ou les deux ? Et vers/de quelle surface Microsoft (Planner, To Do, tâches de canal) ? S'il n'a pas d'idée structurée pour l'export, proposer un périmètre minimal vérifiable ou parker le volet Teams.
2. **Smartsheet (OQ-3)** : accès possible et moyen technique — credentials Smartsheet API à fournir par le demandeur, éventuelle politique IT ; quelles feuilles et quelles colonnes importées dans quels tableaux Mira.
3. **Faisabilité** : laisser John vérifier ce qui est réaliste techniquement pour chaque sens de flux avant d'engager le découpe.

## Contexte livré depuis le backlog (à ne pas contredire)

- Le widget tableau existe bientôt sur Mira via `_bmad-output/epic-import-tableau-miro` (backlog, 2 stories) : c'est la cible naturelle des tâches Smartsheet importées — E05 dépend de fait de ce socle pour sa surface d'arrivée.
- Décisions antérieures à respecter : pas de synchro bidirectionnelle dans E05 en l'état du PRD ; export CSV **depuis** Mira reste la propriété de epic-toolbar-contextuel-element (parké « bientôt »).

## Sortie attendue du chat John

Un `prd-epic` pour E05 (périmètre, règles d'import/export paramétrés, sens des flux par outil, parcours), ou une décision datée de parkage si la faisabilité (credentials/accès) ne suit pas.