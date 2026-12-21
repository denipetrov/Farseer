import { useNumber } from '@/lib/ui/useNumber';
import { PVP_REGIONS } from '@/lib/wow/regions';
import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { pvpSeasonsQuery } from '@/api/pvp';
import { pvpSeasonRewardsQuery } from '@/api/seasonRewards';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { classTree } from '@/components/widgets/IconFilter/filterTrees';
import type { ClassSlug } from '@/lib/wow/classes';
import { classRender, gearRendersQuery, weaponRenders } from '@/lib/seasons/gearRenders';
import { useI18n } from '@/i18n/useI18n';
import {
  orderPvpAchievements,
  pvpGearByClass,
  pvpGearClasses,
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
  ClassGearCard,
  GearGrid,
  MountCard,
  RewardGrid,
  RewardSection,
  RewardsShell,
  RewardTable,
  TitleName,
  ViciousMountCard,
  WeaponsCard,
  TabardsCard,
} from '../RewardParts/RewardParts';
import { SeasonPicker } from '../SeasonPicker/SeasonPicker';

/**
 * PvP Seasons & Rewards (the user, 2026-12-07): a season from the picker, expansion → season
 * by its name (`?season=42`; none: the newest), its dates and titles in each region (`GET /pvp/seasons`), and what its
 * achievements award, its mounts (the achievements', then the Vicious pair) and its
 * Gladiator and Elite gear and its tabards (`GET /pvp/season-rewards`). The seasons before 27
 * have no dates or cutoffs.
 */
export function PvpRewardsPage({
  search,
  onSearch,
}: {
  search: PvpRewardsSearch;
  onSearch: (next: PvpRewardsSearch) => void;
}) {
  const { t, name } = useI18n();
  const rewards = useQuery({
    ...pvpSeasonRewardsQuery(search.season),
    placeholderData: keepPreviousData,
  });
  const seasons = useQuery(pvpSeasonsQuery());
  // The renders' manifest (R2); none until it arrives, or if it can't be read
  const renders = useQuery(gearRendersQuery()).data;
  const season = rewards.data?.season;
  const list = seasons.data?.seasons.find((s) => s.seasonId === season?.seasonId);
  const dates = pvpRegionDates(list);
  const titles = pvpTitles(list);
  // In rank order, highest first (as the character's PvP experience)
  const achievements = season ? orderPvpAchievements(season.achievements) : [];
  const mounts = seasonMounts(achievements);
  const vicious = season?.viciousMounts ?? [];
  // A card per class (only the picked one's), then the arsenals
  // The classes with a set this season; a picked class without one counts as no pick here
  const gearClasses = season ? pvpGearClasses(season.gear) : new Set<ClassSlug>();
  const pick = search.class && gearClasses.has(search.class) ? search.class : undefined;
  const gear = season ? pvpGearByClass(season.gear, pick) : null;
  const classed = gearClasses.size > 0;
  const hasWeapons = !!gear && gear.weapons.gladiator.length + gear.weapons.elite.length > 0;
  const hasTabards = !!gear && gear.tabards.length > 0;
  const number = useNumber();

  return (
    <RewardsShell
      title={t('rewards.title.pvp')}
      intro={t('rewards.intro.pvp')}
      controls={
        rewards.data?.seasons &&
        season && (
          <>
            <SeasonPicker
              seasons={rewards.data.seasons.map((s) => ({
                id: String(s.seasonId),
                // The first season has no word of its own (plain "Gladiator")
                label: s.label ?? t('rewards.seasonN', { n: s.seasonId }),
                expansionId: s.expansionId,
              }))}
              value={String(season.seasonId)}
              onPick={(id) => onSearch({ ...search, season: Number(id) })}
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
                        {PVP_REGIONS.map((r) => (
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
                        {PVP_REGIONS.map((r) => {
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

          <RewardSection icon="nav/mounts" title={t('rewards.mounts')}>
            {mounts.length || vicious.length ? (
              <RewardGrid>
                {mounts.map((m) => (
                  <MountCard key={m.mount.id} {...m} />
                ))}
                {vicious.map((m) => (
                  <ViciousMountCard key={m.id} mount={m} />
                ))}
              </RewardGrid>
            ) : (
              <Empty>{t('rewards.noMounts')}</Empty>
            )}
          </RewardSection>

          <RewardSection icon="nav/gear" title={t('rewards.gear')}>
            {classed && (
              <IconFilter
                options={classTree(name).map((o) => ({
                  ...o,
                  disabled: !gearClasses.has(o.id as ClassSlug),
                }))}
                value={pick ? [pick] : []}
                levels={[t('filter.class')]}
                label={t('rewards.gearFilter')}
                onChange={([cls]) => onSearch({ ...search, class: cls as ClassSlug | undefined })}
              />
            )}
            {gear && (gear.classes.length > 0 || hasWeapons || hasTabards) ? (
              <GearGrid>
                {gear.classes.map((g) => (
                  <ClassGearCard
                    key={g.cls.slug}
                    gear={g}
                    render={classRender(renders, g.cls.slug, season.seasonId)}
                  />
                ))}
                {hasWeapons && (
                  <WeaponsCard
                    seasonId={season.seasonId}
                    weapons={gear.weapons}
                    renders={weaponRenders(renders, season.seasonId)}
                  />
                )}
                {hasTabards && <TabardsCard tabards={gear.tabards} renders={renders} />}
              </GearGrid>
            ) : (
              <Empty>{t('rewards.noGear')}</Empty>
            )}
          </RewardSection>

          <RewardSection icon="nav/cutoffs" title={t('rewards.achievements')}>
            {achievements.length ? (
              <AchievementTable achievements={achievements} />
            ) : (
              <Empty>{t('rewards.noAchievements')}</Empty>
            )}
          </RewardSection>
        </>
      )}
    </RewardsShell>
  );
}
