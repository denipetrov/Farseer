import {
  bossIconUrl,
  bossName,
  raidIconUrl,
  raidName,
  type PveRaidPart,
  type Raid,
} from '@/api/pve';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { DifficultyIcon } from '@/components/pve/raids/raidParts/raidParts';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { useI18n } from '@/i18n/useI18n';
import type { RaidTier } from '@/lib/pve/raids/raids';
import { relativeTime } from '@/lib/ui/relativeTime';
import { raidDifficultyRows } from '@/lib/pve/character/pveCharacter';
import card from '@/components/pve/raidCard.module.css';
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
    <section className={card.raids}>
      <header className={card.head}>
        <SectionTitle icon="nav/bosses">{t('pveChar.raids')}</SectionTitle>
        {tier && (
          <span className={card.picker}>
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
        <p className={card.note} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : !tier ? (
        <p className={card.note}>{t('pveChar.raid.none')}</p>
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
    <div className={card.raid}>
      <div className={card.raidHead}>
        <h4 className={card.raidName}>
          {icon ? <GameIcon src={icon} label="" /> : <UnknownIcon label="" />}
          <span className={card.raidTitle}>
            <span>{raidName(names, raid)}</span>
            {curve?.cutting_edge && (
              <span
                className={card.curve}
                data-kind="ce"
                title={t('pveChar.ceHint', { date: date(curve.cutting_edge) })}
              >
                [{t('pveChar.ce')}]
              </span>
            )}
            {curve?.aotc && (
              <span
                className={card.curve}
                data-kind="aotc"
                title={t('pveChar.aotcHint', { date: date(curve.aotc) })}
              >
                [{t('pveChar.aotc')}]
              </span>
            )}
          </span>
        </h4>
        <span className={card.column}>{t('pveChar.raid.progress')}</span>
        <span className={card.column} data-col="latest">
          {t('pveChar.raid.latestKill')}
        </span>
        <span className={card.column}>{t('pveChar.raid.kills')}</span>
      </div>

      {rows.length ? (
        rows.map((row, j) => (
          // The first raid's hardest difficulty open, as on Raider.io
          <details key={row.difficulty} className={card.difficulty} open={first && j === 0}>
            <summary className={card.row}>
              <span className={card.name}>
                <span className={card.chevron} aria-hidden="true" />
                <DifficultyIcon difficulty={row.difficulty} />
                {t(`difficulty.${row.difficulty}`)}
              </span>
              <span className={card.cell}>
                <span className={card.progress}>
                  {row.killed}/{row.total} {t(`difficulty.short.${row.difficulty}`)}
                </span>
              </span>
              <When at={row.lastKillAt} />
              <span className={card.cell}>{row.kills || '—'}</span>
            </summary>
            <ul className={card.bosses}>
              {row.bosses.map((b) => {
                const art = bossIconUrl(raid, b.encounter);
                return (
                  <li
                    key={b.encounter.slug}
                    className={card.row}
                    data-killed={b.kills > 0 || undefined}
                  >
                    <span className={card.name}>
                      {art ? (
                        <GameIcon src={art} label="" size="sm" />
                      ) : (
                        <UnknownIcon label="" size="sm" />
                      )}
                      <span className={card.bossName}>{bossName(names, raid, b.encounter)}</span>
                    </span>
                    <When at={b.lastKillAt} />
                    <span className={card.cell}>{b.kills || '—'}</span>
                  </li>
                );
              })}
            </ul>
          </details>
        ))
      ) : (
        <p className={card.none}>{t('pveChar.raid.noKills')}</p>
      )}
    </div>
  );
}

/** "6 weeks ago", the date and time on hover; a dash without one */
function When({ at }: { at: string | null }) {
  const { locale } = useI18n();
  if (!at)
    return (
      <span className={card.cell} data-col="latest">
        —
      </span>
    );
  return (
    <span
      className={card.cell}
      data-col="latest"
      title={new Date(at).toLocaleString(locale.htmlLang)}
    >
      {relativeTime(at, locale.htmlLang)}
    </span>
  );
}
