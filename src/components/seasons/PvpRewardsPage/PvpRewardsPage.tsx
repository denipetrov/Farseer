import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { pvpSeasonsQuery } from '@/api/pvp';
import { pvpSeasonRewardsQuery } from '@/api/seasonRewards';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { useI18n } from '@/i18n/useI18n';
import {
  PVP_REWARD_REGIONS,
  pvpRegionDates,
  pvpTitles,
  seasonMounts,
  type PvpRewardsSearch,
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
  TitleName,
} from '../RewardParts/RewardParts';

/**
 * PvP Seasons & Rewards (the user, 2026-12-07): a season from the dropdown (`?season=42`;
 * none: the newest), its dates and titles in each region (`GET /pvp/seasons`), and what its
 * achievements award, with their mounts (`GET /pvp/season-rewards`). The seasons before 27
 * have no label yet, and no dates or cutoffs: their achievements alone.
 */
export function PvpRewardsPage({
  search,
  onSearch,
}: {
  search: PvpRewardsSearch;
  onSearch: (next: PvpRewardsSearch) => void;
}) {
  const { t, locale } = useI18n();
  const rewards = useQuery({
    ...pvpSeasonRewardsQuery(search.season),
    placeholderData: keepPreviousData,
  });
  const seasons = useQuery(pvpSeasonsQuery());
  const season = rewards.data?.season;
  const list = seasons.data?.seasons.find((s) => s.seasonId === season?.seasonId);
  const dates = pvpRegionDates(list);
  const titles = pvpTitles(list);
  const mounts = season ? seasonMounts(season.achievements) : [];
  const number = (n: number) => n.toLocaleString(locale.htmlLang);

  return (
    <RewardsShell
      title={t('rewards.title.pvp')}
      intro={t('rewards.intro.pvp')}
      controls={
        rewards.data?.seasons &&
        season && (
          <>
            <SeasonSelect
              options={rewards.data.seasons.map((s) => ({
                value: s.seasonId,
                label: s.label ?? t('rewards.seasonN', { n: s.seasonId }),
                group: s.expansion ?? t('rewards.earlier'),
              }))}
              value={season.seasonId}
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
          {(dates.length > 0 || titles.length > 0) && (
            <FactsRow>
              {dates.length > 0 && (
                <RewardSection icon="nav/archives" title={t('rewards.dates')}>
                  <DatesTable dates={dates} />
                </RewardSection>
              )}
              {titles.length > 0 && (
                <RewardSection icon="nav/cutoffs" title={t('rewards.titles')}>
                  <RewardTable
                    head={
                      <>
                        <th scope="col">{t('season.reward')}</th>
                        {PVP_REWARD_REGIONS.map((r) => (
                          <th key={r} scope="col" data-num>
                            {r.toUpperCase()}
                          </th>
                        ))}
                      </>
                    }
                  >
                    {titles.map((row) => (
                      <tr key={`${row.bracket}-${row.faction}`}>
                        <th scope="row">
                          <TitleName faction={row.faction}>{row.title}</TitleName>
                        </th>
                        {PVP_REWARD_REGIONS.map((r) => {
                          const rating = row.ratings[r];
                          return (
                            <td key={r} data-num>
                              {rating != null ? number(rating) : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </RewardTable>
                </RewardSection>
              )}
            </FactsRow>
          )}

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

          <RewardSection icon="nav/cutoffs" title={t('rewards.achievements')}>
            {season.achievements.length ? (
              <AchievementTable achievements={season.achievements} />
            ) : (
              <Empty>{t('rewards.noAchievements')}</Empty>
            )}
          </RewardSection>
        </>
      )}
    </RewardsShell>
  );
}
