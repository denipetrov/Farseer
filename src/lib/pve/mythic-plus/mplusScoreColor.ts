/**
 * Mythic+ score colours: each season's own scale, Raider.io's (`scoreColors` on
 * `/pve/mplus-seasons`, Soulseeker 5725779): steps `{ score, color }`, highest first, from
 * legendary orange down to white. A score takes the colour of the first step at or below it.
 */
import type { MplusScoreColor } from '@/api/pve';

/**
 * A score's colour on its season's scale; undefined without one (still loading, or none for
 * the season) or below its last step: the text keeps its own colour then.
 */
export function scoreColor(
  score: number,
  colors: readonly MplusScoreColor[] | null | undefined,
): string | undefined {
  return colors?.find((step) => score >= step.score)?.color;
}
