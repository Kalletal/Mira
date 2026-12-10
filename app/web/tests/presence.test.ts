import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DRAG_PREVIEW_TIMEOUT_MS,
  decideGesture,
  denialToast,
  diffPositions,
  emptyTally,
  isPreviewExpired,
  isTallyComplete,
  mergeDragFrame,
  removePreviewIds,
  snapshotPositions,
  tallyReserve,
} from '../src/presence';

/**
 * Cas de la matrice E03/S1 couvrant presence.ts : réduction/annulation du geste sur refus nommé
 * (REQ-05), delta des frames émetteur (REQ-07a), agrégation et expiration orpheline 3 s chez le
 * receveur (REQ-08b). Doctrine pure `selection.test.ts` — aucun DOM, aucune socket.
 */

describe('présence E03/S1 — réservation par lot', () => {
  it('un lot entièrement accordé : proceed sans note de refus', () => {
    const tally = tallyReserve(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), { type: 'edit.granted', elementId: 'e2' });
    assert.deepEqual(decideGesture(tally), { kind: 'proceed', grantedIds: ['e1', 'e2'], deniedNote: null });
  });

  it('un lot partiellement refusé réduit au sous-ensemble accordé avec toast nommé (REQ-05)', () => {
    const tally = tallyReserve(
      tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }),
      { type: 'edit.denied', elementId: 'e2', holder: 'marc' },
    );
    assert.deepEqual(decideGesture(tally), { kind: 'proceed', grantedIds: ['e1'], deniedNote: "Élément en cours d'édition par marc." });
  });

  it('un lot entièrement refusé annule le geste avec toast nommé du détenteur (INV-1b)', () => {
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1', holder: 'aline' });
    assert.deepEqual(decideGesture(tally), { kind: 'cancel', deniedNote: "Élément en cours d'édition par aline." });
  });

  it('un refus sans détenteur nommé annule avec le repli nommé — jamais muet (INV-1b)', () => {
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1' });
    assert.equal(decideGesture(tally).kind, 'cancel');
  });

  it('le toast nommé retombe sur un repli nommé si le détenteur est absent (jamais muet)', () => {
    assert.equal(denialToast(undefined), "Élément en cours d'édition par un membre de l’équipe.");
    const tally = tallyReserve(emptyTally(), { type: 'edit.denied', elementId: 'e1' });
    assert.equal(decideGesture(tally).kind, 'cancel');
  });

  it('les réponses hors contrat sont ignorées ; la complétude compte les ids vus', () => {
    const tally = tallyReserve(emptyTally(), { type: 'drag.frame' }); // motif étranger au lot.
    assert.deepEqual(tally, emptyTally());
    assert.equal(isTallyComplete(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), 2), false);
    const full = tallyReserve(tallyReserve(emptyTally(), { type: 'edit.granted', elementId: 'e1' }), { type: 'edit.denied', elementId: 'e2', holder: 'x' });
    assert.equal(isTallyComplete(full, 2), true);
  });
});

describe('présence E03/S1 — frames de drag émetteur (REQ-07a)', () => {
  it('ne rien émettre quand aucune position n\'a bougé depuis le dernier envoi', () => {
    const previous = snapshotPositions([
      { id: 'e1', x: 10, y: 20 },
      { id: 'e2', x: 30, y: 40 },
    ]);
    assert.deepEqual(diffPositions(previous, [
      { id: 'e1', x: 10, y: 20 },
      { id: 'e2', x: 30, y: 40 },
    ]), []);
  });

  it('émettre uniquement les ids réellement déplacés — delta depuis l\'envoi précédent', () => {
    const previous = snapshotPositions([{ id: 'e1', x: 10, y: 20 }]);
    assert.deepEqual(diffPositions(previous, [
      { id: 'e1', x: 42, y: 55 }, // déplacé.
      { id: 'e3', x: 7, y: 8 }, // inconnu du dernier envoi : émis.
    ]), [
      { id: 'e1', x: 42, y: 55 },
      { id: 'e3', x: 7, y: 8 },
    ]);
  });

  it('le snapshot suivant devient la base du prochain delta', () => {
    const first = [{ id: 'e1', x: 0, y: 0 }];
    const sent = snapshotPositions(first);
    assert.deepEqual(diffPositions(sent, first), []); // renvoyé inchangé → rien émis.
    const moved = diffPositions(sent, [{ id: 'e1', x: 5, y: 0 }]);
    assert.equal(snapshotPositions(moved).get('e1')?.x, 5);
  });
});

describe('présence E03/S1 — prévisualisations receveur (REQ-08a/REQ-08b)', () => {
  it('fusionne les frames en positions absolues et horodate la dernière frame', () => {
    const merged = mergeDragFrame(null, [{ id: 'e1', x: 5, y: 6 }], 1000);
    const grown = mergeDragFrame(merged, [{ id: 'e2', x: 7, y: 8 }, { id: 'e1', x: 9, y: 9 }], 1200);
    assert.equal(grown.positions.size, 2);
    assert.deepEqual({ ...grown.positions.get('e1') }, { id: 'e1', x: 9, y: 9 }); // dernière valeur gagne.
    assert.equal(grown.lastFrameAt, 1200);
  });

  it('expire la preview dès 3 s sans frame ni fin — pas avant (REQ-08b)', () => {
    const state = mergeDragFrame(null, [{ id: 'e1', x: 1, y: 1 }], 5000);
    assert.equal(DRAG_PREVIEW_TIMEOUT_MS, 3000); // borne du story, gelée ici.
    assert.equal(isPreviewExpired(state, 7999), false); // 2999 ms : encore vivante.
    assert.equal(isPreviewExpired(state, 8000), true); // exactement 3 s : expirée (borne >=).
    assert.equal(isPreviewExpired(null, 99999), false); // rien à expirer.
  });

  it('retire les ids remplacés par la vérité serveur et vide l\'état si tout part', () => {
    const state = mergeDragFrame(null, [
      { id: 'e1', x: 1, y: 1 },
      { id: 'e2', x: 2, y: 2 },
    ], 0);
    const trimmed = removePreviewIds(state, new Set(['e1']));
    assert.equal(trimmed.positions.size, 1);
    const emptied = removePreviewIds(trimmed, new Set(['e2']));
    assert.equal(emptied.positions.size, 0);
    // Preview vide : plus jamais « expirée » — il n'y a plus rien à peindre.
    assert.equal(isPreviewExpired(emptied, 99_999), false);
  });

  it('les frames malformées ne cassent pas la fusion', () => {
    const state = mergeDragFrame(null, [{ id: '', x: 0, y: 0 }, null as never], 10);
    assert.equal(state.positions.size, 0); // id absent ignoré, payload nul ignoré.
  });
});