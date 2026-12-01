import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState, type CSSProperties } from 'react';
import { ApiError } from '@/api/errors';
import { fetchPvpCharacter, pvpCharacterQuery, type PvpCharacter } from '@/api/pvp';
import { ClassIcon } from '@/components/ClassIcon';
import { GearDetailed } from '@/components/gear/GearDetailed';
import { IconToggle } from '@/components/header/IconToggle';
import { HeroTalentIcon } from '@/components/HeroTalentIcon';
import { HonorBadge } from '@/components/HonorBadge';
import { NavGlyph } from '@/components/NavGlyph';
import { RaceIcon } from '@/components/RaceIcon';
import { SpecIcon } from '@/components/SpecIcon';
import { tabBar } from '@/components/tabBar';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets';
import { GAME_MODES, GAME_MODE_LABELS } from '@/lib/gameMode';
import { relativeTime } from '@/lib/relativeTime';
import { useCooldown } from '@/lib/useCooldown';
import { useSite } from '@/lib/site';
import { armoryUrl } from '@/lib/wow/armory';
import { characterBackgroundUrl } from '@/lib/wow/characterBackgrounds';
import { classColorKey } from '@/lib/wow/classes';
import { pvpGearStats, pvpMinorStats } from '@/lib/wow/gear';
import { blizzardGear } from '@/lib/wow/pvpCharacter';
import { CompareContext } from '@/components/pvp/compare/compareContext';
import type { CompareSets } from '@/lib/wow/compare';
import { PvpCharacterTabs, type Tab } from './PvpCharacterTabs';
import { PvpExperience } from './PvpExperience';
import { PvpSeasonStats } from './PvpSeasonStats';
import { PvpTalents } from './PvpTalents';
import styles from './PvpCharacterView.module.css';

/** How long Refresh waits after a refresh (the user, 2026-12-01: 3 seconds, no spamming) */
const REFRESH_COOLDOWN_MS = 3_000;

/** The header's PvP / PvE art (GameModeToggle's) */
const MODE_OPTIONS = GAME_MODES.map((mode) => ({
  value: mode,
  label: GAME_MODE_LABELS[mode],
  icon: iconUrl(`game-modes/${mode}`),
}));

/**
 * A PvP character (the user's design, 2026-12-01), from `/pvp/character` (Blizzard's, in the
 * site's language): the header (render, title and name in the class colour, Refresh, the
 * Armory, when it was read, race / class / spec / hero talent, realm and guild), tabs
 * (Summary: everything, one under another, the experience last; Ratings, Talents, Gear,
 * Experience: one part each) and the header's PvP / PvE switch (its art: game-modes). Shown
 * by the character page (phones) and the character overlay (desktop).
 *
 * In a comparison (`compare`, ComparePage): the tab comes from the page (one bar for both
 * sides), there is no PvP / PvE switch, the header is compact and stays at the top while the
 * column scrolls, and the gear and talents are marked against the other side's sets.
 */
export function PvpCharacterView({
  region,
  realm,
  name,
  heading = 'h1',
  tab: givenTab,
  compare,
}: {
  region: string;
  realm: string;
  name: string;
  /** The name's heading: h1 on its page, h2 in the overlay and the comparison */
  heading?: 'h1' | 'h2';
  /** The tab, when the page chooses it (the comparison) */
  tab?: Tab;
  /** In a comparison: the other character's sets (null while they load) */
  compare?: CompareSets | null;
}) {
  const comparing = compare !== undefined;
  const { t, locale } = useI18n();
  const query = pvpCharacterQuery(region, realm, name, locale.code);
  const character = useQuery({
    ...query,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const [ownTab, setTab] = useState<Tab>('summary');
  const tab = givenTab ?? ownTab;
  const data = character.data;

  if (character.isError) {
    const missing = character.error instanceof ApiError && character.error.status === 404;
    return (
      <p className={styles.message} role={missing ? undefined : 'alert'}>
        {t(missing ? 'pvpChar.notFound' : 'widget.unavailable')}
      </p>
    );
  }
  if (!data) return <div className={styles.skeleton} aria-busy />;

  const show = (part: Tab) => tab === 'summary' || tab === part;
  return (
    <CompareContext.Provider value={compare ?? null}>
      <div className={styles.view} data-comparing={comparing || undefined}>
        <Header data={data} queryKey={query.queryKey} heading={heading} region={region} />

        {!comparing && (
          <div className={styles.tabs}>
            <PvpCharacterTabs tab={tab} onChange={setTab} />
            <ModeSwitch region={region} realm={realm} name={data.character.name} />
          </div>
        )}

        <div className={styles.body} data-tab={tab}>
          {show('ratings') && (
            <div className={styles.panel} data-part="ratings">
              <PvpSeasonStats data={data} />
            </div>
          )}
          {show('talents') && (
            <div className={styles.panel} data-part="talents">
              <PvpTalents data={data} />
            </div>
          )}
          {show('gear') && (
            <div className={styles.panel} data-part="gear">
              <GearDetailed
                region={region}
                realm={realm}
                name={data.character.name}
                items={blizzardGear(data.equipment?.items)}
                itemLevel={data.character.equippedItemLevel}
                stats={pvpGearStats(data.statistics)}
                minorStats={pvpMinorStats(data.statistics)}
                render={data.media?.mainRaw ?? null}
                classId={data.character.class.id}
              />
            </div>
          )}
          {show('experience') && (
            <div className={styles.part} data-part="experience">
              <PvpExperience data={data} />
            </div>
          )}
        </div>
      </div>
    </CompareContext.Provider>
  );
}

function Header({
  data,
  queryKey,
  heading: Heading,
  region,
}: {
  data: PvpCharacter;
  queryKey: readonly unknown[];
  heading: 'h1' | 'h2';
  region: string;
}) {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const c = data.character;
  // Blizzard asked now (Soulseeker keeps its budget): the answer replaces the cached one
  // A refresh asked of the browser here (failed ones too: they spend Blizzard's budget)
  const [askedAt, setAskedAt] = useState(0);
  const refresh = useMutation({
    mutationFn: () => {
      setAskedAt(Date.now());
      return fetchPvpCharacter(region, c.realm.slug, c.name, locale.code, true);
    },
    onSuccess: (fresh) => queryClient.setQueryData(queryKey, fresh),
  });
  // Not again until 3 seconds after the last refresh, or the last read from Blizzard
  // (`fetchedAt`, which holds across the overlay, other tabs and reloads)
  const wait = useCooldown(
    Math.max(Date.parse(data.fetchedAt) || 0, askedAt) + REFRESH_COOLDOWN_MS,
  );
  const title = c.activeTitle?.displayString.replace('{name}', c.name) ?? c.name;
  const armory = armoryUrl(region, c.realm.slug, c.name, locale.slug);
  const render = data.media?.mainRaw ?? data.media?.avatar ?? null;
  const scene = characterBackgroundUrl(c.class.id);
  const hero = data.specializations?.activeHeroTalentTree;
  const [renderFailed, setRenderFailed] = useState(false);

  return (
    <header className={styles.header}>
      <div
        className={styles.portrait}
        data-scene={scene ? '' : undefined}
        // The class's scene: a data value, so a custom property (read by the CSS)
        style={scene ? ({ '--scene': `url("${scene}")` } as CSSProperties) : undefined}
      >
        {render && !renderFailed && (
          <img src={render} alt="" draggable={false} onError={() => setRenderFailed(true)} />
        )}
      </div>
      <div className={styles.identity}>
        <Heading className={styles.name} data-class-color={classColorKey(c.class.id)}>
          {title}
        </Heading>
        <div className={styles.actions}>
          <button
            type="button"
            className={tabBar.tab}
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending || wait > 0}
            data-state={refresh.isError ? 'failed' : undefined}
            title={wait > 0 ? t('pvpChar.refreshWait', { seconds: wait }) : undefined}
          >
            <NavGlyph icon="nav/refresh" />
            {t(refresh.isPending ? 'pvpChar.refreshing' : 'pvpChar.refresh')}
          </button>
          {armory && (
            <a
              className={tabBar.tab}
              href={armory}
              target="_blank"
              rel="noopener noreferrer"
              title={t('gear.armoryHint', { name: c.name })}
            >
              {t('gear.armory')}
              <NavGlyph icon="nav/external" />
            </a>
          )}
          <span
            className={styles.updated}
            title={new Date(data.fetchedAt).toLocaleString(locale.htmlLang)}
          >
            {t('pvpChar.updated', { when: relativeTime(data.fetchedAt, locale.htmlLang) })}
          </span>
        </div>
        <div className={styles.line}>
          <span className={styles.icons}>
            <RaceIcon race={c.race.id} gender={c.gender?.type} faction={c.faction} />
            <ClassIcon cls={c.class.id} />
            {c.activeSpec && <SpecIcon spec={c.activeSpec.id} cls={c.class.id} />}
            {hero && <HeroTalentIcon tree={hero} />}
          </span>
          <span>
            {c.realm.name} ({region.toUpperCase()})
          </span>
          {c.guild && (
            <span className={styles.guild} data-guild-faction={c.faction ?? undefined}>
              &lt;{c.guild.name}&gt;
            </span>
          )}
        </div>
        {data.honor && (data.honor.level != null || data.honor.honorableKills != null) && (
          // Honor (the user, 2026-12-01): the level's badge (icons/pvp/honor), level and kills
          <div className={styles.honor}>
            {data.honor.level != null && (
              <>
                <HonorBadge honor={data.honor} size="sm" />
                <span>
                  {t('pvpChar.honorLevel', {
                    level: data.honor.level.toLocaleString(locale.htmlLang),
                  })}
                </span>
              </>
            )}
            {data.honor.honorableKills != null && (
              <span className={styles.kills}>
                {t('pvpChar.honorableKills', {
                  count: data.honor.honorableKills.toLocaleString(locale.htmlLang),
                })}
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * PvP (here) or the same character's PvE page: the header's switch, its art and look
 * (IconToggle, game-modes/pvp and pve)
 */
function ModeSwitch({ region, realm, name }: { region: string; realm: string; name: string }) {
  const site = useSite();
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <IconToggle
      label={t('header.gameMode')}
      value="pvp"
      options={MODE_OPTIONS}
      onChange={(mode) =>
        mode === 'pve' &&
        navigate({
          to: '/$game/$locale/pve/character/$region/$realm/$name',
          params: { ...site, region, realm, name },
        })
      }
      size="md"
    />
  );
}
