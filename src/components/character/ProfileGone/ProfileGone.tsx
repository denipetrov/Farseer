import { Hint } from '@/components/ui/Hint/Hint';
import { useI18n } from '@/i18n/useI18n';
import type { GoneStatus } from '@/lib/pvp/profileStatus';
import { cx } from '@/lib/ui/cx';
import styles from './ProfileGone.module.css';

/**
 * A PvP character Blizzard no longer has a profile for (`profileStatus` missing or
 * unparseable; the user, 2026-12-21): its name greyed out in place of its link, saying why on
 * hover, focus or a tap. Its page would answer "not found", so nothing opens. `className`
 * keeps the caller's name style (size, cut-off); the class colour gives way to grey.
 */
export function ProfileGone({
  status,
  className,
  children,
}: {
  status: GoneStatus;
  className?: string;
  /** The name as shown */
  children: string;
}) {
  const { t } = useI18n();
  return (
    <Hint text={`${children}: ${t(`profile.${status}`)}`} className={cx(className, styles.gone)}>
      {children}
    </Hint>
  );
}
