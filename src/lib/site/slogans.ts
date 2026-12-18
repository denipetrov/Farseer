import { useMemo } from 'react';
import type { MessageKey } from '@/i18n/messages';
import { seededRandom, useVisitSeed, VISIT_SALT } from './visitSeed';

/**
 * The site's slogans (the user, 2026-11-28): short lines playing on the name and the site
 * (the user cut the pool to these two, 2026-12-11). One shows under the home page's wordmark and
 * another beside the footer's logo, picked at random each visit.
 */
export const SLOGANS = ['slogan.watch', 'slogan.chaos'] as const satisfies readonly MessageKey[];

export type SloganKey = (typeof SLOGANS)[number];

/** Two different slogans: `random` is in [0, 1), as Math.random gives */
export function pickSlogans(random: () => number = Math.random): {
  hero: SloganKey;
  footer: SloganKey;
} {
  const n = SLOGANS.length;
  const hero = Math.floor(random() * n);
  // Any other one: an offset of 1 to n-1 from the hero's
  const footer = (hero + 1 + Math.floor(random() * (n - 1))) % n;
  return { hero: SLOGANS[hero]!, footer: SLOGANS[footer]! };
}

/**
 * This visit's pair, drawn from the visit's seed (`visitSeed.ts`), so it holds while browsing
 * and the server and the browser show the same
 */
export function useSiteSlogans(): { hero: SloganKey; footer: SloganKey } {
  const seed = useVisitSeed();
  return useMemo(() => pickSlogans(seededRandom(seed, VISIT_SALT.slogans)), [seed]);
}
