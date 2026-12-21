import { useId, type ReactNode } from 'react';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { iconUrl } from '@/lib/assets/assets';
import styles from './HomeSection.module.css';

/**
 * A titled part of a mode's home (the user, 2026-11-29: the PvE home's Mythic+ widgets, set
 * apart from the raid ones to come): the content's game-mode art and name over a rule, then
 * its widgets.
 */
export function HomeSection({
  art,
  title,
  children,
}: {
  /** The menu's art for it (`icons/game-modes/`), drawn as given */
  art: string;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  const src = iconUrl(art);
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.title}>
        {src && <GameIcon src={src} label="" shape="round" size="md" />}
        <span>{title}</span>
      </h2>
      {children}
    </section>
  );
}
