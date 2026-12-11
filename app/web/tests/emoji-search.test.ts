import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emojiSearchEmptyMessage, searchEmojiIndex, type EmojiIndexEntry } from '../src/emoji-search';

/**
 * Contrat de recherche du panneau Émojis (story REQ-13..REQ-15) — module pur sur index synthétique :
 * les cas gelés de la matrice I/O (« soleil », « SOLEIL », « zertyu »), l'insensibilité à la casse,
 * les mots-clés EN + FR et la grille initiale complète. L'index réel (~4 500 entrées OpenMoji) est
 * produit par scripts/fetch-openmoji.mjs ; son format est miroité ici champ par champ.
 */

const FIXTURE: EmojiIndexEntry[] = [
  { id: '2600', file: '2600.svg', name: 'sun', keywords: ['sun', 'bright', 'weather'], label: 'soleil', fr: ['météo', 'chaud'] },
  { id: '1F31E', file: '1F31E.svg', name: 'sun with face', keywords: ['sun', 'face'], label: 'soleil avec visage', fr: [] },
  { id: '1F600', file: '1F600.svg', name: 'grinning face', keywords: ['cheerful', 'happy', 'smile'], label: 'visage rieur', fr: ['sourire', 'heureux'] },
  // Entrée sans traduction FR (comme ~2 500 visuels de l'index réel) : ne casse jamais la recherche.
  { id: 'E431', file: 'E431.svg', name: null, keywords: [], label: null, fr: [] },
];

describe('emoji-search — contrat de recherche local (REQ-14)', () => {
  it('« soleil » rend l’émoji attendu ET ses similarités (FR)', () => {
    const hits = searchEmojiIndex(FIXTURE, 'soleil').map((entry) => entry.id);
    assert.deepEqual(hits, ['2600', '1F31E'], 'le ☀️ d’abord (ordre de l’index), puis ses similarités');
  });

  it('« SOLEIL » (casse quelconque) rend exactement les mêmes résultats que « soleil »', () => {
    const lower = searchEmojiIndex(FIXTURE, 'soleil');
    assert.deepEqual(searchEmojiIndex(FIXTURE, 'SOLEIL'), lower);
    assert.deepEqual(searchEmojiIndex(FIXTURE, 'SoLeIl'.toLowerCase().toUpperCase()), lower);
  });

  it('« zertyu » affiche l’état vide : aucune entrée, grille intacte côté appelant', () => {
    assert.deepEqual(searchEmojiIndex(FIXTURE, 'zertyu'), []);
    // L’index d’origine n’est jamais muté par le filtrage (la grille « intacte » du contrat).
    assert.equal(FIXTURE.length, 4);
  });

  it('les mots-clés ANGLAIS trouvent aussi (« smile », « weather »)', () => {
    assert.deepEqual(searchEmojiIndex(FIXTURE, 'smile').map((entry) => entry.id), ['1F600']);
    assert.ok(searchEmojiIndex(FIXTURE, 'weather').some((entry) => entry.id === '2600'));
  });

  it('les mots-clés FRANÇAIS trouvent aussi (« sourire »)', () => {
    assert.deepEqual(searchEmojiIndex(FIXTURE, 'sourire').map((entry) => entry.id), ['1F600']);
  });

  it('diacritiques ignorés : « emoticone » trouve l’entrée traduite', () => {
    const fixture: EmojiIndexEntry[] = [{ ...FIXTURE[2], fr: ['émoticône'] }];
    assert.deepEqual(searchEmojiIndex(fixture, 'emoticone').map((entry) => entry.id), ['1F600']);
  });

  it('l’hexcode est cherchable (« 1f600 »)', () => {
    assert.deepEqual(searchEmojiIndex(FIXTURE, '1f600').map((entry) => entry.id), ['1F600']);
  });

  it('requête vide ou blanche → index ENTIER dans l’ordre d’origine (grille immédiate REQ-13)', () => {
    assert.deepEqual(searchEmojiIndex(FIXTURE, ''), FIXTURE);
    assert.deepEqual(searchEmojiIndex(FIXTURE, '   '), FIXTURE);
  });

  it('copy de l’état vide sobre reprenant la requête saisie', () => {
    assert.equal(emojiSearchEmptyMessage(' zertyu '), 'Aucun émoji trouvé pour zertyu');
  });
});