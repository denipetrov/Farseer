import { createFileRoute } from '@tanstack/react-router';
import { ListingPage } from '@/components/lfg/ListingPage/ListingPage';

/** One PvP LFG listing: its details, the group, and joining or deciding */
export const Route = createFileRoute('/$game/$locale/pvp/lfg/$id')({
  component: function Page() {
    return <ListingPage id={Route.useParams().id} />;
  },
});
