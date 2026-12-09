---
id: 1
type: story
title: "Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes)"
parent: epic-refonte-ux-mira
covers: [REQ-01, REQ-02]
okrs: []
invariants: [INV-1]
context: [_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, app/web/src/styles.css]
after: []
refined: true
hitl: false
risk: low # foundation CSS sans logique métier ; une erreur se voit immédiatement et se corrige en revue
---

# Les surfaces refondues respirent la charte DESIGN.md (tokens + grille fines lignes)

## Description

Pose le socle visuel sur lequel les huit stories suivantes s'appuient : les tokens `{colors.*}` / `{typography.*}` de DESIGN.md deviennent des variables CSS uniques, la primitive `pill-floating` existe, et la grille du plan infini passe des points aux fines lignes 1 px prescrites.

## Requirements

- **REQ-01 — Charte en variables :** WHEN une surface refondue se stylise, l'app shall puiser couleurs et typographies uniquement dans les variables CSS issues de DESIGN.md.
- **REQ-01 — Aucun hors-jeton :** IF un chrome refondu contient une valeur couleur ou typo absente de la charte, THEN le diff shall être rejeté en revue comme dérive.
- **REQ-01 — Primitive pilule :** WHEN un composant flottant se rend, l'app shall utiliser la primitive `pill-floating` (rayon `{radius.xl}`, ombre douce DESIGN.md Elevation) plutôt qu'un style ad hoc.
- **REQ-02 — Grille lignes 1 px :** WHEN le canvas s'affiche, la grille shall être des fines lignes 1 px de maille ~28 px monde, jamais un motif pointillé.
- **REQ-02 — Grille suit le viewport :** WHILE l'utilisateur zoome ou panne, la grille shall suivre zoom et décalage sans re-layout (peinture uniquement).

## Invariants & Boundaries

- Binding invariants : `INV-1` (Moteur gelé)
- Must not change : les calculs de `viewport.ts`, le rendu GPU `.world`, la molette 25–400 %, le drag fond marquee — ce ticket ne touche que l'apparence.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| [REQ-01] | Inspection du CSS refondu + recherche des valeurs hexadécimales hors bloc `:root` | Zéro couleur/typo hardcodée hors des variables de charte | CLI (`grep`) + revue |
| [REQ-01] | Composants flottants rendus (chrome existant re-charté) | Rayon/ombre `pill-floating` homogènes, surface blanche Miro-like | Test navigateur manuel |
| [REQ-02] | Canvas rendu puis zoom 25 % / 100 % / 400 % et pan | Lignes fines 1 px, maille suivant le viewport, aucun pointillés | Test navigateur manuel (docs/manual-tests.md) |
| [INV-1] | Suite de tests viewport + build | `npm test` et `npm run build` passent ; gestes inchangés | CLI |

Verify: ouvrir un board existant — chrome re-charté aux couleurs DESIGN.md, grille en lignes 1 px suivant zoom/pan, tous les gestes E01/E02 (zoom molette, marquee, drag) rigoureusement inchangés.

## References

- parent — _bmad-output/epic-refonte-ux-mira/epic-refonte-ux-mira.md, section Requirements
- design — _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md, sections Colors + Typography + Elevation & Depth + Components (Pill floating) + Do's and Don'ts (« fines lignes 1 px »)

## Notes