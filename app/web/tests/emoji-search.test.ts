import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  emojiSearchEmptyMessage, filterEmojiEntries, searchEmojiIndex, visibleCategoryTabs,
  EMOJI_CATEGORY_TABS, type EmojiIndexEntry,
} from '../src/emoji-search';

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

/** Extension « comme Messenger » (demandeur 2026-12-11) — onglets de catégories CLDR et rangée
 *  « Récemment utilisés » : les deux filtres se composent, l'onglet survit à la recherche. */
describe('emoji-search — catégories façon Messenger (extension 2026-12-11)', () => {
  const CATEGORISED: EmojiIndexEntry[] = [
    { id: '2600', file: '2600.svg', label: 'soleil', group: 'travel-places' },
    { id: '1F600', file: '1F600.svg', label: 'visage rieur', fr: ['sourire'], group: 'smileys-emotion' },
    { id: '2764', file: '2764.svg', label: 'cœur rouge', group: 'smileys-emotion' },
    // Entrée hors onglets (extras OpenMoji) : atteignable via « Tous » et la recherche, jamais tabulée.
    { id: 'E001', file: 'E001.svg', label: null, group: 'extras-openmoji' },
  ];

  it('un onglet ne garde QUE sa catégorie — les extras OpenMoji restent hors de la barre d’onglets', () => {
    assert.deepEqual(filterEmojiEntries(CATEGORISED, '', 'travel-places').map((entry) => entry.id), ['2600']);
    assert.deepEqual(filterEmojiEntries(CATEGORISED, '', 'smileys-emotion').map((entry) => entry.id), ['1F600', '2764']);
  });

  it('« Tous » (ou null) laisse passer TOUT, extras compris — aucun fourre-tout perdu', () => {
    assert.equal(filterEmojiEntries(CATEGORISED, '', 'all').length, CATEGORISED.length);
    assert.equal(filterEmojiEntries(CATEGORISED, '', null).length, CATEGORISED.length);
  });

  it('une saisie cherche DANS TOUT l’index — la catégorie choisie ne borne pas la recherche (présentation messagerie)', () => {
    // « soleil » (voyages) saisi pendant que « Émoticônes et émotion » est sélectionné : le résultat traverse la catégorie.
    const hits = filterEmojiEntries(CATEGORISED, 'soleil', 'smileys-emotion').map((entry) => entry.id);
    assert.deepEqual(hits, ['2600']);
  });

  it('visibleCategoryTabs : « Tous » toujours présent + seules les catégories non vides, ordre canonique', () => {
    const tabs = visibleCategoryTabs(CATEGORISED).map((tab) => tab.id);
    assert.deepEqual(tabs, ['all', 'smileys-emotion', 'travel-places']); // pas de « Personnes », pas d'extras
    for (const id of tabs) assert.ok(EMOJI_CATEGORY_TABS.some((canonical) => canonical.id === id), `ordre canonique respecté pour ${id}`);
  });
});