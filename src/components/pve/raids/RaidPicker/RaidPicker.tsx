import { useQuery } from '@/api/useQuery';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { raidsQuery, type Raid, type RaidEncounter } from '@/api/pve';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { raidTree } from '@/components/widgets/IconFilter/filterTrees';
import { useI18n } from '@/i18n/useI18n';
import { raidOpens, type RaidSearch } from '@/lib/pve/raids/raids';
import { useDates } from '@/lib/ui/useDates';
import { useSite } from '@/lib/site/site';

/**
 * The raid pages' expansion → raid filter (the user, 2026-11-29), and on a boss's page a
 * third row, its bosses (`boss`). Clicking an expansion (or, on a boss's page, a raid) only
 * opens its row; picking the last level opens that page in the same region and difficulty.
 * Oldest first, expansions and raids (the user, 2026-12-21). A raid not open yet is disabled,
 * as in the left menu, and says when it opens on hover.
 */
export function RaidPicker({
  raid,
  boss,
  search,
  page: target = 'hall-of-fame',
}: {
  raid: Raid;
  /** A boss's page: the filter goes down to the bosses */
  boss?: RaidEncounter;
  search: RaidSearch;
  /** The raid page a picked raid opens */
  page?: 'hall-of-fame' | 'rankings';
}) {
  const { t, names, expansionName } = useI18n();
  const dates = useDates();
  const site = useSite();
  const navigate = useNavigate();
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const withBosses = !!boss;
  const tree = useMemo(() => {
    const now = new Date(dates.now);
    const raids = [...(catalogue ?? [])].reverse();
    return raidTree(raids, names, expansionName, withBosses).map((expansion) => ({
      ...expansion,
      children: expansion.children?.map((choice) => {
        const raid = raids.find((r) => r.slug === choice.id);
        const opens = raid && raidOpens(raid, now);
        if (!opens) return choice;
        const date = dates.format(opens, { day: 'numeric', month: 'long', year: 'numeric' });
        return {
          ...choice,
          disabled: true,
          hint: `${choice.label}: ${t('nav.notLive', { date })}`,
        };
      }),
    }));
  }, [catalogue, names, expansionName, withBosses, dates, t]);
  const current = [String(raid.expansionId), raid.slug, ...(boss ? [boss.slug] : [])];
  // The rows opened by clicks on this page; back to the page's own when it changes
  const [opened, setOpened] = useState<{ page: string; path: string[] }>();
  const page = current.join('/');
  const value = opened?.page === page ? opened.path : current;

  const pick = (path: string[]) => {
    const [, raidSlug, bossSlug] = path;
    if (withBosses && raidSlug && bossSlug) {
      if (bossSlug !== boss?.slug || raidSlug !== raid.slug)
        void navigate({
          to: '/$game/$locale/pve/raids/$raid/bosses/$boss',
          params: { ...site, raid: raidSlug, boss: bossSlug },
          search,
        });
      else setOpened(undefined);
      return;
    }
    if (!withBosses && raidSlug) {
      if (raidSlug !== raid.slug)
        void navigate({
          to:
            target === 'rankings'
              ? '/$game/$locale/pve/raids/$raid/bosses'
              : '/$game/$locale/pve/raids/$raid/hall-of-fame',
          params: { ...site, raid: raidSlug },
          search: { region: search.region, difficulty: search.difficulty },
        });
      else setOpened(undefined);
      return;
    }
    // An expansion (or a raid, above its bosses) alone, or one picked again: just the rows
    setOpened({ page, path: path.length ? path : current.slice(0, 1) });
  };

  return (
    <IconFilter
      options={tree}
      value={value}
      levels={[t('filter.expansion'), t('filter.raid'), t('filter.boss')]}
      label={t(withBosses ? 'filter.bosses' : 'filter.raids')}
      clearable={false}
      onChange={pick}
    />
  );
}
