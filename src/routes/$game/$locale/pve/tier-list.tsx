import { createFileRoute } from '@tanstack/react-router';
import type { PveBoard } from '@/api/pve';
import { PVE_TIER_REGIONS } from '@/api/tierList';
import { TierListPage } from '@/components/tier-list/TierListPage/TierListPage';
import { PveTierList } from '@/components/tier-list/TierLists/TierLists';
import { pageHead } from '@/lib/site/seo';

/** `?region=`: World when absent */
interface TierListSearch {
  region?: PveBoard;
}

/** The Mythic+ tier list: the current season's specs in tiers S to D. */
export const Route = createFileRoute('/$game/$locale/pve/tier-list')({
  validateSearch: (search: Record<string, unknown>): TierListSearch => ({
    region: PVE_TIER_REGIONS.includes(search.region as PveBoard)
      ? (search.region as PveBoard)
      : undefined,
  }),
  head: (ctx) => pageHead(ctx, 'pveTierList'),
  component: function Page() {
    const { region = 'world' } = Route.useSearch();
    return (
      <TierListPage active="mplus" region={region}>
        <PveTierList region={region} />
      </TierListPage>
    );
  },
});
