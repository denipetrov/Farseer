import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { mplusSeasonsQuery } from '@/api/pve';
import { mplusSeasonRewardsQuery, type MplusReward } from '@/api/seasonRewards';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { useI18n } from '@/i18n/useI18n';
import {
  mplusRegionDates,
  mplusTierScore,
  mplusTopCutoffs,
  type MplusRewardsSearch,
} from '@/lib/seasons/seasonRewards';
import {
  Badge,
  DatesTable,
  Empty,
  FactsRow,
  MountCard,
  RewardGrid,
  RewardSection,
  RewardsShell,
  RewardTable,
  TitleName,
} from '../RewardParts/RewardParts';

/**
 * Mythic+ Seasons & Rewards (the user, 2026-12-07): a season from the dropdown
 * (`?season=season-mn-2`; none: the newest), its dates and top 0.1% cutoff in each region
 * (`GET /pve/mplus-seasons`), and what its achievements awarded, in tier order: the titles
 * and the score each takes, and the mounts (`GET /pve/season-rewards`).
 */
export function MplusRewardsPage({
  search,
  onSearch,
}: {
  search: MplusRewardsSearch;
  onSearch: (next: MplusRewardsSearch) => void;
}) {
  const { t, locale } = useI18n();
  const rewards = useQuery({
    ...mplusSeasonRewardsQuery(search.season),
    placeholderData: keepPreviousData,
  });
  const seasons = useQuery(mplusSeasonsQuery());
  const season = rewards.data?.season;
  const list = seasons.data?.seasons.find((s) => s.slug === season?.slug);
  const top = mplusTopCutoffs(list);
  const mounts = season?.rewards.filter((r) => r.mount) ?? [];
  const number = (n: number) => Math.round(n).toLocaleString(locale.htmlLang);

  /** What a tier asks: its score, or the top 0.1% */
  const requirement = (reward: MplusReward) => {
    if (reward.tier === 'title' || reward.tier === 'champion') return t('rewards.top');
    const score = mplusTierScore(list, reward.tier);
    return score != null ? number(score) : '—';
  };

  /** What it awards: the title, the mount or the item, else Blizzard's own words */
  const award = (reward: MplusReward) =>
    reward.title ? (
      <TitleName>{reward.title}</TitleName>
    ) : reward.mount ? (
      t('rewards.mountNamed', { name: reward.mount.name })
    ) : reward.item ? (
      reward.item.name
    ) : (
      reward.description
    );

  return (
    <RewardsShell
      title={t('rewards.title.pve')}
      intro={t('rewards.intro.pve')}
      controls={
        rewards.data?.seasons &&
        season && (
          <>
            <SeasonSelect
              options={rewards.data.seasons.map((s) => ({
                value: s.slug,
                label: s.name,
                group: s.expansion,
              }))}
              value={season.slug}
              onChange={(v) => onSearch({ season: v })}
            />
            {season.provisional && <Badge tone="live">{t('rewards.provisional')}</Badge>}
          </>
        )
      }
      message={
        rewards.isError ? t(search.season ? 'rewards.notFound' : 'rewards.unavailable') : null
      }
      loading={!season}
      stale={rewards.isPlaceholderData}
    >
      {season && (
        <>
          <FactsRow>
            <RewardSection icon="nav/archives" title={t('rewards.dates')}>
              <DatesTable dates={mplusRegionDates(list)} />
            </RewardSection>
            {top.length > 0 && (
              <RewardSection icon="nav/cutoffs" title={t('rewards.topCutoffs')}>
                <RewardTable
                  head={
                    <>
                      <th scope="col">{t('rewards.region')}</th>
                      <th scope="col" data-num>
                        {t('rewards.top')}
                      </th>
                    </>
                  }
                >
                  {top.map((row) => (
                    <tr key={row.region}>
                      <th scope="row">{t(`region.${row.region}`)}</th>
                      <td data-num>{number(row.score)}</td>
                    </tr>
                  ))}
                </RewardTable>
              </RewardSection>
            )}
          </FactsRow>

          <RewardSection icon="nav/cutoffs" title={t('rewards.achievements')}>
            {season.rewards.length ? (
              <RewardTable
                head={
                  <>
                    <th scope="col">{t('rewards.achievement')}</th>
                    <th scope="col">{t('rewards.award')}</th>
                    <th scope="col" data-num>
                      {t('rewards.requires')}
                    </th>
                  </>
                }
              >
                {season.rewards.map((r) => (
                  <tr key={r.achievementId}>
                    <th scope="row">{r.achievementName}</th>
                    <td>{award(r)}</td>
                    <td data-num>{requirement(r)}</td>
                  </tr>
                ))}
              </RewardTable>
            ) : (
              <Empty>{t('rewards.noAchievements')}</Empty>
            )}
          </RewardSection>

          <RewardSection icon="nav/leaderboards" title={t('rewards.mounts')}>
            {mounts.length ? (
              <RewardGrid>
                {mounts.map((r) => (
                  <MountCard key={r.achievementId} mount={r.mount!} label={r.achievementName} />
                ))}
              </RewardGrid>
            ) : (
              <Empty>{t('rewards.noMounts')}</Empty>
            )}
          </RewardSection>
        </>
      )}
    </RewardsShell>
  );
}
