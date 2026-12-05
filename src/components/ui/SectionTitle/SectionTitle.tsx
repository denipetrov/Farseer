import type { ReactNode } from 'react';
import { cx } from '@/lib/ui/cx';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import styles from './SectionTitle.module.css';

/**
 * A section's title with its glyph before the name (the user, 2026-12-01: "Season Stats",
 * "Talents", "Gear & Stats"…), the glyph one of the menu's single-colour SVGs (`nav/gear`)
 */
export function SectionTitle({
  icon,
  as: Heading = 'h3',
  className,
  children,
}: {
  /** The glyph's path under icons/, without extension: `nav/gear` */
  icon: string;
  as?: 'h2' | 'h3' | 'h4';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Heading className={cx(styles.title, className)}>
      <span className={styles.glyph}>
        <NavGlyph icon={icon} />
      </span>
      {children}
    </Heading>
  );
}
