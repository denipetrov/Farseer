import { expansionsQuery } from '@/api/gameData';
import { useQuery } from '@/api/useQuery';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { forumIcon } from '@/lib/news/forumIcons';
import { categoryName, topicAuthors, type NewsTopic } from '@/lib/news/news';
import styles from './newsParts.module.css';
import { useDates } from '@/lib/ui/useDates';

/** A topic's forum category, as a tag ("General Discussion") */
export function CategoryTag({ id }: { id: number }) {
  return (
    <span className={styles.tag} title={categoryName(id)}>
      {categoryName(id)}
    </span>
  );
}

/**
 * A forum's icon (lib/news/forumIcons.ts), where the reference had a thumbnail: a class, our
 * own art drawn as it is (contained in the square, never backed), or a glyph. Decorative:
 * the forum's name is beside it.
 */
export function ForumIcon({ id, size = 'sm' }: { id: number; size?: 'sm' | 'md' }) {
  const { locale } = useI18n();
  // Newest first; loaded with the language's text
  const current = useQuery(expansionsQuery(locale.code)).data?.expansions[0]?.id;
  const icon = forumIcon(id, current);
  const src = icon.kind === 'art' ? iconUrl(icon.path) : undefined;
  return (
    <span className={styles.icon} data-size={size} aria-hidden>
      {icon.kind === 'class' && <ClassIcon cls={icon.cls} size={size} />}
      {src && (
        <img
          className={styles.art}
          data-wide={(icon.kind === 'art' && icon.wide) || undefined}
          src={src}
          alt=""
          loading="lazy"
        />
      )}
      {icon.kind === 'glyph' && <NavGlyph icon={icon.icon} size={size === 'md' ? 'lg' : 'sm'} />}
    </span>
  );
}

/** How many of Blizzard's posts the topic has on the page, when more than one */
export function BluePosts({ topic }: { topic: NewsTopic }) {
  const { t, locale } = useI18n();
  const count = topic.posts.length;
  if (count < 2) return null;
  const label = t('news.blizzardPosts', { count: count.toLocaleString(locale.htmlLang) });
  return (
    <span className={styles.count} title={label}>
      <NavGlyph icon="nav/news" />
      <span aria-hidden>{count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** The topic's Blizzard authors (newest first), in Blizzard blue */
export function Authors({ topic }: { topic: NewsTopic }) {
  return (
    <span className={styles.authors}>
      {topicAuthors(topic).map((name, i) => (
        <span key={name}>
          {i > 0 && ', '}
          <span className={styles.author}>{name}</span>
        </span>
      ))}
    </span>
  );
}

/** When the topic's newest post was made: "1 day ago", the date and time on hover */
export function Posted({ iso }: { iso: string | null }) {
  const dates = useDates();
  if (!iso) return <span className={styles.when}>–</span>;
  return (
    <time className={styles.when} dateTime={iso} title={dates.dateTime(iso)}>
      {dates.ago(iso)}
    </time>
  );
}
