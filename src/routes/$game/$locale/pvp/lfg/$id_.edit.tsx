import { createFileRoute } from '@tanstack/react-router';
import { ListingEditPage } from '@/components/lfg/ListingFormPage/ListingFormPage';

/** Edit a PvP listing (its poster only): the posting form, filled from it */
export const Route = createFileRoute('/$game/$locale/pvp/lfg/$id_/edit')({
  component: function Page() {
    return <ListingEditPage id={Route.useParams().id} mode="pvp" />;
  },
});
