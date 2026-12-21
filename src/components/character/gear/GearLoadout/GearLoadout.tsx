import type { MplusRunItem } from '@/api/pve';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { ViewSwitch } from '@/components/ui/ViewSwitch/ViewSwitch';
import { useI18n } from '@/i18n/useI18n';
import { armoryUrl } from '@/lib/character/armory';
import type { GearBySlot } from '@/lib/character/gear';
import { GearCompact } from '@/components/character/gear/GearCompact/GearCompact';
import { GearDetailed } from '@/components/character/gear/GearDetailed/GearDetailed';
import styles from './GearLoadout.module.css';

export type GearView = 'compact' | 'detailed';

/**
 * A player's gear, compact (a row of icons) or detailed (GearDetailed: the paper doll with
 * the render, embellishments, tier set and gems), switched as the talents are (the user,
 * 2026-11-30). The view is the caller's, so one choice can hold for a whole party. Beside
 * the switch: the character on Blizzard's Armory, in a new tab (none for China).
 */
export function GearLoadout({
  character,
  items,
  list,
  worn,
  itemLevel,
  view,
  onViewChange,
}: {
  /** Who wears it: the detailed view asks `/pve/character` for their render */
  character: { region: string; realm: string; name: string };
  /** The gear by slot (as worn in the run) */
  items: GearBySlot;
  /** The same gear in slot order, for the compact row */
  list: readonly MplusRunItem[];
  worn: readonly string[];
  itemLevel: number | null | undefined;
  view: GearView;
  onViewChange: (view: GearView) => void;
}) {
  const { t, locale } = useI18n();
  const armory = armoryUrl(character.region, character.realm, character.name, locale.slug);
  return (
    <div className={styles.loadout}>
      <div className={styles.bar}>
        <ViewSwitch
          label={t('gear.view')}
          value={view}
          options={[
            { value: 'compact', label: t('gear.compact') },
            { value: 'detailed', label: t('gear.detailed') },
          ]}
          onChange={onViewChange}
        />
        {armory && (
          <a
            className={tabBar.tab}
            href={armory}
            target="_blank"
            rel="noopener noreferrer"
            title={t('gear.armoryHint', { name: character.name })}
          >
            {t('gear.armory')}
            <NavGlyph icon="nav/external" />
          </a>
        )}
      </div>
      {view === 'detailed' ? (
        <GearDetailed {...character} items={items} itemLevel={itemLevel} />
      ) : (
        <GearCompact items={list} worn={worn} />
      )}
    </div>
  );
}
