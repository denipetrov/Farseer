import { useNumber } from '@/lib/ui/useNumber';
import { useQueries } from '@/api/useQuery';
import {
  isPvpBoard,
  isTitleBracket,
  pvpCutoffsQuery,
  type PvpCharacter,
  type PvpCharacterBracket,
  type PvpCutoffs,
  type TitleBracket,
} from '@/api/pvp';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { Hint } from '@/components/ui/Hint/Hint';
import { useCompare } from '@/components/compare/compareContext';
import { PvpRankIcon } from '@/components/pvp/PvpRankIcon/PvpRankIcon';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { useI18n } from '@/i18n/useI18n';
import { bracketGroups, bracketRecord, ladderHistory, rankOneCutoff } from '@/lib/pvp/pvpCharacter';
import { iconUrl } from '@/lib/assets/assets';
import { rankForRating } from '@/lib/pvp/pvpRank';
import { winRateTier } from '@/lib/pvp/winRate';
import styles from './PvpSeasonStats.module.css';

/**
 * The season's ladders (the user's design, 2026-12-01): each bracket under its own title and
 * picture (icons/pvp/brackets: 2v2, 3v3, RBG, Solo Shuffle, Blitz), Shuffle and Blitz a row
 * per spec. Each row: the spec's icon (Shuffle, Blitz) or the class's (2v2, 3v3, RBG) and
 * the rank's emblem (the user, 2026-12-01), the rank's name and
 * the rating in its colour, the place on the ladder, wins and losses (Shuffle's rounds) with
 * the share won, and the highest rating ever (2v2 and 3v3: Blizzard keeps no other).
 *
 * A rating within this season's Rank 1 range (`/pvp/cutoffs` of the character's region: the
 * user, 2026-12-01) shows as Rank 1: the Rank 1 emblem, an "i" on it saying so.
 */
export function PvpSeasonStats({ data }: { data: PvpCharacter }) {
  const { t } = useI18n();
  const groups = bracketGroups(data.brackets);
  // The cutoffs of the ladders played that award a title, in the character's region
  const board = isPvpBoard(data.region) && data.region !== 'world' ? data.region : null;
  const titled = groups.map((g) => g.kind).filter((k): k is TitleBracket => isTitleBracket(k));
  const answers = useQueries({
    queries: titled.map((kind) => ({
      ...pvpCutoffsQuery(board ?? 'us', kind),
      enabled: board != null,
    })),
  });
  const cutoffs = new Map<string, PvpCutoffs | undefined>(
    titled.map((kind, i) => [kind, answers[i]?.data]),
  );
  // In a comparison: the brackets only the other side played, titled and empty here, so each
  // bracket's rows stay level with the other side's
  const other = useCompare();
  const missing = other
    ? [...other.bracketKinds].filter((k) => !groups.some((g) => g.kind === k))
    : [];
  return (
    <section className={styles.stats}>
      <SectionTitle icon="nav/rating">{t('pvpChar.seasonStats')}</SectionTitle>
      {!groups.length && <p className={styles.muted}>{t('pvpChar.noRatings')}</p>}
      {groups.map((g) => {
        const art = iconUrl(`pvp/brackets/${g.kind}`);
        return (
          <div key={g.kind} className={styles.group} data-kind={g.kind}>
            <h4 className={styles.groupTitle}>
              {art && <img loading="lazy" src={art} alt="" draggable={false} />}
              {t(`bracket.${g.kind}`)}
            </h4>
            <ul className={styles.rows}>
              {g.rows.map((b) => (
                <Row
                  key={b.bracket}
                  bracket={b}
                  data={data}
                  cutoff={rankOneCutoff(b, cutoffs.get(g.kind), data.character.faction)}
                />
              ))}
            </ul>
          </div>
        );
      })}
      {missing.map((kind) => {
        const art = iconUrl(`pvp/brackets/${kind}`);
        return (
          <div key={kind} className={styles.group} data-kind={kind}>
            <h4 className={styles.groupTitle}>
              {art && <img loading="lazy" src={art} alt="" draggable={false} />}
              {t(`bracket.${kind}`)}
            </h4>
            <p className={styles.notRated}>{t('pvpChar.notRated')}</p>
          </div>
        );
      })}
    </section>
  );
}

function Row({
  bracket: b,
  data,
  cutoff,
}: {
  bracket: PvpCharacterBracket;
  data: PvpCharacter;
  /** The ladder's Rank 1 cutoff this season; null when it has none or it is unknown */
  cutoff: number | null;
}) {
  const { t, locale } = useI18n();
  const num = useNumber();
  const rank = rankForRating({
    rating: b.rating,
    history: ladderHistory(data.pvpHistory, b.bracket),
    seasonId: data.seasonId,
    rankOneCutoff: cutoff,
    bracket: b.bracket,
  });
  // A tier added since the last deploy: its own name
  const rankName = rank.id === 'other' ? rank.name : t(`pvpTier.${rank.id}`);
  const inRankOne = rank.id === 'rank-one';
  const record = bracketRecord(b);
  const highest =
    b.bracket === '2v2' || b.bracket === '3v3' ? (data.highestRatings?.[b.bracket] ?? null) : null;
  const arena = !b.specialization;
  return (
    <li className={styles.row} data-rank={rank.id}>
      {/* The spec's icon (Shuffle, Blitz) or the class's (2v2, 3v3, RBG), then the rank's emblem */}
      <span className={styles.icon}>
        {arena ? (
          <ClassIcon cls={data.character.class.id} size="md" />
        ) : (
          <SpecIcon spec={b.specialization!.id} cls={data.character.class.id} size="md" />
        )}
        {inRankOne ? (
          // The Rank 1 emblem, its "i" telling why (the title comes at the season's end)
          <span className={styles.rankOne}>
            <PvpRankIcon rank={rank} label={t('pvpTier.rank-one')} size="md" />
            <Hint text={t('pvpChar.inRankOne')} className={styles.rankOneInfo}>
              <span aria-hidden>i</span>
            </Hint>
          </span>
        ) : (
          <PvpRankIcon rank={rank} label={rankName} size="md" />
        )}
      </span>
      <span className={styles.label}>
        <span className={styles.tier}>{rankName}</span>
      </span>
      <span className={styles.ratingCell}>
        <strong className={styles.rating}>{b.rating}</strong>
        <Trend rating={b.rating} previous={b.previousRating} />
      </span>
      <dl className={styles.facts}>
        {b.rank != null && (
          <div>
            <dt>{t('pvpChar.rank')}</dt>
            <dd className={styles.place}>#{num(b.rank)}</dd>
          </div>
        )}
        <div>
          <dt>{t('pvpChar.winLoss')}</dt>
          <dd>
            <span className={styles.won}>{num(record.won)}</span>
            <span className={styles.muted}> - </span>
            <span className={styles.lost}>{num(record.lost)}</span>
            {record.share != null && (
              // The leaderboards' win rate colours (winRateTier): red, grey, green
              <span className={styles.share} data-tier={winRateTier(record.share)}>
                {' '}
                (
                {record.share.toLocaleString(locale.htmlLang, {
                  style: 'percent',
                  maximumFractionDigits: 1,
                })}
                )
              </span>
            )}
          </dd>
        </div>
        {highest != null && (
          <div>
            <dt>{t('pvpChar.highest')}</dt>
            <dd data-rank={rankForRating({ rating: highest, bracket: b.bracket }).id}>{highest}</dd>
          </div>
        )}
      </dl>
    </li>
  );
}

/**
 * The rating against Rankwarden's previous one (the user, 2026-12-01): a green triangle up
 * or a red one down, and by how much; nothing when unchanged or unknown
 */
function Trend({ rating, previous }: { rating: number; previous: number | null }) {
  const { t } = useI18n();
  const fmt = useNumber();
  const diff = previous == null ? 0 : rating - previous;
  if (!diff) return null;
  const up = diff > 0;
  const label = t(up ? 'widget.trendUp' : 'widget.trendDown', {
    diff: fmt(Math.abs(diff)),
    previous: fmt(previous!),
  });
  return (
    <span className={styles.trend} data-direction={up ? 'up' : 'down'} title={label}>
      <span className={styles.arrow} aria-hidden />
      <span aria-hidden>
        {up ? '+' : '−'}
        {fmt(Math.abs(diff))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
