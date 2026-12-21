import type { ReactNode } from 'react';
import { cx } from '@/lib/ui/cx';
import styles from './LfgField.module.css';

/**
 * A form field of the LFG forms: its label above, the control (input, select, textarea, or a
 * group of checkboxes) styled as the site's selects, a hint or the problem under it.
 * `group`: a set of controls (checkboxes) rather than one, so a fieldset with a legend.
 */
export function LfgField({
  label,
  hint,
  error,
  group = false,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  group?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const foot = (
    <>
      {hint && !error && <span className={styles.hint}>{hint}</span>}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </>
  );
  if (group)
    return (
      <fieldset className={cx(styles.field, className)} data-invalid={error ? true : undefined}>
        <legend className={styles.label}>{label}</legend>
        <div className={styles.group}>{children}</div>
        {foot}
      </fieldset>
    );
  return (
    <label className={cx(styles.field, className)} data-invalid={error ? true : undefined}>
      <span className={styles.label}>{label}</span>
      {children}
      {foot}
    </label>
  );
}
