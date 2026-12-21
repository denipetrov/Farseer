import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { useAccount } from '@/api/account';
import { lfgListingsQuery, type ListingType } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import { typeKey } from '@/lib/lfg/lfgText';
import { useSite } from '@/lib/site/site';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { lfgButtonClass } from '@/components/lfg/LfgButton/lfgButtonClass';
import { ListingTable } from '@/components/lfg/ListingTable/ListingTable';
import styles from './LfgWidget.module.css';
import { RollText } from '@/components/ui/RollText/RollText';

/** The newest listings a home widget shows */
const SHOWN = 5;

/**
 * The homes' Looking for Group widget (the user, 2026-12-17), last on the PvP home and in the
 * PvE home's Mythic+ and Raids sections: the type's newest open listings as the browse page's
 * table, compact (no language, faction or posted; the viewer's rows marked, the poster's bell),
 * a link to all of them and, logged in, to post one. Full width.
 */
export function LfgWidget({ type }: { type: Extract<ListingType, 'pvp' | 'mplus' | 'raid'> }) {
  const { t } = useI18n();
  const site = useSite();
  const { enabled, loggedIn } = useAccount();
  const query = useQuery({
    ...lfgListingsQuery({ type, pageSize: SHOWN }),
    placeholderData: keepPreviousData,
  });
  const pvp = type === 'pvp';
  const browse = {
    to: pvp ? ('/$game/$locale/pvp/lfg' as const) : ('/$game/$locale/pve/lfg' as const),
    params: site,
    search: type === 'raid' ? { type } : {},
  };
  const title = `${t('lfg.title')} · ${t(typeKey(type))}`;
  const total = query.data?.total ?? 0;
  return (
    <WidgetFrame size="large" aria-label={title}>
      <WidgetHeader>
        <WidgetTitle>
          <NavGlyph icon="nav/lfg" size="md" />
          <span>
            {t('lfg.title')}
            <span className={styles.what}> · {t(typeKey(type))}</span>
          </span>
        </WidgetTitle>
        {enabled && loggedIn && (
          <Link
            className={lfgButtonClass('primary', styles.create)}
            to={pvp ? '/$game/$locale/pvp/lfg/new' : '/$game/$locale/pve/lfg/new'}
            params={site}
            search={{ type: pvp ? undefined : type }}
          >
            {t('lfg.create')}
          </Link>
        )}
        <Link className={styles.all} {...browse}>
          <RollText>{t('lfg.back')}</RollText>
          {total > SHOWN && <span className={styles.count}>({total})</span>}
          <span aria-hidden>→</span>
        </Link>
      </WidgetHeader>
      {query.isError ? (
        <p className={styles.message} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : !query.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : query.data.listings.length ? (
        <div className={styles.body}>
          <ListingTable listings={query.data.listings} compact />
        </div>
      ) : (
        <p className={styles.message}>{t('lfg.widget.empty')}</p>
      )}
    </WidgetFrame>
  );
}
