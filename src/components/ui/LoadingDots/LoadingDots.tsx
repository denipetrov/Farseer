import { useI18n } from '@/i18n/useI18n';
import styles from './LoadingDots.module.css';

const DOTS = 8;

/**
 * A ring of dots that brighten in turn, and "Loading…" under it (the user, 2026-12-03: the
 * character page and overlay while their data comes). Announced once as a status.
 * `label` replaces the default text.
 */
export function LoadingDots({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className={styles.loading} role="status" aria-busy>
      <span className={styles.ring} aria-hidden="true">
        {Array.from({ length: DOTS }, (_, i) => (
          <span key={i} className={styles.dot} />
        ))}
      </span>
      <span className={styles.label}>{label ?? t('common.loading')}</span>
    </div>
  );
}
