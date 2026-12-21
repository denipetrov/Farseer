import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { mplusSeasonQuery, mplusSeasonsQuery } from '@/api/pve';
import { mplusSeasonRewardsQuery } from '@/api/seasonRewards';
import { useI18n } from '@/i18n/useI18n';
import {
  mplusAchievementScore,
  mplusRegionDates,
  mplusTopCutoffs,
  seasonMounts,
  type MplusRewardsSearch,
} from '@/lib/seasons/seasonRewards';
import {
  AchievementTable,
  Badge,
  DatesTable,
  Empty,
  FactsRow,
  MountCard,
  RewardGrid,
  RewardSection,
  RewardsPart,
  RewardsShell,
  RewardTable,
} from '../RewardParts/RewardParts';
import { RaidRewardsPart } from '../RaidRewardsPart/RaidRewardsPart';
import { SeasonPicker } from '../SeasonPicker/SeasonPicker';

/**
 * Mythic+ Seasons & Rewards (the user, 2026-12-07): a season from the picker, expansion →
 * season (`?season=season-mn-2`; none: the newest), its dates and top 0.1% cutoff in each region
 * (`GET /pve/mplus-seasons`), and what its achievements award, with the score a Keystone
 * tier takes, and the mounts (`GET /pve/season-rewards`). Under it, the raids' part (the user,
 * 2026-12-11: `RaidRewardsPart`, `?raid=`), each part with its own picker.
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
  const dates = mplusRegionDates(list);
  const details = useQuery(mplusSeasonQuery(season?.slug)).data;
  const top = mplusTopCutoffs(details);
  const mounts = season ? seasonMounts(season.achievements) : [];
  const number = (n: number) => Math.round(n).toLocaleString(locale.htmlLang);
  const score = (name: string) => {
    const n = mplusAchievementScore(details, name);
    return n != null ? number(n) : '—';
  };

  return (
    <RewardsShell
      title={t('rewards.title.pve')}
      intro={t('rewards.intro.pve')}
      parts={
        <>
          <RewardsPart
            heading={{ icon: 'nav/mplus-runs', title: t('rewards.part.mplus') }}
            controls={
              rewards.data?.seasons &&
              season && (
                <>
                  <SeasonPicker
                    seasons={rewards.data.seasons.map((s) => ({
                      id: s.slug,
                      label: s.label ?? s.name,
                      expansionId: s.expansionId,
                    }))}
                    value={season.slug}
                    onPick={(id) => onSearch({ ...search, season: id })}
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
                {(dates.length > 0 || top.length > 0) && (
                  <FactsRow>
                    {dates.length > 0 && (
                      <RewardSection icon="nav/archives" title={t('rewards.dates')}>
                        <DatesTable dates={dates} />
                      </RewardSection>
                    )}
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
                )}

                <RewardSection icon="nav/cutoffs" title={t('rewards.achievements')}>
                  {season.achievements.length ? (
                    <AchievementTable
                      achievements={season.achievements}
                      extra={{ head: t('rewards.requires'), cell: (a) => score(a.name) }}
                    />
                  ) : (
                    <Empty>{t('rewards.noAchievements')}</Empty>
                  )}
                </RewardSection>

                <RewardSection icon="nav/mounts" title={t('rewards.mounts')}>
                  {mounts.length ? (
                    <RewardGrid>
                      {mounts.map((m) => (
                        <MountCard key={m.mount.id} {...m} />
                      ))}
                    </RewardGrid>
                  ) : (
                    <Empty>{t('rewards.noMounts')}</Empty>
                  )}
                </RewardSection>
              </>
            )}
          </RewardsPart>
          <RaidRewardsPart
            raid={search.raid}
            onPick={(slug) => onSearch({ ...search, raid: slug })}
          />
        </>
      }
    />
  );
}
