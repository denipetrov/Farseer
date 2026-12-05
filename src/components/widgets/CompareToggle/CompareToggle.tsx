import { useContext } from 'react';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { useI18n } from '@/i18n/useI18n';
import { formatCompareRef, type CompareRef } from '@/lib/compare/compare';
import { ComparePicksContext } from './comparePicks';
import styles from './CompareToggle.module.css';

/** The Compare column's title: its glyph, its name on hover and for screen readers */
export function CompareHeading() {
  const { t } = useI18n();
  return (
    <span className={styles.head} title={t('widget.compare')}>
      <NavGlyph icon="nav/compare" />
      <span className="sr-only">{t('widget.compare')}</span>
    </span>
  );
}

/**
 * Marks a player for the character comparison: pressed while it waits for a second (its note
 * on hover). Nothing outside a board's ComparePicksContext.
 */
export function CompareToggle({ who }: { who: CompareRef }) {
  const { t } = useI18n();
  const marks = useContext(ComparePicksContext);
  if (!marks) return null;
  const picked = marks.picked.some((p) => formatCompareRef(p) === formatCompareRef(who));
  const label = t(picked ? 'widget.compareRemove' : 'widget.compareAdd', { name: who.name });
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={picked}
      aria-label={label}
      title={picked ? t('widget.comparePickOther', { name: who.name }) : label}
      onClick={() => marks.toggle(who)}
    >
      <NavGlyph icon="nav/compare" />
    </button>
  );
}
