import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { preferencesCookie, preferencesCookieValue, PREFERENCES_COOKIE } from './cookie';
import { defaultPreferences, type Preferences } from './storage';
import { preferencesSnapshot, subscribePreferences, updatePreferences } from './store';

interface PreferencesContextValue {
  preferences: Preferences;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

/**
 * The visitor's preferences. The server renders with `initial` (the preferences cookie, read
 * by the root loader) and the browser hydrates with the same; then the browser's own
 * (localStorage, `store.ts`) take over, which differ only in what the cookie does not carry
 * (the favorites) or when it was missing.
 */
export function PreferencesProvider({
  initial = defaultPreferences,
  children,
}: {
  initial?: Preferences;
  children: ReactNode;
}) {
  const preferences = useSyncExternalStore(
    subscribePreferences,
    preferencesSnapshot,
    () => initial,
  );

  // The cookie follows localStorage (written when missing or out of date), and the faction
  // goes on <html> so the CSS variables switch the accent colour
  useEffect(() => {
    const value = preferencesCookieValue(preferences);
    if (!document.cookie.split('; ').includes(`${PREFERENCES_COOKIE}=${value}`)) {
      document.cookie = preferencesCookie(preferences, location.protocol === 'https:');
    }
    document.documentElement.dataset.faction = preferences.faction;
  }, [preferences]);

  const setPreference = useCallback<PreferencesContextValue['setPreference']>((key, value) => {
    updatePreferences((prev) => ({ ...prev, [key]: value }));
  }, []);

  const value = useMemo(() => ({ preferences, setPreference }), [preferences, setPreference]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
