import { useQuery } from '@/api/useQuery';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState, type ReactNode } from 'react';
import { pveCharacterQuery, type PveCharacter } from '@/api/pve';
import { pvpCharacterQuery, type PvpCharacter } from '@/api/pvp';
import type { CharacterSuggestion, GuildSuggestion } from '@/api/search';
import { SearchBar } from '@/components/layout/header/SearchBar/SearchBar';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { Page } from '@/components/pages/Page/Page';
import {
  PveCharacterTabs,
  type PveTab,
} from '@/components/pve/character/PveCharacterTabs/PveCharacterTabs';
import { PveCharacterView } from '@/components/pve/character/PveCharacterView/PveCharacterView';
import { GuildTabs, GuildView, type GuildTab } from '@/components/pve/guild/GuildView/GuildView';
import {
  PvpCharacterTabs,
  type Tab,
} from '@/components/pvp/character/PvpCharacterTabs/PvpCharacterTabs';
import { PvpCharacterView } from '@/components/pvp/character/PvpCharacterView/PvpCharacterView';
import { ViewSwitch } from '@/components/ui/ViewSwitch/ViewSwitch';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site/site';
import {
  compareSets,
  formatCompareRef,
  pveCompareSets,
  sameActiveSpec,
  type CompareKind,
  type CompareRef,
  type CompareSets,
} from '@/lib/compare/compare';
import { withGemIds, type GearBySlot } from '@/lib/character/gear';
import { blizzardGear } from '@/lib/pvp/pvpCharacter';
import { useEmbellishments } from '@/lib/wowhead/wowheadItem';
import styles from './ComparePage.module.css';

type Side = 'a' | 'b';
export type CompareMode = 'pvp' | 'pve';

/**
 * Character comparison (the user's design, 2026-12-01; PvE too, 2026-12-04): two characters
 * of one game mode side by side. Above, a search box for each side (that mode's characters
 * only); choosing one fills its side (the URL's `?a=` / `?b=`, so a comparison can be shared,
 * and the leaderboards' Compare column opens one). Below, one tab bar for both, then each
 * side's character view (PvpCharacterView / PveCharacterView), its header staying at the top
 * as the page scrolls. Each side is marked against the other: gear, enchants, gems,
 * embellishments and talents they share green, the rest red (not between two specs).
 *
 * PvE compares guilds too (the user, 2026-12-04): a Characters / Guilds switch over the boxes
 * (`kind`; switching empties both sides, so a comparison is never a character and a guild),
 * then each guild's view (GuildView) under one Raid Progression / Roster bar, both showing the
 * same expansion, each raid starting level on both sides.
 */
export function ComparePage({
  mode,
  kind = 'character',
  a,
  b,
}: {
  mode: CompareMode;
  kind?: CompareKind;
  a: CompareRef | null;
  b: CompareRef | null;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const site = useSite();
  const [pvpTab, setPvpTab] = useState<Tab>('summary');
  const [pveTab, setPveTab] = useState<PveTab>('summary');
  const [guildTab, setGuildTab] = useState<GuildTab>('raids');
  const guilds = mode === 'pve' && kind === 'guild';

  const choose = (side: Side, ref: CompareRef | null) =>
    void navigate({
      to: mode === 'pvp' ? '/$game/$locale/pvp/compare' : '/$game/$locale/pve/compare',
      params: site,
      search: (prev: { a?: string; b?: string }) => ({
        ...prev,
        [side]: ref ? formatCompareRef(ref) : undefined,
      }),
    });
  // Characters or guilds: both sides emptied, never one of each
  const switchKind = (next: CompareKind) =>
    void navigate({
      to: '/$game/$locale/pve/compare',
      params: site,
      search: next === 'guild' ? { kind: 'guild' } : {},
    });

  return (
    <Page>
      <h1 className={styles.title}>
        <NavGlyph icon="nav/compare" size="lg" />
        {t(guilds ? 'compare.titleGuild' : 'compare.title')}
      </h1>
      <p className={styles.intro}>
        {t(mode === 'pvp' ? 'compare.intro' : guilds ? 'compare.introGuild' : 'compare.introPve')}
      </p>

      {mode === 'pve' && (
        <div className={styles.kind}>
          <ViewSwitch
            label={t('compare.kind')}
            value={kind}
            options={[
              { value: 'character', label: t('search.characters') },
              { value: 'guild', label: t('search.guilds') },
            ]}
            onChange={switchKind}
          />
        </div>
      )}

      <div className={styles.pickers}>
        <Picker mode={mode} kind={kind} who={a} side="a" onChoose={choose} />
        <Picker mode={mode} kind={kind} who={b} side="b" onChoose={choose} />
      </div>

      {(a || b) && (
        <>
          <div className={styles.tabs}>
            {mode === 'pvp' ? (
              <PvpCharacterTabs tab={pvpTab} onChange={setPvpTab} />
            ) : guilds ? (
              <GuildTabs tab={guildTab} onChange={setGuildTab} />
            ) : (
              <PveCharacterTabs tab={pveTab} onChange={setPveTab} />
            )}
          </div>
          {mode === 'pvp' ? (
            <PvpColumns a={a} b={b} tab={pvpTab} />
          ) : guilds ? (
            <GuildColumns a={a} b={b} tab={guildTab} />
          ) : (
            <PveColumns a={a} b={b} tab={pveTab} />
          )}
        </>
      )}
    </Page>
  );
}

/**
 * One side's box: search for a character (or a guild: `kind`), or the one chosen and a button
 * to change it
 */
function Picker({
  mode,
  kind,
  who,
  side,
  onChoose,
}: {
  mode: CompareMode;
  kind: CompareKind;
  who: CompareRef | null;
  side: Side;
  onChoose: (side: Side, ref: CompareRef | null) => void;
}) {
  const { t } = useI18n();
  const label =
    kind === 'guild'
      ? t(side === 'a' ? 'compare.firstGuild' : 'compare.secondGuild')
      : t(side === 'a' ? 'compare.first' : 'compare.second');
  return (
    <div className={styles.picker} data-side={side}>
      <span className={styles.pickerLabel}>{label}</span>
      {who ? (
        <div className={styles.chosen}>
          <span className={styles.chosenName}>{who.name}</span>
          <span className={styles.muted}>
            {who.realm} ({who.region.toUpperCase()})
          </span>
          <button type="button" className={styles.change} onClick={() => onChoose(side, null)}>
            {t('compare.change')}
          </button>
        </div>
      ) : kind === 'guild' ? (
        <SearchBar
          mode="pve"
          label={t('compare.searchGuild')}
          onGuild={(g: GuildSuggestion) =>
            onChoose(side, { region: g.region, realm: g.realmSlug, name: g.name })
          }
        />
      ) : (
        <SearchBar
          mode={mode}
          label={t(mode === 'pvp' ? 'compare.search' : 'compare.searchPve')}
          onCharacter={(c: CharacterSuggestion) =>
            onChoose(side, { region: c.region, realm: c.realmSlug, name: c.characterName })
          }
        />
      )}
    </div>
  );
}

/**
 * Both sides' sets marked against each other, once both are known: between two specs, side
 * by side and aligned with nothing marked (the user, 2026-12-04)
 */
function useMarkedSets(left: CompareSets | null, right: CompareSets | null) {
  const marks = !left || !right || sameActiveSpec(left, right);
  const leftSets = useMemo(() => left && { ...left, marks }, [left, marks]);
  const rightSets = useMemo(() => right && { ...right, marks }, [right, marks]);
  return [leftSets, rightSets] as const;
}

/** The two columns: each side's view (`view`), or a note to pick one */
function Columns({
  mode,
  a,
  b,
  view,
}: {
  /** The layout's rows: a mode's characters, or guilds */
  mode: CompareMode | 'guild';
  a: CompareRef | null;
  b: CompareRef | null;
  /** A side's view, marked against the other side when it is chosen too */
  view: (who: CompareRef, otherChosen: boolean, side: Side) => ReactNode;
}) {
  const { t } = useI18n();
  const column = (who: CompareRef | null, otherChosen: boolean, side: Side) => (
    <div className={styles.column}>
      {who ? (
        view(who, otherChosen, side)
      ) : (
        <p className={styles.empty}>
          {t(mode === 'guild' ? 'compare.pickOtherGuild' : 'compare.pickOther')}
        </p>
      )}
    </div>
  );
  return (
    <div className={styles.columns} data-mode={mode}>
      {column(a, !!b, 'a')}
      {column(b, !!a, 'b')}
    </div>
  );
}

function PvpColumns({ a, b, tab }: { a: CompareRef | null; b: CompareRef | null; tab: Tab }) {
  const { locale } = useI18n();
  const left = useQuery({
    ...pvpCharacterQuery(a?.region ?? '', a?.realm ?? '', a?.name ?? '', locale.code),
    enabled: !!a,
  });
  const right = useQuery({
    ...pvpCharacterQuery(b?.region ?? '', b?.realm ?? '', b?.name ?? '', locale.code),
    enabled: !!b,
  });
  const leftData = useSets(left.data, pvpGear, compareSets);
  const rightData = useSets(right.data, pvpGear, compareSets);
  const [leftSets, rightSets] = useMarkedSets(leftData, rightData);
  return (
    <Columns
      mode="pvp"
      a={a}
      b={b}
      view={(who, otherChosen, side) => (
        <PvpCharacterView
          key={formatCompareRef(who)}
          {...who}
          heading="h2"
          tab={tab}
          // Marked only when there is another side to compare with
          compare={otherChosen ? (side === 'a' ? rightSets : leftSets) : undefined}
        />
      )}
    />
  );
}

function PveColumns({ a, b, tab }: { a: CompareRef | null; b: CompareRef | null; tab: PveTab }) {
  const left = useQuery({
    ...pveCharacterQuery(a?.region ?? '', a?.realm ?? '', a?.name ?? ''),
    enabled: !!a,
  });
  const right = useQuery({
    ...pveCharacterQuery(b?.region ?? '', b?.realm ?? '', b?.name ?? ''),
    enabled: !!b,
  });
  const [leftSets, rightSets] = useMarkedSets(
    useSets(left.data, pveGear, pveCompareSets),
    useSets(right.data, pveGear, pveCompareSets),
  );
  return (
    <Columns
      mode="pve"
      a={a}
      b={b}
      view={(who, otherChosen, side) => (
        <PveCharacterView
          key={formatCompareRef(who)}
          {...who}
          heading="h2"
          tab={tab}
          compare={otherChosen ? (side === 'a' ? rightSets : leftSets) : undefined}
        />
      )}
    />
  );
}

/**
 * Two guilds (the user, 2026-12-04): each its view under the page's one tab bar, both on the
 * same expansion (picking it on either side picks it for both; at first, each guild's
 * current one)
 */
function GuildColumns({
  a,
  b,
  tab,
}: {
  a: CompareRef | null;
  b: CompareRef | null;
  tab: GuildTab;
}) {
  const [expansion, setExpansion] = useState<number | null>(null);
  return (
    <Columns
      mode="guild"
      a={a}
      b={b}
      view={(who) => (
        <GuildView
          key={formatCompareRef(who)}
          {...who}
          heading="h2"
          tab={tab}
          expansion={expansion}
          onExpansion={setExpansion}
        />
      )}
    />
  );
}

/**
 * A character's sets, with its embellishments (`useEmbellishments`, as its gear widget). `build` and `gear` are
 * the game mode's own, outside the component.
 */
function useSets<T>(
  data: T | undefined,
  gear: (data: T) => GearBySlot,
  build: (data: T, embellishments: ReadonlySet<number>) => CompareSets,
): CompareSets | null {
  const items = useMemo(() => (data ? gear(data) : {}), [data, gear]);
  const spells = [...useEmbellishments(items).values()].map((e) => e.spellId).join(',');
  return useMemo(
    () => (data ? build(data, new Set(spells ? spells.split(',').map(Number) : [])) : null),
    [data, build, spells],
  );
}

const pvpGear = (data: PvpCharacter) => blizzardGear(data.equipment?.items);
const pveGear = (data: PveCharacter) => withGemIds(data.gear?.items ?? {});
