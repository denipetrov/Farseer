import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { mplusSeasonsQuery } from '@/api/pve';
import { mplusSeasonRewardsQuery } from '@/api/seasonRewards';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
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
  RewardsShell,
  RewardTable,
} from '../RewardParts/RewardParts';

/**
 * Mythic+ Seasons & Rewards (the user, 2026-12-07): a season from the dropdown
 * (`?season=season-mn-2`; none: the newest), its dates and top 0.1% cutoff in each region
 * (`GET /pve/mplus-seasons`), and what its achievements award, with the score a Keystone
 * tier takes, and the mounts (`GET /pve/season-rewards`).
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
  const top = mplusTopCutoffs(list);
  const mounts = season ? seasonMounts(season.achievements) : [];
  const number = (n: number) => Math.round(n).toLocaleString(locale.htmlLang);
  const score = (name: string) => {
    const n = mplusAchievementScore(list, name);
    return n != null ? number(n) : '—';
  };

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
                label: s.label ?? s.name,
                group: s.expansion ?? t('rewards.earlier'),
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

          <RewardSection icon="nav/leaderboards" title={t('rewards.mounts')}>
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
    </RewardsShell>
  );
}
