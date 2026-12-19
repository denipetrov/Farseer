import { useState } from 'react';
import { factionIconUrl, resolveFaction, type FactionInput } from '@/lib/wow/factions';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { realmLabel } from '@/lib/wow/regions';
import { usePreferences } from '@/preferences/PreferencesProvider';
import type { IconSize } from '@/styles/iconSizes';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import styles from '@/components/character/lineParts.module.css';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { RollText } from '@/components/ui/RollText/RollText';

export interface GuildLineProps {
  name: string;
  /** Display name, or the slug when the data has no name */
  realm: string;
  /** API region code: `us`, `eu`, `kr`, `tw`, `cn` */
  region: string;
  /** The guild's logo URL from the data (Soulseeker's small copy; a new logo's original at first) */
  logo?: string | null;
  /**
   * The guild's faction, from sources that carry one (search suggestions, PvE raid and
   * boss boards). `null` shows `unknown.webp`; leave it out (`undefined`) when the source
   * has no faction field, and the faction slot is not shown.
   */
  faction?: FactionInput;
  size?: IconSize;
  /** The name in its faction's colour (the raid boards) */
  factionColored?: boolean;
}

/**
 * How a guild is shown everywhere, in the same shape as `CharacterLine`:
 *
 *   [logo]  Guild name          [faction]
 *           Realm · Region
 *
 * The logo is the URL the data gives; with none, or one that fails to load, it is
 * `info/unknown.webp`. The faction slot is shown only when the source carries a faction.
 */
export function GuildLine({
  name,
  realm,
  region,
  logo,
  faction,
  size = 'sm',
  factionColored,
}: GuildLineProps) {
  const { assetStyle: style } = usePreferences().preferences;
  const { t } = useI18n();
  const [failed, setFailed] = useState<string | null>(null);
  const showLogo = !!logo && failed !== logo;

  return (
    <span className={styles.row}>
      <span className={styles.icons}>
        {showLogo ? (
          <GameIcon
            src={logo}
            label={t('guild.logo', { name })}
            size={size}
            onError={() => setFailed(logo)}
          />
        ) : (
          <UnknownIcon label={t('unknown.guildLogo')} size={size} />
        )}
      </span>
      <span className={styles.text}>
        <span className={styles.first}>
          <span
            className={styles.name}
            // data-guild-faction, never data-faction: that one themes the page from the root
            data-guild-faction={factionColored ? resolveFaction(faction)?.slug : undefined}
          >
            <RollText>{name}</RollText>
          </span>
        </span>
        <span className={styles.second}>
          {realmLabel(realm)} · {regionLabel(t, region)}
        </span>
      </span>
      {faction !== undefined && (
        <span className={styles.end}>
          {factionIconUrl(faction, { style }) ? (
            <FactionIcon faction={faction} size={size} />
          ) : (
            <UnknownIcon label={t('unknown.faction')} size={size} />
          )}
        </span>
      )}
    </span>
  );
}
