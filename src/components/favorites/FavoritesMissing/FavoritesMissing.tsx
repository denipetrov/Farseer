import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import type { FavoriteTarget } from '@/lib/favorites/useFavorites';
import { realmLabel } from '@/lib/wow/regions';
import styles from './FavoritesMissing.module.css';

/**
 * Favorites the answer did not find (on none of this season's boards, or hidden): listed by
 * the name they were starred with, each with its star, so they can be taken off. They stay
 * favorites, and show again once they are back on a board.
 */
export function FavoritesMissing({
  items,
  label,
}: {
  items: readonly FavoriteTarget[];
  /** Why they are missing: "Not on this season's ladders" */
  label: string;
}) {
  const { t } = useI18n();
  if (!items.length) return null;
  return (
    <section className={styles.missing}>
      <h3 className={styles.label}>{label}</h3>
      <ul className={styles.list}>
        {items.map((item) => {
          const ref = item.kind === 'guild' ? item.guild : item.character;
          return (
            <li key={`${item.kind}-${ref.region}-${ref.realm}-${ref.name}`} className={styles.item}>
              <FavoriteButton target={item} name={ref.name} />
              <span className={styles.name}>{ref.name}</span>
              <span className={styles.realm}>
                {realmLabel(ref.realm)} · {regionLabel(t, ref.region)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
