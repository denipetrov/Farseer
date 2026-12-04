import { useQueries, useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState, type ReactNode } from 'react';
import { pveCharacterQuery, type PveCharacter } from '@/api/pve';
import { pvpCharacterQuery } from '@/api/pvp';
import type { CharacterSuggestion } from '@/api/search';
import { SearchBar } from '@/components/header/SearchBar';
import { NavGlyph } from '@/components/NavGlyph';
import { Page } from '@/components/Page';
import { PveCharacterTabs, type PveTab } from '@/components/pve/character/PveCharacterTabs';
import { PveCharacterView } from '@/components/pve/character/PveCharacterView';
import { PvpCharacterTabs, type Tab } from '@/components/pvp/character/PvpCharacterTabs';
import { PvpCharacterView } from '@/components/pvp/character/PvpCharacterView';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site';
import {
  compareSets,
  formatCompareRef,
  pveCompareSets,
  sameActiveSpec,
  type CompareRef,
  type CompareSets,
} from '@/lib/wow/compare';
import { withGemIds } from '@/lib/wow/gear';
import { itemTooltipOptions } from '@/lib/wow/wowheadItem';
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
 */
export function ComparePage({
  mode,
  a,
  b,
}: {
  mode: CompareMode;
  a: CompareRef | null;
  b: CompareRef | null;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const site = useSite();
  const [pvpTab, setPvpTab] = useState<Tab>('summary');
  const [pveTab, setPveTab] = useState<PveTab>('summary');

  const choose = (side: Side, ref: CompareRef | null) =>
    void navigate({
      to: mode === 'pvp' ? '/$game/$locale/pvp/compare' : '/$game/$locale/pve/compare',
      params: site,
      search: (prev: { a?: string; b?: string }) => ({
        ...prev,
        [side]: ref ? formatCompareRef(ref) : undefined,
      }),
    });

  return (
    <Page>
      <h1 className={styles.title}>
        <NavGlyph icon="nav/compare" size="lg" />
        {t('compare.title')}
      </h1>
      <p className={styles.intro}>{t(mode === 'pvp' ? 'compare.intro' : 'compare.introPve')}</p>

      <div className={styles.pickers}>
        <Picker mode={mode} who={a} side="a" onChoose={choose} />
        <Picker mode={mode} who={b} side="b" onChoose={choose} />
      </div>

      {(a || b) && (
        <>
          <div className={styles.tabs}>
            {mode === 'pvp' ? (
              <PvpCharacterTabs tab={pvpTab} onChange={setPvpTab} />
            ) : (
              <PveCharacterTabs tab={pveTab} onChange={setPveTab} />
            )}
          </div>
          {mode === 'pvp' ? (
            <PvpColumns a={a} b={b} tab={pvpTab} />
          ) : (
            <PveColumns a={a} b={b} tab={pveTab} />
          )}
        </>
      )}
    </Page>
  );
}

/** One side's box: search for a character, or the one chosen and a button to change it */
function Picker({
  mode,
  who,
  side,
  onChoose,
}: {
  mode: CompareMode;
  who: CompareRef | null;
  side: Side;
  onChoose: (side: Side, ref: CompareRef | null) => void;
}) {
  const { t } = useI18n();
  const label = t(side === 'a' ? 'compare.first' : 'compare.second');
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
  mode: CompareMode;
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
        <p className={styles.empty}>{t('compare.pickOther')}</p>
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
  const leftData = useMemo(() => (left.data ? compareSets(left.data) : null), [left.data]);
  const rightData = useMemo(() => (right.data ? compareSets(right.data) : null), [right.data]);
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
  const [leftSets, rightSets] = useMarkedSets(usePveSets(left.data), usePveSets(right.data));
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
 * A PvE character's sets. Its embellishments are in Wowhead's tooltips of its pieces: the
 * same queries as its gear widget's (GearDetailed), so they are read once.
 */
function usePveSets(data: PveCharacter | undefined): CompareSets | null {
  const { locale } = useI18n();
  const items = useMemo(() => withGemIds(data?.gear?.items ?? {}), [data]);
  const slots = Object.keys(items).filter((s) => items[s]);
  const tooltips = useQueries({
    queries: slots.map((s) => itemTooltipOptions(items[s]!, locale.slug)),
  });
  const spells = tooltips
    .flatMap((q) => (q.data?.embellishment ? [q.data.embellishment] : []))
    .join(',');
  return useMemo(
    () =>
      data ? pveCompareSets(data, new Set(spells ? spells.split(',').map(Number) : [])) : null,
    [data, spells],
  );
}
