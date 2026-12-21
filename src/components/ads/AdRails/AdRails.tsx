import type { ReactNode } from 'react';
import { AdSlot } from '@/components/ads/AdSlot/AdSlot';
import styles from './AdRails.module.css';

/**
 * A page between two ad rails, left and right (the home pages). The rails appear only where
 * the content area is wide enough for them beside the full page: 160px skyscrapers on wide
 * screens, 300px ones on very wide screens; below that the page is alone, as without ads.
 * A rail runs the page's height; its ad stays centred in the window below the header
 * while the page scrolls (the user, 2026-12-17).
 *
 * With no slot ids (before AdSense approves the site) the page renders alone, so empty rails
 * never take its width; in development the rails show as placeholders.
 */
export function AdRails({
  left,
  right,
  children,
}: {
  left: string | undefined;
  right: string | undefined;
  children: ReactNode;
}) {
  if (!left && !right && !import.meta.env.DEV) return children;
  return (
    <div className={styles.container}>
      <div className={styles.frame}>
        <aside className={styles.left}>
          <div className={styles.sticky}>
            <AdSlot slot={left} />
          </div>
        </aside>
        <div className={styles.page}>{children}</div>
        <aside className={styles.right}>
          <div className={styles.sticky}>
            <AdSlot slot={right} />
          </div>
        </aside>
      </div>
    </div>
  );
}
