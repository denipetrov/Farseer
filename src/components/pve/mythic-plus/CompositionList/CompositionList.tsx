import type { CSSProperties } from 'react';
import type { MplusComposition } from '@/api/pve';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { useI18n } from '@/i18n/useI18n';
import { compositionColors } from '@/lib/pve/mythic-plus/mplusCompositions';
import styles from './CompositionList.module.css';

/**
 * The most played parties, chart and table in one: rank, the party's spec icons (tank,
 * healer, then damage dealers, as Soulseeker sorts them), a bar in their class colours as
 * long as the party's share against the most played one, the share, and its runs.
 */
export function CompositionList({
  compositions,
  stale,
}: {
  compositions: readonly MplusComposition[];
  stale?: boolean;
}) {
  const { t, locale } = useI18n();
  // Most played first: the first row's share fills its bar
  const max = compositions[0]?.share || 1;
  const percent = (share: number) =>
    share.toLocaleString(locale.htmlLang, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  return (
    <div className={styles.wrap}>
      <table className={styles.table} data-stale={stale || undefined}>
        <thead>
          <tr>
            <th scope="col" className={styles.colRank}>
              <span aria-hidden>#</span>
              <span className="sr-only">{t('widget.rank')}</span>
            </th>
            <th scope="col" className={styles.colParty}>
              {/* A role's icon over its places: tank, healer, the three damage dealers */}
              <span className={styles.party}>
                <span className={styles.slot}>
                  <RoleIcon role="tank" size="sm" />
                </span>
                <span className={styles.slot}>
                  <RoleIcon role="healer" size="sm" />
                </span>
                <span className={styles.damage}>
                  <RoleIcon role="dps" size="sm" />
                </span>
              </span>
              <span className="sr-only">{t('comp.party')}</span>
            </th>
            <th scope="col" className={styles.thShare}>
              {t('comp.popularity')}
            </th>
            <th scope="col" className={styles.colRuns}>
              {t('comp.runs')}
            </th>
          </tr>
        </thead>
        <tbody>
          {compositions.map((c) => (
            // `rank`: the place among all parties, kept when a filter leaves some out
            <tr key={c.rank} className={styles.row}>
              <td className={styles.colRank}>{c.rank.toLocaleString(locale.htmlLang)}</td>
              <td className={styles.colParty}>
                <span className={styles.party}>
                  {c.members.map((m, slot) => (
                    <span key={slot} className={styles.slot}>
                      {m.specId != null ? (
                        <SpecIcon spec={m.specId} cls={m.classId} />
                      ) : (
                        <UnknownIcon label={t('unknown.spec')} size="sm" />
                      )}
                    </span>
                  ))}
                </span>
              </td>
              <td>
                <span className={styles.shareCell}>
                  {/* --share and --c1…--c5: the row's data, as custom properties */}
                  <span
                    className={styles.track}
                    style={
                      { '--share': c.share / max, ...compositionColors(c.members) } as CSSProperties
                    }
                    aria-hidden
                  >
                    <span className={styles.bar} />
                  </span>
                  <span className={styles.percent}>{percent(c.share)}</span>
                </span>
              </td>
              <td className={styles.colRuns}>{c.count.toLocaleString(locale.htmlLang)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
