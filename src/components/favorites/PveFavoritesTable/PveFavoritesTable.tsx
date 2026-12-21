import { useQuery } from '@/api/useQuery';
import type { CSSProperties } from 'react';
import type { MplusFavorite } from '@/api/favorites';
import { useSeasonColors } from '@/lib/pve/mythic-plus/useSeasonColors';
import { mplusSeasonsQuery, type MplusDungeon } from '@/api/pve';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { DungeonHeads, DungeonTiles } from '@/components/pve/mythic-plus/DungeonTiles/DungeonTiles';
import { regionLabel } from '@/i18n/labels';
import { useI18n } from '@/i18n/useI18n';
import { scoreColor, type ScoreScale } from '@/lib/pve/mythic-plus/mplusScoreColor';
import { classColorKey, classIconUrl } from '@/lib/wow/classes';
import { factionIconUrl } from '@/lib/wow/factions';
import { raceIconUrl } from '@/lib/wow/races';
import { specIconUrl } from '@/lib/wow/specs';
import { usePreferences } from '@/preferences/PreferencesProvider';
import styles from './PveFavoritesTable.module.css';

/**
 * The PvE Favorites page's characters, as the PvP page's (PvpFavoritesTable) and a Mythic+
 * leaderboard show their rows (the user, 2026-12-15: one look on both pages): race, class and
 * spec icons, the star, the name in the class colour (to its page) and the realm beside it;
 * then its best run in each of the season's dungeons (the leaderboard's tiles), its score in
 * Raider.io's colour on the season's scale, and the faction.
 */
export function PveFavoritesTable({ characters }: { characters: readonly MplusFavorite[] }) {
  const { t } = useI18n();
  const seasons = useQuery(mplusSeasonsQuery()).data?.seasons;
  const dungeonsOf = (slug: string): readonly MplusDungeon[] =>
    seasons?.find((s) => s.slug === slug)?.dungeons ?? [];
  const colorsOf = useSeasonColors(characters.map((c) => c.season));
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <colgroup>
          <col />
          <col className={styles.colDungeons} />
          <col className={styles.colScore} />
          <col className={styles.colFaction} />
        </colgroup>
        <thead className={styles.head}>
          <tr>
            <th scope="col" className={styles.thPlayer}>
              {t('widget.player')}
            </th>
            <th scope="col">
              <DungeonHeads dungeons={dungeonsOf(characters[0]?.season ?? '')} />
              <span className="sr-only">{t('mplus.dungeons')}</span>
            </th>
            <th scope="col">{t('mplus.score')}</th>
            <th scope="col">{t('widget.faction')}</th>
          </tr>
        </thead>
        <tbody>
          {characters.map((c) => (
            <Row
              key={c.key}
              character={c}
              dungeons={dungeonsOf(c.season)}
              colors={colorsOf(c.season)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({
  character: c,
  dungeons,
  colors,
}: {
  character: MplusFavorite;
  dungeons: readonly MplusDungeon[];
  /** The season's score colours */
  colors: ScoreScale | null | undefined;
}) {
  const { t, locale } = useI18n();
  const { assetStyle: style } = usePreferences().preferences;
  const p = c.profile;
  const race = p.raceId ?? p.raceName;
  const cls = p.classId ?? p.className;
  const spec = p.specId ?? p.specName;
  const faction = c.faction ?? undefined;
  return (
    <tr className={styles.row}>
      <td>
        <span className={styles.player}>
          <span className={styles.icons}>
            {raceIconUrl(race, undefined, { style, faction }) ? (
              <RaceIcon race={race} gender={undefined} faction={faction} />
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
          </span>
          <span className={styles.who}>
            <FavoriteButton
              className={styles.star}
              target={{
                kind: 'pve',
                character: { region: c.region, realm: c.realmSlug, name: c.characterName },
              }}
              name={c.characterName}
            />
            <span className={styles.nameLink}>
              <PveCharacterLink
                region={c.region}
                realm={c.realmSlug}
                name={c.characterName}
                data-class-color={classColorKey(cls)}
              >
                {c.characterName}
              </PveCharacterLink>
            </span>
            <span className={styles.realm}>
              {c.realmName ?? c.realmSlug} · {regionLabel(t, c.region)}
            </span>
          </span>
        </span>
      </td>
      <td>
        <DungeonTiles dungeons={dungeons} runs={c.dungeonRuns} season={c.season} />
      </td>
      {/* In its colour on the season's scale (--score-color: from the data) */}
      <td
        className={styles.score}
        style={{ '--score-color': scoreColor(c.mythicScore, colors) } as CSSProperties}
      >
        {c.mythicScore.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 })}
      </td>
      <td className={styles.faction}>
        {factionIconUrl(c.faction, { style }) ? (
          <FactionIcon faction={c.faction} />
        ) : (
          <UnknownIcon label={t('unknown.faction')} />
        )}
      </td>
    </tr>
  );
}
