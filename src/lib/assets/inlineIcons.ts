/**
 * Icons whose SVG carries colours of its own besides `currentColor` (the bosses' fel-green
 * warglaives; the guild tabards' silver or gold border and emblem, the cloth in the row's
 * colour: the user, 2026-12-04; the header's account, the user's art, 2026-12-15; the LFG eye's green iris, 2026-12-17). A mask would flatten them to the text colour, so they are
 * drawn inline: `currentColor` still follows the text, and the other colours stay. Their source is
 * bundled, so only these are listed; `inlineIcons.test.ts` fails if an icon under `nav/`
 * has its own colours and is in neither list.
 */
const MULTI_COLOUR = import.meta.glob<string>(
  [
    '/src/assets/icons/nav/account.svg',
    '/src/assets/icons/nav/bosses.svg',
    '/src/assets/icons/nav/guild-*.svg',
    '/src/assets/icons/nav/lfg.svg',
  ],
  { query: '?raw', import: 'default', eager: true },
);
const sources = new Map(
  Object.entries(MULTI_COLOUR).map(([path, svg]) => [/\/icons\/(.+)\.svg$/.exec(path)![1]!, svg]),
);
export const MULTI_COLOUR_ICONS: readonly string[] = [...sources.keys()];

/**
 * Icons with colours of their own that stay masks, in the text colour like the rest of the
 * menu. None now: the guild icons were (the user, 2026-11-25), then went inline (2026-12-04).
 */
export const MASKED_ON_PURPOSE: readonly string[] = [];

/** The SVG source of a multi-colour icon (by its path under `icons/`), else undefined */
export const inlineSvg = (icon: string): string | undefined => sources.get(icon);
