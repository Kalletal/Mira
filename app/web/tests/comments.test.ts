import test from 'node:test';
import assert from 'node:assert/strict';
import { upsertThread, removeComment, type CommentThreadDto } from '../src/comments';

/** Doctrine S1/S2 : réducteurs purs testables hors DOM — mêmes assertions que presence.test.ts. */

function thread(id: string, replies: number): CommentThreadDto {
  return {
    id,
    x: 10,
    y: 20,
    body: `racine ${id}`,
    authorPseudo: 'marc',
    createdAt: '2026-12-10 10:00:00',
    replies: Array.from({ length: replies }, (_, index) => ({
      id: `${id}-r${index}`,
      body: `réponse ${index}`,
      authorPseudo: 'alice',
      createdAt: '2026-12-10 10:01:00',
    })),
  };
}

test('upsertThread : un fil inconnu rejoint la liste avec son DTO normalisé', () => {
  const next = upsertThread([], thread('t1', 1));
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 't1');
  assert.equal(next[0].replies.length, 1);
});

test('upsertThread : un fil déjà connu est REMPLACÉ par le DTO serveur complet (REQ-18a racine+fils)', () => {
  const avant = [thread('t1', 0), thread('t2', 0)];
  const next = upsertThread(avant, thread('t1', 2)); // la resync arrive avec deux réponses de plus.
  assert.equal(next.length, 2);
  assert.equal(next[0].replies.length, 2);
  assert.notEqual(next, avant); // nouvelle référence — l'état React doit repeindre.
});

test('upsertThread : payload malformé (pas d objet / pas d id) = no-op', () => {
  const avant = [thread('t1', 0)];
  assert.equal(upsertThread(avant, null), avant);
  assert.equal(upsertThread(avant, 'bruit'), avant);
  assert.equal(upsertThread(avant, { body: 'sans id' }), avant);
});

test('removeComment : la racine emporte son fil et ses réponses (REQ-18b)', () => {
  const next = removeComment([thread('t1', 2), thread('t2', 0)], 't1');
  assert.deepEqual(next.map((candidate) => candidate.id), ['t2']);
});

test('removeComment : une réponse ne retire qu elle-même — la racine et les autres fils tiennent', () => {
  const next = removeComment([thread('t1', 3)], 't1-r1');
  assert.equal(next.length, 1);
  assert.deepEqual(next[0].replies.map((reply) => reply.id), ['t1-r0', 't1-r2']);
});

test('removeComment : id inconnu ou vide = no-op idempotent (doublons et ids déjà partis)', () => {
  const avant = [thread('t1', 1)];
  assert.deepEqual(removeComment(avant, 'inconnu'), avant);
  assert.deepEqual(removeComment(avant, ''), avant);
});