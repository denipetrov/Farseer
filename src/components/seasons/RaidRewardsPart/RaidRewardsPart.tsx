import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { raidsQuery } from '@/api/pve';
import { raidRewardsQuery } from '@/api/seasonRewards';
import { useI18n } from '@/i18n/useI18n';
import { mplusRegionDates } from '@/lib/seasons/seasonRewards';
import {
  AchievementTable,
  Badge,
  DatesTable,
  Empty,
  FactsRow,
  FeatTable,
  RaidMountCard,
  RewardGrid,
  RewardSection,
  RewardsPart,
} from '../RewardParts/RewardParts';
import { RaidRewardsPicker } from '../SeasonPicker/SeasonPicker';

/**
 * The PvE rewards page's raid part, under Mythic+ (the user, 2026-12-11; Soulseeker e717405):
 * a raid from the picker, expansion → raid (`?raid=the-venomous-abyss`; none: the one in
 * progress), its dates in each region (the catalogue's), its Ahead of the Curve and Cutting
 * Edge, the achievements that award something (the end boss's Mythic title, pets, toys…), and
 * the mounts its bosses drop.
 */
export function RaidRewardsPart({
  raid: asked,
  onPick,
}: {
  raid: string | undefined;
  onPick: (slug: string) => void;
}) {
  const { t } = useI18n();
  const rewards = useQuery({ ...raidRewardsQuery(asked), placeholderData: keepPreviousData });
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const raid = rewards.data?.raid;
  const info = catalogue?.find((r) => r.slug === raid?.slug);
  const dates = mplusRegionDates(info);

  return (
    <RewardsPart
      heading={{ icon: 'nav/bosses', title: t('rewards.part.raids') }}
      controls={
        rewards.data?.raids &&
        raid && (
          <>
            <RaidRewardsPicker raids={rewards.data.raids} value={raid.slug} onPick={onPick} />
            {raid.provisional && <Badge tone="live">{t('rewards.provisionalRaid')}</Badge>}
          </>
        )
      }
      message={rewards.isError ? t(asked ? 'rewards.raidNotFound' : 'rewards.unavailable') : null}
      loading={!raid}
      stale={rewards.isPlaceholderData}
    >
      {raid && (
        <>
          {(dates.length > 0 || raid.feats.length > 0) && (
            <FactsRow>
              {dates.length > 0 && (
                <RewardSection icon="nav/archives" title={t('rewards.dates')}>
                  <DatesTable dates={dates} />
                </RewardSection>
              )}
              {raid.feats.length > 0 && (
                <RewardSection icon="nav/hall-of-fame" title={t('rewards.feats')}>
                  <FeatTable feats={raid.feats} />
                </RewardSection>
              )}
            </FactsRow>
          )}

          <RewardSection icon="nav/cutoffs" title={t('rewards.achievements')}>
            {raid.achievements.length ? (
              <AchievementTable achievements={raid.achievements} />
            ) : (
              <Empty>{t('rewards.noRaidAchievements')}</Empty>
            )}
          </RewardSection>

          <RewardSection icon="nav/mounts" title={t('rewards.mounts')}>
            {raid.mounts.length ? (
              <RewardGrid>
                {raid.mounts.map((drop) => (
                  <RaidMountCard key={drop.item.id} drop={drop} raid={info} />
                ))}
              </RewardGrid>
            ) : (
              <Empty>{t('rewards.noRaidMounts')}</Empty>
            )}
          </RewardSection>
        </>
      )}
    </RewardsPart>
  );
}
