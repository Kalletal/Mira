/**
 * Presse-papiers interne du board (story copier/coller, REQ-01..REQ-09) — module PUR : aucune DOM ni
 * réseau. Le presse-papiers est une mémoire de SESSION (ref du board, jamais persisté — vidée au
 * démontage/reload par key={boardId}) ; ce module ne fournit que la mécanique des snapshots et des
 * specs de collage, testable sans React.
 *
 * Contrat d'ancrage (décision demandeur 2026-12-12 — parité Miro) : le premier Ctrl+V pose la
 * bbox d'origine du contenu EXACTEMENT sous l'ancre monde fourni (dernière position pointeur, ou
 * centre visible en repli côté vue) ; chaque Ctrl+V successif sur le même contenu décale d'un pas
 * fixe PASTE_STACK_STEP en diagonale via `repeatIndex` — compteur remis à zéro au re-copier.
 */

import { DELETED_ACCOUNT_LABEL } from './api';
import type { ElementPayload, ElementType } from './api';
import type { CreateElementSpec } from './history';

/** Source minimale d'un élément du presse-papiers — structurelle (BoardElement y satisfait
 *  structurellement, même sort que DragPlanSource/ResizePlanSource côté selection.ts). */
export interface ClipboardSource extends ElementLikeMin {
  type: ElementType;
  x: number;
  y: number;
  w: number | null;
  h: number | null;
  payload?: Partial<ElementPayload> | null;
}

/** Id seul — miroir structurel d'`ElementLike` de selection.ts (pas d'import croisé pour un alias). */
interface ElementLikeMin {
  id: string;
}

/** Instantané copié d'un élément : position RELATIVE à l'origine de la bbox de la sélection, payload
 *  porté tel quel (le pointeur frameId est retiré au collage — voir planPasteSpecs), et le
 *  pointeur cadre d'origine pour le rattachement des copies-membres (REQ-07). */
export interface ClipboardItem {
  /** Id source de l'élément copié — sert uniquement aux liens cadres DANS le contenu, jamais émis. */
  sourceId: string;
  type: ElementType;
  /** Décalage monde depuis l'origine (coin haut-gauche arrondi) de la bbox de la sélection copiée. */
  relX: number;
  relY: number;
  w: number | null;
  h: number | null;
  payload: ElementPayload;
  /** Id du cadre source pointé par payload.frameId au moment de la copie (null = pas de parent).
   *  Un parent présent dans le même contenu déclenchera le rattachement des copies (REQ-07). */
  parentSourceId: string | null;
}

/** Contenu du presse-papiers : les items + l'origine bbox (pour documentation/debug — le collage ne
 *  rejoue que relX/relY, donc l'origine n'a pas à survivre au snapshot). Liste vide JAMAIS produite
 *  par planCopy (retourne null à la place — REQ-10 « sélection absente → aucun appel »). */
export interface ClipboardContent {
  items: readonly ClipboardItem[];
}

/** Pas fixe de décalage diagonal (px monde) appliqué par Ctrl+V/Ctrl+D successifs sur le même contenu
 *  (décision demandeur 2026-12-12 — « ~24 px en diagonale »). */
export const PASTE_STACK_STEP = 24;

/** Copie de payload sans le pointeur cadre : les copies sont posées DÉTACHÉES au POST puis, le cas
 *  échéant, re-rattachées par PATCH {payload:{frameId}} vers le NOUVEAU id du cadre copié (REQ-07) —
 *  jamais vers l'ancien id d'une origine qui vit encore sur le board. */
function payloadWithoutFrame(payload: Partial<ElementPayload> | null | undefined): ElementPayload {
  const copy = { ...(payload ?? {}) } as Record<string, unknown>;
  delete copy.frameId;
  return copy as ElementPayload;
}

/** REQ-01 — snapshot de la sélection en contenu presse-papiers. Tous les éléments dont l'id figure
 *  dans `selectedIds` sont capturés (l'ordre suit la liste source) ; positions monde RONDIES dès le
 *  snapshot (« coordonnées monde entières » — doctrine posage/drag). L'origine est le coin haut-gauche
 *  de la bbox des points (x, y) : chaque item ne garde que son décalage relatif (`relX`/`relY`), ce qui
 *  rend le collage indépendant de l'endroit d'où la sélection a été copiée.
 *
 *  Aucune émission serveur possible ici — module pur (REQ-01 « no-op réseau », REQ-10).
 *  Retour : null si AUCUN élément de la liste ne correspond à la sélection (copie vide → collage
 *  impossible, la vue n'a rien à planifier). */
export function planCopy(elements: ReadonlyArray<ClipboardSource>, selectedIds: ReadonlySet<string>): ClipboardContent | null {
  const members = elements.filter((element) => selectedIds.has(element.id));
  if (members.length === 0) return null; // sélection vide/étrangère : pas de contenu, zéro appel (REQ-10).
  let originX = Number.POSITIVE_INFINITY;
  let originY = Number.POSITIVE_INFINITY;
  for (const element of members) {
    originX = Math.min(originX, Math.round(element.x));
    originY = Math.min(originY, Math.round(element.y));
  }
  const items: ClipboardItem[] = members.map((element) => {
    // epic-gestion-comptes-admin story S2 (AD-9) — un post-it CONSERVÉ d'un compte supprimé porte
    // payload.author = DELETED_ACCOUNT_LABEL : ce libellé système est refusé au POST par le serveur.
    // Il est retiré dès la COPIE — collage, duplication et Ctrl+Z ultérieurs ne réémettent jamais
    // l'auteur d'un compte disparu (critère mesurable « aucune requête 400 »).
    const payload = { ...(element.payload ?? {}) } as Record<string, unknown>;
    if (typeof payload.author === 'string' && payload.author.trim().toLowerCase() === DELETED_ACCOUNT_LABEL.toLowerCase()) {
      delete payload.author;
    }
    return {
      sourceId: element.id,
      type: element.type,
      relX: Math.round(element.x) - originX,
      relY: Math.round(element.y) - originY,
      w: element.w === null || element.w === undefined ? null : Math.round(element.w),
      h: element.h === null || element.h === undefined ? null : Math.round(element.h),
      payload: payload as ElementPayload, // capturé tel quel (moins l'auteur système) ; le collage retire son propre frameId.
      parentSourceId: typeof element.payload?.frameId === 'string' ? (element.payload!.frameId as string) : null,
    };
  });
  return { items };
}

/** Une entrée de collage planifiée : la spec POST standard à émettre + le pointeur vers le PARENT
 *  source dont la copie doit recevoir ce membre par PATCH après création (REQ-07). Absent = copie
 *  détachée (le parent n'est pas copié dans le même contenu, ou l'élément n'a pas de cadre). */
export interface PastePlanEntry {
  /** Id source de l'élément — la vue s'en sert pour résoudre « quel parent a été recréé ? ». */
  sourceId: string;
  spec: CreateElementSpec;
  /** Présent ⟺ le cadre pointeur est COPIÉ dans ce contenu : la vue émet un PATCH {payload:{frameId}} sur
   *  la copie vers le NOUVEL id du cadre copié après les POST. */
  linkToSourceId?: string;
}

/** REQ-02/REQ-03 — specs de collage du contenu sous l'ancre monde, disposition relative préservée.
 *  `repeatIndex` = nombre de collages DÉJÀ faits sur ce contenu depuis le dernier re-copier : chaque
 *  cran décale tout d'un pas PASTE_STACK_STEP en diagonale (décision demandeur 2026-12-12) — 0 pose
 *  l'origine EXACTEMENT sous l'ancre (premier Ctrl+V « au curseur »). Les dimensions nulles sont
 *  mappées en omis comme elementToCreateSpec (gabarets serveur réappliqués à la pose d'origine).
 *  Foncteur pur : le même contenu rejoué aux mêmes entrées produit les mêmes specs,
 *  sans jamais muter `content` — c'est lui
 *  qui garantit « duplication sans toucher le presse-papiers » (REQ-09) et le collage répété non
 *  consommé (REQ-03). */
export function planPasteSpecs(content: ClipboardContent | null, anchorWorld: { x: number; y: number }, repeatIndex: number): PastePlanEntry[] {
  if (!content || content.items.length === 0) return []; // presse-papiers vide : rien à coller (REQ-10).
  const step = Math.max(0, Math.trunc(repeatIndex)) * PASTE_STACK_STEP;
  const copiedSourceIds = new Set(content.items.map((item) => item.sourceId));
  return content.items.map((item) => {
    const spec: CreateElementSpec = {
      type: item.type,
      x: Math.round(anchorWorld.x + step + item.relX),
      y: Math.round(anchorWorld.y + step + item.relY),
      w: item.w === null ? undefined : item.w,
      h: item.h === null ? undefined : item.h,
      payload: payloadWithoutFrame(item.payload), // détaché au POST — le rattachement se fait par PATCH.
    };
    const linkToSourceId = item.parentSourceId !== null && copiedSourceIds.has(item.parentSourceId) ? item.parentSourceId : undefined;
    return linkToSourceId === undefined ? { sourceId: item.sourceId, spec } : { sourceId: item.sourceId, spec, linkToSourceId };
  });
}