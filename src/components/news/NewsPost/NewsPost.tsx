import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { ApiError } from '@/api';
import { newsPostQuery } from '@/api/news';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useI18n } from '@/i18n/useI18n';
import { forumHtml } from '@/lib/news/forumHtml';
import { relativeTime } from '@/lib/ui/relativeTime';
import { Posted } from '@/components/news/newsParts/newsParts';
import styles from './NewsPost.module.css';

/**
 * One of Blizzard's posts in full (`/news/forum-post`), asked for once shown: the author (the
 * forum's avatar, name in Blizzard blue, title), when it was posted and last edited, the
 * text as the forum renders it (only through `forumHtml`'s allow-list), and a link to it on
 * the forums.
 */
export function NewsPost({ id }: { id: number }) {
  const { t, locale } = useI18n();
  const post = useQuery(newsPostQuery(id));
  const html = useMemo(() => (post.data ? forumHtml(post.data.html) : null), [post.data]);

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
            <span title={new Date(p.updatedAt!).toLocaleString(locale.htmlLang)}>
              {' · '}
              {t('news.edited', { time: relativeTime(p.updatedAt!, locale.htmlLang) })}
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
