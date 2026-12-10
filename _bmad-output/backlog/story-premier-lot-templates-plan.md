---
title: 'Le premier lot de templates : tableau vierge et Grille hebdomadaire'
type: feature
ticket: story-premier-lot-templates
created: '2026-12-10'
status: built
baseline_revision: 'd9809fa'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - app/web/src/views/HomeView.tsx
  - app/web/src/views/CanvasBoard.tsx
  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** OKR-1, OKR-2

**Problem:** Le carrousel « Commencer de zéro » de l'accueil et le popover Modèles du segment ② ne proposent que la carte vierge ; aucun template interne n'existe alors que « Grille hebdomadaire » est le geste quotidien nommé au PRD (OKR-1/OKR-2).

**Approach:** Un set de templates pré-assemblés en ÉLÉMENTS canvas simples (aucun objet structuré — limite PRD assumée), gelé à deux cartes : « Créer un tableau vierge » (inchangé) puis « Grille hebdomadaire », présenté au même endroit que l'accueil et dans le popover du segment ② ; la définition du set vit dans un module pur testable.

## Boundaries & Constraints

**Always:** les éléments posés restent des éléments canvas simples (divs monde) — aucun objet natif structuré type Table/Timeline (hors-périmètre PRD) ; la création « partir du vide » existante du board vierge reste inchangée dans son comportement et son nom (« Tableau sans titre », convention E01).

**Never:** renégocier le lot gelé — ces DEUX cartes seulement, tout ajout ultérieur est une renégociation demandeur (décision 2026-12-08) ; aucun format structuré géré comme objet ; pas de nouvelle dépendance.

**Décisions du demandeur gravées dans la revue du plan (2026-12-10) — open question « segment ② », résolue par recopie du comportement Miro vérifié à la source ([help.miro.com Templates](https://help.miro.com/hc/en-us/articles/360017572134-Templates)) :**
- Carte choisie depuis l'ACCUEIL → « a new board will be created » : nouveau board pré-rempli puis navigation (la carte vierge suit déjà ce chemin ; la Grille hebdo suit le même).
- Carte « Grille hebdomadaire » choisie depuis le popover ② d'un board OUVERT → le template est INSÉRÉ dans ce board courant (Miro : « To add a template to your existing board … Select a template », éléments ajoutés dégroupés) — PAS de nouveau board ; posés au centre du viewport visible, en éléments canvas simples libres.
- La carte vierge existante du popover ② conserve son comportement actuel (création + navigation) — gelé par « Must not change ».

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01 | Carrousel accueil | Ouverture de l'accueil sans board puis avec boards | Section « Commencer de zéro » : carte vierge en PREMIÈRE position, « Grille hebdomadaire » juste après, vignettes template-card (16/9 + label ui-sm) | — |
| REQ-02 | Création depuis un template | Choix d'une carte de template à l'accueil | Board créé pré-rempli des éléments du template ; navigation vers le board | Échec réseau : message nommé existant, pas de navigation fantôme |
| REQ-03 | Carte vierge inchangée | Choix « Créer un tableau vierge » | Board entièrement vide, même convention que la création E01 existante | Inchangé |
| REQ-04 | Grille hebdomadaire assemblée | Choix « Grille hebdomadaire » | Board contenant textes + formes pré-posés : en-têtes Lundi→Vendredi alignés en colonnes de planification (PRD) | — |
| REQ-05 | Segment tool-rail ② | Ouverture du popover Modèles dans un board | Le même set que le carrousel accueil y est présenté (carte vierge comprise) | — |
| REQ-04/REQ-05 | Template inséré depuis un board ouvert (« comme Miro ») | Choix « Grille hebdomadaire » depuis le popover ② d'un board déjà ouvert | Éléments du template INSÉRÉS dans ce board courant, au centre du viewport visible, en éléments canvas simples dégroupés ; aucun nouveau board créé | Échec réseau : message nommé existant, pas de pose partielle muette |
| REQ-02/REQ-04 | Template choisi depuis l'accueil (« comme Miro ») | Choix « Grille hebdomadaire » à l'accueil | NOUVEAU board pré-rempli des éléments du template puis navigation (comportement dashboard de Miro) | Échec réseau : message nommé existant, pas de navigation fantôme |

</frozen-after-approval>

## Code Map

- `app/web/src/views/HomeView.tsx` -- l. 147–156 : carrousel « Commencer de zéro » existant, carte vierge seule ; `UNTITLED_BOARD_NAME = 'Tableau sans titre'` (l. 21) et la création REQ-20 (l. 91–97) à réutiliser telle quelle pour la carte vierge ; les cartes/templates ajoutés s'y greffent dans `.template-carousel`.
- `app/web/src/components/ToolRail.tsx` -- l. 59, 99–105, 262–264 : popover Modèles avec carte « Créer un tableau vierge » (création puis navigation — même comportement que l'accueil) ; le set complet s'y branchera au même emplacement.
- NOUVEAU `app/web/src/templates.ts` -- module pur doctrine `presence.ts`/`selection.ts` : définition déclarée du lot gelé (id, label, assemblage d'éléments monde) + assembleur de la grille ; testable hors DOM — les cartes des DEUX surfaces consomment le même module (source unique).
- NOUVEAU `app/web/tests/templates.test.ts` -- pin : taille du lot = 2, ordre vierge-puis-grille, géométrie de la grille (colonnes L→V), éléments tous simples.
- `app/server/elements-routes.ts` -- NE PAS MUTER : le préremplissage passe par les POST `/api/boards/:id/elements` existants en séquence (LAN interne ; pas d'endpoint batch ajouté — « Must not change » E01/E02).
- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- token `template-card` (l. 116, l. 190) : vignette 16/9 + label ui-sm sous la carte ; première carte vierge puis Grille hebdomadaire.
- `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md` -- colonnes de planification Lundi→Vendredi (REQ-04).

## Tasks & Acceptance

**Execution:**
- [x] `app/web/src/templates.ts` + tests purs (`app/web/tests/templates.test.ts`) -- définition du lot gelé (taille 2, ordre vierge-puis-grille), assembleur « Grille hebdomadaire » (en-têtes texte L→V + formes cases) et poseur de géométrie (centrage sur la zone monde visible — décision Miro) -- source unique des DEUX surfaces ; nos éléments sont nativement libres, rien à dégroupser.
- [x] `app/web/src/views/HomeView.tsx` -- carte « Grille hebdomadaire » après la carte vierge dans le carrousel ; sa sélection crée le board puis pose les éléments en séquence avant navigation (comportement dashboard de Miro) -- REQ-01/02/04.
- [x] `app/web/src/components/ToolRail.tsx` + `app/web/src/views/CanvasBoard.tsx` -- popover Modèles présente le même set (source templates.ts) : carte vierge = comportement existant inchangé ; « Grille hebdomadaire » dans un board ouvert = insertion au centre du viewport via l'ancrage pur ci-dessus -- REQ-05 + décision Miro gravée.

**Acceptance Criteria:**
- OKR-2: WHEN un membre crée sa semaine depuis « Grille hebdomadaire », THEN il obtient une grid Lundi→Vendredi pré-posée qu'il peut compléter sans retour à Miro.
- Set unique: WHEN le popover du segment ② et le carrousel accueil sont comparés, THEN ils présentent exactement le même set dans le même ordre (module partagé).

## Implementation Notes

- `../web/src/templates.ts` (depuis `app/`) : module pur — `TEMPLATE_CARDS` gelé (2 cartes), `assembleWeeklyGrid()` (5 × texte d'en-tête + rectangle-cadre 220×760, pitch 280), `elementsBounds`, `templateElements` et `placeAtCenter` (translation pure pour le centrage viewport). Aucune dépendance DOM.
- [templates.test.ts](../web/tests/templates.test.ts) : pin du gel (taille/ordre du lot), éléments tous simples (texte/forme, jamais image), géométrie L→V et centrage — 8 tests verts dans la suite `npm test` (159 au total).
- [HomeView.tsx](../web/src/views/HomeView.tsx) : carrousel rendu par map sur `TEMPLATE_CARDS` ; carte grille → `createBoardFromTemplate()` : POST board « Tableau sans titre » (convention E01) puis éléments en séquence, navigation uniquement si tout a réussi ; échec = message nommé existant (`setError`). Vignette SVG inline sobre (aucune image binaire).
- [ToolRail.tsx](../web/src/components/ToolRail.tsx) : popover Modèles mappé sur le même module ; carte vierge → `onCreateBlankBoard` inchangé (fermeture + garde de course dans son finally) ; autres cartes → nouveau prop `onInsertTemplate(id)`.
- [CanvasBoard.tsx](../web/src/views/CanvasBoard.tsx) : `insertTemplateAtViewportCenter()` — centre monde via `toWorld(vpRef, rect.w/2, rect.h/2)`, translation par `placeAtCenter`, POST séquentiels existants ; échec réseau = toast nommé + `refreshElements()` (realignement, jamais muet). Aucun changement serveur.
- Grille : pas de « gras » possible dans le payload élément v1 (pas de style riche) — en-tête texte fontSize 20 simple ; géométrie ajustable sans renégociation (Design Notes).

## Verification

```bash
cd app && npm run typecheck && npm test   # typecheck + suite complète (dont web/tests/templates.test.ts)
cd app && npm run build                   # bundle web esbuild
```

## Plan Change Log

## Review Triage Log

| # | Finding (lentille quick) | Verdict | Évidence |
|---|--------------------------|---------|----------|
| 1 | HomeView — board orphelin partiellement rempli si échec mid-séquence depuis l'accueil | `false` | La matrice gelée (colonne Error Handling, lignes REQ-02/REQ-04) fixe exactement « message nommé existant, pas de navigation fantôme » : les deux sont satisfaits (`setError` tel quel + hash défini uniquement après succès complet). Aucun rollback ni nettoyage n'est prescrit par l'intent ni le plan — et aucune API de suppression de board n'existe côté serveur ; un résidu dans les récents est conforme au périmètre défini. |
| 2 | templates.ts — commentaire « refus visible côté appelant » contredit par les deux appelants (`?? []` / return silencieux) | `low` → **patch** (appliqué) | Harm développeur réel : un futur branchement avec id hors lot produirait un board vide navigable sans refus ; inatteignable aujourd'hui car les DEUX surfaces n'itérent que sur TEMPLATE_CARDS. Correctif direct appliqué : commentaires de `templateElements()` alignés sur le contrat réel (null inatteignable depuis les appelants actuels, futur appelant = refus nommé obligatoire). |
| 3 | Design Notes « texte gras » vs en-têtes simples fontSize 20 — traçabilité | `low` → **rejeté** | Écart réel mais contre des Design Notes explicitement non gelées (« ajustable sans renégociation », lot GELÉ = les CARTES) ; le payload élément v1 n'expose aucun style riche — implémenter du gras ajouterait une surface nouvelle hors boundary « éléments canvas simples ». Déjà documenté en Implementation Notes. Correctif non direct → rejet selon la règle low.

## Design Notes

- **Grille hebdomadaire — assemblage proposé (non gelé par les spines) :** pas de titre « Semaine du … » en v1 — le lot reste minimal ; contenu = 5 colonnes : un texte gras « Lundi/Mardi/Mercredi/Jeudi/Vendredi » en tête + une fine forme rectangle sous chaque en-tête comme cadre de colonne. Géométrie exacte pinée par le test module pur — ajustable sans renégociation (le lot des CARTES est gelé, pas la pixel-perfecture).
- **Vignette de carte :** illustration sobre SVG inline aux couleurs du produit dans une boîte 16/9 (`template-card`), même sort que les icônes outline existantes — aucune image binaire au repo.

