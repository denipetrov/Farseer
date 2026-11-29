import { useId } from 'react';
import { useI18n } from '@/i18n/useI18n';
import styles from './SeasonSelect.module.css';

/** The archives' dropdown of finished seasons, in place of the season's name */
export function SeasonSelect<T extends string | number>({
  options,
  value,
  onChange,
}: {
  /** `disabled`: listed, greyed out and not selectable (no archived data yet) */
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {t('season.label')}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          if (picked) onChange(picked.value);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </>
  );
}
