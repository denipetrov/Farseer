import { describe, expect, it } from 'vitest';
import type { Raid } from '@/api/pve';
import type { PveGuildKillPlayer, PveGuildMember, PveGuildSummary } from '@/api/pveGuild';
import {
  guildCuttingEdge,
  guildDifficultyRows,
  guildHeaderRaids,
  guildDefaultExpansion,
  guildExpansions,
  guildKillRows,
  raidEnd,
  killDeaths,
  killPlayerAsMember,
  killRepresentation,
  killRoles,
  memberRealmSlug,
  memberRole,
  membersByRank,
  rosterRepresentation,
} from './guild';

const progress = (m: number, h: number, n: number, total = 8) => ({
  summary: `${m}/${total} M`,
  total_bosses: total,
  mythic_bosses_killed: m,
  heroic_bosses_killed: h,
  normal_bosses_killed: n,
});

const raid = (slug: string, starts: string, ends: string | null): Raid =>
  ({
    slug,
    name: slug,
    expansionId: 11,
    starts: { eu: starts },
    ends: { eu: ends },
    encounters: [{ id: 1, slug: 'boss', name: 'Boss', iconUrl: null }],
  }) as unknown as Raid;

const summary = {
  region: 'eu',
  raidProgression: {
    open: progress(1, 1, 0, 1),
    old: progress(9, 9, 9, 9),
  },
  raidRankings: { open: { mythic: { world: 30, region: 7, realm: 1 } } },
} as unknown as PveGuildSummary;

describe('guildDifficultyRows', () => {
  it('lists the difficulties with a kill, hardest first, with their ranks', () => {
    expect(
      guildDifficultyRows(progress(0, 8, 5), { heroic: { world: 21, region: 7, realm: 1 } }),
    ).toEqual([
      { difficulty: 'heroic', killed: 8, total: 8, ranks: { world: 21, region: 7, realm: 1 } },
      { difficulty: 'normal', killed: 5, total: 8, ranks: null },
    ]);
  });

  it('is empty without progress', () => {
    expect(guildDifficultyRows(undefined, undefined)).toEqual([]);
  });
});

describe('guild raids', () => {
  const catalogue = [
    raid('open', '2026-10-14T04:00:00Z', null),
    raid('unknown', '2026-10-14T04:00:00Z', null),
    raid('old', '2026-03-18T04:00:00Z', '2026-08-19T04:00:00Z'),
  ];
  const now = new Date('2026-12-04T12:00:00Z');

  it('groups the opened raids by expansion, newest first; the summary’s shown first', () => {
    const older = { ...raid('df', '2023-11-14T04:00:00Z', '2024-04-23T04:00:00Z'), expansionId: 9 };
    const expansions = guildExpansions([...catalogue, older], 'eu', now);
    expect(expansions.map((x) => [x.id, x.raids.map((r) => r.slug)])).toEqual([
      [11, ['open', 'unknown', 'old']],
      [9, ['df']],
    ]);
    expect(guildDefaultExpansion(expansions, summary)).toBe(11);
    expect(guildDefaultExpansion(expansions.slice(1), summary)).toBe(9);
  });

  it('heads the page with the raids on now', () => {
    expect(guildHeaderRaids(catalogue, summary, now).map((r) => r.slug)).toEqual(['open']);
  });
});

describe('raids from their kills', () => {
  const three = {
    ...raid('amir', '2023-11-14T04:00:00Z', '2024-04-23T04:00:00Z'),
    encounters: ['a', 'b', 'c'].map((slug, id) => ({ id, slug, name: slug, iconUrl: null })),
  };
  const kill = (slug: string, at: string, worldRank: number | null = null, regionRank = 0) => ({
    slug,
    name: slug,
    defeatedAt: at,
    worldRank,
    regionRank,
  });
  const cleared = [
    kill('a', '2023-11-17T20:00:00Z'),
    kill('b', '2023-11-18T20:00:00Z'),
    kill('c', '2023-11-26T23:00:00Z', 1, 1),
  ];

  it('counts each difficulty’s kills, a clear taking its end boss’s ranks', () => {
    expect(
      guildKillRows(three, { mythic: cleared, heroic: cleared.slice(0, 2), normal: [] }),
    ).toEqual([
      { difficulty: 'mythic', killed: 3, total: 3, ranks: { world: 1, region: 1 } },
      { difficulty: 'heroic', killed: 2, total: 3, ranks: null },
    ]);
  });

  it('ends a raid only once its end has passed in the region', () => {
    expect(raidEnd(three, 'eu', new Date('2024-01-01'))).toBeNull();
    expect(raidEnd(three, 'eu', new Date('2026-01-01'))).toBe('2024-04-23T04:00:00Z');
  });

  it('gives Cutting Edge for a full Mythic clear while the raid was on', () => {
    const end = '2024-04-23T04:00:00Z';
    expect(guildCuttingEdge(three, end, undefined, cleared)).toBe(true);
    expect(guildCuttingEdge(three, end, undefined, cleared.slice(0, 2))).toBe(false);
    const late = [...cleared.slice(0, 2), kill('c', '2024-05-01T00:00:00Z')];
    expect(guildCuttingEdge(three, end, undefined, late)).toBe(false);
    // An ended raid's dates not read yet: none
    expect(guildCuttingEdge(three, end, progress(3, 3, 3, 3), undefined)).toBe(false);
  });

  it('takes the summary’s count for a raid on now', () => {
    expect(guildCuttingEdge(three, null, progress(3, 3, 3, 3), undefined)).toBe(true);
    expect(guildCuttingEdge(three, null, progress(2, 3, 3, 3), undefined)).toBe(false);
  });
});

describe('members', () => {
  const member = (rank: number, name: string, extra: object = {}) =>
    ({ rank, character: { name, realm: 'Tarren Mill', region: 'eu', ...extra } }) as PveGuildMember;

  it('reads the realm slug from the profile address, else makes one', () => {
    expect(
      memberRealmSlug(
        member(0, 'A', { profile_url: 'https://raiderio.com/characters/eu/area-52/A' }),
      ),
    ).toBe('area-52');
    expect(memberRealmSlug(member(0, 'A', { realm: "Kel'Thuzad" }))).toBe('kelthuzad');
    expect(memberRealmSlug(member(0, 'A', { realm: 'Tarren Mill' }))).toBe('tarren-mill');
  });

  it('maps Raider.io’s roles', () => {
    expect(memberRole(member(0, 'A', { active_spec_role: 'HEALING' }))).toBe('healer');
    expect(memberRole(member(0, 'A', { active_spec_role: 'TANK' }))).toBe('tank');
    expect(memberRole(member(0, 'A', { active_spec_role: 'DPS' }))).toBe('dps');
    expect(memberRole(member(0, 'A'))).toBeNull();
  });

  it('counts the members per spec, their shares of those with one', () => {
    const list = [
      member(0, 'a', { class: 'Monk', active_spec_name: 'Brewmaster' }),
      member(1, 'b', { class: 'Monk', active_spec_name: 'Brewmaster' }),
      member(1, 'c', { class: 'Priest', active_spec_name: 'Holy' }),
      member(2, 'd', { class: 'Mage' }),
    ];
    expect(rosterRepresentation(list).map((s) => [s.class, s.spec, s.count, s.share])).toEqual([
      ['Monk', 'Brewmaster', 2, 2 / 3],
      ['Priest', 'Holy', 1, 1 / 3],
    ]);
  });

  it('orders by rank, then name', () => {
    const list = [member(2, 'b'), member(1, 'z'), member(2, 'a'), member(0, 'm')];
    expect(membersByRank(list).map((m) => m.character.name)).toEqual(['m', 'z', 'a', 'b']);
  });
});

describe('killDeaths', () => {
  it('is the pulls before the kill, never below 0', () => {
    expect(killDeaths(335)).toBe(334);
    expect(killDeaths(1)).toBe(0);
    expect(killDeaths(0)).toBe(0);
    expect(killDeaths(null)).toBeNull();
  });
});

describe('kill players', () => {
  const player = (role: string, melee = false) =>
    ({
      character: {
        id: 1,
        name: 'P',
        class: { id: 8, name: 'Mage', slug: 'mage' },
        spec: { id: 62, name: 'Arcane', slug: 'arcane', role, is_melee: melee },
        realm: { name: 'Tarren Mill', slug: 'tarren-mill' },
        region: { slug: 'eu' },
        items: { item_level_equipped: 333.5, items: {} },
        interestingAuras: [{ id: 465, name: 'Devotion Aura', icon: 'x' }],
      },
    }) as PveGuildKillPlayer;

  it('reads a player as a run’s: the spec’s role, the character’s gear and auras', () => {
    const m = killPlayerAsMember(player('healer'));
    expect(m.role).toBe('healer');
    expect(m.items?.item_level_equipped).toBe(333.5);
    expect(m.auras).toHaveLength(1);
  });

  it('counts the roles, damage dealers melee or ranged', () => {
    expect(
      killRoles([player('tank', true), player('healer'), player('dps', true), player('dps')]),
    ).toEqual({ tank: 1, healer: 1, melee: 1, ranged: 1 });
  });

  it('counts the group’s specs with their ids, those without a spec left out', () => {
    const none = { character: { ...player('dps').character, spec: null } } as PveGuildKillPlayer;
    expect(
      killRepresentation([player('dps'), player('dps'), none]).map((s) => [
        s.classId,
        s.specId,
        s.count,
        s.share,
      ]),
    ).toEqual([[8, 62, 2, 1]]);
  });
});
