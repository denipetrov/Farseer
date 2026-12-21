/**
 * The browser's preferences as an external store (for `useSyncExternalStore`): read from
 * localStorage, kept in step across tabs, saved on every change. Browser only; the server
 * renders with the cookie's (`visitor.ts`).
 */
import { readPreferences, STORAGE_KEY, writePreferences, type Preferences } from './storage';

const listeners = new Set<() => void>();

/** The last read, by its raw stored text, so an unchanged store gives the same object */
let cache: { raw: string | null; prefs: Preferences } | null = null;
/** Set when localStorage refused a write: the preferences then live in memory for the visit */
let unsaved: Preferences | null = null;

function storedText(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** The current preferences; the same object until they change */
export function preferencesSnapshot(): Preferences {
  if (unsaved) return unsaved;
  const raw = storedText();
  if (cache?.raw !== raw) cache = { raw, prefs: readPreferences() };
  return cache.prefs;
}

const notify = () => listeners.forEach((listener) => listener());

/** Another tab saved preferences */
const onStorage = (e: StorageEvent) => {
  if (e.key === STORAGE_KEY) notify();
};

export function subscribePreferences(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

/** Change and save them; nothing happens when nothing changed (no re-render) */
export function updatePreferences(update: (prev: Preferences) => Preferences): void {
  const prev = preferencesSnapshot();
  const next = update(prev);
  if (JSON.stringify(next) === JSON.stringify(prev)) return;
  if (writePreferences(next)) {
    unsaved = null;
    cache = { raw: storedText(), prefs: next };
  } else {
    unsaved = next;
  }
  notify();
}
