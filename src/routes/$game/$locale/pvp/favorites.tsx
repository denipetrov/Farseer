import { createFileRoute } from '@tanstack/react-router';
import { PvpFavoritesPage } from '@/components/favorites/PvpFavoritesPage/PvpFavoritesPage';
import { pageHead } from '@/lib/site/seo';

/** PvP → Favorites: the visitor's starred characters (kept in this browser) */
export const Route = createFileRoute('/$game/$locale/pvp/favorites')({
  head: (ctx) => pageHead(ctx, 'favorites', { noindex: true }),
  component: PvpFavoritesPage,
});
