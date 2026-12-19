/**
 * The limits and fixed lists Soulseeker validates with (`GET /site-values`, 5fbe8d5), so a
 * change there needs no deploy here: Looking for group's limits, the ratings spec
 * representation is kept at, and how many runs the Mythic+ archive holds. Read with the game's
 * lists before a page renders (`lib/wow/gameData.ts`); the built-in values are as of
 * 2026-12-19, used only until Soulseeker has answered.
 */
import type { ListingBracket } from '@/api/lfg';

interface Range {
  min: number;
  max: number;
}

export interface SiteValues {
  lfg: {
    /** Players a PvP group takes besides the poster */
    bracketCapacity: Record<ListingBracket, number>;
    maxListingDays: number;
    maxSlots: number;
    maxSlotHours: number;
    messageMax: number;
    noteMax: number;
    maxDungeons: number;
    /** Raid group size, the poster included */
    raidSize: Range & { mythicMax: number };
    keyLevel: Range;
    rating: Range;
  };
  /** The ratings `GET /pvp/spec-representation` takes */
  representationRatings: readonly number[];
  /** Runs kept per finished Mythic+ season */
  mplusArchive: { region: number; world: number };
}

let values: SiteValues = {
  lfg: {
    bracketCapacity: { '2v2': 1, '3v3': 2, rbg: 9 },
    maxListingDays: 30,
    maxSlots: 20,
    maxSlotHours: 24,
    messageMax: 500,
    noteMax: 200,
    maxDungeons: 12,
    raidSize: { min: 2, max: 30, mythicMax: 20 },
    keyLevel: { min: 2, max: 40 },
    rating: { min: 0, max: 5000 },
  },
  representationRatings: [1500, 1800, 2100, 2300, 2700],
  mplusArchive: { region: 2000, world: 10_000 },
};

/** The values in use; read when needed, never kept in a module constant */
export const siteValues = (): SiteValues => values;

export function setSiteValues(next: SiteValues): void {
  values = next;
}

export const isRepresentationRating = (v: number): boolean =>
  values.representationRatings.includes(v);
