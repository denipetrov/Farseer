/**
 * Translated labels for values the API sends as codes (regions, roles). The English
 * helpers in `src/lib/wow/` stay for code that has no translator (tests, logs).
 */
import type { PvpBracket } from '@/lib/pvp/pvpBoards';
import { PVE_BOARDS } from '@/lib/wow/regions';
import type { RoleKind } from '@/lib/wow/roles';
import type { MessageKey, Translate } from './messages';

/** "eu" → "Europe" / "Europa" / "유럽"; an unknown region is shown as its code in capitals. */
export function regionLabel(t: Translate, region: string): string {
  const code = region.trim().toLowerCase();
  return (PVE_BOARDS as readonly string[]).includes(code)
    ? t(`region.${code as (typeof PVE_BOARDS)[number]}`)
    : code.toUpperCase();
}

/** A ladder as the tables' columns name it: 2v2, 3v3, Solo Shuffle, and Blitz and RBG short */
export const ladderLabel = (t: Translate, bracket: PvpBracket): string =>
  bracket === '2v2' || bracket === '3v3'
    ? bracket
    : t(bracket === 'shuffle' ? 'bracket.shuffle' : `bracketShort.${bracket}`);

/** One role: "Tank", "Melee DPS" */
export const ROLE_LABEL = {
  tank: 'role.tank',
  healer: 'role.healer',
  dps: 'role.dps',
  melee: 'role.meleeDps',
  ranged: 'role.rangedDps',
} as const satisfies Record<string, MessageKey>;

/** The specs of a role together, as the filters and columns name them: "Tanks", "Melee" */
export const ROLE_GROUP_LABEL = {
  all: 'tier.role.all',
  dps: 'tier.role.dps',
  healer: 'tier.role.healer',
  melee: 'tier.role.melee',
  ranged: 'tier.role.ranged',
  tank: 'tier.role.tank',
} as const satisfies Record<string, MessageKey>;

/** Tank, Healer, DPS, Melee DPS, Ranged DPS, in the current language. */
export function roleText(t: Translate, { role, subRole }: RoleKind): string {
  if (role === 'tank') return t('role.tank');
  if (role === 'healer') return t('role.healer');
  if (subRole === 'melee') return t('role.meleeDps');
  if (subRole === 'ranged') return t('role.rangedDps');
  return t('role.dps');
}
