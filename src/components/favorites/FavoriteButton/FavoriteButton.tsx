import type { MouseEvent } from 'react';
import { useI18n } from '@/i18n/useI18n';
import { MAX_FAVORITES } from '@/lib/favorites/favorites';
import { useFavorites, type FavoriteTarget } from '@/lib/favorites/useFavorites';
import { cx } from '@/lib/ui/cx';
import STAR from '@/assets/icons/nav/favorite.svg?raw';
import styles from './FavoriteButton.module.css';

/**
 * The star before a character's or guild's name (the user, 2026-12-15): a click adds it to
 * the visitor's favorites (localStorage) or takes it out. Its own button, never part of the
 * name's link: the click stops here. With fifty in the list already, a new one cannot be
 * starred (disabled, the reason on hover).
 *
 * The star is `nav/favorite`, drawn inline so its state can fill it (the outline only until
 * starred). Its facets are only shaded in black, so it is no multi-colour icon
 * (`inlineIcons.ts`): imported here, not listed there.
 */
export function FavoriteButton({
  target,
  name,
  className,
}: {
  target: FavoriteTarget;
  /** The character's or guild's name, for the button's label */
  name: string;
  className?: string;
}) {
  const { t } = useI18n();
  const { isFavorite, isFull, toggle } = useFavorites();
  const on = isFavorite(target);
  const full = !on && isFull(target.kind);
  const label = full
    ? t('favorites.full', { max: MAX_FAVORITES })
    : t(on ? 'favorites.remove' : 'favorites.add', { name });
  const onClick = (e: MouseEvent) => {
    // Inside a row or next to a link: the star only stars
    e.preventDefault();
    e.stopPropagation();
    toggle(target);
  };
  return (
    <button
      type="button"
      className={cx(styles.star, className)}
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={full}
      onClick={onClick}
    >
      <span
        aria-hidden
        className={styles.icon}
        // Our own file, bundled at build time: safe to insert as markup
        dangerouslySetInnerHTML={{ __html: STAR }}
      />
    </button>
  );
}
