import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { ApiError } from '@/api/errors';
import { gameIconUrl, mplusRunQuery } from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { WidgetFrame } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { partyItemLevel, preciseClock, raiderIoImage, runPace } from '@/lib/pve/mplusRun';
import { iconUrl } from '@/lib/assets/assets';
import { useSite } from '@/lib/site/site';
import { RunRoster } from '@/components/pve/RunRoster/RunRoster';
import header from '@/components/pve/runHeader.module.css';
import styles from './MplusRunWidget.module.css';
import { useDates } from '@/lib/ui/useDates';
import { RollText } from '@/components/ui/RollText/RollText';

const ITEM_LEVEL_ART = iconUrl('info/item-level');
const SCORE_ART = iconUrl('info/tier-set');

/**
 * One Mythic+ run, as a widget (the user's design, 2026-11-30; used by the run page, and
 * meant for other places): `/pve/mplus-run`.
 * - The key: "+24 Altar of Fangs", when and how fast it was cleared, under or over the timer
 *   by how much; the week's affixes and the party's average item level.
 * - The party, a row each: role, the player (spec, name in the class colour, a link to their
 *   Mythic+ page), item level, trinkets, tier pieces, a summary of the class, spec and hero
 *   talents (the important and choice nodes), their season score, and their loadout on
 *   Wowhead's talent calculator (a new tab; as on the PvP boards). A row opens to the player's gear
 *   and every talent of the three trees: the compact gear and talent tree components
 *   (GearLoadout: compact icons, or GearDetailed's paper doll with the player's render). The
 *   talents switch between compact rows and the full trees (TalentLoadout). Each switch
 *   is one choice for the whole party.
 *   Every icon tells what it is on hover.
 */
export function MplusRunWidget({
  runId,
  season,
  permalink = false,
  archived = false,
}: {
  runId: number;
  season?: string;
  /** Inside another page (the runs board's opened row): a link to the run's own page */
  permalink?: boolean;
  /** Opened on the archives' board: its players open no character (the user, 2026-12-15) */
  archived?: boolean;
}) {
  const dates = useDates();
  const site = useSite();
  const { t, locale } = useI18n();
  const run = useQuery({
    ...mplusRunQuery(runId, season),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const data = run.data;

  if (run.isError) {
    const missing = run.error instanceof ApiError && run.error.status === 404;
    return (
      <WidgetFrame size="large" aria-label={t('run.title')}>
        <p className={header.message} role={missing ? undefined : 'alert'}>
          {t(missing ? 'run.missing' : 'widget.unavailable')}
        </p>
      </WidgetFrame>
    );
  }
  if (!data) return <div className={styles.skeleton} aria-busy />;

  const pace = runPace(data.time_remaining_ms, data.keystone_time_ms);
  const ilvl = partyItemLevel(data);
  const num = (n: number, digits = 0) =>
    n.toLocaleString(locale.htmlLang, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const percent = (share: number) =>
    share.toLocaleString(locale.htmlLang, { style: 'percent', maximumFractionDigits: 1 });
  const dungeonArt = raiderIoImage(data.dungeon.icon_url);
  const title = `+${data.mythic_level} ${data.dungeon.name}`;

  return (
    <WidgetFrame size="large" aria-label={title}>
      <header className={header.head}>
        {permalink && (
          <Link
            className={styles.permalink}
            to="/$game/$locale/pve/mythic-plus/run/$runId"
            params={{ ...site, runId: String(runId) }}
            search={{ season }}
          >
            <RollText>{t('run.permalink')}</RollText>
            <span aria-hidden>→</span>
          </Link>
        )}
        <h2 className={header.title}>
          {dungeonArt && <GameIcon src={dungeonArt} label="" />}
          <span>{title}</span>
        </h2>
        <p className={header.summary}>
          {data.completed_at && data.clear_time_ms != null && (
            <span>
              {t('run.cleared', {
                when: dates.ago(data.completed_at),
                // The timer's seconds, never rounded up
                time: preciseClock(data.clear_time_ms).slice(0, 8),
              })}
            </span>
          )}
          {pace && (
            <span className={styles.pace} data-timed={pace.timed || undefined}>
              {t(pace.timed ? 'run.under' : 'run.over', {
                time: preciseClock(pace.diffMs),
                share: pace.share != null ? percent(pace.share) : '–',
              })}
            </span>
          )}
        </p>
        <ul className={header.facts}>
          {data.weekly_modifiers.map((a) => {
            const src = gameIconUrl(a.icon);
            return (
              <li key={a.id} title={a.description}>
                {src && <img loading="lazy" src={src} alt="" draggable={false} />}
                <strong>{a.name}</strong>
                <span>{t('run.affix')}</span>
              </li>
            );
          })}
          {ilvl != null && (
            <li>
              {/* The site's item level art (info/item-level), over the number as the affixes' */}
              {ITEM_LEVEL_ART && (
                <img
                  loading="lazy"
                  className={header.round}
                  src={ITEM_LEVEL_ART}
                  alt=""
                  draggable={false}
                />
              )}
              <strong className={header.bigNumber}>{num(ilvl, 1)}</strong>
              <span>{t('run.partyItemLevel')}</span>
            </li>
          )}
          {data.score != null && (
            <li>
              {/* The site's tier set art (info/tier-set), over the score */}
              {SCORE_ART && (
                <img
                  loading="lazy"
                  className={header.round}
                  src={SCORE_ART}
                  alt=""
                  draggable={false}
                />
              )}
              <strong className={header.bigNumber}>{num(data.score, 1)}</strong>
              <span>{t('run.score')}</span>
            </li>
          )}
        </ul>
      </header>

      <RunRoster roster={data.roster} linked={!archived} />
    </WidgetFrame>
  );
}
