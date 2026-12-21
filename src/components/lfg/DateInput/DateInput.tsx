import { useRef } from 'react';
import { deviceDate } from '@/lib/lfg/deviceFormat';
import styles from './DateInput.module.css';

/**
 * A date, shown in the device's format (`deviceDate`: the browser's own locale, else
 * dd/mm/yyyy) rather than the browser's date field, whose format can't be set. A click opens the
 * browser's calendar (`showPicker` on a date input kept under the button); the value is the
 * date input's `2026-12-18`.
 */
export function DateInput({
  value,
  min,
  onChange,
}: {
  value: string;
  min?: string;
  onChange: (value: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = picker.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      // No showPicker (older browsers): the field takes the focus, its keys still work
      el.focus();
    }
  };
  return (
    <span className={styles.date}>
      <button type="button" className={styles.button} onClick={open}>
        <span>{deviceDate(value) || '—'}</span>
        <span className={styles.chevron} aria-hidden />
      </button>
      <input
        ref={picker}
        type="date"
        className={styles.picker}
        tabIndex={-1}
        aria-hidden
        value={value}
        min={min}
        onChange={(e) => onChange(e.target.value)}
      />
    </span>
  );
}
