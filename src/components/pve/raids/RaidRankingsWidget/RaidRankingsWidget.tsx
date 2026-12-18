import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { raidBoardQuery, raidBossesQuery, raidIconUrl, raidName, type Raid } from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import {
  WidgetFooter,
  WidgetFrame,
  WidgetHeader,
  WidgetTitle,
} from '@/components/widgets/Widget/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import {
  RAID_DIFFICULTIES,
  RAID_REGIONS,
  bossesDefeated,
  type RaidDifficulty,
  type RaidRegion,
} from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { DifficultyIcon, Place, RaidGuild } from '@/components/pve/raids/raidParts/raidParts';
import styles from './RaidRankingsWidget.module.css';

/** Guilds a widget */
const ROWS = 10;

/**
 * A raid's rankings, compact (the user, 2026-11-30): its top ten guilds with their progress
 * ("8/8 M"), in the region and difficulty picked in its two dropdowns (World, and the
 * hardest difficulty with guilds until one is picked: Soulseeker's pick, asked of
 * `/pve/bosses` with one guild a boss). On the PvE home, one a raid of the current
 * expansion. The footer opens the full rankings with the same picks.
 */
export function RaidRankingsWidget({ raid }: { raid: Raid }) {
  const { t, names, locale } = useI18n();
  const site = useSite();
  const regionId = useId();
  const difficultyId = useId();
  const [region, setRegion] = useState<RaidRegion>('world');
  const [chosen, setChosen] = useState<RaidDifficulty>();
  // Until a difficulty is chosen: the hardest with guilds in the region (Soulseeker's pick)
  const auto = useQuery({
    ...raidBossesQuery({ raidSlug: raid.slug, region, top: 1 }),
    enabled: !chosen,
    placeholderData: keepPreviousData,
  });
  const difficulty = chosen ?? (auto.data ? (auto.data.difficulty ?? 'mythic') : undefined);
  const board = useQuery({
    ...raidBoardQuery({ raidSlug: raid.slug, region, difficulty: difficulty ?? 'mythic' }),
    enabled: !!difficulty,
    placeholderData: keepPreviousData,
  });
  const guilds = board.data?.guilds.slice(0, ROWS) ?? [];
  const icon = raidIconUrl(raid);
  const total = raid.encounters.length;
  const short = difficulty ? t(`difficulty.short.${difficulty}`) : '';

  return (
    <WidgetFrame size="small" aria-label={raidName(names, raid)} className={styles.frame}>
      <WidgetHeader className={styles.header}>
        <WidgetTitle className={styles.title}>
          {icon && <GameIcon src={icon} label="" size="sm" />}
          <span>{raidName(names, raid)}</span>
        </WidgetTitle>
      </WidgetHeader>
      {/* The board's region and difficulty, each a dropdown */}
      <div className={styles.controls}>
        {difficulty && <DifficultyIcon difficulty={difficulty} />}
        <label htmlFor={difficultyId} className="sr-only">
          {t('difficulty.label')}
        </label>
        <select
          id={difficultyId}
          className={styles.select}
          value={difficulty ?? 'mythic'}
          onChange={(e) => setChosen(e.target.value as RaidDifficulty)}
        >
          {RAID_DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {t(`difficulty.${d}`)}
            </option>
          ))}
        </select>
        <label htmlFor={regionId} className="sr-only">
          {t('widget.region')}
        </label>
        <select
          id={regionId}
          className={styles.select}
          value={region}
          onChange={(e) => setRegion(e.target.value as RaidRegion)}
        >
          {RAID_REGIONS.map((r) => (
            <option key={r} value={r}>
              {regionLabel(t, r)}
            </option>
          ))}
        </select>
      </div>
      {auto.isError || board.isError ? (
        <p className={styles.message}>{t('widget.unavailable')}</p>
      ) : !board.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : guilds.length === 0 ? (
        <p className={styles.message}>{t('raid.empty')}</p>
      ) : (
        <ol className={styles.list} data-stale={board.isPlaceholderData || undefined}>
          {guilds.map((g) => {
            const killed = bossesDefeated(raid.encounters, g.encountersDefeated);
            return (
              <li key={`${g.rank}-${g.guild.id}`} className={styles.row}>
                <span className={styles.rank}>
                  {g.rank <= 3 && killed > 0 ? (
                    <Place place={g.rank} size="sm" />
                  ) : (
                    g.rank.toLocaleString(locale.htmlLang)
                  )}
                </span>
                <RaidGuild guild={g.guild} colored />
                <span className={styles.progress} data-full={killed === total || undefined}>
                  {`${killed}/${total} ${short}`}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <WidgetFooter>
        <span className={styles.fullLink}>
          <Link
            to="/$game/$locale/pve/raids/$raid/bosses"
            params={{ ...site, raid: raid.slug }}
            search={{ region: region === 'world' ? undefined : region, difficulty: chosen }}
          >
            {t('raid.viewFull')}
            <span aria-hidden>→</span>
          </Link>
        </span>
      </WidgetFooter>
    </WidgetFrame>
  );
}

/**
 * The raid rankings side by side (the user, 2026-11-30): three a row where they fit, else two,
 * else one; a last row's widgets share its whole width (two halves, or one full). A flex
 * row, not the widget grid: its items grow into what is left.
 */
export function RaidRankingsGroup({ raids }: { raids: readonly Raid[] }) {
  return (
    <div className={styles.group}>
      {raids.map((raid) => (
        <RaidRankingsWidget key={raid.slug} raid={raid} />
      ))}
    </div>
  );
}
