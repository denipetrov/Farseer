import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';

const TABS = ['summary', 'ratings', 'talents', 'gear', 'experience'] as const;

export type Tab = (typeof TABS)[number];

/** Each tab's glyph (the user, 2026-12-01): the same as its section's title */
const TAB_GLYPH: Record<Tab, string> = {
  summary: 'nav/character',
  ratings: 'nav/rating',
  talents: 'nav/talents',
  gear: 'nav/gear',
  experience: 'nav/leaderboards',
};

/**
 * The PvP character's tabs, each with its section's glyph: the character view's own, and the
 * comparison's one bar for both sides
 */
export function PvpCharacterTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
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
          {t(`pvpChar.tab.${k}`)}
        </button>
      ))}
    </div>
  );
}
