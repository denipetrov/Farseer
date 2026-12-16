import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { raidsQuery } from '@/api/pve';
import type { RewardRaid } from '@/api/seasonRewards';
import { IconFilter, type FilterOption } from '@/components/widgets/IconFilter/IconFilter';
import {
  SEASONS_ELSEWHERE,
  raidTree,
  seasonTree,
  type SeasonChoice,
} from '@/components/widgets/IconFilter/filterTrees';
import { useI18n } from '@/i18n/useI18n';

/**
 * Expansion → its choices: the expansions' logos, and below the open one its choices. Clicking
 * an expansion only opens its row; picking a choice calls `onPick`. The row of the shown
 * choice's expansion is open until another is clicked.
 */
function ExpansionPicker({
  tree,
  expansion,
  value,
  levels,
  label,
  onPick,
}: {
  tree: FilterOption[];
  /** The shown choice's expansion: its id in the top row */
  expansion: string;
  value: string;
  levels: string[];
  label: string;
  onPick: (id: string) => void;
}) {
  const current = [expansion, value];
  // The expansion opened by a click on this choice; back to the choice's own when it changes
  const [opened, setOpened] = useState<{ value: string; path: string[] }>();
  const path = opened?.value === value ? opened.path : current;

  const pick = ([open, choice]: string[]) => {
    if (choice) return choice === value ? setOpened(undefined) : onPick(choice);
    // The open expansion clicked again (the filter's unpick): it stays open
    if (!open) return;
    // The shown choice's expansion: back to the choice; another expansion: its row
    setOpened(open === expansion ? undefined : { value, path: [open] });
  };

  return (
    <IconFilter
      options={tree}
      value={path}
      levels={levels}
      label={label}
      clearable={false}
      onChange={pick}
    />
  );
}

/**
 * The season rewards pages' season picker (the user, 2026-12-10: in place of the dropdown, as
 * the raid pages pick a raid): the expansions' logos, and below the picked one its seasons by
 * name.
 */
export function SeasonPicker({
  seasons,
  value,
  onPick,
}: {
  /** Newest first, as Soulseeker sends them (shown oldest first) */
  seasons: readonly SeasonChoice[];
  /** The shown season's id */
  value: string;
  onPick: (id: string) => void;
}) {
  const { t, expansionName } = useI18n();
  const tree = useMemo(() => seasonTree(seasons, t, expansionName), [seasons, t, expansionName]);
  const shown = seasons.find((s) => s.id === value);
  return (
    <ExpansionPicker
      tree={tree}
      expansion={String(shown?.expansionId ?? SEASONS_ELSEWHERE)}
      value={value}
      levels={[t('filter.expansion'), t('season.label')]}
      label={t('filter.seasons')}
      onPick={onPick}
    />
  );
}

/**
 * The PvE rewards page's raid picker (the user, 2026-12-11): expansion → its raids with
 * rewards, as the raid pages pick a raid (their icons and names), but oldest first, left to
 * right, as the season picker above it.
 */
export function RaidRewardsPicker({
  raids,
  value,
  onPick,
}: {
  /** The raids with rewards, newest first, as Soulseeker sends them */
  raids: readonly RewardRaid[];
  /** The shown raid's slug */
  value: string;
  onPick: (slug: string) => void;
}) {
  const { t, names, expansionName } = useI18n();
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const tree = useMemo(() => {
    const listed = new Set(raids.map((r) => r.slug));
    // The catalogue's raids (their bosses, dates and names), those with rewards; oldest first,
    // left to right, as the seasons above (the user, 2026-12-11)
    return raidTree(
      (catalogue ?? []).filter((r) => listed.has(r.slug)).reverse(),
      names,
      expansionName,
    );
  }, [catalogue, raids, names, expansionName]);
  const shown = raids.find((r) => r.slug === value);
  return (
    <ExpansionPicker
      tree={tree}
      expansion={String(shown?.expansionId ?? '')}
      value={value}
      levels={[t('filter.expansion'), t('filter.raid')]}
      label={t('filter.raids')}
      onPick={onPick}
    />
  );
}
