import type { MplusTalentPick } from '@/api/pve';
import { tabBar } from '@/components/tabBar';
import { useI18n } from '@/i18n/useI18n';
import type { TalentTrees } from '@/lib/mplusRun';
import { CopyLoadoutButton } from './CopyLoadoutButton';
import { TalentTreeCompact } from './TalentTreeCompact';
import { TalentTreesFull } from './TalentTreesFull';
import styles from './TalentLoadout.module.css';

export type TalentView = 'compact' | 'full';

const VIEWS: readonly TalentView[] = ['compact', 'full'];

/**
 * A player's talents, compact or as the full trees (the user, 2026-11-30: a switch between
 * the two). The view is the caller's, so one choice can hold for a whole party. Beside the
 * switch, in either view: Copy, the loadout's code to the clipboard.
 */
export function TalentLoadout({
  trees,
  specId,
  loadout,
  heroSubTreeId,
  code,
  view,
  onViewChange,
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
}) {
  const { t } = useI18n();
  return (
    <div className={styles.loadout}>
      <div className={styles.bar}>
        <div className={styles.switch} role="group" aria-label={t('talents.view')}>
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              className={tabBar.tab}
              aria-pressed={view === v}
              onClick={() => onViewChange(v)}
            >
              {t(v === 'full' ? 'talents.full' : 'talents.compact')}
            </button>
          ))}
        </div>
        <CopyLoadoutButton code={code} />
      </div>
      {view === 'full' ? (
        <TalentTreesFull specId={specId} loadout={loadout} heroSubTreeId={heroSubTreeId} />
      ) : (
        <>
          <TalentTreeCompact talents={trees.classTree} title={t('run.classTalents')} />
          <TalentTreeCompact talents={trees.specTree} title={t('run.specTalents')} />
          <TalentTreeCompact talents={trees.heroTree} title={t('run.heroTalents')} />
        </>
      )}
    </div>
  );
}
