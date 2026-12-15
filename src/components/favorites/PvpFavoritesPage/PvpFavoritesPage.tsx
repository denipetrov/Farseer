import { useQuery } from '@tanstack/react-query';
import { pvpFavoritesQuery } from '@/api/favorites';
import { FavoritesMissing } from '@/components/favorites/FavoritesMissing/FavoritesMissing';
import { PvpFavoritesTable } from '@/components/favorites/PvpFavoritesTable/PvpFavoritesTable';
import { Muted, Page, PageTitle, Panel } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import { characterKey } from '@/lib/favorites/favorites';
import { useFavorites } from '@/lib/favorites/useFavorites';
import styles from './PvpFavoritesPage.module.css';

/**
 * PvP → Favorites (the user, 2026-12-15): the characters starred on the PvP boards and pages,
 * read whole from `POST /pvp/favorites`, a row each as a leaderboard shows it, with its best
 * rating on every ladder (PvpFavoritesTable). Starred ones on no ladder this season are listed
 * under the table, to be taken off.
 */
export function PvpFavoritesPage() {
  const { t } = useI18n();
  const { pvpFavorites } = useFavorites();
  const query = useQuery({ ...pvpFavoritesQuery(pvpFavorites), enabled: pvpFavorites.length > 0 });

  let body;
  if (!pvpFavorites.length) body = <Muted>{t('favorites.emptyPvp')}</Muted>;
  else if (query.isError)
    body = (
      <Muted role="alert" className={styles.error}>
        {t('widget.unavailable')}
      </Muted>
    );
  else if (!query.data) body = <LoadingDots />;
  else {
    const missing = new Set(query.data.notFound);
    // Taken off since the answer: gone at once, not when the list is read again
    const starred = new Set(pvpFavorites.map(characterKey));
    const found = query.data.characters.filter((c) => starred.has(c.key));
    body = (
      <>
        {found.length > 0 && (
          <Panel className={styles.board}>
            <PvpFavoritesTable characters={found} />
          </Panel>
        )}
        <FavoritesMissing
          label={t('favorites.notFoundPvp')}
          items={pvpFavorites
            .filter((c) => missing.has(characterKey(c)))
            .map((character) => ({ kind: 'pvp' as const, character }))}
        />
      </>
    );
  }

  return (
    <Page>
      <header className={styles.head}>
        <PageTitle>{t('favorites.pvpTitle')}</PageTitle>
      </header>
      {body}
    </Page>
  );
}
