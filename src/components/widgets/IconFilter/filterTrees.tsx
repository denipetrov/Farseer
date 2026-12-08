/**
 * Ready-made trees for IconFilter. Each is the same order as the menus (A–Z by English
 * name, gameOrder.ts) and names things in the page's language. More trees (dungeons, raid →
 * boss) follow the same shape: `{ id, label, icon, children? }`.
 */
import type { GameNamesResponse } from '@/api/gameNames';
import { bossIconUrl, bossName, raidIconUrl, raidName, type Raid } from '@/api/pve';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { CLASSES_AZ, rolesAz, specsAz } from '@/lib/wow/gameOrder';
import { EXPANSION_ART, EXPANSION_LABELS } from '@/components/layout/nav/pveNav';
import { roleText } from '@/i18n/labels';
import type { Translate } from '@/i18n/messages';
import type { GameName } from '@/i18n/useI18n';
import { roleKindOfSlug, roleSlug } from '@/lib/wow/roles';
import { LADDER_ROLES } from '@/api/pvp';
import type { FilterOption } from './IconFilter';
import { iconUrl } from '@/lib/assets/assets';

/** The classes alone, one row (the season rewards' gear) */
export function classTree(name: GameName): FilterOption[] {
  return CLASSES_AZ.map((c) => ({
    id: c.slug,
    label: name('classes', c.id, c.name),
    icon: <ClassIcon cls={c.slug} size="md" />,
  }));
}

/** Class → spec, by Soulseeker's slugs (`mage` → `fire`) */
export function classSpecTree(name: GameName): FilterOption[] {
  return CLASSES_AZ.map((c) => ({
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
  return CLASSES_AZ.map((c) => ({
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

/**
 * Expansion → its raids (→ their bosses, `withBosses`; the raid pages; the user, 2026-11-29),
 * newest first as the
 * catalogue and the menu list them. An expansion shows its logo (its name without one).
 */
export function raidTree(
  raids: readonly Raid[],
  names: GameNamesResponse | undefined,
  t: Translate,
  /** A third row: the picked raid's bosses (a boss's page) */
  withBosses = false,
): FilterOption[] {
  const byExpansion = new Map<number, Raid[]>();
  for (const raid of raids)
    byExpansion.set(raid.expansionId, [...(byExpansion.get(raid.expansionId) ?? []), raid]);
  return [...byExpansion].map(([id, list]) => {
    const key = EXPANSION_LABELS[id];
    const label = key ? t(key) : `#${id}`;
    const art = EXPANSION_ART[id] ? iconUrl(EXPANSION_ART[id]) : undefined;
    return {
      id: String(id),
      label,
      wide: true,
      icon: art ? <img src={art} alt="" draggable={false} /> : <span>{label}</span>,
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
              const art = bossIconUrl(raid, boss);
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
