import { createFileRoute } from '@tanstack/react-router';
import { ListingFormPage } from '@/components/lfg/ListingFormPage/ListingFormPage';
import { validateLfgSearch } from '@/lib/lfg/lfg';
import { pageHead } from '@/lib/site/seo';

/** Post a PvP listing (a Battle.net login); `?type` opens on that type */
export const Route = createFileRoute('/$game/$locale/pvp/lfg/new')({
  validateSearch: (search: Record<string, unknown>) => ({
    type: validateLfgSearch('pvp')(search).type,
  }),
  head: (ctx) => pageHead(ctx, 'lfgNew', { noindex: true }),
  component: function Page() {
    return <ListingFormPage mode="pvp" type={Route.useSearch().type} />;
  },
});
