import { linkOptions } from '@tanstack/react-router';
import type { SiteParams } from '@/lib/site/site';
import type { GameNamesResponse } from '@/api/gameNames';
import { bossIconUrl, bossName, raidIconUrl, raidName, type Raid } from '@/api/pve';
import type { GameName } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { iconUrl } from '@/lib/assets/assets';
import type { WowClass } from '@/lib/wow/classes';
import { roleSlug } from '@/lib/wow/roles';
import { ALL } from '@/lib/site/classParams';
import { CLASSES_AZ, rolesAz, specsAz } from '@/lib/wow/gameOrder';
import { REWARDS_ICON } from '@/lib/seasons/seasonRewards';
import type { NavGroup, NavIcon, NavItem, NavLabel } from './navTypes';

/** An icon the PvE menu wants, or a stand-in until its file is added (then it is used). */
const want = (path: string, standIn: string) => (iconUrl(path) ? path : standIn);

/**
 * The PvE menu's single-colour icons. Those without a file yet use a stand-in from the
 * existing set; drop the SVG in `icons/nav/` under the wanted name and it replaces the
 * stand-in, with no code change (SKILLS.md, "The left menu").
 */
export const PVE_ICONS = {
  home: 'nav/home',
  character: 'nav/character',
  leaderboards: 'nav/leaderboards',
  mplusCharacters: want('nav/mplus-characters', 'nav/leaderboards'),
  mplusRuns: want('nav/mplus-runs', 'nav/rating'),
  mplusSpecs: want('nav/mplus-specs', 'nav/talents'),
  mplusClassRoles: want('nav/mplus-class-roles', 'nav/character'),
  hallOfFame: want('nav/hall-of-fame', 'nav/tier-list'),
  bossRankings: 'nav/bosses',
  stats: 'nav/stats',
  representation: 'nav/spec-representation',
  compositions: want('nav/compositions', 'nav/character'),
  cutoffs: 'nav/cutoffs',
  tierList: 'nav/tier-list',
  archives: 'nav/archives',
} as const;

/** Mythic+ and Raids: the game-mode art (`icons/game-modes/`), drawn as it is (the user's choice) */
export const PVE_ART = {
  mythicPlus: { kind: 'art', path: 'game-modes/mplus' },
  raids: { kind: 'art', path: 'game-modes/raid' },
} as const;

export interface PveNavInput {
  site: SiteParams;
  /** Class and spec names in the page's language */
  name: GameName;
  /** Raid and boss names in the page's language */
  names: GameNamesResponse | undefined;
  /** The raid catalogue (`/pve/raids`), while it loads, failed, or with its raids */
  raids: { status: 'pending' | 'error' | 'success'; data: Raid[] | undefined };
}

/**
 * The PvE menu, as the user restructured it (2026-11-26): three sections at the top.
 * - Home, then Compare (the PvE character comparison; it took Character's place, the user
 *   2026-12-04: the character pages stay).
 * - Mythic+: Leaderboards (All
 *   Characters, Runs, Specs: each class, its specs inside; Classes & Roles: each class, the
 *   roles it plays inside), Stats (Spec Representation, Compositions, Cutoffs), Tier List,
 *   Archives (past seasons: the same Leaderboards and Stats; every season in
 *   `/pve/mplus-seasons` carries its own cutoffs).
 * - Raids: every raid in the catalogue grouped by expansion (the newest one open), each with
 *   its Hall of Fame and Boss Rankings (every boss). No Guild link (the user, 2026-12-04:
 *   it added nothing; guilds are found by the search and on the raid boards).
 * - Seasons & Rewards: each Mythic+ season's dates, titles and mounts (the user, 2026-12-07).
 * - News (Blizzard's forum posts) at the bottom (the user, 2026-12-06).
 * Page addresses did not move: Character is `/pve/character`, Stats `/pve/stats/mythic-plus/…`.
 */
export function pveNav({ site, name, names, raids }: PveNavInput): NavItem[] {
  return [
    {
      id: 'home',
      label: 'nav.home',
      icon: PVE_ICONS.home,
      link: linkOptions({ to: '/$game/$locale/pve', params: site }),
      exact: true,
    },
    {
      id: 'compare',
      label: 'nav.compare',
      icon: 'nav/compare',
      link: linkOptions({ to: '/$game/$locale/pve/compare', params: site }),
    },
    mythicPlusGroup(site, name),
    raidsGroup(site, names, raids),
    {
      id: 'seasons',
      label: 'nav.seasonsRewards',
      icon: REWARDS_ICON,
      link: linkOptions({ to: '/$game/$locale/pve/seasons', params: site }),
    },
    {
      id: 'news',
      label: 'nav.news',
      icon: 'nav/news',
      link: linkOptions({ to: '/$game/$locale/pve/news', params: site }),
    },
  ];
}

function mythicPlusGroup(site: SiteParams, name: GameName): NavGroup {
  return {
    id: 'mplus',
    label: 'nav.mythicPlus',
    icon: PVE_ART.mythicPlus,
    children: [
      leaderboardsGroup(site, name, false),
      {
        id: 'stats',
        label: 'nav.stats',
        icon: PVE_ICONS.stats,
        children: [
          {
            id: 'stats-representation',
            label: 'nav.representation',
            icon: PVE_ICONS.representation,
            link: linkOptions({
              to: '/$game/$locale/pve/stats/mythic-plus/representation',
              params: site,
            }),
          },
          {
            id: 'stats-compositions',
            label: 'nav.compositions',
            icon: PVE_ICONS.compositions,
            link: linkOptions({
              to: '/$game/$locale/pve/stats/mythic-plus/compositions',
              params: site,
            }),
          },
          {
            id: 'stats-cutoffs',
            label: 'nav.cutoffs',
            icon: PVE_ICONS.cutoffs,
            link: linkOptions({ to: '/$game/$locale/pve/stats/mythic-plus/cutoffs', params: site }),
          },
        ],
      },
      {
        id: 'tier-list',
        label: 'nav.tierList',
        icon: PVE_ICONS.tierList,
        link: linkOptions({ to: '/$game/$locale/pve/tier-list', params: site }),
      },
      {
        id: 'archives',
        label: 'nav.archives',
        icon: PVE_ICONS.archives,
        children: [
          leaderboardsGroup(site, name, true),
          {
            id: 'archives-stats',
            label: 'nav.stats',
            icon: PVE_ICONS.stats,
            children: [
              {
                id: 'archives-stats-representation',
                label: 'nav.representation',
                icon: PVE_ICONS.representation,
                link: linkOptions({
                  to: '/$game/$locale/pve/mythic-plus/archives/stats/representation',
                  params: site,
                }),
              },
              {
                id: 'archives-stats-compositions',
                label: 'nav.compositions',
                icon: PVE_ICONS.compositions,
                link: linkOptions({
                  to: '/$game/$locale/pve/mythic-plus/archives/stats/compositions',
                  params: site,
                }),
              },
              {
                id: 'archives-stats-cutoffs',
                label: 'nav.cutoffs',
                icon: PVE_ICONS.cutoffs,
                link: linkOptions({
                  to: '/$game/$locale/pve/mythic-plus/archives/stats/cutoffs',
                  params: site,
                }),
              },
            ],
          },
        ],
      },
    ],
  };
}

/**
 * Leaderboards: All Characters, Runs, Specs (each class, its specs inside), Classes & Roles
 * (each class, the roles it plays inside). A class row opens the whole class's board and
 * only its arrow opens its specs or roles (the user, 2026-11-27: no more "All" rows). The same rows for the current season and, under
 * Archives, for past ones (`archive`: other pages, ids prefixed `archives-`).
 */
function leaderboardsGroup(site: SiteParams, name: GameName, archive: boolean): NavGroup {
  const id = (s: string) => (archive ? `archives-${s}` : s);
  const className = (c: WowClass): NavLabel => ({
    text: name('classes', c.id, c.name),
  });
  const specLink = (cls: string, spec: string) => {
    const params = { ...site, class: cls, spec };
    return archive
      ? linkOptions({ to: '/$game/$locale/pve/mythic-plus/archives/specs/$class/$spec', params })
      : linkOptions({ to: '/$game/$locale/pve/mythic-plus/specs/$class/$spec', params });
  };
  const roleLink = (cls: string, role: string) => {
    const params = { ...site, class: cls, role };
    return archive
      ? linkOptions({ to: '/$game/$locale/pve/mythic-plus/archives/roles/$class/$role', params })
      : linkOptions({ to: '/$game/$locale/pve/mythic-plus/roles/$class/$role', params });
  };
  return {
    id: id('mplus-leaderboards'),
    label: 'nav.leaderboards',
    icon: PVE_ICONS.leaderboards,
    children: [
      {
        id: id('mplus-characters'),
        label: 'nav.mplusCharacters',
        icon: PVE_ICONS.mplusCharacters,
        link: archive
          ? linkOptions({ to: '/$game/$locale/pve/mythic-plus/archives/characters', params: site })
          : linkOptions({ to: '/$game/$locale/pve/mythic-plus/characters', params: site }),
      },
      {
        id: id('mplus-runs'),
        label: 'nav.mplusRuns',
        icon: PVE_ICONS.mplusRuns,
        link: archive
          ? linkOptions({ to: '/$game/$locale/pve/mythic-plus/archives/runs', params: site })
          : linkOptions({ to: '/$game/$locale/pve/mythic-plus/runs', params: site }),
      },
      {
        id: id('mplus-specs'),
        label: 'nav.mplusSpecs',
        icon: PVE_ICONS.mplusSpecs,
        // A class opens its whole board (`…/specs/<class>/all`); its arrow, its specs
        children: CLASSES_AZ.map((c) => ({
          id: id(`mplus-specs-${c.slug}`),
          label: className(c),
          icon: { kind: 'class', cls: c.slug },
          link: specLink(c.slug, ALL),
          children: specsAz(c.slug).map((sp) => ({
            id: id(`mplus-specs-${c.slug}-${sp.slug}`),
            label: { text: name('specs', sp.id, sp.name) },
            icon: { kind: 'spec', specId: sp.id },
            link: specLink(c.slug, sp.slug),
          })),
        })),
      },
      {
        id: id('mplus-roles'),
        label: 'nav.mplusClassRoles',
        icon: PVE_ICONS.mplusClassRoles,
        // A class opens its whole board (`…/roles/<class>/all`); its arrow, its roles
        children: CLASSES_AZ.map((c) => ({
          id: id(`mplus-roles-${c.slug}`),
          label: className(c),
          icon: { kind: 'class', cls: c.slug },
          link: roleLink(c.slug, ALL),
          children: rolesAz(c.slug).map((kind) => ({
            id: id(`mplus-roles-${c.slug}-${roleSlug(kind)}`),
            label: ROLE_LABEL[roleSlug(kind)],
            icon: { kind: 'role', role: kind.role, subRole: kind.subRole },
            link: roleLink(c.slug, roleSlug(kind)),
          })),
        })),
      },
    ],
  };
}

// Classes, specs and roles A–Z by their English names (gameOrder.ts)
/** Healer, Melee DPS, Ranged DPS, Tank */

const ROLE_LABEL: Record<ReturnType<typeof roleSlug>, MessageKey> = {
  tank: 'role.tank',
  healer: 'role.healer',
  dps: 'role.dps',
  melee: 'role.meleeDps',
  ranged: 'role.rangedDps',
};

/**
 * The expansion ids that have a translated name (`expansion.<id>`): Raider.io's and
 * Blizzard's numbering alike (1 The Burning Crusade … 11 Midnight). The older ones name the
 * season rewards' PvP seasons.
 */
export const EXPANSION_LABELS: Record<number, MessageKey> = {
  1: 'expansion.1',
  2: 'expansion.2',
  3: 'expansion.3',
  4: 'expansion.4',
  5: 'expansion.5',
  6: 'expansion.6',
  7: 'expansion.7',
  8: 'expansion.8',
  9: 'expansion.9',
  10: 'expansion.10',
  11: 'expansion.11',
};

/**
 * Each expansion's logo (`icons/expansions/`), by expansion id (as `EXPANSION_LABELS`). The
 * folder also holds `vanilla`, `tlt` and `forever`, unused.
 */
export const EXPANSION_ART: Record<number, string> = {
  1: 'expansions/tbc',
  2: 'expansions/wotlk',
  3: 'expansions/cataclysm',
  4: 'expansions/mop',
  5: 'expansions/wod',
  6: 'expansions/legion',
  7: 'expansions/bfa',
  8: 'expansions/shadowlands',
  9: 'expansions/dragonflight',
  10: 'expansions/tww',
  11: 'expansions/midnight',
};

function raidsGroup(
  site: SiteParams,
  names: GameNamesResponse | undefined,
  raids: PveNavInput['raids'],
): NavGroup {
  const group = { id: 'raids', label: 'nav.raids', icon: PVE_ART.raids } as const;
  if (raids.status !== 'success' || !raids.data) {
    return {
      ...group,
      children: [
        {
          id: 'raids-note',
          note: raids.status === 'error' ? 'nav.raidsUnavailable' : 'nav.raidsLoading',
        },
      ],
    };
  }

  // The catalogue is newest first: expansions come out in that order, raids too within each
  const byExpansion = new Map<number, Raid[]>();
  for (const raid of raids.data) {
    byExpansion.set(raid.expansionId, [...(byExpansion.get(raid.expansionId) ?? []), raid]);
  }
  const newest = Math.max(...byExpansion.keys());

  return {
    ...group,
    children: [
      ...[...byExpansion].map(([expansionId, list]): NavGroup => ({
        id: `raids-x${expansionId}`,
        label: EXPANSION_LABELS[expansionId] ?? { text: `#${expansionId}` },
        ...(EXPANSION_ART[expansionId] && {
          icon: { kind: 'art', path: EXPANSION_ART[expansionId], wide: true } as NavIcon,
        }),
        defaultOpen: expansionId === newest,
        children: list.map((raid) => ({
          id: `raid-${raid.slug}`,
          label: { text: raidName(names, raid) },
          icon: { kind: 'image', src: raidIconUrl(raid) },
          children: [
            {
              id: `raid-${raid.slug}-hall-of-fame`,
              label: 'nav.hallOfFame',
              icon: PVE_ICONS.hallOfFame,
              link: linkOptions({
                to: '/$game/$locale/pve/raids/$raid/hall-of-fame',
                params: { ...site, raid: raid.slug },
              }),
            },
            {
              id: `raid-${raid.slug}-bosses`,
              label: 'nav.bossRankings',
              icon: PVE_ICONS.bossRankings,
              // The row opens the raid's rankings; its arrow, the bosses (the user, 2026-11-30)
              link: linkOptions({
                to: '/$game/$locale/pve/raids/$raid/bosses',
                params: { ...site, raid: raid.slug },
              }),
              children: raid.encounters.map((boss) => ({
                id: `raid-${raid.slug}-boss-${boss.slug}`,
                label: { text: bossName(names, raid, boss) },
                icon: { kind: 'image', src: bossIconUrl(raid, boss) },
                link: linkOptions({
                  to: '/$game/$locale/pve/raids/$raid/bosses/$boss',
                  params: { ...site, raid: raid.slug, boss: boss.slug },
                }),
              })),
            },
          ],
        })),
      })),
    ],
  };
}
