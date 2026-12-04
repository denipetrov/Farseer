import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { pvpCharacterQuery } from '@/api/pvp';
import type { CharacterSuggestion } from '@/api/search';
import { SearchBar } from '@/components/header/SearchBar';
import { NavGlyph } from '@/components/NavGlyph';
import { Page } from '@/components/Page';
import { PvpCharacterTabs, type Tab } from '@/components/pvp/character/PvpCharacterTabs';
import { PvpCharacterView } from '@/components/pvp/character/PvpCharacterView';
import { useI18n } from '@/i18n/useI18n';
import { useSite } from '@/lib/site';
import { compareSets, formatCompareRef, sameActiveSpec, type CompareRef } from '@/lib/wow/compare';
import styles from './ComparePage.module.css';

type Side = 'a' | 'b';

/**
 * Character comparison (the user's design, 2026-12-01): two PvP characters side by side.
 * Above, a search box for each side (characters only); choosing one fills its side (the URL's
 * `?a=` / `?b=`, so a comparison can be shared, and the leaderboards' Compare column opens
 * one). Below, one tab bar for both, then each side's PvP character view (PvpCharacterView),
 * its header staying at the top as the page scrolls. Each side is marked against the other:
 * gear, enchants, gems, embellishments and talents they share green, the rest red.
 */
export function ComparePage({ a, b }: { a: CompareRef | null; b: CompareRef | null }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const site = useSite();
  const [tab, setTab] = useState<Tab>('summary');

  const choose = (side: Side, ref: CompareRef | null) =>
    void navigate({
      to: '/$game/$locale/pvp/compare',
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
      <p className={styles.intro}>{t('compare.intro')}</p>

      <div className={styles.pickers}>
        <Picker who={a} side="a" onChoose={choose} />
        <Picker who={b} side="b" onChoose={choose} />
      </div>

      {(a || b) && (
        <>
          <div className={styles.tabs}>
            <PvpCharacterTabs tab={tab} onChange={setTab} />
          </div>
          <Columns a={a} b={b} tab={tab} />
        </>
      )}
    </Page>
  );
}

/** One side's box: search for a character, or the one chosen and a button to change it */
function Picker({
  who,
  side,
  onChoose,
}: {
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
          mode="pvp"
          label={t('compare.search')}
          onCharacter={(c: CharacterSuggestion) =>
            onChoose(side, { region: c.region, realm: c.realmSlug, name: c.characterName })
          }
        />
      )}
    </div>
  );
}

/** The two sides, each marked against the other once both are known */
function Columns({ a, b, tab }: { a: CompareRef | null; b: CompareRef | null; tab: Tab }) {
  const { t, locale } = useI18n();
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
  // Different specs: side by side and aligned, nothing marked (the user, 2026-12-04)
  const marks = !leftData || !rightData || sameActiveSpec(leftData, rightData);
  const leftSets = useMemo(() => leftData && { ...leftData, marks }, [leftData, marks]);
  const rightSets = useMemo(() => rightData && { ...rightData, marks }, [rightData, marks]);

  const column = (who: CompareRef | null, other: typeof leftSets, otherKnown: boolean) => (
    <div className={styles.column}>
      {who ? (
        <PvpCharacterView
          key={formatCompareRef(who)}
          {...who}
          heading="h2"
          tab={tab}
          // Marked only when there is another side to compare with
          compare={otherKnown ? other : undefined}
        />
      ) : (
        <p className={styles.empty}>{t('compare.pickOther')}</p>
      )}
    </div>
  );

  return (
    <div className={styles.columns}>
      {column(a, rightSets, !!b)}
      {column(b, leftSets, !!a)}
    </div>
  );
}
