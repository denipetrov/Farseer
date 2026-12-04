import {
  bossIconUrl,
  bossName,
  raidIconUrl,
  raidName,
  type PveRaidPart,
  type Raid,
} from '@/api/pve';
import { GameIcon } from '@/components/GameIcon';
import { DifficultyIcon } from '@/components/pve/raidParts';
import { SeasonSelect } from '@/components/SeasonSelect';
import { SectionTitle } from '@/components/SectionTitle';
import { UnknownIcon } from '@/components/UnknownIcon';
import { useI18n } from '@/i18n/useI18n';
import type { RaidTier } from '@/lib/raids';
import { relativeTime } from '@/lib/relativeTime';
import { raidDifficultyRows } from '@/lib/wow/pveCharacter';
import styles from './RaidProgression.module.css';

/**
 * Raid Progression (the user's reference, Raider.io's; 2026-12-04): a dropdown of the raid
 * tiers (`raidTiers`, by expansion), then each raid of the tier with its [CE] / [AOTC], a row
 * per difficulty killed on ("7/8 M", the latest kill, all kills) that opens to its bosses.
 * Raider.io and Blizzard give no item level or first kill, so those columns are left out.
 * The view holds the tier: the header shows the same raids.
 */
export function RaidProgression({
  tiers,
  tier,
  part,
  pending,
  failed,
  onTier,
}: {
  tiers: readonly RaidTier[];
  tier: RaidTier | undefined;
  part: PveRaidPart;
  pending: boolean;
  failed: boolean;
  onTier: (key: string) => void;
}) {
  const { t, names } = useI18n();
  return (
    <section className={styles.raids}>
      <header className={styles.head}>
        <SectionTitle icon="nav/bosses">{t('pveChar.raids')}</SectionTitle>
        {tier && (
          <span className={styles.picker}>
            <SeasonSelect
              label={t('pveChar.raidTier')}
              options={tiers.map((x) => ({
                value: x.key,
                label: x.raids.map((r) => raidName(names, r)).join(', '),
                group: t(`expansion.${x.expansionId}` as 'expansion.11'),
              }))}
              value={tier.key}
              onChange={onTier}
            />
          </span>
        )}
      </header>

      {pending ? (
        <div className={styles.skeleton} aria-busy />
      ) : failed ? (
        <p className={styles.note} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : !tier ? (
        <p className={styles.note}>{t('pveChar.raid.none')}</p>
      ) : (
        tier.raids.map((raid, i) => (
          <RaidBlock key={raid.slug} raid={raid} part={part} first={i === 0} />
        ))
      )}
    </section>
  );
}

/** A raid: its name and curve over the column names, then a row per difficulty killed on */
function RaidBlock({ raid, part, first }: { raid: Raid; part: PveRaidPart; first: boolean }) {
  const { t, names, locale } = useI18n();
  const rows = raidDifficultyRows(
    raid.encounters,
    part.raidProgression?.[raid.slug],
    part.raidBosses?.[raid.slug] ?? undefined,
  );
  const curve = part.raidAchievementCurve?.find((c) => c.raid === raid.slug);
  const icon = raidIconUrl(raid);
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(locale.htmlLang, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  return (
    <div className={styles.raid}>
      <div className={styles.raidHead}>
        <h4 className={styles.raidName}>
          {icon ? <GameIcon src={icon} label="" /> : <UnknownIcon label="" />}
          <span className={styles.raidTitle}>
            <span>{raidName(names, raid)}</span>
            {curve?.cutting_edge && (
              <span
                className={styles.curve}
                data-kind="ce"
                title={t('pveChar.ceHint', { date: date(curve.cutting_edge) })}
              >
                [{t('pveChar.ce')}]
              </span>
            )}
            {curve?.aotc && (
              <span
                className={styles.curve}
                data-kind="aotc"
                title={t('pveChar.aotcHint', { date: date(curve.aotc) })}
              >
                [{t('pveChar.aotc')}]
              </span>
            )}
          </span>
        </h4>
        <span className={styles.column}>{t('pveChar.raid.progress')}</span>
        <span className={styles.column} data-col="latest">
          {t('pveChar.raid.latestKill')}
        </span>
        <span className={styles.column}>{t('pveChar.raid.kills')}</span>
      </div>

      {rows.length ? (
        rows.map((row, j) => (
          // The first raid's hardest difficulty open, as on Raider.io
          <details key={row.difficulty} className={styles.difficulty} open={first && j === 0}>
            <summary className={styles.row}>
              <span className={styles.name}>
                <span className={styles.chevron} aria-hidden="true" />
                <DifficultyIcon difficulty={row.difficulty} />
                {t(`difficulty.${row.difficulty}`)}
              </span>
              <span className={styles.cell}>
                <span className={styles.progress}>
                  {row.killed}/{row.total} {t(`difficulty.short.${row.difficulty}`)}
                </span>
              </span>
              <When at={row.lastKillAt} />
              <span className={styles.cell}>{row.kills || '—'}</span>
            </summary>
            <ul className={styles.bosses}>
              {row.bosses.map((b) => {
                const art = bossIconUrl(raid, b.encounter);
                return (
                  <li
                    key={b.encounter.slug}
                    className={styles.row}
                    data-killed={b.kills > 0 || undefined}
                  >
                    <span className={styles.name}>
                      {art ? (
                        <GameIcon src={art} label="" size="sm" />
                      ) : (
                        <UnknownIcon label="" size="sm" />
                      )}
                      <span className={styles.bossName}>{bossName(names, raid, b.encounter)}</span>
                    </span>
                    <When at={b.lastKillAt} />
                    <span className={styles.cell}>{b.kills || '—'}</span>
                  </li>
                );
              })}
            </ul>
          </details>
        ))
      ) : (
        <p className={styles.none}>{t('pveChar.raid.noKills')}</p>
      )}
    </div>
  );
}

/** "6 weeks ago", the date and time on hover; a dash without one */
function When({ at }: { at: string | null }) {
  const { locale } = useI18n();
  if (!at)
    return (
      <span className={styles.cell} data-col="latest">
        —
      </span>
    );
  return (
    <span
      className={styles.cell}
      data-col="latest"
      title={new Date(at).toLocaleString(locale.htmlLang)}
    >
      {relativeTime(at, locale.htmlLang)}
    </span>
  );
}
