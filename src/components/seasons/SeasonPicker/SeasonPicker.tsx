import { useMemo, useState } from 'react';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import {
  SEASONS_ELSEWHERE,
  seasonTree,
  type SeasonChoice,
} from '@/components/widgets/IconFilter/filterTrees';
import { useI18n } from '@/i18n/useI18n';

/**
 * The season rewards pages' season picker (the user, 2026-12-10: in place of the dropdown, as
 * the raid pages pick a raid): the expansions' logos, and below the picked one its seasons by
 * name. Clicking an expansion only opens its row; picking a season calls `onPick`. The row of
 * the shown season's expansion is open until another is clicked.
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
  const { t } = useI18n();
  const tree = useMemo(() => seasonTree(seasons, t), [seasons, t]);
  const shown = seasons.find((s) => s.id === value);
  const current = [String(shown?.expansionId ?? SEASONS_ELSEWHERE), value];
  // The expansion opened by a click on this season; back to the season's own when it changes
  const [opened, setOpened] = useState<{ season: string; path: string[] }>();
  const path = opened?.season === value ? opened.path : current;

  const pick = ([expansion, season]: string[]) => {
    if (season) return season === value ? setOpened(undefined) : onPick(season);
    // The open expansion clicked again (the filter's unpick): it stays open
    if (!expansion) return;
    // The shown season's expansion (or the season clicked again): back to the season;
    // another expansion: its row
    setOpened(expansion === current[0] ? undefined : { season: value, path: [expansion] });
  };

  return (
    <IconFilter
      options={tree}
      value={path}
      levels={[t('filter.expansion'), t('season.label')]}
      label={t('filter.seasons')}
      clearable={false}
      onChange={pick}
    />
  );
}
