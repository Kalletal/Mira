# Constats de revue LIVE via chrome-devtools-mcp — parité menu clic droit Mira ↔ Miro

- **Ticket :** story-menu-clic-droit-parite-miro (revue lens `miro-parity-mcp`)
- **Date/heure :** 2026-12-14, ~22:00–23:00 Europe/Paris
- **Méthode :** exclusivement chrome-devtools-mcp (DOM live + captures d'écran). Aucun fichier du repo modifié hormis le présent constat. Gestes synthétiques fidèles (pointer events button=2 pour l'ouverture, click sur les lignes ; drag bouton gauche pas-à-pas avec attentes async de réservation WS).
- **Terrain :** vrai Miro = page « Daily DEP - Miro » (miro.com/app/board/uXjVPo2ZHWs=), authentifiée. Mira = tableau ÉPHÉMÈRE créé via l'API localhost:3000 (`/api/register` + `/api/boards`, user `review-parite-1797285533`, board `4aaded24-8266-4048-a449-35383d066c49`), ouvert dans un onglet à contexte isolé — les tableaux existants de l'utilisateur n'ont pas été touchés. Seeds API : forme (97, 259) hors maille, post-it (1000, 306), 1 commentaire (700, 650).

## 1. Comparaison entrée par entrée (DOM réel des DEUX produits)

Miro relevé au clic droit simple sur zone vide du canvas ; Mira même geste sur son board éphémère. Extraction ligne à ligne des deux menus ouverts simultanément dans la session.

| # | Miro live (label / raccourci / coche / état) | Mira live (label / raccourci / aria-checked / état) | Verdict |
|---|---|---|---|
| 0 | Coller / `Ctrl + V` / — / actif | Coller / `Ctrl + V` / GRISÉE (presse-papiers session vide, REQ-09 documentée au plan) | ✅ conforme (état grisé documenté et accepté par le relevé) |
| 1 | Déverrouiller tout / — / actif | idem, action `unlock-all` active | ✅ |
| 2 | **séparateur** (`role=separator`, h=1px) | séparateur `.board-ctx-sep` | ✅ même position (index 2) |
| 3 | Ajouter du texte | idem (`add-text`) | ✅ |
| 4 | Ajouter un pense-bête | idem (`add-sticky`) | ✅ |
| 5 | Ajouter un commentaire | idem (`add-comment`) | ✅ |
| 6 | Démarrer le chat du curseur / `/` / aria-disabled=false (actif dans la session Miro) | GRISÉE (`disabled` natif — décision demandeur 2026-12-14) | ✅ conforme « si grisée » + raccourci `/` verbatim |
| 7 | **séparateur** | séparateur | ✅ (index 7) |
| 8 | Définir la vue de démarrage / actif live | GRISÉE (décision demandeur) | ✅ conforme |
| 9 | Définir la vue actuelle comme vue de démarrage / actif live | GRISÉE (décision demandeur) | ✅ conforme |
| 10 | **séparateur** | séparateur | ✅ (index 10) |
| 11 | Afficher le quadrillage / `G` / ✓ (svg présent) | idem, `aria-checked=true`, coche svg présente | ✅ |
| 12 | Afficher les commentaires du tableau / **« maj. + C »** / ✓ | même libellé / **« maj.+ C »** / `aria-checked=true` (épingle bien visible sur le board → état réel cohérent) | ⚠️ DIVERGENCE mineure — voir §3 |
| 13 | Aligner sur le quadrillage / pas de coche | idem, sans coche | ✅ (+ effet vérifié §4) |
| 14 | Clipser les objets / ✓ | ✓ (`aria-checked=true`) | ✅ |
| 15 | Afficher la taille de l'objet (apostrophe typographique U+2019 confirmée dans les deux DOM) / sans coche | idem verbatim, sans coche | ✅ |
| 16 | Suggérer une taille d'objet (U+2019) / ✓ | idem verbatim, ✓ | ✅ |
| 17 | **séparateur** | séparateur | ✅ (index 17) |
| 18 | Souris ou pavé tactile / actif live (pas de glyphe flèche dans le DOM relevé) | GRISÉE (décision demandeur — parité structurelle) | ✅ conforme « si grisée » |
| 19 | Tout afficher / `Alt + 1` | idem, action `fit-all`, raccourci verbatim | ✅ |

**Structure :** exactement 20 nœuds (16 entrées + 4 séparateurs) dans les DEUX DOM, aux mêmes indices ; séparateurs au-dessus de « Ajouter du texte », « Définir la vue de démarrage », « Afficher le quadrillage », « Souris ou pavé tactile » — positions identiques. Libellés FR verbatim concordants caractère par caractère (apostrophes typographiques incluses) sur les 16 lignes. Raccourcis : `Ctrl + V`, `/`, `G`, `Alt + 1` verbatim égaux ; seul « maj.+ C » diverge (§3).

**Preuve DOM Miro (extrait verbatim, lignes à raccourci — nœuds `hint-*`) :**
```json
[{"i":0,"frags":[{"cls":"labelText-QVBnx","txt":"Coller"},{"cls":"hint-Hlh9m hint-YoPXx","txt":"Ctrl + V"}]},
 {"i":6,"frags":[{"txt":"Démarrer le chat du curseur"},{"txt":"/"}]},
 {"i":11,"frags":[{"txt":"Afficher le quadrillage"},{"txt":"G"}]},
 {"i":12,"frags":[{"cls":"label-YDpWN","txt":"Afficher les commentaires du tableau"},
                 {"cls":"hint-tfk2g","txt":"maj. + C"}]},
 {"i":19,"frags":[{"txt":"Tout afficher"},{"txt":"Alt + 1"}]}]
```

**Preuve DOM Mira (extrait verbatim, `.board-ctx-scroll > *` — `checkSvg`=glyphe de coche rendu) :**
```json
{"count":20, "rows":[
 {"i":0,"disabled":true,"label":"Coller","shortcut":"Ctrl + V"},
 {"i":1,"label":"Déverrouiller tout","action":"unlock-all"},
 {"i":2,"sep":true},
 {"i":3,"label":"Ajouter du texte"},{"i":4,"label":"Ajouter un pense-bête"},{"i":5,"label":"Ajouter un commentaire"},
 {"i":6,"disabled":true,"label":"Démarrer le chat du curseur","shortcut":"/"},
 {"i":7,"sep":true},
 {"i":8,"disabled":true,"label":"Définir la vue de démarrage"},
 {"i":9,"disabled":true,"label":"Définir la vue actuelle comme vue de démarrage"},
 {"i":10,"sep":true},
 {"i":11,"label":"Afficher le quadrillage","shortcut":"G","checkSvg":true},
 {"i":12,"label":"Afficher les commentaires du tableau","shortcut":"maj.+ C","checkSvg":true},
 {"i":13,"label":"Aligner sur le quadrillage","checkSvg":false},
 {"i":14,"label":"Clipser les objets","checkSvg":true},
 {"i":15,"label":"Afficher la taille de l’objet","checkSvg":false},
 {"i":16,"label":"Suggérer une taille d’objet","checkSvg":true},
 {"i":17,"sep":true},
 {"i":18,"disabled":true,"label":"Souris ou pavé tactile"},
 {"i":19,"label":"Tout afficher","shortcut":"Alt + 1"}]}
```

**Captures d'écran prises via MCP pendant la mission (visibles dans le fil de la session) :** menu Miro ouvert ×2 ; canvas Miro quadrillage ON → OFF (toggling) → rechargement toujours OFF → rétabli ON ; menu Mira ouvert ; canvas Mira quadrillage retiré immédiatement après bascule.

## 2. Comportements rejoués — parité confirmée

1. **Un clic sur une ligne referme le menu** : constaté chez Miro (clic « Afficher le quadrillage » → menu fermé instantanément) ET chez Mira (`menuClosedAfterClick: true` après `runToggle`). ✅
2. **« Afficher le quadrillage » — effet immédiat** : Miro canvas gris maillé → blanc pur ; Mira identique (`grid-off` appliqué sur `.canvas-container`, maille retirée). ✅
3. **Persistance rechargement** :
   - Miro : bascule OFF puis RELOAD complet de la page miro.com → coche relue `quadrillageChecked: false` au DO, canvas toujours sans quadrillage (réglage persistant serveur côté Miro, comme consigné au relevé T3). ✅
   - Mira : même scénario — RELOAD → classe `grid-off` présente dès le montage + menu rouvert affiche `aria-checked="false"` ; clé `localStorage["mira.board.4aaded24-….grid"] = "0"`. Coche fidèle à l'état réel (REQ-15). ✅
4. **Coche reflétant l'état réel** : après rétablissement, menu Mira relit `aria-checked=true` sans figement ; ligne commentaires ✓ tant que l'épingle est visible sur le board. ✅
5. **« Aligner sur le quadrillage » (REQ-17)** confronté au comportement documenté du plan (« delta de geste quantifié sur 28 px monde, aperçu live + commit identiques ») :
   - Snap ON, drag réel (+50,+23 puis +137,+94) depuis zone densément peuplée → x toujours tombé EXACTEMENT sur multiple de 28 (140, 280) ; y décalé de ±6 px du multiple — **aimantation smart-guides post-quantification** (`planSmartDrag` injecté après `snapGroupDelta`, seuil 8 px monde), conception documentée, guides possibles car le board portait post-it + épingle.
   - Snap ON, drag (+−203,+467) dans une ZONE VIDE (aucun guide possible) → position finale persistée **`(84, 840)` — les DEUX coordonnées multiples exacts de 28** (target brut 77/853 → round/28×28 = 84/840). Côté serveur vérifié par GET API. ✅ parité avec le relevé.
   - Snap OFF via menu (`snap-to-grid` → `0`, menu refermé au clic comme Miro) puis drag brut (+31,+17) → final `(115, 857)` = start + delta EXACT, hors maille (mod28 : 3/17). ✅ inversion effective du réglage.
6. **Gestes de garde conformes** (non rejoués exhaustivement mais structure vérifiés au DOM) : exemptions champ éditable et pan glissé droit restent gérés par CanvasBoard (code inchangé hors périmètre menu), hors du périmètre de cette revue live.

## 3. Divergence relevée — n°1 (mineure, cosmétique) : espacement du raccourci « Afficher les commentaires »

- **Localisation :** ligne 12 du menu (toggles), nœud `.ctx-shortcut` côté Mira / `hint-tfk2g` côté Miro.
- **Attendu (Miro live, verbatim DOM) :** `maj. + C` — espace APRÈS le point : `"txt":"maj. + C"`.
- **Observé (Mira live, verbatim DOM) :** `maj.+ C` — sans cet espace ; rendu visible sur la capture du menu Mira (« maj.+ C »).
- **Impact :** purement typographique (REQ-01 exige les libellés/raccourcis « à l'identique »). Les 4 autres raccourcis (`Ctrl + V`, `/`, `G`, `Alt + 1`) sont verbatim égaux. À noter : le plan lui-même consignait déjà la forme Mira « maj.+ C » dans sa section Relevé — le DOM live Miro prouve aujourd'hui que le format exact de Miro est « maj. + C ». Correction suggérée : chaîne du shortcut côté `BoardContextMenu` (`BOARD_CTX_ROWS`, entrée commentaires).
- **Aucune autre divergence** n'a été trouvée sur les 20 lignes, l'ordre, les séparateurs, les coches initiales ni le comportement des réglages rejoués.

## 4. Observations annexes (non bloquantes)

1. **Coches initiales identiques aux deux produits** au moment du relevé live : quadrillage ✓ / commentaires ✓ / aligner ✗ / clipser ✓ / afficher-taille ✗ / suggérer-taille ✓ — concordance exacte avec la capture de référence et le relevé T3 du plan.
2. **Côté Miro, toutes les lignes sont `aria-disabled="false"` dans cette session** (chat curseur, vues de démarrage, souris/pavé actifs) ; Mira les grisées par décision demandeur assumée — conforme à la règle « comptent conformes si grisées ». Le sous-menu « Souris ou pavé tactile » chez Miro ne porte d'ailleurs aucun glyphe flèche dans le DOM relevé.
3. **Miro, indicateur de zoom** : 5 % → 4 % après reload — auto-fit automatique de Miro sur board vide (pas une modification de réglage par la revue ; aucun contenu touché).
4. **« Coller »** : actif chez Miro au relevé (presse-papiers interne non vérifiable à vide), grisée côté Mira quand le presse-papiers de session est vide — état documenté et testé e2e (REQ-09), accepté.

## 5. Propreté / états avant-après

**Miro (« Daily DEP », uXjVPo2ZHWs=) :**
| Réglage | Avant mission | Après mission |
|---|---|---|
| Afficher le quadrillage | ✓ (ON) | toggled OFF → persistance vérifiée au reload → **rétabli ✓ (ON)**, coche relue `true`, canvas maillé — RAS |
| Autres réglages (coches 12/14/16, vues, souris) | non touchés | inchangés |
| Contenu du board | vide | rien supprimé ni ajouté |
| Menus ouverts en fin de mission | — | **tous refermés** (vérifié DOM : « menu closed ») |

**Mira :** tableaus existants intacts ; le compte éphémère `review-parite-1797285533` et son board `4aaded24-…` (avec post-it déplacé, snap rendu OFF, quadrillage ON rétabli) sont laissés tels quels — **supprimables sans risque** via l'API si souhaité ; aucun onglet/contexte persistant modifié (onglet isolé dédié à la revue).

## Verdict

Parité structurelle, sémantique et comportementale confirmée en live sur les deux produits. **1 divergence mineure relevée** : espacement du raccourci « maj.+ C » (Mira) vs « maj. + C » (verbatim Miro live), ligne 12 — correction d'une chaîne de caractères côté `BoardContextMenu`.