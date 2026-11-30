import { tabBar } from '@/components/tabBar';
import styles from './ViewSwitch.module.css';

/**
 * Two or more small tabs choosing how a section is shown (the run widget's gear: Compact /
 * Detailed; talents: Compact / Full tree). Pressed buttons in a labelled group.
 */
export function ViewSwitch<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  /** The group's accessible name ("Talents view") */
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.switch} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={tabBar.tab}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
