import { createFileRoute } from '@tanstack/react-router';
import { PveFavoritesPage } from '@/components/favorites/PveFavoritesPage/PveFavoritesPage';
import { pageHead } from '@/lib/site/seo';

/** PvE → Favorites: the visitor's starred characters and guilds (kept in this browser) */
export const Route = createFileRoute('/$game/$locale/pve/favorites')({
  head: (ctx) => pageHead(ctx, 'favorites', { noindex: true }),
  component: PveFavoritesPage,
});
