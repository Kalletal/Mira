import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { readTheme, resolveTheme, saveTheme, storedTheme, writeTheme, THEME_STORAGE_KEY, type KeyValueStorage, type Theme } from '../src/theme';

/** Story-theme-sombre — stockage de la préférence thème (REQ-02 défaut clair, REQ-05 mémorisation).
 *  Le rendu navigateur des deux thèmes est vérifié par le test manuel documenté ; ici on prouve
 *  les cas purs : défaut, aller-retour, valeur corrompue et stockage indisponible. */

function fakeStorage(initial: Record<string, string> = {}): KeyValueStorage & { dump(): Record<string, string>; writes: number } {
  const data = { ...initial };
  return {
    writes: 0,
    getItem(key) { return key in data ? data[key] : null; },
    setItem(key, value) { this.writes += 1; data[key] = String(value); },
    dump() { return data; },
  };
}

function throwingStorage(): KeyValueStorage {
  return {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceeded'); },
  };
}

describe('Thème — préférence mémorisée (story-theme-sombre)', () => {
  it('REQ-02 : aucune valeur stockée → Clair', () => {
    assert.equal(readTheme(fakeStorage()), 'light');
    assert.equal(resolveTheme(null), 'light');
  });

  it('REQ-05 : aller-retour Sombre puis Clair sous la clé mira.theme', () => {
    const storage = fakeStorage();
    writeTheme(storage, 'dark' as Theme);
    assert.equal(storage.dump()[THEME_STORAGE_KEY], 'dark');
    assert.equal(readTheme(storage), 'dark'); // visite suivante : relecture du dernier choix
    writeTheme(storage, 'light' as Theme);
    assert.equal(readTheme(storage), 'light');
  });

  it('REQ-02 : valeur stockée invalide ou corrompue → repli Clair', () => {
    for (const raw of ['nuit', 'DARK', '', '1']) {
      assert.equal(resolveTheme(raw), 'light', `« ${raw} » doit valoir clair`);
    }
  });

  it('Edge : getItem qui lève → Clair sans crash ; setItem qui lève → pas d’erreur propagée', () => {
    assert.doesNotThrow(() => assert.equal(readTheme(throwingStorage()), 'light'));
    assert.doesNotThrow(() => writeTheme(throwingStorage(), 'dark')); // REQ-05 : la session garde son thème appliqué
  });

  it('Garde navigateur hors DOM : storedTheme retombe sur Clair sans window', () => {
    // Node de test sans localStorage : le repli doit tenir, pas d’exception (graceful degradation).
    assert.equal(storedTheme(), 'light');
  });

  it('Liaison anti-flash : le script du head miroir exactement THEME_STORAGE_KEY', () => {
    // Le littéral vit dans DEUX fichiers (script inline index.html + module theme.ts) ; sans ce test,
    // un renommage de clé casserait silencieusement la mémorisation au rechargement (revue bmad-review).
    const html = readFileSync(fileURLToPath(new URL('../index.html', import.meta.url)), 'utf8');
    assert.ok(
      html.includes(`localStorage.getItem('${THEME_STORAGE_KEY}')`),
      `le script anti-flash de index.html doit lire la clé « ${THEME_STORAGE_KEY} »`,
    );
  });
});
