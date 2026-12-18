import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { Fragment, useEffect, useState } from 'react';
import { newsPostsQuery } from '@/api/news';
import {
  Authors,
  BluePosts,
  CategoryTag,
  ForumIcon,
  Posted,
} from '@/components/news/newsParts/newsParts';
import { NewsPost } from '@/components/news/NewsPost/NewsPost';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { Pagination } from '@/components/ui/Pagination/Pagination';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { useI18n } from '@/i18n/useI18n';
import {
  categoryOptions,
  newsCategory,
  newsTopics,
  type NewsSearch,
  type NewsTopic,
} from '@/lib/news/news';
import styles from './NewsPage.module.css';

/** The filter's "All forums": no category */
const ALL_FORUMS = 0;

/**
 * News (the user's reference, 2026-12-06: their Blue Tracker page): Blizzard's posts on the
 * World of Warcraft forums, newest first, 50 a page, as topics (a topic's posts on the page
 * together). A forum dropdown (every sub-forum, under its group) narrows them. A topic's row
 * opens to its posts in full (NewsPost, asked for once opened); `?post=` opens the topic
 * holding that post on arrival (the home widget's links). The URL keeps the forum, the page
 * and the post.
 */
export function NewsPage({
  search,
  onSearch,
}: {
  search: NewsSearch;
  onSearch: (next: NewsSearch) => void;
}) {
  const { t } = useI18n();
  const page = search.page ?? 1;
  // A group or a forum the list lacks is no filter: all of them
  const category =
    search.category != null && newsCategory(search.category) ? search.category : undefined;
  const news = useQuery({
    ...newsPostsQuery({ page, categoryId: category }),
    placeholderData: keepPreviousData,
  });
  const topics = newsTopics(news.data?.posts ?? []);
  // A row the visitor opened or closed; else open when it holds `?post=`
  const [toggled, setToggled] = useState<Record<number, boolean>>({});
  const isOpen = (topic: NewsTopic) =>
    toggled[topic.topicId] ?? topic.posts.some((p) => p.id === search.post);

  // Arriving for a post: its topic into view, once the page is in
  const arrived = news.data && !news.isPlaceholderData;
  useEffect(() => {
    if (!arrived || !search.post) return;
    const row = document.querySelector(`[data-post-ids~="${search.post}"]`);
    row?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [arrived, search.post]);

  const pager = news.data && news.data.totalPages > 1 && (
    <Pagination
      page={news.data.page}
      totalPages={news.data.totalPages}
      total={news.data.total}
      unit="posts"
      onChange={(next) =>
        onSearch({ ...search, page: next > 1 ? next : undefined, post: undefined })
      }
    />
  );

  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <PageTitle className={styles.title}>
          <NavGlyph icon="nav/news" size="lg" />
          <span>{t('news.title')}</span>
        </PageTitle>
        <Muted className={styles.intro}>{t('news.intro')}</Muted>
      </header>

      <div className={styles.controls}>
        <span className={styles.filter}>
          <SeasonSelect
            label={t('news.forum')}
            options={[{ value: ALL_FORUMS, label: t('news.allCategories') }, ...categoryOptions()]}
            value={category ?? ALL_FORUMS}
            onChange={(v) => onSearch({ category: v === ALL_FORUMS ? undefined : v })}
          />
        </span>
        {pager}
      </div>

      {news.isError ? (
        <p className={styles.message} role="alert">
          {t('news.unavailable')}
        </p>
      ) : !news.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : !topics.length ? (
        <p className={styles.message}>{t('news.empty')}</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table} data-stale={news.isPlaceholderData || undefined}>
            <thead>
              <tr>
                <th scope="col" className={styles.colTopic}>
                  {t('news.topic')}
                </th>
                <th scope="col" className={styles.colForum}>
                  {t('news.forum')}
                </th>
                <th scope="col" className={styles.colDate}>
                  {t('news.date')}
                </th>
                <th scope="col" className={styles.colAuthor}>
                  {t('news.author')}
                </th>
              </tr>
            </thead>
            <tbody>
              {topics.map((topic) => {
                const open = isOpen(topic);
                return (
                  <Fragment key={topic.topicId}>
                    <tr
                      className={styles.row}
                      data-open={open || undefined}
                      data-post-ids={topic.posts.map((p) => p.id).join(' ')}
                    >
                      <td className={styles.colTopic}>
                        <span className={styles.topic}>
                          <button
                            type="button"
                            className={styles.toggle}
                            aria-expanded={open}
                            aria-label={t(open ? 'news.hide' : 'news.show', {
                              topic: topic.title,
                            })}
                            onClick={() =>
                              setToggled((was) => ({ ...was, [topic.topicId]: !open }))
                            }
                          >
                            <span className={styles.chevron} aria-hidden />
                            <ForumIcon id={topic.categoryId} />
                            <span className={styles.topicTitle}>{topic.title}</span>
                          </button>
                          <BluePosts topic={topic} />
                        </span>
                      </td>
                      <td className={styles.colForum}>
                        <CategoryTag id={topic.categoryId} />
                      </td>
                      <td className={styles.colDate}>
                        <Posted iso={topic.posts[0]!.createdAt} />
                      </td>
                      <td className={styles.colAuthor}>
                        <Authors topic={topic} />
                      </td>
                    </tr>
                    {open && (
                      <tr className={styles.details}>
                        <td colSpan={4}>
                          <div className={styles.posts}>
                            {topic.posts.map((p) => (
                              <NewsPost key={p.id} id={p.id} />
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pager && <div className={styles.bottom}>{pager}</div>}
    </Page>
  );
}
