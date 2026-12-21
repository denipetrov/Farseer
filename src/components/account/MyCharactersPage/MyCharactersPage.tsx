import { profileGone } from '@/lib/pvp/profileStatus';
import { useQuery } from '@/api/useQuery';
import { myCharactersQuery, useAccount, type MyCharacter } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { PveCharacterLink, PvpCharacterLink } from '@/components/character/characterLinks';
import { MyCharacterCard } from '@/components/account/MyCharacterCard/MyCharacterCard';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import styles from './MyCharactersPage.module.css';

/**
 * My characters: the logged-in user's WoW characters, highest level first, each with its best
 * rating and Mythic+ score this season and links to its PvP and PvE pages (only for characters
 * the site tracks: `accessible`). Logged out, a login button instead.
 */
export function MyCharactersPage() {
  const { t, locale } = useI18n();
  const { enabled, loggedIn } = useAccount();
  const query = useQuery({ ...myCharactersQuery, enabled: loggedIn });

  let body;
  if (!enabled || !loggedIn) {
    body = (
      <>
        <Muted>{t('account.loginRequired')}</Muted>
        {enabled && (
          <div>
            <LoginButton />
          </div>
        )}
      </>
    );
  } else if (query.isPending) {
    body = <LoadingDots />;
  } else if (query.isError) {
    body = <Muted>{t('account.loadFailed')}</Muted>;
  } else {
    const { characters, stale, fetchedAt } = query.data;
    const date =
      fetchedAt && new Date(fetchedAt).toLocaleDateString(locale.htmlLang, { dateStyle: 'medium' });
    body = (
      <>
        {stale && (
          <div className={styles.stale} role="status">
            <span>{date ? t('account.stale', { date }) : t('account.staleNever')}</span>
            <LoginButton label="account.relogin" compact />
          </div>
        )}
        {characters.length === 0 ? (
          // Never read: the banner says so, "no characters" would be wrong
          fetchedAt && <Muted>{t('account.noCharacters')}</Muted>
        ) : (
          <ul className={styles.grid}>
            {characters.map((c) => (
              <CharacterCard key={`${c.region}/${c.realm}/${c.name}`} character={c} />
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <Page>
      <header className={styles.head}>
        <PageTitle>{t('account.characters')}</PageTitle>
        <Muted>{t('account.charactersIntro')}</Muted>
      </header>
      {body}
    </Page>
  );
}

function CharacterCard({ character: c }: { character: MyCharacter }) {
  const { t } = useI18n();
  const ref = { region: c.region, realm: c.realm, name: c.name };
  return (
    <li>
      <MyCharacterCard character={c} className={styles.card}>
        {c.accessible ? (
          <span className={styles.links}>
            {c.pvp &&
              (profileGone(c.pvp.profileStatus) ? (
                // Blizzard has no profile for it: its PvP page cannot open
                <span
                  className={styles.link}
                  aria-disabled="true"
                  title={t(`profile.${c.pvp.profileStatus}`)}
                >
                  {t('account.pvp')}
                </span>
              ) : (
                <PvpCharacterLink {...ref} className={styles.link}>
                  {t('account.pvp')}
                </PvpCharacterLink>
              ))}
            {c.mplus && (
              <PveCharacterLink {...ref} className={styles.link}>
                {t('account.pve')}
              </PveCharacterLink>
            )}
          </span>
        ) : (
          <span className={styles.untracked}>{t('account.untracked')}</span>
        )}
      </MyCharacterCard>
    </li>
  );
}
