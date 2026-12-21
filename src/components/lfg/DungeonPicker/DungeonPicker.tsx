import type { MplusDungeon } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import styles from './DungeonPicker.module.css';

/**
 * The season's dungeons to pick from, any number (the user, 2026-12-17): each its icon over
 * its short name (AOF, BV…), as the Mythic+ leaderboard's column titles, the full name on
 * hover. Picked ones framed; with a pick, the rest dimmed, as the icon filters.
 */
export function DungeonPicker({
  dungeons,
  value,
  onChange,
}: {
  dungeons: readonly MplusDungeon[];
  /** The picked dungeons' slugs */
  value: readonly string[];
  onChange: (slugs: string[]) => void;
}) {
  const { name } = useI18n();
  return (
    <span className={styles.tiles}>
      {dungeons.flatMap((d) => {
        if (!d.slug) return [];
        const slug = d.slug;
        const full = name('dungeons', d.id, d.name ?? slug);
        const picked = value.includes(slug);
        return [
          <button
            key={slug}
            type="button"
            className={styles.tile}
            aria-pressed={picked}
            aria-label={full}
            title={full}
            data-dimmed={(value.length > 0 && !picked) || undefined}
            onClick={() => onChange(picked ? value.filter((s) => s !== slug) : [...value, slug])}
          >
            {d.iconUrl && <img src={d.iconUrl} alt="" loading="lazy" draggable={false} />}
            <span className={styles.short} aria-hidden>
              {d.shortName ?? full}
            </span>
          </button>,
        ];
      })}
    </span>
  );
}
