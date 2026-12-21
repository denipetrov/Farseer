import { createFileRoute } from '@tanstack/react-router';
import { ListingPage } from '@/components/lfg/ListingPage/ListingPage';
import { pageHead } from '@/lib/site/seo';

/** One PvE LFG listing: its details, the group, and joining or deciding */
export const Route = createFileRoute('/$game/$locale/pve/lfg/$id')({
  head: (ctx) => pageHead(ctx, 'lfgListing', { noindex: true }),
  component: function Page() {
    return <ListingPage id={Route.useParams().id} />;
  },
});
