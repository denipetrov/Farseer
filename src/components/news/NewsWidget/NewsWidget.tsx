import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Link } from '@tanstack/react-router';
import { newsPostsQuery } from '@/api/news';
import {
  Authors,
  BluePosts,
  CategoryTag,
  ForumIcon,
  Posted,
} from '@/components/news/newsParts/newsParts';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { newsTopics } from '@/lib/news/news';
import type { GameMode } from '@/lib/site/gameMode';
import { useSite } from '@/lib/site/site';
import styles from './NewsWidget.module.css';
import { RollText } from '@/components/ui/RollText/RollText';

/** Topics the widget shows: three rows of two */
const SHOWN = 6;

/**
 * A home's News (the user's reference, 2026-12-06: their Blue Tracker widget): the newest
 * topics Blizzard posted in, two a row, each its title, the count of Blizzard's posts in it,
 * its forum, the authors and when; a topic opens on the News page, its posts shown. "View
 * all" opens the page.
 */
export function NewsWidget({ mode }: { mode: GameMode }) {
  const { t } = useI18n();
  const site = useSite();
  const news = useQuery({ ...newsPostsQuery({}), placeholderData: keepPreviousData });
  const to = mode === 'pvp' ? '/$game/$locale/pvp/news' : '/$game/$locale/pve/news';
  const topics = newsTopics(news.data?.posts ?? []).slice(0, SHOWN);

  return (
    <WidgetFrame size="large" aria-label={t('news.title')}>
      <WidgetHeader>
        <WidgetTitle>
          <NavGlyph icon="nav/news" size="md" />
          <span>{t('news.title')}</span>
        </WidgetTitle>
        <Link className={styles.all} to={to} params={site}>
          <RollText>{t('news.viewAll')}</RollText>
          <span aria-hidden>→</span>
        </Link>
      </WidgetHeader>
      {news.isError ? (
        <p className={styles.message} role="alert">
          {t('news.unavailable')}
        </p>
      ) : !news.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : !topics.length ? (
        <p className={styles.message}>{t('news.empty')}</p>
      ) : (
        <ul className={styles.list}>
          {topics.map((topic) => (
            <li key={topic.topicId} className={styles.item}>
              <ForumIcon id={topic.categoryId} size="md" />
              <span className={styles.text}>
                <span className={styles.line}>
                  <Link
                    className={styles.title}
                    to={to}
                    params={site}
                    search={{ post: topic.posts[0]!.id }}
                  >
                    <RollText>{topic.title}</RollText>
                  </Link>
                  <BluePosts topic={topic} />
                </span>
                <span className={styles.meta}>
                  <CategoryTag id={topic.categoryId} />
                  <Authors topic={topic} />
                  <span aria-hidden>·</span>
                  <Posted iso={topic.posts[0]!.createdAt} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </WidgetFrame>
  );
}
