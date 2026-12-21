import { useI18n } from '@/i18n/useI18n';
import styles from './SeasonSelect.module.css';
import { Dropdown } from '@/components/ui/Dropdown/Dropdown';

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
  return (
    <Dropdown
      className={styles.select}
      label={label ?? t('season.label')}
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}
