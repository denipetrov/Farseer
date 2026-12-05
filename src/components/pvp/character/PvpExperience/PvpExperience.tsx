import type { PvpCharacter, PvpHistoryEntry } from '@/api/pvp';
import { Hint } from '@/components/ui/Hint/Hint';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { useCompare } from '@/components/compare/compareContext';
import { useI18n } from '@/i18n/useI18n';
import {
  experienceCounts,
  rankOneTitles,
  seasonHistory,
  type ExperienceKey,
} from '@/lib/pvp/pvpCharacter';
import { iconUrl } from '@/lib/assets/assets';
import { PVP_RANKS, pvpRankIconUrl, type PvpRankId } from '@/lib/pvp/pvpRank';
import styles from './PvpExperience.module.css';

const rankArt = (id: PvpRankId) => pvpRankIconUrl(PVP_RANKS.find((r) => r.id === id)!);

/**
 * The emblem each count shows: Rank 1's, the Gladiator one's (Legend, Strategist and Battle
 * Mender share it), then each rated tier's own
 */
const EXPERIENCE_ART: Record<ExperienceKey, PvpRankId> = {
  'rank-one-shuffle': 'rank-one',
  'rank-one-arena': 'rank-one',
  'rank-one-blitz': 'rank-one',
  'rank-one-rbg': 'rank-one',
  gladiator: 'gladiator',
  legend: 'gladiator',
  strategist: 'gladiator',
  'battle-mender': 'gladiator',
  elite: 'elite',
  duelist: 'duelist',
  rival: 'rival',
  challenger: 'challenger',
  combatant: 'combatant',
};

/** The English expansion names Blizzard's titles use, as the site's expansion keys */
const EXPANSIONS: Record<string, number> = {
  Legion: 6,
  'Battle for Azeroth': 7,
  Shadowlands: 8,
  Dragonflight: 9,
  'The War Within': 10,
  Midnight: 11,
};

/**
 * Each expansion's logo (icons/expansions), by the English name Blizzard's titles give it
 * ("Warlords" in the Warlords of Draenor titles; older ones as named)
 */
const EXPANSION_ART: Record<string, string> = {
  Midnight: 'expansions/midnight',
  'The War Within': 'expansions/tww',
  Dragonflight: 'expansions/dragonflight',
  Shadowlands: 'expansions/shadowlands',
  'Battle for Azeroth': 'expansions/bfa',
  Legion: 'expansions/legion',
  Warlords: 'expansions/wod',
  'Warlords of Draenor': 'expansions/wod',
  'Mists of Pandaria': 'expansions/mop',
  Cataclysm: 'expansions/cataclysm',
  'Wrath of the Lich King': 'expansions/wotlk',
  'The Burning Crusade': 'expansions/tbc',
};

/**
 * The character's PvP experience (the user's design, 2026-12-01: three parts in one section):
 * - Rank One titles, by ladder: the Rank 1 emblem with the season's number on it;
 * - Experience: how many times the account earned the top titles;
 * - Season history: each season's best title, by expansion, the newest first.
 * Titles are achievements, so account-wide; each says when another character earned it.
 */
export function PvpExperience({ data }: { data: PvpCharacter }) {
  const { t } = useI18n();
  const history = data.pvpHistory;
  const titles = rankOneTitles(history);
  // In a comparison the section is shown even without titles, level with the other side's
  const comparing = useCompare() !== null;
  const counts = experienceCounts(history);
  const seasons = seasonHistory(history);
  if (!history.length) return <p className={styles.muted}>{t('pvpChar.noHistory')}</p>;

  return (
    <div className={styles.experience}>
      {(titles.length > 0 || comparing) && (
        <section className={styles.part} data-row="titles">
          <SectionTitle icon="nav/hall-of-fame">{t('pvpChar.rankOneTitles')}</SectionTitle>
          {!titles.length && <p className={styles.muted}>{t('pvpChar.noRankOne')}</p>}
          {titles.map((g) => (
            <div key={g.family}>
              <h4 className={styles.subTitle}>
                {t(`pvpChar.r1.${g.family}`)} ({g.titles.length})
              </h4>
              <ul className={styles.emblems}>
                {g.titles.map((title) => (
                  <li key={title.achievementId}>
                    <RankOneEmblem title={title} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {counts.length > 0 && (
        <section className={styles.part} data-row="counts">
          <SectionTitle icon="nav/leaderboards">{t('pvpChar.experience')}</SectionTitle>
          <ul className={styles.counts}>
            {counts.map(({ key, count }) => {
              const art = rankArt(EXPERIENCE_ART[key]);
              return (
                <li key={key} className={styles.count}>
                  <span className={styles.countArt}>
                    {art && <img src={art} alt="" draggable={false} />}
                    <span className={styles.countBadge}>{count}</span>
                  </span>
                  <span>
                    {key.startsWith('rank-one')
                      ? t(`pvpChar.exp.${key as 'rank-one-arena'}`)
                      : t(`pvpTier.${key as 'elite'}`)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {seasons.length > 0 && (
        <section className={styles.part} data-row="history">
          <SectionTitle icon="nav/archives">{t('pvpChar.seasonHistory')}</SectionTitle>
          {seasons.map((x) => (
            <div key={x.expansion ?? ''} className={styles.expansion}>
              <h4 className={styles.expansionName}>
                {x.expansion && EXPANSION_ART[x.expansion] && (
                  <img src={iconUrl(EXPANSION_ART[x.expansion]!)} alt="" draggable={false} />
                )}
                {x.expansion
                  ? EXPANSIONS[x.expansion] != null
                    ? t(`expansion.${EXPANSIONS[x.expansion]}` as 'expansion.11')
                    : x.expansion
                  : t('pvpChar.otherSeasons')}
              </h4>
              <ul className={styles.seasons}>
                {x.seasons.map((s) => {
                  const art = pvpRankIconUrl(s.rank);
                  return (
                    <li key={s.seasonNumber} className={styles.season}>
                      {art && <img src={art} alt="" draggable={false} />}
                      <span className={styles.seasonText}>
                        <span className={styles.muted}>
                          {t('pvpChar.season', { number: s.seasonNumber ?? '' })}
                        </span>
                        <strong data-rank={s.rank.id} title={s.best.name}>
                          {t(`pvpTier.${s.best.tier}` as 'pvpTier.elite')}
                        </strong>
                      </span>
                      {!s.best.earnedByThisCharacter && (
                        // The note on hover, focus or a tap: a mark, not a line of text
                        <Hint text={t('pvpChar.otherCharacter')} className={styles.info}>
                          <span aria-hidden>i</span>
                        </Hint>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

/** A Rank 1 title: the emblem with the season's id on it; the title and date on hover */
function RankOneEmblem({ title }: { title: PvpHistoryEntry }) {
  const { t, locale } = useI18n();
  const art = rankArt('rank-one');
  const when = new Date(title.completedAt).toLocaleDateString(locale.htmlLang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return (
    <HoverIcon
      label={title.name}
      className={styles.emblem}
      data={{ 'data-other': title.earnedByThisCharacter ? undefined : '' }}
      card={() => (
        <span className={styles.card}>
          <strong>{title.name}</strong>
          <span className={styles.muted}>{when}</span>
          {!title.earnedByThisCharacter && (
            <span className={styles.muted}>{t('pvpChar.otherCharacter')}</span>
          )}
        </span>
      )}
    >
      {art && <img src={art} alt="" draggable={false} />}
      {title.seasonId != null && <span className={styles.emblemNumber}>{title.seasonId}</span>}
    </HoverIcon>
  );
}
