import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { useState } from 'react';
import { ApiError } from '@/api/errors';
import { raidIconUrl, raidName, raidsQuery, type Raid } from '@/api/pve';
import { fetchPveGuild, pveGuildQuery, type GuildRef, type PveGuildSummary } from '@/api/pveGuild';
import { CopyLinkButton } from '@/components/character/CopyLinkButton/CopyLinkButton';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { PveCharacterLink } from '@/components/character/characterLinks';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';
import { useCooldown } from '@/lib/ui/useCooldown';
import { armoryGuildUrl } from '@/lib/character/armory';
import { classColorKey } from '@/lib/wow/classes';
import { factionIconUrl, resolveFaction } from '@/lib/wow/factions';
import { guildCuttingEdge, guildHeaderRaids, memberRealmSlug } from '@/lib/pve/guild/guild';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { GuildRaids } from '@/components/pve/guild/GuildRaids/GuildRaids';
import { GuildRoster } from '@/components/pve/guild/GuildRoster/GuildRoster';
import card from '@/components/pve/raidCard.module.css';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import styles from '@/components/pages/profileView.module.css';
import own from './GuildView.module.css';
import { useDates } from '@/lib/ui/useDates';
import { useNow } from '@/lib/ui/clock';

/** How long Refresh waits after a refresh (as the character's) */
const REFRESH_COOLDOWN_MS = 3_000;

const TABS = ['raids', 'roster'] as const;
export type GuildTab = (typeof TABS)[number];

const TAB_GLYPH: Record<GuildTab, string> = {
  raids: 'nav/bosses',
  roster: 'nav/character',
};

/**
 * A guild (the user's design, 2026-12-04; Raider.io's guild page for a reference), from
 * `/pve/guild`: a header as the PvE character's (the guild's logo for a render, the name
 * in the faction's colour, realm, guild master, Refresh, the Armory and Copy link, when it was read; on
 * the right the raids on now, each its art over "8/8 M" and [CE]), then two tabs. Raid Progression: the
 * current expansion's raids, a row per difficulty (progress, world and region ranks)
 * opening to its bosses, each kill opening to its group (GuildBossKill). Roster: every member,
 * asked for only when opened.
 *
 * In the guild comparison (`tab` given; the user, 2026-12-04): no tabs of its own (the page has
 * one bar for both), the expansion shared with the other side (`expansion`, `onExpansion`),
 * and the view a subgrid of the page's rows, so each raid starts level on both sides.
 */
export function GuildView({
  heading = 'h1',
  tab: shownTab,
  expansion,
  onExpansion,
  ...guild
}: GuildRef & {
  /** The name's heading: h1 on its page, h2 in the overlay */
  heading?: 'h1' | 'h2';
  /** The comparison's tab (no tab bar of its own) */
  tab?: GuildTab;
  /** The expansion shown, shared by the comparison's sides (null: the guild's current one) */
  expansion?: number | null;
  onExpansion?: (id: number) => void;
}) {
  const now = useNow();
  const { t } = useI18n();
  const comparing = shownTab !== undefined;
  const query = pveGuildQuery(guild);
  const summary = useQuery({
    ...query,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const [ownTab, setTab] = useState<GuildTab>('raids');
  const tab = shownTab ?? ownTab;
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const data = summary.data;

  if (summary.isError) {
    const missing = summary.error instanceof ApiError && summary.error.status === 404;
    return (
      <p className={styles.message} role={missing ? undefined : 'alert'}>
        {t(missing ? 'guild.notFound' : 'widget.unavailable')}
      </p>
    );
  }
  if (!data) return <LoadingDots />;

  const headerRaids = catalogue ? guildHeaderRaids(catalogue, data, new Date(now)) : [];
  return (
    <div className={styles.view} data-comparing={comparing || undefined}>
      <Header
        data={data}
        guild={guild}
        queryKey={query.queryKey}
        raids={headerRaids}
        heading={heading}
      />

      {!comparing && (
        <div className={styles.tabs}>
          <GuildTabs tab={tab} onChange={setTab} />
        </div>
      )}

      <div className={styles.body}>
        {tab === 'raids' ? (
          <div className={styles.panel} data-part="raids">
            <GuildRaids
              guild={guild}
              summary={data}
              catalogue={catalogue}
              expansion={expansion}
              onExpansion={onExpansion}
            />
          </div>
        ) : (
          <div className={styles.panel} data-part="roster">
            <GuildRoster guild={guild} />
          </div>
        )}
      </div>
    </div>
  );
}

/** The guild's tabs: its page's, and the guild comparison's one bar for both sides */
export function GuildTabs({ tab, onChange }: { tab: GuildTab; onChange: (tab: GuildTab) => void }) {
  const { t } = useI18n();
  return (
    <div className={tabBar.group} role="group" aria-label={t('guild.sections')}>
      {TABS.map((k) => (
        <button
          key={k}
          type="button"
          className={tabBar.tab}
          aria-pressed={tab === k}
          onClick={() => onChange(k)}
        >
          <NavGlyph icon={TAB_GLYPH[k]} />
          {t(`guild.tab.${k}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * The guild's logo (the user, 2026-12-19); its faction's emblem when it has none or it fails to
 * load.
 */
function Crest({
  logo,
  name,
  faction: factionInput,
}: {
  logo: string | null;
  name: string;
  faction: string | null;
}) {
  const { t } = useI18n();
  const { assetStyle: style } = usePreferences().preferences;
  const [failed, setFailed] = useState<string | null>(null);
  const faction = resolveFaction(factionInput)?.slug;
  const emblem = factionIconUrl(factionInput, { style });

  return (
    <div className={own.crest} data-faction={faction}>
      {logo && failed !== logo ? (
        <img
          key={logo}
          // It may have failed before hydration, when no handler was there yet
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(logo);
          }}
          src={logo}
          alt={t('guild.logo', { name })}
          onError={() => setFailed(logo)}
        />
      ) : (
        emblem && <img src={emblem} alt={faction ? t(`faction.${faction}`) : ''} />
      )}
    </div>
  );
}

function Header({
  data,
  guild,
  queryKey,
  raids,
  heading: Heading,
}: {
  data: PveGuildSummary;
  guild: GuildRef;
  queryKey: readonly unknown[];
  /** The raids on now that the guild has progress in */
  raids: readonly Raid[];
  heading: 'h1' | 'h2';
}) {
  const dates = useDates();
  const { t, locale, names } = useI18n();
  const queryClient = useQueryClient();
  const g = data.guild;
  const faction = resolveFaction(g.faction)?.slug;
  const master = data.members.find((m) => m.rank === 0);
  const armory = armoryGuildUrl(data.region, guild.realm, g.name, locale.slug);
  // A refresh asked of the browser here (failed ones too: they spend Raider.io's budget)
  const [askedAt, setAskedAt] = useState(0);
  const refresh = useMutation({
    mutationFn: () => {
      setAskedAt(Date.now());
      return fetchPveGuild(guild, true);
    },
    onSuccess: (fresh) => queryClient.setQueryData(queryKey, fresh),
  });
  const fetchedAt = data.fetchedAt ? Date.parse(data.fetchedAt) : 0;
  const wait = useCooldown(Math.max(fetchedAt, askedAt) + REFRESH_COOLDOWN_MS);

  return (
    <header className={styles.header}>
      <Crest logo={g.logo} name={g.name} faction={g.faction} />
      <div className={styles.identity}>
        <Heading className={styles.name}>
          {/* Only a guild Rankwarden knows can be starred: favorites are kept by its id */}
          {data.guildId != null && (
            <FavoriteButton
              className={styles.star}
              target={{
                kind: 'guild',
                guild: { id: data.guildId, region: data.region, realm: guild.realm, name: g.name },
              }}
              name={g.name}
            />
          )}
          <span className={styles.guild} data-guild-faction={faction}>
            {g.name}
          </span>
        </Heading>
        <div className={styles.line}>
          <span>
            {g.realm} ({data.region.toUpperCase()})
          </span>
        </div>
        {master && (
          <div className={styles.line}>
            <span className={own.muted}>{t('guild.master')}</span>
            <PveCharacterLink
              className={own.master}
              data-class-color={classColorKey(master.character.class ?? null)}
              region={master.character.region}
              realm={memberRealmSlug(master)}
              name={master.character.name}
            >
              {master.character.name}
            </PveCharacterLink>
          </div>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={tabBar.tab}
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending || wait > 0}
            data-state={refresh.isError ? 'failed' : undefined}
            title={wait > 0 ? t('pvpChar.refreshWait', { seconds: wait }) : undefined}
          >
            {t(refresh.isPending ? 'pvpChar.refreshing' : 'pvpChar.refresh')}
            <NavGlyph icon="nav/refresh" />
          </button>
          {armory && (
            <a
              className={tabBar.tab}
              href={armory}
              target="_blank"
              rel="noopener noreferrer"
              title={t('guild.armoryHint', { name: g.name })}
            >
              {t('gear.armory')}
              <NavGlyph icon="nav/external" />
            </a>
          )}
          <CopyLinkButton mode="guild" region={guild.region} realm={guild.realm} name={g.name} />
        </div>
        {data.fetchedAt && (
          <span className={styles.updated} title={dates.dateTime(data.fetchedAt)}>
            {t('pvpChar.updated', { when: dates.ago(data.fetchedAt) })}
            {data.stale && <> · {t('guild.stale')}</>}
          </span>
        )}
      </div>
      {raids.length > 0 && (
        <ul className={`${styles.stats} ${own.raids}`}>
          {raids.map((raid) => {
            const progress = data.raidProgression[raid.slug];
            const art = raidIconUrl(raid);
            return (
              <li key={raid.slug} className={styles.stat}>
                {/* The raid's art over its progress (the user, 2026-12-04: the header has room) */}
                {art && <GameIcon src={art} label="" size="md" />}
                <strong className={styles.statValue}>{progress?.summary ?? '–'}</strong>
                <span className={styles.statName}>{raidName(names, raid)}</span>
                {/* The header's raids are on now: a full Mythic clear is Cutting Edge */}
                {guildCuttingEdge(raid, null, progress, undefined) && (
                  <span className={card.curve} data-kind="ce">
                    [{t('pveChar.ce')}]
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </header>
  );
}
