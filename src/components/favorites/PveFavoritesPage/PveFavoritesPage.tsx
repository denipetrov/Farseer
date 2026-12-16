import { useQuery } from '@tanstack/react-query';
import { pveFavoritesQuery } from '@/api/favorites';
import { FavoriteGuilds } from '@/components/favorites/FavoriteGuilds/FavoriteGuilds';
import { FavoritesMissing } from '@/components/favorites/FavoritesMissing/FavoritesMissing';
import { PveFavoritesTable } from '@/components/favorites/PveFavoritesTable/PveFavoritesTable';
import { Muted, Page, PageTitle, Panel } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { useI18n } from '@/i18n/useI18n';
import { characterKey } from '@/lib/favorites/favorites';
import { useFavorites } from '@/lib/favorites/useFavorites';
import { usePreferences } from '@/preferences/PreferencesProvider';
import styles from './PveFavoritesPage.module.css';

/**
 * PvE → Favorites (the user, 2026-12-15): two sections, read together from
 * `POST /pve/favorites`. Characters as the PvP page shows its own, a leaderboard's rows
 * (PveFavoritesTable: their best run in every dungeon, their score); guilds, with their
 * standing on the current raid at each difficulty. Starred ones the answer did not find are
 * listed under each, to be taken off.
 */
export function PveFavoritesPage() {
  const { t } = useI18n();
  const { pveFavorites, guildFavorites } = useFavorites();
  // The guild glyph in the visitor's faction, as the menu's
  const { faction } = usePreferences().preferences;
  const any = pveFavorites.length + guildFavorites.length > 0;
  const query = useQuery({
    ...pveFavoritesQuery(pveFavorites, guildFavorites),
    enabled: any,
  });
  const data = query.data;

  const state = (empty: string) =>
    query.isError ? (
      <Muted role="alert" className={styles.error}>
        {t('widget.unavailable')}
      </Muted>
    ) : !data ? (
      <LoadingDots />
    ) : (
      <Muted>{empty}</Muted>
    );

  // Taken off since the answer: gone at once, not when the list is read again
  const starred = new Set(pveFavorites.map(characterKey));
  const characters = data?.characters.filter((c) => starred.has(c.key)) ?? [];
  const starredGuilds = new Set(guildFavorites.map((g) => g.id));
  const guilds = data?.guilds.filter((g) => starredGuilds.has(g.id)) ?? [];
  const missingCharacters = new Set(data?.notFound.characters);
  const missingGuilds = new Set(data?.notFound.guilds);

  return (
    <Page>
      <header className={styles.head}>
        <PageTitle>{t('favorites.pveTitle')}</PageTitle>
      </header>

      <section className={styles.section}>
        <SectionTitle icon="nav/mplus-characters" as="h2">
          {t('favorites.characters')}
        </SectionTitle>
        {!pveFavorites.length ? (
          <Muted>{t('favorites.emptyPveCharacters')}</Muted>
        ) : characters.length ? (
          <Panel className={styles.board}>
            <PveFavoritesTable characters={characters} />
          </Panel>
        ) : (
          data?.notFound.characters.length !== pveFavorites.length &&
          state(t('favorites.emptyPveCharacters'))
        )}
        <FavoritesMissing
          label={t('favorites.notFoundPve')}
          items={pveFavorites
            .filter((c) => missingCharacters.has(characterKey(c)))
            .map((character) => ({ kind: 'pve' as const, character }))}
        />
      </section>

      <section className={styles.section}>
        <SectionTitle icon={`nav/guild-${faction}`} as="h2">
          {t('favorites.guilds')}
        </SectionTitle>
        {!guildFavorites.length ? (
          <Muted>{t('favorites.emptyGuilds')}</Muted>
        ) : guilds.length && data?.raid ? (
          <Panel className={styles.board}>
            <FavoriteGuilds guilds={guilds} raid={data.raid} />
          </Panel>
        ) : (
          data?.notFound.guilds.length !== guildFavorites.length &&
          state(t('favorites.emptyGuilds'))
        )}
        <FavoritesMissing
          label={t('favorites.notFoundGuilds')}
          items={guildFavorites
            .filter((g) => missingGuilds.has(g.id))
            .map((guild) => ({ kind: 'guild' as const, guild }))}
        />
      </section>
    </Page>
  );
}
