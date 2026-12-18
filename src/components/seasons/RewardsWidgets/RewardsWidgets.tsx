import { useQuery } from '@/api/useQuery';
import { Link, type LinkProps } from '@tanstack/react-router';
import { useMemo, type ReactNode } from 'react';
import { mplusSeasonsQuery, raidName, raidsQuery } from '@/api/pve';
import {
  mplusSeasonRewardsQuery,
  pvpSeasonRewardsQuery,
  raidRewardsQuery,
} from '@/api/seasonRewards';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { classRender, gearRendersQuery } from '@/lib/seasons/gearRenders';
import { seededRandom, useVisitSeed, VISIT_SALT } from '@/lib/site/visitSeed';
import {
  mplusAchievementScore,
  orderPvpAchievements,
  pvpGearByClass,
  REWARDS_ICON,
  seasonMounts,
} from '@/lib/seasons/seasonRewards';
import { useSeasonWeapons } from '@/lib/seasons/weaponModels';
import { useSite } from '@/lib/site/site';
import {
  AchievementTable,
  ClassSetTile,
  MountCard,
  RaidAchievementTable,
  RaidMountCard,
  RewardGrid,
  RewardTiles,
  WeaponsTile,
} from '../RewardParts/RewardParts';
import styles from './RewardsWidgets.module.css';
import { RollText } from '@/components/ui/RollText/RollText';

/**
 * The home's rewards widgets (the user, 2026-12-11): the running PvP season's, Mythic+
 * season's and raid's rewards in brief, each with a link to its full page. Full width.
 */
function RewardsWidget({
  title,
  what,
  link,
  state,
  children,
}: {
  title: string;
  /** The season or raid shown, after the title */
  what: string | null;
  /** The full page, with its choice */
  link: Pick<LinkProps, 'to' | 'search'>;
  state: 'loading' | 'error' | 'ready';
  children: ReactNode;
}) {
  const { t } = useI18n();
  const site = useSite();
  return (
    <WidgetFrame size="large" aria-label={title}>
      <WidgetHeader>
        <WidgetTitle>
          <NavGlyph icon={REWARDS_ICON} size="md" />
          <span>
            {title}
            {what && <span className={styles.what}> · {what}</span>}
          </span>
        </WidgetTitle>
        <Link className={styles.all} {...link} params={site}>
          <RollText>{t('rewards.widget.all')}</RollText>
          <span aria-hidden>→</span>
        </Link>
      </WidgetHeader>
      {state === 'error' ? (
        <p className={styles.message} role="alert">
          {t('rewards.unavailable')}
        </p>
      ) : state === 'loading' ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <div className={styles.body}>{children}</div>
      )}
    </WidgetFrame>
  );
}

/**
 * PvP (the user, 2026-12-11): the running season's Gladiator mount, a class's set (a random
 * one each visit, of the classes with a render; the user's choice) and the weapons, side by side
 */
export function PvpRewardsWidget() {
  const { t } = useI18n();
  const rewards = useQuery(pvpSeasonRewardsQuery(undefined));
  const renders = useQuery(gearRendersQuery()).data;
  const season = rewards.data?.season;
  // The highest award first: the Gladiator mount
  const mount = season ? seasonMounts(orderPvpAchievements(season.achievements))[0] : undefined;
  const sets = season
    ? pvpGearByClass(season.gear).classes.flatMap((gear) => {
        const render = classRender(renders, gear.cls.slug, season.seasonId);
        return render ? [{ gear, render }] : [];
      })
    : [];
  // Rolled once a visit, from the visit's seed (the server and the browser roll the same)
  const seed = useVisitSeed();
  const roll = useMemo(() => seededRandom(seed, VISIT_SALT.rewardSet)(), [seed]);
  const set = sets[Math.floor(roll * sets.length)];
  const weapons = useSeasonWeapons(season?.seasonId ?? 0);
  return (
    <RewardsWidget
      title={t('rewards.widget.title')}
      what={season ? (season.label ?? t('rewards.seasonN', { n: season.seasonId })) : null}
      link={{ to: '/$game/$locale/pvp/seasons' }}
      state={rewards.isError ? 'error' : season ? 'ready' : 'loading'}
    >
      <RewardTiles>
        {mount && <MountCard {...mount} compact />}
        {set && <ClassSetTile gear={set.gear} render={set.render} />}
        {weapons && <WeaponsTile weapons={weapons} />}
      </RewardTiles>
    </RewardsWidget>
  );
}

/** Mythic+ (the user, 2026-12-11): the running season's achievements and awards, then its mounts */
export function MplusRewardsWidget() {
  const { t, locale } = useI18n();
  const rewards = useQuery(mplusSeasonRewardsQuery(undefined));
  const season = rewards.data?.season;
  const list = useQuery(mplusSeasonsQuery()).data?.seasons.find((s) => s.slug === season?.slug);
  const mounts = season ? seasonMounts(season.achievements) : [];
  const score = (name: string) => {
    const n = mplusAchievementScore(list, name);
    return n != null ? Math.round(n).toLocaleString(locale.htmlLang) : '—';
  };
  return (
    <RewardsWidget
      title={t('rewards.widget.title')}
      what={season ? (season.label ?? season.name) : null}
      link={{ to: '/$game/$locale/pve/seasons' }}
      state={rewards.isError ? 'error' : season ? 'ready' : 'loading'}
    >
      {season && season.achievements.length > 0 && (
        <AchievementTable
          achievements={season.achievements}
          extra={{ head: t('rewards.requires'), cell: (a) => score(a.name) }}
        />
      )}
      {mounts.length > 0 && (
        <RewardGrid compact>
          {mounts.map((m) => (
            <MountCard key={m.mount.id} {...m} compact />
          ))}
        </RewardGrid>
      )}
    </RewardsWidget>
  );
}

/** Raids (the user, 2026-12-11): the raid in progress's feats and achievements, then its mounts */
export function RaidRewardsWidget() {
  const { t, names } = useI18n();
  const rewards = useQuery(raidRewardsQuery(undefined));
  const raid = rewards.data?.raid;
  const info = useQuery(raidsQuery()).data?.raids.find((r) => r.slug === raid?.slug);
  return (
    <RewardsWidget
      title={t('rewards.widget.raidTitle')}
      what={raid ? (info ? raidName(names, info) : raid.name) : null}
      link={{ to: '/$game/$locale/pve/seasons', search: raid ? { raid: raid.slug } : {} }}
      state={rewards.isError ? 'error' : raid ? 'ready' : 'loading'}
    >
      {raid && raid.feats.length + raid.achievements.length > 0 && (
        <RaidAchievementTable feats={raid.feats} achievements={raid.achievements} />
      )}
      {raid && raid.mounts.length > 0 && (
        <RewardGrid compact>
          {raid.mounts.map((drop) => (
            <RaidMountCard key={drop.item.id} drop={drop} raid={info} compact />
          ))}
        </RewardGrid>
      )}
    </RewardsWidget>
  );
}
