import type { MplusRunItem } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import { ItemIcon } from '@/components/character/gear/ItemIcon/ItemIcon';
import section from '@/components/character/compactSection.module.css';

/**
 * A character's gear, compact (the user, 2026-11-30): a titled row of item icons, each with
 * Wowhead's tooltip as worn. The run widget's opened row shows it; the detailed character
 * gear widget (paper doll, stats) is to come and is a separate component.
 */
export function GearCompact({
  items,
  worn,
  title,
}: {
  /** In slot order (`gear()` in mplusRun.ts) */
  items: readonly MplusRunItem[];
  /** The set pieces worn, by name: each item's card counts them */
  worn?: readonly string[];
  /** Defaults to "Gear" */
  title?: string;
}) {
  const { t } = useI18n();
  return (
    <section className={section.section}>
      <h3 className={section.title}>{title ?? t('run.gear')}</h3>
      <div className={section.icons}>
        {items.map((item, i) => (
          <ItemIcon key={i} item={item} worn={worn} />
        ))}
      </div>
    </section>
  );
}
