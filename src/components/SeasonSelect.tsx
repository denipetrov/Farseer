import { useId } from 'react';
import { useI18n } from '@/i18n/useI18n';
import styles from './SeasonSelect.module.css';

interface Option<T> {
  value: T;
  label: string;
  /** Listed, greyed out and not selectable (no archived data yet) */
  disabled?: boolean;
  /** Options with the same group are listed under it (consecutive ones) */
  group?: string;
}

/**
 * The archives' dropdown of finished seasons, in place of the season's name; also the PvE
 * character's raid tiers (grouped by expansion, `label` naming it)
 */
export function SeasonSelect<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** The select's name for screen readers; "Season" by default */
  label?: string;
}) {
  const { t } = useI18n();
  const id = useId();
  const option = (o: Option<T>) => (
    <option key={o.value} value={o.value} disabled={o.disabled}>
      {o.label}
    </option>
  );
  // Consecutive options of one group: an optgroup each
  const runs: { group: string | undefined; options: Option<T>[] }[] = [];
  for (const o of options) {
    const last = runs.at(-1);
    if (last && last.group === o.group) last.options.push(o);
    else runs.push({ group: o.group, options: [o] });
  }
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label ?? t('season.label')}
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
        {runs.map((run, i) =>
          run.group ? (
            <optgroup key={`${run.group}-${i}`} label={run.group}>
              {run.options.map(option)}
            </optgroup>
          ) : (
            run.options.map(option)
          ),
        )}
      </select>
    </>
  );
}
