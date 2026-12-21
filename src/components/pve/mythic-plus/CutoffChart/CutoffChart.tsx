import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { HoverCard } from '@/components/ui/HoverCard/HoverCard';
import { useI18n } from '@/i18n/useI18n';
import { spreadLabels } from '@/lib/stats/fotm';
import { scoreAxis, type CutoffDay } from '@/lib/pve/mythic-plus/mplusCutoffs';
import styles from './CutoffChart.module.css';

const HEIGHT = 360;
const PAD = { top: 12, right: 72, bottom: 28, left: 52 };
/** The line colours there are (data-step); a further percentile wears the last */
const STEPS = 6;
/** Between two end labels */
const LABEL_GAP = 15;

/**
 * The cutoffs over the season: a line a percentile (one hue, the highest the lightest),
 * labelled at its end and keyed in the legend under the chart (the user, 2026-11-29), the
 * score axis not from zero. Hover gives the day's scores.
 */
export function CutoffChart({
  history,
  percentiles,
  shown,
  label,
}: {
  history: readonly CutoffDay[];
  /** Every percentile there is, best first */
  percentiles: readonly number[];
  /** The ones drawn, in any order */
  shown: readonly number[];
  /** A percentile's name: "Top 0.1%" */
  label: (percentile: number) => string;
}) {
  const { t, locale } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const cardId = useId();
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lines = percentiles.filter((p) => shown.includes(p));
  const step = (p: number) => Math.min(percentiles.indexOf(p), STEPS - 1);
  const scores = history.flatMap((d) => lines.flatMap((p) => d.scores[p] ?? []));
  const { from, to, ticks } = scoreAxis(
    scores.length ? Math.min(...scores) : 0,
    scores.length ? Math.max(...scores) : 1,
  );
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const days = history.at(-1)?.day ?? 0;
  const x = (day: number) => PAD.left + (days ? (day * plotW) / days : plotW / 2);
  const y = (score: number) => PAD.top + plotH - ((score - from) / (to - from)) * plotH;

  const date = (iso: string, style: 'short' | 'long') =>
    new Intl.DateTimeFormat(locale.htmlLang, {
      timeZone: 'UTC',
      ...(style === 'short' ? { month: 'short', day: 'numeric' } : { dateStyle: 'medium' }),
    }).format(new Date(`${iso}T00:00:00Z`));
  const num = (n: number) => n.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 });

  // A day label every ~80px
  const every = Math.max(1, Math.ceil(history.length / Math.max(1, Math.floor(plotW / 80))));

  // Each line's end label, spread so close scores stay readable
  const ends = lines.map((p) => {
    const last = [...history].reverse().find((d) => d.scores[p] != null);
    return last ? y(last.scores[p]!) : PAD.top + plotH;
  });
  const endY = spreadLabels(ends, LABEL_GAP, PAD.top + plotH);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    if (px < PAD.left - 8 || px > PAD.left + plotW + 8 || !history.length) return;
    const day = ((px - PAD.left) / (plotW || 1)) * days;
    // The day nearest the pointer
    let best = 0;
    history.forEach((d, i) => {
      if (Math.abs(d.day - day) < Math.abs(history[best]!.day - day)) best = i;
    });
    setHover(best);
  };
  const at = hover == null ? null : history[hover];

  return (
    <div ref={box} className={styles.chart}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          className={styles.svg}
          role="img"
          aria-label={t('cut.chartTitle')}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v} className={styles.tick}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={y(v)} y2={y(v)} />
              <text x={PAD.left - 8} y={y(v)} dy="0.35em" textAnchor="end">
                {num(v)}
              </text>
            </g>
          ))}
          {history.map((d, i) =>
            i % every === 0 ? (
              <text
                key={d.date}
                className={styles.day}
                x={x(d.day)}
                y={HEIGHT - 8}
                textAnchor={i === 0 ? 'start' : 'middle'}
              >
                {date(d.date, 'short')}
              </text>
            ) : null,
          )}
          {at && (
            <line
              className={styles.crosshair}
              x1={x(at.day)}
              x2={x(at.day)}
              y1={PAD.top}
              y2={PAD.top + plotH}
            />
          )}
          {lines.map((p, i) => (
            <g key={p} className={styles.series} data-step={step(p)}>
              <path
                d={history
                  .filter((d) => d.scores[p] != null)
                  .map(
                    (d, j) =>
                      `${j ? 'L' : 'M'}${x(d.day).toFixed(1)} ${y(d.scores[p]!).toFixed(1)}`,
                  )
                  .join('')}
              />
              {at?.scores[p] != null && <circle cx={x(at.day)} cy={y(at.scores[p])} r={4} />}
              {/* The end label: a short stroke in the line's colour, the name in text ink */}
              <line
                className={styles.key}
                x1={PAD.left + plotW + 4}
                x2={PAD.left + plotW + 14}
                y1={endY[i]}
                y2={endY[i]}
              />
              <text className={styles.endText} x={PAD.left + plotW + 18} y={endY[i]} dy="0.35em">
                {label(p)}
              </text>
            </g>
          ))}
        </svg>
      )}
      {/* Which colour is which cutoff */}
      <ul className={styles.legend}>
        {lines.map((p) => (
          <li key={p} data-step={step(p)}>
            <span className={styles.cardKey} />
            {label(p)}
          </li>
        ))}
      </ul>
      {at && (
        <>
          {/* --x, --y: where the card hangs, from the pointer */}
          <span
            ref={anchor}
            className={styles.anchor}
            style={{ '--x': `${x(at.day)}px`, '--y': `${PAD.top}px` } as CSSProperties}
          />
          <HoverCard anchor={anchor} id={cardId}>
            <span className={styles.cardDate}>{date(at.date, 'long')}</span>
            <ul className={styles.cardList}>
              {lines.map((p) => (
                <li key={p} data-step={step(p)}>
                  <span className={styles.cardKey} />
                  <span>{label(p)}</span>
                  <strong>{at.scores[p] != null ? num(at.scores[p]) : '–'}</strong>
                </li>
              ))}
            </ul>
          </HoverCard>
        </>
      )}
    </div>
  );
}
