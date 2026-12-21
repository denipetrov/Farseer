import type { MplusTalentPick } from '@/api/pve';
import { ViewSwitch } from '@/components/ui/ViewSwitch/ViewSwitch';
import { useI18n } from '@/i18n/useI18n';
import type { TalentTrees } from '@/lib/pve/mplusRun';
import { CopyLoadoutButton } from '@/components/character/talents/CopyLoadoutButton/CopyLoadoutButton';
import { TalentTreeCompact } from '@/components/character/talents/TalentTreeCompact/TalentTreeCompact';
import { TalentTreesFull } from '@/components/character/talents/TalentTreesFull/TalentTreesFull';
import styles from './TalentLoadout.module.css';

export type TalentView = 'compact' | 'full';

/**
 * A player's talents, compact or as the full trees (the user, 2026-11-30: a switch between
 * the two). The view is the caller's, so one choice can hold for a whole party. Beside the
 * switch, in either view: Copy, the loadout's code to the clipboard. A `legacy` loadout (an
 * earlier expansion's: the user, 2026-12-04) has no full tree: today's trees can't place it.
 */
export function TalentLoadout({
  trees,
  specId,
  loadout,
  heroSubTreeId,
  code,
  view,
  onViewChange,
  legacy = false,
}: {
  /** The picks split by tree (`talentTrees()`), for the compact view */
  trees: TalentTrees;
  specId: number | null | undefined;
  loadout: readonly MplusTalentPick[] | undefined;
  heroSubTreeId: number | null | undefined;
  /** The game's loadout code (its import string); null when the run has none */
  code: string | null | undefined;
  view: TalentView;
  onViewChange: (view: TalentView) => void;
  /** An earlier expansion's talents: compact only */
  legacy?: boolean;
}) {
  const { t } = useI18n();
  const shown = legacy ? 'compact' : view;
  return (
    <div className={styles.loadout}>
      <div className={styles.bar}>
        <ViewSwitch
          label={t('talents.view')}
          value={shown}
          options={[
            { value: 'compact', label: t('talents.compact') },
            {
              value: 'full',
              label: t('talents.full'),
              disabled: legacy,
              title: legacy ? t('talents.legacy') : undefined,
            },
          ]}
          onChange={onViewChange}
        />
        <CopyLoadoutButton code={code} />
      </div>
      {shown === 'full' ? (
        <TalentTreesFull specId={specId} loadout={loadout} heroSubTreeId={heroSubTreeId} />
      ) : (
        <>
          <TalentTreeCompact talents={trees.classTree} title={t('run.classTalents')} />
          <TalentTreeCompact talents={trees.specTree} title={t('run.specTalents')} />
          {/* None before The War Within: no empty heading */}
          {trees.heroTree.length > 0 && (
            <TalentTreeCompact talents={trees.heroTree} title={t('run.heroTalents')} />
          )}
        </>
      )}
    </div>
  );
}
