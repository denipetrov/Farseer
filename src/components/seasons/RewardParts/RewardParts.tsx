import type { ReactNode } from 'react';
import type { SeasonAchievement } from '@/api/seasonRewards';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { useI18n } from '@/i18n/useI18n';
import { wowheadAchievementUrl, wowheadItemUrl } from '@/lib/character/talents';
import { REWARDS_ICON, type AchievementMount, type RegionDates } from '@/lib/seasons/seasonRewards';
import styles from './RewardParts.module.css';

/** What both Seasons & Rewards pages share: the page, a section, the tables, the cards */

/**
 * The page: its title and line, the season picker (once the seasons are in), then the
 * message, a placeholder while loading, or the season (dimmed while the next one loads)
 */
export function RewardsShell({
  title,
  intro,
  controls,
  message,
  loading,
  stale,
  children,
}: {
  title: string;
  intro: string;
  controls: ReactNode;
  /** An error to show in place of the season */
  message: string | null;
  loading: boolean;
  stale: boolean;
  children: ReactNode;
}) {
  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <PageTitle className={styles.title}>
          <NavGlyph icon={REWARDS_ICON} size="lg" />
          <span>{title}</span>
        </PageTitle>
        <Muted className={styles.intro}>{intro}</Muted>
      </header>
      {controls && <div className={styles.controls}>{controls}</div>}
      {message ? (
        <p className={styles.message} role="alert">
          {message}
        </p>
      ) : loading ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <div className={styles.body} data-stale={stale || undefined}>
          {children}
        </div>
      )}
    </Page>
  );
}

/** The dates and the titles side by side on wide pages */
export function FactsRow({ children }: { children: ReactNode }) {
  return <div className={styles.facts}>{children}</div>;
}

/** A title's name in a table, after its faction's emblem when it is one faction's */
export function TitleName({
  faction,
  children,
}: {
  faction?: 'alliance' | 'horde' | null;
  children: ReactNode;
}) {
  return (
    <span className={styles.titleCell}>
      {faction && <FactionIcon faction={faction} size="sm" />}
      <span className={styles.titleName}>{children}</span>
    </span>
  );
}

/** A note in place of an empty section */
export function Empty({ children }: { children: ReactNode }) {
  return <Muted className={styles.empty}>{children}</Muted>;
}

export function RewardSection({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <SectionTitle icon={icon} as="h2">
        {title}
      </SectionTitle>
      {children}
    </section>
  );
}

/** A date in the site's language */
function useDate() {
  const { locale } = useI18n();
  const format = new Intl.DateTimeFormat(locale.htmlLang, { dateStyle: 'medium' });
  return (iso: string) => <time dateTime={iso}>{format.format(new Date(iso))}</time>;
}

/** The season's start and end in each region; nothing when no region has dates */
export function DatesTable({ dates }: { dates: readonly RegionDates[] }) {
  const { t } = useI18n();
  const date = useDate();
  if (!dates.length) return null;
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.region')}</th>
          <th scope="col">{t('season.started')}</th>
          <th scope="col">{t('season.ended')}</th>
        </>
      }
    >
      {dates.map((d) => (
        <tr key={d.region}>
          <th scope="row">{t(`region.${d.region}`)}</th>
          <td>{d.startsAt ? date(d.startsAt) : '—'}</td>
          <td>
            {d.endsAt ? (
              date(d.endsAt)
            ) : d.ongoing ? (
              <span className={styles.live}>{t('season.ongoing')}</span>
            ) : (
              '—'
            )}
          </td>
        </tr>
      ))}
    </RewardTable>
  );
}

/** A table in a bordered frame that scrolls sideways on narrow pages; `head` is a row's cells */
export function RewardTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Cards in equal columns, as many as fit */
export function RewardGrid({ children }: { children: ReactNode }) {
  return <ul className={styles.grid}>{children}</ul>;
}

/** A link to Wowhead in the site's language, in a new tab */
function WowheadLink({ href, name }: { href: string; name: string }) {
  const { t } = useI18n();
  return (
    <a
      className={styles.link}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={t('rewards.wowhead', { name })}
    >
      {name}
    </a>
  );
}

/**
 * A mount: Blizzard's render (as it comes, never filtered), its name linking to Wowhead by
 * the item that teaches it, and the achievement that awards it
 */
export function MountCard({ mount, achievement }: AchievementMount) {
  const { locale } = useI18n();
  const item = achievement.item;
  return (
    <li className={styles.card}>
      <div className={styles.art}>
        {mount.image ? (
          <img src={mount.image} alt={mount.name} loading="lazy" />
        ) : (
          <span className={styles.noArt} aria-hidden />
        )}
      </div>
      <div className={styles.caption}>
        <span className={styles.name}>
          {item ? (
            <WowheadLink href={wowheadItemUrl(item.id, locale.slug)} name={mount.name} />
          ) : (
            mount.name
          )}
        </span>
        <span className={styles.sub}>{achievement.name}</span>
      </div>
    </li>
  );
}

/**
 * A season's achievements: each one's name (linking to Wowhead), what it awards (the title,
 * the mount or the item, else Blizzard's own words), and an optional column of the caller's
 */
export function AchievementTable({
  achievements,
  extra,
}: {
  achievements: readonly SeasonAchievement[];
  extra?: { head: string; cell: (achievement: SeasonAchievement) => ReactNode };
}) {
  const { t, locale } = useI18n();
  const award = (a: SeasonAchievement) =>
    a.title ? (
      <TitleName>{a.title}</TitleName>
    ) : a.mount ? (
      t('rewards.mountNamed', { name: a.mount.name })
    ) : a.item ? (
      a.item.name
    ) : (
      (a.reward ?? '—')
    );
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.achievement')}</th>
          <th scope="col">{t('rewards.award')}</th>
          {extra && (
            <th scope="col" data-num>
              {extra.head}
            </th>
          )}
        </>
      }
    >
      {achievements.map((a, i) => (
        <tr key={a.achievementId ?? `n${i}`}>
          <th scope="row">
            {a.achievementId ? (
              <WowheadLink
                href={wowheadAchievementUrl(a.achievementId, locale.slug)}
                name={a.name}
              />
            ) : (
              a.name
            )}
          </th>
          <td>{award(a)}</td>
          {extra && <td data-num>{extra.cell(a)}</td>}
        </tr>
      ))}
    </RewardTable>
  );
}

/** A badge: the season's state */
export function Badge({ tone, children }: { tone: 'live'; children: ReactNode }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}
