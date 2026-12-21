import { Link } from '@tanstack/react-router';
import { useId, useRef, useState } from 'react';
import type { MplusDungeon, MplusDungeonRun } from '@/api/pve';
import { HoverCard } from '@/components/ui/HoverCard/HoverCard';
import { Hint } from '@/components/ui/Hint/Hint';
import { useI18n } from '@/i18n/useI18n';
import { runState, runsBySeasonDungeon } from '@/lib/pve/mythic-plus/mplusBoard';
import { preciseClock, runPace } from '@/lib/pve/mplusRun';
import { useSite } from '@/lib/site/site';
import styles from './DungeonTiles.module.css';

/**
 * The season's dungeons as column titles: each one's icon over its short name (AOF, BV…; the
 * user, 2026-11-28), the full name on hover. Lines up over `DungeonTiles`.
 */
export function DungeonHeads({ dungeons }: { dungeons: readonly MplusDungeon[] }) {
  return (
    <span className={styles.tiles}>
      {dungeons.map((d) => (
        <span key={d.id} className={styles.headTile} title={d.name ?? undefined}>
          {d.iconUrl && <img src={d.iconUrl} alt="" loading="lazy" />}
          <span className={styles.headShort}>{d.shortName ?? d.name ?? '?'}</span>
          <span className="sr-only">{d.name}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * A character's best run in each of the season's dungeons, in the season's order, as a row of
 * 40px tiles (the Mythic+ leaderboard's, and the PvE character page's alts)
 */
export function DungeonTiles({
  dungeons,
  runs,
  season,
}: {
  dungeons: readonly MplusDungeon[];
  runs: readonly MplusDungeonRun[] | undefined;
  /** The runs' season (run ids are per season) */
  season: string | undefined;
}) {
  return (
    <span className={styles.tiles}>
      {runsBySeasonDungeon(dungeons, runs).map((run, i) => (
        <DungeonTile key={dungeons[i]!.id} dungeon={dungeons[i]!} run={run} season={season} />
      ))}
    </span>
  );
}

/**
 * A dungeon's tile: its art with the key level on it (timed bright, depleted muted), or a
 * dash where the character has no run. A run's tile opens the run's page (the user,
 * 2026-11-30), and on hover or focus says "+24 Altar of Fangs", under or over the timer by
 * how much (to the millisecond, and as a share of the timer), and the run's score.
 */
function DungeonTile({
  dungeon,
  run,
  season,
}: {
  dungeon: MplusDungeon;
  run: MplusDungeonRun | null;
  /** The board's season (run ids are per season) */
  season: string | undefined;
}) {
  const { t, locale } = useI18n();
  const site = useSite();
  const anchor = useRef<HTMLAnchorElement>(null);
  const cardId = useId();
  const [open, setOpen] = useState(false);
  const name = dungeon.name ?? dungeon.shortName ?? '';
  if (!run) {
    const label = t('mplus.noRun', { dungeon: name });
    return (
      // Up to eight a row: hover and touch only, the full board is not tabbed through them
      <Hint text={label} className={styles.tile} state="none" tabStop={false}>
        –
      </Hint>
    );
  }
  const state = runState(run);
  const pace = runPace(
    run.timeRemainingMs,
    dungeon.keystoneTimerSeconds ? dungeon.keystoneTimerSeconds * 1000 : null,
  );
  const share = (n: number) =>
    n.toLocaleString(locale.htmlLang, { style: 'percent', maximumFractionDigits: 1 });
  const lines = [
    `+${run.mythicLevel} ${name}`,
    pace
      ? t(pace.timed ? 'mplus.underBy' : 'mplus.overBy', {
          time: preciseClock(pace.diffMs),
          share: pace.share != null ? share(pace.share) : '–',
        })
      : null,
    t('mplus.runScoreLine', {
      score: run.score.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 }),
    }),
  ];
  return (
    <Link
      ref={anchor}
      className={styles.tile}
      data-state={state}
      to="/$game/$locale/pve/mythic-plus/run/$runId"
      params={{ ...site, runId: String(run.keystoneRunId) }}
      search={{ season }}
      aria-label={lines.filter(Boolean).join(' · ')}
      aria-describedby={open ? cardId : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {dungeon.iconUrl && <img src={dungeon.iconUrl} alt="" loading="lazy" draggable={false} />}
      <span className={styles.level} aria-hidden>
        {run.mythicLevel}
      </span>
      {open && (
        <HoverCard anchor={anchor} id={cardId}>
          <span className={styles.runCard}>
            <strong>{lines[0]}</strong>
            {lines[1] && (
              <span className={styles.runPace} data-timed={pace?.timed || undefined}>
                {lines[1]}
              </span>
            )}
            <span>{lines[2]}</span>
          </span>
        </HoverCard>
      )}
    </Link>
  );
}
