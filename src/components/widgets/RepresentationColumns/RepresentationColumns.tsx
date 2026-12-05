import { Link, type LinkOptions } from '@tanstack/react-router';
import type { CSSProperties } from 'react';
import type { RepresentedSpec } from '@/api/pvp';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';
import type { RepresentationColumn, representationColumns } from '@/lib/stats/representation';
import { classColorKey } from '@/lib/wow/classes';
import { classOfSpec, type Spec } from '@/lib/wow/specs';
import styles from './RepresentationColumns.module.css';

const COLUMN_LABEL: Record<RepresentationColumn, MessageKey> = {
  melee: 'tier.role.melee',
  ranged: 'tier.role.ranged',
  healer: 'tier.role.healer',
  tank: 'tier.role.tank',
};

/** The columns' stacks: Tanks sit under Healers, as in the user's example */
const STACKS: readonly (readonly RepresentationColumn[])[] = [
  ['melee'],
  ['ranged'],
  ['healer', 'tank'],
];

/**
 * The spec representation's columns (PvP, and Mythic+: the user, 2026-11-28): Melee,
 * Ranged, Healers, and Tanks under Healers; each spec's count, its share of the column and
 * a bar against the column's most, a link (`linkFor`: its ladder, or its Mythic+ board),
 * and under it its hero talent split when the data has one (PvP).
 */
export function RepresentationColumns({
  columns,
  linkFor,
  countKey = 'rep.playersCount',
}: {
  columns: ReturnType<typeof representationColumns>;
  linkFor: (sp: Spec) => LinkOptions;
  /** A column's total: "{count} players" (PvP), "{count} picks" (Mythic+ roster slots) */
  countKey?: MessageKey;
}) {
  const { t, name, locale } = useI18n();
  const num = (n: number) => n.toLocaleString(locale.htmlLang);
  const pct = (n: number) =>
    n.toLocaleString(locale.htmlLang, { style: 'percent', maximumFractionDigits: 2 });
  return (
    <div className={styles.columns}>
      {STACKS.map((stack) => {
        const cols = columns.filter((c) => stack.includes(c.column));
        return cols.length ? (
          <div key={stack[0]} className={styles.stack}>
            {cols.map((col) => {
              const most = col.rows[0]?.entry.count ?? 0;
              return (
                <section key={col.column} className={styles.column}>
                  <header className={styles.columnHeader}>
                    <h2>
                      <ColumnRoleIcon column={col.column} />
                      {t(COLUMN_LABEL[col.column])}
                    </h2>
                    <span>{t(countKey, { count: num(col.players) })}</span>
                  </header>
                  <ol className={styles.rows}>
                    {col.rows.map(({ entry, sp }, i) => (
                      <li key={`${sp.classSlug}-${sp.slug}`}>
                        <Link
                          {...linkFor(sp)}
                          className={styles.row}
                          data-class-color={classColorKey(sp.classSlug)}
                          title={t('spec.label', {
                            spec: name('specs', sp.id, sp.name),
                            class: name('classes', classOfSpec(sp).id, classOfSpec(sp).name),
                          })}
                        >
                          <span className={styles.place}>{i + 1}</span>
                          <ClassIcon cls={sp.classSlug} size="sm" />
                          <SpecIcon spec={sp.id} size="sm" />
                          <span className={styles.count}>{num(entry.count)}</span>
                          <span className={styles.share}>
                            {pct(col.players ? entry.count / col.players : 0)}
                          </span>
                          {/* Against the column's most: --share (0–1), from the data */}
                          <span
                            className={styles.bar}
                            style={{ '--share': most ? entry.count / most : 0 } as CSSProperties}
                            aria-hidden
                          />
                        </Link>
                        <HeroSplit entry={entry} classSlug={sp.classSlug} />
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
          </div>
        ) : null;
      })}
    </div>
  );
}

/**
 * Under a spec, the split between its hero talents (the user, 2026-11-27): one bar in two
 * tones of the class colour (the most played first, full; the other lighter), each tree's
 * icon, name and share at its end. Shares are of the spec's players whose hero talents are
 * known (`heroTalentsClassified`); the counts are on hover. Nothing when none are known.
 */
function HeroSplit({ entry, classSlug }: { entry: RepresentedSpec; classSlug: string }) {
  const { t, name, locale } = useI18n();
  const trees = [...entry.heroTalents].sort((a, b) => b.count - a.count);
  if (!entry.heroTalentsClassified || !trees.length) return null;
  const pct = (n: number) =>
    n.toLocaleString(locale.htmlLang, { style: 'percent', maximumFractionDigits: 0 });
  const label = (h: (typeof trees)[number]) => name('heroTalents', h.id, h.name);
  const hover = trees
    .map(
      (h) =>
        `${label(h)}: ${t('rep.playersCount', { count: h.count.toLocaleString(locale.htmlLang) })}`,
    )
    .join(' · ');

  return (
    <div className={styles.hero} data-class-color={classColorKey(classSlug)} title={hover}>
      <ul className={styles.heroTrees}>
        {trees.map((h) => (
          <li key={h.id}>
            <HeroTalentIcon tree={h.id} size="sm" />
            <span className={styles.heroName}>{label(h)}</span>
            <span className={styles.heroShare}>{pct(h.share)}</span>
          </li>
        ))}
      </ul>
      {/* Each tree's part grows by its count: --part, from the data */}
      <div className={styles.heroBar} aria-hidden>
        {trees.map((h) => (
          <span key={h.id} style={{ '--part': h.count } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

/** A column's role icon beside its name (the user, 2026-11-27) */
function ColumnRoleIcon({ column }: { column: RepresentationColumn }) {
  return column === 'melee' || column === 'ranged' ? (
    <RoleIcon role="dps" subRole={column} size="sm" />
  ) : (
    <RoleIcon role={column} size="sm" />
  );
}
