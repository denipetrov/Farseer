import { createFileRoute } from '@tanstack/react-router';
import { PveFavoritesPage } from '@/components/favorites/PveFavoritesPage/PveFavoritesPage';

/** PvE → Favorites: the visitor's starred characters and guilds (kept in this browser) */
export const Route = createFileRoute('/$game/$locale/pve/favorites')({
  component: PveFavoritesPage,
});
