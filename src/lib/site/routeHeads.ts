/**
 * The head tags of the pages that name something (`pageHead` with the names filled in): a
 * ladder's bracket, class and spec; a Mythic+ board's class, role and spec; a character, a
 * guild, a run, a raid and a boss. Each name is the page's language's when known (the game's
 * names, `/i18n/names`; the page's own query), else the address's words.
 */
import type { Raid, RaidEncounter } from '@/api/pve';
import { mplusRunQuery, pveCharacterQuery } from '@/api/pve';
import { pveGuildQuery } from '@/api/pveGuild';
import { pvpCharacterQuery } from '@/api/pvp';
import type { MessageKey } from '@/i18n/messages';
import {
  className,
  headLocale,
  headNames,
  headQuery,
  headT,
  pageHead,
  titleFromSlug,
  regionCode,
  specName,
  type Crumb,
  type HeadContext,
} from './seo';

/** Each Mythic+ board role's label (`all`: the whole class, no role) */
const ROLE_LABEL: Readonly<Record<string, MessageKey>> = {
  tank: 'role.tank',
  healer: 'role.healer',
  melee: 'role.meleeDps',
  ranged: 'role.rangedDps',
};

const param = (ctx: HeadContext, key: string) => ctx.params[key] ?? '';

/** The Mythic+ character board, above a class's, role's or spec's in the breadcrumb */
const mplusCrumbs = (ctx: HeadContext, archive: boolean): Crumb[] => [
  archive
    ? {
        name: headT(ctx)('meta.mplusArchiveCharacters.title'),
        path: 'pve/mythic-plus/archives/characters',
      }
    : { name: headT(ctx)('meta.mplusCharacters.title'), path: 'pve/mythic-plus/characters' },
];

/** A PvP ladder: `…/leaderboards/<bracket>` */
export const pvpLadderHead = (ctx: HeadContext) =>
  pageHead(ctx, 'pvpLadder', {
    params: { bracket: headT(ctx)(`bracket.${param(ctx, 'bracket')}` as MessageKey) },
  });

/** A class's or a spec's PvP ladder: `…/leaderboards/<bracket>/<class>/<spec or all>` */
export async function pvpLadderSpecHead(ctx: HeadContext) {
  const names = await headNames(ctx);
  const cls = param(ctx, 'class');
  const spec = param(ctx, 'spec');
  const bracket = headT(ctx)(`bracket.${param(ctx, 'bracket')}` as MessageKey);
  const crumbs = [
    {
      name: headT(ctx)('meta.pvpLadder.title', { bracket }),
      path: `pvp/leaderboards/${encodeURIComponent(param(ctx, 'bracket'))}`,
    },
  ];
  return spec === 'all'
    ? pageHead(ctx, 'pvpLadderClass', {
        params: { bracket, class: className(names, cls) },
        crumbs,
      })
    : pageHead(ctx, 'pvpLadderSpec', {
        params: { bracket, class: className(names, cls), spec: specName(names, cls, spec) },
        crumbs,
      });
}

/** A class's or a spec's Mythic+ board: `…/specs/<class>/<spec or all>` (`archive`: a finished season's) */
export async function mplusSpecHead(ctx: HeadContext, archive = false) {
  const names = await headNames(ctx);
  const cls = param(ctx, 'class');
  const spec = param(ctx, 'spec');
  if (spec === 'all') {
    return pageHead(ctx, archive ? 'mplusArchiveClass' : 'mplusClass', {
      params: { class: className(names, cls) },
      crumbs: mplusCrumbs(ctx, archive),
    });
  }
  return pageHead(ctx, archive ? 'mplusArchiveSpec' : 'mplusSpec', {
    params: { class: className(names, cls), spec: specName(names, cls, spec) },
    crumbs: mplusCrumbs(ctx, archive),
  });
}

/** A class in a role on the Mythic+ board: `…/roles/<class>/<role or all>` */
export async function mplusRoleHead(ctx: HeadContext, archive = false) {
  const names = await headNames(ctx);
  const cls = className(names, param(ctx, 'class'));
  const role = ROLE_LABEL[param(ctx, 'role')];
  if (!role) {
    // `roles/<class>/all` is the class's whole board, as `specs/<class>/all`: that one is canonical
    const base = archive ? 'pve/mythic-plus/archives' : 'pve/mythic-plus';
    return pageHead(ctx, archive ? 'mplusArchiveClass' : 'mplusClass', {
      params: { class: cls },
      crumbs: mplusCrumbs(ctx, archive),
      canonicalPath: `${base}/specs/${encodeURIComponent(param(ctx, 'class'))}/all`,
    });
  }
  return pageHead(ctx, archive ? 'mplusArchiveRole' : 'mplusRole', {
    params: { class: cls, role: headT(ctx)(role) },
    crumbs: mplusCrumbs(ctx, archive),
  });
}

/** A PvP character: its name and realm as Blizzard spells them */
export async function pvpCharacterHead(ctx: HeadContext, missing = false) {
  const [region, realm, name] = [param(ctx, 'region'), param(ctx, 'realm'), param(ctx, 'name')];
  const data = missing
    ? undefined
    : await headQuery(ctx, pvpCharacterQuery(region, realm, name, headLocale(ctx).code));
  return pageHead(ctx, 'pvpCharacter', {
    noindex: missing,
    type: 'profile',
    params: {
      name: data?.character.name ?? name,
      realm: data?.character.realm.name ?? titleFromSlug(realm),
      region: regionCode(region),
    },
  });
}

/** A PvE character: its name and realm as Raider.io spells them */
export async function pveCharacterHead(ctx: HeadContext, missing = false) {
  const [region, realm, name] = [param(ctx, 'region'), param(ctx, 'realm'), param(ctx, 'name')];
  const data = missing ? undefined : await headQuery(ctx, pveCharacterQuery(region, realm, name));
  return pageHead(ctx, 'pveCharacter', {
    noindex: missing,
    type: 'profile',
    params: {
      name: data?.character.name ?? name,
      realm: data?.character.realm ?? titleFromSlug(realm),
      region: regionCode(region),
    },
  });
}

/** A guild: its name and realm as Raider.io spells them */
export async function pveGuildHead(ctx: HeadContext, missing = false) {
  const [region, realm, name] = [param(ctx, 'region'), param(ctx, 'realm'), param(ctx, 'name')];
  const data = missing ? undefined : await headQuery(ctx, pveGuildQuery({ region, realm, name }));
  return pageHead(ctx, 'pveGuild', {
    noindex: missing,
    params: {
      guild: data?.guild.name ?? name,
      realm: data?.guild.realm ?? titleFromSlug(realm),
      region: regionCode(region),
    },
  });
}

/** A Mythic+ run: its dungeon (in the page's language) and keystone level */
export async function mplusRunHead(ctx: HeadContext, season: string | undefined, missing = false) {
  const [names, run] = await Promise.all([
    headNames(ctx),
    missing ? undefined : headQuery(ctx, mplusRunQuery(Number(param(ctx, 'runId')), season)),
  ]);
  const crumbs = [{ name: headT(ctx)('meta.mplusRuns.title'), path: 'pve/mythic-plus/runs' }];
  if (missing) return pageHead(ctx, 'mplusRunUnknown', { noindex: true });
  if (!run) return pageHead(ctx, 'mplusRunUnknown', { crumbs });
  return pageHead(ctx, 'mplusRun', {
    crumbs,
    params: {
      dungeon: names?.dungeons[run.dungeon.slug] || run.dungeon.name,
      level: run.mythic_level,
    },
  });
}

/** A raid's pages: its rankings and Hall of Fame */
export async function raidHead(
  ctx: HeadContext,
  page: 'raidRankings' | 'raidHallOfFame',
  raid: Raid | undefined,
) {
  const names = await headNames(ctx);
  const slug = raid?.slug ?? param(ctx, 'raid');
  return pageHead(ctx, page, {
    params: { raid: names?.raids[slug]?.name || raid?.name || titleFromSlug(slug) },
  });
}

/** A boss's rankings */
export async function raidBossHead(
  ctx: HeadContext,
  found: { raid: Raid; boss: RaidEncounter } | undefined,
) {
  const names = await headNames(ctx);
  const raidSlug = found?.raid.slug ?? param(ctx, 'raid');
  const bossSlug = found?.boss.slug ?? param(ctx, 'boss');
  const raidNames = names?.raids[raidSlug];
  const raid = raidNames?.name || found?.raid.name || titleFromSlug(raidSlug);
  return pageHead(ctx, 'raidBoss', {
    crumbs: [
      {
        name: headT(ctx)('meta.raidRankings.title', { raid }),
        path: `pve/raids/${encodeURIComponent(raidSlug)}/bosses`,
      },
    ],
    params: {
      raid,
      boss: raidNames?.bosses[bossSlug] || found?.boss.name || titleFromSlug(bossSlug),
    },
  });
}
