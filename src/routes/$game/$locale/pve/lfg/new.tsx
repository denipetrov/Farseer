import { createFileRoute } from '@tanstack/react-router';
import { ListingFormPage } from '@/components/lfg/ListingFormPage/ListingFormPage';
import { validateLfgSearch } from '@/lib/lfg/lfg';

/** Post a PvE listing (a Battle.net login); `?type` opens on that type */
export const Route = createFileRoute('/$game/$locale/pve/lfg/new')({
  validateSearch: (search: Record<string, unknown>) => ({
    type: validateLfgSearch('pve')(search).type,
  }),
  component: function Page() {
    return <ListingFormPage mode="pve" type={Route.useSearch().type} />;
  },
});
