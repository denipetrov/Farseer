import { useLoaderData } from '@tanstack/react-router';

/**
 * What the site draws at random once a visit (the slogans, the rewards widget's class set),
 * drawn from one seed so the server and the browser draw the same: the root route's loader
 * draws it on the server and the page carries it to the browser (`__root.tsx`). Drawing in
 * each would make the browser's first render differ from the server's.
 */

/** Each use's own sequence (`seededRandom`'s salt) */
export const VISIT_SALT = { slogans: 1, rewardSet: 2 } as const;

/** The seed: a number in [0, 1), as Math.random gives */
export const drawVisitSeed = (): number => Math.random();

/**
 * A repeatable random sequence (mulberry32) from the seed. `salt` gives each use its own
 * sequence, so one draw does not decide another.
 */
export function seededRandom(seed: number, salt = 0): () => number {
  let state = (Math.floor(seed * 2 ** 32) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** This visit's seed; make each use's sequence from it with `seededRandom`, once (`useMemo`) */
export function useVisitSeed(): number {
  return useLoaderData({ from: '__root__', select: (data) => data.visitSeed });
}
