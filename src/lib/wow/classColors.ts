/**
 * Colours for classes palette.ts lacks (a class Blizzard added since the last deploy), from
 * Soulseeker's `/classes-and-specs` `color`. The built-in ones stay in tokens.css and
 * gameColors.css; for the rest one generated style sheet adds the same two rules each class
 * has there (`--color-class-<key>` and `[data-class-color='<key>']`), so components still set
 * no colours inline. The server writes the sheet into the page's head (`__root.tsx`), so the
 * first paint has them; the browser keeps it in step when the lists change.
 */
import { palette } from '@/styles/palette';
import { allClasses, classColorKey } from './classes';

const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
const BUILT_IN = new Set(Object.keys(palette.class).map(kebab));
const HEX = /^#[0-9a-f]{3,8}$/i;
export const SHEET_ID = 'live-class-colors';

/** The rules for every class with a colour from Soulseeker and none built in */
export function liveClassColorCss(): string {
  return allClasses()
    .flatMap((c) => {
      const key = classColorKey(c);
      if (!key || BUILT_IN.has(key) || !c.color || !HEX.test(c.color)) return [];
      return [
        `:root { --color-class-${key}: ${c.color}; }`,
        `:root [data-class-color='${key}'] { color: var(--color-class-${key}); }`,
      ];
    })
    .join('\n');
}

/** Writes them into the page (once per class table; nothing when every class is built in) */
export function applyLiveClassColors(): void {
  if (typeof document === 'undefined') return;
  const css = liveClassColorCss();
  let sheet = document.getElementById(SHEET_ID);
  if (!css) {
    sheet?.remove();
    return;
  }
  if (!sheet) {
    sheet = document.createElement('style');
    sheet.id = SHEET_ID;
    document.head.append(sheet);
  }
  sheet.textContent = css;
}
