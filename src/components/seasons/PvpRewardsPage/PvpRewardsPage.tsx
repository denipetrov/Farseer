import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { pvpSeasonsQuery } from '@/api/pvp';
import { pvpSeasonRewardsQuery } from '@/api/seasonRewards';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { useI18n } from '@/i18n/useI18n';
import {
  PVP_REWARD_REGIONS,
  pvpMounts,
  pvpRegionDates,
  pvpTitles,
  type PvpRewardsSearch,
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
  SetCard,
  TitleName,
} from '../RewardParts/RewardParts';

/**
 * PvP Seasons & Rewards (the user, 2026-12-07): a season from the dropdown (`?season=42`;
 * none: the newest), its dates and titles in each region (`GET /pvp/seasons`), and its
 * Gladiator and Vicious mounts and class sets (`GET /pvp/season-rewards`).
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
  const titles = pvpTitles(list);
  const mounts = season ? pvpMounts(season) : [];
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
                label: `${s.name} · ${s.prefix}`,
                group: s.expansion,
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
          <FactsRow>
            <RewardSection icon="nav/archives" title={t('rewards.dates')}>
              <DatesTable dates={pvpRegionDates(list)} />
            </RewardSection>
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

          <RewardSection icon="nav/leaderboards" title={t('rewards.mounts')}>
            {mounts.length ? (
              <RewardGrid>
                {mounts.map((m) => (
                  <MountCard
                    key={m.mountId}
                    mount={m}
                    label={
                      m === season.gladiatorMount
                        ? (m.achievementName ?? t('rewards.gladiatorMount'))
                        : t('rewards.viciousMount')
                    }
                  />
                ))}
              </RewardGrid>
            ) : (
              <Empty>{t('rewards.noMounts')}</Empty>
            )}
          </RewardSection>

          <RewardSection icon="nav/gear" title={t('rewards.sets')}>
            {season.sets.length ? (
              <RewardGrid>
                {season.sets.map((s) => (
                  <SetCard key={s.transmogSetId} set={s} />
                ))}
              </RewardGrid>
            ) : (
              <Empty>{t('rewards.noSets')}</Empty>
            )}
          </RewardSection>
        </>
      )}
    </RewardsShell>
  );
}
