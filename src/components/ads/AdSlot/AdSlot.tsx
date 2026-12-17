import { useEffect, useRef } from 'react';
import { config } from '@/config';
import { requestAd } from '@/lib/google/google';
import { cx } from '@/lib/ui/cx';
import styles from './AdSlot.module.css';

/**
 * One AdSense display unit. Its size comes from the parent's box (CSS), not from AdSense:
 * the `<ins>` fills its container's width at the given height class.
 *
 * AdSense is asked to fill the unit only once the unit is visible: a hidden one (a rail on
 * a narrow screen) has no width, and AdSense would fail it for good. React's strict mode
 * runs effects twice, so a unit is asked for at most once (`requested`).
 *
 * Without a publisher or slot id it draws nothing; in development a dashed box shows
 * where the ad would be.
 */
export function AdSlot({ slot, className }: { slot: string | undefined; className?: string }) {
  const ref = useRef<HTMLModElement>(null);
  const requested = useRef(false);
  const client = config.adsenseClientId;

  useEffect(() => {
    const ins = ref.current;
    if (!ins || !client || !slot) return;
    const fill = () => {
      if (requested.current || ins.offsetWidth === 0) return;
      requested.current = true;
      try {
        requestAd();
      } catch {
        // An ad blocker or a failed script: the box stays empty
      }
    };
    fill();
    if (requested.current) return;
    const observer = new ResizeObserver(fill);
    observer.observe(ins);
    return () => observer.disconnect();
  }, [client, slot]);

  if (!client || !slot) {
    return import.meta.env.DEV ? (
      <div className={cx(styles.slot, styles.placeholder, className)} aria-hidden>
        Ad
      </div>
    ) : null;
  }

  return (
    <ins
      ref={ref}
      className={cx('adsbygoogle', styles.slot, className)}
      data-ad-client={client}
      data-ad-slot={slot}
    />
  );
}
