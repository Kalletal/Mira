---
id: 2
type: story
title: "L'export CSV d'un board Miro s'importe dans Mira avec sa structure intacte"
parent: epic-import-tableau-miro
covers: [REQ-04, REQ-05, REQ-06]
okrs: [OKR-1]
invariants: [INV-B2]
context:
  - app/web/src/views/CanvasBoard.tsx
  - app/web/src/api.ts
  - app/server/elements-routes.ts
after: [1]
refined: true
hitl: true
risk: low
---

# L'export CSV d'un board Miro s'importe dans Mira avec sa structure intacte

## Description

Le transfert pour lequel toute l'épopée existe : le membre charge un CSV exporté depuis Miro, Mira crée un tableau rempli aux mêmes colonnes, lignes et cellules — puis il reste éditable. Les fichiers illisibles ou trop gros sont refusés proprement ; c'est aussi ce qui débloque la migration des grids hebdo (OKR-1).

## Requirements

- **REQ-04 (OKR-1) — Import CSV :** WHEN a member imports a readable CSV file into a board, THEN Mira shall create a table element filled with that file's headers and rows.
  (Chaque colonne du fichier devient une colonne de la table ; chaque ligne devient une ligne remplie ; le contenu des cellules est repris mot pour mot.)
- **REQ-05 — Fichier illisible :** IF a CSV fails to parse as comma or semicolon delimited UTF-8 text, THEN Mira shall refuse the import and display the reason explicitly.
  (Champs entre guillemets et guillemets doublés honorés à la manière du `parseCsv` de référence.)
- **REQ-06 — Refus au plafond :** IF an imported file exceeds 500 rows or 30 columns, THEN Mira shall refuse the import and name the exceeded limit explicitly.
  (Plafond = Assumption du parent ; aucun élément créé en cas de refus.)

## Invariants & Boundaries

- Binding invariants: `INV-B2` (l'import est un changement comme un autre : persisté serveur + diffusé aux membres)
- Must not change : le tableau posé à la main de S1 et son édition ; les six types existants ; l'entrée `export-csv` désactivée de `selection.ts`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-04] | Importer un CSV d'export Miro réel fourni par le demandeur (colonnes + lignes + cellules) | Une table apparaît au nombre de colonnes/lignes identique ; chaque cellule affiche le texte du fichier, mot pour mot | Test automatisé parsing→payload + vérification manuelle contre le board Miro source |
| [REQ-04] | Éditer une cellule de la table importée puis recharger | L'édition fonctionne comme sur la table S1 et persiste | Manuel |
| [REQ-05] | Importer un fichier binaire/encodage non UTF-8 ou structuration incohérente | Refus affiché avec raison ; aucune table créée | Test négatif automatisé + manuel |
| [REQ-06] | Importer un CSV de 501 lignes, puis un autre de 31 colonnes | Refus nommant la limite dépassée (« 500 lignes », « 30 colonnes ») ; aucune table créée | Test automatisé des deux cas + manuel |
| [INV-B2] | Importer pendant qu'un second membre est connecté | La table importée apparaît chez l'autre membre sans rechargement | Manuel deux navigateurs |

Verify: le demandeur exporte son vrai board Miro en CSV (« … » → Exporter au format .csv), l'importe dans Mira ; la table montre la même structure que dans Miro et se-modifie ensuite — puis importer un fichier trop gros pour voir le refus nommé.

## References

- parent — _bmad-output/epic-import-tableau-miro/epic-import-tableau-miro.md, section Requirements
- miro-docs — https://help.miro.com/hc/en-us/articles/360017572754 (export board en CSV ; structure du tableau conservée)
- precedent — app/scripts/fetch-openmoji.mjs (`parseCsv`, champs entre guillemets), app/server/thumbnails-routes.ts + app/web/src/components/ThumbnailPicker.tsx (upload octets bruts, garde client, sans multipart)

## Notes

- Assumption: plafond 500 lignes × 30 colonnes et refus intégral plutôt que troncature (Assumption du parent, veto possible).
- Le demandeur doit autoriser l'export dans les paramètres de contenu du board Miro s'il est propriétaire — sinon l'option d'export n'apparaît pas côté Miro.