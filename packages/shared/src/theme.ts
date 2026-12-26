export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'digiyac.theme.v1';

export function getStoredTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch (error) {
    console.warn('Unable to read the saved theme preference.', error);
    return 'light';
  }
}

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#090b10' : '#fffdf5');
  }
}

export function updateTheme(theme: ThemeMode): void {
  applyTheme(theme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.warn('Unable to save the theme preference.', error);
  }
}

export function initializeTheme(): void {
  applyTheme(getStoredTheme());
}
