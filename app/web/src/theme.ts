/**
 * Thème Clair / Sombre (story-theme-sombre) — préférence utilisateur mémorisée.
 *
 * REQ-02 : aucune valeur stockée → Clair ; une valeur invalide ou un stockage inaccessible
 * retombe sur Clair sans erreur visible. La bascule est un choix explicite de l'utilisateur
 * (jamais prefers-color-scheme automatique).
 */

export type Theme = 'light' | 'dark';

/** Clé localStorage — précédent `mira.home.view-mode` (HomeView). Miroir dans index.html
 *  pour le script anti-flash du head : changer cette clé change l'autre. */
export const THEME_STORAGE_KEY = 'mira.theme';

/** Forme minimale d'un stockage — compatible `localStorage`, injectable pour les tests
 *  (pattern pur de web/tests, aucun DOM requis). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Valeur stockée → thème. Tout ce qui n'est pas « dark » vaut Clair (REQ-02), valeur corrompue comprise. */
export function resolveTheme(raw: string | null): Theme {
  return raw === 'dark' ? 'dark' : 'light';
}

/** Lit la préférence — toute erreur de stockage retombe sur Clair, jamais de crash. */
export function readTheme(storage: KeyValueStorage): Theme {
  try {
    return resolveTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

/** Persiste le choix — un échec d'écriture laisse la session courante en mémoire sans erreur visible. */
export function writeTheme(storage: KeyValueStorage, theme: Theme): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* Stockage indisponible (mode privé bloqué…) : le thème appliqué reste valable pour la session. */
  }
}

/** Pose `data-theme="dark"` sur <html> ; le Clair retire l'attribut (défaut = clair, pas d'attribut). */
export function applyTheme(theme: Theme): void {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

/** Stockage navigateur gardé — `null` si localStorage est inaccessible. */
function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Thème mémorisé côté navigateur (Clair en repli). Source unique de vérité au chargement. */
export function storedTheme(): Theme {
  const storage = browserStorage();
  return storage ? readTheme(storage) : 'light';
}

/** Mémorise un choix — sans effet sur le thème appliqué (voir applyTheme), sans jamais lever. */
export function saveTheme(theme: Theme): void {
  const storage = browserStorage();
  if (storage) writeTheme(storage, theme);
}

/** Applique la préférence mémorisée au chargement de l'app — appelé avant le premier rendu (REQ-05). */
export function initTheme(): Theme {
  const theme = storedTheme();
  applyTheme(theme);
  return theme;
}
