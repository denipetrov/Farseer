import { cx } from '@/lib/ui/cx';
import { profileGone, type ProfileStatus } from '@/lib/pvp/profileStatus';
import type { ReactNode } from 'react';
import { classColorKey, classIconUrl, type ClassInput } from '@/lib/wow/classes';
import { factionIconUrl, type FactionInput } from '@/lib/wow/factions';
import { heroTreeIconUrl, type HeroTreeInput } from '@/lib/wow/heroTalents';
import { raceIconUrl, type GenderInput, type RaceInput } from '@/lib/wow/races';
import { regionLabel } from '@/i18n/labels';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';
import { realmLabel } from '@/lib/wow/regions';
import { shownName } from '@/lib/character/characterNames';
import { specIconUrl, type SpecInput } from '@/lib/wow/specs';
import { usePreferences } from '@/preferences/PreferencesProvider';
import type { IconSize } from '@/styles/iconSizes';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import styles from '@/components/character/lineParts.module.css';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { PveCharacterLink, PvpCharacterLink } from '@/components/character/characterLinks';
import type { CharacterMode } from '@/components/character/characterOverlayContext';

export interface CharacterLineProps {
  name: string;
  /** Shown as `<span className={styles.guild}>` after the name, when the data has one */
  guild?: string | null;
  /** Display name, or the slug when the data has no name ("burning-legion" → "Burning Legion") */
  realm: string;
  /** API region code: `us`, `eu`, `kr`, `tw`, `cn` */
  region: string;
  faction?: FactionInput;
  race?: RaceInput;
  /** Absent on Mythic+ data and search suggestions: the portrait falls back to male */
  gender?: GenderInput;
  /** Prefer the id (`classId`) */
  cls?: ClassInput;
  /** Prefer the id (`specId`); a name needs `cls` */
  spec?: SpecInput;
  /** Prefer the id (`heroTalentId`); null on Mythic+ characters */
  heroTalent?: HeroTreeInput;
  /**
   * Whether the hero talent slot is shown. PvE characters leave it out: the API never
   * gives their hero talent, and it isn't needed there.
   */
  showHeroTalent?: boolean;
  /** Whether the faction slot is shown (the LFG rows leave it out: the listing has its own) */
  showFaction?: boolean;
  /**
   * Makes the name a link to the character (the overlay on desktop, its page on a phone), on
   * this side; `realm` is the realm's slug (the line's `realm` may be its display name)
   */
  link?: { mode: CharacterMode; realm: string };
  /** After the name (and guild) on the first line: the LFG leader's rating */
  afterName?: ReactNode;
  size?: IconSize;
  /** Blizzard has no profile for it (PvP): the name greyed out, never a link */
  profileStatus?: ProfileStatus | null;
}

/**
 * How a character is shown everywhere (search, boards, rosters):
 *
 *   [race] [class] [spec] [hero talent]  Name <span className={styles.guild}>          [faction]
 *                                        Realm · Region
 *
 * PvE leaves out the hero talent slot (`showHeroTalent={false}`).
 *
 * Every slot is always filled: an icon the data doesn't give (an unenriched PvP character
 * has no race, class or spec), or a value with no file, shows
 * `info/unknown.webp`. So rows keep one shape and names line up in lists. The faction sits
 * at the far right of the row (`showFaction={false}` leaves it out). The name is in the class
 * colour.
 */
export function CharacterLine({
  name,
  guild,
  realm,
  region,
  faction,
  race,
  gender,
  cls,
  spec,
  heroTalent,
  showHeroTalent = true,
  showFaction = true,
  afterName,
  link,
  size = 'sm',
  profileStatus,
}: CharacterLineProps) {
  const { assetStyle: style } = usePreferences().preferences;
  const { t } = useI18n();
  const unknown = (key: MessageKey) => <UnknownIcon label={t(key)} size={size} />;

  return (
    <span className={styles.row}>
      <span className={styles.icons}>
        {raceIconUrl(race, gender, { style, faction }) ? (
          <RaceIcon race={race} gender={gender} faction={faction} size={size} />
        ) : (
          unknown('unknown.race')
        )}
        {classIconUrl(cls, { style }) ? (
          <ClassIcon cls={cls} size={size} />
        ) : (
          unknown('unknown.class')
        )}
        {specIconUrl(spec, cls) ? (
          <SpecIcon spec={spec} cls={cls} size={size} />
        ) : (
          unknown('unknown.spec')
        )}
        {!showHeroTalent ? null : heroTreeIconUrl(heroTalent) ? (
          <HeroTalentIcon tree={heroTalent} size={size} />
        ) : (
          unknown('unknown.heroTalent')
        )}
      </span>
      <span className={styles.text}>
        <span className={styles.first}>
          {profileGone(profileStatus) ? (
            <span className={cx(styles.name, styles.gone)} title={t(`profile.${profileStatus}`)}>
              {shownName(name)}
            </span>
          ) : link ? (
            <NameLink link={link} region={region} name={name} cls={cls} />
          ) : (
            <span className={styles.name} data-class-color={classColorKey(cls)}>
              {shownName(name)}
            </span>
          )}
          {guild && <span className={styles.guild}>&lt;{guild}&gt;</span>}
          {afterName}
        </span>
        <span className={styles.second}>
          {realmLabel(realm)} · {regionLabel(t, region)}
        </span>
      </span>
      {showFaction && (
        <span className={styles.end}>
          {factionIconUrl(faction, { style }) ? (
            <FactionIcon faction={faction} size={size} />
          ) : (
            unknown('unknown.faction')
          )}
        </span>
      )}
    </span>
  );
}

/** The name as a link to the character, on the side `link` names */
function NameLink({
  link,
  region,
  name,
  cls,
}: {
  link: { mode: CharacterMode; realm: string };
  region: string;
  name: string;
  cls?: ClassInput;
}) {
  const Linked = link.mode === 'pvp' ? PvpCharacterLink : PveCharacterLink;
  return (
    <Linked
      region={region}
      realm={link.realm}
      name={name}
      className={`${styles.name} ${styles.nameLink}`}
      data-class-color={classColorKey(cls)}
    >
      {name}
    </Linked>
  );
}
