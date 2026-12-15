import { describe, expect, it } from 'vitest';
import type { RaidBoardResponse } from '@/api/pve';
import { guildStandings, standingBoards } from './raidStandings';

const encounters = ['a', 'b', 'c'].map((slug, id) => ({ id, slug, name: slug, iconUrl: null }));
const row = (id: number, rank: number, killed: string[], regionRank?: number) => ({
  rank,
  regionRank,
  guild: {
    id,
    name: `G${id}`,
    faction: null,
    logo: null,
    realm: null,
    realmSlug: null,
    region: null,
  },
  encountersDefeated: killed.map((slug) => ({ slug, firstDefeated: '2026-09-01T00:00:00Z' })),
});
const board = (guilds: ReturnType<typeof row>[]) => ({ guilds }) as unknown as RaidBoardResponse;

describe('favorite guilds on the current raid', () => {
  it('reads world and each region with boards, once', () => {
    expect(standingBoards(['eu', 'US', 'eu', 'cn'])).toEqual(['world', 'eu', 'us']);
  });

  it("takes the world rank from world's board, the region rank and kills from the region's", () => {
    const standings = guildStandings({ id: 7, region: 'eu' }, encounters, {
      mythic: { world: board([row(7, 12, ['a'], 5)]), eu: board([row(7, 4, ['a', 'b'])]) },
      heroic: { world: board([row(7, 2, ['a', 'b', 'c'], 1)]) },
    });
    expect(
      standings.map((s) => [s.difficulty, s.bossesDefeated, s.worldRank, s.regionRank]),
    ).toEqual([
      ['mythic', 2, 12, 4],
      ['heroic', 3, 2, 1],
    ]);
  });

  it('leaves out the difficulties where the guild is on no board', () => {
    expect(
      guildStandings({ id: 7, region: 'us' }, encounters, {
        mythic: { world: board([row(8, 1, [])]) },
      }),
    ).toEqual([]);
  });
});
