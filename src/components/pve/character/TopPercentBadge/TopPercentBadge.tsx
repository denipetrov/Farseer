import { Hint } from '@/components/ui/Hint/Hint';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import styles from './TopPercentBadge.module.css';

/** The leaderboards' top-percent shields (MplusLeaderboard): gold for 0.1%, silver for 1% */
const ICONS = {
  p999: iconUrl('pve/ranks/zeropointonepercent'),
  p990: iconUrl('pve/ranks/onepercent'),
};

/**
 * A Mythic+ score within its region's top 0.1% or 1% this season (the user, 2026-12-02: the
 * leaderboards' icon, inside the role's card; its text on hover or a tap): "Top 0.1% in
 * Europe: 4,131.6+". The percent is written on the shield.
 */
export function TopPercentBadge({
  topPercent,
  region,
  size = 'md',
}: {
  topPercent: { percent: number; minScore: number };
  region: string;
  /** md: in a score card; sm: in the header, beside the score */
  size?: 'sm' | 'md';
}) {
  const { t, locale } = useI18n();
  const tier = topPercent.percent <= 0.1 ? 'p999' : 'p990';
  const src = ICONS[tier];
  const text = t(tier === 'p999' ? 'mplus.top01' : 'mplus.top1', {
    region: regionLabel(t, region),
    score: topPercent.minScore.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 }),
  });
  if (!src) return null;
  // The percent on the shield (the user, 2026-12-02), as the leaderboard puts the place there
  const percent = `${(tier === 'p999' ? 0.1 : 1).toLocaleString(locale.htmlLang)}%`;
  return (
    <Hint text={text} className={styles.badge} state={size}>
      <img loading="lazy" src={src} alt="" draggable={false} />
      <span className={styles.percent} aria-hidden="true">
        {percent}
      </span>
    </Hint>
  );
}
