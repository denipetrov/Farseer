import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { useState, type CSSProperties } from 'react';
import { preload } from 'react-dom';
import { ApiError } from '@/api/errors';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import {
  fetchPveCharacter,
  mplusSeasonsQuery,
  pveCharacterQuery,
  raidName,
  raidsQuery,
  type PveCharacter,
  type PveRaidPart,
  type Raid,
} from '@/api/pve';
import { CharacterModeSwitch } from '@/components/character/CharacterModeSwitch/CharacterModeSwitch';
import { CopyLinkButton } from '@/components/character/CopyLinkButton/CopyLinkButton';
import { CompareContext } from '@/components/compare/compareContext';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { GearDetailed } from '@/components/character/gear/GearDetailed/GearDetailed';
import { HeroTalentIcon } from '@/components/icons/HeroTalentIcon/HeroTalentIcon';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { RaceIcon } from '@/components/icons/RaceIcon/RaceIcon';
import { MplusAlts } from '@/components/pve/character/MplusAlts/MplusAlts';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { CopyLoadoutButton } from '@/components/character/talents/CopyLoadoutButton/CopyLoadoutButton';
import { TalentTreesFull } from '@/components/character/talents/TalentTreesFull/TalentTreesFull';
import { useI18n } from '@/i18n/useI18n';
import { useCooldown } from '@/lib/ui/useCooldown';
import { armoryUrl } from '@/lib/character/armory';
import { characterBackgroundUrl } from '@/lib/character/characterBackgrounds';
import { classColorKey } from '@/lib/wow/classes';
import { withGemIds } from '@/lib/character/gear';
import type { CompareSets } from '@/lib/compare/compare';
import { wowheadTalentUrl } from '@/lib/character/talents';
import { mplusSeasonName } from '@/lib/pve/mythic-plus/mplusBoard';
import { pveSpecId, raidProgress } from '@/lib/pve/character/pveCharacter';
import { MplusProgression } from '@/components/pve/character/MplusProgression/MplusProgression';
import { RaidProgression } from '@/components/pve/character/RaidProgression/RaidProgression';
import { TopPercentBadge } from '@/components/pve/character/TopPercentBadge/TopPercentBadge';
import {
  PveCharacterTabs,
  type PveTab,
} from '@/components/pve/character/PveCharacterTabs/PveCharacterTabs';
import { useRaidTier } from '@/components/pve/character/useRaidTier';
import { useSeasonScores } from '@/components/pve/character/useSeasonScores';
// The PvP character's header, tabs and panels: the two views look alike
import card from '@/components/pve/raidCard.module.css';
import { FavoriteButton } from '@/components/favorites/FavoriteButton/FavoriteButton';
import styles from '@/components/pages/profileView.module.css';
import own from './PveCharacterView.module.css';
import { useDates } from '@/lib/ui/useDates';

/** How long Refresh waits after a refresh (as the PvP character's: no spamming) */
const REFRESH_COOLDOWN_MS = 3_000;

/**
 * A PvE character (the user's design, 2026-12-02), from `/pve/character` (Raider.io's): the
 * header as the PvP character's (render in the class's scene, the name in the class colour,
 * Refresh, the Armory, when it was read, race / class / spec / hero talent, realm, guild),
 * tabs and the PvP / PvE switch, then, in the user's order: Mythic+ Progression, Raid
 * Progression, the gear (GearDetailed) and the talents (TalentTreesFull). Shown by the character
 * page (phones), the character overlay's PvE side (desktop) and each side of the PvE
 * comparison (`tab` and `compare` given: no tabs of its own, gear and talents marked against
 * the other side, each section on the comparison's rows).
 */
export function PveCharacterView({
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
  /** The name's heading: h1 on its page, h2 in the overlay */
  heading?: 'h1' | 'h2';
  /** In a comparison: the tab chosen in the shared bar */
  tab?: PveTab;
  /** In a comparison: the other character's sets (null while they load) */
  compare?: CompareSets | null;
}) {
  const comparing = compare !== undefined;
  const { t } = useI18n();
  const query = pveCharacterQuery(region, realm, name);
  const character = useQuery({
    ...query,
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
  const [ownTab, setTab] = useState<PveTab>('summary');
  const tab = givenTab ?? ownTab;
  // The Mythic+ season shown (null: the current one): the widget's dropdown sets it, the
  // header shows its score (the user, 2026-12-02)
  const [season, setSeason] = useState<string | null>(null);
  const data = character.data;
  // The raid tier shown (null: the newest): the raid widget's dropdown sets it, the header
  // shows its raids (the user, 2026-12-04)
  const [tierKey, setTier] = useState<string | null>(null);
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const raidTier = useRaidTier(data, tierKey, catalogue);

  if (character.isError) {
    const missing = character.error instanceof ApiError && character.error.status === 404;
    return (
      <p className={styles.message} role={missing ? undefined : 'alert'}>
        {t(missing ? 'pvpChar.notFound' : 'widget.unavailable')}
      </p>
    );
  }
  if (!data) return <LoadingDots />;

  const show = (part: PveTab) => tab === 'summary' || tab === part;
  const loadout = data.talentLoadout;
  const picks = [
    ...(loadout?.class_talents ?? []),
    ...(loadout?.spec_talents ?? []),
    ...(loadout?.hero_talents ?? []),
  ];
  return (
    <CompareContext.Provider value={compare ?? null}>
      <div className={styles.view} data-comparing={comparing || undefined}>
        <Header
          data={data}
          queryKey={query.queryKey}
          heading={heading}
          region={region}
          season={season}
          raids={raidTier.tier?.raids ?? []}
          raidPart={raidTier.part}
        />

        {!comparing && (
          <div className={styles.tabs}>
            <PveCharacterTabs tab={tab} onChange={setTab} />
            <CharacterModeSwitch
              mode="pve"
              who={{ region, realm, name: data.character.name }}
              otherAvailable={data.hasPvPData}
            />
          </div>
        )}

        <div className={styles.body}>
          {show('mplus') && (
            <div className={styles.panel} data-part="mplus">
              <MplusProgression data={data} season={season} onSeason={setSeason} />
            </div>
          )}
          {show('raids') && (
            <div className={styles.panel} data-part="raids">
              <RaidProgression {...raidTier} onTier={setTier} />
            </div>
          )}
          {show('gear') && (
            <div className={styles.panel} data-part="gear">
              <GearDetailed
                region={region}
                realm={realm}
                name={data.character.name}
                items={withGemIds(data.gear?.items ?? {})}
                itemLevel={data.gear?.itemLevelEquipped}
                render={data.character.media?.mainRaw ?? null}
                classId={data.character.classId}
              />
            </div>
          )}
          {show('talents') && (
            <div className={styles.panel} data-part="talents">
              <section className={own.talents}>
                <SectionTitle icon="nav/talents">{t('widget.talents')}</SectionTitle>
                {picks.length ? (
                  <>
                    <Actions code={loadout?.loadout_text} name={data.character.name} />
                    <TalentTreesFull
                      specId={pveSpecId(data)}
                      loadout={picks}
                      heroSubTreeId={data.heroTalentId}
                    />
                  </>
                ) : (
                  <p className={own.muted}>{t('pvpChar.noTalents')}</p>
                )}
              </section>
            </div>
          )}
          {/* The player's other characters: the summary's end, never in a comparison */}
          {tab === 'summary' && !comparing && (data.alts?.length ?? 0) > 1 && (
            <div className={styles.panel} data-part="alts">
              <MplusAlts alts={data.alts!} />
            </div>
          )}
        </div>
      </div>
    </CompareContext.Provider>
  );
}

/** Copy (the loadout code) and Wowhead's calculator, as the PvP character's */
function Actions({ code, name }: { code: string | null | undefined; name: string }) {
  const { t, locale } = useI18n();
  return (
    <div className={own.actions}>
      <CopyLoadoutButton code={code} />
      {code && (
        <a
          className={tabBar.tab}
          href={wowheadTalentUrl(code, locale.slug)}
          target="_blank"
          rel="noopener noreferrer"
          title={t('widget.loadoutLink', { name })}
        >
          <NavGlyph icon="nav/external" />
          Wowhead
        </a>
      )}
    </div>
  );
}

function Header({
  data,
  queryKey,
  heading: Heading,
  region,
  season,
  raids,
  raidPart,
}: {
  data: PveCharacter;
  queryKey: readonly unknown[];
  heading: 'h1' | 'h2';
  region: string;
  season: string | null;
  /** The raid widget's tier */
  raids: readonly Raid[];
  /** Their progress: the page's, or asked for on its own (an older tier) */
  raidPart: PveRaidPart;
}) {
  const dates = useDates();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const c = data.character;
  const spec = pveSpecId(data);
  // A refresh asked of the browser here (failed ones too: they spend Raider.io's budget)
  const [askedAt, setAskedAt] = useState(0);
  const refresh = useMutation({
    mutationFn: () => {
      setAskedAt(Date.now());
      return fetchPveCharacter(region, data.realmSlug, c.name, true);
    },
    onSuccess: (fresh) => queryClient.setQueryData(queryKey, fresh),
  });
  const fetchedAt = data.fetchedAt ? Date.parse(data.fetchedAt) : 0;
  const wait = useCooldown(Math.max(fetchedAt || 0, askedAt) + REFRESH_COOLDOWN_MS);
  const armory = armoryUrl(region, data.realmSlug, c.name, locale.slug);
  const render = c.media?.mainRaw ?? c.media?.avatar ?? null;
  const scene = characterBackgroundUrl(c.classId);
  // The scene is the page's largest paint (its LCP) but a CSS background, found late:
  // announced in the head instead, ahead of the other images
  if (scene) preload(scene, { as: 'image', fetchPriority: 'high' });
  const [renderFailed, setRenderFailed] = useState(false);
  const hero = data.heroTalentId
    ? { id: data.heroTalentId, name: data.heroTalents ?? '' }
    : data.heroTalents;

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
        <Heading className={styles.name} data-class-color={classColorKey(c.classId)}>
          <FavoriteButton
            className={styles.star}
            target={{ kind: 'pve', character: { region, realm: data.realmSlug, name: c.name } }}
            name={c.name}
          />
          {c.name}
        </Heading>
        {/* Realm and guild, then the icons, then the buttons and when it was read (the
            user, 2026-12-02: the lines fill the render's height) */}
        <div className={styles.line}>
          <span>
            {c.realm ?? data.realmSlug} ({region.toUpperCase()})
          </span>
          {data.guild && (
            <span className={styles.guild} data-guild-faction={c.faction ?? undefined}>
              &lt;{data.guild.name}&gt;
            </span>
          )}
        </div>
        <div className={styles.line}>
          <span className={styles.icons}>
            <RaceIcon race={c.raceId ?? c.race} gender={c.gender} faction={c.faction} />
            <ClassIcon cls={c.classId ?? c.class} />
            {spec != null && <SpecIcon spec={spec} cls={c.classId} />}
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
          <CopyLinkButton mode="pve" region={region} realm={data.realmSlug} name={c.name} />
        </div>
        {data.fetchedAt && (
          <span className={styles.updated} title={dates.dateTime(data.fetchedAt)}>
            {t('pvpChar.updated', { when: dates.ago(data.fetchedAt) })}
          </span>
        )}
      </div>
      <HeaderStats data={data} region={region} season={season} raids={raids} raidPart={raidPart} />
    </header>
  );
}

/**
 * The header's right side (the user's reference, Raider.io's): the season's best Mythic+
 * score in its colour, its season and top-% shield; then each raid shown, "8/8 M", its name,
 * and Cutting Edge or Ahead of the Curve when earned (its date on hover)
 */
function HeaderStats({
  data,
  region,
  season,
  raids,
  raidPart,
}: {
  data: PveCharacter;
  region: string;
  season: string | null;
  raids: readonly Raid[];
  raidPart: PveRaidPart;
}) {
  const dates = useDates();
  const { t, locale, names, expansionName } = useI18n();
  const seasons = useQuery(mplusSeasonsQuery()).data?.seasons;
  const { season: slug, isCurrent, scores } = useSeasonScores(data, season);
  const best = scores?.scores.all ?? 0;
  // Up since Rankwarden last stored the character (the current season only; the user,
  // 2026-12-04: a green arrow when it rose)
  const previous = isCurrent ? data.previousMythicScore : null;
  const gain = previous != null ? best - previous : 0;
  const color = scores?.colors.all;
  const seasonInfo = seasons?.find((s) => s.slug === slug);
  const date = (iso: string) =>
    dates.format(iso, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  return (
    <ul className={styles.stats}>
      <li className={styles.stat}>
        <span className={own.statLine}>
          <strong
            className={styles.statValue}
            // Raider.io's colour for the score: a data value, so a custom property
            style={color ? ({ '--score': color } as CSSProperties) : undefined}
          >
            {best.toLocaleString(locale.htmlLang, { maximumFractionDigits: 0 })}
          </strong>
          {previous != null && gain > 0 && <ScoreGain gain={gain} previous={previous} />}
        </span>
        <span className={styles.statName}>{t('pveChar.bestScore')}</span>
        <span className={styles.statNote}>
          {seasonInfo ? mplusSeasonName(seasonInfo, expansionName) : slug}
          {scores?.topPercent && (
            <TopPercentBadge topPercent={scores.topPercent} region={region} size="sm" />
          )}
        </span>
      </li>
      {raids.map((raid) => {
        const progress = raidProgress(raidPart, raid.slug, raid.encounters.length);
        return (
          <li key={raid.slug} className={styles.stat}>
            <strong className={styles.statValue}>{progress.summary}</strong>
            <span className={styles.statName}>{raidName(names, raid)}</span>
            {progress.curve && (
              <span
                className={card.curve}
                data-kind={progress.curve.kind}
                title={t(progress.curve.kind === 'ce' ? 'pveChar.ceHint' : 'pveChar.aotcHint', {
                  date: date(progress.curve.at),
                })}
              >
                [{t(progress.curve.kind === 'ce' ? 'pveChar.ce' : 'pveChar.aotc')}]
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The score's rise, as the PvP ratings' trend: a green triangle up and "+12.4" */
function ScoreGain({ gain, previous }: { gain: number; previous: number }) {
  const { t, locale } = useI18n();
  const fmt = (n: number) => n.toLocaleString(locale.htmlLang, { maximumFractionDigits: 1 });
  const label = t('widget.trendUp', { diff: fmt(gain), previous: fmt(previous) });
  return (
    <span className={own.gain} title={label}>
      <span className={own.gainArrow} aria-hidden />
      <span aria-hidden>+{fmt(gain)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
