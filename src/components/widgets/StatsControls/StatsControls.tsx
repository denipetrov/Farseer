import { Link, type LinkOptions } from '@tanstack/react-router';
import { useId } from 'react';
import {
  HERO_TALENT_TOPS,
  REPRESENTATION_RATINGS,
  type HeroTalentTop,
  type RepresentationRating,
} from '@/api/pvp';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { cx } from '@/lib/ui/cx';
import { TIER_ROLES, type TierRole } from '@/lib/stats/tierRoles';
import styles from './StatsControls.module.css';

const ROLE_LABEL: Record<TierRole, MessageKey> = {
  all: 'tier.role.all',
  dps: 'tier.role.dps',
  healer: 'tier.role.healer',
  melee: 'tier.role.melee',
  ranged: 'tier.role.ranged',
  tank: 'tier.role.tank',
};

/**
 * A stats page's dropdown (the rating, the top N…): its name for screen readers only, then
 * the options, numbers each
 */
export function StatsSelect<T extends number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onPick: (value: T) => void;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(e) => onPick(Number(e.target.value) as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </>
  );
}

/**
 * The PvP stats pages' rating dropdown (Spec Representation, FOTM): Rankwarden's snapshot
 * ratings, 1500+ to 2700+.
 */
export function RatingSelect({
  rating,
  onPick,
}: {
  rating: RepresentationRating;
  onPick: (rating: RepresentationRating) => void;
}) {
  const { t, locale } = useI18n();
  return (
    <StatsSelect
      label={t('rep.rating')}
      value={rating}
      options={REPRESENTATION_RATINGS.map((r) => ({
        value: r,
        label: `${r.toLocaleString(locale.htmlLang)}+`,
      }))}
      onPick={onPick}
    />
  );
}

/** The hero talents page's "Top N per spec" dropdown (Soulseeker's `top`) */
export function TopSelect({
  top,
  onPick,
}: {
  top: HeroTalentTop;
  onPick: (top: HeroTalentTop) => void;
}) {
  const { t } = useI18n();
  return (
    <StatsSelect
      label={t('heroStats.topLabel')}
      value={top}
      options={HERO_TALENT_TOPS.map((n) => ({ value: n, label: t('heroStats.top', { count: n }) }))}
      onPick={onPick}
    />
  );
}

/**
 * The PvP stats pages' role tabs: icons only (as the tier list's), each its name on hover
 * and for screen readers, each a link (`linkFor`) so the role is in the URL.
 */
export function RoleTabs({
  role,
  linkFor,
}: {
  role: TierRole;
  linkFor: (role: TierRole) => LinkOptions;
}) {
  const { t } = useI18n();
  return (
    <nav className={tabBar.group} aria-label={t('tier.role.label')}>
      {TIER_ROLES.map((r) => (
        <Link
          key={r}
          className={cx(tabBar.tab, styles.roleTab)}
          {...linkFor(r)}
          aria-current={r === role ? 'page' : undefined}
          aria-label={t(ROLE_LABEL[r])}
          title={t(ROLE_LABEL[r])}
        >
          <RoleTabIcon role={r} />
        </Link>
      ))}
    </nav>
  );
}

/** A role tab's icon: All is the round "all roles" flag; melee and ranged are damage dealers */
function RoleTabIcon({ role }: { role: TierRole }) {
  if (role === 'all') {
    const src = iconUrl('roles/all');
    return src ? <GameIcon src={src} label="" size="sm" shape="round" /> : null;
  }
  return role === 'melee' || role === 'ranged' ? (
    <RoleIcon role="dps" subRole={role} size="sm" />
  ) : (
    <RoleIcon role={role} size="sm" />
  );
}
