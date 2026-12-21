import { createFileRoute } from '@tanstack/react-router';
import { NewsPage } from '@/components/news/NewsPage/NewsPage';
import { validateNewsSearch } from '@/lib/news/news';
import { pageHead } from '@/lib/site/seo';

/** News: Blizzard's forum posts (`?category&page&post`), the same page in both modes' menus */
export const Route = createFileRoute('/$game/$locale/pve/news')({
  validateSearch: validateNewsSearch,
  head: (ctx) => pageHead(ctx, 'news', { canonicalPath: 'pvp/news' }),
  component: function Page() {
    const navigate = Route.useNavigate();
    return (
      <NewsPage search={Route.useSearch()} onSearch={(next) => void navigate({ search: next })} />
    );
  },
});
