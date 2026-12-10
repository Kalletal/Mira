/**
 * Multi-sélection canvas — pur, testable sans DOM (REQ-01 → REQ-06).
 * Coordonnées monde uniquement ; l'échelle viewport reste la responsabilité de viewport.ts.
 */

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

/** Outil armable depuis la tool-rail ou un raccourci (REQ-09/REQ-11 — S4) ; `select` = retour Sélection. */
export type ArmableTool = 'select' | 'text' | 'rectangle' | 'ellipse' | 'diamond';

/** Correspondance des touches d'armement Miro-like (EXPERIENCE.md Interaction Primitives). */
const ARM_SHORTCUTS: Readonly<Record<string, ArmableTool>> = { v: 'select', t: 'text', r: 'rectangle', o: 'ellipse', d: 'diamond' };

/** Action clavier déduite d'un évènement brut sur le board (REQ-05 / REQ-06 + garde Never Suppr, revue VG-1).
 *  S4 : un objet `{ arm }` porte l'armement V/T/R/O/D — les actions existantes gardent leur forme chaîne. */
export type BoardKeyAction = 'clear-selection' | 'select-all' | 'delete-selection' | { arm: ArmableTool };

/**
 * Décide de l'action board pour un évènement : Échap vide la sélection ;
 * Ctrl/Cmd+A (hors zone de saisie) tout sélectionne — dans une zone de saisie,
 * le Ctrl+A natif du champ est préservé. S4 (REQ-11) : V/T/R/O/D hors zone de saisie et sans
 * modificateur arment l'outil correspondant — les raccourcis navigateur/système (Ctrl+D, Ctrl+T,
 * AltGr…) ne sont jamais détournés.
 *
 * Contrainte Never « pas de suppression groupée au clavier » rendue testable ici
 * (revue VG-1) : `delete-selection` n'est émise que pour EXACTEMENT un élément ;
 * toute autre taille de sélection ne déclenche aucune action.
 */
export function boardKeyAction(input: { key: string; ctrlOrMeta: boolean; inField: boolean; selectionSize: number; alt?: boolean }): BoardKeyAction | null {
  if (input.key === 'Escape') return 'clear-selection'; // REQ-06
  if (!input.inField && input.ctrlOrMeta && input.key.toLowerCase() === 'a') return 'select-all'; // REQ-05
  if (!input.inField && !input.ctrlOrMeta && input.key === 'Delete') {
    // Ctrl/Meta+Suppr = raccourci natif préservé, aucune action board (revue EDGE-9).
    return input.selectionSize === 1 ? 'delete-selection' : null; // Never « pas de suppression groupée au clavier »
  }
  // REQ-11 — armement V/T/R/O/D : jamais depuis une zone de saisie, ni avec Ctrl/Meta/Alt maintenu
  // (Ctrl+T/Ctrl+D = raccourcis navigateur préservés ; Alt inclut AltGr des claviers FR).
  if (!input.inField && !input.ctrlOrMeta && !input.alt) {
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
