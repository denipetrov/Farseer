import type { ReactNode } from 'react';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import type { FavoriteTarget } from '@/lib/favorites/useFavorites';
import { cx } from '@/lib/ui/cx';
import styles from './FavoriteName.module.css';

/**
 * A character's or guild's name with its favorite star before it, on one line (the user,
 * 2026-12-15): the boards, the alts, the Favorites pages and the character and guild pages.
 * The name (usually its link) is `children`; it may shrink and cut off, the star never does.
 */
export function FavoriteName({
  target,
  name,
  className,
  children,
}: {
  target: FavoriteTarget;
  /** The name as text, for the star's label */
  name: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx(styles.line, className)}>
      <FavoriteButton target={target} name={name} />
      {children}
    </span>
  );
}
