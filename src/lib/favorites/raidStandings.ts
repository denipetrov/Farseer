/**
 * Favorite guilds' standing on the current raid, from the raid's boards (the user,
 * 2026-12-15). Soulseeker's `/pve/favorites` answers for its catalogue's newest raid, which
 * may not have opened yet (The Worldcore, opening 23 February 2027, while The Venomous Abyss
 * is on): the site picks the raid by its dates (`latestRaid`), and when Soulseeker's differs,
 * reads the standing as Soulseeker would, from that raid's boards.
 */
import type { GuildRaidStanding } from '@/api/favorites';
import type { PveBoard, RaidBoardResponse, RaidEncounter } from '@/api/pve';
import { RAID_DIFFICULTIES, bossesDefeated, type RaidDifficulty } from '@/lib/pve/raids/raids';

/** A board the standing reads: world, or a region with boards (China has none) */
export type StandingBoard = Exclude<PveBoard, 'cn'>;

/** The boards to read for these guilds: world, and each of their regions that has boards */
export function standingBoards(regions: readonly string[]): StandingBoard[] {
  const own = [...new Set(regions.map((r) => r.toLowerCase()))].filter(
    (r): r is StandingBoard => r === 'us' || r === 'eu' || r === 'kr' || r === 'tw',
  );
  return ['world', ...own.sort()];
}

type Boards = Partial<
  Record<RaidDifficulty, Partial<Record<StandingBoard, RaidBoardResponse | undefined>>>
>;

/**
 * A guild's standing at each difficulty, hardest first, only where it is on a board (the top
 * hundred of world or of its region), as Soulseeker's favorites read it: the world rank from
 * world's board; the region rank and kills from the region's board (it reaches further down),
 * else from world's row.
 */
export function guildStandings(
  guild: { id: number; region: string },
  encounters: readonly RaidEncounter[],
  boards: Boards,
): GuildRaidStanding[] {
  const region = guild.region.toLowerCase() as StandingBoard;
  const standings: GuildRaidStanding[] = [];
  for (const difficulty of RAID_DIFFICULTIES) {
    const find = (board: StandingBoard) =>
      boards[difficulty]?.[board]?.guilds.find((g) => g.guild.id === guild.id);
    const world = find('world');
    const own = region !== 'world' ? find(region) : undefined;
    if (!world && !own) continue;
    const row = own ?? world!;
    const defeated = row.encountersDefeated ?? [];
    standings.push({
      difficulty,
      bossesDefeated: bossesDefeated(encounters, defeated),
      worldRank: world?.rank ?? null,
      regionRank: own?.rank ?? world?.regionRank ?? null,
      encountersPulled: (row.encountersPulled ?? []).map((p) => ({
        encounterId: null,
        pullStartedAt: null,
        ...p,
      })),
      encountersDefeated: defeated.map((d) => ({
        encounterId: null,
        lastDefeated: null,
        ...d,
      })),
    });
  }
  return standings;
}
