import type { RepresentedSpec } from '@/api/pvp';
import { SpecBarChart } from '@/components/widgets/SpecBarChart/SpecBarChart';
import { useI18n } from '@/i18n/useI18n';
import { shownSpecs } from '@/lib/stats/representation';
import { useSite } from '@/lib/site/site';
import styles from './GuildSpecChart.module.css';

/**
 * A guild group's spec representation (SpecBarChart): the roster's members (the user,
 * 2026-12-04, as Raider.io's class bars) or a boss kill's players (2026-12-04). Titled with
 * the characters counted; each bar opens the spec's Mythic+ board. Nothing without a spec.
 */
export function GuildSpecChart({
  specs,
  count,
  inset,
}: {
  specs: readonly RepresentedSpec[];
  count: number;
  /** Inside a card (a kill's): kept off its edges */
  inset?: boolean;
}) {
  const { t, locale } = useI18n();
  const site = useSite();
  const shown = shownSpecs(specs, 'all');
  if (!shown.length) return null;
  return (
    <section
      className={styles.chart}
      data-inset={inset || undefined}
      aria-label={t('nav.representation')}
    >
      <h3 className={styles.chartTitle}>
        {t('nav.representation')}
        <span className={styles.chartMeta}>
          {t('guild.characters', { count: count.toLocaleString(locale.htmlLang) })}
        </span>
      </h3>
      <SpecBarChart
        specs={shown}
        classified={shown.reduce((n, s) => n + s.entry.count, 0)}
        linkFor={(sp) => ({
          to: '/$game/$locale/pve/mythic-plus/characters',
          params: site,
          search: { class: sp.classSlug, spec: sp.slug },
        })}
      />
    </section>
  );
}
