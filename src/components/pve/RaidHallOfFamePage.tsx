import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import {
  bossIconUrl,
  bossName,
  raidBoardQuery,
  raidBossesQuery,
  raidIconUrl,
  raidName,
  raidsQuery,
  type PveGuildRef,
  type Raid,
} from '@/api/pve';
import { GameIcon } from '@/components/GameIcon';
import { GuildLine } from '@/components/GuildLine';
import { Page, PageTitle } from '@/components/Page';
import { tabBar } from '@/components/tabBar';
import { UnknownIcon } from '@/components/UnknownIcon';
import { IconFilter } from '@/components/widgets/IconFilter';
import { raidTree } from '@/components/widgets/filterTrees';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets';
import {
  PODIUM,
  RAID_DIFFICULTIES,
  RAID_REGIONS,
  bossesDefeated,
  firstKills,
  type RaidDifficulty,
  type RaidSearch,
} from '@/lib/raids';
import { useSite } from '@/lib/site';
import styles from './RaidHallOfFamePage.module.css';

/**
 * Raids → a raid → Hall of Fame (the user's example, 2026-11-29), for a region and a
 * difficulty, both in the URL:
 * - the raid's three leading guilds (`/pve/raid`), each with its bosses defeated;
 * - every boss in the raid's order with the first three guilds to kill it and when
 *   (`/pve/bosses?top=3`); a place nobody has taken says TBA.
 * Above them, the expansion → raid filter (the user, 2026-11-29): an expansion opens its
 * raids, a raid opens its Hall of Fame in the same region and difficulty.
 * Without a difficulty in the URL, the hardest one any boss has guilds on (Soulseeker
 * picks it), and the leaders follow it.
 */
export function RaidHallOfFamePage({ raid, search }: { raid: Raid; search: RaidSearch }) {
  const { t, names, locale } = useI18n();
  const site = useSite();
  const navigate = useNavigate();
  const region = search.region ?? 'world';
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const tree = useMemo(() => raidTree(catalogue ?? [], names, t), [catalogue, names, t]);
  // The expansion whose raids are open: this raid's, until another is clicked on this page
  const [opened, setOpened] = useState<{ raid: string; expansion: string }>();
  const expansion = opened?.raid === raid.slug ? opened.expansion : String(raid.expansionId);
  const pick = ([id, slug]: string[]) => {
    // A raid: its page. Picked again (no slug) or an expansion alone: only the open row
    if (slug && slug !== raid.slug) {
      void navigate({
        to: '/$game/$locale/pve/raids/$raid/hall-of-fame',
        params: { ...site, raid: slug },
        search,
      });
      return;
    }
    setOpened({ raid: raid.slug, expansion: id ?? String(raid.expansionId) });
  };
  const bosses = useQuery({
    ...raidBossesQuery({ raidSlug: raid.slug, region, difficulty: search.difficulty, top: 3 }),
    placeholderData: keepPreviousData,
  });
  const difficulty = search.difficulty ?? bosses.data?.difficulty ?? undefined;
  const board = useQuery({
    ...raidBoardQuery({ raidSlug: raid.slug, region, difficulty: difficulty ?? 'mythic' }),
    // Waits for the difficulty the bosses answered at, so both speak of one
    enabled: !!search.difficulty || !!bosses.data,
    placeholderData: keepPreviousData,
  });
  const icon = raidIconUrl(raid);
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale.htmlLang, { dateStyle: 'medium' }).format(new Date(iso));
  const dateTime = (iso: string) =>
    new Intl.DateTimeFormat(locale.htmlLang, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(iso),
    );

  const to = (next: RaidSearch) => ({
    to: '/$game/$locale/pve/raids/$raid/hall-of-fame' as const,
    params: { ...site, raid: raid.slug },
    search: { region: search.region, difficulty: search.difficulty, ...next },
    // A key left out must be absent from the URL too, or its tab is marked current
    activeOptions: { explicitUndefined: true },
  });

  const byBoss = new Map((bosses.data?.bosses ?? []).map((b) => [b.bossSlug, b.bossRankings]));
  const leaders = board.data?.guilds ?? [];
  const meta = [regionLabel(t, region), difficulty && t(`difficulty.${difficulty}`)]
    .filter(Boolean)
    .join(' · ');

  return (
    <Page className={styles.page}>
      <PageTitle className={styles.title}>
        {icon && <GameIcon src={icon} label="" />}
        <span>{`${t('nav.hallOfFame')} · ${raidName(names, raid)}`}</span>
      </PageTitle>

      <IconFilter
        options={tree}
        value={expansion === String(raid.expansionId) ? [expansion, raid.slug] : [expansion]}
        levels={[t('filter.expansion'), t('filter.raid')]}
        label={t('filter.raids')}
        clearable={false}
        onChange={pick}
      />

      <div className={tabBar.bar} data-dense>
        <nav className={tabBar.group} aria-label={t('widget.region')}>
          {RAID_REGIONS.map((r) => (
            <Link
              key={r}
              className={tabBar.tab}
              {...to({ region: r === 'world' ? undefined : r })}
              aria-current={r === region ? 'page' : undefined}
            >
              {regionLabel(t, r)}
            </Link>
          ))}
        </nav>
        <nav className={tabBar.group} aria-label={t('difficulty.label')}>
          {RAID_DIFFICULTIES.map((d) => (
            <Link
              key={d}
              className={tabBar.tab}
              {...to({ difficulty: d })}
              aria-current={d === difficulty ? 'page' : undefined}
            >
              {/* The difficulty's art (icons/difficulty), beside its name */}
              <DifficultyIcon difficulty={d} />
              <span>{t(`difficulty.${d}`)}</span>
            </Link>
          ))}
        </nav>
      </div>

      <WidgetFrame size="large" aria-label={t('hof.leaders')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('hof.leaders')}</WidgetTitle>
          <span className={styles.meta}>{meta}</span>
        </WidgetHeader>
        {board.isError ? (
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        ) : !board.data ? (
          <div className={styles.skeleton} aria-busy />
        ) : (
          <ol className={styles.podium} data-stale={board.isPlaceholderData || undefined}>
            {PODIUM.map((place) => {
              const entry = leaders[place - 1];
              return (
                <li key={place} className={styles.leader}>
                  <Place place={place} />
                  {entry ? (
                    <>
                      <Guild guild={entry.guild} size="md" />
                      <span className={styles.progress}>
                        {t('hof.progress', {
                          done: bossesDefeated(raid.encounters, entry.encountersDefeated),
                          total: raid.encounters.length,
                        })}
                      </span>
                    </>
                  ) : (
                    <span className={styles.tba}>{t('hof.tba')}</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </WidgetFrame>

      <WidgetFrame size="large" aria-label={t('hof.bosses')}>
        <WidgetHeader className={styles.header}>
          <WidgetTitle className={styles.sectionTitle}>{t('hof.bosses')}</WidgetTitle>
          <span className={styles.meta}>{meta}</span>
        </WidgetHeader>
        {bosses.isError ? (
          <p className={styles.message} role="alert">
            {t('widget.unavailable')}
          </p>
        ) : !bosses.data ? (
          <div className={styles.skeleton} aria-busy />
        ) : (
          <ul className={styles.bosses} data-stale={bosses.isPlaceholderData || undefined}>
            {raid.encounters.map((boss) => {
              const art = bossIconUrl(raid, boss);
              const label = bossName(names, raid, boss);
              return (
                <li key={boss.slug} className={styles.boss}>
                  <h2 className={styles.bossName}>
                    {/* The boss's rankings, in the same region and difficulty */}
                    <Link
                      className={styles.bossLink}
                      to="/$game/$locale/pve/raids/$raid/bosses/$boss"
                      params={{ ...site, raid: raid.slug, boss: boss.slug }}
                      search={search}
                    >
                      {art ? <GameIcon src={art} label="" size="md" /> : <UnknownIcon label="" />}
                      <span>{label}</span>
                    </Link>
                  </h2>
                  <ol className={styles.kills}>
                    {firstKills(byBoss.get(boss.slug)).map((kill, i) => (
                      <li key={i} className={styles.kill}>
                        <Place place={i + 1} />
                        {kill ? (
                          <span className={styles.killer}>
                            <Guild guild={kill.guild} />
                            <time
                              className={styles.date}
                              dateTime={kill.firstDefeated!}
                              title={dateTime(kill.firstDefeated!)}
                            >
                              {date(kill.firstDefeated!)}
                            </time>
                          </span>
                        ) : (
                          <span className={styles.tba}>{t('hof.tba')}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        )}
      </WidgetFrame>
    </Page>
  );
}

function DifficultyIcon({ difficulty }: { difficulty: RaidDifficulty }) {
  const src = iconUrl(`difficulty/${difficulty}`);
  return src ? <img className={styles.difficulty} src={src} alt="" draggable={false} /> : null;
}

/** A place's badge (`places/place-1…3`, its number drawn in), as given */
function Place({ place }: { place: number }) {
  const { t } = useI18n();
  const src = iconUrl(`places/place-${place}`);
  const label = t('hof.place', { place });
  return src ? (
    <img className={styles.place} src={src} alt={label} draggable={false} />
  ) : (
    <span className={styles.place}>{place}</span>
  );
}

/** A guild as everywhere (logo, name, realm, faction), linking to its page when known */
function Guild({ guild, size }: { guild: PveGuildRef; size?: 'sm' | 'md' }) {
  const { t } = useI18n();
  const site = useSite();
  const line = (
    <GuildLine
      name={guild.name ?? t('hof.unknownGuild')}
      realm={guild.realm ?? guild.realmSlug ?? ''}
      region={guild.region ?? ''}
      logo={guild.logo}
      faction={guild.faction}
      size={size}
    />
  );
  if (!guild.name || !guild.realmSlug || !guild.region) return line;
  return (
    <Link
      className={styles.guildLink}
      to="/$game/$locale/pve/guild/$region/$realm/$name"
      params={{ ...site, region: guild.region, realm: guild.realmSlug, name: guild.name }}
    >
      {line}
    </Link>
  );
}
