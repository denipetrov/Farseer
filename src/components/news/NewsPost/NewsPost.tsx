import { useQuery } from '@/api/useQuery';
import { useMemo, useSyncExternalStore } from 'react';
import { ApiError } from '@/api';
import { newsPostQuery } from '@/api/news';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import { forumHtml } from '@/lib/news/forumHtml';
import { Posted } from '@/components/news/newsParts/newsParts';
import styles from './NewsPost.module.css';
import { useDates } from '@/lib/ui/useDates';

/**
 * One of Blizzard's posts in full (`/news/forum-post`), asked for once shown: the author (the
 * forum's avatar, name in Blizzard blue, title), when it was posted and last edited, the
 * text as the forum renders it (only through `forumHtml`'s allow-list), and a link to it on
 * the forums.
 *
 * The text is sanitized in the browser only: `forumHtml` needs the DOM, which the server has
 * none of (it threw `DOMParser is not defined` on every server-rendered post). The server and
 * the hydrating render both leave the body out, so they match; the browser then adds it.
 */
const subscribeNever = () => () => {};

export function NewsPost({ id }: { id: number }) {
  const dates = useDates();
  const { t } = useI18n();
  const post = useQuery(newsPostQuery(id));
  const inBrowser = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const html = useMemo(
    () => (inBrowser && post.data ? forumHtml(post.data.html) : null),
    [inBrowser, post.data],
  );

  if (post.isError)
    return (
      <p className={styles.message} role="alert">
        {post.error instanceof ApiError && post.error.status === 404
          ? t('news.postGone')
          : t('news.postUnavailable')}
      </p>
    );
  if (!post.data) return <LoadingDots />;

  const p = post.data;
  const edited =
    p.updatedAt && p.createdAt && Date.parse(p.updatedAt) - Date.parse(p.createdAt) > 60_000;
  return (
    <article className={styles.post}>
      <header className={styles.head}>
        {p.avatarUrl && <img className={styles.avatar} src={p.avatarUrl} alt="" loading="lazy" />}
        <span className={styles.who}>
          <span className={styles.author}>{p.author}</span>
          {p.authorTitle && <span className={styles.title}>{p.authorTitle}</span>}
        </span>
        <span className={styles.when}>
          <Posted iso={p.createdAt} />
          {edited && (
            <span title={dates.dateTime(p.updatedAt!)}>
              {' · '}
              {t('news.edited', { time: dates.ago(p.updatedAt!) })}
            </span>
          )}
        </span>
      </header>
      {html && (
        <div
          className={styles.body}
          // forumHtml's allow-list output: no scripts, handlers, styles or frames
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
      <footer className={styles.foot}>
        <a className={styles.link} href={p.url} target="_blank" rel="noopener noreferrer">
          {t('news.onForum')}
          <NavGlyph icon="nav/external" />
        </a>
      </footer>
    </article>
  );
}
