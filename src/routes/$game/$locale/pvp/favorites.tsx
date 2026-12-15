import { createFileRoute } from '@tanstack/react-router';
import { PvpFavoritesPage } from '@/components/favorites/PvpFavoritesPage/PvpFavoritesPage';

/** PvP → Favorites: the visitor's starred characters (kept in this browser) */
export const Route = createFileRoute('/$game/$locale/pvp/favorites')({
  component: PvpFavoritesPage,
});
