import { useNumber } from '@/lib/ui/useNumber';
import { useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { useI18n } from '@/i18n/useI18n';
import { pageWindow } from '@/lib/ui/pagination';
import { typedPage } from '@/lib/ui/pageInput';
import styles from './Pagination.module.css';

/** A phone's width: fewer pages around the current one, no first/last arrows */
const NARROW = '(max-width: 600px)';
const subscribeNarrow = (onChange: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isNarrow = () => window.matchMedia(NARROW).matches;

interface PaginationProps {
  page: number;
  totalPages: number;
  /** How many there are in all, for "Page 3 of 4,000 · 265,120 players" */
  total: number;
  onChange: (page: number) => void;
  /** What is counted: players (the default), runs (the Mythic+ runs board), guilds, posts (News), listings (LFG) */
  unit?: 'players' | 'runs' | 'guilds' | 'posts' | 'listings';
}

/**
 * Page controls for a long list: first and previous, the pages around the current one
 * (`pageWindow`), next and last, with a summary ("Page 3 of 4,000 · 265,120 players"), and a
 * "Go to page" field for a page far from the current one (Enter, or its arrow button). The
 * arrows are the nav/page-* icons; there is no text to translate on any button. Buttons that
 * would go nowhere are disabled. On a phone (600px and less: the user, 2026-12-15, the last
 * arrow wrapped to a row of its own) one page each side of the current one, and no first and
 * last arrows: the first and last pages are buttons already.
 */
export function Pagination({
  page,
  totalPages,
  total,
  onChange,
  unit = 'players',
}: PaginationProps) {
  const { t } = useI18n();
  const fmt = useNumber();
  const last = Math.max(1, totalPages);
  const inputId = useId();
  const [typed, setTyped] = useState('');
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false);

  // "Go to page": a typed page, kept between 1 and the last; anything else does nothing
  const go = (e: FormEvent) => {
    e.preventDefault();
    const target = typedPage(typed, last);
    if (target == null) return;
    setTyped('');
    if (target !== page) onChange(target);
  };

  const arrow = (target: number, label: string, icon: string, disabled: boolean) => (
    <button
      type="button"
      className={styles.arrow}
      onClick={() => onChange(target)}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <NavGlyph icon={icon} />
    </button>
  );

  return (
    <nav className={styles.pagination} aria-label={t('pagination.aria')}>
      <span className={styles.range}>
        {t(
          unit === 'runs'
            ? 'pagination.summaryRuns'
            : unit === 'guilds'
              ? 'pagination.summaryGuilds'
              : unit === 'posts'
                ? 'pagination.summaryPosts'
                : unit === 'listings'
                  ? 'pagination.summaryListings'
                  : 'pagination.summary',
          {
            page: fmt(page),
            pages: fmt(last),
            total: fmt(total),
          },
        )}
      </span>
      <span className={styles.controls}>
        {!narrow && arrow(1, t('pagination.first'), 'nav/page-first', page <= 1)}
        {arrow(page - 1, t('pagination.prev'), 'nav/page-prev', page <= 1)}
        {pageWindow(page, last, narrow ? 1 : 2).map((item, i) =>
          item === 'gap' ? (
            <span key={`gap-${i}`} className={styles.gap} aria-hidden>
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={styles.page}
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
              aria-label={t('pagination.page', { page: fmt(item) })}
            >
              {fmt(item)}
            </button>
          ),
        )}
        {arrow(page + 1, t('pagination.next'), 'nav/page-next', page >= last)}
        {!narrow && arrow(last, t('pagination.last'), 'nav/page-last', page >= last)}
      </span>
      {last > 1 && (
        <form className={styles.goTo} onSubmit={go}>
          <label htmlFor={inputId}>{t('pagination.goTo')}</label>
          <input
            id={inputId}
            className={styles.input}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder={fmt(page)}
            value={typed}
            // Digits only: anything else never reaches the field
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
          />
          {/* An arrow, not a word: "Go" doesn't translate well (the user, 2026-11-26) */}
          <button
            type="submit"
            className={styles.go}
            aria-label={t('pagination.goTo')}
            title={t('pagination.goTo')}
          >
            <NavGlyph icon="nav/page-next" />
          </button>
        </form>
      )}
    </nav>
  );
}
