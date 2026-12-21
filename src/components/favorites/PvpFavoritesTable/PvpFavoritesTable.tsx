import { ProfileGone } from '@/components/character/ProfileGone/ProfileGone';
import { profileGone } from '@/lib/pvp/profileStatus';
import { shownName } from '@/lib/character/characterNames';
import { LADDER_COLUMNS, type PvpBracket } from '@/lib/pvp/pvpBoards';
import type { PvpFavorite } from '@/api/favorites';
import type { PvpAltBracket } from '@/api/pvp';
import { PvpCharacterLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { ladderLabel, regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { relativeTime } from '@/lib/ui/relativeTime';
import { classColorKey, classIconUrl } from '@/lib/wow/classes';
import { factionIconUrl } from '@/lib/wow/factions';
import { heroTreeIconUrl } from '@/lib/wow/heroTalents';
import { raceIconUrl } from '@/lib/wow/races';
import { specIconUrl } from '@/lib/wow/specs';
import { usePreferences } from '@/preferences/PreferencesProvider';
import styles from './PvpFavoritesTable.module.css';

/**
 * The PvP Favorites page's characters, as a leaderboard shows its rows (the user,
 * 2026-12-15): race, class, spec and hero talent icons, the star, the name in the class
 * colour (to its page) and the realm beside it; then the best rating on each ladder in its
 * rank's colour (Shuffle and Blitz after the ladder's spec, the record on hover), the faction,
 * and when it last logged in.
 */
export function PvpFavoritesTable({ characters }: { characters: readonly PvpFavorite[] }) {
  const { t } = useI18n();
  const ladder = (bracket: PvpBracket) => ladderLabel(t, bracket);
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <colgroup>
          <col />
          {LADDER_COLUMNS.map((f) => (
            <col key={f} className={styles.colRating} />
          ))}
          <col className={styles.colFaction} />
          <col className={styles.colActive} />
        </colgroup>
        <thead className={styles.head}>
          <tr>
            <th scope="col" className={styles.thPlayer}>
              {t('widget.player')}
            </th>
            {LADDER_COLUMNS.map((f) => (
              <th key={f} scope="col">
                {ladder(f)}
              </th>
            ))}
            <th scope="col">{t('widget.faction')}</th>
            <th scope="col">{t('alts.lastActive')}</th>
          </tr>
        </thead>
        <tbody>
          {characters.map((c) => (
            <Row key={c.key} character={c} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ character: c }: { character: PvpFavorite }) {
  const { t, locale } = useI18n();
  const { assetStyle: style } = usePreferences().preferences;
  const race = c.raceId ?? c.race;
  const gender = c.gender ?? undefined;
  const cls = c.classId ?? c.class;
  const spec = c.specId ?? c.spec;
  const hero = c.heroTalentId ?? c.heroTalents;
  const faction = c.faction ?? undefined;
  return (
    <tr className={styles.row}>
      <td>
        <span className={styles.player}>
          <span className={styles.icons}>
            {raceIconUrl(race, gender, { style, faction }) ? (
              <RaceIcon race={race} gender={gender} faction={faction} />
            ) : (
              <UnknownIcon label={t('unknown.race')} />
            )}
            {classIconUrl(cls, { style }) ? (
              <ClassIcon cls={cls} />
            ) : (
              <UnknownIcon label={t('unknown.class')} />
            )}
            {specIconUrl(spec, cls) ? (
              <SpecIcon spec={spec} cls={cls} />
            ) : (
              <UnknownIcon label={t('unknown.spec')} />
            )}
            {heroTreeIconUrl(hero) ? (
              <HeroTalentIcon tree={hero} />
            ) : (
              <UnknownIcon label={t('unknown.heroTalent')} />
            )}
          </span>
          <span className={styles.who}>
            <FavoriteButton
              className={styles.star}
              target={{
                kind: 'pvp',
                character: { region: c.region, realm: c.realmSlug, name: c.characterName },
              }}
              name={c.characterName}
            />
            {/* Blizzard has no profile for it: greyed out, no link; the star stays, to remove it */}
            {profileGone(c.profileStatus) ? (
              <ProfileGone status={c.profileStatus} className={styles.name}>
                {shownName(c.characterName)}
              </ProfileGone>
            ) : (
              <span className={styles.nameLink}>
                <PvpCharacterLink
                  region={c.region}
                  realm={c.realmSlug}
                  name={c.characterName}
                  data-class-color={classColorKey(cls)}
                >
                  {c.characterName}
                </PvpCharacterLink>
              </span>
            )}
            <span className={styles.realm}>
              {c.realmName ?? c.realmSlug} · {regionLabel(t, c.region)}
            </span>
          </span>
        </span>
      </td>
      {LADDER_COLUMNS.map((f) => (
        <Rating key={f} best={c.brackets.find((b) => b.family === f)} cls={c.class} />
      ))}
      <td className={styles.faction}>
        {factionIconUrl(c.faction, { style }) ? (
          <FactionIcon faction={c.faction} />
        ) : (
          <UnknownIcon label={t('unknown.faction')} />
        )}
      </td>
      <td
        className={styles.active}
        title={c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString(locale.htmlLang) : undefined}
      >
        {c.lastLoginAt ? relativeTime(c.lastLoginAt, locale.htmlLang) : '—'}
      </td>
    </tr>
  );
}

/** A ladder's best rating in its rank's colour; Shuffle and Blitz after the ladder's spec */
function Rating({ best, cls }: { best: PvpAltBracket | undefined; cls: string | null }) {
  const { t, locale } = useI18n();
  if (!best) return <td className={styles.none}>–</td>;
  const spec = best.specId ?? best.spec;
  return (
    <td
      className={styles.rating}
      data-rank={rankForRating({ rating: best.rating, bracket: best.family }).id}
      title={t('alts.record', {
        won: best.won.toLocaleString(locale.htmlLang),
        lost: best.lost.toLocaleString(locale.htmlLang),
      })}
    >
      <span className={styles.ratingValue}>
        {spec != null && <SpecIcon spec={spec} cls={best.class ?? cls} size="sm" />}
        {best.rating.toLocaleString(locale.htmlLang)}
      </span>
    </td>
  );
}
