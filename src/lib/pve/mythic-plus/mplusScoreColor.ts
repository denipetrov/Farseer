/**
 * Mythic+ score colours: each season's own scale, Raider.io's (`scoreColors` on
 * `/pve/mplus-seasons`, Soulseeker 5725779): steps `{ score, color }`, highest first, from
 * legendary orange down to white. A score takes the colour of the first step at or below it.
 *
 * Kept packed in the query cache (`ScoreScale`, `packScoreColors`): 20 seasons of 100–290
 * steps were 58 KB (compressed) of every PvE page's data as objects, measured 2026-12-18.
 */
import type { MplusScoreColor } from '@/api/pve';

/** A season's steps as one string, highest first: `4375:#ff8000;4315:#fe7e16;…` */
export type ScoreScale = string;

/** A season's steps, packed for the cache (`ScoreScale`) */
export const packScoreColors = (steps: readonly MplusScoreColor[]): ScoreScale =>
  steps.map((s) => `${s.score}:${s.color}`).join(';');

const unpacked = new Map<ScoreScale, MplusScoreColor[]>();

/** A packed scale's steps (read once per scale) */
function steps(scale: ScoreScale): MplusScoreColor[] {
  let list = unpacked.get(scale);
  if (!list) {
    list = scale
      .split(';')
      .filter(Boolean)
      .map((step) => {
        const at = step.indexOf(':');
        return { score: Number(step.slice(0, at)), color: step.slice(at + 1) };
      });
    unpacked.set(scale, list);
  }
  return list;
}

/**
 * A score's colour on its season's scale; undefined without one (still loading, or none for
 * the season) or below its last step: the text keeps its own colour then.
 */
export function scoreColor(
  score: number,
  scale: ScoreScale | null | undefined,
): string | undefined {
  return scale ? steps(scale).find((step) => score >= step.score)?.color : undefined;
}
