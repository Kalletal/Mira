/**
 * Pile undo/redo STRICTEMENT PERSONNELLE (epic-historique-restaurable, story 1, REQ-06..REQ-10).
 * Module PUR : aucune DOM ni réseau — le board rejoue les opérations inverses via les endpoints
 * existants create/delete/patch et n'écrit ici que la mécanique de pile.
 *
 * Modèle « deux piles » linéaire façon éditeur / Miro (« only your actions », ~30 gestes, vidée au
 * rechargement) :
 *  - `push(entry)` empile un geste ABOUTI côté undo et DÉGRISSE TOUTE la pile redo (REQ-10) ;
 *  - `takeUndo()` consomme l'entrée undo courante SANS la replacer — l'exécuteur du board la rend
 *    via `restoreForRedo(entry)` si toutes ses opérations inverses ont abouti (sinon elle est
 *    consommée : refus serveur → toast + refreshElements(), matrice I/O REQ-06/REQ-07) ;
 *  - `takeRedo()` consomme l'entrée redo la plus récente et `restoreAfterRedo(entry)` la remet sur
 *    le côté undo (REQ-07 « bouton Undo redevient actif »).
 *
 * Remapping d'id (Design Notes) : annuler une suppression recrée les éléments via POST → NOUVEAUX ids
 * serveur. Chaque opération `create` porte `replaces` = l'identité qu'elle restaure ; l'exécuteur
 * construit le mapping ancien→nouveau et l'applique à l'entrée via `remapHistoryIds`, pour que le Redo
 * (re-suppression) cible les bons ids — comme chez Miro, l'id neuf est accepté.
 */

import type { ElementPayload, ElementType, LockLevel } from './api';

/** REQ-09 — cap de la pile : « une trentaine d'entrées » (parité ~30 actions Miro) ; au-delà, les
 *  plus anciennes tombent silencieusement (`push` décale l'entrée la plus ancienne côté undo). */
export const HISTORY_LIMIT = 30;

/** Corps du POST de recréation à l'identique — miroir du contrat `api.createElement` (mêmes champs ;
 *  type-only import pour garder le module pur, comme selection.ts fait avec ses types). */
export interface CreateElementSpec {
  type: ElementType;
  x: number;
  y: number;
  w?: number | null;
  h?: number | null;
  payload?: ElementPayload;
}

/** Forme du PATCH rejoué (miroir structurel du contrat `api.patchElement` — pas d'import de valeur). */
export interface HistoryPatch {
  x?: number;
  y?: number;
  w?: number | null;
  h?: number | null;
  payload?: ElementPayload;
}

/** Opération inverse rejouée sur un seul élément ; séquentielle dans une liste d'opérations. */
export type HistoryOp =
  /** DELETE /elements/:id — l'undo d'une pose, le redo d'une suppression. */
  | { kind: 'delete'; id: string }
  /** POST recréation à l'identique (l'undo d'une suppression, le redo d'une pose) ; `replaces` porte
   *  l'id ancien dont cette création reprend l'identité — base du remapping après exécution.
   *  « Réappliqué exactement » : le POST n'accepte AUCUN verrou (contrat serveur inchangé), alors
   *  `lockLevel` porte le verrou d'origine à rejouer en PATCH {lockLevel} sur l'id neuf dans la MÊME
   *  séquence, et `attachMembers` les ids des membres survivants (capturés au moment de la suppression)
   *  dont le payload.frameId doit être re-pointé vers le NOUVEL id du cadre recréé — scope mono-niveau,
   *  rejoués en PATCH {payload:{frameId}} juste après la création.
   *  story copier/coller (REQ-07) : `frameLink` porte l'IDENTITÉ (valeur de `replaces`) d'une création
   *  FRAME sœur présente dans la MÊME entrée — à chaque rejeu, l'exécuteur résout cette identité via sa
   *  map in-flight replaces→newId et PATCH {payload:{frameId: résolu}} sur l'élément créé ; cible absente
   *  de la map → patch SAUTÉ, contenu préservé (aucune corruption). L'ordre statique des opérations dans
   *  l'entrée garantit que le parent est toujours créé avant son membre. */
  | { kind: 'create'; replaces?: string; spec: CreateElementSpec; lockLevel?: LockLevel; attachMembers?: readonly string[]; frameLink?: string }
  /** PATCH de retour-avant ou de re-après (déplacement, redimensionnement, édition texte/forme/
   *  couleur) ; les ids des patches ne sont jamais recréés → jamais concernées par un remapping. */
  | { kind: 'patch'; id: string; patch: HistoryPatch };

/** UN geste utilisateur complet = UNE entrée (un drag multi-éléments ou un bulk = N opérations dans
 *  cette seule entrée — Design Notes « granularité »). Les deux listes sont rejouées telles quelles
 *  par le board ; seules les `create` produisent de nouveaux ids (remapping géré par l'appelant). */
export interface HistoryEntry {
  /** Opérations exécutées quand on ANNULE ce geste. */
  undoOps: ReadonlyArray<HistoryOp>;
  /** Opérations exécutées quand on RÉTABLIT le même geste. */
  redoOps: ReadonlyArray<HistoryOp>;
}

/** Pile personnelle en mémoire — mécanique consommer-produire ; l'état vit hors React (ref du board),
 *  la vue n'en dérive que `canUndo`/`canRedo` pour les boutons et raccourcis. */
export interface UndoRedoHistory {
  /** Empile un geste abouti côté undo, purge TOUTE la pile redo (dégraissage REQ-10) et décale les
   *  plus anciennes si le cap est dépassé (REQ-09). Incrémente aussi la génération : toute mutation
   *  de pile par un nouveau geste invalide les branches en vol. */
  push(entry: HistoryEntry): void;
  /** Génération de la pile — incrémentée à CHAQUE push, JAMAIS par take/restore. Le board capture sa
   *  valeur avant le rejouer (async) et n'effectue `restoreForRedo`/`restoreAfterRedo` que si elle est
   *  inchangée : un geste poussé pendant le rejeu doit tuer la branche périmée au lieu de la laisser
   *  ressusciter derrière lui (REQ-10 « nouveau geste → toute la pile redo tombe »). */
  generation(): number;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Retire l'entrée undo courante ; l'appelant LUI-MÊME décide de sa destination (`restoreForRedo`
   *  sur aboutissement complet, ou simple oubli = entrée consommée après refus serveur). */
  takeUndo(): HistoryEntry | null;
  /** Remet une entrée annulée dans la pile redo (ordre LIFO : le plus récemment annulé se rétablit
   *  en premier — comportement éditeur standard). */
  restoreForRedo(entry: HistoryEntry): void;
  /** Retire l'entrée redo la plus récente ; destination `restoreAfterRedo` sur aboutissement. */
  takeRedo(): HistoryEntry | null;
  /** Remet une entrée rétablie sur le côté undo (REQ-07 — Annuler redevient possible). */
  restoreAfterRedo(entry: HistoryEntry): void;
}

function insertCapped(stack: HistoryEntry[], entry: HistoryEntry, limit: number): void {
  stack.push(entry);
  // Dégraissage des plus anciennes (REQ-09) — `shift` sur la tête, le queue reste chronologique.
  while (stack.length > Math.max(1, limit)) stack.shift();
}

/** Fabrique de pile ; `limit` par défaut HISTORY_LIMIT (~30 gestes Miro), testable plus bas. */
export function createHistory(limit: number = HISTORY_LIMIT): UndoRedoHistory {
  const undoStack: HistoryEntry[] = [];
  const redoStack: HistoryEntry[] = [];
  let generationCount = 0; // invalidation des restaurations en vol (course du rejouer async).
  return {
    push(entry) {
      redoStack.length = 0; // nouveau geste → l'avenir diverge : toute la pile redo tombe (REQ-10).
      insertCapped(undoStack, entry, limit);
      generationCount += 1; // toute restauration différée antérieure à cette génération est périmée.
    },
    canUndo() {
      return undoStack.length > 0;
    },
    canRedo() {
      return redoStack.length > 0;
    },
    generation() {
      return generationCount;
    },
    takeUndo() {
      return undoStack.pop() ?? null;
    },
    restoreForRedo(entry) {
      insertCapped(redoStack, entry, limit);
    },
    takeRedo() {
      return redoStack.pop() ?? null;
    },
    restoreAfterRedo(entry) {
      insertCapped(undoStack, entry, limit);
    },
  };
}

/** Mapping ancien→nouveau d'identités serveur après recréation (POST) — construit par l'exécuteur
 *  à partir des opérations `create` avec `replaces`. Entrées `[ancien, nouveau]` paires. */
export type IdRemapping = ReadonlyArray<readonly [oldId: string, newId: string]>;

/**
 * Remapping EN PLACE d'une entrée : chaque `delete`/`patch` dont l'id figure dans le mapping passe au
 * id neuf (les deux listes — undo ET redo). C'est lui qui garde cohérents le re-suppression du Redo
 * (après recréation) et les gestes suivants sur ces éléments, ids neufs acceptés « comme chez Miro »
 * (Design Notes). Sans entrée de mapping pour un id : laissé tel quel — pur côté sémantique.
 *
 * Bug terrain 2026-12-12 (« Élément introuvable » sur Z/Y alternés rapides) : les CLÉS d'identité des
 * créations — `replaces` (source du mapping in-flight de chaque rejeu) et `frameLink` (résolu dans ce
 * même mapping) — sont réécrites EN LOCKSTEP avec les deletes/patches. Sans cela, après un premier
 * cycle complet l'entrée portait des clés périmées : le rejeu suivant poussait un mapping [vieux→neuf]
 * sans correspondance et le delete côté undo visait un id MORT → 404 serveur toasté tel quel.
 * Les portées `lockLevel`/`attachMembers` d'une création restent des DONNÉES de restauration, jamais
 * des ids cibles de remapping — `attachMembers` pointent des membres SURVIVANTS (jamais recréés dans
 * l'entrée), hors espace d'identité du mapping : laissées intactes.
 */
export function remapHistoryIds(entry: HistoryEntry, mapping: IdRemapping): void {
  if (mapping.length === 0) return;
  const byOldId = new Map(mapping);
  // Les listes sont lues en ReadonlyArray mais stockées mutables par les fabriques d'entrée : le
  // remapping n'en change QUE les ids portés, jamais la structure ni l'ordre.
  const rewrite = (ops: ReadonlyArray<HistoryOp>): void => {
    for (const op of ops) {
      if ((op.kind === 'delete' || op.kind === 'patch') && byOldId.has(op.id)) {
        const next = byOldId.get(op.id);
        if (typeof next === 'string') (op as { id: string }).id = next;
      }
      if (op.kind === 'create') {
        // Clés d'identité resynchronisées à chaque cycle — le prochain rejeu les rejoue comme sources
        // du mapping ET résout `frameLink` dedans : même espace d'identité, réécriture conjointe.
        const create = op as { replaces?: string; frameLink?: string };
        if (create.replaces !== undefined && byOldId.has(create.replaces)) {
          const nextReplaces = byOldId.get(create.replaces);
          if (typeof nextReplaces === 'string') create.replaces = nextReplaces;
        }
        if (create.frameLink !== undefined && byOldId.has(create.frameLink)) {
          const nextLink = byOldId.get(create.frameLink);
          if (typeof nextLink === 'string') create.frameLink = nextLink;
        }
      }
    }
  };
  rewrite(entry.undoOps);
  rewrite(entry.redoOps);
}