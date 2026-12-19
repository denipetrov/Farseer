/**
 * Rated PvP rank icons (icons/pvp/ranked/rankedpvp_0N.webp), from two sources:
 *
 * 1. A past season's title, from the PvP character's `pvpHistory` (Soulseeker's
 *    PvpHistoryEntry): `tier` names the title the season was finished with.
 * 2. A current rating: the band the rating falls in, lifted to Gladiator/Legend
 *    when the character has that title this season, and to Rank 1 when the rating
 *    reaches the ladder's Rank 1 cutoff (season cutoffs from the API).
 *
 * The title → icon list was supplied by the project owner (2026-11-18). The rating bands are
 * Blizzard's, per ladder family, from Soulseeker's `GET /pvp/tiers` (read once a visit with the
 * game data: `setPvpTiers`); `PVP_RANKS`' minRatings stand in until it answers.
 * Icons have one look (no modern/classic).
 */
import { config } from '@/config';
import { iconUrl } from '@/lib/assets/assets';

export type PvpRankId =
  | 'unranked'
  | 'combatant'
  | 'challenger'
  | 'rival'
  | 'duelist'
  | 'elite'
  | 'gladiator'
  | 'rank-one';

export interface PvpRank {
  /** `other`: a tier Blizzard added that we have no art or colour for (no rule: neutral text) */
  id: PvpRankId | 'other';
  /** English label */
  name: string;
  /** Icon file: rankedpvp_0<icon>.webp */
  icon: number;
  /** Lowest current rating in this band; null for ranks a rating alone can't give */
  minRating: number | null;
}

/** In ascending order. */
export const PVP_RANKS: readonly PvpRank[] = [
  // Each rank's text colour is --color-rank-<id> (palette.ts `rank`, via data-rank in
  // gameColors.css): bronze, silver, gold, ice, blue, purple, gold, orange
  { id: 'unranked', name: 'Unranked', icon: 1, minRating: 0 },
  { id: 'combatant', name: 'Combatant', icon: 2, minRating: 1000 },
  { id: 'challenger', name: 'Challenger', icon: 3, minRating: 1400 },
  { id: 'rival', name: 'Rival', icon: 4, minRating: 1800 },
  { id: 'duelist', name: 'Duelist', icon: 5, minRating: 2100 },
  { id: 'elite', name: 'Elite', icon: 6, minRating: 2300 },
  // Elite rating plus this season's Gladiator-type title
  { id: 'gladiator', name: 'Gladiator', icon: 7, minRating: null },
  // Elite rating at or above the ladder's Rank 1 cutoff
  { id: 'rank-one', name: 'Rank 1', icon: 8, minRating: null },
];

const byId = new Map(PVP_RANKS.map((r) => [r.id, r]));
const rank = (id: PvpRankId) => byId.get(id)!;

/** One of Blizzard's tiers (Combatant I … Elite), as `/pvp/tiers` lists it, in English */
export interface PvpTierBand {
  name: string;
  minRating: number;
  maxRating: number | null;
}

/** Each band's entry rating, highest first; one list per ladder family */
type Entries = readonly {
  rank: PvpRank;
  from: number;
  /** Elite or above: where Rank 1 and the season's titles start */
  elite: boolean;
}[];

const RATED: ReadonlySet<string> = new Set(
  PVP_RANKS.filter((r) => r.minRating != null).map((r) => r.id),
);
const SEED: Entries = PVP_RANKS.filter((r) => r.minRating != null)
  .map((r) => ({ rank: r, from: r.minRating!, elite: r.id === 'elite' }))
  .reverse();
let entries = new Map<string, Entries>();

/**
 * Takes Blizzard's bands (`/pvp/tiers` `brackets`, each lowest first). Neighbouring bands
 * overlap by 25 (Combatant I 975–1200 after Unranked 0–1000): a rank starts where the tier
 * below it ends, as the game names a rating; I and II fold into one rank by the name's first
 * word. A tier we don't know keeps its own name, with the art of the rank below it (audit H5,
 * 2026-12-19); a family with no name we know keeps the built-in bands.
 */
export function setPvpTiers(brackets: Readonly<Record<string, readonly PvpTierBand[]>>): void {
  const next = new Map<string, Entries>();
  for (const [bracket, tiers] of Object.entries(brackets)) {
    const list: { rank: PvpRank; from: number; elite: boolean }[] = [];
    tiers.forEach((tier, i) => {
      const id = (tier.name.split(' ')[0] ?? '').toLowerCase() as PvpRankId;
      const below = list.at(-1);
      const band: PvpRank = RATED.has(id)
        ? rank(id)
        : {
            id: 'other',
            name: tier.name.replace(/ [IVX]+$/, ''),
            icon: below?.rank.icon ?? rank('unranked').icon,
            minRating: null,
          };
      if (below?.rank.name === band.name) return;
      list.push({
        rank: band,
        from: i === 0 ? 0 : (tiers[i - 1]?.maxRating ?? tier.minRating),
        elite: id === 'elite' || !!below?.elite,
      });
    });
    if (list.some((x) => x.rank.id !== 'other')) next.set(bracket, list.reverse());
  }
  entries = next;
}

/**
 * The band a rating falls in on a ladder family (3v3's when none is given). A spec ladder
 * (`shuffle-monk-mistweaver`) counts as its family.
 */
function bandOf(rating: number, bracket: string | undefined): Entries[number] {
  const family = bracket?.split('-')[0] ?? '3v3';
  const list = entries.get(family) ?? entries.get('3v3') ?? SEED;
  return list.find((x) => rating >= x.from) ?? list.at(-1)!;
}

/**
 * Soulseeker's PvpHistoryEntry.tier → rank. Gladiator, Legend (Solo Shuffle),
 * Strategist (Blitz) and Battle Mender are the season's top titles and share the
 * Gladiator icon; any Rank 1 title (Forged Gladiator, Galactic Legend…) is rank-one.
 */
const HISTORY_TIER: Record<string, PvpRankId> = {
  combatant: 'combatant',
  challenger: 'challenger',
  rival: 'rival',
  duelist: 'duelist',
  elite: 'elite',
  gladiator: 'gladiator',
  legend: 'gladiator',
  strategist: 'gladiator',
  'battle-mender': 'gladiator',
  'rank-one': 'rank-one',
};

/** The parts of a PvpHistoryEntry this file reads. */
export interface PvpHistoryInput {
  tier: string;
  seasonId?: number | null;
  earnedByThisCharacter?: boolean;
}

/** The rank a pvpHistory entry stands for, or null for an unknown tier. */
export function rankOfHistoryEntry(entry: Pick<PvpHistoryInput, 'tier'>): PvpRank | null {
  const id = HISTORY_TIER[entry.tier];
  return id ? rank(id) : null;
}

/**
 * The best rank in a season's history entries (a season can hold several:
 * Duelist, then Elite, then Gladiator). Null when the season has none.
 */
export function bestRankInSeason(
  history: readonly PvpHistoryInput[] | null | undefined,
  seasonId: number,
  { ownOnly = true }: { ownOnly?: boolean } = {},
): PvpRank | null {
  let best: PvpRank | null = null;
  for (const entry of history ?? []) {
    if (entry.seasonId !== seasonId) continue;
    if (ownOnly && entry.earnedByThisCharacter === false) continue;
    const r = rankOfHistoryEntry(entry);
    if (r && (!best || r.icon > best.icon)) best = r;
  }
  return best;
}

export interface RatingRankInput {
  /** The ladder's current rating; null or absent counts as unranked */
  rating: number | null | undefined;
  /** The character's pvpHistory, to see if it holds this season's Gladiator-type title */
  history?: readonly PvpHistoryInput[] | null;
  /** The current season id (the PvP character answer's `seasonId`) */
  seasonId?: number | null;
  /** This ladder's Rank 1 cutoff rating from the season data; null when unknown */
  rankOneCutoff?: number | null;
  /** The ladder (`2v2`, `3v3`, `rbg`, `shuffle-…`, `blitz-…`): its family's bands; 3v3's if absent */
  bracket?: string | null;
}

/**
 * The rank for a current rating, by its ladder family's bands (built in: < 1000 Unranked ·
 * 1000 Combatant · 1400 Challenger · 1800 Rival · 2100 Duelist · 2300 Elite):
 *   Elite: Rank 1 at or above the Rank 1 cutoff; else Gladiator with this season's
 *   title earned by this character; else Elite.
 */
export function rankForRating({
  rating,
  history,
  seasonId,
  rankOneCutoff,
  bracket,
}: RatingRankInput): PvpRank {
  const r = typeof rating === 'number' && Number.isFinite(rating) ? rating : 0;
  const { rank: band, elite } = bandOf(r, bracket ?? undefined);
  if (!elite) return band;

  if (rankOneCutoff != null && r >= rankOneCutoff) return rank('rank-one');
  const season = seasonId != null ? bestRankInSeason(history, seasonId) : null;
  if (season && season.icon >= rank('gladiator').icon) return season;
  return band;
}

/**
 * When a leaderboard row with an Elite rating counts as this season's Gladiator-type title
 * (Gladiator, Legend, Strategist): this many wins this season, or a rating at least this
 * high. Rows carry no title history, so this stands in for it: the user's rule (2026-11-26).
 * Ratings inflate through the seasons, so both are settings (`config.ts`).
 */
const { wins: GLADIATOR_ROW_WINS, rating: GLADIATOR_ROW_RATING } = config.gladiatorRow;

/**
 * The rank of a leaderboard row (Soulseeker's LeaderboardEntry), from an Elite rating (2300+)
 * upwards:
 * - Rank 1 when `inTitleRange` (rating at or above its own region's title cutoff, which is
 *   the Rank 1 title: "Venomous Gladiator: Midnight Season 2"). Only from Elite, as
 *   `rankForRating` does with a cutoff: a tiny ladder's cutoff can sit far below 2300
 *   (Korea 3v3: 576).
 * - Else Gladiator with at least GLADIATOR_ROW_WINS wins this season, or a rating of at least
 *   GLADIATOR_ROW_RATING (the row has no title history; the character page has the real one).
 * - Else Elite. Below 2300, the rating's band.
 */
export function rankOfLadderRow(
  row: {
    rating: number;
    inTitleRange?: boolean;
    won?: number | null;
  },
  bracket?: string | null,
): PvpRank {
  const { rank: band, elite } = bandOf(row.rating, bracket ?? undefined);
  if (!elite) return band;
  if (row.inTitleRange) return rank('rank-one');
  if ((row.won ?? 0) >= GLADIATOR_ROW_WINS || row.rating >= GLADIATOR_ROW_RATING) {
    return rank('gladiator');
  }
  return band;
}

/** Icon URL for a rank. */
export function pvpRankIconUrl(r: PvpRank): string | undefined {
  return iconUrl(`pvp/ranked/rankedpvp_${String(r.icon).padStart(2, '0')}`);
}
