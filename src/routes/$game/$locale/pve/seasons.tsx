import { createFileRoute } from '@tanstack/react-router';
import { MplusRewardsPage } from '@/components/seasons/MplusRewardsPage/MplusRewardsPage';
import { validateMplusRewardsSearch } from '@/lib/seasons/seasonRewards';
import { pageHead } from '@/lib/site/seo';

/**
 * Seasons & Rewards: a Mythic+ season's and a raid's dates, titles and rewards (`?season`,
 * `?raid`; none: the newest)
 */
export const Route = createFileRoute('/$game/$locale/pve/seasons')({
  validateSearch: validateMplusRewardsSearch,
  head: (ctx) => pageHead(ctx, 'pveSeasons'),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusRewardsPage
        search={Route.useSearch()}
        // A picked season or raid stays where it is on the page (the user, 2026-12-11: the
        // raid picker is far down; the router's reset jumped to the top)
        onSearch={(next) => void navigate({ search: next, resetScroll: false })}
      />
    );
  },
});
