import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pushRecent, RECENTS_LIMIT } from '../src/emoji-recents';

/** Rangée « Récemment utilisés » du panneau Émojis (extension demandeur 2026-12-11 « comme sur
 *  Messenger ») — le cœur PUR est testé ici ; l'adaptateur localStorage (gardé contre mode privé /
 *  node) n'a pas de comportement à prouver au-delà : absent → rangée absente, jamais d'erreur. */
describe('emoji-recents — logique pure de la rangée « Récemment utilisés »', () => {
  it('le plus récent passe en tête, les doublons défilent vers l’avant', () => {
    assert.deepEqual(pushRecent(['2764.svg', '1F600.svg'], '2600.svg'), ['2600.svg', '2764.svg', '1F600.svg']);
    assert.deepEqual(pushRecent(['2600.svg', '2764.svg'], '2600.svg'), ['2600.svg', '2764.svg']); // reposer le ☀️ ne double pas.
  });

  it('la liste est bornée au garde-fou — les plus anciens défilent', () => {
    const long = Array.from({ length: RECENTS_LIMIT }, (_, i) => `${i}.svg`);
    const next = pushRecent(long, 'newest.svg');
    assert.equal(next.length, RECENTS_LIMIT);
    assert.equal(next[0], 'newest.svg');
    // Le plus récent prend la tête : c'est la FIN de liste qui défile (la 36e entrée d'origine).
    assert.ok(!next.includes(`${RECENTS_LIMIT - 1}.svg`), 'l’entrée en queue de la liste bornée a défilé');
    assert.ok(next.includes('0.svg'), 'les plus récents sont conservés');
  });

  it('la liste d’origine n’est jamais mutée (ré-agenda React propre)', () => {
    const original = ['1F600.svg'];
    pushRecent(original, '2600.svg');
    assert.deepEqual(original, ['1F600.svg']);
  });

  it('liste vide → un premier posé initialise la rangée', () => {
    assert.deepEqual(pushRecent([], '2600.svg'), ['2600.svg']);
  });
});