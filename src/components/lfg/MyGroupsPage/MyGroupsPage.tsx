import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useAccount } from '@/api/account';
import { myGroupsQuery, type ListingView } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { modeOfType, seats, viewerStanding } from '@/lib/lfg/lfg';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { CharacterLine } from '@/components/character/CharacterLine/CharacterLine';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { ListingWhat, ListingWhen } from '@/components/lfg/lfgParts/lfgParts';
import { typeKey } from '@/lib/lfg/lfgText';
import styles from './MyGroupsPage.module.css';

/**
 * My groups (the user, 2026-12-17; `/account/groups`): the listings the account posted (with
 * the requests waiting on each), then the ones it asked to join: pending, approved (the
 * groups it is in) or rejected. Each opens the listing's page, where everything is done.
 */
export function MyGroupsPage() {
  const { t } = useI18n();
  const { enabled, loggedIn } = useAccount();
  const query = useQuery({ ...myGroupsQuery, enabled: loggedIn });

  let body;
  if (!enabled || !loggedIn)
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
  else if (query.isPending) body = <LoadingDots />;
  else if (query.isError) body = <Muted role="alert">{t('account.loadFailed')}</Muted>;
  else
    body = (
      <>
        <section className={styles.section}>
          <SectionTitle icon="nav/lfg" as="h2">
            {t('lfg.mine.posted')}
          </SectionTitle>
          {query.data.listings.length ? (
            <List listings={query.data.listings} />
          ) : (
            <Muted>{t('lfg.mine.nonePosted')}</Muted>
          )}
        </section>
        <section className={styles.section}>
          <SectionTitle icon="nav/pending" as="h2">
            {t('lfg.mine.joined')}
          </SectionTitle>
          {query.data.requests.length ? (
            <List listings={query.data.requests} />
          ) : (
            <Muted>{t('lfg.mine.noneJoined')}</Muted>
          )}
        </section>
      </>
    );

  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <PageTitle className={styles.title}>
          <NavGlyph icon="nav/lfg" size="lg" />
          <span>{t('account.groups')}</span>
        </PageTitle>
        <Muted className={styles.intro}>{t('lfg.mine.intro')}</Muted>
      </header>
      {body}
    </Page>
  );
}

function List({ listings }: { listings: ListingView[] }) {
  return (
    <ul className={styles.list}>
      {listings.map((l) => (
        <Item key={l.id} listing={l} />
      ))}
    </ul>
  );
}

function Item({ listing: l }: { listing: ListingView }) {
  const { t } = useI18n();
  const site = useSite();
  const standing = viewerStanding(l);
  const { taken, total } = seats(l);
  const owner = l.owner.character;
  return (
    <li className={styles.item}>
      <Link
        className={styles.link}
        to={
          modeOfType(l.type) === 'pvp' ? '/$game/$locale/pvp/lfg/$id' : '/$game/$locale/pve/lfg/$id'
        }
        params={{ ...site, id: l.id }}
      >
        <span className={styles.type}>{t(typeKey(l.type))}</span>
        <ListingWhat listing={l} />
      </Link>
      <CharacterLine
        name={owner.characterName}
        realm={owner.realmName}
        region={owner.region}
        faction={owner.faction}
        race={owner.race}
        cls={owner.class}
        spec={owner.spec}
        showHeroTalent={false}
        size="sm"
      />
      <ListingWhen listing={l} />
      <span className={styles.status}>
        <span className={styles.badge} data-standing={standing}>
          {t(`lfg.standing.${standing}` as MessageKey)}
        </span>
        <span className={styles.seats}>
          {l.full ? t('lfg.full') : `${taken}/${total}`}
          {standing === 'owner' && l.pendingCount > 0 && (
            <> · {t('lfg.pendingCount', { count: l.pendingCount })}</>
          )}
        </span>
      </span>
    </li>
  );
}
