import { useQuery } from '@tanstack/react-query';
import { myCharactersQuery, useAccount, type MyCharacter } from '@/api/account';
import { useI18n } from '@/i18n/useI18n';
import { regionLabel } from '@/i18n/labels';
import { classColorKey } from '@/lib/wow/classes';
import { realmLabel } from '@/lib/wow/regions';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { PveCharacterLink, PvpCharacterLink } from '@/components/character/characterLinks';
import { bracketKind } from '@/lib/pvp/pvpCharacter';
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
  /** Ladders come highest rating first */
  const best = c.pvp?.brackets[0];
  const bestKind = best && bracketKind(best.bracket);
  return (
    <li className={styles.card}>
      <span className={styles.icons}>
        <RaceIcon race={c.race} gender={c.gender} faction={c.faction} size="md" />
        <ClassIcon cls={c.class} size="md" />
      </span>
      <span className={styles.text}>
        <span className={styles.name} data-class-color={classColorKey(c.class)}>
          {c.name}
        </span>
        <span className={styles.meta}>
          {t('account.level', { level: c.level })} · {c.realmName || realmLabel(c.realm)} ·{' '}
          {regionLabel(t, c.region)}
        </span>
      </span>
      {c.faction && (
        <span className={styles.faction}>
          <FactionIcon faction={c.faction} size="sm" />
        </span>
      )}
      <span className={styles.foot}>
        {(best || c.mplus) && (
          <span className={styles.stats}>
            {best && (
              <span className={styles.stat}>
                <span className={styles.value}>{best.rating}</span>
                {bestKind ? t(`bracket.${bestKind}`) : best.bracket}
              </span>
            )}
            {c.mplus && (
              <span className={styles.stat}>
                <span className={styles.value}>{Math.round(c.mplus.mythicScore)}</span>
                {t('nav.mythicPlus')}
              </span>
            )}
          </span>
        )}
        {c.accessible ? (
          <span className={styles.links}>
            {c.pvp && (
              <PvpCharacterLink {...ref} className={styles.link}>
                {t('account.pvp')}
              </PvpCharacterLink>
            )}
            {c.mplus && (
              <PveCharacterLink {...ref} className={styles.link}>
                {t('account.pve')}
              </PveCharacterLink>
            )}
          </span>
        ) : (
          <span className={styles.untracked}>{t('account.untracked')}</span>
        )}
      </span>
    </li>
  );
}
