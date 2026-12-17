import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  applyTheme,
  getInitialTheme,
  syncThemeDocument,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
} from '~/lib/theme';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

function getServerTheme(): Theme {
  return 'light';
}

function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(DARK_MEDIA_QUERY);
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      onChange();
    }
  }

  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  media.addEventListener('change', onChange);

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    media.removeEventListener('change', onChange);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getInitialTheme,
    getServerTheme,
  );

  useEffect(() => {
    syncThemeDocument(theme);
  }, [theme]);

  const setAndApply = useCallback((next: Theme) => {
    applyTheme(next);
  }, []);

  const toggle = useCallback(() => {
    setAndApply(theme === 'dark' ? 'light' : 'dark');
  }, [setAndApply, theme]);

  return { theme, setTheme: setAndApply, toggle };
}
