import { createFileRoute } from '@tanstack/react-router';
import { PvpRewardsPage } from '@/components/seasons/PvpRewardsPage/PvpRewardsPage';
import { validatePvpRewardsSearch } from '@/lib/seasons/seasonRewards';

/** Seasons & Rewards: a season's dates, titles and rewards (`?season`; none: the newest) */
export const Route = createFileRoute('/$game/$locale/pvp/seasons')({
  validateSearch: validatePvpRewardsSearch,
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <PvpRewardsPage
        search={Route.useSearch()}
        onSearch={(next) => void navigate({ search: next })}
      />
    );
  },
});
