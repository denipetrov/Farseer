/**
 * The guild page's readings of `/pve/guild` (src/api/pveGuild.ts): its raids' rows, the
 * header's raids, its members' addresses and a kill's players as a run's (RunRoster).
 */
import type { Raid } from '@/api/pve';
import type { RepresentedSpec } from '@/api/pvp';
import type {
  PveGuildEncounter,
  PveGuildKillPlayer,
  PveGuildMember,
  PveGuildRaidProgress,
  PveGuildRaidRanks,
  PveGuildSummary,
} from '@/api/pveGuild';
import type { RosterMember } from '@/components/pve/RunRoster/RunRoster';
import {
  bossesDefeated,
  RAID_DIFFICULTIES,
  raidTiers,
  type RaidDifficulty,
} from '@/lib/pve/raids/raids';

/** A difficulty the guild killed a boss on: "7/8", and its ranks there */
export interface GuildDifficultyRow {
  difficulty: RaidDifficulty;
  killed: number;
  total: number;
  ranks: Pick<PveGuildRaidRanks, 'world' | 'region'> | null;
}

/** The difficulties of a raid with a boss killed, hardest first */
export function guildDifficultyRows(
  progress: PveGuildRaidProgress | undefined,
  ranks: PveGuildSummary['raidRankings'][string] | undefined,
): GuildDifficultyRow[] {
  if (!progress) return [];
  return RAID_DIFFICULTIES.flatMap((difficulty) => {
    const killed = progress[`${difficulty}_bosses_killed`] ?? 0;
    return killed > 0
      ? [{ difficulty, killed, total: progress.total_bosses, ranks: ranks?.[difficulty] ?? null }]
      : [];
  });
}

/** An expansion the raid tab can show: its raids opened in the guild's region, newest first */
export interface GuildExpansion {
  id: number;
  raids: Raid[];
}

/**
 * The raid tab's expansions (the user, 2026-12-04: a dropdown of them), newest first: every
 * expansion of the catalogue with a raid opened in the region (`raidTiers`' order kept)
 */
export function guildExpansions(
  catalogue: readonly Raid[],
  region: string,
  now: Date = new Date(),
): GuildExpansion[] {
  const byId = new Map<number, Raid[]>();
  for (const tier of raidTiers(catalogue, region, now))
    byId.set(tier.expansionId, [...(byId.get(tier.expansionId) ?? []), ...tier.raids]);
  return [...byId].map(([id, raids]) => ({ id, raids }));
}

/** The expansion shown first: the summary's (the current one), else the newest */
export function guildDefaultExpansion(
  expansions: readonly GuildExpansion[],
  summary: PveGuildSummary,
): number | undefined {
  const current = expansions.find((x) => x.raids.some((r) => summary.raidProgression[r.slug]));
  return (current ?? expansions[0])?.id;
}

/** A raid's bosses killed per difficulty (`/pve/guild` `raidEncounters`), those asked for */
export type GuildKills = Partial<Record<RaidDifficulty, readonly PveGuildEncounter[]>>;

/**
 * A raid's rows from its kills, for raids the summary lacks (older expansions): the
 * difficulties with a kill, hardest first. Raider.io gives ranks per boss only, so a cleared
 * difficulty takes its last boss's (the raid's end boss: the order guilds cleared it in);
 * one not cleared has none.
 */
export function guildKillRows(raid: Raid, kills: GuildKills): GuildDifficultyRow[] {
  const total = raid.encounters.length;
  const last = raid.encounters.at(-1)?.slug;
  return RAID_DIFFICULTIES.flatMap((difficulty) => {
    const list = kills[difficulty] ?? [];
    const killed = bossesDefeated(raid.encounters, list);
    if (!killed) return [];
    const end = killed === total ? list.find((k) => k.slug === last) : undefined;
    return [
      {
        difficulty,
        killed,
        total,
        ranks: end ? { world: end.worldRank ?? 0, region: end.regionRank ?? 0 } : null,
      },
    ];
  });
}

/** The raid's end in the region; null while it is on there */
export function raidEnd(raid: Raid, region: string, now: Date = new Date()): string | null {
  const end = raid.ends[region as keyof Raid['ends']];
  return end && Date.parse(end) <= now.getTime() ? end : null;
}

/**
 * The header's raids (as the character's): the region's raids on now, those the guild has
 * progress in. None when the expansion has none on (between tiers).
 */
export function guildHeaderRaids(
  catalogue: readonly Raid[],
  summary: PveGuildSummary,
  now: Date = new Date(),
): Raid[] {
  const open = raidTiers(catalogue, summary.region, now).find((t) => t.key.endsWith(':open'));
  return open?.raids.filter((r) => summary.raidProgression[r.slug]) ?? [];
}

/**
 * Cutting Edge: every boss killed on Mythic while the raid was on. A raid on now needs only
 * the summary's count; one over needs its Mythic kills' dates (`mythic`): the last before
 * the raid's end in the region. Without them (not asked for yet), none.
 */
export function guildCuttingEdge(
  raid: Raid,
  end: string | null,
  progress: PveGuildRaidProgress | undefined,
  mythic: readonly PveGuildEncounter[] | undefined,
): boolean {
  const total = raid.encounters.length;
  if (!end && progress) return total > 0 && progress.mythic_bosses_killed >= progress.total_bosses;
  if (!mythic || !total || bossesDefeated(raid.encounters, mythic) < total) return false;
  if (!end) return true;
  const last = Math.max(...mythic.map((k) => (k.defeatedAt ? Date.parse(k.defeatedAt) : Infinity)));
  return last <= Date.parse(end);
}

/** A member's realm slug: in Raider.io's profile address, else made from its name */
export function memberRealmSlug(m: PveGuildMember): string {
  const fromUrl = m.character.profile_url?.match(/\/characters\/[^/]+\/([^/]+)\//)?.[1];
  if (fromUrl) return decodeURIComponent(fromUrl);
  return m.character.realm
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Raider.io's member role ("TANK", "HEALING", "DPS") as the site's */
export function memberRole(m: PveGuildMember): 'tank' | 'healer' | 'dps' | null {
  switch (m.character.active_spec_role?.toUpperCase()) {
    case 'TANK':
      return 'tank';
    case 'HEALING':
    case 'HEALER':
      return 'healer';
    case 'DPS':
      return 'dps';
    default:
      return null;
  }
}

/** The members by rank, the guild master first; then by name */
export const membersByRank = (members: readonly PveGuildMember[]): PveGuildMember[] =>
  [...members].sort((a, b) => a.rank - b.rank || a.character.name.localeCompare(b.character.name));

/** A kill's player as a run's: the role is the spec's, the gear and auras the character's */
export const killPlayerAsMember = (p: PveGuildKillPlayer): RosterMember => ({
  role: p.character.spec?.role ?? 'dps',
  character: p.character,
  items: p.character.items ?? null,
  ranks: null,
  auras: p.character.interestingAuras,
});

/**
 * A kill's deaths, as the user counts them (2026-12-04): each pull before the kill was a
 * wipe, so its pulls less one, never below 0. Null when the pulls are unknown.
 */
export const killDeaths = (pulls: number | null | undefined): number | null =>
  pulls == null ? null : Math.max(0, pulls - 1);

/** How many of a kill's players play each role, damage dealers split melee / ranged */
export function killRoles(roster: readonly PveGuildKillPlayer[]) {
  const counts = { tank: 0, healer: 0, melee: 0, ranged: 0 };
  for (const p of roster) {
    const spec = p.character.spec;
    if (spec?.role === 'tank' || spec?.role === 'healer') counts[spec.role]++;
    else if (spec?.is_melee) counts.melee++;
    else counts.ranged++;
  }
  return counts;
}

/** A player's class and spec, by name (and id when known), as the chart counts them */
interface SpecOf {
  cls: string;
  spec: string;
  classId: number | null;
  specId: number | null;
}

/** Players' specs in the spec representation's shape: each spec's count and share */
function representation(players: readonly SpecOf[]): RepresentedSpec[] {
  const counts = new Map<string, SpecOf & { count: number }>();
  for (const p of players) {
    const key = `${p.cls}|${p.spec}`;
    const entry = counts.get(key) ?? { ...p, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  const total = players.length;
  return [...counts.values()].map((e) => ({
    class: e.cls,
    spec: e.spec,
    classId: e.classId,
    specId: e.specId,
    count: e.count,
    share: total ? e.count / total : 0,
    heroTalentsClassified: 0,
    heroTalents: [],
  }));
}

/**
 * The members' specs in the spec representation's shape (the user, 2026-12-04: the chart over
 * the guild's roster), by Raider.io's class and active spec names (resolved by the chart).
 * Members without a spec are left out.
 */
export const rosterRepresentation = (members: readonly PveGuildMember[]): RepresentedSpec[] =>
  representation(
    members.flatMap(({ character: c }) =>
      c.class && c.active_spec_name
        ? [{ cls: c.class, spec: c.active_spec_name, classId: null, specId: null }]
        : [],
    ),
  );

/** A kill's group as the spec representation (the user, 2026-12-04), by class and spec id */
export const killRepresentation = (roster: readonly PveGuildKillPlayer[]): RepresentedSpec[] =>
  representation(
    roster.flatMap(({ character: c }) =>
      c.spec
        ? [{ cls: c.class.name, spec: c.spec.name, classId: c.class.id, specId: c.spec.id }]
        : [],
    ),
  );
