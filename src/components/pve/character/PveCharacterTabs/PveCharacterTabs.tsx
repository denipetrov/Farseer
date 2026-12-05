import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';

const TABS = ['summary', 'mplus', 'raids', 'gear', 'talents'] as const;

export type PveTab = (typeof TABS)[number];

/** Each tab's glyph: the same as its section's title */
const TAB_GLYPH: Record<PveTab, string> = {
  summary: 'nav/character',
  mplus: 'nav/mplus-runs',
  raids: 'nav/bosses',
  gear: 'nav/gear',
  talents: 'nav/talents',
};

/**
 * The PvE character's tabs, each with its section's glyph: the character view's own, and the
 * PvE comparison's one bar for both sides (as PvpCharacterTabs)
 */
export function PveCharacterTabs({
  tab,
  onChange,
}: {
  tab: PveTab;
  onChange: (tab: PveTab) => void;
}) {
  const { t } = useI18n();
  return (
    <div className={tabBar.group} role="group" aria-label={t('pvpChar.sections')}>
      {TABS.map((k) => (
        <button
          key={k}
          type="button"
          className={tabBar.tab}
          aria-pressed={tab === k}
          onClick={() => onChange(k)}
        >
          <NavGlyph icon={TAB_GLYPH[k]} />
          {t(`pveChar.tab.${k}`)}
        </button>
      ))}
    </div>
  );
}
