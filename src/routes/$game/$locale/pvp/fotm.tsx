import { createFileRoute } from '@tanstack/react-router';
import { FotmPage } from '@/components/pvp/FotmPage/FotmPage';
import { validateFotmSearch } from '@/lib/stats/fotm';
import { pageHead } from '@/lib/site/seo';

/** PvP → FOTM: each spec's share by day over the last month (`?bracket&region&rating&role`) */
export const Route = createFileRoute('/$game/$locale/pvp/fotm')({
  validateSearch: validateFotmSearch,
  head: (ctx) => pageHead(ctx, 'pvpFotm'),
  component: function Page() {
    return <FotmPage search={Route.useSearch()} />;
  },
});
