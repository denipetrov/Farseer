import { createFileRoute } from '@tanstack/react-router';
import { MplusRewardsPage } from '@/components/seasons/MplusRewardsPage/MplusRewardsPage';
import { validateMplusRewardsSearch } from '@/lib/seasons/seasonRewards';

/** Seasons & Rewards: a season's dates, titles and rewards (`?season`; none: the newest) */
export const Route = createFileRoute('/$game/$locale/pve/seasons')({
  validateSearch: validateMplusRewardsSearch,
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <MplusRewardsPage
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
