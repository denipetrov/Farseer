import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { useState, type CSSProperties } from 'react';
import { preload } from 'react-dom';
import { ApiError } from '@/api/errors';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { fetchPvpCharacter, pvpCharacterQuery, type PvpCharacter } from '@/api/pvp';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { GearDetailed } from '@/components/character/gear/GearDetailed/GearDetailed';
import { CharacterModeSwitch } from '@/components/character/CharacterModeSwitch/CharacterModeSwitch';
import { CopyLinkButton } from '@/components/character/CopyLinkButton/CopyLinkButton';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { HonorBadge } from '@/components/pvp/HonorBadge/HonorBadge';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { useI18n } from '@/i18n/useI18n';
import { useCooldown } from '@/lib/ui/useCooldown';
import { armoryUrl } from '@/lib/character/armory';
import { characterBackgroundUrl } from '@/lib/character/characterBackgrounds';
import { classColorKey } from '@/lib/wow/classes';
import { pvpGearStats, pvpMinorStats } from '@/lib/character/gear';
import { blizzardGear } from '@/lib/pvp/pvpCharacter';
import { CompareContext } from '@/components/compare/compareContext';
import type { CompareSets } from '@/lib/compare/compare';
import {
  PvpCharacterTabs,
  type Tab,
} from '@/components/pvp/character/PvpCharacterTabs/PvpCharacterTabs';
import { PvpExperience } from '@/components/pvp/character/PvpExperience/PvpExperience';
import { PvpSeasonStats } from '@/components/pvp/character/PvpSeasonStats/PvpSeasonStats';
import { PvpAlts } from '@/components/pvp/character/PvpAlts/PvpAlts';
import { PvpTalents } from '@/components/pvp/character/PvpTalents/PvpTalents';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import styles from '@/components/pages/profileView.module.css';
import { useDates } from '@/lib/ui/useDates';

/** How long Refresh waits after a refresh (the user, 2026-12-01: 3 seconds, no spamming) */
const REFRESH_COOLDOWN_MS = 3_000;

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
  if (!data) return <LoadingDots />;

  const show = (part: Tab) => tab === 'summary' || tab === part;
  return (
    <CompareContext.Provider value={compare ?? null}>
      <div className={styles.view} data-comparing={comparing || undefined}>
        <Header data={data} queryKey={query.queryKey} heading={heading} region={region} />

        {!comparing && (
          <div className={styles.tabs}>
            <PvpCharacterTabs tab={tab} onChange={setTab} />
            <CharacterModeSwitch
              mode="pvp"
              who={{ region, realm, name: data.character.name }}
              otherAvailable={data.hasPvEData}
            />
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
          {/* The player's other characters: the summary's end, never in a comparison */}
          {tab === 'summary' && !comparing && (data.alts?.length ?? 0) > 1 && (
            <div className={styles.panel} data-part="alts">
              <PvpAlts alts={data.alts!} />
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
  const dates = useDates();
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
  // The scene is the page's largest paint (its LCP) but a CSS background, found late:
  // announced in the head instead, ahead of the other images
  if (scene) preload(scene, { as: 'image', fetchPriority: 'high' });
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
          <FavoriteButton
            className={styles.star}
            target={{ kind: 'pvp', character: { region, realm: c.realm.slug, name: c.name } }}
            name={c.name}
          />
          {title}
        </Heading>
        {/* Realm and guild, then the icons, then the buttons and when it was read (the
            user, 2026-12-02: the lines fill the render's height) */}
        <div className={styles.line}>
          <span>
            {c.realm.name} ({region.toUpperCase()})
          </span>
          {c.guild && (
            <span className={styles.guild} data-guild-faction={c.faction ?? undefined}>
              &lt;{c.guild.name}&gt;
            </span>
          )}
        </div>
        <div className={styles.line}>
          <span className={styles.icons}>
            <RaceIcon race={c.race.id} gender={c.gender?.type} faction={c.faction} />
            <ClassIcon cls={c.class.id} />
            {c.activeSpec && <SpecIcon spec={c.activeSpec.id} cls={c.class.id} />}
            {hero && <HeroTalentIcon tree={hero} />}
          </span>
        </div>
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
            {/* After the text, as Armory's and Copy link's (the user, 2026-12-04) */}
            <NavGlyph icon="nav/refresh" />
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
          {/* The page's link, after the Armory (the user, 2026-12-04) */}
          <CopyLinkButton mode="pvp" region={region} realm={c.realm.slug} name={c.name} />
        </div>
        <span className={styles.updated} title={dates.dateTime(data.fetchedAt)}>
          {t('pvpChar.updated', { when: dates.ago(data.fetchedAt) })}
        </span>
      </div>
      {data.honor && (data.honor.level != null || data.honor.honorableKills != null) && (
        // Honor on the header's right (the user, 2026-12-02: as the PvE character's best
        // Mythic+ score), the level's badge (icons/pvp/honor) by its level
        <ul className={styles.stats}>
          {data.honor.level != null && (
            <li className={styles.stat}>
              <strong className={styles.statValue}>
                {data.honor.level.toLocaleString(locale.htmlLang)}
              </strong>
              <span className={styles.statName}>{t('pvpChar.honorLevelName')}</span>
              <span className={styles.statNote}>
                <HonorBadge honor={data.honor} size="sm" />
              </span>
            </li>
          )}
          {data.honor.honorableKills != null && (
            <li className={styles.stat}>
              <strong className={styles.statValue}>
                {data.honor.honorableKills.toLocaleString(locale.htmlLang)}
              </strong>
              <span className={styles.statName}>{t('pvpChar.honorableKillsName')}</span>
            </li>
          )}
        </ul>
      )}
    </header>
  );
}
