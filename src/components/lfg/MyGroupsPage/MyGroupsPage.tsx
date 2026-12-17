import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useAccount } from '@/api/account';
import { myGroupsQuery, type ListingView } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import { modeOfType, viewerStanding } from '@/lib/lfg/lfg';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { lfgButtonClass } from '@/components/lfg/LfgButton/lfgButtonClass';
import { ListingTable, StandingBadge } from '@/components/lfg/ListingTable/ListingTable';
import styles from './MyGroupsPage.module.css';

/**
 * My groups (the user, 2026-12-17; `/account/groups`): the listings the account posted (with
 * the requests waiting on each), then the ones it asked to join: pending, approved (the
 * groups it is in) or rejected. Both as the browse page's table (the user, 2026-12-17), the
 * edit button on the poster's rows, the standing on the requests'. A row opens the listing.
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
            <PostedTable listings={query.data.listings} />
          ) : (
            <Muted>{t('lfg.mine.nonePosted')}</Muted>
          )}
        </section>
        <section className={styles.section}>
          <SectionTitle icon="nav/pending" as="h2">
            {t('lfg.mine.joined')}
          </SectionTitle>
          {query.data.requests.length ? (
            <RequestsTable listings={query.data.requests} />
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

/** The poster's own listings: the browse page's table, the requests waiting as the bell,
 * and the edit button (Soulseeker db9bb97) at the row's end */
function PostedTable({ listings }: { listings: ListingView[] }) {
  const { t } = useI18n();
  const site = useSite();
  return (
    <ListingTable
      listings={listings}
      highlightMine={false}
      showPosted={false}
      extra={[
        {
          key: 'edit',
          label: t('lfg.edit'),
          cell: (l) => (
            <Link
              className={lfgButtonClass('plain', undefined, true)}
              to={
                modeOfType(l.type) === 'pvp'
                  ? '/$game/$locale/pvp/lfg/$id/edit'
                  : '/$game/$locale/pve/lfg/$id/edit'
              }
              params={{ ...site, id: l.id }}
              aria-label={t('lfg.edit')}
              title={t('lfg.edit')}
            >
              <NavGlyph icon="nav/edit" />
            </Link>
          ),
        },
      ]}
    />
  );
}

/** The groups the account asked to join: the same table, each request's standing at the end */
function RequestsTable({ listings }: { listings: ListingView[] }) {
  const { t } = useI18n();
  return (
    <ListingTable
      listings={listings}
      highlightMine={false}
      showPosted={false}
      extra={[
        {
          key: 'status',
          head: t('lfg.col.status'),
          cell: (l) => <StandingBadge standing={viewerStanding(l)} />,
        },
      ]}
    />
  );
}
