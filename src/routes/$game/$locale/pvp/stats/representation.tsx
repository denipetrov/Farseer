import { createFileRoute } from '@tanstack/react-router';
import { RepresentationPage } from '@/components/pvp/RepresentationPage/RepresentationPage';
import { validateRepresentationSearch } from '@/lib/stats/representation';
import { pageHead } from '@/lib/site/seo';

/** PvP Stats → Spec Representation (`?bracket&region&rating&role&day`) */
export const Route = createFileRoute('/$game/$locale/pvp/stats/representation')({
  validateSearch: validateRepresentationSearch,
  head: (ctx) => pageHead(ctx, 'pvpRepresentation'),
  component: function Page() {
    return <RepresentationPage search={Route.useSearch()} />;
  },
});
