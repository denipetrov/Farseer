import { useI18n } from '@/i18n/useI18n';
import { dayPeriods, deviceHour12, from12, parseTime, to12, toTime } from '@/lib/lfg/deviceFormat';
import styles from './TimeInput.module.css';

const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * A time of day on the device's clock (`deviceHour12`: 12 hours with AM/PM, else 24, the
 * fallback): an hour, a minute (in fives) and, on a 12-hour clock, AM/PM. The value is
 * `19:30`, whatever the clock shown.
 */
export function TimeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  const h12 = deviceHour12();
  const { hour, minute } = parseTime(value) ?? { hour: 19, minute: 0 };
  const twelve = to12(hour);
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b);
  const [am, pm] = dayPeriods();

  return (
    <span className={styles.time}>
      <select
        value={h12 ? twelve.hour : hour}
        aria-label={t('lfg.form.hour')}
        onChange={(e) => {
          const h = Number(e.target.value);
          onChange(toTime(h12 ? from12(h, twelve.pm) : h, minute));
        }}
      >
        {(h12 ? [12, ...Array.from({ length: 11 }, (_, i) => i + 1)] : [...Array(24).keys()]).map(
          (h) => (
            <option key={h} value={h}>
              {h12 ? h : pad(h)}
            </option>
          ),
        )}
      </select>
      <span className={styles.colon} aria-hidden>
        :
      </span>
      <select
        value={minute}
        aria-label={t('lfg.form.minute')}
        onChange={(e) => onChange(toTime(hour, Number(e.target.value)))}
      >
        {minutes.map((m) => (
          <option key={m} value={m}>
            {pad(m)}
          </option>
        ))}
      </select>
      {h12 && (
        <select
          value={twelve.pm ? 'pm' : 'am'}
          aria-label={t('lfg.form.dayPeriod')}
          onChange={(e) => onChange(toTime(from12(twelve.hour, e.target.value === 'pm'), minute))}
        >
          <option value="am">{am}</option>
          <option value="pm">{pm}</option>
        </select>
      )}
    </span>
  );
}
