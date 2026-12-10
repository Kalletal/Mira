# Lentille « quick » — invite relecteur autonome (story-premier-lot-templates)

Cette session n'a pas de sous-agent relecteur disponible : l'instruction de la lentille a été
remplie en remplaçant chaque pointeur vers un fichier par son contenu, inclus plus bas.
Copiez TOUT ce fichier dans une session de revue séparée (idéalement avec un autre LLM),
puis collez les constats trouvés à la session BMad Build.

Note factuelle : le dépôt ne contient aucun AGENTS.md / CLAUDE.md équivalent — ni à la racine,
ni dans les dossiers touchés par le diff ; il n'y a donc pas de fichier de règles d'agent à lire.

---INSTRUCTION LENTILLE (verbatim, pointeurs remplacés)---

Read the plan below — it is {plan_file}, holding the acceptance criteria and intent — and the
files its frontmatter `context:` lists (embedded further down: HomeView.tsx, CanvasBoard.tsx,
DESIGN.md, EXPERIENCE.md). Read the agent instruction files (`AGENTS.md`, `CLAUDE.md`, or
equivalents) at the repository root and in the directories the diff touches; those are the rules
(they do not exist in this repository — verified). Then read the unified diff embedded below —
it is {diff_file}, the change under review.

Report unmet requirements, invariants, OKR measurement checks, or legacy acceptance criteria
(citing traced IDs when present), broken rules, and bugs. Each finding: the location, what goes
wrong, and evidence checked against the surrounding code. Output a Markdown list of findings
only — no severity, priority, or ranking.

Review by inspection only. Do not modify code, run builds or tests, or invoke quality gates.
Do not invoke any skill, and do not spawn subagents of your own — you are the reviewer. Return
your findings as text in your final message; do not route them through any findings-reporting
tool the host may offer.

---END INSTRUCTION LENTILLE---

=== [PLAN / CLAIMS] _bmad-output/backlog/story-premier-lot-templates-plan.md ===

---
title: 'Le premier lot de templates : tableau vierge et Grille hebdomadaire'
type: feature
ticket: story-premier-lot-templates
created: '2026-12-10'
status: in-review
baseline_revision: 'd9809fa'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: []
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

## Design Notes

- **Grille hebdomadaire — assemblage proposé (non gelé par les spines) :** pas de titre « Semaine du … » en v1 — le lot reste minimal ; contenu = 5 colonnes : un texte gras « Lundi/Mardi/Mercredi/Jeudi/Vendredi » en tête + une fine forme rectangle sous chaque en-tête comme cadre de colonne. Géométrie exacte pinée par le test module pur — ajustable sans renégociation (le lot des CARTES est gelé, pas la pixel-perfecture).
- **Vignette de carte :** illustration sobre SVG inline aux couleurs du produit dans une boîte 16/9 (`template-card`), même sort que les icônes outline existantes — aucune image binaire au repo.


=== [CONTEXT] app/web/src/views/HomeView.tsx ===

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ApiError, api, type Board } from '../api';
import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS, WEEKLY_GRID_TEMPLATE_ID, templateElements } from '../templates';

interface Props {
  pseudo: string;
  onLogout: () => void | Promise<void>;
}

/** S8 — salutation dynamique calquée sur le dashboard Miro réel (REQ-18, décision 2026-12-10). */
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

const VIEW_MODE_KEY = 'mira.home.view-mode';

/** Même convention que le bouton « + » du drawer et la rail (décision demandeur 2026-12-09) — revue quick S8. */
const UNTITLED_BOARD_NAME = 'Tableau sans titre';

function readViewMode(): 'list' | 'grid' {
  try {
    return window.localStorage.getItem(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

/** Accueil Miro-like (S8, REQ-18…REQ-21) : salutation → recherche → « Commencer de zéro » → récents. */
export function HomeView({ pseudo, onLogout }: Props) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(readViewMode);
  // Garde anti double-clic de la création — même pattern que le « + » du drawer / rail (S8 revue).
  const [creating, setCreating] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    try {
      setBoards(await api.listBoards());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    }
  }

  useEffect(() => {
    void refresh();
    // « Rechercher » depuis le drawer d'un board : focus du champ recherche à l'arrivée ici.
    if (window.sessionStorage.getItem(FOCUS_SEARCH_SESSION_KEY) === '1') {
      window.sessionStorage.removeItem(FOCUS_SEARCH_SESSION_KEY);
      searchRef.current?.focus();
    }
  }, []);

  // REQ-19 : « / » focuse la recherche hors zone de saisie, comme le Quick Search de Miro.
  useEffect(() => {
    function onKeydown(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener('keydown', onKeydown);
    return () => window.removeEventListener('keydown', onKeydown);
  }, []);

  // Filtrage client sur les tableaux chargés — tableaux seuls en v1 (décision 2026-12-09).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return boards ?? [];
    return (boards ?? []).filter((board) => board.name.toLowerCase().includes(needle));
  }, [boards, query]);

  function toggleViewMode() {
    setViewMode((mode) => {
      const next = mode === 'list' ? 'grid' : 'list';
      try {
        window.localStorage.setItem(VIEW_MODE_KEY, next);
      } catch { /* stockage indisponible : la bascule reste fonctionnelle pour la session */ }
      return next;
    });
  }

  /** REQ-20 — création d'un tableau vierge depuis le carrousel (ou l'écran vide), jamais muette. */
  async function createBlankBoard() {
    if (creating) return; // Pas de second POST pendant la création en cours — anti doublon.
    setCreating(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME);
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
    }
  }

  /** story-premier-lot-templates (REQ-02/REQ-04) — carte de template choisie depuis l'ACCUEIL :
   *  NOUVEAU board pré-rempli des éléments du template puis navigation (comportement dashboard Miro).
   *  Pose en séquence AVANT toute navigation — échec réseau : message nommé existant, pas de
   *  navigation fantôme. Le garde `creating` anti double-clic protège les deux chemins. */
  async function createBoardFromTemplate(templateId: string) {
    if (creating) return; // Pas de second POST pendant la création en cours — même garde que le vierge.
    setCreating(true);
    setError(null);
    try {
      const board = await api.createBoard(UNTITLED_BOARD_NAME); // convention E01 inchangée.
      for (const element of templateElements(templateId) ?? []) {
        await api.createElement(board.id, {
          type: element.type,
          x: element.x,
          y: element.y,
          w: element.w ?? null,
          h: element.h ?? null,
          payload: element.payload,
        });
      }
      // Navigation seulement si le pré-remplissage du board a réussi de bout en bout.
      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
    } finally {
      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
    }
  }

  // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = filtered[0];
    if (first) window.location.hash = `#/board/${encodeURIComponent(first.id)}`;
  }

  return (
    <div className="screen screen-home">
      {/* Panneau de navigation FIXE (directive demandeur 2026-12-10) : plus de bouton ☰ —
          le menu est permanent, à sa place d'origine ; contenu et apparence inchangés. */}
      <NavDrawer
        open
        permanent
        pseudo={pseudo}
        onLogout={onLogout}
        onSearch={() => searchRef.current?.focus()}
      />

      {/* Sections empilées DESIGN.md : salutation → recherche → carrousel → récents. */}
      <main className="home-main">
        {/* REQ-18 — moment éditorial unique : le serif ne parle qu'ici (et sur l'écran vide). */}
        <h1 className="home-greeting">{greetingFor(new Date())}, {pseudo}</h1>

        {/* BRD-1 : un échec API doit être visible, jamais silencieux. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* REQ-19 — recherche tableaux seuls ; « / » la focuse, Entrée ouvre le premier résultat. */}
        <div className="home-search">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Rechercher un tableau"
            aria-label="Rechercher un tableau"
          />
        </div>

        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01),
            puis le premier lot de templates internes (story-premier-lot-templates) — même module
            pur que le popover Modèles ②, donc même set dans le même ordre. */}
        <section className="home-section" aria-label="Commencer de zéro">
          <h2>Commencer de zéro</h2>
          <div className="template-carousel">
            {TEMPLATE_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                className="template-card"
                onClick={() => void (card.id === BLANK_TEMPLATE_ID ? createBlankBoard() : createBoardFromTemplate(card.id))}
              >
                {/* Vignettes template-card (DESIGN.md) — illustration SVG inline sobre pour la
                    grille, aperçu vierge partagé inchangé pour le canvas blanc. */}
                <span className="template-preview" aria-hidden="true">
                  {card.id === WEEKLY_GRID_TEMPLATE_ID && (
                    <svg className="template-thumb-grid" viewBox="0 0 140 79" fill="none" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((column) => (
                        <g key={column}>
                          <rect x={8 + column * 26} y={8} width={20} height={5} rx={1.5} fill="var(--color-ink-muted)" />
                          <rect x={8 + column * 26} y={17} width={20} height={54} rx={2} stroke="var(--color-line)" />
                        </g>
                      ))}
                    </svg>
                  )}
                </span>
                <span className="template-label">{card.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* REQ-21 — tableau des récents : Nom (+ pastille couleur), Dernière ouvert / modification,
            bascule liste/tuiles persistée (localStorage). */}
        <section className="home-section" aria-label="Revenir aux éléments récents">
          <div className="recent-header">
            <h2>Revenir aux éléments récents</h2>
            <button
              type="button"
              className="view-toggle"
              onClick={toggleViewMode}
              /* Nom stable + aria-pressed = état (le label d'action qui s'inverse contredisait
                 l'état déclaré — correctif S8) ; l'icône reste l'affordance du mode suivant. */
              aria-pressed={viewMode === 'grid'}
              aria-label="Basculer entre la vue liste et la vue tuiles des récents"
              title="Affichage : liste / tuiles"
            >
              {viewMode === 'list' ? (
                /* icône grille */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="2" y="2" width="5" height="5" rx="1" />
                  <rect x="9" y="2" width="5" height="5" rx="1" />
                  <rect x="2" y="9" width="5" height="5" rx="1" />
                  <rect x="9" y="9" width="5" height="5" rx="1" />
                </svg>
              ) : (
                /* icône liste */
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 4h9M5 8h9M5 12h9" />
                  <circle cx="2.5" cy="4" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="8" r="0.75" fill="currentColor" stroke="none" />
                  <circle cx="2.5" cy="12" r="0.75" fill="currentColor" stroke="none" />
                </svg>
              )}
            </button>
          </div>

          {loadError && <p className="error">{loadError}</p>}
          {/* REQ-22 (S9) : skeletons sobres {colors.surface-sunken} calibrés sur les lignes du
              tableau récents — jamais de spinner seul ; salutation/recherche/carrousel restent
              déjà interactifs pendant le fetch. Décoratif : masqué aux lecteurs d'écran. */}
          {boards === null && !loadError && (
            /* Mode de vue persisté respecté (revue quick S9) : en tuiles, les silhouettes portent
               le gabarit .recent-tile complet — pas de saut au peuplement. */
            <ul className={viewMode === 'grid' ? 'recent-grid home-skeleton' : 'board-list board-rows home-skeleton'} aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                viewMode === 'grid' ? (
                  <li key={row}>
                    <div className="recent-tile">
                      <span className="skeleton skeleton-thumb" />
                      <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                      <span className="skeleton skeleton-bar meta" />
                    </div>
                  </li>
                ) : (
                  <li key={row} className="board-row">
                    <span className="skeleton skeleton-dot" />
                    <span className="skeleton skeleton-bar" style={{ width: ['58%', '44%', '64%', '38%'][row] }} />
                    <span className="skeleton skeleton-meta" />
                  </li>
                )
              ))}
            </ul>
          )}

          {/* Écran vide serif (EXPERIENCE.md) : une seule action, pas d'illustration bruyante. */}
          {boards !== null && boards.length === 0 && !query.trim() && (
            <div className="home-empty">
              <p className="home-empty-title">Rien pour l&apos;instant.</p>
              <button type="button" className="primary" onClick={() => void createBlankBoard()}>
                Créer un tableau vierge
              </button>
            </div>
          )}

          {/* 0 correspondance — la matrice REQ-19 s'applique quel que soit le total,
              y compris sur un compte vierge qui tape une requête. */}
          {boards !== null && !loadError && query.trim() && filtered.length === 0 && (
            <p className="muted recent-no-match">Aucun tableau ne correspond à « {query.trim()} ».</p>
          )}

          {filtered.length > 0 && (
            <ul className={viewMode === 'grid' ? 'recent-grid' : 'board-list board-rows'}>
              {filtered.map((board) => {
                const updated = formatDay(board.updatedAt ?? board.createdAt);
                return (
                <li key={board.id}>
                  {/* Tuiles Miro-like (story-tuiles-recents-miro) : aperçu sobre + badge pastille
                      bas-gauche, pied nom puis « Mis à jour » — la liste conserve ses colonnes v1. */}
                  {viewMode === 'grid' ? (
                    <a href={`#/board/${encodeURIComponent(board.id)}`} className="recent-tile">
                      <span className="tile-thumb" aria-hidden="true">
                        <span className="tile-badge">
                          <span
                            className="board-dot"
                            style={{ background: board.color ?? 'var(--color-line)' }}
                          />
                        </span>
                      </span>
                      {/* title = nom lisible au survol quand l'ellipsis tronque (revue n°6) ;
                          ligne « Mis à jour » OMISE si la date manque — même comportement que
                          la liste, qui masque un champ vide plutôt que d'afficher « — » (n°5). */}
                      <span className="tile-name" title={board.name}>{board.name}</span>
                      {updated && <span className="tile-meta muted">Mis à jour&nbsp;: {updated}</span>}
                    </a>
                  ) : (
                    <a href={`#/board/${encodeURIComponent(board.id)}`} className="board-row">
                      <span
                        className="board-dot"
                        style={{ background: board.color ?? 'var(--color-line)' }}
                        aria-hidden="true"
                      />
                      {/* title au survol quand l'ellipsis tronque (revue n°6 — même lacune en liste) */}
                      <span className="board-name" title={board.name}>{board.name}</span>
                      <span className="board-meta muted">
                        {formatWhen('Ouvert', board.lastOpenedAt)}
                        {formatWhen('Modifié', board.updatedAt ?? board.createdAt)}
                      </span>
                    </a>
                  )}
                </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

/** Date lisible FR, ou null si la donnée manque (boards jamais touchés avant la migration S8).
 *  Un élément par date : .board-meta est un flex — deux textes bruts fusionnaient en un seul
 *  item nowrap qui débordait des tuiles (~260 px) sans pouvoir se replier. */
function formatWhen(label: string, iso: string | null | undefined): ReactNode {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return <span>{`${label} ${date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`}</span>;
}

/** Date courte FR (jour/mois/année) pour le pied des tuiles — « Mis à jour : … » façon Miro,
 *  sans l'heure ni d'auteur (décisions 2026-12-09/2026-12-10). Chaîne vide si donnée absente :
 *  la ligne est alors omise, comme les champs vides de la vue liste. */
function formatDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', { dateStyle: 'short' });
}

=== [CONTEXT] app/web/src/views/CanvasBoard.tsx ===

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, type BoardElement, type ImageHit } from '../api';
import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
import { placeAtCenter, templateElements } from '../templates';
import { ImageSearchPanel } from '../components/ImageSearchPanel';
import { NavDrawer } from '../components/NavDrawer';
import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
import { ToolRail, pendingToolFromArm, type PendingTool, type ShapeKind } from '../components/ToolRail';
import { ZoomWidget } from '../components/ZoomWidget';
import { NotificationBell } from '../components/NotificationBell';
import { removeComment, upsertThread, type CommentThreadDto } from '../comments';
import {
  boardKeyAction,
  captureIds,
  commitBulkAction,
  commitGroupDrag,
  normalizeRect,
  planBulkAction,
  planGroupDrag,
  selectAllIds,
  toggleId,
  type BulkActionKind,
  type CommitEntry,
  type Rect,
} from '../selection';
import {
  DRAG_PREVIEW_TIMEOUT_MS,
  applyPresenceReservation,
  cursorColorFor,
  cursorLabelForeground,
  purgeReservedIds,
  decideGesture,
  diffPositions,
  emptyTally,
  isPreviewExpired,
  isTallyComplete,
  mergeDragFrame,
  nextCursorEmission,
  purgeExpiredCursors,
  removePreviewIds,
  replaceCursors,
  stepToward,
  snapshotPositions,
  tallyReserve,
  type CursorPoint,
  type DragPreview,
  type GestureDecision,
  type Move,
  type RemoteCursor,
  type ReservedRegistry,
} from '../presence';

interface Props {
  boardId: string;
  pseudo: string | null; // pour distinguer « mon verrou protégé » des verrous autrui (INV-2)
  onBack: () => void;
  onLogout: () => void | Promise<void>; // S2 : menu compte du drawer — flux auth partagé avec l'accueil
}

// S4 : le type de l'outil armé vit avec la tool-rail qui le pose (composant partagé) ;
// persistant — jamais consommé au posage (REQ-10).

/** Image posée sans dimensions connues : boîte par défaut. */
const IMAGE_FALLBACK = { w: 240, h: 180 };
const IMAGE_MAX_SIDE = 360; // bornage des posages pour rester maniable dans une grid

/** Entrée d'un drag groupé : alias du type pur partagé avec la persistance testable (selection.ts). */
type DragEntry = CommitEntry;

/** Drag des éléments sélectionnés — tous les déverrouillés avancent ensemble. */
interface GroupDragState {
  pointerId: number;
  /** Pointeur monde au départ du geste (décalage exact quel que soit zoom/pan). */
  startWX: number;
  startWY: number;
  entries: DragEntry[];
  /** Toast nommé des verrous laissés en place — différé au premier mouvement confirmé
   *  (revue ADV-1) : un clic sans déplacement ne doit produire aucun bruit. */
  lockNote: string | null;
  warned: boolean;
  /** Décalage monde courant — source fiable au relâcher, y compris après un
   *  pointercancel (F4 : pas de lecture dans la closure React). */
  lastDx: number;
  lastDy: number;
}

/** Clic gauche + glisse sur le fond = box de sélection (décision demandeur 2026-12-09,
 *  parité Miro d'origine ; le pan quitte ce geste pour Espace+drag / bouton central). */
interface MarqueeState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startWX: number;
  startWY: number;
  /** Dépassé le seuil anti-clic parasite — sinon clic simple = vidage de sélection. */
  moved: boolean;
}

/** En dessous de ce déplacement écran, un glisser fond compte comme un clic (E02 préservé). */
const MARQUEE_THRESHOLD_PX = 4;

/** Méta d'un membre distant rendu en nœud de curseur — la position n'y vit PAS : elle est peinte par la
 *  boucle rAF (mutation directe) pour que le balayage ~10 Hz des agrégats ne re-rende jamais la vue. */
interface CursorPeerMeta {
  userId: number;
  pseudo: string;
  colorIndex: number;
}

/** Ajuste la hauteur d'une textarea au contenu (saisie texte auto-grandissante, F6c). */
function fitTextarea(node: HTMLTextAreaElement | null): void {
  if (!node) return;
  node.style.height = 'auto';
  node.style.height = `${node.scrollHeight}px`;
}

/**
 * Canvas E02 : les éléments posés par E01 (zoom/pan intacts) accueillent du contenu —
 * textes enrichis, formes, images — avec verrous simple et protégé (INV-2 côté serveur).
 * Le rendu passe toujours par la transformation CSS GPU sur .world ; chaque élément est
 * une div absolue en coordonnées monde.
 */
export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof api.getBoard>>['board'] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  // ---------- État E02 : éléments, sélection, outil en attente, édition texte ----------
  const [elements, setElements] = useState<BoardElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set()); // multi-sélection REQ-02 → REQ-05
  const [spacePan, setSpacePan] = useState(false); // Espace maintenu + drag = pan (décision 2026-12-09)
  const [pendingTool, setPendingTool] = useState<PendingTool | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  // S2 : drawer de navigation partagé ouvert depuis la ☰ de la topbar e02 — logique canvas non touchée.
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // ---------- E03/S3 : épingles Commentaire (REQ-13..REQ-18) — fils du board + composeur au clic ----------
  const [threads, setThreads] = useState<CommentThreadDto[]>([]);
  /** Position monde du composeur en attente de publication ; null = pas d'épingle en cours. */
  const [commentDraft, setCommentDraft] = useState<{ x: number; y: number } | null>(null);
  const [commentDraftBody, setCommentDraftBody] = useState('');
  /** Fil ouvert dans son popover (réponses + composer de réponse) — dérivé des threads. */
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  /** S6 : handle impératif de la barre d'actions ancrée — repositionnée en peinture directe
   *  depuis applyViewport() sous wheel/pan/cadrages, sans state par frame. */
  const actionBarRef = useRef<SelectionActionBarHandle | null>(null);
  /** S6 (revue ADV-9/EDGE-5) : garde in-flight des actions groupe — un double-clic rapide ne lance
   *  pas deux séquences concurrentes sur les mêmes ids (precedent renameInFlightRef, revue quick S3). */
  const bulkInFlightRef = useRef(false);
  const vpRef = useRef<Viewport>({ scale: 1, x: 0, y: 0 });
  /** Pan actif (clic droit, bouton central ou Espace maintenu) — logique PAN-1 préservée. */
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);
  const groupDragRef = useRef<GroupDragState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [dragging, setDragging] = useState(false);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 5000);
  }

  // ---------- E03/S1 : temps réel — room board WebSocket, réservations, prévisualisations ----------
  // Doctrine AD-3 : la socket ne fait qu'alimenter des calculs purs (presence.ts) et l'état React ;
  // une prévisualisation receveur vit HORS `elements` persisté (REQ-08a) — seule la vérité serveur
  // (`resource.changed`) applique un DTO dans l'état persisté (REQ-09b).

  const wsRef = useRef<WebSocket | null>(null);
  /** La première ouverture ne resynchronise pas ; les ouvertures suivantes (reconnexion) rattrapent. */
  const wsEverOpenedRef = useRef(false);
  /** Lot de réservation en vol — un geste à la fois : agrégation des réponses via presence.ts. */
  const reservePendingRef = useRef<{
    requested: Set<string>;
    tally: ReturnType<typeof emptyTally>;
    resolve(decision: GestureDecision): void;
  } | null>(null);
  /** Émetteur : positions du dernier envoi effectif — base du delta des frames (REQ-07a). */
  const wsLastSentRef = useRef<Map<string, Move>>(new Map());
  /** Une frame a déjà été émise sur le geste courant — drag.start une fois, drag.move ensuite. */
  const wsStartedRef = useRef(false);
  /** Geste en attente de réponse de réservation : pointerId + ancre monde du plan (REQ-03). */
  const pendingGestureRef = useRef<{ pointerId: number; world: { x: number; y: number } } | null>(null);
  /** Préviews receveur, une entrée par porteur (pseudos uniques — ACC-1) : état pur + timer 3 s. */
  const previewsRef = useRef(new Map<string, { state: DragPreview; timer: number }>());
  /** Calque éphémère peint chez les receveurs — JAMAIS recopié dans `elements`. */
  const [previewMoves, setPreviewMoves] = useState<Move[]>([]);

  // ---------- E03/S2 : curseurs distants et emplacement réservé nommé (REQ-10..REQ-12) ----------
  // AD-6 : présence éphémère — état React + registre horodaté pur (presence.ts), JAMAIS dans `elements`.

  /** Registre horodaté des curseurs receveurs — CIBLES (position reçue + vue), une entrée par userId. */
  const cursorsRef = useRef(new Map<number, RemoteCursor>());
  /** Méta des membres distants rendus en nœuds : la MEMBRANSE change rarement ; les POSITIONS vivent dans
   *  cursorsRef et sont peintes par mutation directe en rAF (revue fluide) — jamais de re-render React par frame. */
  const [remoteCursors, setRemoteCursors] = useState<CursorPeerMeta[]>([]);
  /** Clé de comparaison des nœuds montés : deux arrivées d'agrégat même membranie → zéro setState. */
  const cursorPeerKeyRef = useRef('');
  /** Nœuds DOM des curseurs + positions animées peintes — peints en mutation directe par la boucle rAF. */
  const cursorNodesRef = useRef(new Map<number, HTMLDivElement>());
  const animPosRef = useRef(new Map<number, CursorPoint>());
  const paintedTransformRef = useRef(new Map<number, string>());
  const cursorRafRef = useRef<number | null>(null);
  const cursorAnimTsRef = useRef(0);
  /** Registre RECEVEUR elementId → pseudo du détenteur (REQ-12a/b) : anneau + nom peints tant que
   *  l'autre membre édite ; nettoyages idempotents sur edit.released / ressource.deleted / coupure. */
  const [reservedBy, setReservedBy] = useState<ReservedRegistry>({});
  /** Dernier point monde émis — base de la garde delta REQ-10a (rien sans mouvement). */
  const lastCursorSentRef = useRef<CursorPoint | null>(null);
  /** Coalescing rAF : dernier échantillon écran + frame déjà planifiée — « ≤ 1 par frame animée ». */
  const cursorSampleRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const cursorRafScheduledRef = useRef(false);

  function sendWs(type: string, payload: Record<string, unknown>): void {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...payload }));
  }

  /** Libération explicite en fin de geste ; sans effet si la socket est tombée — le serveur libère
   *  déjà à la fermeture (INV-1c), ceci n'est qu'un nettoyage propre. */
  function releaseElements(ids: readonly string[]): void {
    if (ids.length > 0) sendWs('edit.release', { elementIds: Array.from(new Set(ids)) });
  }

  /** Demande de réservation par lot (REQ-03 / INV-1a) — résout dès que toutes les réponses sont
   *  reçues ; toast nommé émis par l'appelant via `decision.deniedNote` (jamais d'échec muet). */
  function reserveElements(ids: readonly string[]): Promise<GestureDecision> {
    return new Promise((resolve) => {
      const socket = wsRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        resolve({ kind: 'cancel', deniedNote: 'Connexion temps réel indisponible.' });
        return;
      }
      if (ids.length === 0) { resolve({ kind: 'proceed', grantedIds: [], deniedNote: null }); return; }
      if (reservePendingRef.current) {
        // Deux gestes concurrentes sur la même room : le second attend la fin du premier.
        resolve({ kind: 'cancel', deniedNote: 'Une réservation est déjà en cours.' });
        return;
      }
      const requested = new Set(ids);
      reservePendingRef.current = { requested, tally: emptyTally(), resolve };
      socket.send(JSON.stringify({ type: 'edit.reserve', elementIds: Array.from(requested) }));
    });
  }

  /** Mutation réservée des chemins mono (barre d'actions) : le lot d'un élément est accordé avant la
   *  première mutation, geste réduit/annulé sur refus nommé (REQ-05). */
  async function mutateReserved(id: string, apply: () => Promise<unknown>): Promise<void> {
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') return;
    try { await apply(); } finally { releaseElements(decision.grantedIds); }
  }

  /** Synchronise les nœuds montés sur la membranie du registre : setState UNIQUEMENT quand un curseur
   *  naît ou meurt — le balayage 10 Hz des agrégats ne re-rend plus la vue, il met à jour des cibles. */
  function syncCursorPeers(): void {
    const peers: CursorPeerMeta[] = Array.from(cursorsRef.current.values(), (cursor) => ({
      userId: cursor.row.userId,
      pseudo: cursor.row.pseudo,
      colorIndex: cursor.row.colorIndex,
    }));
    const key = peers.map((peer) => `${peer.userId}:${peer.pseudo}`).join('|');
    if (key === cursorPeerKeyRef.current) return;
    cursorPeerKeyRef.current = key;
    setRemoteCursors(peers);
  }

  /** Peinture directe d'un nœud à sa position animée — écriture DOM brute, doctrine applyViewport. */
  function paintCursorNode(userId: number): void {
    const node = cursorNodesRef.current.get(userId);
    const pos = animPosRef.current.get(userId);
    if (!node || !pos) return;
    const transform = `translate(${pos.x}px, ${pos.y}px)`;
    if (paintedTransformRef.current.get(userId) === transform) return; // déjà peint ici : aucune invalidation.
    paintedTransformRef.current.set(userId, transform);
    node.style.transform = transform;
  }

  /** Boucle de lissage rAF : chaque frame fait converger les positions peintes vers les cibles reçues
   *  (stepToward pur) — le curseur GLISSE entre deux agrégats ~100 ms au lieu de sauter. Elle s'arrête
   *  seule quand le registre se vide (expiration/purge/coupure) et repart à la prochaine arrivée. */
  function ensureCursorAnimLoop(): void {
    if (cursorRafRef.current !== null || cursorsRef.current.size === 0) return;
    cursorAnimTsRef.current = performance.now(); // premier pas : dt court, jamais un retard accumulé rejoué.
    const step = (ts: number): void => {
      const dt = Math.min(Math.max(ts - cursorAnimTsRef.current, 0), 250);
      cursorAnimTsRef.current = ts;
      for (const [userId, target] of cursorsRef.current) {
        if (!cursorNodesRef.current.has(userId)) continue; // pas encore monté : peint à l'attach du ref.
        const previous = animPosRef.current.get(userId);
        const nextPoint: CursorPoint = previous
          ? stepToward(previous, { x: target.row.x, y: target.row.y }, dt)
          : { x: target.row.x, y: target.row.y };
        animPosRef.current.set(userId, nextPoint);
        paintCursorNode(userId);
      }
      if (cursorsRef.current.size === 0) {
        cursorRafRef.current = null; // registre vidé : la boucle s'arrête seule et repart à la prochaine arrivée.
        return;
      }
      cursorRafRef.current = requestAnimationFrame(step);
    };
    cursorRafRef.current = requestAnimationFrame(step);
  }

  function stopCursorAnimLoop(): void {
    if (cursorRafRef.current !== null) window.cancelAnimationFrame(cursorRafRef.current);
    cursorRafRef.current = null;
  }

  /** Reset complet de la présence receveuse — coupure réseau et démontage/changement de board : rien ne
   *  survit entre deux rooms (aucun ghost, aucune boucle orpheline). */
  function resetRemoteCursors(): void {
    cursorsRef.current = new Map();
    stopCursorAnimLoop();
    animPosRef.current.clear();
    paintedTransformRef.current.clear();
    cursorNodesRef.current.clear();
    cursorPeerKeyRef.current = '';
    setRemoteCursors([]);
  }

  /** Ref de nœud : attache/détache le curseur à la boucle et le peint immédiatement — un nouveau curseur
   *  naît POSÉ sur sa cible (pas de glissade depuis l'origine) ; les suivants sont des membres montés. */
  function registerCursorNode(userId: number, node: HTMLDivElement | null): void {
    if (!node) {
      cursorNodesRef.current.delete(userId);
      animPosRef.current.delete(userId);
      paintedTransformRef.current.delete(userId);
      return;
    }
    cursorNodesRef.current.set(userId, node);
    const target = cursorsRef.current.get(userId)?.row;
    if (!animPosRef.current.has(userId) && target) {
      animPosRef.current.set(userId, { x: target.x, y: target.y });
    }
    paintCursorNode(userId);
  }

  function syncPreviewOverlay(): void {
    const moves: Move[] = [];
    for (const entry of previewsRef.current.values()) moves.push(...Array.from(entry.state.positions.values()));
    setPreviewMoves(moves);
  }

  /** Frame de drag reçue d'un porteur : fusion via presence.ts + timer d'expiration 3 s reseté. */
  function updateHolderPreview(pseudo: string, moves: unknown): void {
    if (typeof pseudo !== 'string' || !pseudo) return;
    const existing = previewsRef.current.get(pseudo);
    if (existing) window.clearTimeout(existing.timer);
    const state = mergeDragFrame(existing?.state ?? null, Array.isArray(moves) ? (moves as Move[]) : [], Date.now());
    previewsRef.current.set(pseudo, {
      state,
      timer: window.setTimeout(() => {
        // REQ-08b : expirée dès 3 s sans frame ni fin — le prédicat pur reste la source de vérité.
        const entry = previewsRef.current.get(pseudo);
        if (entry && isPreviewExpired(entry.state, Date.now())) {
          previewsRef.current.delete(pseudo);
          window.clearTimeout(entry.timer);
          syncPreviewOverlay();
        }
      }, DRAG_PREVIEW_TIMEOUT_MS),
    });
    syncPreviewOverlay();
  }

  function clearHolderPreview(pseudo: string): void {
    const entry = previewsRef.current.get(pseudo);
    if (!entry) return;
    window.clearTimeout(entry.timer);
    previewsRef.current.delete(pseudo);
    syncPreviewOverlay();
  }

  /** Un `resource.changed` remplace l'aperçu de ces ids par la vérité serveur (REQ-09b). */
  function clearPreviewsForIds(ids: ReadonlySet<string>): void {
    for (const [pseudo, entry] of Array.from(previewsRef.current.entries())) {
      const next: DragPreview = removePreviewIds(entry.state, ids);
      if (next.positions.size === 0) { window.clearTimeout(entry.timer); previewsRef.current.delete(pseudo); }
      else previewsRef.current.set(pseudo, { state: next, timer: entry.timer });
    }
    syncPreviewOverlay();
  }

  /** Emission du pointeur monde (REQ-10a) : coalescée en rAF sur les pointermove du conteneur, gated
   *  par la garde delta pure nextCursorEmission(). La socket fermée avale silencieusement l'échantillon —
   *  la reconnexion est gérée par S1, le delta repart propre (lastCursorSent remis à null). */
  function emitCursorPoint(event: { clientX: number; clientY: number }): void {
    cursorSampleRef.current = { clientX: event.clientX, clientY: event.clientY };
    if (cursorRafScheduledRef.current) return; // plusieurs moves par frame : un seul envoi au repaint.
    cursorRafScheduledRef.current = true;
    window.requestAnimationFrame(() => {
      cursorRafScheduledRef.current = false;
      const sample = cursorSampleRef.current;
      const socket = wsRef.current;
      if (!sample || !containerRef.current) return;
      if (!socket || socket.readyState !== WebSocket.OPEN) return; // jamais émis sans connexion ouverte.
      const world = pointerWorld(sample);
      const emission = nextCursorEmission(lastCursorSentRef.current, world);
      if (!emission) return; // position inchangée depuis l'envoi précédent : rien à dire (REQ-10a).
      sendWs('presence.cursor', { x: emission.x, y: emission.y });
      lastCursorSentRef.current = emission;
    });
  }

  /** Expiration client pure des curseurs distants (REQ-11) : balayage périodique du registre horodaté —
   *  seuil 5 s dans purgeExpiredCursors(), tick ici n'est qu'un réveil ; la comparaison de taille évite un
   *  re-render inutile à chaque tick. */
  const CURSOR_PURGE_TICK_MS = 1000;
  useEffect(() => {
    if (!board) return;
    const timer = window.setInterval(() => {
      const purged = purgeExpiredCursors(cursorsRef.current, Date.now());
      if (purged.size === cursorsRef.current.size) return; // rien expiré : pas de re-render utile.
      cursorsRef.current = purged;
      syncCursorPeers(); // démonte les nœuds des curseurs expirés — la boucle rAF s'arrête quand le registre se vide.
    }, CURSOR_PURGE_TICK_MS);
    return () => window.clearInterval(timer);
  }, [board]);

  // ---------- S3 : pilule titre — édition inline du nom + menu ⋮ (REQ-05..REQ-08) ----------

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const boardMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const titleButtonRef = useRef<HTMLButtonElement | null>(null);
  /** Verrou anti double-Entrée : un seul PATCH de renommage en vol à la fois (revue quick S3). */
  const renameInFlightRef = useRef(false);

  function startTitleEdit() {
    if (!board) return;
    setBoardMenuOpen(false); // « Renommer » choisi dans le menu : il se referme avant l'édition.
    setTitleDraft(board.name);
    setTitleEditing(true);
  }

  /** Fermeture de l'édition avec focus rendu au bouton titre — sinon il tombe sur body et un Espace
   *  suivant armerait le pan canvas (revue quick S3). */
  function closeTitleEdit() {
    setTitleEditing(false);
    requestAnimationFrame(() => titleButtonRef.current?.focus());
  }

  /** Validation Entrée (REQ-06) : PATCH serveur puis affichage du nom persisté. Échec → toast nommé
   *  et affichage laissé à `board.name`, jamais muté avant succès (INV-2 / ELN-1, REQ-07). */
  async function commitTitleEdit() {
    if (!board || renameInFlightRef.current) return; // pas de PATCH concurrent pendant un vol en cours.
    const next = titleDraft.trim();
    if (!next) {
      // Décision demandeur 2026-12-09 : vide après trim refusé localement, édition ouverte maintenue
      // (comme la création E01 — « Le nom du board est requis »).
      showToast('Le nom du board est requis.');
      return;
    }
    if (next === board.name) {
      closeTitleEdit(); // rien à persister : pas de PATCH inutile (ni d'échec réseau sur un no-op).
      return;
    }
    renameInFlightRef.current = true;
    try {
      const renamed = await api.renameBoard(board.id, next);
      setBoard(renamed);
      closeTitleEdit();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Renommage impossible.');
      setTitleEditing(false); // le nom affiché reste board.name — dernier persisté.
    } finally {
      renameInFlightRef.current = false;
    }
  }

  function closeBoardMenu(restoreFocus = false) {
    setBoardMenuOpen(false);
    if (restoreFocus) boardMenuTriggerRef.current?.focus();
  }

  /** Confinement clavier du chrome tant qu'une couche est ouverte — écouteur EN CAPTURE sur window,
   *  pas sur le <header> : la version React ne couvrait pas Échap dès que le focus sortait de la pilule
   *  (revue quick S3, pattern NavDrawer). Une seule couche se ferme par appui Échap (menu d'abord),
   *  avec restitution du focus au déclencheur ⋮ (REQ-08) ; tant que le menu est ouvert, toute autre
   *  touche est contenue — Suppr / Ctrl+A ne traversent pas vers le canvas derrière lui. */
  useEffect(() => {
    if (!titleEditing && !boardMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // avant la cascade « clear-selection » du listener window.
        event.preventDefault();
        if (boardMenuOpen) closeBoardMenu(true);
        else closeTitleEdit(); // annulation sans appel serveur — nom affiché inchangé.
        return;
      }
      if (boardMenuOpen) event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [titleEditing, boardMenuOpen]);

  /** Réaligne l'état local sur le serveur après un échec de mutation (« état précédent » ELN-1). */
  const refreshElements = useCallback(async () => {
    try {
      const list = await api.listElements(boardId);
      setElements(list);
      // Réconciliation sélection ↔ ids réellement présents : un élément supprimé par un tiers ne
      // doit plus gonfler le compteur multi ni laisser la barre mono muette après resync (revue ADV-5/EDGE-3).
      const alive = new Set(list.map((element) => element.id));
      setSelectedIds((prev) => {
        let stale = false;
        for (const id of prev) if (!alive.has(id)) { stale = true; break; }
        return stale ? new Set(Array.from(prev).filter((id) => alive.has(id))) : prev;
      });
    } catch {
      // Le board a peut-être disparu entre-temps ; la vue gère déjà ses erreurs de chargement.
    }
  }, [boardId]);

  /** E03/S3 : rechargement des fils — ouverture du board ET reconnexion (rattrapage des broadcasts
   *  manqués, même sort que refreshElements). Un échec ne bloque jamais le board. */
  const refreshComments = useCallback(async () => {
    try {
      setThreads(await api.listComments(boardId));
    } catch {
      // Board mort ou session expirée : les épingles restent vides, le canvas vit sans elles.
    }
  }, [boardId]);

  useEffect(() => {
    void refreshComments();
  }, [refreshComments]);

  useEffect(() => {
    api
      .getBoard(boardId)
      .then(async (res) => {
        setBoard(res.board);
        try {
          setElements(await api.listElements(boardId));
        } catch {
          // S9/Q1 (décision demandeur 2026-12-10) : un échec APRÈS chargement du board ne remplace
          // plus toute la vue — toast nommé + canvas en grille vide navigable, chrome intact
          // (REQ-22 « le chrome reste immédiatement interactif »). La carte d'erreur ne reste que
          // pour l'échec de getBoard lui-même.
          showToast('Éléments du board indisponibles.');
        }
      })
      .catch((err) => {
        // BRD-2 : board inexistant/supprimé → « introuvable » proprement.
        if (err instanceof ApiError && err.status === 404) {
          setMissing(true);
        } else {
          // Erreur non-404 (session expirée, réseau, serveur) : jamais de vue bloquée.
          setLoadError(err instanceof Error ? err.message : 'Erreur inattendue.');
        }
      });
  }, [boardId]);

  /** E03/S1 (REQ-01) — connexion unique à la room temps réel du board, même port HTTP,
   *  cookie de session existant. Fermeture nommée 4401 : pas de boucle de reconnexion (REQ-02).
   *  Reconnexion silencieuse par ailleurs ; à la reopen le rattrapage passe par refreshElements() —
   *  les broadcasts manqués sont rattrapés par la vérité serveur. */
  useEffect(() => {
    if (!board) return; // room ouverte une fois la session du board chargée.
    let destroyed = false;
    let reconnectTimer: number | undefined;

    function connect(): void {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${protocol}://${window.location.host}/boards/${encodeURIComponent(boardId)}/ws`);
      wsRef.current = socket;

      socket.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try { msg = JSON.parse(String(event.data)); } catch { return; }
        if (typeof msg !== 'object' || msg === null) return;
        switch (msg.type) {
          case 'edit.granted':
          case 'edit.denied': {
            // Réponses de réservation agrégées jusqu'à complétude du lot en vol (presence.ts).
            const pending = reservePendingRef.current;
            if (!pending) break; // réponse orpheline (geste abandonné) : ignorée.
            pending.tally = tallyReserve(pending.tally, msg);
            if (isTallyComplete(pending.tally, pending.requested.size)) {
              reservePendingRef.current = null;
              pending.resolve(decideGesture(pending.tally));
            }
            break;
          }
          case 'drag.frame':
            // Prévisualisation receveur — calque éphémère hors `elements` persisté (REQ-08a).
            updateHolderPreview(String(msg.pseudo ?? ''), msg.moves);
            break;
          case 'presence.cursors': {
            // E03/S2 (REQ-10b/REQ-10c) : l'agrégat REMPLACE les cibles receveuses ; la ligne de soi est
            // déjà exclue côté serveur. Le setState ne part que si la MEMBRANSE change — le glissement
            // entre deux agrégats ~100 ms est peint par la boucle rAF (mutation directe, revue fluide).
            cursorsRef.current = replaceCursors(cursorsRef.current, msg.users, Date.now());
            syncCursorPeers();
            ensureCursorAnimLoop();
            break;
          }
          case 'edit.reserved':
          case 'edit.released': {
            // E03/S2 (REQ-12a/REQ-12b) : anneau nommé d'un AUTRE membre — apparition au grant, levée à la
            // libération OU à la coupure INV-1c. Réducteurs purs testés hors DOM dans presence.ts (revue n°8)
            // : doublons et ids déjà partis = no-op idempotents.
            setReservedBy((prev) => applyPresenceReservation(prev, msg));
            break;
          }
          case 'drag.end.remote':
            clearHolderPreview(String(msg.pseudo ?? ''));
            break;
          case 'resource.changed': {
            // REQ-09b : le DTO serveur est appliqué tel quel comme état final — l'aperçu drag de
            // ces ids cède la place à la vérité (AD-3), expéditeur déjà exclu côté serveur.
            const action = msg.action;
            if (action === 'deleted') {
              const id = String(msg.id ?? '');
              setElements((list) => list.filter((el) => el.id !== id));
              setSelectedIds((prev) => { if (!prev.has(id)) return prev; const next = new Set(prev); next.delete(id); return next; });
              setEditingId((current) => (current === id ? null : current));
              clearPreviewsForIds(new Set([id]));
              // E03/S2 : l'anneau d'un élément supprimé n'a plus d'emplacement — registre nettoyé (pur).
              setReservedBy((prev) => purgeReservedIds(prev, new Set([id])));
            } else {
              const el = msg.element as BoardElement | undefined;
              if (!el || typeof el.id !== 'string') break;
              setElements((list) => list.some((candidate) => candidate.id === el.id)
                ? list.map((candidate) => (candidate.id === el.id ? el : candidate))
                : [...list, el]);
              clearPreviewsForIds(new Set([el.id]));
            }
            break;
          }
          case 'comment.created':
            // E03/S3 (REQ-18a) : le fil COMPLET (racine + réponses) remplace ou rejoint la liste —
            // réducteur pur testé hors DOM dans comments.ts ; expéditeur déjà exclu côté serveur.
            setThreads((prev) => upsertThread(prev, msg.thread));
            break;
          case 'comment.deleted': {
            // REQ-18b : racine ou réponse retirée par id — le réducteur pur tranche les deux cas ;
            // si le fil ouvert vient de partir, le popover dérive simplement en null au rendu.
            const removedId = String(msg.id ?? '');
            setThreads((prev) => removeComment(prev, removedId));
            setOpenThreadId((current) => (current === removedId ? null : current));
            break;
          }
          default:
            // Motif inconnu ignoré des deux côtés ; edit.released n'a pas de rendu visible en S1
            // (l'anneau nommé arrive en S2) — aucune action.
            break;
        }
      };

      socket.onopen = () => {
        if (wsEverOpenedRef.current) { void refreshElements(); void refreshComments(); } // reconnexion : rattrapage des broadcasts manqués — éléments ET fils.
        wsEverOpenedRef.current = true;
      };

      socket.onclose = (event) => {
        if (destroyed || wsRef.current !== socket) return;
        wsRef.current = null;
        // E03/S2 : présence perdue avec la connexion — curseurs et anneaux distants retirés du rendu
        // (reset propre à la reconnexion ; le delta repart de zéro), jamais de ghost figé.
        resetRemoteCursors();
        lastCursorSentRef.current = null;
        setReservedBy({});
        // Réservation en vol perdue avec l'ancienne connexion : on résout en cancel nommé plutôt que
        // de laisser le geste suspendu à jamais et toutes les mutations futures bloquées par
        // « Une réservation est déjà en cours. » (reliquat client — le registre serveur, lui, libère
        // bien côté INV-1c).
        const pending = reservePendingRef.current;
        if (pending) {
          reservePendingRef.current = null;
          pending.resolve({ kind: 'cancel', deniedNote: 'Connexion temps réel indisponible.' });
        }
        // Preview orphelines nettoyées à la coupure — jamais de bloc fantôme figé.
        for (const entry of previewsRef.current.values()) window.clearTimeout(entry.timer);
        previewsRef.current.clear();
        setPreviewMoves([]);
        if (event.code === 4401) return; // REQ-02 « Non authentifié. » : session morte, pas de boucle.
        reconnectTimer = window.setTimeout(() => { if (!destroyed) connect(); }, 2000);
      };
    }

    connect();
    return () => {
      destroyed = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      for (const entry of previewsRef.current.values()) window.clearTimeout(entry.timer);
      previewsRef.current.clear();
      // E03/S2 : démontage/changement de board — même reset présence, rien ne survit entre deux rooms.
      resetRemoteCursors();
      lastCursorSentRef.current = null;
      setReservedBy({});
    };
  }, [board, boardId, refreshElements, refreshComments]);

  const applyViewport = useCallback(() => {
    const vp = vpRef.current;
    // Transformation GPU uniquement : pas de re-layout.
    if (worldRef.current) {
      worldRef.current.style.transform = `translate(${vp.x}px, ${vp.y}px) scale(${vp.scale})`;
      // E03/S2 : variable d'échelle inverse posée en mutation directe (doctrine peinture GPU — pas de
      // re-render par frame) ; les curseurs distants et l'anneau nommé la consomment pour rester à une
      // taille d'écran constante malgré le zoom, comme le borderWidth du marquee.
      worldRef.current.style.setProperty('--cursor-inv-scale', String(1 / vp.scale));
    }
    const container = containerRef.current;
    if (container) {
      // Grille fines lignes 1 px (REQ-02) : la maille (~28 px monde, paintée en CSS à
      // épaisseur fixe) et le décalage suivent zoom/pan — peinture uniquement.
      container.style.backgroundSize = `${28 * vp.scale}px ${28 * vp.scale}px`;
      container.style.backgroundPosition = `${vp.x}px ${vp.y}px`;
    }
    // S6 : la barre contextuelle suit le viewport en mutation directe du style (doctrine peinture GPU,
    // pas de state par frame) — repositionnée sur l'union écran des boîtes monde de la sélection.
    actionBarRef.current?.reposition();
    setZoomPercent(Math.round(vp.scale * 100));
  }, []);

  /** Coordonnées monde du pointeur (relatif au conteneur). */
  function pointerWorld(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = containerRef.current!.getBoundingClientRect();
    return toWorld(vpRef.current, event.clientX - rect.left, event.clientY - rect.top);
  }

  // ---------- Posage d'éléments (TXT-1, SHP-1) ----------

  async function placeTextAt(world: { x: number; y: number }) {
    try {
      const res = await api.createElement(boardId, { type: 'text', x: world.x, y: world.y });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
      setEditingId(res.element.id); // saisie immédiate (TXT-1 : action « texte » puis double-clic/poser pour saisir)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création du texte impossible.');
    }
  }

  async function placeShapeAt(world: { x: number; y: number }, shape: ShapeKind) {
    try {
      // Taille par défaut laissée au serveur (source de vérité unique SHAPE_DEFAULTS) ;
      // le point cliqué devient le coin haut-gauche stocké.
      const res = await api.createElement(boardId, { type: 'shape', x: world.x, y: world.y, payload: { shape } });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création de la forme impossible.');
    }
  }

  /** IMG-1 : clic sur un résultat → posage au centre du viewport (jitter anti-empilement). */
  async function placeImageHit(hit: ImageHit) {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2 + (Math.random() * 80 - 40), rect.height / 2 + (Math.random() * 60 - 30));
    let w: number | null = null;
    let h: number | null = null;
    if (hit.width && hit.height) {
      const factor = Math.min(1, IMAGE_MAX_SIDE / Math.max(hit.width, hit.height));
      w = Math.round(hit.width * factor);
      h = Math.round(hit.height * factor);
    } else {
      ({ w, h } = IMAGE_FALLBACK);
    }
    try {
      const res = await api.createElement(boardId, {
        type: 'image',
        x: center.x - (w ?? 0) / 2,
        y: center.y - (h ?? 0) / 2,
        w,
        h,
        payload: { url: hit.url, previewUrl: hit.previewUrl, sourcePage: hit.sourcePage, width: hit.width, height: hit.height },
      });
      setElements((list) => [...list, res.element]);
      setSelectedIds(new Set([res.element.id]));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Posage de l’image impossible.');
    }
  }

  /** story-premier-lot-templates (REQ-04/REQ-05 — décision Miro « insert in existing board ») :
   *  template choisi depuis le popover Modèles d'un board OUVERT → éléments INSÉRÉS dans ce board
   *  courant, au centre du viewport visible, en éléments canvas simples libres. POST séquentiels
   *  (LAN interne — pas d'endpoint batch) ; échec réseau = toast nommé existant + realignement,
   *  jamais de pose partielle muette. */
  async function insertTemplateAtViewportCenter(templateId: string) {
    const template = templateElements(templateId);
    if (!template || template.length === 0) return; // vierge/hors lot : rien à insérer ici.
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const center = toWorld(vpRef.current, rect.width / 2, rect.height / 2);
    try {
      for (const element of placeAtCenter(template, center.x, center.y)) {
        const res = await api.createElement(boardId, {
          type: element.type,
          x: element.x,
          y: element.y,
          w: element.w ?? null,
          h: element.h ?? null,
          payload: element.payload,
        });
        setElements((list) => [...list, res.element]); // upsert idempotent côté WS — pas de doublon.
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Insertion du modèle impossible.');
      await refreshElements(); // pose partielle éventuelle : le board realigné montre l'état réel, jamais muet.
    }
  }

  // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------

  function replaceElement(next: BoardElement) {
    setElements((list) => list.map((el) => (el.id === next.id ? next : el)));
  }

  async function patchAndReplace(id: string, patch: Parameters<typeof api.patchElement>[1]) {
    try {
      const res = await api.patchElement(id, patch);
      replaceElement(res.element);
      return true;
    } catch (err) {
      // Refus serveur affiché tel quel (INV-2 : message nommant le poseur) + realignement.
      showToast(err instanceof Error ? err.message : 'Modification refusée.');
      await refreshElements();
      return false;
    }
  }

  /** Supprime un élément côté serveur puis localement ; retourne false sur refus serveur
   *  (toast nommé tel quel + realignement — INV-2). Le booléen alimente la séquence groupe S6
   *  (« premier refus → arrêt ») sans changer le comportement des appelants mono existants. */
  async function deleteAndRemove(id: string): Promise<boolean> {
    try {
      await api.deleteElement(id);
      setElements((list) => list.filter((el) => el.id !== id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      if (editingId === id) setEditingId(null);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression refusée.');
      await refreshElements();
      return false;
    }
  }

  // ---------- S6 : barre d'actions contextuelle — actions mono et groupe (REQ-15/REQ-16) ----------

  /** Exécute une action sur la sélection multiple : planner pur (cibles + toast nommé agrégé des
   *  laissés intacts, calque planGroupDrag) puis séquence « premier refus → arrêt » (politique Q1a,
   *  commitBulkAction). Un refus serveur mid-séquence : toast nommé tel quel (déjà émis par le
   *  mutateur), cibles suivantes jamais tentées, refreshElements() realigne — jamais d'échec muet. */
  async function runBulkAction(action: BulkActionKind, color?: string) {
    if (bulkInFlightRef.current) return; // une seule séquence groupe en vol à la fois
    const plan = planBulkAction(elements, selectedIds, action, pseudo);
    // Sans cible : le toast nommé des verrous laissés intacts part seul — jamais muet, et rien ne
    // viendra l'écraser ensuite (revue ADV-2).
    if (plan.targets.length === 0) {
      if (plan.lockNote) showToast(plan.lockNote);
      return;
    }
    // E03/S1 (REQ-03 / INV-1a) : le lot des cibles est réservé avant la première mutation de la
    // séquence ; sur refus nommé, geste réduit au sous-ensemble accordé ou annulé (REQ-05).
    const decision = await reserveElements(plan.targets);
    if (decision.deniedNote) showToast(decision.deniedNote);
    bulkInFlightRef.current = true;
    try {
      // Sous-ensemble granted du plan « premier refus → arrêt » — la politique E02/S6 reste intacte.
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      const targets = plan.targets.filter((id) => grantedSet.has(id));
      if (targets.length > 0) {
        const result = await commitBulkAction(targets, async (id) => {
          switch (action) {
            case 'color':
              return patchAndReplace(id, { payload: { color } });
            case 'lockSimple':
              return patchAndReplace(id, { lockLevel: 'simple' });
            case 'lockProtected':
              return patchAndReplace(id, { lockLevel: 'protected' });
            case 'unlock':
              return patchAndReplace(id, { lockLevel: 'none' });
            case 'delete':
              return deleteAndRemove(id);
          }
        });
        // Toast nommé des verrous laissés intacts APRÈS la séquence et seulement si aucune cible n'a
        // été refusée (revue ADV-2) : en cas de refus mid-séquence, le toast serveur nommant le poseur
        // reste dans le slot unique — plus important (INV-2), l'intégrité visuelle est realignée par
        // refreshElements() déjà émis par patchAndReplace/deleteAndRemove.
        if (result.ok && plan.lockNote) showToast(plan.lockNote);
      }
    } finally {
      releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
      bulkInFlightRef.current = false;
    }
  }

  /** Commit de la saisie texte ; contenu vide → suppression de l'élément (TXT-1).
   *  E03/S1 (REQ-03 / INV-1a) : le commit MUTÉ l'élément — sa réservation est demandée avant toute
   *  mutation (PATCH comme suppression sur contenu vide), geste annulé sur refus nommé (REQ-05). */
  async function commitText(id: string, content: string) {
    setEditingId((current) => (current === id ? null : current));
    if (!content.trim()) {
      await mutateReserved(id, () => deleteAndRemove(id)); // « saisie vide → rien de fantôme créé »
      return;
    }
    const el = elements.find((e) => e.id === id);
    if (el && el.payload.content === content) return; // inchangé : pas d'appel inutile
    const decision = await reserveElements([id]);
    if (decision.deniedNote) showToast(decision.deniedNote);
    if (decision.kind !== 'proceed') return; // annulé — aucune mutation locale ni émise.
    try { await patchAndReplace(id, { payload: { content } }); } finally { releaseElements([id]); }
  }

  // ---------- Navigation : zoom molette au pointeur (E01 gelé) + pan Espace/bouton central ----------

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !board) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      // deltaMode normalisé (pixels/lignes/pages selon le navigateur — revue F10).
      const pixels = wheelPixelDelta(event.deltaY, event.deltaMode, el.clientHeight || 800);
      vpRef.current = zoomAt(vpRef.current, pointer, vpRef.current.scale * wheelFactor(pixels));
      applyViewport();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board, applyViewport]);

  /** Boîte monde d'un élément pour le marquee (REQ-02) : dimensions stockées si connues,
   *  sinon mesure DOM — offsetWidth/Height sont en unités monde (l'échelle vit sur .world). */
  function elementWorldBox(el: BoardElement): Rect & { id: string } {
    let w = el.w;
    let h = el.h;
    if (w == null || h == null) {
      const node = worldRef.current?.querySelector<HTMLElement>(`[data-element-id="${el.id}"]`);
      w ??= node?.offsetWidth ?? 0;
      h ??= node?.offsetHeight ?? 0;
    }
    return { id: el.id, x: el.x, y: el.y, w: w ?? 0, h: h ?? 0 };
  }

  // ---------- S5 : cadrages du widget zoom bottom-right (REQ-13/REQ-14) — moteur intact (INV-1) ----------

  /** Pas − / + du widget : ×/÷ ce facteur centré sur le centre du viewport visible via `zoomAt`
   *  (bornes MIN/MAX_SCALE par clamp) — décision demandeur 2026-12-10, parité Miro ; les presets
   *  vivent dans le menu %. Aucun calcul de cadrage hors des modules purs testés. */
  const ZOOM_STEP_FACTOR = 1.25;

  /** Centre du viewport visible en coordonnées écran relatives au conteneur (point d'ancrage
   *  des ± et presets : le point monde sous le centre reste au centre — cadrage centré viewport). */
  function viewportCenter(): { x: number; y: number } | null {
    const container = containerRef.current;
    if (!container) return null;
    return { x: container.clientWidth / 2, y: container.clientHeight / 2 };
  }

  /** Preset du menu % (25/50/100/200/400 — REQ-13 gelé) : même cadrage centré sur le viewport. */
  function applyZoomTarget(targetScale: number) {
    const center = viewportCenter();
    if (!center) return;
    vpRef.current = zoomAt(vpRef.current, center, targetScale);
    applyViewport(); // transformation GPU + grille — zoom fluide sans re-layout (REQ-13)
  }

  /** Applique un cadrage pur `fitToBoxes` à partir des boîtes monde données ; liste vide → aucune
   *  action (les entrées du widget sont désactivées dans ce cas — jamais de geste muet, OQ-2). */
  function applyFit(boxes: WorldBox[]) {
    const container = containerRef.current;
    if (!container || boxes.length === 0) return;
    const fitted = fitToBoxes({ width: container.clientWidth, height: container.clientHeight }, boxes);
    if (!fitted) return;
    vpRef.current = fitted;
    applyViewport();
  }

  /** Ajuster-au-contenu (REQ-14) : cadre la boîte englobante de TOUS les éléments, marge incluse. */
  function fitToContent() {
    applyFit(elements.map(elementWorldBox));
  }

  /** Zoom sur la sélection (REQ-14) : union des boîtes des N éléments sélectionnés ; l'entrée du
   *  widget est désactivée sans sélection — la garde ici n'est qu'un ceinturon. */
  function zoomToSelection() {
    applyFit(elements.filter((el) => selectedIds.has(el.id)).map(elementWorldBox));
  }

  /** PAN-1 renégocié (décision demandeur 2026-12-09) : pan au bouton central et à Espace maintenu ;
   *  le drag gauche sur le fond trace désormais le marquee REQ-01.
   *  Complément de parité Miro (2026-12-10, help.miro.com « souris ») : le clic droit + glisser —
   *  geste principal de pan à la souris dans Miro — est ajouté aux gestes existants ; il s'applique
   *  même depuis un élément et le menu contexte navigateur est avalé sur le canvas. */
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;

    // Pan : clic droit (parité Miro), bouton central ou Espace maintenu — moteur PAN-1 inchangé.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && spacePan)) {
      event.preventDefault();
      dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      return;
    }
    if (event.button !== 0) return;

    // Outil armé (Texte/Formes) : le clic pose l'élément et l'outil RESTE armé — geste Miro
    // persistant (REQ-10, renégocie la décision Q3 2026-12-09 « outil consommé au 1er clic »).
    const tool = pendingTool;
    if (tool) {
      if (tool.kind === 'comment') { setCommentDraft(pointerWorld(event)); setOpenThreadId(null); setPendingTool(null); return; }
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return; // pas de marquee au clic de posage
    }

    // REQ-01 : marque la box de sélection ; aucun effet avant le seuil anti-clic parasite.
    const world = pointerWorld(event);
    marqueeRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startWX: world.x,
      startWY: world.y,
      moved: false,
    };
    setMarqueeRect(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    // E03/S2 (REQ-10a) : le pointeur monde est émis AVANT les branches pan/marquee — coalescé en rAF,
    // gated par la garde delta pure ; il porte aussi pendant un drag d'élément (capture, bulle intacte).
    emitCursorPoint(event);

    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      vpRef.current = pan(vpRef.current, event.clientX - drag.lastX, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      applyViewport();
      return;
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    const movedPx = Math.abs(event.clientX - marquee.startClientX) + Math.abs(event.clientY - marquee.startClientY);
    if (movedPx > MARQUEE_THRESHOLD_PX) marquee.moved = true;
    if (marquee.moved) {
      // Rectangle tracé en coordonnées monde — il suit zoom/pan comme les éléments.
      setMarqueeRect(normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event)));
    }
  }

  /** Relâcher fond : pan terminé ; marquee capturé (REQ-02) ou clic simple = vidage. */
  function onBackgroundEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }

    const marquee = marqueeRef.current;
    if (!marquee || marquee.pointerId !== event.pointerId) return;
    marqueeRef.current = null;
    setMarqueeRect(null);

    if (!marquee.moved) {
      setSelectedIds(new Set()); // clic sur le fond sans glisser = désélection (E02 préservé)
      return;
    }
    const rect = normalizeRect({ x: marquee.startWX, y: marquee.startWY }, pointerWorld(event));
    // Parité Miro : la box remplace la sélection ; « Maj+clic » reste le geste d'ajout unitaire (REQ-03).
    setSelectedIds(captureIds(elements.map(elementWorldBox), rect));
  }

  /** Geste fond interrompu (perte de focus, geste système, perte de capture pointeur — branché
   *  aussi sur lostpointercapture ; no-op après un relâcher normal) : rien n'est capturé ni pan négligé.
   *  Sans ce câblage un drag/marquee collait après une perte de capture sans pointercancel (menu
   *  contextuel…) — revue ADV-12/EDGE-8. */
  function onBackgroundCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
    if (marqueeRef.current?.pointerId === event.pointerId) {
      marqueeRef.current = null;
      setMarqueeRect(null);
    }
  }

  // Double-clic sur le fond : geste Miro « texte ici » direct.
  function onDoubleClickBackground(event: React.MouseEvent<HTMLDivElement>) {
    if (pendingTool || spacePan) return; // Espace maintenu = pan, jamais un texte fantôme créé au double-clic (revue EDGE-6)
    void placeTextAt(pointerWorld(event));
  }

  // ---------- Drag groupé des éléments (REQ-04, ELN-1) — coordonnées monde exactes ----------

  function onElementPointerDown(event: React.PointerEvent<HTMLDivElement>, el: BoardElement) {
    // Pan prioritaire SUR ÉLÉMENT : le pan doit rester possible depuis n'importe où (clic droit,
    // bouton central ou Espace maintenu) — l'évènement doit remonter au conteneur sans être avalé
    // (revue ADV-2/EDGE-1 ; « cliquer-glisser
    // n'importe où » — manual-tests PAN-1). Sans cette garde, Espace+drag sur un bloc le déplaceait
    // et le persistait au lieu de panner.
    if (event.button === 2 || event.button === 1 || (event.button === 0 && spacePan)) return;
    event.stopPropagation(); // jamais de pan/marquee déclenchés depuis un élément
    if (!event.isPrimary || event.button !== 0) return;

    // Outil armé : clic sur un élément = posage quand même ; l'outil armé prime toujours sur la
    // bascule Maj+clic, y compris avec Maj maintenue. S4 (REQ-10) : l'outil n'est PLUS consommé au
    // posage — il reste actif jusqu'à Échap ou retour Sélection (renégociation de la décision Q3
    // 2026-12-09 « l'outil est consommé », geste Miro persistant).
    const tool = pendingTool;
    if (tool) {
      // E03/S3 : l'outil Commentaire armé prime aussi SUR un élément — le composeur s'ouvre à la
      // position monde du clic, comme le posage texte/forme depuis un bloc.
      if (tool.kind === 'comment') { setCommentDraft(pointerWorld(event)); setOpenThreadId(null); setPendingTool(null); return; }
      if (tool.kind === 'text') void placeTextAt(pointerWorld(event));
      else void placeShapeAt(pointerWorld(event), tool.shape);
      return;
    }

    // En cours de saisie : le caret doit vivre sans drag — et un Maj+clic dans la zone texte ne
    // doit pas retirer l'élément édité de la sélection (revue ADV-4/EDGE-2).
    if (editingId === el.id) return;

    // REQ-03 : Maj+clic bascule l'appartenance à la sélection, sans jamais démarrer de drag.
    if (event.shiftKey) {
      setSelectedIds((prev) => toggleId(prev, el.id));
      return;
    }

    // Clic simple sur un élément hors sélection : elle le remplace ; déjà sélectionné :
    // l'ensemble est conservé pour que le drag groupé porte tout (REQ-04).
    const idsToMove = selectedIds.has(el.id) ? Array.from(selectedIds) : [el.id];
    if (!selectedIds.has(el.id)) setSelectedIds(new Set(idsToMove));

    // LCK-1 + INV-2 (matrice) : verrou = geste refusé AVEC message nommant le poseur,
    // jamais un échec silencieux ; la sélection reste autorisée.
    if (el.lockLevel !== 'none') {
      const owner = el.lockedBy ?? '—';
      showToast(
        el.lockLevel === 'protected'
          ? `Élément verrouillé (protégé) par ${owner}.`
          : `Verrou simple posé par ${owner} — lève-le pour déplacer ou éditer.`,
      );
      return;
    }

    // Drag groupé : partition déverrouillés/verrous + toast nommé agrégé dans le pur planGroupDrag()
    // (décision demandeur 2026-12-08 ; testable hors DOM — revue VG-3). Positions de départ rondies
    // ici : « positions monde entières » tenue même après un posage à coordonnées flottantes
    // (REQ-04, revue ADV-7/EDGE-11).
    const plan = planGroupDrag(elements, new Set(idsToMove));
    if (plan.moving.length === 0) return;

    const world = pointerWorld(event);
    event.currentTarget.setPointerCapture(event.pointerId);

    // E03/S1 (REQ-03 / INV-1a) : le lot des éléments déverrouillés du geste est réservé AVANT toute
    // mutation — les moves locaux ne démarrent que sur accord. Refus : geste réduit au sous-ensemble
    // accordé ou annulé, toast nommé émis ici via deniedNote (REQ-05), jamais d'échec muet.
    const pending = { pointerId: event.pointerId, world };
    pendingGestureRef.current = pending;
    void reserveElements(plan.moving.map((entry) => entry.id)).then((decision) => {
      if (pendingGestureRef.current !== pending) {
        // Geste clos avant la réponse (up/cancel/Échap) : rien ne démarre, le peu accordé est libéré.
        releaseElements(decision.kind === 'proceed' ? decision.grantedIds : []);
        return;
      }
      if (decision.deniedNote) showToast(decision.deniedNote);
      pendingGestureRef.current = null;
      const grantedSet = new Set(decision.kind === 'proceed' ? decision.grantedIds : []);
      const entries = plan.moving.filter((entry) => grantedSet.has(entry.id));
      if (entries.length === 0 || decision.kind !== 'proceed') return; // annulé — toast nommé déjà parti.
      wsLastSentRef.current = new Map();
      wsStartedRef.current = false;
      groupDragRef.current = { pointerId: pending.pointerId, startWX: pending.world.x, startWY: pending.world.y, entries, lastDx: 0, lastDy: 0, lockNote: plan.lockNote, warned: false };
    });
  }

  /** REQ-25 (v1) — Tab-sur-élément-canvas = sélection de cet élément seul.
   *  `:focus-visible` tranche clavier vs souris : un clic (même Maj+clic bascule, même drag d'un
   *  ensemble déjà sélectionné) ne doit JAMAIS remplacer la sélection par l'élément cliqué —
   *  seuls les foyers au clavier (Tab) déclenchent la sélection. L'édition et l'outil armé ne sont
   *  ni ouverts ni consommés par le focus lui-même. */
  function onElementFocusSelect(event: React.FocusEvent<HTMLDivElement>, el: BoardElement) {
    try {
      if (!event.currentTarget.matches(':focus-visible')) return; // foyer souris : sélection intacte (REQ-03/REQ-04)
    } catch {
      /* Navigateur sans selector :focus-visible — repli : le focus clavier sélectionne quand même. */
    }
    setSelectedIds(new Set([el.id]));
  }

  function onElementPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    // Décalage unique arrondi une fois : toutes les positions monde restent entières et alignées.
    const world = pointerWorld(event);
    const dx = Math.round(world.x - drag.startWX);
    const dy = Math.round(world.y - drag.startWY);
    if (dx === drag.lastDx && dy === drag.lastDy) return; // delta arrondi inchangé : aucun re-render utile (revue ADV-12)
    drag.lastDx = dx; // source fiable au relâcher (F4)
    drag.lastDy = dy;
    if (!drag.warned && drag.lockNote !== null && (dx !== 0 || dy !== 0)) {
      showToast(drag.lockNote); // premier mouvement confirmé : le toast nommé des verrous part ici
      drag.warned = true;
    }
    setElements((list) =>
      list.map((el) => {
        const entry = drag.entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX + dx, y: entry.startY + dy } : el;
      }),
    );

    // E03/S1 (REQ-07a) : chaque frame animée AVEC mouvement émet son delta depuis l'envoi précédent —
    // une frame sans movement n'émet rien. La persistance, elle, passe exclusivement par les PATCH.
    const next = drag.entries.map((entry) => ({ id: entry.id, x: entry.startX + dx, y: entry.startY + dy }));
    const moves = diffPositions(wsLastSentRef.current, next);
    if (moves.length > 0) {
      sendWs(wsStartedRef.current ? 'drag.move' : 'drag.start', { moves });
      wsStartedRef.current = true;
      wsLastSentRef.current = snapshotPositions(next);
    }
  }

  /** Remet les éléments donnés à leurs positions de départ (rollback local, jamais réseau-dépendant — F3).
   *  Reçoit également la queue d'entrées non persistées après un échec de commit (revue ADV-1). */
  function restoreElements(entries: ReadonlyArray<DragEntry>) {
    setElements((list) =>
      list.map((el) => {
        const entry = entries.find((candidate) => candidate.id === el.id);
        return entry ? { ...el, x: entry.startX, y: entry.startY } : el;
      }),
    );
  }

  async function onElementPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    // Geste clos pendant la réservation en vol : il ne démarrera pas (l'asynchrone libère ce qu'il
    // aura accordé) — sans ce garde, un relâcher rapide laisserait une réservation pendante.
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null;
      return;
    }
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    // Persisté seulement si réellement déplacé ; décalage final pris dans la ref,
    // pas dans l'état React (F4).
    // Contrat E03/S1 : le geste se termine sur la socket AVANT le commit REST — les receveurs
    // effacent leur prévisualisation, puis la vérité serveur arrive par resource.changed par PATCH.
    // Émis AVANT la garde zéro-delta aussi : un drag parti et revenu à l'origine a émis des frames
    // qui méritent leur fin — sans elle les receveurs pendent jusqu'à l'expiration 3 s (REQ-08b).
    if (wsStartedRef.current) {
      const finalMoves = drag.entries.map((entry) => ({ id: entry.id, x: entry.startX + drag.lastDx, y: entry.startY + drag.lastDy }));
      sendWs('drag.end', { moves: finalMoves });
    }
    wsStartedRef.current = false;

    if (drag.lastDx === 0 && drag.lastDy === 0) {
      restoreElements(drag.entries);
      releaseElements(drag.entries.map((entry) => entry.id));
      return;
    }
    // Un patch par élément réellement déplacé (le serveur n'expose pas de patch groupé) ; politique
    // « premier refus → arrêt » testable hors DOM via le pur commitGroupDrag() (revue VG-2).
    // Persistance partielle assumée en cas d'échec intermédiaire — décision demandeur 2026-12-09 (Q1a) :
    // les éléments déjà patchés gardent leur nouvelle position, refreshElements() realigne l'affichage.
    try {
      const result = await commitGroupDrag(drag.entries, drag.lastDx, drag.lastDy, (id, position) => patchAndReplace(id, position));
      if (!result.ok) {
        // Repli ELN-1/F3 hors ligne : tout élément JAMAIS parvenu au serveur reprend visuellement sa
        // position de départ — refreshElements() ne peut pas realigner sans réseau ; sans ce repli local
        // l'écran afficherait des positions non persistées jusqu'au rechargement (revue ADV-1/EDGE-10/VG-5).
        restoreElements(drag.entries.slice(result.persisted));
      }
    } finally {
      // Libération après commit : la réservation tient pendant toute la persistance, puis tombe.
      releaseElements(drag.entries.map((entry) => entry.id));
      wsLastSentRef.current = new Map();
    }
  }

  /** Pointer annulé en plein drag groupé (perte de focus, geste système — F4). */
  function onElementPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (pendingGestureRef.current && pendingGestureRef.current.pointerId === event.pointerId) {
      pendingGestureRef.current = null; // réservation en vol : l'asynchrone libère ce qu'il accordera.
      return;
    }
    const drag = groupDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    groupDragRef.current = null;
    restoreElements(drag.entries);
    releaseElements(drag.entries.map((entry) => entry.id));
  }

  // ---------- E03/S3 : composeur d'épingle, réponses et suppression (REQ-13..REQ-18) ----------

  /** Fil ouvert dérivé — disparaît seul si le fil est parti par resync. */
  const openThread = threads.find((candidate) => candidate.id === openThreadId) ?? null;

  // Échap et clic sur l'épingle referment composeur/popover ; la capture passe AVANT la cascade
  // clavier du board (pattern NotificationBell). Fermer sans publier jette le brouillon — geste
  // explicite de l'auteur, pas une perte silencieuse.
  useEffect(() => {
    if (!commentDraft && !openThreadId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setCommentDraft(null);
        setOpenThreadId(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [commentDraft, openThreadId]);

  /** Publication du composeur — échec nommé conservé : brouillon intact, toast affiché. */
  async function publishCommentDraft(): Promise<void> {
    if (!commentDraft) return;
    const body = commentDraftBody.trim();
    if (!body) return; // refus client du vide ; le serveur nomme de même (REQ-13a).
    try {
      const res = await api.createComment(boardId, { body, x: commentDraft.x, y: commentDraft.y });
      // L'expéditeur est EXCLU du broadcast serveur : son épingle vient de la réponse de création.
      setThreads((prev) => upsertThread(prev, res.thread));
      if (res.ignoredMentions?.length) showToast(`Mentions ignorées — pseudos inconnus : ${res.ignoredMentions.join(', ')}.`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Commentaire non publié.');
      return;
    }
    setCommentDraft(null);
    setCommentDraftBody('');
  }

  /** Réponse d'un fil ouvert — la position monde est héritée de la racine côté serveur (REQ-14a). */
  async function publishReply(): Promise<void> {
    if (!openThread) return;
    const body = replyBody.trim();
    if (!body) return;
    try {
      const res = await api.createComment(boardId, { body, parentId: openThread.id });
      // Le fil COMPLET revient (REQ-18a « racine et fils ») : la réponse s'affiche sans rechargement.
      setThreads((prev) => upsertThread(prev, res.thread));
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Réponse non publiée.');
      return;
    }
    setReplyBody('');
  }

  /** Suppression d'un fil — refus nommé du tiers affiché tel quel (« Seul l'auteur… », REQ-18b). */
  async function deleteThread(rootId: string): Promise<void> {
    try {
      await api.deleteComment(rootId);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Suppression refusée.');
      return;
    }
    // Expéditeur exclu du broadcast serveur : le retrait local applique la même vérité.
    setThreads((prev) => removeComment(prev, rootId));
    setOpenThreadId(null);
  }

  // ---------- Raccourcis clavier ----------

  useEffect(() => {
    if (!board) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = Boolean(target && ['INPUT', 'TEXTAREA'].includes(target.tagName));
      const action = boardKeyAction({ key: event.key, ctrlOrMeta: event.ctrlKey || event.metaKey, inField, selectionSize: selectedIds.size, alt: event.altKey });
      // REQ-11 — V/T/R/O/D arment l'outil (hors zone de saisie et sans modificateur : gardes dans le pur).
      if (action && typeof action === 'object') {
        setPendingTool(pendingToolFromArm(action.arm));
        return;
      }
      if (action === 'clear-selection') {
        // Priorités Échap (REQ-06 « sans panneau à fermer », revue ADV-8/EDGE-4) :
        // 1) un geste actif est annulé d'abord — ni capture au relâcher, ni PATCH persisté ;
        if (pendingGestureRef.current) {
          pendingGestureRef.current = null; // E03/S1 : réservation en vol annulée par Échap aussi.
          return;
        }
        if (groupDragRef.current) {
          restoreElements(groupDragRef.current.entries);
          groupDragRef.current = null;
          return;
        }
        if (marqueeRef.current) {
          marqueeRef.current = null;
          setMarqueeRect(null);
          return;
        }
        // 2) UNE couche par appui, en ordre décroissant Miro (REQ-10/REQ-11 ; precedent revue
        // quick S3 « Échap ferme une couche par appui ») : outil armé désarmé d'abord, puis le
        // panneau image — la sélection n'est jamais touchée tant qu'une couche se referme.
        if (pendingTool) {
          setPendingTool(null);
          return;
        }
        if (imagePanelOpen) {
          setImagePanelOpen(false);
          return;
        }
        // 3) rien à annuler ni à fermer : la sélection se vide.
        setSelectedIds(new Set());
        return;
      }
      if (action === 'delete-selection') {
        // Never « pas de suppression groupée au clavier » (revue VG-1) : boardKeyAction ne renvoie
        // cette action que pour EXACTEMENT un élément — la garde vit dans le pur, plus inline ici.
        const [onlyId] = Array.from(selectedIds);
        // E03/S1 (REQ-03 / INV-1a) : Suppr MUTÉ l'élément comme barDelete — même garde protégé-autrui,
        // même mutation réservée (refus nommé → geste annulé, jamais d'échec muet).
        const target = elements.find((candidate) => candidate.id === onlyId);
        if (!(target && target.lockLevel === 'protected' && target.lockedBy !== pseudo)) {
          void mutateReserved(onlyId, () => deleteAndRemove(onlyId));
        }
      }
      if (action === 'select-all') {
        event.preventDefault();
        setSelectedIds(selectAllIds(elements)); // REQ-05 : tout, verrous compris (revue VG-4 — la pure reçoit les éléments)
      }
      // Pan Espace : jamais depuis un contrôle focusable — l'activation clavier native d'un bouton
      // (Tab → Espace) doit survivre (plancher accessibilité EXPERIENCE.md, revue ADV-6/EDGE-5) ;
      // ni avec Ctrl/Meta/Alt maintenus (raccourcis système type Ctrl+Space préservés).
      const onControl = Boolean(target?.closest('button, a[href], select, input, textarea, [contenteditable="true"], [role="button"]'));
      if (!onControl && !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Space') {
        setSpacePan(true); // Espace maintenu arme le pan (drag gauche fond = marquee)
        event.preventDefault(); // pas de défilement page pendant que le pan est armé
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false); // pan Espace rendu inactif au relâcher
    };
    const onBlurWindow = () => setSpacePan(false); // Alt+Tab / raccourci OS peuvent perdre le keyup Espace — l'arme de pan ne doit jamais rester collée (revue ADV-4/EDGE-1)
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurWindow);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurWindow);
    };
  });

  // ---------- Rendus de garde (S9 : écrans re-chartés — le report « boutons texte jusqu'à S9 »
  // de S3 est tenu ; jamais de vue bloquée, revue F4 d'E01 préservée) ----------

  if (missing) {
    return (
      /* REQ-24 (BRD-2) : carte propre re-chartée DESIGN.md — plus de bouton texte fléché,
         un seul CTA charbon {components.button-primary-charcoal}. */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="guard-message">Tableau introuvable.</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      /* Erreur de chargement non-404 : même traitement re-charté que la carte 404 (report S3). */
      <div className="screen centered">
        <div className="card guard-card">
          <p className="error">Impossible de charger le board : {loadError}</p>
          <button type="button" className="primary" onClick={onBack}>Retour à mes boards</button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      /* REQ-22 (S9) : silhouettes sunken du chrome (pilule top-left, rail gauche, zoom bottom-right)
         à la place de la carte « Chargement du board… » — jamais de spinner seul. L'annonce
         lecteurs d'écran reste en sr-only ; rien n'est bloquant, le réseau lent se voit ressembler
         au chrome lui-même. */
      <div className="board-loading-skeleton" aria-busy="true">
        <span className="skeleton skeleton-pill-top" aria-hidden="true" />
        <span className="skeleton skeleton-rail-left" aria-hidden="true" />
        <span className="skeleton skeleton-zoom-right" aria-hidden="true" />
        <span className="sr-only" role="status">Chargement du board…</span>
      </div>
    );
  }

  // ---------- S6 : barre d'actions contextuelle ancrée près de la sélection (REQ-15/REQ-16) ----------
  const selectedElements = elements.filter((el) => selectedIds.has(el.id));
  const singleSelected = selectedElements.length === 1 ? selectedElements[0] : null;

  /** Callbacks mono/groupe de la barre : le groupe passe par le planner pur + séquence « premier
   *  refus → arrêt » ; le mono conserve exactement les mutateurs E02 (toast nommé, realignement). */
  // E03/S1 (REQ-03 / INV-1a) : chaque action mono passe par la mutation réservée — l'élément est
  // accordé avant sa première mutation ; refus nommé → geste annulé, jamais d'échec muet.
  const barColor = (color: string) => {
    if (singleSelected && singleSelected.lockLevel === 'none') void mutateReserved(singleSelected.id, () => patchAndReplace(singleSelected.id, { payload: { color } }));
    else if (!singleSelected) void runBulkAction('color', color);
  };
  const barLock = (level: 'simple' | 'protected') => {
    if (singleSelected && singleSelected.lockLevel === 'none') void mutateReserved(singleSelected.id, () => patchAndReplace(singleSelected.id, { lockLevel: level }));
    else if (!singleSelected) void runBulkAction(level === 'simple' ? 'lockSimple' : 'lockProtected');
  };
  const barUnlock = () => {
    if (singleSelected) void mutateReserved(singleSelected.id, () => patchAndReplace(singleSelected.id, { lockLevel: 'none' }));
    else void runBulkAction('unlock');
  };
  const barDelete = () => {
    if (singleSelected && !(singleSelected.lockLevel === 'protected' && singleSelected.lockedBy !== pseudo)) {
      void mutateReserved(singleSelected.id, () => deleteAndRemove(singleSelected.id));
    } else if (!singleSelected) {
      void runBulkAction('delete');
    }
  };

  return (
    <div className="canvas-page">
      {/* S3 : chrome flottant — pilule titre top-left posée au-dessus du canvas plein cadre.
          « ← Mes boards » a quitté le chrome (REQ-05 ; les écrans de garde ont été re-chartés en S9).
          S4 : la barre plate E02 qui flottait à côté est remplacée par la tool-rail gauche. */}
      <header className="board-chrome">
        <div className="pill-floating board-pill">
          {/* ☰ conservé tel quel depuis S2 — navigation arrière Miro-like (REQ-03/REQ-04). */}
          <button
            type="button"
            data-board-pill
            aria-label="Ouvrir la navigation"
            aria-expanded={navDrawerOpen}
            // focus() explicite : restitution fiable du déclencheur même au clic souris Safari/Firefox mac ;
            // le drawer modal prend la main — les couches chrome (édition/menu) se referment (revue quick S3).
            onClick={(e) => { e.currentTarget.focus(); setTitleEditing(false); setBoardMenuOpen(false); setNavDrawerOpen(true); }}
          >
            ☰
          </button>

          {/* Nom éditable inline dans la pilule même (REQ-06) : clic → input prérempli, Entrée valide,
              Échap annule sans appel réseau. */}
          {titleEditing ? (
            <input
              className="board-title-input"
              data-board-pill
              value={titleDraft}
              autoFocus
              aria-label="Nom du board"
              // Borné comme le serveur (MAX_BOARD_NAME_LENGTH) : au-delà, un 400 fermerait l'input en
              // détruisant le brouillon — la saisie s'arrête à la limite (le serveur reste la source de vérité).
              maxLength={200}
              ref={(node) => node?.select()} // renommage Miro-like : tout le nom sélectionné d'emblée.
              onChange={(event) => setTitleDraft(event.target.value)}
              onKeyDown={(event) => {
                // isComposing : Entrée de confirmation IME ne soumet pas un texte incomplet (revue quick S3).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void commitTitleEdit();
                }
              }}
            />
          ) : (
            <button ref={titleButtonRef} type="button" className="board-title" data-board-pill title="Renommer le board" onClick={startTitleEdit}>
              {board.name}
            </button>
          )}

          {/* Badge décoratif non cliquable (DESIGN.md pill-floating) — statique en v1. */}
          <span className="board-badge">Interne</span>

          {/* Menu contexte tableau ⋮ (REQ-08) : Renommer actif ; Préférences/Historique grisées
              « bientôt » jusqu'au thème sombre (backlog) et à E04 — inertes. */}
          <button
            type="button"
            data-board-pill
            ref={boardMenuTriggerRef}
            aria-label="Options du tableau"
            // Disclosure simple, pas de menu ARIA aux flèches : aria-haspopup retiré (revue quick S3,
            // même sort que le retrait fait sur NavDrawer — revue S2 finding 4).
            aria-expanded={boardMenuOpen}
            onClick={(e) => { e.currentTarget.focus(); setBoardMenuOpen((open) => !open); }}
          >
            ⋮
          </button>

          {boardMenuOpen && (
            <>
              {/* Couche clic-hors transparent : tout clic en dehors referme le menu. */}
              <div className="board-menu-scrim" aria-hidden="true" onClick={() => closeBoardMenu()} />
              <div className="pill-floating board-menu" role="group" aria-label="Options du tableau">
                <button type="button" data-board-pill onClick={startTitleEdit}>Renommer</button>
                <button type="button" data-board-pill disabled title="Bientôt — thème clair/sombre">Préférences <span className="muted">bientôt</span></button>
                {/* Pas de code d'épopée dans le `title` : vocabulaire utilisateur uniquement, même sort
                  que les infobulles « Bientôt — … » de la tool-rail S4 (revue quick S3/S4). */}
              <button type="button" data-board-pill disabled title="Bientôt — annuler/rétablir">Historique <span className="muted">bientôt</span></button>
              </div>
            </>
          )}
        </div>

        {/* E03/S3 (REQ-17b) : cloche de notifications in-app côté droit du chrome — badge compteur
            des non-lus, popover « {pseudo} vous a mentionné » + « Tout marquer comme lu » (Miro). */}
        <NotificationBell />

        {/* S5 : le label muet « Zoom % » quitte le header — DESIGN.md L178 proscrit le texte non
            contrôlable ; l'annonce aria-live du pourcentage vit désormais sur le widget bottom-right. */}
      </header>

      {/* S4 (REQ-09..REQ-12) : tool-rail gauche flottante segmentée — remplace la barre plate E02.
          Outils persistants + raccourcis V/T/R/O/D ; entrées réservées grisées « bientôt ». */}
      <ToolRail
        activeTool={pendingTool ? (pendingTool.kind === 'comment' ? 'comment' : pendingTool.kind === 'text' ? 'text' : pendingTool.shape) : 'select'}
        imagePanelOpen={imagePanelOpen}
        onArm={(tool) => setPendingTool(pendingToolFromArm(tool))}
        onToggleImage={() => setImagePanelOpen((open) => !open)}
        onNotify={(message) => showToast(message)}
        onInsertTemplate={(templateId) => void insertTemplateAtViewportCenter(templateId)}
      />

      {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
          (vpRef, selectedIds, éléments) ; aucun geste gelé n'est retouché (INV-1). */}
      <ZoomWidget
        zoomPercent={zoomPercent}
        hasElements={elements.length > 0}
        hasSelection={selectedIds.size > 0}
        onZoomOut={() => applyZoomTarget(vpRef.current.scale / ZOOM_STEP_FACTOR)}
        onZoomIn={() => applyZoomTarget(vpRef.current.scale * ZOOM_STEP_FACTOR)}
        onPreset={applyZoomTarget}
        onFitContent={fitToContent}
        onZoomToSelection={zoomToSelection}
      />

      {toast && (
        <div className="toast error" role="status">
          {toast}
        </div>
      )}

      <div className="canvas-area">
        {/* S6 (REQ-15/REQ-16) : le signal visuel de la multi-sélection est porté par la barre groupée
            elle-même ; l'annonce lecteurs d'écran (revue ADV-11 — région permanente dans le DOM) survit
            ici en sr-only, vide sous 2 éléments. */}
        {/* Région aria-live montée en PERMANENCE : les lecteurs d'écran annoncent fiablement les
            changements d'une live region déjà présente dans le DOM, pas son insertion brutale au
            moment même où la multi-sélection naît (revue ADV-11). Vide + masquée sous 2 éléments. */}
        <div className="sr-only" role="status" aria-live="polite">
          {selectedIds.size >= 2 ? `${selectedIds.size} éléments sélectionnés` : ''}
        </div>
        <div
          ref={containerRef}
          className={`canvas-container${dragging ? ' dragging' : ''}${pendingTool ? ' placing' : ''}${spacePan && !dragging ? ' pan-ready' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onBackgroundEnd}
          onPointerCancel={onBackgroundCancel}
          onLostPointerCapture={onBackgroundCancel}
          onDoubleClick={onDoubleClickBackground}
          // Complément de parité Miro : le clic droit est un geste de pan, pas d'ouverture du menu
          // contexte navigateur (v1 n'a pas de menu contexte propre — silence sur le canvas).
          onContextMenu={(event) => event.preventDefault()}
        >
          <div ref={worldRef} className="world">
            {elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                selected={selectedIds.has(el.id)}
                editing={el.id === editingId}
                reservedPseudo={reservedBy[el.id] ?? null}
                onFocusSelect={(event) => onElementFocusSelect(event, el)}
                onPointerDown={(event) => onElementPointerDown(event, el)}
                onPointerMove={onElementPointerMove}
                onPointerUp={onElementPointerUp}
                onPointerCancel={onElementPointerCancel}
                onLostPointerCapture={onElementPointerCancel}
                onStartEdit={() => {
                  // Saisie directe : double-clic sur un texte libre (LCK-1 bloque sinon — refus nommé).
                  if (el.lockLevel === 'none') setEditingId(el.id);
                  else {
                    const owner = el.lockedBy ?? '—';
                    showToast(
                      el.lockLevel === 'protected'
                        ? `Élément verrouillé (protégé) par ${owner}.`
                        : `Verrou simple posé par ${owner} — lève-le pour éditer.`,
                    );
                  }
                }}
                commitText={(content) => void commitText(el.id, content)}
              />
            ))}
            {/* E03/S1 (REQ-07 / REQ-08a) : silhouettes des prévisualisations de drag d'autres
                éditeurs — calque éphémère hors `elements` ; effacé par drag.end.remote, le
                resource.changed correspondant ou l'expiration orpheline à 3 s. */}
            {previewMoves.map((move) => {
              const el = elements.find((candidate) => candidate.id === move.id);
              return (
                <div
                  key={`drag-preview-${move.id}`}
                  className="drag-preview"
                  aria-hidden="true"
                  style={{ left: move.x, top: move.y, width: el?.w ?? undefined, height: el?.h ?? undefined }}
                />
              );
            })}
            {marqueeRect && (
              // REQ-01 : box de sélection tracée en coordonnées monde (décision 2026-12-09).
              <div
                className="marquee"
                style={{
                  left: marqueeRect.x,
                  top: marqueeRect.y,
                  width: marqueeRect.w,
                  height: marqueeRect.h,
                  // Épaisseur d'écran ~constante malgré le scale du .world (revue ADV-10/ZOM-1 :
                  // 1px monde ≈ invisible à 25 %, gonflé à 4px à 400 %).
                  borderWidth: `${1.5 / vpRef.current.scale}px`,
                }}
              />
            )}
            {/* E03/S2 (REQ-10c/REQ-11) : curseurs des autres éditeurs — calque monde éphémère, glyph
                flèche couleur d'avatar + pastille pseudo nommée ; expiré à 5 s sans rafraîchissement ou
                immédiatement au retrait de la ligne serveur. A ne se voit jamais lui-même (exclusion socket). */}
            {/* Position peinte DIRECTEMENT en transform par la boucle rAF (revue fluide) — le style inline
                initial pose le curseur sur sa cible au montage, sans glissade depuis l'origine. */}
            {remoteCursors.map((peer) => {
              const avatar = cursorColorFor(peer.colorIndex);
              const target = cursorsRef.current.get(peer.userId)?.row;
              return (
                <div
                  key={`cursor-${peer.userId}`}
                  ref={(node) => registerCursorNode(peer.userId, node)}
                  className="remote-cursor"
                  aria-hidden="true"
                  style={{ transform: target ? `translate(${target.x}px, ${target.y}px)` : undefined, '--cursor-color': avatar, '--cursor-label-color': cursorLabelForeground(avatar) } as React.CSSProperties}
                >
                  {/* Calque d'échelle inverse isolé : la translation animée (parent) reste en unités monde ;
                      glyph + pastille gardent une taille d'écran constante via --cursor-inv-scale. */}
                  <div className="remote-cursor-visual">
                    <svg width="18" height="20" viewBox="0 0 15 17" className="remote-cursor-glyph">
                      <path
                        d="M1.4 0.9 L1.4 13.6 L4.7 10.7 L6.9 16.2 L9.4 15.1 L7.2 9.8 L11.6 9.4 Z"
                        fill="var(--cursor-color)"
                        stroke="#1A1B1E"
                        strokeWidth="1.1"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="remote-cursor-label">{peer.pseudo}</span>
                  </div>
                </div>
              );
            })}
            {/* E03/S3 : épingles Commentaire en coordonnées monde — calque DOM comme les curseurs S2,
                taille d'écran constante via l'échelle inverse --cursor-inv-scale. Le clic ouvre le fil.
                Les gestes canvas ne traversent pas (stopPropagation sur chaque couche). */}
            {threads.map((thread) => (
              <div key={`comment-${thread.id}`} className="comment-anchor" style={{ left: thread.x, top: thread.y }}>
                <button
                  type="button"
                  data-comment-pin
                  aria-label={`Commentaire de ${thread.authorPseudo}${thread.replies.length > 0 ? ` — ${thread.replies.length} réponse${thread.replies.length > 1 ? 's' : ''}` : ''}`}
                  className={`comment-pin${openThreadId === thread.id ? ' open' : ''}`}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => { setOpenThreadId(openThreadId === thread.id ? null : thread.id); setReplyBody(''); }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 6 a2 2 0 0 1 2 -2 H18 a2 2 0 0 1 2 2 V14 a2 2 0 0 1 -2 2 H9 L5.5 19.5 A0.8 0.8 0 0 1 4 19 Z" />
                  </svg>
                  {thread.replies.length > 0 && <span className="comment-pin-count">{thread.replies.length}</span>}
                </button>
              </div>
            ))}

            {/* Composeur d'épingle ancré sur la position monde du clic (outil rail armé). */}
            {commentDraft && (
              <div className="comment-anchor" style={{ left: commentDraft.x, top: commentDraft.y }} data-comment-popover>
                <div
                  className="pill-floating comment-composer"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                >
                  <textarea
                    autoFocus
                    aria-label="Nouveau commentaire"
                    placeholder="Commenter… (@pseudo pour mentionner)"
                    maxLength={2001} // 1 de trop = le refus nommé du serveur se déclenche jamais sans le voir.
                    value={commentDraftBody}
                    onChange={(event) => setCommentDraftBody(event.currentTarget.value)}
                  />
                  <div className="comment-composer-actions">
                    <button type="button" data-board-pill disabled={!commentDraftBody.trim()} onClick={() => void publishCommentDraft()}>Publier</button>
                    <button type="button" data-board-pill onClick={() => { setCommentDraft(null); setCommentDraftBody(''); }}>Annuler</button>
                  </div>
                </div>
              </div>
            )}

            {/* Popover du fil ouvert : réponses, composer de réponse, suppression (auteur/propriétaire). */}
            {openThread && (
              <div className="comment-anchor" style={{ left: openThread.x + 28, top: openThread.y }} data-comment-popover>
                <div
                  className="pill-floating comment-thread"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                >
                  <p className="comment-entry">
                    <strong>{openThread.authorPseudo}</strong> {openThread.body}
                  </p>
                  {openThread.replies.map((reply) => (
                    <p key={reply.id} className="comment-entry comment-reply">
                      <strong>{reply.authorPseudo}</strong> {reply.body}
                    </p>
                  ))}
                  {/* Suppression visible de tous : le serveur nomme le refus d'un tiers (REQ-18b,
                      comportement Miro) — jamais de fausse permission côté client. */}
                  <button type="button" data-board-pill className="comment-delete" onClick={() => void deleteThread(openThread.id)}>Supprimer</button>
                  <div className="comment-composer-actions">
                    <input
                      aria-label="Répondre"
                      placeholder="Répondre…"
                      maxLength={2001}
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.currentTarget.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); void publishReply(); }
                      }}
                    />
                    <button type="button" data-board-pill disabled={!replyBody.trim()} onClick={() => void publishReply()}>Répondre</button>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection — montée dans
              .canvas-container pour des coordonnées 1:1 avec la projection écran ; les gestes canvas
              ne traversent pas la barre (stopPropagation à la racine du composant). */}
          {selectedIds.size > 0 && (
            <SelectionActionBar
              ref={actionBarRef}
              selectedElements={selectedElements}
              pseudo={pseudo}
              selectionBoxes={selectedElements.map(elementWorldBox)}
              containerRef={containerRef}
              vpRef={vpRef}
              onColor={barColor}
              onLock={barLock}
              onUnlock={barUnlock}
              onDelete={barDelete}
            />
          )}
        </div>

        {/* S2 : drawer partagé — navigation = hash uniquement ici (l'accueil gère le focus recherche). */}
        <NavDrawer
          open={navDrawerOpen}
          onClose={() => setNavDrawerOpen(false)}
          pseudo={pseudo}
          onLogout={onLogout}
        />

        {/* S7 (REQ-17) : l'ancrage du panneau vit désormais dans styles.css — drawer absolu droit
            dans .canvas-area, il chevauche le canvas sans réduire son conteneur ; la logique IMG-1
            (placeImageHit : centre du viewport visible + jitter) et la cascade Échap S4 sont inchangées. */}
        {imagePanelOpen && <ImageSearchPanel onPick={(hit) => void placeImageHit(hit)} onClose={() => setImagePanelOpen(false)} />}
      </div>
    </div>
  );
}

/** Rendu d'un élément du board (texte enrichi, forme, image). */
function ElementView({
  el,
  selected,
  editing,
  reservedPseudo,
  onFocusSelect,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onStartEdit,
  commitText,
}: {
  el: BoardElement;
  selected: boolean;
  editing: boolean;
  /** E03/S2 (REQ-12a) : pseudo du membre qui édite cet élément chez les AUTRES clients —
   *  anneau d'édition + nom tant que la réservation tient, retiré à edit.released/coupure. */
  reservedPseudo?: string | null;
  /** REQ-25 : foyer clavier sur l'élément = le sélectionner (le parent tranche :focus-visible). */
  onFocusSelect: (event: React.FocusEvent<HTMLDivElement>) => void;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  /** Perte de capture pointeur sans pointercancel : même annulation propre (revue ADV-12/EDGE-8). */
  onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) => void;
  onStartEdit: () => void;
  commitText: (content: string) => void;
}) {
  const base = `element element-${el.type}${selected ? ' selected' : ''}${el.lockLevel !== 'none' ? ' locked' : ''}${reservedPseudo ? ' edit-ring' : ''}`;

  if (el.type === 'text') {
    return (
      <div
        className={base}
        data-element-id={el.id} // mesure DOM de la boîte texte pour le marquee (REQ-02)
        style={{ left: el.x, top: el.y, color: String(el.payload.color ?? '#1f2328'), fontSize: `${Number(el.payload.fontSize ?? 16)}px` }}
        tabIndex={0} // REQ-25 : l'élément entre dans l'ordre de tabulation (chrome puis éléments)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onStartEdit();
        }}
      >
        {editing ? (
          <textarea
            className="text-input"
            defaultValue={String(el.payload.content ?? '')}
            autoFocus
            onBlur={(event) => commitText(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.currentTarget.blur(); // valide la saisie, comme Miro
              event.stopPropagation();
            }}
            onInput={(event) => fitTextarea(event.currentTarget)} // F6c : le cadre grandit à chaque frappe
            ref={fitTextarea}
          />
        ) : (
          <span className="text-content">{String(el.payload.content ?? '')}</span>
        )}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  if (el.type === 'shape') {
    const shape = String(el.payload.shape ?? 'rectangle');
    // F7 : la coupe du losange vit sur un calque interne — le conteneur garde
    // contour de sélection et badge 🔒/🛡 visibles.
    const isDiamond = shape === 'diamond';
    return (
      <div
        className={`${base} element-${shape}`}
        data-element-id={el.id}
        style={{ left: el.x, top: el.y, width: el.w ?? undefined, height: el.h ?? undefined, ...(isDiamond ? {} : { background: String(el.payload.color ?? '#1f2328') }) }}
        tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
        onFocus={onFocusSelect}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={(event) => event.stopPropagation()} // F12a : jamais de texte fantôme derrière une forme
      >
        {isDiamond && <span className="diamond-fill" style={{ background: String(el.payload.color ?? '#1f2328') }} />}
        {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
        {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
      </div>
    );
  }

  // image — payload.url est un chemin local servi par l'outil (stockage au posage, F9a)
  return (
    <div
      className={base}
      data-element-id={el.id}
      style={{ left: el.x, top: el.y, width: el.w ?? IMAGE_FALLBACK.w, height: el.h ?? IMAGE_FALLBACK.h }}
      tabIndex={0} // REQ-25 — idem texte : Tab focus = sélection (v1)
      onFocus={onFocusSelect}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
      onDoubleClick={(event) => event.stopPropagation()} // F12a
    >
      <img src={String(el.payload.url ?? '')} alt="" draggable={false} />
      {el.lockLevel !== 'none' && <span className="lock-badge" title={`Verrou posé par ${el.lockedBy ?? '—'}`}>{el.lockLevel === 'protected' ? '🛡' : '🔒'}</span>}
      {reservedPseudo && <span className="edit-ring-name">{reservedPseudo} édite…</span>}
    </div>
  );
}
=== [CONTEXT] _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md ===

---
name: Mira
description: Système visuel du whiteboard collaboratif de planning interne (~20 personnes). Posture « même thème que Miro » : chrome flottant sur canvas plein cadre, thèmes clair et sombre (calqués sur Miro), icônes fines monochromes, bleu d'action unique et accent jaune. Références capturées dans imports/ (captures Miro réelles fournies par le demandeur, 2026-12-08).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md
  - imports/accueil-miro-reference.png
  - imports/sidebar-navigation-menu-profil-reference.png
  - imports/board-canvas-chrome-reference.png
  - imports/topbar-pill-board-titre-reference.png
  - imports/menu-tableau-preferences-undo-reference.png
created: 2026-12-08
updated: 2026-12-08
colors:
  # Chrome et surfaces — blanc cassé Miro, jamais de gris pur en fond de page.
  surface-base: '#FFFFFF'      # pilules, cartes, panneaux flottants
  surface-canvas: '#FFFFFF'    # fond du board (le canvas est blanc)
  surface-page: '#FBFAF8'      # accueil/auth — blanc chaud très légèrement teinté
  surface-sunken: '#F4F3F0'    # sections en creux (bandeau « Commencer de zéro », hover doux)
  ink: '#1A1B1E'               # texte principal + boutons charbon (« Inviter des membres »)
  ink-muted: '#6B7280'         # texte secondaire, métadonnées, placeholders
  line: '#E5E4E0'              # filets et bordures chauds sur surfaces claires
  grid-canvas: '#EBEAE6'       # grille/pointillés du canvas infini — doit rester sous le seuil d'attention
  # Marque — deux couleurs, c'est tout.
  primary: '#4262FF'           # bleu Miro-like : CTA (« Partager »), sélection d'éléments, focus clavier
  brand-yellow: '#FFD302'      # jaune de marque (logo Mira) ; badges type « Interne » en déclinaison pâle
  badge-soft-bg: '#FFF6C9'     # fond des badges pastille (« Interne », états) sur texte ink
  danger: '#DE3541'            # suppression, erreurs — uniquement pour cela
  lock-simple: '#8A8F98'       # verrou simple (anti-accident), discret
  lock-protected: '#B08900'    # verrou protégé, relié au jaune de marque en version lisible
  # Thème sombre — calqué sur le thème dark de Miro : gris-noyeux, jamais noir pur ;
  # accents et couleurs d'encre des éléments inchangés.
  surface-base-dark: '#232427'      # pilules, popovers, panneaux flottants
  surface-canvas-dark: '#16171A'    # fond du board en thème sombre
  surface-page-dark: '#1B1C1E'      # accueil/auth sombre
  surface-sunken-dark: '#303134'    # sections creuses / hover / outil actif, sombre
  ink-on-dark: '#F2F2EF'            # texte/icônes sur surfaces sombres (équivalent de {colors.ink})
  line-dark: '#3A3B3E'              # filets et bordures sombres
  grid-canvas-dark: '#26272A'       # grille du canvas sombre — encore plus discrète que la claire
  badge-soft-bg-dark: '#4A3F10'     # badges pastille sur fond sombre
  # Présence temps réel E03/S2 (AD-6) — curseurs des autres éditeurs : 20 teintes vives et hautement
  # distinguables entre voisines, lisibles sur fond blanc (liseré sombre du glyphe pour les claires),
  # disjointes des 6 encres du board ; affectation déterministe userId mod 20 côté serveur.
  # Source d'exécution unique : CURSOR_COLORS dans app/web/src/presence.ts — le build ne dérive jamais
  # de cette liste (taille pinée par les tests client ET serveur). Validée par le demandeur 2026-12-10.
  presence-palette:
    - '#7D11D4'
    - '#F2CE0D'
    - '#36CBE2'
    - '#EF068C'
    - '#48D411'
    - '#0F0DF2'
    - '#E26A36'
    - '#06EF90'
    - '#BE11D4'
    - '#CAF20D'
    - '#3692E2'
    - '#EF063E'
    - '#11D41B'
    - '#5C0DF2'
    - '#E2A436'
    - '#06EFDE'
    - '#D411AA'
    - '#7DF20D'
    - '#3658E2'
    - '#EF1C06'
typography:
  ui:                            # toute l'app — Inter (substitut libre ; police définitive au choix licence, à l'implémentation)
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: 14px
    lineHeight: 1.45
  ui-sm: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 12px }
  greeting:                      # titre d'accueil « Belle soirée, Mira » — le moment éditorial
    fontFamily: "'Source Serif Pro', Georgia, serif"   # serif éditorial calqué sur la home Miro (substitut libre)
    fontSize: 44px
    fontWeight: '500'
    lineHeight: 1.1
    letterSpacing: '-0.01em'
  board-title: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 14px, fontWeight: '600' }
rounded:
  sm: 4px          # inputs, petits contrôles
  md: 8px          # boutons, vignettes template
  lg: 12px         # cartes, popovers menus
  xl: 16px         # pilules flottantes (topbar board, barre zoom), panneaux latéraux
  full: 9999px     # boutons icônes ronds dans la tool-rail, swatches, badges
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
  gutter-page: 40px    # marge latérale accueil/auth (plein écran large)
components:
  pill-floating:               # la pièce maîtresse du chrome : topbar board, barre zoom, tool-rail segmentée
    background: '{colors.surface-base}'
    radius: '{rounded.xl}'
    border: '1px solid {colors.line}'
    shadow: '0 2px 12px rgba(26,27,30,0.08)'   # ombre douce « pose sur le canvas », jamais dure
    padding: '{spacing.2} {spacing.3}'
  icon-button-rail:            # bouton icône de la tool-rail verticale
    size: 40px
    radius: '{rounded.full}'
    foreground: '{colors.ink}'
    background-active: '{colors.surface-sunken}'   # outil actif : fond en creux, PAS un remplissage noir
  button-primary-charcoal:     # « Inviter des membres », actions globales
    background: '{colors.ink}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '10px 20px'
  button-action-blue:          # « Partager » et CTA d'action sur contenu
    background: '{colors.primary}'
    foreground: '#FFFFFF'
    radius: '{rounded.full}'
    padding: '8px 16px'
  template-card:               # vignette du carrousel « Commencer de zéro »
    background: '{colors.surface-base}'
    border: '1px solid {colors.line}'
    radius: '{rounded.lg}'
    preview-height: 96px       # aperçu miniature du contenu, label sous la carte
  board-row:                   # ligne du tableau « Revenir aux éléments récents »
    background: transparent
    hover: '{colors.surface-sunken}'
    padding: '12px {spacing.4}'
    divider-bottom: '1px solid {colors.line}'
  swatch-palette:              # couleur d'encre/forme (barre de contexte)
    size: 20px
    radius: '{rounded.full}'
    ring-active: '2px solid {colors.primary} (offset 2px)'
  selection-frame:             # cadre de sélection sur élément du canvas
    stroke: '2px {colors.primary}'
    handles: 8px carrés blancs bordés primary aux coins
---

## Brand & Style

Mira est l'outil de planning hebdomadaire d'une équipe interne d'environ 20 personnes : grids dessinées à la main sur un canvas infini, blocs colorés, verrous, images. Le produit n'a pas de vocation marché — il doit surtout **disparaître derrière le travail** : quand quelqu'un ouvre Mira, ce qu'il voit c'est son tableau, pas l'outil.

La posture visuelle est celle que le demandeur a posée sans ambiguïté : « vraiment similaire à Miro ». Cela se traduit par trois discipline :

1. **Le canvas est le produit.** Toute la chrome (pilules de titre, tool-rail, contrôles de zoom) flotte au-dessus d'un fond blanc plein cadre avec sa grille discrète. Aucun bandeau applicatif massif, aucune barre système opaque : les panneaux flottants laissent voir le travail autour d'eux.
2. **Deux couleurs de marque, c'est tout.** Le bleu `{colors.primary}` signifie « action et sélection » ; le jaune `{colors.brand-yellow}` est la signature de la marque (logo). Tout le reste est une échelle neutre chaude — blanc cassé, encre charbon, filets gris-beige. Les couleurs vives n'appartiennent qu'aux **éléments du board** (palette d'encre des textes/formes), jamais au chrome.
3. **Les icônes sont un système, pas des décorations.** Trait fin 1,5–2 px, monochrome `{colors.ink}`, dessin géométrique sobre — l'équivalent visuel de la police d'icônes Miro. Zéro emoji dans le chrome (les emoji actuels ▭ ◯ ◇ 🔒 🛡 🖼 sont bannis du rendu cible).

Moment éditorial unique : le **titre d'accueil** (« Belle soirée, {pseudo} ») en serif `{typography.greeting}` — la seule place où Mira ose une voix d'éditorialiste. Partout ailleurs, la police UI neutre parle.

Le nom **Mira** est confirmé par le demandeur (2026-12-08, remplace « Whiteboard planning ») ; le renommage effectif dans l'app et la documentation est une tâche d'implémentation, pas un sujet de design.

## Colors

- **Encre `#1A1B1E`** — texte, icônes, boutons charbon globaux (« Inviter des membres », « + » nouveau board). Le charbon remplace le noir pur : plus doux sur blanc cassé.
- **Blanc surface `#FFFFFF` / page `#FBFAF8` / creux `#F4F3F0` (sunken)** — trois niveaux de blanc chaud qui hiérarchisent sans bordures : carte flottante > page > section creuse. Le « sunken » sert aussi au hover doux des lignes et à l'état actif des boutons-icônes.
- **Filet `#E5E4E0`** — la bordure par défaut ; tiède, presque invisible. Ne pas refroidir vers le gris bleuté (tromperait avec du Tailwind default).
- **Grille canvas `#EBEAE6`** — la grille du monde infini doit être perçue comme texture, jamais comme contenu : mêmes valeurs que les filets, densité fine (~28 px monde), suit zoom/pan. Grille de **fines lignes 1 px** (et non des points), comme le Miro actuel — elle donne la lecture « tableau blanc ».
- **Bleu `#4262FF`** — CTA d'action sur contenu (« Partager »), cadre et poignées de sélection, focus clavier, lien actif. Jamais pour du texte courant, jamais en fond plein d'un écran.
- **Jaune `#FFD302` + déclinaison pâle `#FFF6C9`** — le jaune pur vit dans le logo ; sa déclinaison pâle porte les badges pastille (« Interne », états de version). Un badge jaune vif plein sur du chrome ferait concurrence au contenu.
- **Danger `#DE3541`, verrous `{colors.lock-simple}` / `{colors.lock-protected}`** — sémantique strictement fonctionnelle : rouge = suppression/erreur ; gris = verrou simple (anti-accident) ; ocre sombre = verrou protégé, pour que le bouclier du manager se lise d'un coup d'œil et reste distinguable du verrou banal.
- **Présence `{colors.presence-palette}`** — les 20 teintes de présence temps réel (E03/S2) peignent uniquement les curseurs distants : jamais le chrome, jamais des éléments. La pastille pseudo nommée porte l'identité quand les teintes se réutilisent au-delà de ~20 éditeurs simultanés (registre Miro). L'emplacement réservé par un autre éditeur reste `{colors.primary}` — anneau + nom d'éditeur (State Patterns EXPERIENCE.md) : le bleu de marque dit « en cours d'édition », la palette de présence dit « qui est où ».

**Thème sombre.** Mira embarque un thème clair ET sombre, calqués sur Miro : en sombre, les surfaces deviennent gris-noyeux (`-dark` ci-dessus), le canvas passe à `{colors.surface-canvas-dark}` avec une grille encore plus feutrée `{colors.grid-canvas-dark}`, et le texte s'inverse vers `{colors.ink-on-dark}`. Trois constantes traversent les deux thèmes : **les couleurs d'encre des éléments du board** (la palette texte/formes ne change jamais — c'est du contenu, pas du chrome), **le bleu `{colors.primary}`**, et **le jaune de marque**. Bascule utilisateur par préférence (voir EXPERIENCE.md ⋮ → Préférences) ; défaut Clair.

## Typography

Une seule voix UI — `{typography.ui}` 14 px/1.45 (12 px en métadonnées) : menus, boutons, labels de colonnes, toasts. Le canvas rend le **contenu des éléments** dans la couleur et la taille choisies par l'auteur (palette d'encre), en police UI. Une variante « manuscrite » type post-it reste une candidate lointaine, hors du présent contrat.

Le serif du `{typography.greeting}` apparaît **uniquement** dans le titre d'accueil et l'écran vide « aucun board ». C'est la ponctuation, pas une voix — le serif ne descend jamais en dessous d'un usage-titre et ne quitte pas ces deux surfaces.

## Layout & Spacing

Échelle 4/8/12/16/24/32. Accueil et auth : contenu centré, `gutter-page` 40 px, sections empilées (salutation → recherche → carrousel templates → tableau des récents), largeur utile ~1200 px avec aération généreuse — l'accueil respire comme la home Miro, dense uniquement dans le tableau.

Board : composition **plein cadre** — `.canvas-container` occupe tout l'espace sous-jacent ; chaque élément de chrome est un overlay flottant ancré (top-left pilule titre, left-middle tool-rail, bottom-right zoom). Le panneau latéral de navigation remplace/chevauche le canvas quand il est ouvert (drawer 280 px : il chevauche le contenu, au lieu de réduire le canvas — comme Miro).

Breakpoints : la cible est **desktop/laptop** ; sous 1024 px la tool-rail devient icônes seules resserrée et le panneau latéral un drawer (détail comportemental → EXPERIENCE.md Responsive & Platform).

## Elevation & Depth

Une seule ombre de chrome : `0 2px 12px rgba(26,27,30,0.08)` sur toute pilule flottante — douce, diffuse, « posée sur le canvas ». Aucune élévation par dégradé ni bordure épaisse. Les cartes templates et lignes du tableau sont **aplaties** (bordure `{colors.line}` seule) : l'élévation est réservée à ce qui flotte au-dessus du travail — chrome, popovers, toasts.

## Shapes

Rayons en cascade : `sm` 4 (inputs), `md` 8 (boutons standards, vignettes), `lg` 12 (popovers, cartes), `xl` 16 (**pilules flottantes** — c'est le rayon signature du chrome Miro-like), `full` pour tout ce qui est bouton-icône rond ou pastille. Les pilules de chrome portent presque toujours le rayon `{rounded.xl}` : un coin à 8 px sur une barre flottante trahirait le prototype.

## Components

- **Pill floating (topbar board)** — ancre haut-gauche avec `{spacing.2} {spacing.3}`, contenu : ☰ ouverture du panneau latéral → logo Mira → pastille couleur du board + nom (édition inline au clic) → badge « Interne » (`{colors.badge-soft-bg}` sur `{typography.ui-sm}`) → ⋮ menu. Séparateurs verticaux `line` entre groupes, comme la capture de référence.
- **Tool-rail verticale** — carte blanche flottante ancrée à gauche (margin 12 px du bord), boutons-icônes `{components.icon-button-rail}` empilés, regroupements par filet : [sélection · modèles · texte · formes et lignes · cadre · image/autocollant · commentaire] puis segment séparé **undo/redo en bas**. Outil actif = fond `{colors.surface-sunken}`, jamais noir plein. Inventaire détaillé → EXPERIENCE.md Component Patterns ; exclusions IA/média/intégrations notées là aussi.
- **Contrôles de zoom (bottom-right)** — pilule flottante : ajuster-au-contenu, − , pourcentage cliquable (reset 100 % via chevron menu), + . Le pourcentage est un contrôle, pas une étiquette grise muette — c'est la correction n°1 de l'existant.
- **Barre d'actions contextuelle** — popover flottante ancrée **près de l'élément sélectionné** (au-dessus par défaut, repliée sous si near-edge) : palette `{components.swatch-palette}`, verrouiller 🔒→icône cadenas `lock-simple`, protéger → bouclier `lock-protected` avec nom du poseur, supprimer en `danger`. Fin de l'ancrage « collé au topbar » actuel.
- **Template-card** — vignette 16/9 `{components.template-card}`, aperçu miniature real-ish (miniaturisation du contenu réel ou illustration sobre aux couleurs du produit), label `{typography.ui-sm}` sous la carte ; première carte = « + Créer un tableau vierge », puis les templates internes dont **Grille hebdomadaire** (décision demandeur 2026-12-08 ; pré-assemblage en éléments simples, conforme au PRD — voir EXPERIENCE.md Information Architecture).
- **Board-row (tableau des récents)** — ligne `{components.board-row}`, colonnes : Nom (+ pastille couleur), Dernière ouvert / Dernière modification — pas de colonne éditeur ni « En ligne » en v1 : le dashboard réel de Miro ne les affiche pas ([help.miro.com](https://help.miro.com/hc/en-us/articles/360017571294)) et la donnée serveur n'existe pas ; bascule grille/liste à droite comme la home Miro.
- **Panneau latéral** — 280 px, fond `{colors.surface-page}`, logo + bouton « + » charbon rond en haut ; entrées Accueil / Mes tableaux / Rechercher avec icônes outline (minimalisme acté — Favoris/Parcourir/Espaces écartés) ; compte utilisateur ancré en bas → menu profil (Profil, Se déconnecter — sans IA ni Marketplace).
- **Toast** — pilule `lg` centrée bas-canvas, fond `{colors.ink}` texte blanc pour confirmations discrètes ; variante rouge `danger` réservée aux refus serveur (les messages INV-2 nommant le poseur passent par là).

## Do's and Don'ts

| À faire | À éviter |
|---|---|
| Faire flotter tout le chrome sur un canvas plein cadre (`xl`, ombre douce) | Bandeaux/topbars opaques pleine largeur ; chrome massif |
| Deux couleurs de marque (bleu action/sélection, jaune signature) + neutres chauds | Couleurs vives dans le chrome ; plus d'une CTA bleue par écran |
| Icônes fines monochromes en système cohérent | Emoji comme icônes ; glyphes Unicode bricolés |
| Réserver la couleur vive aux éléments du board (palette d'encre) | Colorer les textes/forms avec les couleurs de marque |
| Serif `{typography.greeting}` sur accueil + écran vide uniquement | Étendre le serif aux titres UI, menus ou boards |
| Barre d'actions ancrée près de l'élément sélectionné | Barre contextuelle ancrée à un bord quelconque déconnecté du sujet |
| Zoom = widget bottom-right avec −/%/+ cliquables | Zoom affiché en texte muet non contrôlable |
| Verrou simple gris discret vs protégé ocre bouclier + nom du poseur | Deux états de verrou visuellement semblables ; refus muets |
=== [CONTEXT] _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md ===

---
name: Mira — expérience produit
description: IA, comportements, gestes et états du whiteboard collaboratif de planning interne. Cible : parité visuelle ET gestuelle Miro (OKR-2), sur la contrainte technique gelée d'un canvas GPU à divs absolues en coordonnées monde. Références visuelles : imports/ (captures Miro fournies par le demandeur).
status: final
sources:
  - _bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md   # invariant INV-1a/b/c, INV-2, OKR-2, journeys UJ-A..UJ-D
  - _bmad-output/plan-e01-espace-travail-et-comptes.md                # canvas E01 : zoom 25–400 %, pan fond
  - _bmad-output/plan-e02-edition-riche.md                            # matrice I/O TXT/SHP/IMG/LCK/ELN/BRD
created: 2026-12-08
updated: 2026-12-09
---

## Foundation

Web applicatif **desktop/laptop d'abord** (session unique par onglet, hash-routes existantes conservées : `#/`, `#/board/{id}`). L'identité visuelle vit dans [`DESIGN.md`](./DESIGN.md) — tokens `{colors.*}`, `{typography.*}`, pilules flottantes `pill-floating` ; cette spine ne redéfinit que le comportemental. Aucune système de composants externe aujourd'hui (CSS maison, React 19) : les spec visuelles de DESIGN.md.Components sont la cible à atteindre, l'existant E02 est la base à rechromer, pas à réécrire (le moteur canvas GPU — `.world` transformée, coordonnées monde, zoom molette au pointeur 25–400 % — est gelé et inchangé).

Exclusions produit assumées, héritées du PRD et confirmées par le demandeur : **aucun outil IA** (pas de « Par quoi on commence ? », pas de questions en langage naturel dans la recherche, pas de Sidekicks), **ni Marketplace/intégrations tiers**, ni médias vidéo/audios. Toute surface qui tenterait ces contours est hors contrat.

## Information Architecture

```
Auth (connexion / inscription — comptes maison pseudo+mot de passe)
  └─ Accueil  #/            ← titre d'accueil, recherche, « Commencer de zéro », tableaux récents
       ├─ [drawer] Panneau latéral   (Accueil · Favoris* · Rechercher* · compte → menu profil → déconnexion)
       └─ Board    #/board/{id}      ← canvas plein cadre + chrome flottant
```

| Surface | Atteinte depuis | Rôle |
|---|---|---|
| Auth — Connexion / Inscription | Ouverture sans session ; sortie du menu profil | Une carte centrée sur `{colors.surface-page}`, tab Connexion/Inscription, messages d'erreur explicites (ACC-3 : jamais détailler un échec de connexion) |
| Accueil | Après auth ; « Accueil » dans le drawer | Salutation serif `{typography.greeting}` (« Belle soirée, {pseudo} ») · recherche (voir Voice below — pas de question IA) · carrousel « Commencer de zéro » · tableau « Revenir aux éléments récents » avec bascule liste/tuiles, colonnes Nom (+ Modifié par), Dernière ouvert |
| Drawer panneau latéral | ☰ dans la pilule du board ; burger accueil | 280 px en drawer au-dessus du contenu (ferme Échap/clic-hors) : entrées nav + compte en bas → menu **Profil** · **Se déconnecter**. *Entrées « Favoris », « Parcourir », « Espaces » de la capture Miro écartées : v1 = Accueil / Mes tableaux / Rechercher (minimalisme confirmé par le demandeur, 2026-12-08) — l'équipe de 20 n'a pas besoin d'espaces imbriqués* |
| Board — canvas + chrome | Ligne du tableau récents ; lien direct | Voir la section dédiée ci-dessous |

Le menu « ⋮ » de la pilule du board ouvre le contexte tableau, calqué sur la capture `imports/menu-tableau-preferences-undo-reference.png` mais élagué au périmètre : **Renommer** (édition inline du nom), **Préférences** (thème **Clair / Sombre**, grille visible/cachée, densité) ; hors périmètre v1 : états, écrans interactifs, attribution de statut. Undo/Rétablir restent visibles ici ET en bas de tool-rail avec leurs raccourcis (`Ctrl+Z` / `Ctrl+Y`) — portés par E04 (voir Interaction Primitives).

Les **templates proposés** (carrousel « Commencer de zéro » à l'accueil ET segment ② de la tool-rail, même set) : première carte « Créer un tableau vierge », puis des templates internes dont **« Grille hebdomadaire »** en tête — pré-assemblés en éléments simples sur le canvas, sans aucun format structuré (maximum conforme au PRD). Le premier lot exact s'affine au ticketing.

## Voice and Tone

Microcopy française, verbes concrets, zéro exclamation decorative. Le ton Miro (« Par quoi on commence ? ») est séduisant mais glisse vers l'IA : Mira reste factual et chaleureux sobrement.

| À faire | À éviter |
|---|---|
| « Belle soirée, Gilles » (salutation serif, seule exception lyrique) | « Bien ouais, on retourne travailler ! 🚀 » |
| Refus verrou : « Élément protégé par Cédric — modification refusée » (INV-2 : le poseur est nommé, tel quel depuis E02) | « Action impossible » sans sujet ni auteur |
| « Tableau introuvable. ← Retour à mes tableaux » | Écran 404 technique / vue bloquée |
| Recherche : placeholder « Rechercher un tableau » — tableaux seuls en v1, comme le Quick Search réel de Miro ([help.miro.com](https://help.miro.com/hc/en-us/articles/360012140959)) ; membres = @mentions E03 | « Rechercher ou poser une question » (contour IA, exclu) |
| Toast réseau : « Position restaurée — la modification n'a pas abouti. » | Silencieux par échec (ELN-1 l'interdit déjà côté code) |

## Component Patterns

Comportements ; le visuel vit dans `DESIGN.md.Components`. Inventaire du chrome, dérivé des captures du demandeur avec les exclusions notées :

| Composant | Emplacement | Règles de comportement |
|---|---|---|
| Pilule titre board | top-left flottante | ☰ ouvre le drawer · nom = édition inline au clic (Entrée valide, Échap annule ; PATCH serveur) · badge « Interne » non cliquable · ⋮ → menu contexte tableau ci-dessus. Le bouton « ← Mes boards » quitte la pilule : la navigation arrière passe par ☰/drawer et le logo (comme Miro), plus de flèche texte |
| Tool-rail gauche | flottante, bord gauche | Haut→bas, segments séparés par filet : **① Sélection** (V — outil par défaut permanent) · **② Modèles/templates** (popover léger ; v1 acté — « tableau vierge » en première carte puis templates internes dont « Grille hebdomadaire », voir Information Architecture) · **③ Texte** (T) · **④ Formes et lignes** (popover rectangle / ellipse / losange — périmètre E02 ; flèches et lignes = candidate ultérieure, hors v1) · **⑤ Cadre** — regroupe visuellement des éléments : cadre délimité + titre court, regroupement simple non imbriqué en v1 (profondeur d'implémentation à fixer au ticketing) · **⑥ Image (autocollant)** → panneau recherche images libres de droits · **⑦ Commentaire** (E03 — réservé grisé « bientôt » tant qu'E03 n'est pas livré). Segment bas séparé : **Undo / Redo** — visibles mais grisés « bientôt (E04) » jusqu'à la livraison de l'historique, puis actifs. *Exclus définitivement : Formats et flux IA, stylo/pen, emojis & gif, médias, intégrations.* |
| Outils persistants | global board | Contrairement à l'existant (outil consommé au 1er clic), un outil armé **reste actif** jusqu'à Échap ou retour Sélection — le geste Miro. Clic suivant = poser un autre élément du même type |
| Barre d'actions contextuelle | ancrée près de l'élément sélectionné | Apparaît au-dessus de la sélection (sous si near-edge) : swatches palette encre+6, verrouiller / protéger (nom du poseur affiché), supprimer. Se replie sur une pastille « ⋯ » si écran étroit. Multi-sélection (actée) : mêmes actions appliquées au groupe — couleur, verrou, suppression |
| Contrôles zoom | bottom-right flottante | − · % cliquable (menu : 25/50/100/200/400) · + · ajuster-au-contenu et « zoom sur la sélection ». Molette = zoom au pointeur (gelé E01, inchangé) |
| Panneau recherche images | drawer droit 320 px | Comportement IMG-1 conservé (requête → grille Pixabay → clic posage) ; améliorations : posage **au clic dans le panneau** conservé mais l'image arrive au centre du viewport visible avec jitter (existant, OK) ; ajout depuis URL écarté (upload hors périmètre PRD) |
| Toasts refus/erreur | bas-canvas centré | Refus INV-2 et ELN-1 affichés tels quels, nommant le poseur ; variante danger `DESIGN.md`. Jamais d'échec muet (déjà garanti côté code E02 — conservé) |

## State Patterns

| État | Surface | Traitement |
|---|---|---|
| Chargement accueil / board | global | Skeletons sobres aux couleurs `{colors.surface-sunken}` (lignes du tableau, pilule+tool-rail en gris) — jamais de spinner centré seul ; le canvas charge vide puis peuplé |
| Accueil sans board | Accueil | Écran vide serif : « Rien pour l'instant. » + une seule action « Créer un tableau vierge ». Pas d'illustration bruyante |
| Board 404 / supprimé (BRD-2) | Board | Carte propre « Tableau introuvable » + retour accueil — conservé de l'existant, re-charté |
| Éléments en cours de chargement | Canvas | Le chrome (pilule, rail, zoom) est **immédiatement interactif** ; le canvas affiche la grille puis les éléments — aucun état bloqué |
| Refus serveur (INV-1b/INV-2, ELN-1) | Toast + rollback | Message nommé → l'élément revient visuellement à son état serveur (existant E02 : conservé tel quel, c'est un acquis de parité) |
| Hors-ligne / réseau coupé | global | Bandeau pilule haut-centre ambre `{colors.badge-soft-bg}` « Hors connexion — vos actions reprendront au retour » ; le canvas reste navigable (pan/zoom sont locaux) |
| Verrous | Élément + barre contexte | Badge cadenas `lock-simple` / bouclier `lock-protected` sur l'élément ; drag ou double-clic refusé → toast nommé ; la sélection reste toujours autorisée (matrice E02, inchangée) |
| Édition en cours (futur E03) | Élément | Anneau `{colors.primary}` + curseur/nom de l'éditeur (INV-1a/b) — la spine réserve le emplacement visuel dès maintenant pour que E03 se greffe sans refonte |

## Interaction Primitives

**Gestes canvas — contrat de parité Miro (le cœur d'OKR-2).** Le moteur existant couvre déjà : zoom molette au pointeur 25–400 %, drag d'élément en coordonnées monde exactes quel que soit le viewport, double-clic fond → texte ici, clic élément → sélection. Renégociation demandeur 2026-12-09 : le drag gauche sur le fond quitte le pan pour tracer la box de sélection — parité Miro d'origine. Le redessin ajoute par-dessus sans toucher au moteur :

- **Pan** : `Espace` maintenu + drag (curseur grab partout) et bouton central de la souris — gestes principaux de navigation depuis la renégociation 2026-12-09. La molette conserve le zoom au pointeur 25–400 % — geste gelé PRD/E01, aucun remapping.
- **Multi-sélection** — livrée (story `backlog/story-multi-selection-canvas`, implémentée + testée, validation demandeur en attente) : clic gauche + glisse sur le fond trace une box de sélection contour bleu foncé / intérieur bleu clair qui capture tout élément traversé ou contenu dans le rectangle ; la box remplace la sélection au relâcher (parité Miro), `Maj+clic` ajoute/retire un à un ; drag groupé des éléments sélectionnés — les verrous restent en place avec toast nommé. C'est LE geste « recopier une semaine réelle » (OKR-2 Passable).
- **Redimensionnement** — acté par le demandeur (2026-12-08) : poignées aux coins de la sélection ; texte auto-largeur conservé, formes/images redimensionnables par glisse de coin ; Alt = proportions verrouillées. *Même renégociation de scope au ticketing.*
- **Undo / Redo** — portage acté par le demandeur (2026-12-08) : c'est **E04, Historique & restauration**, qui porte l'implémentation. D'ici là, boutons rail/menu ⋮ et raccourcis `Ctrl+Z`/`Ctrl+Y` affichés grisés « bientôt » ; une fois E04 livré, le geste se comporte comme celui de Miro.
- **Raccourcis clavier board** : V sélection · T texte · R rectangle / O ellipse / D losange · Suppr suppression (existant) · Échap = désarme outil, ferme panneaux, désélectionne (ordre décroissant comme Miro) · `Ctrl+A` tout sélectionner.
- **Tactile/multitouch** : écarté — confirmé non nécessaire par le demandeur (2026-12-08) ; l'équipe travaille sur poste. Le code actuel ignore le multi-pointeur par design, on le laisse ainsi.

**Clavier global :** `/` focuse le champ de recherche de l'accueil, Entrée ouvre le premier résultat (pas de palette/commande en v1) ; Tab suit l'ordre de lecture partout.

## Accessibility Floor

Comportemental (contraste et tokens vivent dans DESIGN.md) : cible **WCAG 2.2 AA** sur chrome et contrôles — atteignable avec les tokens actuels `{colors.ink}`/`{colors.primary}` ; la grille canvas et le jaune badge restent sous contrôle de ratio car non porteurs d'information seule (le verrou protégé est aussi nommé textuellement dans sa barre/toast). Focus visible `{colors.primary}` partout, y compris sur éléments du canvas — le Tab-y focus un élément revient à le sélectionner (v1). Toasts et refus en `aria-live=polite` (déjà le cas zoom/lock en E02 — étendu aux confirmations). Rôles `toolbar` conservés ; menus ⋮ = popovers fermés par Échap avec restitution du focus.

## Responsive & Platform

| Breakpoint | Comportement chrome |
|---|---|
| ≥ 1280 px | Chrome complet : drawer accessible, tool-rail étiquetée au hover (tooltips), barre contextuelle complète |
| 1024–1279 px | Tool-rail icônes seules resserrées ; panneau image en overlay plein écran plutôt que colonne |
| < 1024 px | Non vise — Mira est un outil poste de travail (tactile écarté, décision demandeur) ; en dessous, simple dégradation consultative sans garantie |

## Inspiration & Anti-patterns

- **Lifté de Miro (références du demandeur) :** le chrome flottant plein cadre ; pilule titre top-left + tool-rail gauche + zoom bottom-right ; drawer latéral avec compte en bas ; accueil salutation-serif + carrousel templates + tableau des récents ; outils persistants jusqu'Échap ; undo/redo au bas du rail et via `Ctrl+Z/Y`.
- **Conservé de l'existant E01/E02 (acquis, ne pas régresser) :** zoom molette au pointeur 25–400 %, fond pointillé/grille qui suit le viewport, double-clic → texte ici, refus nommés INV-1/INV-2 avec rollback visuel ELN-1, jamais de vue bloquée.
- **Rejeté — IA sous quelque forme que ce soit** (question en langage naturel, generateurs, sidekick) : hors périmètre PRD et exclusion explicite du demandeur ; la recherche ne reste que tableaux/membres.
- **Rejeté — Marketplace, intégrations tierces, médias vidéo/audio** : idem (hors-périmètre PRD).
- **Rejeté — structures natives lourdes** (Tables, Timeline/Gantt gérés comme objets) : le PRD exclut les formats structurés ; la grille hebdo reste dessinée à main nue sur canvas libre `[NOTE]` un template « Grille hebdomadaire » pré-assemblé en éléments est le maximum autorisé sans renégociation.

## Key Flows

### Flow 1 — La semaine ordinaire (UJ-A du PRD, protagonistes : Cédric le manager puis l'équipe)

1. Cédric ouvre Mira ; accueil : « Belle soirée, Cédric », tableau « Revenir aux éléments récents » en tête avec *Daily DEP*.
2. Il clique la ligne — chrome flottant apparaît sur canvas vierge ; il arme Formes → rectangle et trace au clic-glissé les colonnes Lundi→Vendredi de sa grid (drag-to-size), puis ajuste un bloc d'un drag de poignée.
3. Il double-clique le fond : un curseur texte surgit, il tape « CÉDRIC », choisit sa couleur d'encre dans la barre contextuelle ancrée au-dessus du bloc, arme le bouclier → **protégé** sur les blocs figés.
4. Pendant ce temps, Sam arme Texte (T) et pose ses missions colorées sur sa ligne ; l'outil reste armé, elle enchaîne les posages sans re-cliquer l'icône — comme chez Miro.
5. **Climax :** la grid entière de la semaine est posée : Cédric zoome à 25 % avec la molette au pointeur pour lire tout le département d'un coup (zoom widget affichant « 25 % »), ajuste un bloc mal placé d'un drag, `Ctrl+Z` annule un mot mal frappé. Personne n'a ouvert Miro ; chaque geste quotidien est le geste attendu.

Défaillance : Sam tente de déplacer un bloc protégé → toast « Élément protégé par Cédric — modification refusée », le bloc reste intact (INV-2) ; réseau coupé pendant son drag → retour visuel à la position serveur + toast (ELN-1).

### Flow 2 — Le rattrapage (UJ-C du PRD, protagoniste : Sam après une fausse manœuvre) `[surface E04 — conçue maintenant, livrée plus tard]`

1. Sam sélectionne trop d'éléments et supprime par erreur plusieurs blocs.
2. Menu ⋮ de la pilule → **Historique** (emplacement réservé dès v1 du menu, entrée désactivée « bientôt »).
3. `[E04]` Il choisit la version d'avant dans le temps-ligne des versions, restaure ; les verrous protégés de Cédric reviennent intacts (INV-2), son propre travail d'heures est conservé tant que la version choisie le contient.
4. **Climax :** en quelques clics, le board redevient celui d'avant l'accident — c'est ce filet qui autorise « tout le monde peut supprimer » (PRD).

### Flow 3 — L'atelier d'équipe (UJ-B) `[surface E06/E03 — greffe réservée]`

Pendant un point, on arme Commentaire/vote depuis la tool-rail (entrées « bientôt » → actives en E03/E06) ; les curseurs et avatars des éditeurs apparaissent sur le canvas sans qu'aucune autre surface n'ait à être refondue — l'emplacement visuel est réservé dès maintenant dans State Patterns.

---
*Cette spine et DESIGN.md priment sur toute maquette ou capture d'import en cas de conflit. Relèvent du ticketing (hors design) : redimensionnement ; multi-sélection déjà storyée et implémentée (2026-12-09, epic-refonte-ux-mira porte le reste) ; porte-épopée du cadre, premier lot exact de templates, renommage app → Mira, undo livré avec E04.*
=== [UNIFIED DIFF SINCE d9809fa — {diff_file}] ===

diff --git a/app/web/src/components/ToolRail.tsx b/app/web/src/components/ToolRail.tsx
index 6472d04..3646074 100644
--- a/app/web/src/components/ToolRail.tsx
+++ b/app/web/src/components/ToolRail.tsx
@@ -2,6 +2,7 @@ import { useEffect, useRef, useState } from 'react';
 import type { ReactNode, SVGProps } from 'react';
 import { ApiError, api, type BoardElement } from '../api';
 import type { ArmableTool } from '../selection';
+import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS } from '../templates';
 
 /** Outil en attente posé sur le canvas (S4 : persistant — jamais consommé au posage, REQ-10). */
 export type PendingTool = { kind: 'text' } | { kind: 'shape'; shape: ShapeKind } | { kind: 'comment' };
@@ -21,6 +22,9 @@ interface Props {
   onToggleImage(): void;
   /** Refus nommé des posages/créations (toast du board — INV-2, jamais d'échec muet). */
   onNotify(message: string): void;
+  /** story-premier-lot-templates (REQ-05) — template choisi depuis le popover ② d'un board OUVERT :
+   *  insertion au centre du viewport courant par le board lui-même (pas de nouveau board). */
+  onInsertTemplate(templateId: string): void;
 }
 
 /** Icônes outline inline 20 px `stroke: currentColor` — trait fin {colors.ink}, dessin géométrique
@@ -56,10 +60,10 @@ type RailPopover = 'shapes' | 'templates' | null;
  * Tool-rail gauche flottante du board (S4, REQ-09..REQ-12) : segments séparés par filet —
  * Sélection · Modèles · Texte · Formes · Cadre · Image · Commentaire — puis segment bas Undo/Redo.
  * Les entrées réservées (Commentaire E03, Cadre epic-cadre, Undo/Redo E04) restent visibles grisées
- * « bientôt » et inertes. Le popover Modèles offre « Créer un tableau vierge » dès maintenant ;
- * les templates internes du premier lot se brancheront sur ce placement (story-premier-lot-templates).
+ * « bientôt » et inertes. Le popover Modèles présente le premier lot interne depuis la même source
+ * que l'accueil (`templates.ts`) — carte vierge inchangée + Grille hebdomadaire insert-in-place.
  */
-export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onNotify }: Props) {
+export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onNotify, onInsertTemplate }: Props) {
   const [popover, setPopover] = useState<RailPopover>(null);
   const [busy, setBusy] = useState(false);
   /** Garde de course (pattern NavDrawer S2 finding 9) : le popover a pu se fermer pendant l'await. */
@@ -142,8 +146,8 @@ export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onN
 
       <div className="rail-sep" role="separator" />
 
-      {/* Modèles — popover léger ; v1 : première carte « Créer un tableau vierge » (templates internes
-          en backlog story-premier-lot-templates). Le popover s'ancre au centre de la rail. */}
+      {/* Modèles — popover léger ; premier lot interne branché depuis `templates.ts` (même set que le
+          carrousel accueil, même ordre). Le popover s'ancre au centre de la rail. */}
       <button
           type="button"
           data-tool-rail
@@ -259,10 +263,28 @@ export function ToolRail({ activeTool, imagePanelOpen, onArm, onToggleImage, onN
       )}
       {popover === 'templates' && (
         <div className="pill-floating rail-popover" role="group" aria-label="Modèles">
-          {/* Première carte du carrousel « Commencer de zéro » — même entrée que l'accueil E01. */}
-          <button type="button" data-tool-rail disabled={busy} onClick={() => void onCreateBlankBoard()}>
-            Créer un tableau vierge
-          </button>
+          {/* Lot gelé, source unique templates.ts : carte vierge (comportement E01 inchangé) puis
+              Grille hebdomadaire — insert-in-place au centre du viewport ouvert, pas de nouveau board. */}
+          {TEMPLATE_CARDS.map((card) => (
+            <button
+              key={card.id}
+              type="button"
+              data-tool-rail
+              disabled={busy}
+              onClick={() => {
+                if (!wasOpenRef.current) return;
+                if (card.id === BLANK_TEMPLATE_ID) {
+                  void onCreateBlankBoard(); // fermeture + garde de course dans son propre finally — inchangé.
+                } else {
+                  onInsertTemplate(card.id); // insert-in-place : pas d'await côté rail, toast posé par le board.
+                  wasOpenRef.current = false; // choix effectué → popover refermé (garde purgée).
+                  setPopover(null);
+                }
+              }}
+            >
+              {card.label}
+            </button>
+          ))}
         </div>
       )}
     </div>
diff --git a/app/web/src/styles.css b/app/web/src/styles.css
index c256e80..4b91706 100644
--- a/app/web/src/styles.css
+++ b/app/web/src/styles.css
@@ -347,6 +347,21 @@ button:not(.primary):not(.tab):not(.swatch):not(.image-hit):not([data-nav-drawer
   border-radius: var(--radius-lg);
 }
 
+/* story-premier-lot-templates — vignette du template interne : illustration SVG inline sobre
+   (Design Note « aucune image binaire au repo »), centrée sur la recette grille fine partagée
+   ci-dessus. Le span vide de la carte vierge reste inchangé. */
+.template-card .template-preview {
+  display: flex;
+  align-items: center;
+  justify-content: center;
+}
+
+.template-thumb-grid {
+  width: 82%;
+  height: auto;
+  pointer-events: none;                /* le clic reste porté par la carte entière */
+}
+
 .template-card:hover .template-preview,
 .recent-tile:hover .tile-thumb {
   border-color: var(--color-primary);   /* survol : même accent sur les deux familles de cartes (revue n°1) */
diff --git a/app/web/src/views/CanvasBoard.tsx b/app/web/src/views/CanvasBoard.tsx
index 4866824..970ec91 100644
--- a/app/web/src/views/CanvasBoard.tsx
+++ b/app/web/src/views/CanvasBoard.tsx
@@ -1,6 +1,7 @@
 import { useCallback, useEffect, useRef, useState } from 'react';
 import { ApiError, api, type BoardElement, type ImageHit } from '../api';
 import { fitToBoxes, pan, toWorld, wheelFactor, wheelPixelDelta, zoomAt, type WorldBox, type Viewport } from '../viewport';
+import { placeAtCenter, templateElements } from '../templates';
 import { ImageSearchPanel } from '../components/ImageSearchPanel';
 import { NavDrawer } from '../components/NavDrawer';
 import { SelectionActionBar, type SelectionActionBarHandle } from '../components/SelectionActionBar';
@@ -787,6 +788,36 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
     }
   }
 
+  /** story-premier-lot-templates (REQ-04/REQ-05 — décision Miro « insert in existing board ») :
+   *  template choisi depuis le popover Modèles d'un board OUVERT → éléments INSÉRÉS dans ce board
+   *  courant, au centre du viewport visible, en éléments canvas simples libres. POST séquentiels
+   *  (LAN interne — pas d'endpoint batch) ; échec réseau = toast nommé existant + realignement,
+   *  jamais de pose partielle muette. */
+  async function insertTemplateAtViewportCenter(templateId: string) {
+    const template = templateElements(templateId);
+    if (!template || template.length === 0) return; // vierge/hors lot : rien à insérer ici.
+    const container = containerRef.current;
+    if (!container) return;
+    const rect = container.getBoundingClientRect();
+    const center = toWorld(vpRef.current, rect.width / 2, rect.height / 2);
+    try {
+      for (const element of placeAtCenter(template, center.x, center.y)) {
+        const res = await api.createElement(boardId, {
+          type: element.type,
+          x: element.x,
+          y: element.y,
+          w: element.w ?? null,
+          h: element.h ?? null,
+          payload: element.payload,
+        });
+        setElements((list) => [...list, res.element]); // upsert idempotent côté WS — pas de doublon.
+      }
+    } catch (err) {
+      showToast(err instanceof Error ? err.message : 'Insertion du modèle impossible.');
+      await refreshElements(); // pose partielle éventuelle : le board realigné montre l'état réel, jamais muet.
+    }
+  }
+
   // ---------- Mutations avec refus visibles (LCK-1, INV-2, ELN-1) ----------
 
   function replaceElement(next: BoardElement) {
@@ -1599,6 +1630,7 @@ export function CanvasBoard({ boardId, pseudo, onBack, onLogout }: Props) {
         onArm={(tool) => setPendingTool(pendingToolFromArm(tool))}
         onToggleImage={() => setImagePanelOpen((open) => !open)}
         onNotify={(message) => showToast(message)}
+        onInsertTemplate={(templateId) => void insertTemplateAtViewportCenter(templateId)}
       />
 
       {/* S5 (REQ-13/REQ-14) : widget zoom flottant bottom-right — consommateur d'état existant
diff --git a/app/web/src/views/HomeView.tsx b/app/web/src/views/HomeView.tsx
index a14e00d..f3f20b1 100644
--- a/app/web/src/views/HomeView.tsx
+++ b/app/web/src/views/HomeView.tsx
@@ -1,6 +1,7 @@
 import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
 import { ApiError, api, type Board } from '../api';
 import { FOCUS_SEARCH_SESSION_KEY, NavDrawer } from '../components/NavDrawer';
+import { BLANK_TEMPLATE_ID, TEMPLATE_CARDS, WEEKLY_GRID_TEMPLATE_ID, templateElements } from '../templates';
 
 interface Props {
   pseudo: string;
@@ -103,6 +104,35 @@ export function HomeView({ pseudo, onLogout }: Props) {
     }
   }
 
+  /** story-premier-lot-templates (REQ-02/REQ-04) — carte de template choisie depuis l'ACCUEIL :
+   *  NOUVEAU board pré-rempli des éléments du template puis navigation (comportement dashboard Miro).
+   *  Pose en séquence AVANT toute navigation — échec réseau : message nommé existant, pas de
+   *  navigation fantôme. Le garde `creating` anti double-clic protège les deux chemins. */
+  async function createBoardFromTemplate(templateId: string) {
+    if (creating) return; // Pas de second POST pendant la création en cours — même garde que le vierge.
+    setCreating(true);
+    setError(null);
+    try {
+      const board = await api.createBoard(UNTITLED_BOARD_NAME); // convention E01 inchangée.
+      for (const element of templateElements(templateId) ?? []) {
+        await api.createElement(board.id, {
+          type: element.type,
+          x: element.x,
+          y: element.y,
+          w: element.w ?? null,
+          h: element.h ?? null,
+          payload: element.payload,
+        });
+      }
+      // Navigation seulement si le pré-remplissage du board a réussi de bout en bout.
+      window.location.hash = `#/board/${encodeURIComponent(board.id)}`;
+    } catch (err) {
+      setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
+    } finally {
+      setCreating(false); // La navigation réussie démonte la vue ; en cas d'échec on autorise un nouvel essai.
+    }
+  }
+
   // REQ-19 : Entrée ouvre le premier résultat affiché — la liste filtrée fait foi.
   function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
     if (event.key !== 'Enter') return;
@@ -144,15 +174,36 @@ export function HomeView({ pseudo, onLogout }: Props) {
           />
         </div>
 
-        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01).
-            Les templates internes se brancheront via story-premier-lot-templates. */}
+        {/* REQ-20 — carrousel « Commencer de zéro » : première carte = tableau vierge (E01),
+            puis le premier lot de templates internes (story-premier-lot-templates) — même module
+            pur que le popover Modèles ②, donc même set dans le même ordre. */}
         <section className="home-section" aria-label="Commencer de zéro">
           <h2>Commencer de zéro</h2>
           <div className="template-carousel">
-            <button type="button" className="template-card" onClick={() => void createBlankBoard()}>
-              <span className="template-preview" aria-hidden="true" />
-              <span className="template-label">Créer un tableau vierge</span>
-            </button>
+            {TEMPLATE_CARDS.map((card) => (
+              <button
+                key={card.id}
+                type="button"
+                className="template-card"
+                onClick={() => void (card.id === BLANK_TEMPLATE_ID ? createBlankBoard() : createBoardFromTemplate(card.id))}
+              >
+                {/* Vignettes template-card (DESIGN.md) — illustration SVG inline sobre pour la
+                    grille, aperçu vierge partagé inchangé pour le canvas blanc. */}
+                <span className="template-preview" aria-hidden="true">
+                  {card.id === WEEKLY_GRID_TEMPLATE_ID && (
+                    <svg className="template-thumb-grid" viewBox="0 0 140 79" fill="none" aria-hidden="true">
+                      {[0, 1, 2, 3, 4].map((column) => (
+                        <g key={column}>
+                          <rect x={8 + column * 26} y={8} width={20} height={5} rx={1.5} fill="var(--color-ink-muted)" />
+                          <rect x={8 + column * 26} y={17} width={20} height={54} rx={2} stroke="var(--color-line)" />
+                        </g>
+                      ))}
+                    </svg>
+                  )}
+                </span>
+                <span className="template-label">{card.label}</span>
+              </button>
+            ))}
           </div>
         </section>
 
diff --git a/_bmad-output/backlog/story-premier-lot-templates-plan.md b/_bmad-output/backlog/story-premier-lot-templates-plan.md
new file mode 100644
index 0000000..847a340
--- /dev/null
+++ b/_bmad-output/backlog/story-premier-lot-templates-plan.md
@@ -0,0 +1,102 @@
+---
+title: 'Le premier lot de templates : tableau vierge et Grille hebdomadaire'
+type: feature
+ticket: story-premier-lot-templates
+created: '2026-12-10'
+status: in-review
+baseline_revision: 'd9809fa'
+route: full
+route_source: auto
+risk: low
+review: quick
+review_source: pinned
+lenses_ran: []
+review_loop_iteration: 0
+context:
+  - app/web/src/views/HomeView.tsx
+  - app/web/src/views/CanvasBoard.tsx
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md
+  - _bmad-output/ux-designs/ux-miro-2026-12-08/EXPERIENCE.md
+---
+
+<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">
+
+## Intent
+
+**Traces:** OKR-1, OKR-2
+
+**Problem:** Le carrousel « Commencer de zéro » de l'accueil et le popover Modèles du segment ② ne proposent que la carte vierge ; aucun template interne n'existe alors que « Grille hebdomadaire » est le geste quotidien nommé au PRD (OKR-1/OKR-2).
+
+**Approach:** Un set de templates pré-assemblés en ÉLÉMENTS canvas simples (aucun objet structuré — limite PRD assumée), gelé à deux cartes : « Créer un tableau vierge » (inchangé) puis « Grille hebdomadaire », présenté au même endroit que l'accueil et dans le popover du segment ② ; la définition du set vit dans un module pur testable.
+
+## Boundaries & Constraints
+
+**Always:** les éléments posés restent des éléments canvas simples (divs monde) — aucun objet natif structuré type Table/Timeline (hors-périmètre PRD) ; la création « partir du vide » existante du board vierge reste inchangée dans son comportement et son nom (« Tableau sans titre », convention E01).
+
+**Never:** renégocier le lot gelé — ces DEUX cartes seulement, tout ajout ultérieur est une renégociation demandeur (décision 2026-12-08) ; aucun format structuré géré comme objet ; pas de nouvelle dépendance.
+
+**Décisions du demandeur gravées dans la revue du plan (2026-12-10) — open question « segment ② », résolue par recopie du comportement Miro vérifié à la source ([help.miro.com Templates](https://help.miro.com/hc/en-us/articles/360017572134-Templates)) :**
+- Carte choisie depuis l'ACCUEIL → « a new board will be created » : nouveau board pré-rempli puis navigation (la carte vierge suit déjà ce chemin ; la Grille hebdo suit le même).
+- Carte « Grille hebdomadaire » choisie depuis le popover ② d'un board OUVERT → le template est INSÉRÉ dans ce board courant (Miro : « To add a template to your existing board … Select a template », éléments ajoutés dégroupés) — PAS de nouveau board ; posés au centre du viewport visible, en éléments canvas simples libres.
+- La carte vierge existante du popover ② conserve son comportement actuel (création + navigation) — gelé par « Must not change ».
+
+## I/O & Edge-Case Matrix
+
+| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
+|----|----------|--------------|---------------------------|----------------|
+| REQ-01 | Carrousel accueil | Ouverture de l'accueil sans board puis avec boards | Section « Commencer de zéro » : carte vierge en PREMIÈRE position, « Grille hebdomadaire » juste après, vignettes template-card (16/9 + label ui-sm) | — |
+| REQ-02 | Création depuis un template | Choix d'une carte de template à l'accueil | Board créé pré-rempli des éléments du template ; navigation vers le board | Échec réseau : message nommé existant, pas de navigation fantôme |
+| REQ-03 | Carte vierge inchangée | Choix « Créer un tableau vierge » | Board entièrement vide, même convention que la création E01 existante | Inchangé |
+| REQ-04 | Grille hebdomadaire assemblée | Choix « Grille hebdomadaire » | Board contenant textes + formes pré-posés : en-têtes Lundi→Vendredi alignés en colonnes de planification (PRD) | — |
+| REQ-05 | Segment tool-rail ② | Ouverture du popover Modèles dans un board | Le même set que le carrousel accueil y est présenté (carte vierge comprise) | — |
+| REQ-04/REQ-05 | Template inséré depuis un board ouvert (« comme Miro ») | Choix « Grille hebdomadaire » depuis le popover ② d'un board déjà ouvert | Éléments du template INSÉRÉS dans ce board courant, au centre du viewport visible, en éléments canvas simples dégroupés ; aucun nouveau board créé | Échec réseau : message nommé existant, pas de pose partielle muette |
+| REQ-02/REQ-04 | Template choisi depuis l'accueil (« comme Miro ») | Choix « Grille hebdomadaire » à l'accueil | NOUVEAU board pré-rempli des éléments du template puis navigation (comportement dashboard de Miro) | Échec réseau : message nommé existant, pas de navigation fantôme |
+
+</frozen-after-approval>
+
+## Code Map
+
+- `app/web/src/views/HomeView.tsx` -- l. 147–156 : carrousel « Commencer de zéro » existant, carte vierge seule ; `UNTITLED_BOARD_NAME = 'Tableau sans titre'` (l. 21) et la création REQ-20 (l. 91–97) à réutiliser telle quelle pour la carte vierge ; les cartes/templates ajoutés s'y greffent dans `.template-carousel`.
+- `app/web/src/components/ToolRail.tsx` -- l. 59, 99–105, 262–264 : popover Modèles avec carte « Créer un tableau vierge » (création puis navigation — même comportement que l'accueil) ; le set complet s'y branchera au même emplacement.
+- NOUVEAU `app/web/src/templates.ts` -- module pur doctrine `presence.ts`/`selection.ts` : définition déclarée du lot gelé (id, label, assemblage d'éléments monde) + assembleur de la grille ; testable hors DOM — les cartes des DEUX surfaces consomment le même module (source unique).
+- NOUVEAU `app/web/tests/templates.test.ts` -- pin : taille du lot = 2, ordre vierge-puis-grille, géométrie de la grille (colonnes L→V), éléments tous simples.
+- `app/server/elements-routes.ts` -- NE PAS MUTER : le préremplissage passe par les POST `/api/boards/:id/elements` existants en séquence (LAN interne ; pas d'endpoint batch ajouté — « Must not change » E01/E02).
+- `_bmad-output/ux-designs/ux-miro-2026-12-08/DESIGN.md` -- token `template-card` (l. 116, l. 190) : vignette 16/9 + label ui-sm sous la carte ; première carte vierge puis Grille hebdomadaire.
+- `_bmad-output/prd-whiteboard-planning/prd-whiteboard-planning.md` -- colonnes de planification Lundi→Vendredi (REQ-04).
+
+## Tasks & Acceptance
+
+**Execution:**
+- [x] `app/web/src/templates.ts` + tests purs (`app/web/tests/templates.test.ts`) -- définition du lot gelé (taille 2, ordre vierge-puis-grille), assembleur « Grille hebdomadaire » (en-têtes texte L→V + formes cases) et poseur de géométrie (centrage sur la zone monde visible — décision Miro) -- source unique des DEUX surfaces ; nos éléments sont nativement libres, rien à dégroupser.
+- [x] `app/web/src/views/HomeView.tsx` -- carte « Grille hebdomadaire » après la carte vierge dans le carrousel ; sa sélection crée le board puis pose les éléments en séquence avant navigation (comportement dashboard de Miro) -- REQ-01/02/04.
+- [x] `app/web/src/components/ToolRail.tsx` + `app/web/src/views/CanvasBoard.tsx` -- popover Modèles présente le même set (source templates.ts) : carte vierge = comportement existant inchangé ; « Grille hebdomadaire » dans un board ouvert = insertion au centre du viewport via l'ancrage pur ci-dessus -- REQ-05 + décision Miro gravée.
+
+**Acceptance Criteria:**
+- OKR-2: WHEN un membre crée sa semaine depuis « Grille hebdomadaire », THEN il obtient une grid Lundi→Vendredi pré-posée qu'il peut compléter sans retour à Miro.
+- Set unique: WHEN le popover du segment ② et le carrousel accueil sont comparés, THEN ils présentent exactement le même set dans le même ordre (module partagé).
+
+## Implementation Notes
+
+- `../web/src/templates.ts` (depuis `app/`) : module pur — `TEMPLATE_CARDS` gelé (2 cartes), `assembleWeeklyGrid()` (5 × texte d'en-tête + rectangle-cadre 220×760, pitch 280), `elementsBounds`, `templateElements` et `placeAtCenter` (translation pure pour le centrage viewport). Aucune dépendance DOM.
+- [templates.test.ts](../web/tests/templates.test.ts) : pin du gel (taille/ordre du lot), éléments tous simples (texte/forme, jamais image), géométrie L→V et centrage — 8 tests verts dans la suite `npm test` (159 au total).
+- [HomeView.tsx](../web/src/views/HomeView.tsx) : carrousel rendu par map sur `TEMPLATE_CARDS` ; carte grille → `createBoardFromTemplate()` : POST board « Tableau sans titre » (convention E01) puis éléments en séquence, navigation uniquement si tout a réussi ; échec = message nommé existant (`setError`). Vignette SVG inline sobre (aucune image binaire).
+- [ToolRail.tsx](../web/src/components/ToolRail.tsx) : popover Modèles mappé sur le même module ; carte vierge → `onCreateBlankBoard` inchangé (fermeture + garde de course dans son finally) ; autres cartes → nouveau prop `onInsertTemplate(id)`.
+- [CanvasBoard.tsx](../web/src/views/CanvasBoard.tsx) : `insertTemplateAtViewportCenter()` — centre monde via `toWorld(vpRef, rect.w/2, rect.h/2)`, translation par `placeAtCenter`, POST séquentiels existants ; échec réseau = toast nommé + `refreshElements()` (realignement, jamais muet). Aucun changement serveur.
+- Grille : pas de « gras » possible dans le payload élément v1 (pas de style riche) — en-tête texte fontSize 20 simple ; géométrie ajustable sans renégociation (Design Notes).
+
+## Verification
+
+```bash
+cd app && npm run typecheck && npm test   # typecheck + suite complète (dont web/tests/templates.test.ts)
+cd app && npm run build                   # bundle web esbuild
+```
+
+## Plan Change Log
+
+## Review Triage Log
+
+## Design Notes
+
+- **Grille hebdomadaire — assemblage proposé (non gelé par les spines) :** pas de titre « Semaine du … » en v1 — le lot reste minimal ; contenu = 5 colonnes : un texte gras « Lundi/Mardi/Mercredi/Jeudi/Vendredi » en tête + une fine forme rectangle sous chaque en-tête comme cadre de colonne. Géométrie exacte pinée par le test module pur — ajustable sans renégociation (le lot des CARTES est gelé, pas la pixel-perfecture).
+- **Vignette de carte :** illustration sobre SVG inline aux couleurs du produit dans une boîte 16/9 (`template-card`), même sort que les icônes outline existantes — aucune image binaire au repo.
+
diff --git a/app/web/src/templates.ts b/app/web/src/templates.ts
new file mode 100644
index 0000000..8d6e055
--- /dev/null
+++ b/app/web/src/templates.ts
@@ -0,0 +1,108 @@
+/**
+ * Premier lot de templates internes (story-premier-lot-templates) — module PUR doctrine
+ * `presence.ts`/`selection.ts` : définition déclarée du lot gelé + assemblage de la grille,
+ * testable hors DOM. Les DEUX surfaces (carrousel accueil, popover Modèles ②) consomment ce
+ * module comme source unique — même set, même ordre.
+ *
+ * Lot GELÉ (décision demandeur 2026-12-08) : exactement deux cartes, « Créer un tableau vierge »
+ * puis « Grille hebdomadaire ». Tout ajout ultérieur est une renégociation demandeur.
+ * Les éléments posés restent des éléments canvas simples (texte/shape) — aucun objet structuré
+ * type Table/Timeline (hors-périmètre PRD).
+ */
+
+export type TemplateElementType = 'text' | 'shape';
+
+/** Description d'un élément monde pré-assemblé — même forme que le corps de POST /elements. */
+export interface TemplateElement {
+  type: TemplateElementType;
+  x: number;
+  y: number;
+  w?: number | null;
+  h?: number | null;
+  payload: { content?: string; color?: string; fontSize?: number; shape?: 'rectangle' | 'ellipse' | 'diamond' };
+}
+
+/** Carte du lot — seule définition partagée entre l'accueil et le popover Modèles. */
+export interface TemplateCard {
+  id: string;
+  label: string;
+}
+
+export const BLANK_TEMPLATE_ID = 'blank-board';
+export const WEEKLY_GRID_TEMPLATE_ID = 'weekly-grid';
+
+/** Le lot gelé : carte vierge en PREMIÈRE position, Grille hebdomadaire juste après (REQ-01). */
+export const TEMPLATE_CARDS: readonly TemplateCard[] = [
+  { id: BLANK_TEMPLATE_ID, label: 'Créer un tableau vierge' },
+  { id: WEEKLY_GRID_TEMPLATE_ID, label: 'Grille hebdomadaire' },
+];
+
+/** En-têtes des colonnes de planification Lundi→Vendredi (REQ-04 / PRD). */
+export const WEEK_DAY_HEADERS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'] as const;
+
+// Géométrie pinée par les tests module pur — ajustable sans renégociation (le lot des CARTES est
+// gelé, pas la pixel-perfecture ; Design Notes du plan). Repère : grille ancrée en (0, 0) ;
+// `placeAtCenter` translate l'ensemble pour la pose dans un board ouvert.
+export const GRID_COLUMN_WIDTH = 220; // largeur d'une colonne de planification (= cadre rectangle)
+export const GRID_COLUMN_GAP = 60;    // gouttière entre deux colonnes — pitch = width + gap
+const GRID_HEADER_BAND = 48;          // bandeau texte au-dessus du cadre de chaque colonne
+export const GRID_FRAME_HEIGHT = 760; // hauteur du rectangle-cadre sous l'en-tête
+
+/** Assemblage « Grille hebdomadaire » : pour chaque jour, un texte d'en-tête + une fine forme
+ *  rectangle sous l'en-tête comme cadre de colonne — tout en éléments canvas simples libres. */
+export function assembleWeeklyGrid(): TemplateElement[] {
+  const pitch = GRID_COLUMN_WIDTH + GRID_COLUMN_GAP;
+  const elements: TemplateElement[] = [];
+  WEEK_DAY_HEADERS.forEach((day, index) => {
+    const x = index * pitch;
+    // En-tête texte du jour (Lundi→Vendredi de gauche à droite).
+    elements.push({ type: 'text', x, y: 0, payload: { content: day, fontSize: 20 } });
+    // Cadre de colonne : fine forme rectangle sous l'en-tête.
+    elements.push({
+      type: 'shape',
+      x,
+      y: GRID_HEADER_BAND,
+      w: GRID_COLUMN_WIDTH,
+      h: GRID_FRAME_HEIGHT,
+      payload: { shape: 'rectangle' },
+    });
+  });
+  return elements;
+}
+
+/** Boîte englobante d'éléments monde (même forme que `WorldBox` de viewport.ts — indépendance du module pur). */
+export interface ElementBounds { x: number; y: number; w: number; h: number }
+
+export function elementsBounds(elements: ReadonlyArray<TemplateElement>): ElementBounds | null {
+  let minX = Number.POSITIVE_INFINITY;
+  let minY = Number.POSITIVE_INFINITY;
+  let maxX = Number.NEGATIVE_INFINITY;
+  let maxY = Number.NEGATIVE_INFINITY;
+  for (const el of elements) {
+    const w = el.w ?? 0;
+    const h = el.h ?? 0; // texte sans mesure : point ancré — le centre reste porté par les formes.
+    minX = Math.min(minX, el.x);
+    minY = Math.min(minY, el.y);
+    maxX = Math.max(maxX, el.x + w);
+    maxY = Math.max(maxY, el.y + h);
+  }
+  if (!(maxX > minX) && !(maxY > minY)) return null; // lot vide / dégénéré
+  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
+}
+
+/** Éléments du template demandés — vierge = [] (création déjà gérée en E01), inconnu = null. */
+export function templateElements(templateId: string): TemplateElement[] | null {
+  if (templateId === BLANK_TEMPLATE_ID) return [];
+  if (templateId === WEEKLY_GRID_TEMPLATE_ID) return assembleWeeklyGrid();
+  return null; // id hors lot gelé — refus visible côté appelant, jamais muet.
+}
+
+/** Décision Miro « insert in existing board » : translation PURE du lot pour que sa boîte
+ *  englobante soit centrée sur (centerX, centerY) monde — posés au centre du viewport visible. */
+export function placeAtCenter(elements: ReadonlyArray<TemplateElement>, centerX: number, centerY: number): TemplateElement[] {
+  const bounds = elementsBounds(elements);
+  if (!bounds) return []; // rien à poser → aucune pose partielle.
+  const dx = centerX - (bounds.x + bounds.w / 2);
+  const dy = centerY - (bounds.y + bounds.h / 2);
+  return elements.map((el) => ({ ...el, x: el.x + dx, y: el.y + dy }));
+}
diff --git a/app/web/tests/templates.test.ts b/app/web/tests/templates.test.ts
new file mode 100644
index 0000000..71e0dbb
--- /dev/null
+++ b/app/web/tests/templates.test.ts
@@ -0,0 +1,91 @@
+import assert from 'node:assert/strict';
+import { describe, it } from 'node:test';
+import {
+  BLANK_TEMPLATE_ID,
+  GRID_COLUMN_GAP,
+  GRID_COLUMN_WIDTH,
+  GRID_FRAME_HEIGHT,
+  TEMPLATE_CARDS,
+  WEEK_DAY_HEADERS,
+  WEEKLY_GRID_TEMPLATE_ID,
+  assembleWeeklyGrid,
+  elementsBounds,
+  placeAtCenter,
+  templateElements,
+} from '../src/templates';
+
+/**
+ * story-premier-lot-templates — pin du lot GELÉ et de la géométrie « Grille hebdomadaire »
+ * (module pur, hors DOM). Le gel des CARTES est une décision demandeur : toute dérive ici doit
+ * être une renégociation, pas un ajustement.
+ */
+describe('Templates — premier lot gelé et grille hebdomadaire', () => {
+  it('le lot fait exactement deux cartes, vierge en PREMIÈRE puis Grille hebdomadaire (REQ-01)', () => {
+    assert.equal(TEMPLATE_CARDS.length, 2); // lot gelé — aucun ajout sans renégociation demandeur.
+    assert.equal(TEMPLATE_CARDS[0].id, BLANK_TEMPLATE_ID);
+    assert.equal(TEMPLATE_CARDS[0].label, 'Créer un tableau vierge');
+    assert.equal(TEMPLATE_CARDS[1].id, WEEKLY_GRID_TEMPLATE_ID);
+    assert.equal(TEMPLATE_CARDS[1].label, 'Grille hebdomadaire');
+  });
+
+  it('vierge = aucun élément pré-assemblé (la création E01 existante reste inchangée)', () => {
+    assert.deepEqual(templateElements(BLANK_TEMPLATE_ID), []); // REQ-03.
+  });
+
+  it('id hors lot → null (refus visible, jamais muet)', () => {
+    assert.equal(templateElements('template-inexistant'), null);
+  });
+
+  it('grille assemblée : textes + formes seulement, tous des éléments canvas simples', () => {
+    const elements = assembleWeeklyGrid();
+    // 5 colonnes × (1 en-tête texte + 1 cadre rectangle) — aucun objet structuré.
+    assert.equal(elements.length, WEEK_DAY_HEADERS.length * 2);
+    for (const el of elements) {
+      assert.ok(el.type === 'text' || el.type === 'shape', `élément non simple : ${el.type}`);
+      assert.notEqual((el as { type: string }).type, 'image'); // jamais d'image dans le lot.
+    }
+  });
+
+  it('géométrie : en-têtes Lundi→Vendredi alignés en colonnes de gauche à droite (REQ-04)', () => {
+    const elements = assembleWeeklyGrid();
+    const texts = elements.filter((el) => el.type === 'text');
+    assert.deepEqual(texts.map((el) => el.payload.content), [...WEEK_DAY_HEADERS]); // ordre L→V.
+    // Une colonne par jour : chaque texte et son cadre partagent le même x, colonnes espacées d'un pitch constant.
+    const pitch = GRID_COLUMN_WIDTH + GRID_COLUMN_GAP;
+    const frames = elements.filter((el) => el.type === 'shape');
+    texts.forEach((text, index) => {
+      assert.equal(text.x, index * pitch);
+      const frame = frames[index]; // un cadre par colonne, même ordre L→V.
+      assert.equal(frame.payload.shape, 'rectangle'); // cadre de colonne sous l'en-tête.
+      assert.equal(frame.x, text.x);                   // aligné en colonne.
+      assert.ok(frame.y > text.y);                     // sous l'en-tête.
+    });
+  });
+
+  it('géométrie : chaque cadre porte la largeur/hauteur de colonne pinées', () => {
+    const frames = assembleWeeklyGrid().filter((el) => el.type === 'shape');
+    assert.equal(frames.length, WEEK_DAY_HEADERS.length);
+    for (const frame of frames) {
+      assert.equal(frame.w, GRID_COLUMN_WIDTH);
+      assert.equal(frame.h, GRID_FRAME_HEIGHT);
+    }
+  });
+
+  it('placeAtCenter : la boîte englobante du lot centré tombe sur le centre demandé', () => {
+    const elements = assembleWeeklyGrid();
+    const bounds = elementsBounds(elements)!;
+    const center = { x: -340.5, y: 912 }; // monde arbitraire — pur, aucune dépendance viewport.
+    const placed = placeAtCenter(elements, center.x, center.y);
+    const placedBounds = elementsBounds(placed)!;
+    assert.ok(Math.abs((placedBounds.x + placedBounds.w / 2) - center.x) < 1e-9);
+    assert.ok(Math.abs((placedBounds.y + placedBounds.h / 2) - center.y) < 1e-9);
+    // Translation pure : la forme relative du lot est conservée.
+    assert.equal(placed.length, elements.length);
+    assert.equal(bounds.w, placedBounds.w);
+    assert.equal(bounds.h, placedBounds.h);
+  });
+
+  it('placeAtCenter sur un lot vide → aucune pose (pas de pose partielle muette)', () => {
+    assert.deepEqual(placeAtCenter([], 100, 100), []);
+  });
+});
