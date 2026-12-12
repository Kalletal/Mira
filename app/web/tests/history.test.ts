/** Tests unitaires de la pile undo/redo pure (epic-historique-restaurable, story 1) — même pattern que
 *  les autres tests web : node:test + node:assert/strict sur imports directs, sans DOM ni réseau.
 *  Couvre la matrice I/O du plan côté cœur testable : cap 30 (REQ-09), vidage redo après nouveau geste
 *  et état initial vide (REQ-09/REQ-10), LIFO undo→redo dans une même session (REQ-06/REQ-07),
 *  remapping d'id recréation→re-suppression (Design Notes) et dégraissage redo (REQ-10). */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HISTORY_LIMIT, createHistory, remapHistoryIds, type HistoryEntry } from '../src/history';

/** Entrée factice traçable : la liste d'opérations sert de signature dans les assertions. */
function entry(tag: string): HistoryEntry {
  return { undoOps: [{ kind: 'patch', id: tag, patch: {} }], redoOps: [] };
}

/** Signature lisible d'une entrée pour les assertions (ids des opérations undo). */
function signature(e: HistoryEntry | null): string[] {
  return e ? e.undoOps.map((op) => ('id' in op ? String(op.id) : '?')) : [];
}

describe('history — pile undo/redo personnelle (REQ-06..REQ-10)', () => {
  it('état initial : rien à annuler ni rétablir (boutons grisés au chargement d\'un board)', () => {
    const history = createHistory();
    assert.equal(history.canUndo(), false);
    assert.equal(history.canRedo(), false);
    assert.equal(history.takeUndo(), null);
    assert.equal(history.takeRedo(), null);
  });

  it('push → canUndo vrai ; takeUndo consomme et ne rétablit PAS tout seul (l\'appelant décide)', () => {
    const history = createHistory();
    history.push(entry('pose'));
    assert.equal(history.canUndo(), true);
    assert.equal(history.canRedo(), false);
    const taken = history.takeUndo();
    assert.notEqual(taken, null);
    // Aucune destination implicite : tant que restoreForRedo n'a pas été appelé, la pile redo reste vide.
    assert.equal(history.canUndo(), false);
    assert.equal(history.canRedo(), false);
  });

  it('undo abouti → restoreForRedo expose le Redo et l\'ordre LIFO rétablit du plus récent au plus ancien', () => {
    const history = createHistory();
    history.push(entry('premier'));
    history.push(entry('second'));
    // Annulation des deux gestes (REQ-06 : « pile pointée sur l'entrée annulée »).
    const firstTaken = history.takeUndo() as HistoryEntry;
    history.restoreForRedo(firstTaken);
    const secondTaken = history.takeUndo() as HistoryEntry;
    history.restoreForRedo(secondTaken);
    assert.equal(history.canUndo(), false);
    assert.equal(history.canRedo(), true);
    // Ordre d'empilement classique : le DERNIER annulé ('premier', dépile en second) se rétablit
    // en premier ; pour UN SEUL geste (le cas REQ-06/REQ-07) le cycle est exactement Z puis Y.
    assert.deepEqual(signature(history.takeRedo()), ['premier']);
    assert.deepEqual(signature(history.takeRedo()), ['second']);
    assert.equal(history.canRedo(), false);
  });

  it('redo abouti → restoreAfterRedo remet l\'entrée côté undo (REQ-07 « bouton Undo redevient actif »)', () => {
    const history = createHistory();
    history.push(entry('pose'));
    const undone = history.takeUndo() as HistoryEntry;
    history.restoreForRedo(undone);
    const redone = history.takeRedo() as HistoryEntry;
    assert.equal(redone, undone); // la MÊME entrée — réappliquée exactement (REQ-07).
    history.restoreAfterRedo(redone);
    assert.equal(history.canUndo(), true);
    assert.equal(history.canRedo(), false);
  });

  it('un nouveau geste dégrisse TOUTE la pile redo (REQ-10 « dégraissage redo »)', () => {
    const history = createHistory();
    history.push(entry('un'));
    history.push(entry('deux'));
    const undone = history.takeUndo() as HistoryEntry; // annulation de 'deux'.
    history.restoreForRedo(undone);
    assert.equal(history.canRedo(), true);
    history.push(entry('trois')); // geste neuf après annulation → l'avenir diverge.
    assert.equal(history.canRedo(), false); // redo mort — bouton grisé jusqu'au prochain cycle.
    assert.deepEqual(signature(history.takeUndo()), ['trois']);
  });

  it('REQ-09 : cap à une trentaine d\'entrées — les plus anciennes tombent (31e geste)', () => {
    const history = createHistory();
    for (let i = 0; i < HISTORY_LIMIT + 5; i += 1) history.push(entry(`geste-${i}`));
    assert.equal(history.canUndo(), true);
    // Les 30 derniers gestes restent ; les (HISTORY_LIMIT+5)−30 = 10 plus anciens sont tombés.
    let count = 0;
    while (history.takeUndo() !== null) count += 1;
    assert.equal(count, HISTORY_LIMIT);
    assert.equal(HISTORY_LIMIT, 30); // « une trentaine » — parité Miro documentée.
  });

  it('cap borné aussi sur le côté redo', () => {
    const history = createHistory(2);
    history.push(entry('a'));
    history.push(entry('b'));
    history.push(entry('c')); // 'a' décale (cap 2).
    history.restoreForRedo(entry('r1'));
    history.restoreForRedo(entry('r2'));
    history.restoreForRedo(entry('r3')); // dépasse le cap → plus ancien côté redo perdu.
    assert.deepEqual(signature(history.takeRedo()), ['r3']);
    assert.deepEqual(signature(history.takeRedo()), ['r2']);
    assert.equal(history.canRedo(), false);
  });

  it('remapping recréation→re-suppression : les deletes/patches de l\'entrée suivent le mapping ancien→nouveau', () => {
    // Geste de suppression : undo = recréation (spec remplace 'old1'), redo = re-suppression de 'old1'.
    const deleted: HistoryEntry = {
      undoOps: [{ kind: 'create', replaces: 'old1', spec: { type: 'shape', x: 0, y: 0 } }],
      redoOps: [{ kind: 'delete', id: 'old1' }],
    };
    // Le POST de recréation a rendu l'id serveur neuf 'new1' — même doctrine que le board après exécution.
    remapHistoryIds(deleted, [['old1', 'new1']]);
    assert.equal(deleted.redoOps[0]?.kind === 'delete' && deleted.redoOps[0].id, 'new1'); // re-suppression ciblée juste.
  });

  it('remapping sur l\'annulation d\'une POSE : le redo recrée, puis un Z supprime le NEUF id', () => {
    const placed: HistoryEntry = {
      undoOps: [{ kind: 'delete', id: 'a' }, { kind: 'patch', id: 'b', patch: {} }],
      redoOps: [
        { kind: 'create', replaces: 'a', spec: { type: 'text', x: 1, y: 2 } },
        { kind: 'delete', id: 'z' }, // id sans rapport : jamais réécrit.
      ],
    };
    remapHistoryIds(placed, [['a', 'a-new']]);
    const undoDeletes = placed.undoOps.filter((op) => op.kind === 'delete');
    assert.equal(undoDeletes[0]?.kind === 'delete' && undoDeletes[0].id, 'a-new'); // re-annulation ciblée juste.
    assert.equal(placed.undoOps[1]?.kind === 'patch' && placed.undoOps[1].id, 'b'); // patch hors gesture : intact.
    assert.equal(placed.redoOps[1]?.kind === 'delete' && placed.redoOps[1].id, 'z'); // id étranger : laissé tel quel.
  });

  it('verrou d\'origine et rattachements de cadre portent dans l\'entrée et survivent au remapping', () => {
    // Undo d'une suppression de CADRE VERROUILLÉ avec membres : la recréation porte le verrou à
    // rejouer en PATCH {lockLevel} sur l'id neuf (le POST n'accepte aucun lock) ET les ids des membres
    // survivants à re-pointer vers le NOUVEL id du cadre — REQ-07 « réappliqué exactement ».
    const undoOfDelete: HistoryEntry = {
      undoOps: [{ kind: 'create', replaces: 'frame1', spec: { type: 'frame', x: 4, y: 5 }, lockLevel: 'protected', attachMembers: ['membre-1'] }],
      redoOps: [{ kind: 'delete', id: 'frame1' }],
    };
    remapHistoryIds(undoOfDelete, [['frame1', 'frame2']]);
    const createOp = undoOfDelete.undoOps[0];
    assert.equal(createOp?.kind === 'create' && createOp.lockLevel, 'protected'); // verrou intact.
    assert.deepEqual(createOp?.kind === 'create' ? createOp.attachMembers : null, ['membre-1']); // rattachements intacts — ce sont des ids CIBLES stables (membres), jamais des ids recréés.
    assert.equal(undoOfDelete.redoOps[0]?.kind === 'delete' && undoOfDelete.redoOps[0].id, 'frame2'); // re-suppression ciblée sur le neuf.
  });

  it('cycles undo→redo ENCHAÎNÉS : `replaces` et `frameLink` des créations suivent le mapping — plus de delete périmé (« Élément introuvable » sur Z/Y alternés)', () => {
    // Bug terrain : sans réécriture des CLÉS d'identité, après un cycle complet le prochain rejeu
    // pousse un mapping [vieux→neuf] qui ne correspond déjà plus aux ids vivants portés par les deletes —
    // l'undo suivant DELETE un id mort → 404 serveur « Élément introuvable. » toasté tel quel.
    const pasted: HistoryEntry = {
      undoOps: [{ kind: 'delete', id: 'Fcopy' }, { kind: 'delete', id: 'Mcopy' }],
      redoOps: [
        { kind: 'create', replaces: 'Fcopy', spec: { type: 'frame', x: 0, y: 0 } },
        { kind: 'create', replaces: 'Mcopy', spec: { type: 'sticky', x: 9, y: 9 }, frameLink: 'Fcopy' },
      ],
    };
    // Cycle 1 — le Redo rejoue les créations : l'exécuteur pousse [copie→recréée] pour chaque create.
    remapHistoryIds(pasted, [['Fcopy', 'F2'], ['Mcopy', 'M2']]);
    const redoCreates = pasted.redoOps.filter((op) => op.kind === 'create');
    assert.equal((redoCreates[0] as { replaces?: string }).replaces, 'F2'); // clé d'identité resynchronisée…
    assert.equal((redoCreates[1] as { replaces?: string }).replaces, 'M2');
    assert.equal(redoCreates[1]?.kind === 'create' && redoCreates[1].frameLink, 'F2'); // le lien suit sa cible recréée.
    // Cycle 2 — le Redo suivant jouera un mapping [F2→F3],[M2→M3] ; il doit encore trouver les deletes vivants :
    remapHistoryIds(pasted, [['F2', 'F3'], ['M2', 'M3']]);
    const undoDeletes = pasted.undoOps.filter((op) => op.kind === 'delete');
    assert.equal(undoDeletes[0]?.kind === 'delete' && undoDeletes[0].id, 'F3'); // jamais « Élément introuvable ».
    assert.equal(undoDeletes[1]?.kind === 'delete' && undoDeletes[1].id, 'M3');
  });

  it('génération : chaque push invalide les restaurations en vol ; take/restore ne l\'incrémentent pas', () => {
    const history = createHistory();
    const avant = history.generation();
    history.push(entry('a'));
    assert.notEqual(history.generation(), avant); // un geste neuf rend toute restauration différée périmée (REQ-10).
    const generationApresPush = history.generation();
    const taken = history.takeUndo() as HistoryEntry;
    assert.equal(history.generation(), generationApresPush); // consommer ne fait pas avancer la génération.
    history.restoreForRedo(taken);
    history.push(entry('b'));
    assert.notEqual(history.generation(), generationApresPush); // le prochain take doit comparer une NOUVELLE génération.
  });

  it('mapping vide ou sans correspondance : entrée strictement inchangée (pur côté sémantique)', () => {
    const untouched: HistoryEntry = { undoOps: [{ kind: 'delete', id: 'x' }], redoOps: [] };
    remapHistoryIds(untouched, []);
    remapHistoryIds(untouched, [['inconnu', 'autre']]);
    assert.equal(untouched.undoOps[0]?.kind === 'delete' && untouched.undoOps[0].id, 'x');
  });

  it('gestes d\'autrui intouchables : la pile ne naît que des push du board — aucune entrée distante n\'existe ici', () => {
    // Cas « REQ-06 geste d'autrui » côté cœur pur : sans push, takeUndo est null quel que soit l'état —
    // les événements `resource.changed` ne traversent jamais ce module (garde structurelle du board).
    const history = createHistory();
    assert.equal(history.takeUndo(), null);
    assert.equal(history.canUndo(), false);
  });
});