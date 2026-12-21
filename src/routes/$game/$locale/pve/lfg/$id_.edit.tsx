import { createFileRoute } from '@tanstack/react-router';
import { ListingEditPage } from '@/components/lfg/ListingFormPage/ListingFormPage';
import { pageHead } from '@/lib/site/seo';

/** Edit a PvE listing (its poster only): the posting form, filled from it */
export const Route = createFileRoute('/$game/$locale/pve/lfg/$id_/edit')({
  head: (ctx) => pageHead(ctx, 'lfgEdit', { noindex: true }),
  component: function Page() {
    return <ListingEditPage id={Route.useParams().id} mode="pve" />;
  },
});
