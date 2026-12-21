/**
 * A PvE guild, from Soulseeker's `GET /pve/guild` (Raider.io's guild profile and boss kills).
 * One widget per call, by the parameters given:
 * - the summary (no options): the guild, its current expansion's raid progress and ranks, and
 *   its ranks 0 and 1 (guild master, officers);
 * - `showFullRoster=true`: every member (never cached by Soulseeker: asked only when the roster
 *   is opened);
 * - `raidEncounters` + `difficulty`: each boss of a raid the guild killed there, with when;
 * - `raidEncounters` + `boss` + `difficulty`: the kill, and its roster with talents, gear and
 *   auras (~850 KB for 20 players; kept a day, a kill being history).
 * Types hold what Farseer reads (checked against Echo-Tarren Mill, 2026-12-04).
 */
import { queryOptions } from '@tanstack/react-query';
import type { RaidDifficulty } from '@/lib/pve/raids/raids';
import type { MplusRunItem, MplusTalentPick } from './pve';
import { api } from '.';

/** Raider.io's guild profile, in every answer but the boss kill */
interface PveGuildBase {
  name: string;
  faction: string | null;
  /** The realm's display name ("Tarren Mill"); the slug is the answer's `realmSlug` */
  realm: string;
  region: string;
  profileUrl: string | null;
  /** When Raider.io last read the guild */
  lastCrawledAt: string | null;
}

/** A member: the guild rank (0: the guild master) and Raider.io's base profile */
export interface PveGuildMember {
  rank: number;
  character: {
    name: string;
    /** The realm's display name; its slug is in `profile_url` */
    realm: string;
    race?: string | null;
    class?: string | null;
    active_spec_name?: string | null;
    /** "TANK", "HEALING", "DPS" */
    active_spec_role?: string | null;
    gender?: string | null;
    faction?: string | null;
    achievement_points?: number | null;
    region: string;
    last_crawled_at?: string | null;
    /** `https://raiderio.com/characters/<region>/<realm slug>/<name>` */
    profile_url?: string | null;
  };
}

/** A raid's progress: "8/8 M" and the bosses killed per difficulty */
export interface PveGuildRaidProgress {
  summary: string;
  total_bosses: number;
  normal_bosses_killed: number;
  heroic_bosses_killed: number;
  mythic_bosses_killed: number;
}

/** A raid's ranks on one difficulty; 0 where the guild is not ranked */
export interface PveGuildRaidRanks {
  world: number;
  region: number;
  realm: number;
}

interface GuildAnswer {
  region: string;
  /** The realm slug asked for */
  realmSlug: string;
  fetchedAt: string;
  /** Served past its freshness: Raider.io could not be asked */
  stale: boolean;
}

/** The guild page's header and raid progression */
export interface PveGuildSummary extends GuildAnswer {
  /**
   * Raider.io's guild id, from Rankwarden (Soulseeker 6a07676): what a favorite guild is kept
   * by. Null for a guild Rankwarden never ranked (then it cannot be starred); absent from older
   * answers.
   */
  guildId?: number | null;
  /**
   * `logo`: Soulseeker's small copy, as on every other guild (Soulseeker 4ebb6a6); null when
   * the guild has none
   */
  guild: PveGuildBase & { logo: string | null };
  /** By raid slug: the current expansion's raids (and its tiers, as `tier-mn-1`) */
  raidProgression: Record<string, PveGuildRaidProgress>;
  raidRankings: Record<string, Partial<Record<RaidDifficulty, PveGuildRaidRanks>>>;
  /** Ranks 0 and 1 only, the guild master first */
  members: PveGuildMember[];
}

export interface PveGuildRoster extends GuildAnswer {
  guild: PveGuildBase;
  /** Every member, in Raider.io's order */
  members: PveGuildMember[];
}

/** A boss the guild killed, and its place on the boss's boards (Soulseeker 3d55bfd) */
export interface PveGuildEncounter {
  slug: string;
  name: string;
  defeatedAt: string | null;
  /** On the boss's world board at this difficulty (its first 50 guilds): null below them */
  worldRank: number | null;
  /** The same on the guild's region's board; always null in China (no board) */
  regionRank: number | null;
}

/** A raid's bosses the guild killed on one difficulty, in kill order (empty when none) */
export interface PveGuildRaidEncounters extends GuildAnswer {
  raid: string;
  difficulty: RaidDifficulty;
  encounters: PveGuildEncounter[];
}

/** One of a kill's players, as Raider.io gives them */
export interface PveGuildKillPlayer {
  character: {
    id: number;
    name: string;
    class: { id: number; name: string; slug: string };
    /** `is_melee`: a damage dealer's split (and a tank's, a melee healer's) */
    spec: { id: number; name: string; slug: string; role: string; is_melee?: boolean } | null;
    race?: { id: number; name: string; faction?: string } | null;
    realm: { name: string; slug: string };
    region: { slug: string; short_name?: string };
    talentLoadout?: {
      specId?: number;
      heroSubTreeId?: number | null;
      loadout?: MplusTalentPick[];
      exportLoadoutText?: string | null;
      loadoutText?: string | null;
    } | null;
    itemLevelEquipped?: number | null;
    items?: {
      item_level_equipped?: number;
      items?: Partial<Record<string, MplusRunItem>>;
    } | null;
    /** The buffs worth knowing the player had on (a Raider.io pick) */
    interestingAuras?: { id: number; name: string; icon: string | null }[];
  };
}

/** A boss kill: when, how long, the group's item level, and every player */
export interface PveGuildBossKill extends GuildAnswer {
  raid: string;
  boss: string;
  difficulty: RaidDifficulty;
  /** Null when the guild has not killed the boss there */
  kill: {
    pulledAt: string;
    defeatedAt: string;
    durationMs: number;
    isSuccess: boolean;
    itemLevelEquippedAvg?: number | null;
  } | null;
  /**
   * Pulls up to and including the kill (Raider.io's, from Rankwarden's raid boards, top 100):
   * null off both boards or for a guild hiding them
   */
  pulls: number | null;
  /** The roster's players with a Vantus rune on the kill; null without a kill */
  vantusCount: number | null;
  roster: PveGuildKillPlayer[];
}

/** The guild as one asks for it */
export interface GuildRef {
  region: string;
  realm: string;
  name: string;
}

const guildParams = ({ region, realm, name }: GuildRef) => ({
  region,
  realmSlug: realm,
  guildName: name,
});

/** The cache key's guild: names are case-blind */
const guildKey = ({ region, realm, name }: GuildRef) =>
  ['pve', 'guild', region, realm, name.toLowerCase()] as const;

/** The summary, from Soulseeker's cache or Raider.io now (`forceRefresh`, 5 min apart) */
export const fetchPveGuild = (g: GuildRef, forceRefresh = false, signal?: AbortSignal) =>
  api.get<PveGuildSummary>(
    '/pve/guild',
    { ...guildParams(g), forceRefresh: forceRefresh || undefined },
    signal,
  );

export const pveGuildQuery = (g: GuildRef) =>
  queryOptions({
    queryKey: guildKey(g),
    queryFn: ({ signal }) => fetchPveGuild(g, false, signal),
    staleTime: 10 * 60_000,
  });

/** Every member: large and never cached upstream, so kept for the visit once read */
export const pveGuildRosterQuery = (g: GuildRef) =>
  queryOptions({
    queryKey: [...guildKey(g), 'roster'],
    queryFn: ({ signal }) =>
      api.get<PveGuildRoster>('/pve/guild', { ...guildParams(g), showFullRoster: true }, signal),
    staleTime: 30 * 60_000,
  });

export const pveGuildRaidQuery = (g: GuildRef, raid: string, difficulty: RaidDifficulty) =>
  queryOptions({
    queryKey: [...guildKey(g), 'raid', raid, difficulty],
    queryFn: ({ signal }) =>
      api.get<PveGuildRaidEncounters>(
        '/pve/guild',
        { ...guildParams(g), raidEncounters: raid, difficulty },
        signal,
      ),
    staleTime: 30 * 60_000,
  });

/** A kill never changes: kept as long as the visit */
export const pveGuildBossQuery = (
  g: GuildRef,
  raid: string,
  boss: string,
  difficulty: RaidDifficulty,
) =>
  queryOptions({
    queryKey: [...guildKey(g), 'boss', raid, boss, difficulty],
    queryFn: ({ signal }) =>
      api.get<PveGuildBossKill>(
        '/pve/guild',
        { ...guildParams(g), raidEncounters: raid, boss, difficulty },
        signal,
      ),
    staleTime: Infinity,
  });
