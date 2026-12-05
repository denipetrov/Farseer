import { useQueries, useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { bossIconUrl, bossName, raidIconUrl, raidName, type Raid } from '@/api/pve';
import {
  pveGuildQuery,
  pveGuildRaidQuery,
  type GuildRef,
  type PveGuildEncounter,
  type PveGuildRaidRanks,
  type PveGuildSummary,
} from '@/api/pveGuild';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { DifficultyIcon } from '@/components/pve/raids/raidParts/raidParts';
import { SeasonSelect } from '@/components/ui/SeasonSelect/SeasonSelect';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { UnknownIcon } from '@/components/icons/UnknownIcon/UnknownIcon';
import { useI18n } from '@/i18n/useI18n';
import { RAID_DIFFICULTIES, type RaidDifficulty } from '@/lib/pve/raids/raids';
import { relativeTime } from '@/lib/ui/relativeTime';
import {
  guildCuttingEdge,
  guildDefaultExpansion,
  guildDifficultyRows,
  guildExpansions,
  guildKillRows,
  raidEnd,
  type GuildDifficultyRow,
  type GuildKills,
} from '@/lib/pve/guild/guild';
import { GuildBossKill } from '@/components/pve/guild/GuildBossKill/GuildBossKill';
import card from '@/components/pve/raidCard.module.css';
import styles from './GuildRaids.module.css';

/**
 * The guild's Raid Progression (the user's reference, Raider.io's guild page; 2026-12-04):
 * a dropdown of the expansions (the current one first shown), then the expansion's raids,
 * newest first, each with [CE] when earned, then a row per difficulty killed on: "8/8 M" and
 * the guild's world and region ranks (no realm: the user, 2026-12-04). A row opens to the
 * raid's bosses, each kill to the group that made it.
 *
 * The summary holds the current expansion's raids only; any other raid is read from its
 * kills per difficulty (`raidEncounters`, three asks a raid, the same the bosses list reads).
 */
export function GuildRaids({
  guild,
  summary,
  catalogue,
  expansion: sharedExpansion,
  onExpansion,
}: {
  guild: GuildRef;
  summary: PveGuildSummary;
  catalogue: readonly Raid[] | undefined;
  /** The comparison's expansion, both sides' (null: each guild's current one) */
  expansion?: number | null;
  onExpansion?: (id: number) => void;
}) {
  const { t } = useI18n();
  const [ownChoice, setOwnChoice] = useState<number | null>(null);
  const chosen = onExpansion ? (sharedExpansion ?? null) : ownChoice;
  const setChosen = onExpansion ?? setOwnChoice;
  if (!catalogue) return <LoadingDots />;
  const expansions = guildExpansions(catalogue, summary.region);
  const shown = chosen ?? guildDefaultExpansion(expansions, summary);
  const expansion = expansions.find((x) => x.id === shown);
  return (
    <section className={`${card.raids} ${styles.raids}`}>
      <header className={card.head}>
        <SectionTitle icon="nav/bosses">{t('guild.tab.raids')}</SectionTitle>
        {expansion && (
          <span className={card.picker}>
            <SeasonSelect
              label={t('filter.expansion')}
              options={expansions.map((x) => ({
                value: String(x.id),
                label: t(`expansion.${x.id}` as 'expansion.11'),
              }))}
              value={String(expansion.id)}
              onChange={(v) => setChosen(Number(v))}
            />
          </span>
        )}
      </header>
      {expansion?.raids.length ? (
        expansion.raids.map((raid, i) => (
          <RaidCard key={raid.slug} guild={guild} summary={summary} raid={raid} first={i === 0} />
        ))
      ) : (
        <p className={card.note}>{t('guild.noRaids')}</p>
      )}
    </section>
  );
}

/**
 * One guild's progress in one raid, as its page's card (the user, 2026-12-04: the raid's Boss
 * Rankings rows open to it): its summary asked for, then RaidCard, the hardest difficulty
 * open. Its bosses and kills open as on the guild's page.
 */
export function GuildRaidProgress({ guild, raid }: { guild: GuildRef; raid: Raid }) {
  const { t } = useI18n();
  const summary = useQuery(pveGuildQuery(guild));
  if (summary.isError)
    return (
      <p className={card.none} role="alert">
        {t('widget.unavailable')}
      </p>
    );
  if (!summary.data) return <LoadingDots />;
  return <RaidCard guild={guild} summary={summary.data} raid={raid} first />;
}

/**
 * A raid: from the summary when it has it (a raid over asks for its Mythic kills too, to
 * date the [CE]), else from its kills on each difficulty
 */
function RaidCard({
  guild,
  summary,
  raid,
  first,
}: {
  guild: GuildRef;
  summary: PveGuildSummary;
  raid: Raid;
  first: boolean;
}) {
  const { t, names } = useI18n();
  const progress = summary.raidProgression[raid.slug];
  const end = raidEnd(raid, summary.region);
  const fullMythic = !!progress && progress.mythic_bosses_killed >= progress.total_bosses;
  const asked: readonly RaidDifficulty[] = progress
    ? end && fullMythic
      ? ['mythic']
      : []
    : RAID_DIFFICULTIES;
  const answers = useQueries({
    queries: asked.map((d) => pveGuildRaidQuery(guild, raid.slug, d)),
  });
  const kills: GuildKills = Object.fromEntries(
    asked.flatMap((d, i) => {
      const data = answers[i]?.data;
      return data ? [[d, data.encounters]] : [];
    }),
  );
  const pending = !progress && answers.some((a) => a.isPending);
  const failed = !progress && answers.some((a) => a.isError);
  const rows: GuildDifficultyRow[] = progress
    ? guildDifficultyRows(progress, summary.raidRankings[raid.slug])
    : guildKillRows(raid, kills);
  const icon = raidIconUrl(raid);
  return (
    <div className={card.raid}>
      <div className={`${card.raidHead} ${styles.row}`}>
        <h4 className={card.raidName}>
          {icon ? <GameIcon src={icon} label="" /> : <UnknownIcon label="" />}
          <span className={card.raidTitle}>
            <span>{raidName(names, raid)}</span>
            {guildCuttingEdge(raid, end, progress, kills.mythic) && (
              <span className={card.curve} data-kind="ce">
                [{t('pveChar.ce')}]
              </span>
            )}
          </span>
        </h4>
        <span className={card.column}>{t('pveChar.raid.progress')}</span>
        <span className={card.column}>{t('region.world')}</span>
        <span className={card.column} data-col="region">
          {t('widget.region')}
        </span>
      </div>
      {pending ? (
        <div className={styles.pending} aria-busy />
      ) : failed ? (
        <p className={card.none} role="alert">
          {t('widget.unavailable')}
        </p>
      ) : rows.length ? (
        rows.map((row, j) => (
          <Difficulty
            key={row.difficulty}
            guild={guild}
            raid={raid}
            difficulty={row.difficulty}
            killed={row.killed}
            total={row.total}
            ranks={row.ranks}
            // The first raid's hardest difficulty open, as on Raider.io
            initiallyOpen={first && j === 0}
          />
        ))
      ) : (
        <p className={card.none}>{t('pveChar.raid.noKills')}</p>
      )}
    </div>
  );
}

/** A difficulty's row, opening to the raid's bosses there (asked for once opened) */
function Difficulty({
  guild,
  raid,
  difficulty,
  killed,
  total,
  ranks,
  initiallyOpen,
}: {
  guild: GuildRef;
  raid: Raid;
  difficulty: RaidDifficulty;
  killed: number;
  total: number;
  ranks: Pick<PveGuildRaidRanks, 'world' | 'region'> | null;
  initiallyOpen: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details
      className={card.difficulty}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className={`${card.row} ${styles.row}`}>
        <span className={card.name}>
          <span className={card.chevron} aria-hidden="true" />
          <DifficultyIcon difficulty={difficulty} />
          {t(`difficulty.${difficulty}`)}
        </span>
        <span className={card.cell}>
          <span className={card.progress}>
            {killed}/{total} {t(`difficulty.short.${difficulty}`)}
          </span>
        </span>
        <Rank value={ranks?.world} />
        <Rank value={ranks?.region} col="region" />
      </summary>
      {open && <Bosses guild={guild} raid={raid} difficulty={difficulty} />}
    </details>
  );
}

/** A rank, "1" in the Rank 1 colour; a dash when unranked (0) */
function Rank({ value, col }: { value: number | undefined; col?: 'region' }) {
  const { locale } = useI18n();
  return (
    <span
      className={`${card.cell} ${styles.rank}`}
      data-col={col}
      data-top={value === 1 || undefined}
    >
      {value ? value.toLocaleString(locale.htmlLang) : '—'}
    </span>
  );
}

/** The raid's bosses in its order: each kill with when, opening to its group; the rest muted */
function Bosses({
  guild,
  raid,
  difficulty,
}: {
  guild: GuildRef;
  raid: Raid;
  difficulty: RaidDifficulty;
}) {
  const { t, names } = useI18n();
  const query = useQuery(pveGuildRaidQuery(guild, raid.slug, difficulty));
  if (query.isError)
    return (
      <p className={card.none} role="alert">
        {t('widget.unavailable')}
      </p>
    );
  if (!query.data) return <div className={styles.pending} aria-busy />;
  const kills = new Map(query.data.encounters.map((e) => [e.slug, e]));
  return (
    <ul className={card.bosses}>
      {raid.encounters.map((boss) => {
        const art = bossIconUrl(raid, boss);
        const kill = kills.get(boss.slug);
        const label = (
          <span className={card.name}>
            {art ? <GameIcon src={art} label="" size="sm" /> : <UnknownIcon label="" size="sm" />}
            <span className={card.bossName}>{bossName(names, raid, boss)}</span>
          </span>
        );
        return kill ? (
          <li key={boss.slug}>
            <BossKill
              guild={guild}
              raid={raid}
              boss={boss.slug}
              difficulty={difficulty}
              kill={kill}
            >
              {label}
            </BossKill>
          </li>
        ) : (
          <li key={boss.slug} className={styles.bossRow}>
            {label}
            <span className={`${card.cell} ${styles.when}`}>{t('guild.notKilled')}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A boss killed: when (as Raider.io, in the progress column), the guild's world and region
 * ranks on the boss (Soulseeker's, top 50 each); opens to the kill's group,
 * asked for once opened
 */
function BossKill({
  guild,
  raid,
  boss,
  difficulty,
  kill,
  children,
}: {
  guild: GuildRef;
  raid: Raid;
  boss: string;
  difficulty: RaidDifficulty;
  kill: PveGuildEncounter;
  children: ReactNode;
}) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const at = kill.defeatedAt;
  return (
    <details className={styles.boss} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={styles.bossRow} data-killed>
        <span className={styles.bossName}>
          <span className={card.chevron} aria-hidden="true" />
          {children}
        </span>
        <span
          className={card.cell}
          title={at ? new Date(at).toLocaleString(locale.htmlLang) : undefined}
        >
          {at ? relativeTime(at, locale.htmlLang) : '—'}
        </span>
        <Rank value={kill.worldRank ?? undefined} />
        <Rank value={kill.regionRank ?? undefined} col="region" />
      </summary>
      {open && (
        <div className={styles.kill}>
          <GuildBossKill guild={guild} raid={raid} boss={boss} difficulty={difficulty} />
        </div>
      )}
    </details>
  );
}
