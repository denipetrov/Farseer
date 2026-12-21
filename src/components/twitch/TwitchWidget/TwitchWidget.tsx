import { keepPreviousData } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { useState, type ReactNode } from 'react';
import { twitchStreamsQuery, type TwitchStream } from '@/api/twitch';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { WidgetFrame, WidgetHeader, WidgetTitle } from '@/components/widgets/Widget/Widget';
import { useI18n } from '@/i18n/useI18n';
import { MAX_TWITCH_FAVORITES, toggleFavorite } from '@/lib/twitch/favorites';
import { playerUrl, TWITCH_WOW_DIRECTORY } from '@/lib/twitch/twitch';
import { usePreferences } from '@/preferences/PreferencesProvider';
import styles from './TwitchWidget.module.css';
import { RollText } from '@/components/ui/RollText/RollText';

/**
 * Live on Twitch (the user, 2026-12-07; their reference: a "Featured Streams" widget): the
 * ten World of Warcraft streams with the most viewers right now in the site's language
 * (English filling a language with too few, marked so). The chosen stream on the left, the
 * ten on the right; choosing one puts it on the left.
 *
 * The player starts at once, muted, as on the reference (the user, 2026-12-07); choosing
 * another stream switches it.
 *
 * Favorites (the user, 2026-12-07): a star on each stream adds its streamer to the visitor's
 * favorites (the preferences, so localStorage), at most ten. Soulseeker puts the live ones
 * first, whatever their language or game. Offline favorites are listed under the streams, to
 * be removed there.
 */
export function TwitchWidget() {
  const { t, locale } = useI18n();
  const { preferences, setPreference } = usePreferences();
  const favorites = preferences.twitchFavorites;
  const streams = useQuery({
    ...twitchStreamsQuery(locale.code, favorites),
    // Starring changes the request: the list stays until the new one is in
    placeholderData: keepPreviousData,
  });
  const list = streams.data?.streams ?? [];
  const live = new Set(list.map((s) => s.login));
  const offline = favorites.filter((login) => !live.has(login));
  const toggle = (login: string) =>
    setPreference('twitchFavorites', toggleFavorite(favorites, login));
  const star = (s: { login: string; displayName: string }) => (
    <FavoriteStar
      name={s.displayName}
      on={favorites.includes(s.login)}
      full={favorites.length >= MAX_TWITCH_FAVORITES}
      onToggle={() => toggle(s.login)}
    />
  );
  const otherLanguage = (s: TwitchStream) => !!s.language && s.language !== streams.data?.language;
  const [chosen, setChosen] = useState<string>();
  // The chosen stream, or the first when it has ended (the list refreshes every two minutes)
  const current = list.find((s) => s.login === chosen) ?? list[0];

  return (
    <WidgetFrame size="large" aria-label={t('twitch.title')}>
      <WidgetHeader>
        <WidgetTitle>
          <NavGlyph icon="nav/live" size="md" />
          <span>{t('twitch.title')}</span>
        </WidgetTitle>
        <a
          className={styles.all}
          href={TWITCH_WOW_DIRECTORY}
          target="_blank"
          rel="noopener noreferrer"
        >
          <RollText>{t('twitch.viewAll')}</RollText>
          <NavGlyph icon="nav/external" />
        </a>
      </WidgetHeader>
      {streams.isError ? (
        <p className={styles.message} role="alert">
          {t('twitch.unavailable')}
        </p>
      ) : !streams.data ? (
        <div className={styles.skeleton} aria-busy />
      ) : !current ? (
        <p className={styles.message}>{t('twitch.empty')}</p>
      ) : (
        <div className={styles.body}>
          <div className={styles.main}>
            <div className={styles.stage}>
              <iframe
                className={styles.player}
                src={playerUrl(current.login, window.location.hostname)}
                title={current.displayName}
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
            <Caption stream={current} star={star(current)} otherLanguage={otherLanguage(current)} />
          </div>
          <div className={styles.side}>
            <div className={styles.scroller}>
              <ol className={styles.list}>
                {list.map((s) => (
                  <li key={s.login} className={styles.item}>
                    <button
                      type="button"
                      className={styles.row}
                      aria-current={s.login === current.login || undefined}
                      onClick={() => setChosen(s.login)}
                    >
                      {s.thumbnailUrl ? (
                        <img className={styles.thumb} src={s.thumbnailUrl} alt="" loading="lazy" />
                      ) : (
                        <span className={styles.thumb} />
                      )}
                      <span className={styles.rowText}>
                        <span className={styles.rowName}>{s.displayName}</span>
                        <span className={styles.rowTitle}>{s.title}</span>
                        <span className={styles.rowMeta}>
                          <Viewers stream={s} />
                          <Badges stream={s} otherLanguage={otherLanguage(s)} />
                        </span>
                      </span>
                    </button>
                    <span className={styles.itemStar}>{star(s)}</span>
                  </li>
                ))}
              </ol>
              {offline.length > 0 && (
                <div className={styles.offline}>
                  <h3 className={styles.offlineTitle}>{t('twitch.offlineFavorites')}</h3>
                  <ul className={styles.offlineList}>
                    {offline.map((login) => (
                      <li key={login} className={styles.offlineItem}>
                        <a
                          href={`https://www.twitch.tv/${login}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <RollText>{login}</RollText>
                        </a>
                        {star({ login, displayName: login })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </WidgetFrame>
  );
}

/** Under the player: the streamer (and the star), the stream's title and its viewers */
function Caption({
  stream,
  star,
  otherLanguage,
}: {
  stream: TwitchStream;
  star: ReactNode;
  otherLanguage: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className={styles.caption}>
      {stream.profileImageUrl && (
        <img loading="lazy" className={styles.avatar} src={stream.profileImageUrl} alt="" />
      )}
      <div className={styles.captionText}>
        <span className={styles.nameLine}>
          <a
            className={styles.name}
            href={stream.url}
            target="_blank"
            rel="noopener noreferrer"
            title={t('twitch.openChannel')}
          >
            <RollText>{stream.displayName}</RollText>
            <NavGlyph icon="nav/external" />
          </a>
          {star}
        </span>
        <span className={styles.title} title={stream.title}>
          {stream.title}
        </span>
        <span className={styles.rowMeta}>
          <Viewers stream={stream} />
          <Badges stream={stream} otherLanguage={otherLanguage} />
        </span>
      </div>
    </div>
  );
}

function Viewers({ stream }: { stream: TwitchStream }) {
  const { t, locale } = useI18n();
  return (
    <span className={styles.viewers}>
      <span className={styles.dot} aria-hidden />
      {t('twitch.viewers', { count: stream.viewerCount.toLocaleString(locale.htmlLang) })}
    </span>
  );
}

/**
 * A stream in another language than the site's: English filling it (explained on hover) or a
 * favorite. Another game than WoW (a favorite's); 18+.
 */
function Badges({ stream, otherLanguage }: { stream: TwitchStream; otherLanguage: boolean }) {
  const { t } = useI18n();
  return (
    <>
      {otherLanguage && (
        <span
          className={styles.badge}
          title={stream.source === 'fallback' ? t('twitch.fallback') : undefined}
        >
          {stream.language!.toUpperCase()}
        </span>
      )}
      {stream.gameName && stream.gameName !== WOW && (
        <span className={styles.game}>{stream.gameName}</span>
      )}
      {stream.isMature && (
        <span className={styles.badge} title={t('twitch.mature')}>
          18+
        </span>
      )}
    </>
  );
}

/** Twitch's name for the category the widget lists */
const WOW = 'World of Warcraft';

/** Star or unstar a streamer; at ten favorites a new one can't be starred (said on hover) */
function FavoriteStar({
  name,
  on,
  full,
  onToggle,
}: {
  name: string;
  on: boolean;
  full: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const blocked = !on && full;
  const label = blocked
    ? t('twitch.favoritesFull', { max: MAX_TWITCH_FAVORITES })
    : t(on ? 'twitch.unfavorite' : 'twitch.favorite', { name });
  return (
    <button
      type="button"
      className={styles.star}
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={blocked}
      onClick={onToggle}
    >
      <NavGlyph icon={on ? 'nav/star' : 'nav/star-outline'} />
    </button>
  );
}
