/**
 * Multi-sélection canvas — pur, testable sans DOM (REQ-01 → REQ-06).
 * Coordonnées monde uniquement ; l'échelle viewport reste la responsabilité de viewport.ts.
 */

// Type-only : effacé à la compilation — pas de cycle runtime avec le composant rail.
import type { PendingTool } from './components/ToolRail';
import type { ElementPayload, ShapeKind } from './api';

export interface Point {
  x: number;
  y: number;
}

/** Rectangle monde axe-aligné : normalizeRect garantit des coins ordonnés (w, h ≥ 0). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Deux coins quelconques du geste → rectangle normalisé (drag vers le haut/gauche inclus). */
export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

/**
 * REQ-02 — règle de capture « traversé ou contenu » : toute intersection non vide
 * compte (intervalles fermés ; le simple effleurement d'un bord capture aussi).
 */
export function rectsIntersect(rect: Rect, box: Rect): boolean {
  return rect.x <= box.x + box.w && box.x <= rect.x + rect.w && rect.y <= box.y + box.h && box.y <= rect.y + rect.h;
}

/** REQ-02 — ids des éléments traversés OU contenus dans le rectangle du marquee. */
export function captureIds(boxes: ReadonlyArray<Rect & { id: string }>, rect: Rect): Set<string> {
  return new Set(boxes.filter((box) => rectsIntersect(rect, box)).map((box) => box.id));
}

/** REQ-03 — bascule unitaire : l'id entre ou sort, les autres restent intacts. */
export function toggleId(current: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Source minimale reçue par les helpers purs (BoardElement y satisfait structurellement). */
export interface ElementLike {
  id: string;
}

/** REQ-05 — tout sélectionner : tous les ids du board, verrous compris. La fonction reçoit les
 *  éléments eux-mêmes (revue VG-4) : le test « verrous compris » porte alors sur de vraies formes
 *  d'éléments plutôt que sur des ids déjà projetés côté appelant. */
export function selectAllIds(elements: ReadonlyArray<ElementLike>): Set<string> {
  return new Set(elements.map((element) => element.id));
}

/** Outil armable depuis la tool-rail ou un raccourci (REQ-09/REQ-11 — S4 ; H/V + recliquic — REQ-03
 *  story cycle de vie des outils). `select` = retour Sélection ; `hand` = mode navigation Miro
 *  (curseur grab, drag gauche panse, marquee désarmé) — ne pose jamais d'élément.
 *  E03/S3 : « comment » rejoint l'union — segment rail dégrisé à la livraison des épingles ;
 *  pas de raccourci clavier (ni Miro ni EXPERIENCE.md n'en nomment un).
 *  REQ-05 (story tracé au drag) : les 7 kinds du popover Formes rejoignent l'union — armables par
 *  le popover uniquement, sans raccourci clavier dédié (R/O/D gardent rectangle/ellipse/diamond).
 *  Story Pense-bête (REQ-10) : « sticky » rejoint l'union avec son raccourci N ; la couleur choisie
 *  dans le menu figé vit dans le pendingTool, pas ici — armer sans couleur ouvre simplement le menu.
 *  epic-cadre (story 1, REQ-04/REQ-05) : « frame » rejoint l'union avec son raccourci F libre —
 *  segment rail + clavier, tracé drag ou clic seul au choix.
 *  epic-import-tableau-miro (S1, REQ-01) : le TYPE D'ÉLÉMENT tableau rejoint l'union sous l'id
 *  DISTINCT « element-table » SANS raccourci clavier inventé (Never du plan) — armable par le
 *  segment Tableau de la tool-rail uniquement. Un ShapeKind 'table' existe DÉJÀ comme forme de
 *  contour : un id partagé ferait passer les deux par le même canal d'armement — la silhouette « Tableau »
 *  de la grille des formes serait remplacée par l'élément-table sans avertissement (régression
 *  silencieuse, revue S1). Le kind du pendingTool reste 'table',
 *  lu par elementTableArmed côté ToolRail. */
export type ArmableTool = 'select' | 'text' | ShapeKind | 'comment' | 'hand' | 'sticky' | 'frame' | 'element-table';

/** Correspondance des touches d'armement Miro-like (EXPERIENCE.md Interaction Primitives).
 *  REQ-03 : `h` active le mode Hand, `v` y revient — bascule Sélection ⇄ Hand hors zone de saisie.
 *  Story Pense-bête (REQ-10) : `n` arme le pense-bête ; la couleur vient du menu figé ensuite. */
const ARM_SHORTCUTS: Readonly<Record<string, ArmableTool>> = { v: 'select', h: 'hand', t: 'text', r: 'rectangle', o: 'ellipse', d: 'diamond', n: 'sticky', f: 'frame' };

/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06 + garde Never Suppr, revue VG-1).
 *  S4 : un objet `{ arm }` porte l'armement V/T/R/O/D — les actions existantes gardent leur forme chaîne.
 *  story copier/coller : `'copy' | 'paste' | 'cut' | 'duplicate'` portent Ctrl/Cmd+C·V·X·D hors zone de
 *  saisie (renégociation demandeur 2026-12-12 — la note S4 « Ctrl+D jamais détourné » ne vaut plus que
 *  HORS champ éditable ; dans un champ ces raccourcis natifs navigateur restent intacts). */
export type BoardKeyAction = 'clear-selection' | 'select-all' | 'delete-selection' | 'undo' | 'redo'
  | 'copy' | 'paste' | 'cut' | 'duplicate'
  | 'copy-style' | 'paste-style' | 'copy-png'
  | 'z-front' | 'z-forward' | 'z-back' | 'z-backward'
  // Menu clic droit parité Miro (REQ-21/REQ-22) : raccourcis des réglages bascules + « Tout afficher ».
  | 'toggle-grid' | 'toggle-comments' | 'fit-all'
  | { arm: ArmableTool };

/**
 * Décide de l'action board pour un évènement : Échap vide la sélection ;
 * Ctrl/Cmd+A (hors zone de saisie) tout sélectionne — dans une zone de saisie,
 * le Ctrl+A natif du champ est préservé. S4 (REQ-11) : V/T/R/O/D hors zone de saisie et sans
 * modificateur arment l'outil correspondant ; REQ-03 (story cycle de vie des outils) y ajoute
 * H → Hand — les raccourcis navigateur/système restants (Ctrl+T, AltGr…)
 * ne sont jamais détournés.
 *
 * story copier/coller — renégociation demandeur 2026-12-12 (parité Miro) : Ctrl/Cmd+C·V·X·D HORS
 * zone de saisie passent au presse-papiers du board (`copy`/`paste`/`cut`/`duplicate`) ; dans une zone
 * éditable ces quatre combinaisons restent NATIVES du navigateur (copier/coller d'un texte intact, même
 * doctrine que l'undo natif), et sans modificateur C/X rien n'est détourné — V/D gardent leur armement
 * S4 existant.
 *
 * Suppression groupée AU CLAVIER — renégociation demandeur 2026-12-11 (parité Miro) : la
 * contrainte Never « pas de suppression groupée au clavier » (revue VG-1) est annulée ;
 * `delete-selection` part dès qu'au moins un élément est sélectionné et la vue route toute taille
 * par le pipeline groupe de la barre d'actions — verrous autrui laissés intacts et nommés au toast
 * (INV-2), jamais d'échec muet. Ctrl/Meta+Suppr restent le raccourci natif du navigateur.
 *
 * epic-historique-restaurable (story 1, REQ-08) : Ctrl/Cmd+Z annule (`undo`), Ctrl/Cmd+Y et
 * Ctrl/Cmd+Maj+Z rétablissent (`redo`) — décision demandeur 2026-12-12, les DEUX variantes redo
 * honorées. Même garde « jamais depuis une zone de saisie » que le reste : dans un champ éditable,
 * l'undo natif du navigateur reste intact.
 *
 * Menu clic droit parité Miro (story story-menu-clic-droit-parite-miro, REQ-21/REQ-22) :
 * G → `toggle-grid`, Maj+C → `toggle-comments` et Alt+1 → `fit-all` — jamais depuis une zone de
 * saisie ni avec Ctrl/Meta maintenu (les raccourcis navigateur/système restent préservés).
 */
export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean; selectionSize: number; alt?: boolean; shift?: boolean }): BoardKeyAction | null {
  if (input.key === 'Escape') return 'clear-selection'; // REQ-06
  if (!input.inField && input.ctrlOrMeta && input.key.toLowerCase() === 'a') return 'select-all'; // REQ-05
  // REQ-08 — annulation/rétablissement PERSONNELS : hors champ éditable uniquement ; `shift` ne change
  // rien sans Ctrl/Meta (Ctrl+Z seul = undo, Ctrl+Maj+Z comme Ctrl+Y = redo).
  if (!input.inField && input.ctrlOrMeta) {
    const key = input.key.toLowerCase();
    if (key === 'z') return input.shift ? 'redo' : 'undo'; // Ctrl/Cmd+Z · Ctrl/Cmd+Maj+Z
    if (key === 'y') return 'redo'; // Ctrl/Cmd+Y — variante Miro honorée aussi
    // story copier/coller (REQ-01..REQ-04/REQ-08/REQ-09) — presse-papiers de session : les quatre combos
    // Miro hors zone de saisie. La garde `selectionSize` n'est PAS ici : le mapping est pur, la vue décide
    // du no-op silencieux (REQ-10 « aucune émission serveur » presse-papiers/sélection vide).
    // Plan menu ⋮ (M-2/M-3) : variantes Miro avec Alt (style) et Shift (PNG) — CapsLock seul (shift faux/absent)
    // continue de produire 'copy' / 'paste'.
    if (key === 'c') {
      if (input.alt && !input.shift) return 'copy-style';
      if (input.shift && !input.alt) return 'copy-png';
      if (!input.alt && !input.shift) return 'copy';
      return null;
    }
    if (key === 'v') {
      if (input.alt && !input.shift) return 'paste-style';
      if (!input.alt && !input.shift) return 'paste';
      return null;
    }
    if (key === 'x') return 'cut';
    if (key === 'd') return 'duplicate'; // renégociation 2026-12-12 — Ctrl/Cmd+D board hors champ ; dans un champ il reste natif.
  }
  if (!input.inField && !input.ctrlOrMeta && !input.alt) {
    // M-4 — raccourcis Miro d'ordre d'empilement : PgUp/PgDn (+ Shift pour pas unitaire) ;
    // jamais avec Ctrl/Meta (navigation d'onglets navigateur préservée) ni dans un champ éditable.
    if (input.key === 'PageUp') return input.shift ? 'z-forward' : 'z-front';
    if (input.key === 'PageDown') return input.shift ? 'z-backward' : 'z-back';
  }
  if (!input.inField && !input.ctrlOrMeta && input.key === 'Delete') {
    // Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board (revue EDGE-9).
    return 'delete-selection'; // renégociation demandeur 2026-12-11 — mono ET multi comme Miro
  }
  // Menu clic droit parité Miro (REQ-22) : Alt+1 « Tout afficher » — hors champ éditable, sans Ctrl/Meta.
  // (AltGr des claviers FR porte altKey ; seul '1' exact est détourné.)
  if (!input.inField && input.alt && !input.ctrlOrMeta && input.key === '1') return 'fit-all';
  // REQ-11 — armement V/T/R/O/D : jamais depuis une zone de saisie, ni avec Ctrl/Meta/Alt maintenu
  // (Ctrl+T etc. = raccourcis navigateur préservés ; Alt inclut AltGr des claviers FR).
  // story copier/coller 2026-12-12 : Ctrl/Cmd+C·V·X·D sont désormais détournés hors champ éditable —
  // le « Ctrl+D navigateur préservé » de S4 ne visait que le mode sans modificateur et la zone de
  // saisie, tous deux inchangés ici.
  if (!input.inField && !input.ctrlOrMeta && !input.alt) {
    // Menu clic droit parité Miro (REQ-22) — hors champ éditable, sans Ctrl/Meta/Alt :
    // G bascule « Afficher le quadrillage », Maj+C bascule « Afficher les commentaires du tableau ».
    if (input.key.toLowerCase() === 'g') return 'toggle-grid';
    if (input.shift && input.key.toLowerCase() === 'c') return 'toggle-comments';
    const tool = ARM_SHORTCUTS[input.key.toLowerCase()];
    if (tool) return { arm: tool };
  }
  return null;
}

/** Entrée d'un drag groupé attendue par la persistance (même forme que DragEntry côté vue). */
export interface CommitEntry {
  id: string;
  startX: number;
  startY: number;
}

/** Résultat du commit groupé : `ok` seulement si tous les patches ont réussi ; `persisted` =
 *  nombre d'éléments en tête de séquence effectivement patchés côté serveur (= index du premier
 *  élément JAMAIS parvenu au serveur). */
export interface CommitResult {
  ok: boolean;
  persisted: number;
}

/**
 * Persistance du drag groupé (REQ-04, ELN-1 élargi) : un patch par élément réellement
 * déplacé — `apply` retourne false sur refus serveur. Premier refus → la séquence s'arrête,
 * les éléments suivants ne sont PAS tentés ; ceux déjà persistés conservent leur nouvelle
 * position côté serveur (persistance partielle assumée — décision demandeur 2026-12-09, Q1a).
 * `persisted` permet à la vue de remettre localement sa position de départ tout élément JAMAIS
 * parvenu au serveur : hors ligne, refreshElements() ne peut pas realigner — sans ce repli local
 * l'écran afficherait des positions non persistées jusqu'au rechargement (ELN-1 / F3,
 * revue ADV-1 itération 1 / EDGE-10 / VG-5). Pure vis-à-vis du réseau : la politique est
 * testable hors DOM (revue VG-2).
 */
export async function commitGroupDrag(
  entries: ReadonlyArray<CommitEntry>,
  dx: number,
  dy: number,
  apply: (id: string, position: { x: number; y: number }) => Promise<boolean>,
): Promise<CommitResult> {
  let persisted = 0;
  for (const entry of entries) {
    const ok = await apply(entry.id, { x: entry.startX + dx, y: entry.startY + dy });
    if (!ok) return { ok: false, persisted };
    persisted += 1;
  }
  return { ok: true, persisted };
}

/** Élément source du plan de drag groupé — structurel, sans importer BoardElement dans le pur. */
export interface DragPlanSource extends ElementLike {
  x: number;
  y: number;
  lockLevel?: string;
  lockedBy?: string | null;
}

/** Partition d'un drag groupé : seuls les déverrouillés avancent ; le toast nommé des verrous
 *  laissés en place est agrégé ici pour être testable hors DOM (décision demandeur 2026-12-08 —
 *  la politique vivait inline dans CanvasBoard.tsx sans couverture : revue VG-3).
 *  Positions de départ RONDIES : REQ-04 « positions monde entières » tenue même quand le posage
 *  a créé des coordonnées flottantes (revue ADV-7 / EDGE-11 itération 1). */
export interface GroupDragPlan {
  moving: CommitEntry[];
  /** Toast nommé des verrous laissés en place — null si aucun verrou dans le geste. Émis par la
   *  vue au premier mouvement confirmé (revue ADV-1 itération 0). */
  lockNote: string | null;
}

export function planGroupDrag(elements: ReadonlyArray<DragPlanSource>, selectedIds: ReadonlySet<string>): GroupDragPlan {
  const moving: CommitEntry[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if (!selectedIds.has(element.id)) continue;
    if ((element.lockLevel ?? 'none') === 'none') {
      moving.push({ id: element.id, startX: Math.round(element.x), startY: Math.round(element.y) });
    } else {
      owners.add(element.lockedBy ?? '—'); // verrou sans poseur connu → repli « — » (matrice INV-2)
    }
  }
  const lockNote =
    owners.size > 0 && moving.length > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) en place pendant le déplacement.`
      : null;
  return { moving, lockNote };
}

/**
 * Encre du texte interne d'une forme selon la LUMINANCE de son remplissage (revue quick
 * indépendante, finding 2) : les formes E02 héritées portent un fill ENCRE sombre (#1f2328) — une
 * encre sombre fixée y serait illisible ; l'encre s'inverse donc sur fonds sombres. Les posages
 * récents (blanc paritaire Miro, REQ-07) gardent l'encre sombre DESIGN.md.
 */
export function shapeInk(fillColor: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(fillColor);
  if (!match) return '#1f2328'; // couleur non parseable : encre sombre DESIGN.md par défaut.
  const hex = match[1];
  const channel = (offset: number) => parseInt(hex.slice(offset, offset + 2), 16) / 255;
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return luminance > 0.35 ? '#1f2328' : '#f7f7f5'; // fond clair → encre sombre ; fond sombre → encre claire.
}

/**
 * Projetage d'un armement rail/clavier sur l'état `pendingTool` du board — pur et testable hors
 * DOM (déménagé de ToolRail.tsx pour la story « tracé au drag » ; re-exporté par le rail). Aucun
 * changement de comportement : `select`/`hand` n'arment aucun outil posant, le commentaire E03
 * garde sa forme sans shape par défaut.
 */
export function pendingToolFromArm(tool: ArmableTool): PendingTool | null {
  if (tool === 'select') return null;
  // REQ-03 : le mode Hand est une navigation pure — il ne pose jamais d'élément, aucun pendingTool.
  if (tool === 'hand') return null;
  if (tool === 'text') return { kind: 'text' };
  // E03/S3 : le commentaire armé ouvre un composeur au clic — pas de shape par défaut.
  if (tool === 'comment') return { kind: 'comment' };
  // Story Pense-bête (REQ-10) : armement SANS couleur — la vue ouvre le menu des 16 couleurs figées ;
  // chaque swatch re-projette l'armement AVEC sa couleur via onArmSticky (ToolRail).
  if (tool === 'sticky') return { kind: 'sticky' };
  // epic-cadre (REQ-04/REQ-05) : le cadre armé se trace ou se pose au clic — pas de champ par défaut.
  if (tool === 'frame') return { kind: 'frame' };
  // epic-import-tableau-miro (S1, REQ-01) : LE TYPE D'ÉLÉMENT tableau s'arme en {kind:'table'} via
  // l'id d'armement DISTINCT « element-table » — le ShapeKind 'table' (contour du popover Formes)
  // garde son chemin naturel vers le repli shape. Partage de l'id = régression silencieuse (revue S1).
  if (tool === 'element-table') return { kind: 'table' };
  return { kind: 'shape', shape: tool };
}

// ---------- epic-cadre story 2 (REQ-01..REQ-05) : formats FIGÉS du menu Cadre ----------

/** Identifiant d'un format du menu figé des cadres — « custom » (Personnalisé) conserve le geste
 *  libre de la story 1 ; les huit autres portent des dimensions fixes (Design Notes). */
export type FrameFormatId = 'custom' | 'a4' | 'letter' | '16x9' | '4x3' | '1x1' | 'mobile' | 'tablet' | 'desktop';

/** REGISTRE PUR des neuf entrées du menu, dans l'ordre exact REQ-02 : Personnalisé d'abord,
 *  formats fixes ensuite. AUCUNE ligne sous licence Miro (ni Diapositives, ni Diagramme/Engage,
 *  ni Activités Engage, ni Prototype — décision demandeur 2026-12-11) : la liste est close par ce
 *  tableau et testée à l'identique. Source de vérité unique des proportions du menu. */
export const FRAME_FORMATS: ReadonlyArray<{ id: FrameFormatId; label: string }> = [
  { id: 'custom', label: 'Personnalisé' },
  { id: 'a4', label: 'A4' },
  { id: 'letter', label: 'Lettre' },
  { id: '16x9', label: '16:9' },
  { id: '4x3', label: '4:3' },
  { id: '1x1', label: '1:1' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'tablet', label: 'Tablette' },
  { id: 'desktop', label: 'Bureau' },
];

/** Tailles monde des formats fixes (points papier pour A4/Lettre, alignements écran nommés — Design
 *  Notes story 2 ; ajustables au raffinage visuel). « custom » est ABSENT : pas de taille fixe,
 *  le geste libre de la story 1 prime. Toutes les valeurs sont des entiers monde. */
const FRAME_FORMAT_SIZES: Readonly<Record<string, { w: number; h: number }>> = {
  a4: { w: 595, h: 842 },     // points papier ISO 210×297 mm (portrait)
  letter: { w: 612, h: 792 }, // points US Letter 8.5×11 in (portrait)
  '16x9': { w: 960, h: 540 }, // aligné FRAME_DEFAULTS serveur de la story 1
  '4x3': { w: 800, h: 600 },
  '1x1': { w: 720, h: 720 },
  mobile: { w: 390, h: 844 },
  tablet: { w: 820, h: 1180 },
  desktop: { w: 1280, h: 800 },
};

/** Dimensions monde d'un format fixe — `null` pour Personnalisé ET tout id inconnu (« jamais
 *  deviné »). Lookup PROTOTYPAGE-SÛRE (revue quick F2) : `Object.hasOwn` écarte les clés héritées
 *  d'Object.prototype ('constructor', 'toString', '__proto__') qui sinon résoudreient une fonction
 *  truthy et fuiraient un {w: NaN, h: NaN} au Math.round. */
export function frameFormatSize(formatId: FrameFormatId | null | undefined): { w: number; h: number } | null {
  if (!formatId || !Object.hasOwn(FRAME_FORMAT_SIZES, formatId)) return null;
  const size = FRAME_FORMAT_SIZES[formatId];
  return { w: Math.round(size.w), h: Math.round(size.h) };
}

/** Re-armement PUR avec le format choisi depuis les tuiles du menu figé — miroir de l'armement AVEC
 *  payload des swatches sticky (contract « seul un choix de tuile arme », REQ-01 gelé). Le cadre armé
 *  reste actif tant qu'il n'est pas posé ; choisir une autre tuile re-projette l'armement. */
export function pendingToolFromFrameFormat(format: FrameFormatId): PendingTool {
  return { kind: 'frame', format };
}

// ---------- Story cycle de vie des outils (REQ-01, renégociation demandeur 2026-12-11) ----------

/**
 * REQ-01 — « outils à usage unique » façon Miro : après un posage déclenché par l'outil armé,
 *  le cycle repart de Sélection (`null`) ; un posage REFUSÉ côté serveur (toast nommé INV-2)
 *  consomme aussi l'outil. Moment du geste selon la forme posante (story tracé au drag) : au CLIC
 *  pour le texte et le commentaire, depuis le fond comme depuis un élément ; à la FIN DU GESTE
 *  (relâcher — gesture tracé OU clic seul ≤ seuil) pour les formes tracées. Exception E03 non
 *  renégociée : le commentaire reste consommé à sa source par son composeur.
 */
export function pendingToolAfterPlacement(tool: PendingTool | null): PendingTool | null {
  return tool !== null && tool.kind === 'comment' ? tool : null;
}

// ---------- S6 (REQ-15/REQ-16) : barre d'actions contextuelle ancrée sur la sélection ----------

/** Écart vertical entre la boîte écran de la sélection et la barre / la pastille ⋯ (px écran). */
export const ACTION_BAR_GAP_PX = 8;

/** Marge de confinement horizontale : la barre reste entièrement dans le conteneur (matrice REQ-15
 *  « entièrement visible dans le canvas, bornes clampées »). */
const PLACEMENT_EDGE_PAD_PX = 8;

/** Dimensions supposées de la pastille repliée « ⋯ » — à garder synchronisées avec le CSS
 *  `.selection-pill.action-pill` (le pur doit predire le rendu réel, pas l'inverse).
 *  epic-toolbar-contextuel-element S1 : la barre plate devient une PILULE contextuelle ancrée ;
 *  les dimensions de repli sont inchangées. */
export const COLLAPSED_ACTION_BAR_SIZE = { width: 36, height: 36 };

/** Rendu du planner d'ancrage : côté vertical ('above' par défaut, 'below' si la place au-dessus
 *  manque), centre horizontal clampé dans le conteneur (CSS left + translateX(-50%)), top de la
 *  barre une fois l'écart appliqué, et repli en pastille ⋯ quand la barre pleine ne tient pas
 *  horizontalement entre les bords au placement clampé (décision d'intention 2026-12-10 —
 *  le manque de place réel est LE signal de repli, pas un breakpoint fixe). */
export interface ActionBarPlan {
  placement: 'above' | 'below';
  centerX: number;
  top: number;
  collapsed: boolean;
}

/** Bornes sûres : si l'intervalle s'inverse (conteneur plus étroit que la barre), repli sur le milieu. */
function clampCenter(center: number, min: number, max: number): number {
  if (max < min) return (min + max) / 2;
  return Math.min(Math.max(center, min), max);
}

/** Ancrage pur de la barre d'actions sur l'union des boîtes écran de la sélection.
 *  Coordonnées écran relatives au conteneur ; le planner ne connaît ni DOM ni viewport —
 *  la vue projette (elementWorldBox → toScreen) et peint le résultat en mutation directe. */
/** Zone droite OCCUPÉE par .tool-rail-stack à l'écran (mesuré : rail left=12, cartes ~58 px larges → bord
 *  droit ≈ 70 ; +6 de respiration). Retours demandeur 2026-12-13 : la pilule chevauchait le rail en fenêtre
 *  étroite — les clics sur ses contrôles gauches (icône Type d'élément en tête) étaient INTERCEPTÉS par un
 *  bouton du rail (preuve elementFromPoint → BUTTON.rail-btn, spec e2e de non-régression), déselectant
 *  l'élément et faisant disparaître la barre. Le planner garde-maintient désormais la pilule à DROITE
 *  de cette zone quand la place le permet. */
export const TOOL_RAIL_ZONE_RIGHT_PX = 76;

export function planActionBarPlacement(
  unionScreenRect: Rect,
  containerSize: { width: number; height: number },
  barSize: { width: number; height: number },
): ActionBarPlan {
  // Repli dynamique : la barre pleine ne tient pas horizontalement entre les bords du conteneur.
  const collapsed = barSize.width + 2 * PLACEMENT_EDGE_PAD_PX > containerSize.width;
  const effectiveW = collapsed ? COLLAPSED_ACTION_BAR_SIZE.width : barSize.width;
  const effectiveH = collapsed ? COLLAPSED_ACTION_BAR_SIZE.height : barSize.height;

  // Near-edge haut : la place au-dessus est insuffisante → la barre passe EN DESSOUS de la boîte.
  const placement: 'above' | 'below' = unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH >= 0 ? 'above' : 'below';
  let top = placement === 'above'
    ? unionScreenRect.y - ACTION_BAR_GAP_PX - effectiveH
    : unionScreenRect.y + unionScreenRect.h + ACTION_BAR_GAP_PX;
  // Garde verticale (revue S6 EDGE-2) : une sélection haute ET grande peut déborder aussi en dessous —
  // le `top` est borné pour que la barre reste ENTIÈREMENT dans le conteneur (REQ-15), au prix d'un
  // chevauchement visuel de la boîte en cas extrême plutôt qu'un clippage par overflow:hidden.
  top = Math.min(Math.max(top, PLACEMENT_EDGE_PAD_PX), containerSize.height - PLACEMENT_EDGE_PAD_PX - effectiveH);

  // Garde-maintien ANTI-RAIL (retours demandeur 2026-12-13) : la marge gauche remonte au-delà du tool-rail
  // SI ET SEULEMENT SI cela tient dans le conteneur — en fenêtre trop étroite, on retombe sur le clamp historique.
  const maxCenter = containerSize.width - PLACEMENT_EDGE_PAD_PX - effectiveW / 2;
  const railSafeMin = TOOL_RAIL_ZONE_RIGHT_PX + effectiveW / 2;
  const minCenter = railSafeMin <= maxCenter ? railSafeMin : PLACEMENT_EDGE_PAD_PX + effectiveW / 2;
  const centerX = clampCenter(
    unionScreenRect.x + unionScreenRect.w / 2,
    minCenter,
    maxCenter,
  );
  return { placement, centerX, top, collapsed };
}

/** Nature de l'action groupe exécutée depuis la barre contextuelle (S6). */
export type BulkActionKind = 'color' | 'lockSimple' | 'lockProtected' | 'unlock' | 'delete';

/** Élément source du planner d'action groupe — structurel, même sort que DragPlanSource. */
export interface BulkPlanSource extends ElementLike {
  /** 'text' | 'shape' | 'image' : la couleur ne cible que textes et formes (pas de payload color image). */
  type: string;
  lockLevel?: string;
  lockedBy?: string | null;
}

export interface BulkActionPlan {
  /** Ids éligibles, dans l'ordre d'exécution séquentiel « premier refus → arrêt » (politique Q1a). */
  targets: string[];
  /** Toast nommé agrégé des éléments laissés intacts — null quand tout suit (calque planGroupDrag :
   *  émis une fois, jamais par élément). */
  lockNote: string | null;
}

/** Élément protégé posé par un AUTRE membre : refus serveur garanti (refusesProtected côté serveur)
 *  — jamais ciblé par aucune action groupe (INV-2). Un verrou simple, ou le propre protégé du
 *  poseur courant, reste modifiable (« réversible par tous », E02 préservé). */
function isForeignProtected(element: BulkPlanSource, pseudo: string | null): boolean {
  return element.lockLevel === 'protected' && element.lockedBy !== pseudo;
}

/** Planner d'action groupe calqué sur planGroupDrag : partition éligibles / laissés intacts.
 *  - color : textes/formes DÉVERROUILLÉS seulement (images exclues en silence — pas de payload
 *    color ; verrous cités au toast nommé, même doctrine que le mono E02 où les swatches se
 *    désactivent dès qu'un verrou est posé) ;
 *  - lockSimple / lockProtected / unlock / delete : tout sauf protégé autrui — le serveur refuse
 *    déjà ces PATCH/DELETE (refusesProtected), le repli « — » agrège les poseurs anonymes. */
export function planBulkAction(
  elements: ReadonlyArray<BulkPlanSource>,
  selectedIds: ReadonlySet<string>,
  action: BulkActionKind,
  pseudo: string | null,
): BulkActionPlan {
  const targets: string[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if (!selectedIds.has(element.id)) continue;
    let eligible: boolean;
    switch (action) {
      case 'color':
        eligible = (element.type === 'text' || element.type === 'shape') && (element.lockLevel ?? 'none') === 'none';
        if (!eligible && element.lockLevel !== undefined && element.lockLevel !== 'none' && (element.type === 'text' || element.type === 'shape')) {
          owners.add(element.lockedBy ?? '—'); // texte/forme verrouillé laissé intact → nommé au toast
        }
        break; // image non ciblée : exclusion silencieuse (aucun payload color), jamais citée.
      default:
        eligible = !isForeignProtected(element, pseudo);
        if (!eligible) owners.add(element.lockedBy ?? '—');
    }
    if (eligible) targets.push(element.id);
  }
  // Formulation neutre sur la suite (revue S6 ADV-4/EDGE-1) : aucune affirmation « le reste suit » —
  // une sélection entièrement protégée autrui produit des cibles vides et un toast mensonger.
  // Le toast nommé reste émis dès qu'un verrou est laissé intact : jamais d'échec muet (INV-2).
  const lockNote =
    owners.size > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) intact(s).`
      : null;
  return { targets, lockNote };
}

/** État actif d'un swatch en mode groupe (revue S6 VG-1) : l'anneau ne s'affiche que s'il existe au
 *  moins une cible couleur ET toutes les cibles la partagent — dérivation extraite du composant vers
 *  le harnais pur (precedent planGroupDrag extrait « pour la politique sans couverture », revue VG-3). */
export function swatchColorActive(
  targets: ReadonlyArray<string>,
  elements: ReadonlyArray<ElementLike & { payload?: { color?: unknown } }>,
  color: string,
): boolean {
  if (targets.length === 0) return false;
  const byId = new Map(elements.map((element) => [element.id, element]));
  return targets.every((id) => byId.get(id)?.payload?.color === color);
}

/** Résultat du commit groupe : `ok` seulement si toutes les cibles ont réussi ; `done` = nombre
 *  effectivement persisté avant l'arrêt éventuel. */
export interface BulkCommitResult {
  ok: boolean;
  done: number;
}

/** Exécuteur séquentiel « premier refus → arrêt » des actions groupe (calque commitGroupDrag —
 *  politique Q1a actée 2026-12-09, reprise sans innovation pour S6) : un appel par cible ; au premier
 *  refus (retour false — toast serveur déjà émis par la vue), les cibles suivantes NE sont pas
 *  tentées. Persistance partielle assumée ; refreshElements() realigne l'affichage (INV-2 /
 *  matrice « Refus mid-séquence »). Pur vis-à-vis du réseau : testable hors DOM. */
export async function commitBulkAction(
  targets: ReadonlyArray<string>,
  apply: (id: string) => Promise<boolean>,
): Promise<BulkCommitResult> {
  let done = 0;
  for (const id of targets) {
    const ok = await apply(id);
    if (!ok) return { ok: false, done };
    done += 1;
  }
  return { ok: true, done: targets.length };
}

/**
 * Exécuteur PARALLÈLE des suppressions groupees (renegociation demandeur 2026-12-11 — latence du
 * bouton « Supprimer » : la sequence serie d'UN DELETE par cible coutait un roundtrip visible par
 * objet). Toutes les cibles sont lancées ensemble ; chaque échec est porté indépendamment (le mutateur
 * capture sa propre erreur — jamais de rejet propage) et ne bloque pas les autres : une suppression
 * est independante, la politique « premier refus → arret » n'a pas d'objet ici. Le retour agrège :
 * `ok` seulement si toutes ont passe, `done` = nombre confirme par le serveur ; sur echec partiel
 * la vue realigne par refreshElements() (les refusees reviennent) et nomme le motif au toast.
 * Pur vis-a-vis du reseaud : testable hors DOM (doctrine VG).
 */
export async function commitBulkParallel(
  targets: ReadonlyArray<string>,
  apply: (id: string) => Promise<boolean>,
): Promise<BulkCommitResult> {
  const results = await Promise.all(targets.map((id) => apply(id)));
  const done = results.filter(Boolean).length;
  return { ok: done === targets.length, done };
}

// ---------- story-redimensionnement-elements (REQ-01 → REQ-06) : poignées de coin, Alt pour les proportions ----------

/** Plancher et plafond de dimension répliqués côté client du clamp serveur 16–4096 (`clampDim`,
 *  elements-routes). Les DEUX bornes sont répliquées : sans le plafond, une frame > 4096 serait
 *  ramenée par le serveur en gardant x/y — l'ancre dériverait de tout l'excédent et l'élément
 *  « clignoterait » au relâcher (revue ADV-3). */
export const MIN_DIMENSION = 16;
export const MAX_DIMENSION = 4096;

/** Poignée de coin posée aux coins de la boîte englobante (DESIGN.md selection-frame ; décision
 *  demandeur 2026-12-10 — option B façon Miro : un seul cadre + 4 poignées, jamais N jeux). */
export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

/** Les quatre coins dans un ordre de rendu stable. `n`/`s` nomment le bord VERTICAL que la poignée
 *  déplace (haut/bas), `w`/`e` le bord HORIZONTAL (gauche/droite) — convention Miro/OS. */
export const RESIZE_CORNERS: readonly ResizeCorner[] = ['nw', 'ne', 'sw', 'se'];

/** Élément source du geste de redimensionnement — structurel ; x/y/w/h sont la boîte monde déjà
 *  résolue côté vue (elementWorldBox : dimensions stockées sinon repli DOM mesuré). */
export interface ResizePlanSource extends ElementLike {
  /** Seules les shapes, images et pense-bêtes se redimensionnent : le texte garde sa largeur
   *  automatique et ne porte jamais de poignée, ni n'entre dans l'ensemble patché (REQ-06).
   *  Le sticky est admis par la story Pense-bête (REQ-11) avec sa politique « carré verrouillé » ;
   *  l'émoji OpenMoji rejoint le ratio libre de l'image (story Émojis, REQ-15) ; le cadre rejoint
   *  l'ensemble au RATIO LIBRE comme l'image — epic-cadre story 4 (REQ-12), aucune politique
   *  supplémentaire (l'Alt groupé conserve déjà ses proportions d'origine). Le TABLEAU rejoint au ratio
   *  libre également — epic-import-tableau-miro S1 INV-B1 : élément ordinaire, redimensionné comme les autres. */
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lockLevel?: string;
  lockedBy?: string | null;
}

/** Instantané de départ d'un élément du geste — base des frames live, du rendu entier et du rollback. */
export interface ResizeEntry {
  id: string;
  startX: number;
  startY: number;
  startW: number;
  startH: number;
  /** Politique de ratio (story Pense-bête REQ-11 + parité Miro large/carré) : absente/false = les deux
   *  axes suivent leurs facteurs libres ; true = ratio d'origine `startW / startH` verrouillé (échelle
   *  uniforme imposée à computeResizeFrame — carré pour 200×200, 5:3 pour 300×180). */
  lockedAspect?: boolean;
}

/** Partition du geste de redimensionnement (calque GroupDragPlan : politique testable hors DOM). */
export interface GroupResizePlan {
  entries: ResizeEntry[];
  /** Toast nommé des verrous laissés en place — null si aucun verrou dans le geste. Émis par la vue
   *  au premier mouvement confirmé, même doctrine différée que le drag groupé. */
  lockNote: string | null;
}

/** REQ-01 / REQ-06 — partition de l'ensemble redimensionnable : shapes/images/pense-bêtes/émojis
 *  SÉLECTIONNÉS ET DÉVERROUILLÉS seulement (même garde que planGroupDrag ; invariant « verrous
 *  respectés comme sur le drag de déplacement »). Le texte est exclu même sélectionné — aucune
 *  poignée, aucune cible. Le cadre rejoint l'ensemble au ratio libre — epic-cadre story 4
 *  (REQ-12) : CONTRAT gelé, « resize ≠ portage » — ce chemin n'étend JAMAIS via withFrameMembers,
 *  redimensionner un cadre ne touche QUE son rectangle ; ses membres restent en place avec leurs
 *  pointeurs frameId intacts (INV-C1/C2), l'appartenance se décidant uniquement à la pose (REQ-09).
 *  Géométries de départ RONDIES : « coordonnées monde entières » tenue dès la base du geste. */
export function planGroupResize(
  elements: ReadonlyArray<ResizePlanSource>,
  selectedIds: ReadonlySet<string>,
): GroupResizePlan {
  const entries: ResizeEntry[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if (!selectedIds.has(element.id)) continue;
    if (element.type !== 'shape' && element.type !== 'image' && element.type !== 'sticky' && element.type !== 'emoji' && element.type !== 'frame' && element.type !== 'table') continue; // REQ-06 — le texte n'est jamais redimensionnable ; Pense-bête, Émojis OpenMoji, cadre (REQ-12) et tableau (INV-B1 S1) admis.
    if ((element.lockLevel ?? 'none') === 'none') {
      const entry: ResizeEntry = {
        id: element.id,
        startX: Math.round(element.x),
        startY: Math.round(element.y),
        startW: Math.round(element.w),
        startH: Math.round(element.h),
      };
      if (element.type === 'sticky') entry.lockedAspect = true; // REQ-11 + parité Miro — le sticky verrouille son ratio startW / startH.
      entries.push(entry);
    } else {
      owners.add(element.lockedBy ?? '—'); // verrou sans poseur connu → repli « — » (calque planGroupDrag)
    }
  }
  const lockNote =
    owners.size > 0 && entries.length > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) en place pendant le redimensionnement.`
      : null;
  return { entries, lockNote };
}

/** Géométrie live d'un élément du geste — coordonnées monde entières prêtes pour le rendu et le PATCH. */
export interface ResizeFrame {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** REQ-02 / REQ-03 — frame live du geste depuis la position monde du pointeur.
 *  Échelle groupée : les facteurs sont dérivés du pointeur contre la boîte englobante au départ ;
 *  chaque élément se redimensionne vers son PROPRE coin d'ancre (l'opposé de la poignée tirée,
 *  fixe géométriquement — option B). Sans Alt, les deux axes suivent indépendamment leurs facteurs ;
 *  avec Alt, un facteur uniforme tiré de l'axe dominant du geste conserve les proportions d'origine
 *  (REQ-03 « hauteur dérivée de la largeur ou inverse »). Plancher MIN_DIMENSION répliqué par axe
 *  et par élément — le plafond n'est gouverné que par le clamp serveur.
 *
 * Story Pense-bête (REQ-11) : les entrées `lockedSquare` subissent EN PLUS une contrainte uniforme
 * indépendante d'Alt — côté = la PLUS GRANDE des deux dimensions obtenues (« couvre » au minimum le
 *  geste, jamais de rétrécissement en dessous), plancher MIN_DIMENSION conservé ; l'ancre au coin
 *  opposé reste celle livrée. Les shapes/images gardent exactement le comportement existant. */
export function computeResizeFrame(
  entries: ReadonlyArray<ResizeEntry>,
  corner: ResizeCorner,
  pointer: Point,
  altKey: boolean,
): ResizeFrame[] {
  if (entries.length === 0) return [];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const entry of entries) {
    minX = Math.min(minX, entry.startX);
    minY = Math.min(minY, entry.startY);
    right = Math.max(right, entry.startX + entry.startW);
    bottom = Math.max(bottom, entry.startY + entry.startH);
  }

  // Le bord tiré suit le pointeur exactement en coordonnées monde — rendu entier arrondi une fois.
  const westHandle = corner.endsWith('w'); // nw / sw : le bord gauche est tiré → côté droit ancré.
  const northHandle = corner.startsWith('n'); // nw / ne : le bord haut est tiré → côté bas ancré.
  const rawW = Math.round(westHandle ? right - pointer.x : pointer.x - minX);
  const rawH = Math.round(northHandle ? bottom - pointer.y : pointer.y - minY);
  // Plancher ET plafond miroirs du clamp serveur, par axe : la frame vue reste strictement fidèle au
  // PATCH qui partira (ancre comprise) aux extrêmes du geste (revue ADV-3).
  const targetW = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, rawW));
  const targetH = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, rawH));

  // Dénominateurs bornés au plancher : une boîte sous le minimum ne peut pas gonfler les facteurs.
  const boxW = Math.max(right - minX, MIN_DIMENSION);
  const boxH = Math.max(bottom - minY, MIN_DIMENSION);
  let fx = targetW / boxW;
  let fy = targetH / boxH;
  if (altKey) {
    // REQ-03 — facteur uniforme dérivé de l'AXE DOMINANT du geste : chaque ratio d'origine est
    // conservé et le coin tiré continue de suivre le pointeur sur cet axe. Exception documentée
    // (revue ADV-2) : un élément qui tomberait sous MIN_DIMENSION est relevé au plancher — la
    // contrainte dure du serveur prime alors sur la conservation du ratio pour CE membre du groupe.
    const factor = Math.abs(targetW - boxW) >= Math.abs(targetH - boxH) ? fx : fy;
    fx = factor;
    fy = factor;
  }

  return entries.map((entry) => {
    let newW = Math.max(MIN_DIMENSION, Math.round(entry.startW * fx));
    let newH = Math.max(MIN_DIMENSION, Math.round(entry.startH * fy));
    if (entry.lockedAspect) {
      // REQ-11 + parité Miro — ratio d'origine startW / startH verrouillé (carré 1:1 OU large 5:3) :
      // échelle uniforme = max(fx, fy) bornée pour que les DEUX axes restent dans [MIN_DIMENSION, MAX_DIMENSION].
      const safeW = Math.max(1, entry.startW);
      const safeH = Math.max(1, entry.startH);
      const minScale = Math.max(MIN_DIMENSION / safeW, MIN_DIMENSION / safeH);
      const maxScale = Math.min(MAX_DIMENSION / safeW, MAX_DIMENSION / safeH);
      const scale = Math.min(maxScale, Math.max(minScale, Math.max(fx, fy)));
      newW = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(safeW * scale)));
      newH = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(safeH * scale)));
    }
    // Ancre par élément — l'opposé du coin tiré reste fixe ; le bord tiré atterrit sur des entiers.
    const x = westHandle ? entry.startX + entry.startW - newW : entry.startX;
    const y = northHandle ? entry.startY + entry.startH - newH : entry.startY;
    return { id: entry.id, x, y, w: newW, h: newH };
  });
}

// ---------- epic-cadre story 3 (REQ-06/REQ-09..REQ-11) : le cadre devient un PORTAGE ----------

/** Source d'un élément pour le planner d'attachement — structurel ; boîtes monde DÉJÀ résolues côté vue
 *  (elementWorldBox), même contrat que ResizePlanSource. `type` sépare les frames des membres.
 */
export interface FrameAttachSource extends ElementLike {
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  lockLevel?: string;
  lockedBy?: string | null;
}

/** Partition du passage d'attachement (calque GroupDragPlan : politique testable hors DOM).
 *  `memberIds` = éléments rejoignant le cadre via PATCH payload.frameId, dans l'ordre séquentiel
 *  « premier refus → arrêt » ; `lockNote` = toast nommé agrégé des exclusions verrou. */
export interface FrameAttachPlan {
  memberIds: string[];
  lockNote: string | null;
}

/** Options du passage d'attachement — epic-cadre story 5 (REQ-15/REQ-16) : `excludeFrames` passe à true
 *  quand le cadre posé se superpose AUTRUI d'un autre sous Ctrl maintenu (« pose par simple
 *  superposition » : aucun frame ne rejoint ni ne quitte un parent pour CE geste — les membres non
 *  frames suivent toujours, la règle de couverture est inchangée). */
export interface FrameAttachOptions {
  excludeFrames?: boolean;
}

/** Règle de MEMBRANSE (Design Notes story 3) : couverture ENTIÈRE d'un élément par le rect du cadre —
 *  une intersection partielle n'attache JAMAIS (« posé AUTOUR d'éléments », prédiction simple et testable).
 *  Intervalles fermés : un bord aligné compte comme couvert. */
export function rectFullyContains(outer: Rect, inner: { x: number; y: number; w: number; h: number }): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

/** REQ-09 / REQ-06 (EDGE_CASE) — membres d'un cadre posé : éléments ENTièrement couverts par le rect ET
 *  déverrouillés ; les verrous sont exclus avec note agrégée nommée (calque lockNote de planGroupDrag —
 *  repli « — » pour un poseur anonyme). epic-cadre story 5 (REQ-15) : la garde « jamais des frames en
 *  membres » est LEVÉE — un cadre couvert rejoint comme un autre membre (imbrication à toute profondeur).
 *  Une frame posée SOUS Ctrl les exclut silencieusement (`excludeFrames`, superposition pure REQ-16).
 *  Émis dès qu'un verrou est laissé dehors, fussent toutes les cibles exclues (jamais d'échec muet —
 *  le toast explique le refus, matrice REQ-06 EDGE_CASE). */
export function planFrameAttach(
  elements: ReadonlyArray<FrameAttachSource>,
  frameRect: Rect,
  opts?: FrameAttachOptions,
): FrameAttachPlan {
  const memberIds: string[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if ((opts?.excludeFrames ?? false) && element.type === 'frame') continue; // story 5 / REQ-16 — pose sous Ctrl : superposition pure.
    if (!rectFullyContains(frameRect, element)) continue;
    if ((element.lockLevel ?? 'none') === 'none') memberIds.push(element.id);
    else owners.add(element.lockedBy ?? '—'); // verrou sans poseur connu → repli « — » (calque planGroupDrag)
  }
  const lockNote =
    owners.size > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) hors du cadre.`
      : null;
  return { memberIds, lockNote };
}

/** Source d'un élément pour l'expansion de portage — le pointeur membre est projeté depuis
 *  payload.frameId côté vue ; `null`/absent = pas de cadre parent connu. */
export interface FrameMemberSource extends ElementLike {
  type: string;
  frameId?: string | null;
}

/** REQ-10 + epic-cadre story 5 (REQ-15) — expansion TRANSITIVE du portage : un CADRE sélectionné emporte
 *  ses membres déclarés ET les leurs, à toute profondeur via BFS depuis les frames de la sélection —
 *  les FRAMES sont admises comme membres depuis la story 5 (la garde plate d'un niveau est levée ; un
 *  portage parent emporte descendants et cadres imbriqués, même delta, mêmes réservation/preview/
 *  rollback existants). Les pointeurs FANTÔMES (frameId d'un cadre supprimé) sont ignorés sans crash ni
 *  déplacement parasite (REQ-11) ; un set de frames traitées rend le BFS CYCLE-SAFE sur toute corruption
 *  résiduelle (chaîne A→B→A : chaque frame n'est étendue qu'UNE fois). Le résultat fusionne avec la
 *  sélection (doublons déduits) : porter un membre déjà sélectionné n'ajoute rien. */
export function withFrameMembers(
  elements: ReadonlyArray<FrameMemberSource>,
  selectedIds: ReadonlySet<string>,
): Set<string> {
  const expanded = new Set(selectedIds);
  if (elements.length === 0) return expanded;
  // Carte enfant → ids déclarant ce parent comme frameId — une passe unique, pointer chaîne seulement.
  const childrenByParent = new Map<string, string[]>();
  const typeById = new Map<string, string>();
  for (const element of elements) {
    typeById.set(element.id, element.type);
    const parent = typeof element.frameId === 'string' ? element.frameId : null;
    if (parent === null) continue;
    const list = childrenByParent.get(parent);
    if (list) list.push(element.id);
    else childrenByParent.set(parent, [element.id]);
  }
  // BFS depuis les frames de la sélection ; anti-cycle : chaque frame étendue UNE seule fois.
  const processedFrames = new Set<string>();
  const queue: string[] = [];
  for (const element of elements) {
    if (element.type === 'frame' && selectedIds.has(element.id)) queue.push(element.id);
  }
  while (queue.length > 0) {
    const frameId = queue.shift() as string;
    if (processedFrames.has(frameId)) continue;
    processedFrames.add(frameId);
    for (const childId of childrenByParent.get(frameId) ?? []) {
      expanded.add(childId); // story 5 — les frames membres rejoignent le portage comme tout membre.
      if (!processedFrames.has(childId) && typeById.get(childId) === 'frame') queue.push(childId);
    }
  }
  return expanded;
}

/** Source d'un élément pour la cible d'imbrication au dépôt — boîte monde DÉJÀ résolue côté vue ;
 *  `frameId` porte le pointeur parent nécessaire au calcul de PROFONDEUR (Design Notes story 5 :
 *  « le plus profond gagne »). */
export interface NestPlanSource extends ElementLike {
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  frameId?: string | null;
  lockLevel?: string;
}

/** Source minimale du calcul de PROFONDEUR — type + pointeur seulement, la géométrie n'y entre pas.
 *  Bord d'un élément BoardElement (payload.frameId projeté côté vue) comme d'une source pure. */
export interface NestDepthSource extends ElementLike {
  type: string;
  frameId?: string | null;
}

/** Profondeur d'imbrication d'un élément — nombre de cadres parent remontés via les pointeurs
 *  `frameId`, anti-boucle par set vu (jamais une borne de niveau : profondeur illimitée, un cycle
 *  corrompu s'arrête proprement). 0 = premier niveau. IMPLEMENTATION UNIQUE du calcul de profondeur,
 *  consommée à la fois par planFrameNestTarget et par l'export batch ci-dessous (tri du rendu). */
function frameNestDepth(element: NestDepthSource, byId: ReadonlyMap<string, NestDepthSource>): number {
  let depth = 0;
  const seen = new Set<string>([element.id]);
  let cursor: string | null | undefined = typeof element.frameId === 'string' ? element.frameId : null;
  while (cursor !== null && cursor !== undefined) {
    if (seen.has(cursor)) break; // corruption résiduelle : on s'arrête plutôt que de tourner à l'infini.
    seen.add(cursor);
    const parent = byId.get(cursor);
    if (!parent || parent.type !== 'frame') break; // fantôme ou cible non-frame : la chaîne s'arrête ici.
    depth += 1;
    cursor = typeof parent.frameId === 'string' ? parent.frameId : null;
  }
  return depth;
}

/** epic-cadre story 5 (REQ-17) — PROFONDEURS D'IMBRICATION PAR id, en UNE passe sur la liste :
 *  même calcul que planFrameNestTarget (implémentation unique ci-dessus), exposé pour que la vue trie
 *  son rendu frames-first AVANT de peindre sans jamais recalculer dans un comparateur. Idempotent ;
 *  cycle corrompu anti-bouclé comme partout. */
export function planFrameNestDepths(elements: ReadonlyArray<NestDepthSource>): Map<string, number> {
  const byId = new Map<string, NestDepthSource>(elements.map((element) => [element.id, element]));
  return new Map(elements.map((element) => [element.id, frameNestDepth(element, byId)]));
}

/** epic-cadre story 5 (REQ-15/REQ-16) — cible PURE d'imbrication au dépôt d'un cadre :
 *  le cadre DÉVERROUILLÉ LE PLUS PROFOND entièrement conteneur de `box` (`rectFullyContains`,
 *  intervalles fermés — un chevauchement partiel ne crible JAMAIS ; effet Miro « le déposé entre dans
 *  l'imbriqué le plus spécifique », à profondeur égale premier trouvé dans `elements`). Exclusions :
 *  les ids du geste (`excludeIds` : soi-même et membres emportés — jamais de cible vers soi ou ses
 *  descendants côté client ; l'anti-cycle serveur reste la garantie dure) ; un cadre verrouillé est ignoré
 *  silencieusement (le dépôt n'est pas un déplacement dudit cadre). Ctrl maintenu → `null` sans scan :
 *  pose par simple superposition, aucun rattachement ni détachement pour CE geste (REQ-16).
 *  Aucune borne de profondeur. Retour : id du cadre cible, ou null. */
export function planFrameNestTarget(
  elements: ReadonlyArray<NestPlanSource>,
  box: Rect,
  opts: { excludeIds: ReadonlySet<string>; ctrlKey: boolean },
): string | null {
  if (opts.ctrlKey) return null; // REQ-16 — Ctrl : ni pose ni levée de frameId pour ce geste.
  const byId = new Map(elements.map((element) => [element.id, element]));
  let best: { id: string; depth: number } | null = null;
  for (const element of elements) {
    if (element.type !== 'frame') continue;
    if (opts.excludeIds.has(element.id)) continue;
    if ((element.lockLevel ?? 'none') !== 'none') continue; // cible verrouillée : ignorée silencieusement.
    if (!rectFullyContains(element, box)) continue; // couverture ENTIÈRE seulement — règle de membranse réutilisée.
    const depth = frameNestDepth(element, byId);
    // Strictement plus profond gagne ; à profondeur égale le PREMIER trouvé reste (ordre d'éléments).
    if (!best || depth > best.depth) best = { id: element.id, depth };
  }
  return best?.id ?? null;
}

/** REQ-04 / ELN-1 — persistance du geste de redimensionnement (miroir exact de commitGroupDrag :
 *  politique Q1a « premier refus → arrêt », reprise sans innovation). Un patch `{x, y, w, h}` par
 *  élément de la frame finale dans l'ordre ; un refus arrête la séquence et `persisted` compte le
 *  préfixe JAMAIS-revenu-ici pour le repli local de la vue (les éléments suivants ne sont pas tentés). */
export async function commitGroupResize(
  frames: ReadonlyArray<ResizeFrame>,
  apply: (id: string, geometry: { x: number; y: number; w: number; h: number }) => Promise<boolean>,
): Promise<CommitResult> {
  let persisted = 0;
  for (const frame of frames) {
    const ok = await apply(frame.id, { x: frame.x, y: frame.y, w: frame.w, h: frame.h });
    if (!ok) return { ok: false, persisted };
    persisted += 1;
  }
  return { ok: true, persisted };
}

// ---------- epic-cadre story 4 (REQ-12/REQ-13) : ajuster le cadre — poignées + ratios purs du menu ----------

/** Les TROIS ratios purs de l'entrée « ratio » mono-cadre de la barre d'actions — décision demandeur
 *  2026-12-11 (A). Sous-ensemble des formats fixes du registre story 2 (`FRAME_FORMATS` / `frameFormatSize`) :
 *  ce registre reste la SOURCE DE VÉRITÉ unique des proportions ; aucun ratio n'est redéfini ici. */
export type FrameRatioId = '16x9' | '4x3' | '1x1';

/** Les trois ids du menu ratio, dans l'ordre de rendu demandé (décision A 2026-12-11). */
export const FRAME_RATIO_IDS: readonly FrameRatioId[] = ['16x9', '4x3', '1x1'];

// ---------- epic-toolbar-contextuel-element (story « pilule contextuelle ancrée », S1) : registre pur du menu ⋮ ----------

/** Identifiant stable d'une des seize entrées du menu contextuel — le composant dispatche les entrées
 *  câblées par cet id ; aucun identifiant n'est jamais dérivé d'un label. */
export type ContextMenuItemId =
  | 'copy' | 'copy-link' | 'copy-png' | 'duplicate' | 'delete'
  | 'add-comment' | 'copy-style' | 'paste-style' | 'clear-content'
  | 'organize' | 'link' | 'lock' | 'create-frame'
  | 'save-template' | 'export-csv'
  | 'info';

/** Identifiant d'une entrée du sous-menu « Organiser » (z-order et déplacement vers un calque/cadre). */
export type OrganizerEntryId = 'forward' | 'to-front' | 'backward' | 'to-back' | 'move-to-layer';

/** Actions d'empilement z-order (M-4). */
export type ZOrderAction = 'forward' | 'to-front' | 'backward' | 'to-back';

/** Source minimale pour le tri d'empilement et les planners z-order / calques (BoardElement y satisfait). */
export interface ZOrderSource extends ElementLike {
  type: string;
  lockLevel?: string;
  payload?: { zIndex?: number | null; frameId?: string | null; title?: string };
}

/** Patch z-order minimal produit par `planZOrder`, prêt pour PATCH et undo (`beforeZ: null` = absent). */
export interface ZOrderPatch {
  id: string;
  beforeZ: number | null;
  afterZ: number;
}

export interface ZOrderBounds {
  canForward: boolean;
  canBackward: boolean;
}

export interface MoveToLayerFrameOption {
  id: string;
  title: string;
  current: boolean;
}

const Z_INDEX_MIN = -1_000_000;
const Z_INDEX_MAX = 1_000_000;

function rawZIndexOf(el: ZOrderSource): number | null {
  const z = el.payload?.zIndex;
  return typeof z === 'number' && Number.isFinite(z) ? Math.trunc(z) : null;
}

function effectiveZIndexOf(el: ZOrderSource): number {
  return rawZIndexOf(el) ?? 0;
}

function clampZIndex(value: number): number {
  return Math.min(Z_INDEX_MAX, Math.max(Z_INDEX_MIN, Math.trunc(value)));
}

/**
 * Tri unique de rendu et d'empilement (epic-cadre + M-4) :
 * - les cadres sont TOUJOURS peints sous les autres éléments ;
 * - entre cadres : profondeur d'imbrication croissante, puis `payload.zIndex` croissant, puis ordre stable ;
 * - entre non-cadres : `payload.zIndex` croissant, puis ordre stable (`rowid ASC` serveur).
 * Source unique consommée par `CanvasBoard` (`renderOrderElements`), `planZOrderBounds` et `planZOrder`.
 */
export function sortElementsForRender<T extends ZOrderSource>(elements: ReadonlyArray<T>): T[] {
  const depths = planFrameNestDepths(
    elements.map((el) => ({ id: el.id, type: el.type, frameId: el.payload?.frameId ?? null })),
  );
  return elements
    .map((el, idx) => ({ el, idx }))
    .sort((a, b) => {
      const af = a.el.type === 'frame' ? 0 : 1;
      const bf = b.el.type === 'frame' ? 0 : 1;
      if (af !== bf) return af - bf;
      if (af === 0) {
        const da = depths.get(a.el.id) ?? 0;
        const db = depths.get(b.el.id) ?? 0;
        if (da !== db) return da - db;
      }
      const za = effectiveZIndexOf(a.el);
      const zb = effectiveZIndexOf(b.el);
      if (za !== zb) return za - zb;
      return a.idx - b.idx;
    })
    .map((entry) => entry.el);
}

function zOrderPeers<T extends ZOrderSource>(elements: ReadonlyArray<T>, targetId: string): { peers: T[]; pos: number } {
  const target = elements.find((el) => el.id === targetId);
  if (!target) return { peers: [], pos: -1 };
  const sorted = sortElementsForRender(elements);
  let peers: T[];
  if (target.type === 'frame') {
    const depths = planFrameNestDepths(
      elements.map((el) => ({ id: el.id, type: el.type, frameId: el.payload?.frameId ?? null })),
    );
    const targetDepth = depths.get(target.id) ?? 0;
    peers = sorted.filter((el) => el.type === 'frame' && (depths.get(el.id) ?? 0) === targetDepth);
  } else {
    peers = sorted.filter((el) => el.type !== 'frame');
  }
  const pos = peers.findIndex((el) => el.id === targetId);
  return { peers, pos };
}

/** Bornes d'empilement pour un élément dans sa partition (cadres de même profondeur, ou non-cadres). */
export function planZOrderBounds(elements: ReadonlyArray<ZOrderSource>, targetId: string | null | undefined): ZOrderBounds {
  if (!targetId) return { canForward: false, canBackward: false };
  const { peers, pos } = zOrderPeers(elements, targetId);
  if (pos < 0 || peers.length <= 1) return { canForward: false, canBackward: false };
  return {
    canForward: pos < peers.length - 1,
    canBackward: pos > 0,
  };
}

/**
 * Calcule le jeu minimal de patches `payload.zIndex` pour déplacer `targetId` d'un cran ou aux extrêmes
 * dans sa partition (M-4). Respecte les verrous (jamais de patch sur un élément verrouillé) et reste
 * intégralement annulable via `beforeZ` (`number | null`).
 */
export function planZOrder(
  elements: ReadonlyArray<ZOrderSource>,
  targetId: string,
  action: ZOrderAction,
): ZOrderPatch[] {
  const { peers, pos } = zOrderPeers(elements, targetId);
  if (pos < 0 || peers.length <= 1) return [];
  const target = peers[pos];
  if ((target.lockLevel ?? 'none') !== 'none') return [];

  const zAt = (i: number) => effectiveZIndexOf(peers[i]);
  const isUnlocked = (el: ZOrderSource) => (el.lockLevel ?? 'none') === 'none';

  if (action === 'to-front') {
    if (pos >= peers.length - 1) return [];
    const maxZ = zAt(peers.length - 1);
    return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(maxZ + 1) }];
  }

  if (action === 'to-back') {
    if (pos <= 0) return [];
    const minZ = zAt(0);
    return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(minZ - 1) }];
  }

  if (action === 'forward') {
    if (pos >= peers.length - 1) return [];
    const zNext = zAt(pos + 1);
    // Déjà en avant-dernière position ou écart entier libre entre next et after → un seul patch sur target.
    if (pos + 1 === peers.length - 1 || zAt(pos + 2) - zNext >= 2) {
      return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(zNext + 1) }];
    }
    // Égalité / valeurs contiguës au-dessus : tenter un décalage minimal vers le haut (target + pairs supérieurs en collision).
    const upPatches: ZOrderPatch[] = [];
    const targetAfter = clampZIndex(zNext + 1);
    upPatches.push({ id: target.id, beforeZ: rawZIndexOf(target), afterZ: targetAfter });
    let floor = targetAfter;
    let upBlockedByLock = false;
    for (let i = pos + 2; i < peers.length; i++) {
      if (zAt(i) <= floor) {
        if (!isUnlocked(peers[i])) {
          upBlockedByLock = true;
          break;
        }
        floor = clampZIndex(floor + 1);
        upPatches.push({ id: peers[i].id, beforeZ: rawZIndexOf(peers[i]), afterZ: floor });
      } else {
        break;
      }
    }
    if (!upBlockedByLock) return upPatches;

    // Si un pair supérieur est verrouillé, tenter de reculer `next` (et pairs inférieurs en collision) sous `target`.
    const downPatches: ZOrderPatch[] = [];
    const zAfter = zAt(pos + 2);
    const targetDown = clampZIndex(zAfter - 1);
    let ceil = targetDown;
    let downBlockedByLock = false;
    for (let i = pos + 1; i >= 0; i--) {
      if (i === pos) continue;
      if (zAt(i) >= ceil) {
        if (!isUnlocked(peers[i])) {
          downBlockedByLock = true;
          break;
        }
        ceil = clampZIndex(ceil - 1);
        downPatches.push({ id: peers[i].id, beforeZ: rawZIndexOf(peers[i]), afterZ: ceil });
      } else {
        break;
      }
    }
    if (!downBlockedByLock) {
      return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: targetDown }, ...downPatches];
    }

    // Repli ultime si encadré de pairs verrouillés au même zIndex : passer au-dessus du sommet sans toucher aucun verrou.
    return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(zAt(peers.length - 1) + 1) }];
  }

  // action === 'backward'
  if (pos <= 0) return [];
  const zPrev = zAt(pos - 1);
  if (pos - 1 === 0 || zPrev - zAt(pos - 2) >= 2) {
    return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(zPrev - 1) }];
  }
  const downPatches: ZOrderPatch[] = [];
  const targetAfter = clampZIndex(zPrev - 1);
  downPatches.push({ id: target.id, beforeZ: rawZIndexOf(target), afterZ: targetAfter });
  let ceil = targetAfter;
  let downBlockedByLock = false;
  for (let i = pos - 2; i >= 0; i--) {
    if (zAt(i) >= ceil) {
      if (!isUnlocked(peers[i])) {
        downBlockedByLock = true;
        break;
      }
      ceil = clampZIndex(ceil - 1);
      downPatches.push({ id: peers[i].id, beforeZ: rawZIndexOf(peers[i]), afterZ: ceil });
    } else {
      break;
    }
  }
  if (!downBlockedByLock) return downPatches;

  const upPatches: ZOrderPatch[] = [];
  const zBefore = zAt(pos - 2);
  const targetUp = clampZIndex(zBefore + 1);
  let floor = targetUp;
  let upBlockedByLock = false;
  for (let i = pos - 1; i < peers.length; i++) {
    if (i === pos) continue;
    if (zAt(i) <= floor) {
      if (!isUnlocked(peers[i])) {
        upBlockedByLock = true;
        break;
      }
      floor = clampZIndex(floor + 1);
      upPatches.push({ id: peers[i].id, beforeZ: rawZIndexOf(peers[i]), afterZ: floor });
    } else {
      break;
    }
  }
  if (!upBlockedByLock) {
    return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: targetUp }, ...upPatches];
  }

  return [{ id: target.id, beforeZ: rawZIndexOf(target), afterZ: clampZIndex(zAt(0) - 1) }];
}

/** Liste les cadres cibles déverrouillés et sans cycle pour le 3e sous-menu « Déplacer vers le calque › » (M-4). */
export function planMoveToLayerFrames(
  elements: ReadonlyArray<ZOrderSource>,
  targetId: string | null | undefined,
): MoveToLayerFrameOption[] {
  if (!targetId) return [];
  const target = elements.find((el) => el.id === targetId);
  if (!target) return [];
  const currentFrameId = typeof target.payload?.frameId === 'string' ? target.payload.frameId : null;
  const excluded =
    target.type === 'frame'
      ? withFrameMembers(
          elements.map((el) => ({ id: el.id, type: el.type, frameId: el.payload?.frameId ?? null })),
          new Set([target.id]),
        )
      : new Set<string>();

  return elements
    .filter((el) => el.type === 'frame' && !excluded.has(el.id) && (el.lockLevel ?? 'none') === 'none')
    .map((frame) => {
      const rawTitle = typeof frame.payload?.title === 'string' ? frame.payload.title.trim() : '';
      return {
        id: frame.id,
        title: rawTitle || 'Cadre sans titre',
        current: currentFrameId === frame.id,
      };
    });
}

/** Glyphe de droite d'une entrée relevé sur la capture miro-menu-plus-element-2026-12-12.png :
 *  chevron « › » (sous-menus Organiser / Déplacer vers le calque / Info) ou ⓘ (« Enregistrer comme modèle »). */
export type ContextEntryGlyph = 'chevron' | 'info-circle';

/** Une entrée du registre : libellé + raccourci AFFICHÉ verbatim de la capture (REQ-02/REQ-03).
 *  `shortcut` absent = aucune combinaison affichée à droite sur la capture. */
export interface ContextMenuEntry {
  id: string;
  label: string;
  shortcut?: string;
  glyph?: ContextEntryGlyph;
}

/** REGISTRE PUR du menu ⋮ — les seize entrées de la capture, groupées exactement là où la capture
 *  dresse un filet (séparateurs relevés pixel par pixel sur l'image) : après Supprimer · avant et
 *  après Organiser (rendu encadré propre à Miro) · avant Enregistrer comme modèle · avant Info.
 *  Source de vérité unique du menu : ordre, libellés, raccourcis affichés et glyphes sont testés à
 *  l'identique. Les raccourcis gardent la casse exacte de la capture (« shift » minuscule chez Miro). */
export const CONTEXT_MENU_GROUPS: ReadonlyArray<ReadonlyArray<ContextMenuEntry>> = [
  // Copier · Dupliquer · Supprimer ont l'engine presse-papiers/sélection — câblés (REQ-04).
  [
    { id: 'copy', label: 'Copier', shortcut: 'Ctrl + C' },
    { id: 'copy-link', label: 'Copier le lien', shortcut: 'Ctrl + Alt + shift + C' },
    { id: 'copy-png', label: "Copier en tant qu'image (PNG)", shortcut: 'Ctrl + shift + C' },
    { id: 'duplicate', label: 'Dupliquer', shortcut: 'Ctrl + D' },
    { id: 'delete', label: 'Supprimer', shortcut: 'Delete' },
  ],
  // Décision demandeur 2026-12-12 (Q2=A) : « Ajouter un commentaire » et « Effacer le contenu » sont
  // grisées « bientôt » — pas d'engine ancré sur la sélection ; les styles ne se copient pas non plus.
  [
    { id: 'add-comment', label: 'Ajouter un commentaire' },
    { id: 'copy-style', label: 'Copier le style', shortcut: 'Ctrl + Alt + C' },
    { id: 'paste-style', label: 'Coller le style', shortcut: 'Ctrl + Alt + V' },
    { id: 'clear-content', label: 'Effacer le contenu', shortcut: 'Ctrl + Backspace' },
  ],
  // Organiser = sous-menu z-order/calques : registre figé ci-dessous, jamais câblé (Never du plan).
  [{ id: 'organize', label: 'Organiser', glyph: 'chevron' }],
  [
    { id: 'link', label: 'Lier', shortcut: 'Alt + Ctrl + K' },
    { id: 'lock', label: 'Verrouiller', shortcut: 'Ctrl + shift + L' },
    { id: 'create-frame', label: 'Créer un cadre' },
  ],
  [
    { id: 'save-template', label: 'Enregistrer comme modèle', glyph: 'info-circle' },
    { id: 'export-csv', label: 'Exporter au format .csv (Excel)' },
  ],
  [{ id: 'info', label: 'Info', glyph: 'chevron' }],
];

/** Sous-menu « Organiser » — ordre et raccourcis verbatim de la capture (shift minuscule, PgUp/PgDn).
 *  « Déplacer vers le calque › » porte son chevron : pas d'engine ni de contenu tiers en S1.
 *  Z-order/calques ne sont JAMAIS câblés (Never du plan) : toutes les entrées sortent grisées. */
export const ORGANIZER_ENTRIES: ReadonlyArray<ContextMenuEntry> = [
  { id: 'forward', label: 'Avancer', shortcut: 'shift + PgUp' },
  { id: 'to-front', label: 'Mettre au premier plan', shortcut: 'PgUp' },
  { id: 'backward', label: 'Reculer', shortcut: 'shift + PgDn' },
  { id: 'to-back', label: "Mettre à l'arrière-plan", shortcut: 'PgDn' },
  { id: 'move-to-layer', label: 'Déplacer vers le calque', glyph: 'chevron' },
];

/** Élément source du planner du menu ⋮ — structurel, même sort que BulkPlanSource. */
export interface ContextMenuSource extends ElementLike {
  type?: string;
  lockLevel?: string;
  lockedBy?: string | null;
}

/** État résolu d'une entrée par le planner : `wired` = Mira a l'engine et l'entrée dispatche sur un
 *  handler du board ; sinon grisée « bientôt » — inerte au clic ET au clavier (bouton disabled, jamais
 *  focusable, convention rail-soon de ToolRail). Invariant garanti par le planner : !wired ⟹ !enabled. */
export interface ContextEntryPlan {
  id: string;
  enabled: boolean;
  wired: boolean;
  /** Libellé dynamique optionnel remplaçant le libellé statique du registre (ex. « Déverrouiller » sur `lock`). */
  label?: string;
}

/** Résumé du verrou au moment du plan — REQ-07 / INV-T2 : la pilule reflète l'état ; `foreignProtected`
 *  (verbatim de isForeignProtected : protected posé par un AUTRE membre) coupe « Supprimer » et
 *  « Verrouiller » ; refus serveur nommé conservé verbatim côté mutateurs E02. */
export interface ContextLockSummary {
  level: 'none' | 'simple' | 'protected';
  lockedBy: string | null;
  foreignProtected: boolean;
}

/** Contexte dynamique optionnel passé à `planContextMenu` (presse-papiers de style + bornes z-order). */
export interface ContextMenuPlanOptions {
  hasCopiedStyle?: boolean;
  zOrder?: ZOrderBounds;
}

/** Plan du menu ⋮ : toutes les entrées sont désormais câblées (zéro « bientôt » — M-1..M-7),
 *  seul le grisage logique Miro des actions indisponibles (style vide, bornes z-order, verrous) reste actif. */
export interface ContextMenuPlan {
  /** Les seize entrées principales, dans l'ordre du registre (passe plate pour tests et composant). */
  entries: ReadonlyArray<ContextEntryPlan>;
  /** Les cinq entrées du sous-menu Organiser (z-order borné + calques, toutes câblées). */
  organizer: ReadonlyArray<ContextEntryPlan>;
  lock: ContextLockSummary;
}

/** Toutes les 16 entrées du menu ⋮ et les 5 d'Organiser sont câblées (M-1 : zéro « bientôt »). */
const WIRED_ENTRIES: ReadonlySet<string> = new Set([
  'copy',
  'copy-link',
  'copy-png',
  'duplicate',
  'delete',
  'add-comment',
  'copy-style',
  'paste-style',
  'clear-content',
  'organize',
  'link',
  'lock',
  'create-frame',
  'save-template',
  'export-csv',
  'info',
  'forward',
  'to-front',
  'backward',
  'to-back',
  'move-to-layer',
]);

/** Planner pur du menu ⋮ — décide des états actifs/désactivés selon le verrou, le type, le style copié
 *  et les bornes d'empilement z-order, sans aucun marqueur « bientôt » résiduel (M-1..M-7). */
export function planContextMenu(
  selection: ContextMenuSource | null,
  pseudo: string | null,
  opts?: ContextMenuPlanOptions,
): ContextMenuPlan {
  const rawLevel = selection?.lockLevel ?? 'none';
  const level = (rawLevel === 'simple' || rawLevel === 'protected') ? rawLevel : 'none';
  const lockedBy = selection?.lockedBy ?? null;
  const foreignProtected = level === 'protected' && lockedBy !== pseudo;
  const supportsContentFormat =
    !selection?.type || selection.type === 'sticky' || selection.type === 'text' || selection.type === 'shape';
  const hasCopiedStyle = Boolean(opts?.hasCopiedStyle);
  const canForward = Boolean(opts?.zOrder?.canForward);
  const canBackward = Boolean(opts?.zOrder?.canBackward);

  const stateFor = (id: string): ContextEntryPlan => {
    if (!WIRED_ENTRIES.has(id)) return { id, enabled: false, wired: false };
    let enabled = true;
    if (id === 'delete') enabled = !foreignProtected;
    if (id === 'clear-content' || id === 'link') enabled = level === 'none' && supportsContentFormat;
    if (id === 'copy-style') enabled = supportsContentFormat;
    if (id === 'paste-style') enabled = level === 'none' && supportsContentFormat && hasCopiedStyle;
    if (id === 'organize') enabled = level === 'none';
    if (id === 'forward' || id === 'to-front') enabled = level === 'none' && canForward;
    if (id === 'backward' || id === 'to-back') enabled = level === 'none' && canBackward;
    if (id === 'move-to-layer') enabled = level === 'none';
    if (id === 'save-template') enabled = selection?.type !== 'image';
    if (id === 'lock') {
      enabled = !(level !== 'none' && foreignProtected);
      if (level !== 'none' && !foreignProtected) {
        return { id, enabled: true, wired: true, label: 'Déverrouiller' };
      }
    }
    return { id, enabled, wired: true };
  };

  const entries = CONTEXT_MENU_GROUPS.flat().map((entry) => stateFor(entry.id));
  const organizer = ORGANIZER_ENTRIES.map((entry) => stateFor(entry.id));
  return { entries, organizer, lock: { level, lockedBy, foreignProtected } };
}

/** REQ-13 — géométrie `{w, h}` d'un cadre réduit au ratio choisi : LARGEUR COURANTE CONSERVÉE et
 *  hauteur DÉRIVÉE `h = round(w / ratio)` (ratio pur dérivé du registre story 2 via frameFormatSize).
 *  Les DEUX bornes MIN/MAX_DIMENSION sont répliquées comme le resize — le PATCH qui part reste dans
 *  le clamp serveur 16–4096 (clampDim), même doctrine miroir que computeResizeFrame. `null` pour tout
 *  id hors des trois ratios purs (« jamais deviné » — lookup prototypage-sûre via includes sur liste close).
 *  Pur vis-à-vis du réseau : la vue n'émet qu'un PATCH w/h par le chemin clampé déjà livré (INV-C1). */
export function planFrameRatio(currentWidth: number, ratioId: string): { w: number; h: number } | null {
  if (!FRAME_RATIO_IDS.includes(ratioId as FrameRatioId)) return null;
  // Ratio pure ⟹ id valide du registre : le cast élargit vers la clé complète de frameFormatSize.
  const size = frameFormatSize(ratioId as FrameFormatId);
  if (!size) return null;
  const w = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(currentWidth)));
  const h = Math.min(MAX_DIMENSION, Math.max(MIN_DIMENSION, Math.round(w / (size.w / size.h))));
  return { w, h };
}

// ---------- epic-toolbar-contextuel-element story « La barre post-it affiche ses contrôles à la Miro » : registre pur de la variante post-it ----------

/** Repli du fill d'un sticky sans `payload.color` (EDGE défaut) — miroir EXACT de STICKY_FALLBACK_FILL côté
 *  views/CanvasBoard.tsx : le fill réellement rendu est LA vérité du dot et de l'actif de palette,
 *  jamais une couleur inventée. La palette des 16 couleurs reste la source ToolRail `STICKY_COLORS` —
 *  ce repli n'y appartient pas (un sticky sans couleur stockée ne peut pas exister via le client).
 *
 * Routage par type = registre pur + planner états-seuls, MÊME séparation que planContextMenu : la variante
 * post-it se greffe ici pour être réutilisée telle quelle en S3 (texte) et S4 (forme). */
// ---------- epic-toolbar-contextuel-element story « Le lettrage » (REQ-12/REQ-13) : catalogue embarqué de polices ----------

/** Entrée du catalogue libre (OFL/Apache, subset latin woff2) — contrat produit par scripts/fetch-fonts.mjs :
 *  id stable anglais (= ce que payload.fontFamily stocke), nom d'affichage et fichier servi sous /fonts/. */
export interface FontCatalogEntry {
  id: string;
  name: string;
  file: string;
}

/** Index EMBARQUÉ du catalogue (app/fonts/index.json, même fichier que lit l'allowlist serveur font-catalog.ts)
 *  — importé statiquement dans le bundle : liste figée, zéro requête à l'usage, mêmes références côté client
 *  et côté serveur (jamais deux référentiels divergents du jeu de polices). */
import fontsCatalogJson from '../../fonts/index.json';

/** Le catalogue ENTIER, dans l'ordre épinglé par le script — source de vérité UNIQUE des familles nommées
 *  affichées par les trois sous-menus Police (≥ 41 contractuel REQ-13, testé). Jamais recopié ailleurs. */
export const FONT_FAMILIES: ReadonlyArray<FontCatalogEntry> = ((fontsCatalogJson as unknown as { entries?: FontCatalogEntry[] }).entries ?? []);

/** Contenu EXACT du menu Police des trois barres — relevé live Miro 2026-12-14 (post-it) : deux seules
 *  entrées, chacune rendue « Aa » dans sa famille (sans-serif par défaut puis écriture manuscrite).
 *  Décision demandeur 2026-12-14 : contenu identique à Miro ; le catalogue complet reste la source des
 *  valeurs persistables (payload.fontFamily) mais seul ce duo est proposé au menu. */
export const FONT_BAR_MENU_IDS: readonly string[] = ['noto-sans', 'caveat'];

/** Défaut du RENDU : un élément sans payload.fontFamily stocké rend CETTE famille (feuille font-faces.css) —
 *  la pilule affiche le défaut RÉELLEMENT rendu, jamais une valeur inventée (doctrine miroirs S2/S3). */
export const DEFAULT_FONT_FAMILY_ID = 'noto-sans';

/** Nom d'affichage d'un id du catalogue ; repli sur l'id lui-même si un payload hérité pointait hors jeu
 *  (impossible via le client — refus nommé serveur — mais la lecture n'invente JAMAIS un autre nom). */
export function fontFamilyName(familyId: string): string {
  return FONT_FAMILIES.find((entry) => entry.id === familyId)?.name ?? familyId;
}

/** Miroir EXACT du rendu du CONTENU (views/CanvasBoard.tsx) : la famille réellement rendue est `payload.fontFamily`
 *  si stockée, sinon le défaut du catalogue appliqué au CSS — jamais une valeur inventée. */
export function renderedFontFamilyId(stored: unknown): string {
  return typeof stored === 'string' && stored.length > 0 ? stored : DEFAULT_FONT_FAMILY_ID;
}

/** Miroir EXACT de la taille réellement rendue du CONTENU sur les TROIS types porte-uses (`payload.fontSize ?? 16`,
 *  rendu inline côté CanvasBoard — défaut aligné sur le DEFAULT_FONT_SIZE serveur unique). */
export function renderedFontSize(payload: { fontSize?: unknown } | undefined): number {
  const raw = payload?.fontSize;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : TEXT_DEFAULT_FONT_SIZE;
}

export const STICKY_DEFAULT_FILL = '#ffffff';

/** Presets du menu déroulant Taille de police — cliquer sur la valeur ouvre cette liste. */
/** Presets de taille relevés en live sur Miro (board test, relevé 2026-12-14) : le menu listait 4→64. */
export const FONT_SIZE_PRESETS: readonly number[] = [4, 8, 10, 12, 14, 18, 24, 32, 48, 64];

/** Parité Miro — tailles S / M / L des pense-bêtes (carré et large), et détection de variante. */
export type StickySizePreset = 'S' | 'M' | 'L';
export const STICKY_SIZE_PRESETS: readonly StickySizePreset[] = ['S', 'M', 'L'];
export const STICKY_PRESET_SIZES: Readonly<
  Record<StickySizePreset, { square: { w: number; h: number }; rect: { w: number; h: number } }>
> = {
  S: { square: { w: 150, h: 150 }, rect: { w: 225, h: 135 } },
  M: { square: { w: 200, h: 200 }, rect: { w: 300, h: 180 } },
  L: { square: { w: 260, h: 260 }, rect: { w: 390, h: 234 } },
};

/** Vrai quand un pense-bête porte une géométrie large (ratio > 1,2 — ex. 300×180 = 5:3) plutôt que carrée. */
export function isWideSticky(w: number | null | undefined, h: number | null | undefined): boolean {
  if (typeof w !== 'number' || typeof h !== 'number' || !Number.isFinite(w) || !Number.isFinite(h) || h <= 0) {
    return false;
  }
  return w / h > 1.2;
}

/** Preset S / M / L le plus proche des dimensions actuelles du pense-bête (selon sa variante carré ou large). */
export function stickySizePreset(w: number | null | undefined, h: number | null | undefined): StickySizePreset {
  const wide = isWideSticky(w, h);
  const variant = wide ? 'rect' : 'square';
  const width =
    typeof w === 'number' && Number.isFinite(w) ? w : STICKY_PRESET_SIZES.M[variant].w;
  let best: StickySizePreset = 'M';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const preset of STICKY_SIZE_PRESETS) {
    const dist = Math.abs(width - STICKY_PRESET_SIZES[preset][variant].w);
    if (dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

/** Palette pense-bête Miro exacte (16 teintes dans l'ordre du live : blanc/jaunes/orange · verts/turquoise ·
 *  roses/lavande/corail · bleus/noir). Source UNIQUE partagée entre ToolRail et SelectionActionBar afin que
 *  tout post-it posé depuis le rail matche immédiatement l'état actif de la palette barre. */
export const MIRO_STICKY_PALETTE: readonly string[] = [
  '#f3f5f7', '#fcf4a1', '#fee76c', '#ffb97b',
  '#d0f19c', '#b5e567', '#65e08a', '#87e5dd',
  '#ffd2f2', '#fd9ae7', '#b6aafc', '#faa2a1',
  '#b0cfff', '#7cc4fb', '#6f9ff8', '#1a1a1a',
];

/** Palette Miro live exacte (24 couleurs Remplissage Forme dont 'transparent', 23 sans 'transparent' pour Texte A̲). */
export const MIRO_FILL_COLORS: readonly string[] = [
  'transparent', '#fff6b6', '#ffdc4a', '#af7e04',
  '#ffffff', '#f8d3af', '#fe9f4d', '#9b4a08',
  '#e7e7e7', '#ffc6c6', '#ff6464', '#bd0a0a',
  '#b0b0b0', '#adf0c7', '#2dc75c', '#067429',
  '#595959', '#c6dcff', '#659df2', '#305bab',
  '#1a1a1a', '#dedaff', '#8f7fee', '#6631d7',
];
export const MIRO_TEXT_COLORS: readonly string[] = MIRO_FILL_COLORS.filter((color) => color !== 'transparent');

// La MATRICE DE CONVERSION client (« Convertir en », livrée puis annulée le même jour — décision demandeur
// 2026-12-13 « ce bouton n'est pas dans la barre de Miro et n'y sera jamais ») a été RETIRÉE avec sa surface UI.
// Le moteur serveur PATCH {type} est réutilisé silencieusement par la grille « Autres formes » (SWITCH_TYPE_OPTIONS).

/** Identifiant stable d'un contrôle de la rangée post-it — le composant dispatche par cet id ;
 *  aucun identifiant n'est jamais dérivé d'un label. */
export type StickyBarControlId =
  | 'element-type'
  | 'font-family' | 'font-size'
  | 'text-style' | 'align' | 'bullets' | 'link'
  | 'sticky-size' | 'color'
  | 'author' | 'tag' | 'emoji'
  | 'comment' | 'lock';

/** Une entrée de la rangée post-it : nom COMPLET du contrôle (nom accessible + texte du marqueur
 *  « bientôt », convention rail-soon) et affichage visible verbatim de la capture
 *  miro-barre-contextuelle-post-it-2026-12-12.png (`glyph` typographique, `text` libellé). */
export interface StickyBarEntry {
  id: string;
  label: string;
  glyph?: string;
  text?: string;
}

/** REGISTRE PUR de la variante post-it — parité Miro exacte hors « Convertir en » :
 *  [Post-it carré/large] | [Aa] [Taille ▴▾] | [B̲] [Alignement] [Ajout d'une liste] [Lien] |
 *  [S/M/L] [Couleur] | [Auteur] [Étiquette] [Émoji] | [Commentaire] | [Verrouiller] | [⋮]. */
export const STICKY_BAR_ENTRIES: ReadonlyArray<StickyBarEntry> = [
  { id: 'element-type', label: 'Autres formes' },
  { id: 'font-family', label: 'Police', glyph: 'Aa' },
  { id: 'font-size', label: 'Taille de police' },
  { id: 'text-style', label: 'Type de texte', glyph: 'B' },
  { id: 'align', label: 'Alignement' },
  { id: 'bullets', label: "Ajout d'une liste" },
  { id: 'link', label: 'Lien' },
  { id: 'sticky-size', label: 'Taille du pense-bête' },
  { id: 'color', label: 'Couleur de remplissage' },
  { id: 'author', label: 'Auteur' },
  { id: 'tag', label: 'Étiquette' },
  { id: 'emoji', label: 'Émoji' },
  { id: 'comment', label: 'Commenter' },
  { id: 'lock', label: 'Verrouiller' },
];

/** Entrées APRÈS lesquelles un filet vertical est rendu sur la barre post-it (parité Miro). */
export const STICKY_BAR_SEPARATORS_AFTER: ReadonlyArray<string> = [
  'element-type',
  'font-size',
  'link',
  'color',
  'emoji',
  'comment',
  'lock',
];

/** Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — TOUS les contrôles de la rangée post-it sont
 *  câblés : moteur format posé (Type de texte gras/italique, alignement, puces, lien), attribution et étiquettes,
 *  insertion émoji dans le contenu, fil de commentaires existant E03/S3 ancré sur l'élément — en plus des six historiques. */
const STICKY_WIRED_CONTROLS: ReadonlySet<string> = new Set([
  'element-type',
  'font-family',
  'font-size',
  'text-style',
  'align',
  'bullets',
  'link',
  'sticky-size',
  'color',
  'author',
  'tag',
  'emoji',
  'comment',
  'lock',
]);

/** Source minimale reçue par planStickyBar — BoardElement y satisfait structurellement (même sort que ContextMenuSource). */
export interface StickyBarSource extends ElementLike {
  w?: number | null;
  h?: number | null;
  lockLevel?: string;
  lockedBy?: string | null;
  payload?: Partial<ElementPayload>;
}

/** Plan de la variante post-it : un état par contrôle du registre + les miroirs du rendu réel. */
export interface StickyBarPlan {
  /** Un état par entrée de STICKY_BAR_ENTRIES, dans l'ordre du registre (passe plate pour tests et composant). */
  controls: ReadonlyArray<ContextEntryPlan>;
  /** Fill réellement rendu (`payload.color` ou repli défaut EDGE). */
  currentFill: string;
  /** Famille RÉELLEMENT rendue du lettrage (`renderedFontFamilyId`). */
  currentFontFamily: string;
  /** Taille RÉELLEMENT rendue (`payload.fontSize ?? 16`). */
  currentFontSize: number;
  /** Preset S / M / L le plus proche de w/h. */
  currentSizePreset: StickySizePreset;
  /** Vrai si le post-it est en format large (ex. 300×180), faux si carré (ex. 200×200). */
  isWide: boolean;
  lock: ContextLockSummary;
}

export function planStickyBar(element: StickyBarSource | null, pseudo: string | null): StickyBarPlan {
  const rawLevel = element?.lockLevel ?? 'none';
  const level = (rawLevel === 'simple' || rawLevel === 'protected') ? rawLevel : 'none';
  const lockedBy = element?.lockedBy ?? null;
  const foreignProtected = level === 'protected' && lockedBy !== pseudo;

  const stateFor = (id: string): ContextEntryPlan => {
    if (!STICKY_WIRED_CONTROLS.has(id)) return { id, enabled: false, wired: false };
    const enabled = level === 'none';
    return { id, enabled, wired: true };
  };

  const rawColor = element?.payload?.color;
  const currentFill = typeof rawColor === 'string' && rawColor.length > 0 ? rawColor : STICKY_DEFAULT_FILL;
  return {
    controls: STICKY_BAR_ENTRIES.map((entry) => stateFor(entry.id)),
    currentFill,
    currentFontFamily: renderedFontFamilyId(element?.payload?.fontFamily),
    currentFontSize: renderedFontSize(element?.payload),
    currentSizePreset: stickySizePreset(element?.w, element?.h),
    isWide: isWideSticky(element?.w, element?.h),
    lock: { level, lockedBy, foreignProtected },
  };
}

// ---------- epic-toolbar-contextuel-element story « La barre texte porte taille et encre câblées comme Miro » : registre pur de la variante texte ----------

/** Taille PAR DÉFAUT d'un texte sans `payload.fontSize` stocké (EDGE défaut) — miroir EXACT du rendu réel
 *  (`fontSize ?? 16`, views/CanvasBoard.tsx) et du DEFAULT_FONT_SIZE serveur (server/elements-routes.ts).
 *  Le stepper affiche et part de LA taille réellement rendue, jamais une valeur inventée. */
export const TEXT_DEFAULT_FONT_SIZE = 16;

/** Bornes du geste ▴/▾ — miroirs EXACTS de MIN_FONT_SIZE / MAX_FONT_SIZE côté server/elements-routes.ts
 *  (clamp identique appliqué au PATCH, aligné sur le preset Miro taille 4). Le serveur reste la VÉRITÉ ;
 *  le clamp client sert uniquement à ne jamais émettre un geste qui part dans le vide aux extrêmes. */
export const MIN_TEXT_FONT_SIZE = 4;
export const MAX_TEXT_FONT_SIZE = 96;

/** Identifiant d'une entrée de la rangée texte : nom COMPLET du contrôle (nom accessible + texte du
 *  marqueur « bientôt », convention rail-soon) et affichage visible verbatim de la capture
 *  miro-barre-contextuelle-texte-2026-12-12.png. Même contrat que StickyBarEntry — registres séparés par type
 *  (libellés, câblages et séparateurs divergent : duplication assumée du pattern registre + planner S2). */
export interface TextBarEntry {
  id: string;
  label: string;
  glyph?: string;
  text?: string;
}

/** REGISTRE PUR de la variante texte — les DOUZE contrôles Miro, dans l'ordre REQ-08 :
 *  icône type · famille + stepper taille ‖ gras · alignement · listes · interligne ‖ lien ‖
 *  couleur du texte (pastille) · surligneur ‖ commentaire · verrou.
 *  Source de vérité unique : ordre, labels et positions des filets (TEXT_BAR_SEPARATORS_AFTER) sont testés à
 *  l'identique. Renégociation demandeur 2026-12-13 (« tout implémenté ») : la rangée est TOUTE câblée — le moteur
 *  format posé (bold/italic, align, bullets, lineHeight, linkUrl, textHighlight), la taille (payload.fontSize),
 *  la famille (story lettrage → payload.fontFamily), l'encre (pastille → payload.color) et le verrou E02.
 *  L'entrée « Opacité et remplissage » de l'ancienne capture est RETIRÉE : Miro n'expose pas de remplissage
 *  pour une simple boîte texte. */
export const TEXT_BAR_ENTRIES: ReadonlyArray<TextBarEntry> = [
  { id: 'element-type', label: 'Autres formes' }, // icône type de la capture — CÂBLÉE depuis 2026-12-13 : GRILLE DE FORMES (captures miro-menu-formes-*), jamais « Convertir en ».
  { id: 'font-family', label: 'Police' }, // CÂBLÉ (story lettrage) : sous-menu ≥ 41 familles ; le composant affiche la famille RÉELLEMENT rendue (`planTextBar.currentFontFamily`), à LA PLACE du texte figé « Noto Sans » de la capture.
  { id: 'font-size', label: 'Taille de police' }, // stepper ▴/▾ WIRÉ : PATCH payload.fontSize borné [8,96] (REQ-04/OKR-2).
  { id: 'bold', label: 'Gras' },
  { id: 'align', label: 'Alignement' },
  { id: 'bullets', label: 'Listes' },
  { id: 'line-height', label: 'Interligne' },
  { id: 'link', label: 'Lien' },
  { id: 'color', label: 'Couleur du texte' }, // pastille → popover PALETTE (six couleurs dont l'encre #1f2328) — PATCH payload.color via barColor existant.
  { id: 'highlight', label: 'Surligneur' },
  { id: 'comment', label: 'Commenter' }, // composer commentaires E03/S3 réutilisé — ancré sur l'élément.
  { id: 'lock', label: 'Verrouiller' }, // engine verrous E02 existant (barLock), coupé sur texte déjà verrouillé.
];

/** Entrées APRÈS lesquelles un filet vertical est rendu : après font-size · line-height · lien — ordre Miro
 *  « stepper taille ‖ gras … interligne ‖ lien ‖ couleur · surligneur ‖ commentaire · verrou ». REGISTRE à part
 *  entière : le composant et les tests consomment CE tableau (positions testées, jamais recopiées — leçon F1 S2). */
export const TEXT_BAR_SEPARATORS_AFTER: ReadonlyArray<string> = ['font-size', 'line-height', 'link'];

/** Renégociation demandeur 2026-12-13 (« plus d'icône grisée, plus de bientôt ») : la rangée texte est TOUTE
 *  câblée — moteur format posé (bold/italic via gras, align, bullets, lineHeight, linkUrl, textHighlight),
 *  stepper taille, encre, famille (lettrage), grille « Autres formes », composer commentaires E03/S3 et verrous
 *  E02. Plus AUCUN contrôle grisée sur cette variante. Partition PAR TYPE : jamais de fusion entre partitions. */
const TEXT_WIRED_CONTROLS: ReadonlySet<string> = new Set([
  'element-type', 'font-family', 'font-size',
  'bold', 'align', 'bullets', 'line-height', 'link',
  'color', 'highlight', 'comment', 'lock',
]);

/** Source minimale reçue par planTextBar — BoardElement y satisfait structurellement (même sort que StickyBarSource). */
export interface TextBarSource extends ElementLike {
  lockLevel?: string;
  lockedBy?: string | null;
  payload?: Partial<ElementPayload>;
}

/** Plan de la variante texte : un état par contrôle du registre + les deux miroirs du rendu réel (encre et
 *  taille réellement affichées) + le résumé verrou. Les états réutilisent ContextEntryPlan (invariant
 *  !wired ⟹ !enabled) — même séparation états-seuls que planStickyBar ; refus nommés restent côté E02. */
export interface TextBarPlan {
  /** Un état par entrée de TEXT_BAR_ENTRIES, dans l'ordre du registre (passe plate pour tests et composant). */
  controls: ReadonlyArray<ContextEntryPlan>;
  /** Encre RÉELLEMENT rendue (`payload.color ?? '#1f2328'`, miroir exact du rendu texte) — la pastille et
   *  l'actif de palette affichent CETTE couleur, jamais une couleur inventée. */
  currentFill: string;
  /** Taille RÉELLEMENT rendue (`payload.fontSize ?? 16` EDGE défaut) — le stepper affiche et part de CE
   *  nombre (jamais une valeur inventée), miroir du rendu texte. */
  currentFontSize: number;
  /** Famille RÉELLEMENT rendue du lettrage (`renderedFontFamilyId` : payload.fontFamily ou défaut du catalogue) —
   *  le bouton Police et l'actif du sous-menu affichent CETTE famille, jamais une valeur inventée (story lettrage). */
  currentFontFamily: string;
  lock: ContextLockSummary;
}

/** planner pur de la variante texte — câblé/grisé par contrôle + résumés verrou, encre et taille, testable
 *  hors DOM (même doctrine que planStickyBar : états seuls, effets toujours côté board).
 *  Règles gelées :
 *  - tout le texte riche : grisés « bientôt », inertie par flag `wired: false` (REQ-05) — l'icône type et la
 *    famille Police REJOINDENT les câblages depuis la décision demandeur 2026-12-13 / story lettrage ;
 *    Commenter rejoint les entrées sans engine (Q2=A S1) ;
 *  - font-size / color : câblées SAUF si un verrou quelconque est posé — coupe de TOUT contrôle de
 *    modification sur texte verrouillé/protégé, stepper et pastille compris ; refus autrui nommé = pipeline E02 ;
 *  - lock : miroir des plans ⋮ / post-it (active uniquement déverrouillée — lever/retrait nommés vivent dans
 *    le squelette S1 inchangé, décision Q1=B). */
export function planTextBar(element: TextBarSource | null, pseudo: string | null): TextBarPlan {
  const rawLevel = element?.lockLevel ?? 'none';
  const level = (rawLevel === 'simple' || rawLevel === 'protected') ? rawLevel : 'none';
  const lockedBy = element?.lockedBy ?? null;
  // isForeignProtected est déclarée plus haut dans ce module (section planBulkAction) — même règle texte.
  const foreignProtected = level === 'protected' && lockedBy !== pseudo;

  /** État d'un contrôle : câblé si engine, puis affranchi par l'état du verrou (REQ-07 / INV-T2). */
  const stateFor = (id: string): ContextEntryPlan => {
    if (!TEXT_WIRED_CONTROLS.has(id)) return { id, enabled: false, wired: false }; // grisée « bientôt », inerte.
    // Tout verrou posé (simple OU protégé, de qui que ce soit) coupe la modification — matrice E02 inchangée ;
    // le refus serveur nommé reste émis par les handlers existants, jamais muet.
    const enabled = level === 'none';
    return { id, enabled, wired: true };
  };

  // Miroirs EXACTS du rendu texte (views/CanvasBoard.tsx) : `color ?? '#1f2328'` et `fontSize ?? 16`.
  const rawColor = element?.payload?.color;
  const currentFill = typeof rawColor === 'string' && rawColor.length > 0 ? rawColor : '#1f2328';
  const rawSize = element?.payload?.fontSize;
  const currentFontSize = typeof rawSize === 'number' && Number.isFinite(rawSize) ? rawSize : TEXT_DEFAULT_FONT_SIZE;

  return {
    controls: TEXT_BAR_ENTRIES.map((entry) => stateFor(entry.id)),
    currentFill,
    currentFontSize,
    // Miroir EXACT du rendu du lettrage (story lettrage) — même helper que les plans post-it/forme.
    currentFontFamily: renderedFontFamilyId(element?.payload?.fontFamily),
    lock: { level, lockedBy, foreignProtected },
  };
}

/** Geste WIRÉ ▴/▾ du stepper taille : taille bornée [8,96] — constantes miroirs EXACTS du clamp serveur
 *  (server/elements-routes.ts). Le rendu est arrondi à l'entier le plus proche pour qu'un geste n'hérite
 *  jamais d'une valeur fractonnaire stockée par un PATCH manuel ; LE serveur reste la vérité. */
export function planFontSizeStep(current: number, delta: number): number {
  const base = typeof current === 'number' && Number.isFinite(current) ? current : TEXT_DEFAULT_FONT_SIZE;
  const next = Math.round(base + delta);
  return Math.min(MAX_TEXT_FONT_SIZE, Math.max(MIN_TEXT_FONT_SIZE, next));
}

// ---------- epic-toolbar-contextuel-element story « La barre forme choisit sa forme et ses couleurs comme Miro » (S4) : registre pur de la variante forme ----------

/** Repli du fill d'une forme sans `payload.color` stocké (EDGE défaut) — miroir EXACT de SHAPE_PLACE_COLOR côté
 *  views/CanvasBoard.tsx : le fill réellement rendu (`payload.color ?? '#ffffff'`) EST LA vérité des deux pastilles
 *  et de l'actif de palette. DIFFÈRE de l'encre texte (#1f2328) — une forme n'affiche JAMAIS l'encre comme fill. */
export const SHAPE_DEFAULT_FILL = '#ffffff';

/** Repli de la forme sans `payload.shape` stocké (EDGE défaut) — miroir EXACT du rendu (`String(payload.shape ?? 'rectangle')`,
 *  views/CanvasBoard.tsx). La grille « Autres formes » part de LA forme réellement rendue, jamais une valeur inventée. */
export const SHAPE_DEFAULT_SHAPE: ShapeKind = 'rectangle';

/** Les VINGT-TROIS vraies formes géométriques (ToolRail + partie formes de la grille « Autres formes »).
 *  Les 4 fausses formes polygonales (card/text-block/document/note) restent acceptées par SHAPES serveur
 *  pour la rétro-compatibilité, mais la grille « Autres formes » utilise SWITCH_TYPE_OPTIONS (vrais types). */
export const SHAPE_OPTIONS: ReadonlyArray<{ kind: ShapeKind; label: string }> = [
  // 8 formes visibles dans la grille initiale (après les 4 entrées Carte / Texte / Post-it carré / Post-it large) :
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'rounded-square', label: 'Carré arrondi' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Losange' },
  { kind: 'callout', label: 'Bulle de dialogue' },
  { kind: 'parallelogram', label: 'Parallélogramme' },
  { kind: 'star', label: 'Étoile' },
  // 15 formes supplémentaires dépliées par « Plus de formes » :
  { kind: 'arrow-right', label: 'Flèche à droite' },
  { kind: 'arrow-left', label: 'Flèche à gauche' },
  { kind: 'double-arrow', label: 'Double flèche' },
  { kind: 'pentagon', label: 'Pentagone' },
  { kind: 'hexagon', label: 'Hexagone' },
  { kind: 'octagon', label: 'Octogone' },
  { kind: 'table', label: 'Tableau' },
  { kind: 'trapezoid', label: 'Trapèze' },
  { kind: 'burst', label: 'Explosion' },
  { kind: 'cross', label: 'Croix' },
  { kind: 'cylinder', label: 'Cylindre' },
  { kind: 'brace-left', label: 'Accolade gauche' },
  { kind: 'brace-right', label: 'Accolade droite' },
  { kind: 'step', label: 'Étape' },
  { kind: 'pentagon-arrow', label: 'Pentagone fléché' },
];

/** Cible réelle d'une case de la grille Miro « Autres formes » (27 cases). */
export type SwitchTypeTarget =
  | { kind: 'card' }
  | { kind: 'text' }
  | { kind: 'sticky'; variant: 'square' | 'rect' }
  | { kind: 'shape'; shape: ShapeKind };

export interface SwitchTypeOption {
  id: string;
  label: string;
  target: SwitchTypeTarget;
  disabled?: boolean;
}

/** Grille Miro « Autres formes » — 27 cases exactes : Carte (grisée bientôt), Texte (T),
 *  Pense-bête carré (200×200), Pense-bête large (300×180), puis les 23 vraies formes géométriques. */
export const SWITCH_TYPE_OPTIONS: ReadonlyArray<SwitchTypeOption> = [
  { id: 'card', label: 'Carte', target: { kind: 'card' }, disabled: true },
  { id: 'text', label: 'Texte', target: { kind: 'text' } },
  { id: 'sticky-square', label: 'Pense-bête carré', target: { kind: 'sticky', variant: 'square' } },
  { id: 'sticky-rect', label: 'Pense-bête large', target: { kind: 'sticky', variant: 'rect' } },
  ...SHAPE_OPTIONS.map((option) => ({
    id: option.kind,
    label: option.label,
    target: { kind: 'shape' as const, shape: option.kind },
  })),
];

/** Nombre de cases visibles dans la grille « Autres formes » pliée (4 lignes × 3 colonnes = 12) avant « Plus de formes ». */
export const SWITCH_TYPE_COLLAPSED_COUNT = 12;

/** Identifiant actif dans SWITCH_TYPE_OPTIONS pour l'élément courant (anneau actif + icône gauche dynamique). */
export function activeSwitchTypeId(
  element: { type: string; w?: number | null; h?: number | null; payload?: { shape?: unknown } } | null | undefined,
): string | null {
  if (!element) return null;
  if (element.type === 'text') return 'text';
  if (element.type === 'sticky') {
    return isWideSticky(element.w, element.h) ? 'sticky-rect' : 'sticky-square';
  }
  if (element.type === 'shape') {
    const raw = element.payload?.shape;
    return typeof raw === 'string' && raw.length > 0 ? raw : SHAPE_DEFAULT_SHAPE;
  }
  return null;
}

/** Miroir EXACT de la couleur du texte interne d'une forme (`payload.textColor` sinon `shapeInk(fill)` ;
 *  `'transparent'` → `'#1f2328'`). Partagé entre planShapeBar, CanvasBoard (rendu) et barShapeTextColor. */
export function renderedShapeTextColor(
  payload: { color?: unknown; textColor?: unknown } | undefined,
): string {
  const rawText = payload?.textColor;
  if (typeof rawText === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawText)) return rawText;
  const rawFill = payload?.color;
  const fill = typeof rawFill === 'string' && rawFill.length > 0 ? rawFill : SHAPE_DEFAULT_FILL;
  return shapeInk(fill);
}

/** Identifiant d'une entrée de la rangée forme. */
export interface ShapeBarEntry {
  id: string;
  label: string;
  glyph?: string;
  text?: string;
}

/** REGISTRE PUR de la variante forme — parité Miro exacte hors « Convertir en » :
 *  [Forme active] | [Nom police sans Aa] | [Taille ▴▾] | [B̲] [Alignement] [Hauteur de ligne] [Ajout d'une liste] [Lien] |
 *  [A̲ Couleur texte] [Surlignage] | [◌ Bordure] [Remplissage] | [Commentaire] | [Verrouiller] | [⋮]. */
export const SHAPE_BAR_ENTRIES: ReadonlyArray<ShapeBarEntry> = [
  { id: 'element-type', label: 'Autres formes' },
  { id: 'font-family', label: 'Police' },
  { id: 'font-size', label: 'Taille de police' },
  { id: 'text-style', label: 'Type de texte', glyph: 'B' },
  { id: 'align', label: 'Alignement' },
  { id: 'line-height', label: 'Hauteur de ligne' },
  { id: 'bullets', label: "Ajout d'une liste" },
  { id: 'link', label: 'Lien' },
  { id: 'color', label: 'Couleur du texte' },
  { id: 'highlight', label: 'Surlignage' },
  { id: 'stroke-style', label: 'Bordure' },
  { id: 'fill', label: 'Remplissage, couleur et opacité' },
  { id: 'comment', label: 'Commenter' },
  { id: 'lock', label: 'Verrouiller' },
];

/** Entrées APRÈS lesquelles un filet vertical est rendu sur la barre forme (parité Miro). */
export const SHAPE_BAR_SEPARATORS_AFTER: ReadonlyArray<string> = [
  'element-type',
  'font-family',
  'font-size',
  'link',
  'highlight',
  'fill',
  'comment',
  'lock',
];

/** Renégociation 2026-12-13 (« tout implémenté, plus de bientôt ») — TOUS les contrôles de la rangée forme sont
 *  câblés : moteur format posé (Type de texte gras/italique, alignement, hauteur de ligne, puces, lien), surligneur
 *  (`payload.textHighlight`), bordure ◌ (`payload.strokeColor`), fil de commentaires E03/S3 — en plus des six historiques. */
const SHAPE_WIRED_CONTROLS: ReadonlySet<string> = new Set([
  'element-type',
  'font-family',
  'font-size',
  'text-style',
  'align',
  'line-height',
  'bullets',
  'link',
  'color',
  'highlight',
  'fill',
  'stroke-style',
  'comment',
  'lock',
]);

/** Source minimale reçue par planShapeBar — BoardElement y satisfait structurellement. */
export interface ShapeBarSource extends ElementLike {
  lockLevel?: string;
  lockedBy?: string | null;
  payload?: Partial<ElementPayload>;
}

/** Plan de la variante forme : états des contrôles + miroirs du rendu réel (forme, fill, textColor, lettrage). */
export interface ShapeBarPlan {
  controls: ReadonlyArray<ContextEntryPlan>;
  currentShape: string;
  currentFill: string;
  currentTextColor: string;
  currentFontFamily: string;
  currentFontSize: number;
  lock: ContextLockSummary;
}

export function planShapeBar(element: ShapeBarSource | null, pseudo: string | null): ShapeBarPlan {
  const rawLevel = element?.lockLevel ?? 'none';
  const level = (rawLevel === 'simple' || rawLevel === 'protected') ? rawLevel : 'none';
  const lockedBy = element?.lockedBy ?? null;
  const foreignProtected = level === 'protected' && lockedBy !== pseudo;

  const stateFor = (id: string): ContextEntryPlan => {
    if (!SHAPE_WIRED_CONTROLS.has(id)) return { id, enabled: false, wired: false };
    const enabled = level === 'none';
    return { id, enabled, wired: true };
  };

  const rawShape = element?.payload?.shape;
  const currentShape = typeof rawShape === 'string' && rawShape.length > 0 ? rawShape : SHAPE_DEFAULT_SHAPE;
  const rawColor = element?.payload?.color;
  const currentFill = typeof rawColor === 'string' && rawColor.length > 0 ? rawColor : SHAPE_DEFAULT_FILL;

  return {
    controls: SHAPE_BAR_ENTRIES.map((entry) => stateFor(entry.id)),
    currentShape,
    currentFill,
    currentTextColor: renderedShapeTextColor(element?.payload),
    currentFontFamily: renderedFontFamilyId(element?.payload?.fontFamily),
    currentFontSize: renderedFontSize(element?.payload),
    lock: { level, lockedBy, foreignProtected },
  };
}

// ---------- Menu clic droit parité Miro (story-menu-clic-droit-parite-miro) : planners purs T4/T5/T6 ----------

/** Maille du quadrillage monde en px — CALÉE sur la grille CSS `.canvas-container` de styles.css et le
 *  `backgroundSize = 28 × échelle` peint par applyViewport() : les lignes du canevas tombent exactement
 *  sur les multiples de 28 dans le repère monde (le décalage écran suit le pan, la maille reste monde). */
export const CANVAS_GRID_STEP = 28;

/** REQ-13/INV-2 — « Déverrouiller tout » du menu clic droit : variante BOARD-WIDE de planBulkAction('unlock')
 *  restreinte aux verrous posés PAR L'UTILISATEUR COURANT. Retour : les ids à déverrouiller (PATCH
 *  {lockLevel:'none'} par le pipeline gardé existant) + une note nommée des verrous d'AUTRUI laissés intacts
 *  (jamais cibles, jamais cités quand rien n'est déverrouillé). Pur et testable hors DOM. */
export interface UnlockAllPlan {
  /** Ids dont LE COURANT détient le verrou (simple OU protégé posé par soi — réversible par son poseur). */
  targets: string[];
  /** Toast nommé des éléments verrouillés par d'autres, laissés intacts avec leur badge ; null sinon. */
  foreignNote: string | null;
}

/** Source structurelle minimale — le déverrouillage ne dépend PAS du type d'élément (contrairement
 *  à la branche color de planBulkAction) : pas de champ `type` exigé ici. */
export function planUnlockAll(
  elements: ReadonlyArray<ElementLike & { lockLevel?: string; lockedBy?: string | null }>,
  pseudo: string | null,
): UnlockAllPlan {
  const targets: string[] = [];
  const owners = new Set<string>();
  for (const element of elements) {
    if ((element.lockLevel ?? 'none') === 'none') continue; // déverrouillé : rien à faire.
    if (pseudo !== null && element.lockedBy === pseudo) targets.push(element.id); // le mien — simple ou protégé.
    else owners.add(element.lockedBy ?? '—'); // verrou d'autrui (ou poseur inconnu) : JAMAIS ciblé (INV-2).
  }
  const foreignNote =
    targets.length > 0 && owners.size > 0
      ? `Élément(s) verrouillé(s) par ${Array.from(owners).join(', ')} — laissé(s) intact(s).`
      : null; // note émise seulement quand UN déverrouillage a lieu (calque ADV-2 de runBulkAction).
  return { targets, foreignNote };
}

/** REQ-17 — « Aligner sur le quadrillage » pur : quantification du DELTA d'un geste pour que le bord
 *  haut-gauche UNION des éléments déplacés retombe exactement sur une ligne de la maille monde. Le delta
 *  reste UNIQUE (sémantique EDGE-GROUP inchangée — les offsets relatifs du groupe sont préservés) ; injecté
 *  AVANT l'aimantation smart-guides dans le chemin pointermove, donc aperçu live, broadcast et commit suivent
 *  sans toucher au moteur. step dégénéré (≤ 0) → delta brut tel quel (ceinturon). */
export function snapGroupDelta(
  unionStart: { x: number; y: number },
  rawDx: number,
  rawDy: number,
  step: number = CANVAS_GRID_STEP,
): { dx: number; dy: number } {
  if (!(step > 0)) return { dx: rawDx, dy: rawDy };
  const snapAxis = (start: number, delta: number) => Math.round((start + delta) / step) * step - start;
  return { dx: snapAxis(unionStart.x, rawDx), dy: snapAxis(unionStart.y, rawDy) };
}
