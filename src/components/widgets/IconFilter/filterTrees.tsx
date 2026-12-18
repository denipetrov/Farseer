/**
 * Ready-made trees for IconFilter. Each is the same order as the menus (A–Z by English
 * name, gameOrder.ts) and names things in the page's language. More trees (dungeons, raid →
 * boss) follow the same shape: `{ id, label, icon, children? }`.
 */
import type { GameNamesResponse } from '@/api/gameNames';
import { bossName, raidIconUrl, raidName, type Raid } from '@/api/pve';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { classesAz, rolesAz, specsAz } from '@/lib/wow/gameOrder';
import { EXPANSION_ART } from '@/components/layout/nav/pveNav';
import { roleText } from '@/i18n/labels';
import type { Translate } from '@/i18n/messages';
import type { ExpansionName, GameName } from '@/i18n/useI18n';
import { roleKindOfSlug, roleSlug } from '@/lib/wow/roles';
import { LADDER_ROLES } from '@/api/pvp';
import type { FilterOption } from './IconFilter';
import { iconUrl } from '@/lib/assets/assets';

/** The classes alone, one row (the season rewards' gear) */
export function classTree(name: GameName): FilterOption[] {
  return classesAz().map((c) => ({
    id: c.slug,
    label: name('classes', c.id, c.name),
    icon: <ClassIcon cls={c.slug} size="md" />,
  }));
}

/** Class → spec, by Soulseeker's slugs (`mage` → `fire`) */
export function classSpecTree(name: GameName): FilterOption[] {
  return classesAz().map((c) => ({
    id: c.slug,
    label: name('classes', c.id, c.name),
    icon: <ClassIcon cls={c.slug} size="md" />,
    children: specsAz(c.slug).map((sp) => ({
      id: sp.slug,
      label: name('specs', sp.id, sp.name),
      icon: <SpecIcon spec={sp.id} size="md" />,
    })),
  }));
}

/** Class → the roles it plays (`druid` → `healer`, `melee`, `ranged`, `tank`) */
export function classRoleTree(name: GameName, t: Translate): FilterOption[] {
  return classesAz().map((c) => ({
    id: c.slug,
    label: name('classes', c.id, c.name),
    icon: <ClassIcon cls={c.slug} size="md" />,
    children: rolesAz(c.slug).map((kind) => ({
      id: roleSlug(kind),
      label: roleText(t, kind),
      icon: <RoleIcon role={kind.role} subRole={kind.subRole} size="md" />,
    })),
  }));
}

/**
 * Class → spec, then the roles beside the classes (the user, 2026-11-27): DPS, Healer, Melee
 * DPS, Ranged DPS, Tank. A role is a pick of its own (no row below it).
 */
export function classSpecRoleTree(name: GameName, t: Translate): FilterOption[] {
  return [
    ...classSpecTree(name).map((c) => ({ ...c, group: 'class' })),
    ...LADDER_ROLES.map((role) => {
      const kind = roleKindOfSlug(role)!;
      return {
        id: role,
        label: roleText(t, kind),
        icon: <RoleIcon role={kind.role} subRole={kind.subRole} size="md" />,
        group: 'role',
      };
    }),
  ];
}

/** `seasonTree`'s top choice for the seasons with no expansion */
export const SEASONS_ELSEWHERE = 'earlier';

/** A season for `seasonTree`: its value, its name, its expansion (null: unknown yet) */
export interface SeasonChoice {
  id: string;
  label: string;
  expansionId: number | null;
}

/** An expansion's choice in the top row: its logo, its name without one */
function expansionChoice(id: number, expansionName: ExpansionName): Omit<FilterOption, 'children'> {
  const label = expansionName(id);
  const art = EXPANSION_ART[id] ? iconUrl(EXPANSION_ART[id]) : undefined;
  return {
    id: String(id),
    label,
    wide: true,
    icon: art ? <img loading="lazy" src={art} alt="" draggable={false} /> : <span>{label}</span>,
  };
}

/**
 * Expansion → its seasons by name (the season rewards pages; the user, 2026-12-10: in place
 * of the dropdown), oldest first, left to right (the user, 2026-12-10: The Burning Crusade
 * first, Galactic before Venomous); given newest first, as Soulseeker sends them. Seasons with
 * no expansion yet go last, under "Earlier seasons".
 */
export function seasonTree(
  seasons: readonly SeasonChoice[],
  t: Translate,
  expansionName: ExpansionName,
): FilterOption[] {
  const byExpansion = new Map<number | null, SeasonChoice[]>();
  for (const s of [...seasons].reverse())
    byExpansion.set(s.expansionId, [...(byExpansion.get(s.expansionId) ?? []), s]);
  const known = [...byExpansion].filter(([id]) => id !== null) as [number, SeasonChoice[]][];
  const unknown = byExpansion.get(null);
  const children = (list: readonly SeasonChoice[]) =>
    list.map((s) => ({ id: s.id, label: s.label, icon: null, text: true }));
  return [
    ...known.map(([id, list]) => ({
      ...expansionChoice(id, expansionName),
      children: children(list),
    })),
    ...(unknown
      ? [
          {
            id: SEASONS_ELSEWHERE,
            label: t('rewards.earlier'),
            icon: null,
            text: true,
            children: children(unknown),
          },
        ]
      : []),
  ];
}

/**
 * Expansion → its raids (→ their bosses, `withBosses`; the raid pages; the user, 2026-11-29),
 * newest first as the
 * catalogue and the menu list them. An expansion shows its logo (its name without one).
 */
export function raidTree(
  raids: readonly Raid[],
  names: GameNamesResponse | undefined,
  expansionName: ExpansionName,
  /** A third row: the picked raid's bosses (a boss's page) */
  withBosses = false,
): FilterOption[] {
  const byExpansion = new Map<number, Raid[]>();
  for (const raid of raids)
    byExpansion.set(raid.expansionId, [...(byExpansion.get(raid.expansionId) ?? []), raid]);
  return [...byExpansion].map(([id, list]) => {
    return {
      ...expansionChoice(id, expansionName),
      children: list.map((raid) => {
        const src = raidIconUrl(raid);
        const name = raidName(names, raid);
        return {
          id: raid.slug,
          label: name,
          // Raid icons alone don't say which raid (and re-releases share theirs)
          caption: true,
          icon: src ? <GameIcon src={src} label="" size="md" /> : <UnknownIcon label="" />,
          ...(withBosses && {
            children: raid.encounters.map((boss) => {
              const art = boss.iconUrl;
              return {
                id: boss.slug,
                label: bossName(names, raid, boss),
                caption: true,
                icon: art ? <GameIcon src={art} label="" size="md" /> : <UnknownIcon label="" />,
              };
            }),
          }),
        };
      }),
    };
  });
}
