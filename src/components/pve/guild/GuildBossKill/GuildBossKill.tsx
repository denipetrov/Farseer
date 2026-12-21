import { useQuery } from '@/api/useQuery';
import { bossName, raidsQuery, type Raid } from '@/api/pve';
import { pveGuildBossQuery, type GuildRef } from '@/api/pveGuild';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { RunRoster } from '@/components/pve/RunRoster/RunRoster';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { preciseClock } from '@/lib/pve/mplusRun';
import { currentExpansionRaids, type RaidDifficulty } from '@/lib/pve/raids/raids';
import {
  killDeaths,
  killPlayerAsMember,
  killRepresentation,
  killRoles,
} from '@/lib/pve/guild/guild';
import { GuildSpecChart } from '@/components/pve/guild/GuildSpecChart/GuildSpecChart';
import run from '@/components/pve/runHeader.module.css';
import { useDates } from '@/lib/ui/useDates';

const ITEM_LEVEL_ART = iconUrl('info/item-level');
const DEATHS_ART = iconUrl('info/deaths');
const VANTUS_ART = iconUrl('info/vantus-rune');

/**
 * A guild's kill of a boss (the user's reference, Raider.io's; 2026-12-04): "<Echo> vs.
 * Kith'ix", the difficulty, when it first fell and how long the pull took; the group's item
 * level, its melee and ranged damage dealers, healers and tanks, its total deaths (the pulls before the kill,
 * Soulseeker's `pulls` less one) and the Vantus runes used; then the group, a row each, as a Mythic+
 * run's party (RunRoster, without the season score; a row opens to the player's gear,
 * talents and notable auras).
 */
export function GuildBossKill({
  guild,
  raid,
  boss,
  difficulty,
}: {
  guild: GuildRef;
  raid: Raid;
  boss: string;
  difficulty: RaidDifficulty;
}) {
  const dates = useDates();
  const { t, locale, names } = useI18n();
  const query = useQuery(pveGuildBossQuery(guild, raid.slug, boss, difficulty));
  // An earlier expansion's kill: its talents fit no tree of today's (the user, 2026-12-04)
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const current =
    catalogue && currentExpansionRaids(catalogue, new Date(dates.now))[0]?.expansionId;
  const legacy = current != null && raid.expansionId !== current;
  if (query.isError)
    return (
      <p className={run.message} role="alert">
        {t('widget.unavailable')}
      </p>
    );
  const data = query.data;
  if (!data) return <LoadingDots />;
  if (!data.kill || !data.roster.length) return <p className={run.message}>{t('guild.noKill')}</p>;

  const encounter = raid.encounters.find((e) => e.slug === boss);
  const art = encounter?.iconUrl ?? null;
  const roles = killRoles(data.roster);
  const ilvl = data.kill.itemLevelEquippedAvg;
  const deaths = killDeaths(data.pulls);
  const facts = [
    { key: 'melee', role: 'dps', subRole: 'melee', count: roles.melee, label: t('guild.melee') },
    {
      key: 'ranged',
      role: 'dps',
      subRole: 'ranged',
      count: roles.ranged,
      label: t('guild.ranged'),
    },
    {
      key: 'healer',
      role: 'healer',
      subRole: null,
      count: roles.healer,
      label: t('guild.healers'),
    },
    { key: 'tank', role: 'tank', subRole: null, count: roles.tank, label: t('guild.tanks') },
  ] as const;
  return (
    <div>
      <header className={run.head}>
        <h3 className={run.title}>
          {art && <GameIcon src={art} label="" />}
          <span>
            {t('guild.versus', {
              guild: `<${guild.name}>`,
              boss: encounter ? bossName(names, raid, encounter) : boss,
            })}
          </span>
        </h3>
        <p className={run.summary}>
          <span>{t(`difficulty.${difficulty}`)}</span>
          <span title={dates.dateTime(data.kill.defeatedAt)}>
            {t('guild.killSummary', {
              when: dates.ago(data.kill.defeatedAt),
              // The pull's length to the second (m:ss), as the run's timer
              time: preciseClock(data.kill.durationMs).slice(3, 8).replace(/^0/, ''),
            })}
          </span>
        </p>
        <ul className={run.facts}>
          {ilvl != null && (
            <li>
              {ITEM_LEVEL_ART && (
                <img
                  loading="lazy"
                  className={run.round}
                  src={ITEM_LEVEL_ART}
                  alt=""
                  draggable={false}
                />
              )}
              <strong className={run.bigNumber}>
                {ilvl.toLocaleString(locale.htmlLang, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
              <span>{t('guild.itemLevel')}</span>
            </li>
          )}
          {facts.map((f) => (
            <li key={f.key}>
              <RoleIcon role={f.role} subRole={f.subRole} size="md" />
              <strong className={run.bigNumber}>{f.count}</strong>
              <span>{f.label}</span>
            </li>
          ))}
          {deaths != null && (
            <li title={t('guild.deathsHint', { pulls: String(data.pulls) })}>
              {DEATHS_ART && <img loading="lazy" src={DEATHS_ART} alt="" draggable={false} />}
              <strong className={run.bigNumber}>{deaths.toLocaleString(locale.htmlLang)}</strong>
              <span>{t('guild.deaths')}</span>
            </li>
          )}
          {data.vantusCount != null && (
            <li>
              {VANTUS_ART && <img loading="lazy" src={VANTUS_ART} alt="" draggable={false} />}
              <strong className={run.bigNumber}>{data.vantusCount}</strong>
              <span>{t('guild.vantus')}</span>
            </li>
          )}
        </ul>
      </header>
      {/* The group's specs, between its numbers and its players (the user, 2026-12-04) */}
      <GuildSpecChart specs={killRepresentation(data.roster)} count={data.roster.length} inset />
      <RunRoster roster={data.roster.map(killPlayerAsMember)} score={false} legacy={legacy} />
    </div>
  );
}
