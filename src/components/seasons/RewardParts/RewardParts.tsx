import { createContext, useContext, useState, type ReactNode } from 'react';
import { bossName, type Raid } from '@/api/pve';
import type {
  PvpGearItem,
  PvpViciousMount,
  RaidFeat,
  RaidMountDrop,
  SeasonAchievement,
  SeasonMount,
} from '@/api/seasonRewards';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { GameIcon } from '@/components/icons/GameIcon/GameIcon';
import { FactionIcon } from '@/components/icons/FactionIcon/FactionIcon';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { GearRender, ModelDialog } from '@/components/seasons/GearRender/GearRender';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';
import { usePreferences } from '@/preferences/PreferencesProvider';
import {
  tabardRender,
  type GearRender as Render,
  type GearRenders,
  type WeaponRender,
} from '@/lib/seasons/gearRenders';
import { useMountModel } from '@/lib/seasons/mountModels';
import { useSeasonWeapons, type SeasonWeapons } from '@/lib/seasons/weaponModels';
import { classColorKey } from '@/lib/wow/classes';
import { wowheadItemUrl } from '@/lib/character/talents';
import tipStyles from '@/components/icons/WowheadTooltip.module.css';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { useWowheadName, useWowheadTooltip, type WowheadKind } from '@/lib/wowhead/wowheadTooltip';
import {
  localRewardWords,
  viciousMountItem,
  pvpGearName,
  REWARDS_ICON,
  type PvpClassGear,
  PVP_GEAR_TIERS,
  type PvpGearPiece,
  type PvpGearTiers,
  type AchievementMount,
  type RegionDates,
} from '@/lib/seasons/seasonRewards';
import styles from './RewardParts.module.css';

/** What both Seasons & Rewards pages share: the page, a section, the tables, the cards */

/**
 * The page: its title and line, then its parts. With `children` alone, one part without a
 * heading (`RewardsPart`'s props); with `parts`, those (the PvE page: Mythic+, then raids).
 */
export function RewardsShell({
  title,
  intro,
  parts,
  ...part
}: {
  title: string;
  intro: string;
  parts?: ReactNode;
} & Partial<PartProps>) {
  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <PageTitle className={styles.title}>
          <NavGlyph icon={REWARDS_ICON} size="lg" />
          <span>{title}</span>
        </PageTitle>
        <Muted className={styles.intro}>{intro}</Muted>
      </header>
      {parts ?? (
        <RewardsPart
          controls={part.controls}
          message={part.message ?? null}
          loading={part.loading ?? false}
          stale={part.stale ?? false}
        >
          {part.children}
        </RewardsPart>
      )}
    </Page>
  );
}

interface PartProps {
  /** The part's heading (a page of several parts): its glyph and name */
  heading?: { icon: string; title: string };
  /** The picker, once its choices are in */
  controls: ReactNode;
  /** An error to show in place of the choice */
  message: string | null;
  loading: boolean;
  stale: boolean;
  children: ReactNode;
}

/** A part's sections are a level below its heading */
const SectionLevel = createContext<'h2' | 'h3'>('h2');

/**
 * One part of the page (the user, 2026-12-11: Mythic+ on top, raids under it): its heading,
 * its picker, then the message, a placeholder while loading, or the choice's sections (dimmed
 * while the next one loads)
 */
export function RewardsPart({ heading, controls, message, loading, stale, children }: PartProps) {
  const content = (
    <>
      {controls && <div className={styles.controls}>{controls}</div>}
      {message ? (
        <p className={styles.message} role="alert">
          {message}
        </p>
      ) : loading ? (
        <div className={styles.skeleton} aria-busy />
      ) : (
        <div className={styles.body} data-stale={stale || undefined}>
          {children}
        </div>
      )}
    </>
  );
  if (!heading) return content;
  return (
    <section className={styles.part}>
      <SectionTitle icon={heading.icon} as="h2" className={styles.partTitle}>
        {heading.title}
      </SectionTitle>
      <SectionLevel.Provider value="h3">{content}</SectionLevel.Provider>
    </section>
  );
}

/** The dates and the titles side by side on wide pages */
export function FactsRow({ children }: { children: ReactNode }) {
  return <div className={styles.facts}>{children}</div>;
}

/** A title's name in a table, after its faction's emblem when it is one faction's */
export function TitleName({
  faction,
  children,
}: {
  faction?: 'alliance' | 'horde' | null;
  children: ReactNode;
}) {
  return (
    <span className={styles.titleCell}>
      {faction && <FactionIcon faction={faction} size="sm" />}
      <span className={styles.titleName}>{children}</span>
    </span>
  );
}

/** A note in place of an empty section */
export function Empty({ children }: { children: ReactNode }) {
  return <Muted className={styles.empty}>{children}</Muted>;
}

export function RewardSection({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: ReactNode;
}) {
  const level = useContext(SectionLevel);
  return (
    <section className={styles.section}>
      <SectionTitle icon={icon} as={level}>
        {title}
      </SectionTitle>
      {children}
    </section>
  );
}

/** A date in the site's language */
function useDate() {
  const { locale } = useI18n();
  const format = new Intl.DateTimeFormat(locale.htmlLang, { dateStyle: 'medium' });
  return (iso: string) => <time dateTime={iso}>{format.format(new Date(iso))}</time>;
}

/** The season's start and end in each region; nothing when no region has dates */
export function DatesTable({ dates }: { dates: readonly RegionDates[] }) {
  const { t } = useI18n();
  const date = useDate();
  if (!dates.length) return null;
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.region')}</th>
          <th scope="col">{t('season.started')}</th>
          <th scope="col">{t('season.ended')}</th>
        </>
      }
    >
      {dates.map((d) => (
        <tr key={d.region}>
          <th scope="row">{t(`region.${d.region}`)}</th>
          <td>{d.startsAt ? date(d.startsAt) : '—'}</td>
          <td>
            {d.endsAt ? (
              date(d.endsAt)
            ) : d.ongoing ? (
              <span className={styles.live}>{t('season.ongoing')}</span>
            ) : (
              '—'
            )}
          </td>
        </tr>
      ))}
    </RewardTable>
  );
}

/** A table in a bordered frame that scrolls sideways on narrow pages; `head` is a row's cells */
export function RewardTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Cards in equal columns, as many as fit */
export function RewardGrid({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return (
    <ul className={styles.grid} data-compact={compact || undefined}>
      {children}
    </ul>
  );
}

/** Wowhead's tooltip of an achievement or an item, asked for when the card opens */
function WowheadCard({ kind, id }: { kind: WowheadKind; id: number }) {
  const { locale } = useI18n();
  const html = useWowheadTooltip(kind, id, locale.slug).data?.html;
  return html ? (
    // Rebuilt from an allow-list by wowheadTooltipHtml
    <div className={tipStyles.tooltip} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <LoadingDots />
  );
}

/**
 * A name that shows Wowhead's tooltip on hover or focus; plain text without an id. An item
 * is also a link to its Wowhead page (the user, 2026-12-08: the rewards link out, the
 * achievements don't).
 */
function WowheadHover({
  kind,
  id,
  name,
}: {
  kind: WowheadKind;
  id: number | null | undefined;
  name: string;
}) {
  const { locale } = useI18n();
  if (!id) return <>{name}</>;
  const link = kind === 'item';
  return (
    <HoverIcon
      text
      tabbable={!link}
      label={name}
      className={styles.hover}
      card={() => <WowheadCard kind={kind} id={id} />}
    >
      {link ? (
        <a
          className={styles.link}
          href={wowheadItemUrl(id, locale.slug)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {name}
        </a>
      ) : (
        name
      )}
    </HoverIcon>
  );
}

/**
 * A mount's render as Blizzard gives it (never filtered), in a square frame; where the mount
 * has a 3D model (mountModels.ts), a button that opens it, as a gear render does
 */
function MountArt({ mount, name }: { mount: SeasonMount; name: string }) {
  const { t } = useI18n();
  const model = useMountModel(mount.creatureDisplayId);
  const [open, setOpen] = useState(false);
  const picture = mount.image ? (
    <img src={mount.image} alt={model ? '' : name} loading="lazy" />
  ) : (
    <span className={styles.noArt} aria-hidden />
  );
  if (!model) return <div className={styles.art}>{picture}</div>;
  return (
    <>
      <button
        type="button"
        className={styles.art}
        aria-label={t('rewards.view3d', { name })}
        title={t('rewards.view3d', { name })}
        onClick={() => setOpen(true)}
      >
        {picture}
        <span className={styles.badge3d} aria-hidden>
          3D
        </span>
      </button>
      {open && (
        <ModelDialog model={model} name={name} kind="mount" onClose={() => setOpen(false)} />
      )}
    </>
  );
}

/**
 * A mount: Blizzard's render, its name with the tooltip of the item that teaches it, and the
 * achievement that awards it
 */
export function MountCard({
  mount,
  achievement,
  compact,
}: AchievementMount & { compact?: boolean }) {
  const { locale } = useI18n();
  const item = achievement.item;
  // In the site's language: the item teaching the mount bears its name
  const name = useWowheadName('item', item?.id, mount.name, locale.slug);
  const by = useWowheadName(
    'achievement',
    achievement.achievementId,
    achievement.name,
    locale.slug,
  );
  return (
    <li className={styles.card} data-compact={compact || undefined}>
      <MountArt mount={mount} name={name} />
      <div className={styles.caption}>
        <span className={styles.name}>
          <WowheadHover kind="item" id={item?.id} name={name} />
        </span>
        <span className={styles.sub}>{by}</span>
      </div>
    </li>
  );
}

/**
 * A Vicious mount: its render, its name with the tooltip of the item that teaches it (where
 * Soulseeker knows it, see viciousMountItem), and its faction's emblem with "Vicious mount"
 */
export function ViciousMountCard({ mount }: { mount: PvpViciousMount }) {
  const { t, locale } = useI18n();
  const item = viciousMountItem(mount);
  // In the site's language: the item teaching the mount bears its name
  const name = useWowheadName('item', item, mount.name, locale.slug);
  return (
    <li className={styles.card}>
      <MountArt mount={mount} name={name} />
      <div className={styles.caption}>
        <span className={styles.name}>
          <WowheadHover kind="item" id={item} name={name} />
        </span>
        <span className={styles.sub}>
          {mount.faction && <FactionIcon faction={mount.faction} size="sm" />}
          {t('rewards.vicious')}
        </span>
      </div>
    </li>
  );
}

/** The gear's cards in equal columns, as many as fit */
export function GearGrid({ children }: { children: ReactNode }) {
  return <ul className={styles.gearGrid}>{children}</ul>;
}

/** An item's Wowhead icon (from the tooltip its hover card shows); an empty box until in */
function ItemIcon({ id, name }: { id: number; name: string }) {
  const { locale } = useI18n();
  const icon = useWowheadTooltip('item', id, locale.slug).data?.icon;
  return icon ? (
    <GameIcon src={icon} label={name} size="md" />
  ) : (
    <span className={styles.iconSlot} aria-hidden />
  );
}

/** A set's, arsenal's or tabard's name in the site's language, Blizzard's prefix dropped */
function useGearName(item: PvpGearItem | undefined): string | null {
  const { locale } = useI18n();
  const local = useWowheadName('item', item?.itemId, item?.name ?? '', locale.slug);
  return item ? pvpGearName(item, local === item.name ? undefined : local) : null;
}

/**
 * A set or arsenal in its card: its icon, its name (Wowhead's tooltip, a link to its page)
 * without Blizzard's "Ensemble:" prefix, its faction's emblem where it is one of a Horde and
 * Alliance pair, and the seasons it spans
 */
function GearPieceRow({ piece: { item, faction } }: { piece: PvpGearPiece }) {
  const name = useGearName(item) ?? item.name;
  const spans = item.seasonIds.length > 1 && item.description;
  return (
    <li className={styles.piece}>
      <ItemIcon id={item.itemId} name={name} />
      <div className={styles.caption}>
        <span className={styles.pieceName}>
          <WowheadHover kind="item" id={item.itemId} name={name} />
        </span>
        {(faction || spans) && (
          <span className={styles.sub}>
            {faction && <FactionIcon faction={faction} size="sm" />}
            {spans && <span className={styles.spans}>{item.description}</span>}
          </span>
        )}
      </div>
    </li>
  );
}

/**
 * A card of gear under its heading (a class's sets, or the arsenals), in a Gladiator and an
 * Elite sub-section (the user, 2026-12-08); a tier the card has nothing of is left out
 */
function GearCard({
  head,
  art,
  tiers,
}: {
  head: ReactNode;
  /** The render(s), between the heading and the tiers */
  art?: ReactNode;
  tiers: PvpGearTiers;
}) {
  const { t } = useI18n();
  return (
    <li className={styles.gearCard}>
      <h3 className={styles.gearHead}>{head}</h3>
      {art}
      {PVP_GEAR_TIERS.filter((tier) => tiers[tier].length > 0).map((tier) => (
        <div key={tier} className={styles.tier}>
          <h4 className={styles.tierTitle} data-tier={tier}>
            {t(`rewards.tier.${tier}`)}
          </h4>
          <ul className={styles.pieces}>
            {tiers[tier].map((p) => (
              <GearPieceRow key={p.item.itemId} piece={p} />
            ))}
          </ul>
        </div>
      ))}
    </li>
  );
}

/**
 * One class's sets (the user, 2026-12-08: per class, more intuitive): its icon and name in
 * its colour, then its Gladiator and Elite sets
 */
export function ClassGearCard({
  gear: { cls, sets },
  render,
}: {
  gear: PvpClassGear;
  /** The set's render this season, where there is one (sets/<class>/<season>/) */
  render: Render | null;
}) {
  const { name } = useI18n();
  const className = name('classes', cls.id, cls.name);
  const first = useGearName((sets.gladiator[0] ?? sets.elite[0])?.item);
  return (
    <GearCard
      art={render && <GearRender render={render} name={first ?? className} />}
      head={
        <>
          <ClassIcon cls={cls.slug} size="md" />
          <span data-class-color={classColorKey(cls.slug)}>{className}</span>
        </>
      }
      tiers={sets}
    />
  );
}

/** A weapon render's type folder → its name; another type shows its folder name */
const WEAPON_TYPES: Partial<Record<string, MessageKey>> = {
  '2h_sword': 'rewards.weaponType.2hSword',
};

/**
 * The arsenals, every class's: after the class cards. Its art: the season's weapons on their
 * own (the user, 2026-12-10), a picture of the 2h sword opening a dialog that steps through
 * them all; else the weapon renders held by a character, as before.
 */
export function WeaponsCard({
  seasonId,
  weapons,
  renders,
}: {
  seasonId: number;
  weapons: PvpGearTiers;
  /** The season's weapon renders, one per type (sets/weapons/<season>/<type>/) */
  renders: readonly WeaponRender[];
}) {
  const { t } = useI18n();
  const own = useSeasonWeapons(seasonId);
  const type = (r: WeaponRender) => {
    const key = WEAPON_TYPES[r.type];
    return key ? t(key) : r.type.replaceAll('_', ' ');
  };
  const art = own ? (
    <WeaponsArt weapons={own} />
  ) : (
    renders.length > 0 && (
      <div className={styles.renders}>
        {renders.map((r) => (
          <figure key={r.type} className={styles.render}>
            <GearRender render={r} name={type(r)} caption={type(r)} wide />
          </figure>
        ))}
      </div>
    )
  );
  return (
    <GearCard
      art={art}
      head={
        <>
          <span className={styles.gearGlyph}>
            <NavGlyph icon="nav/gear" size="lg" />
          </span>
          <span>{t('rewards.weapons')}</span>
        </>
      }
      tiers={weapons}
    />
  );
}

/** The 2h sword's picture; a click opens the season's weapons at it */
function WeaponsArt({ weapons }: { weapons: SeasonWeapons }) {
  const { t, locale } = useI18n();
  const first = weapons.looks[weapons.start]!.items[0]!;
  const name = useWowheadName('item', first.id, first.name, locale.slug);
  return (
    <div className={styles.renders}>
      <figure className={styles.render} data-fill>
        <GearRender
          render={{ preview: weapons.preview, model: weapons.looks[weapons.start]!.model }}
          name={t('rewards.weapons')}
          caption={name}
          fill
          wide
          dialog={(close) => <WeaponsDialog weapons={weapons} onClose={close} />}
        />
      </figure>
    </div>
  );
}

/** The season's weapons in 3D, one at a time, the arrows stepping round them */
function WeaponsDialog({ weapons, onClose }: { weapons: SeasonWeapons; onClose: () => void }) {
  const { locale } = useI18n();
  const [at, setAt] = useState(weapons.start);
  const look = weapons.looks[at]!;
  const first = look.items[0]!;
  const name = useWowheadName('item', first.id, first.name, locale.slug);
  const count = weapons.looks.length;
  return (
    <ModelDialog
      model={look.model}
      name={name}
      kind="weapon"
      nav={{ index: at, count, onStep: (by) => setAt((i) => (i + by + count) % count) }}
      onClose={onClose}
    />
  );
}

/**
 * The season's Gladiator tabards (the user, 2026-12-10: beside the weapons): one, or an
 * Alliance and a Horde one, each with its faction's emblem. Headed by the guild tabard glyph
 * (the user, 2026-12-10) of the faction picked in the header.
 */
export function TabardsCard({
  tabards,
  renders,
}: {
  tabards: readonly PvpGearPiece[];
  /** The bucket's renders: a tabard's own, where it has one (tabards/<itemId>/) */
  renders?: GearRenders;
}) {
  const { t } = useI18n();
  const { faction } = usePreferences().preferences;
  const shown = tabards.flatMap((piece) => {
    const render = tabardRender(renders, piece.item.itemId);
    return render ? [{ piece, render }] : [];
  });
  // The picture: the tabard of the faction picked in the header, else the first
  const start = Math.max(
    0,
    shown.findIndex((s) => s.piece.faction?.toLowerCase() === faction),
  );
  return (
    <GearCard
      art={shown.length > 0 && <TabardsArt shown={shown} start={start} />}
      head={
        <>
          <span className={styles.gearGlyph}>
            <NavGlyph icon={`nav/guild-${faction}`} size="lg" />
          </span>
          <span>{t('rewards.tabards')}</span>
        </>
      }
      tiers={{ gladiator: [...tabards], elite: [] }}
    />
  );
}

interface ShownTabard {
  piece: PvpGearPiece;
  render: Render;
}

/** A tabard's name in the site's language, with its side ("… · Horde") where it is one's */
function useTabardName({ piece }: ShownTabard): string {
  const { t } = useI18n();
  const name = useGearName(piece.item) ?? piece.item.name;
  return piece.faction
    ? `${name} · ${t(`faction.${piece.faction.toLowerCase() as 'horde' | 'alliance'}`)}`
    : name;
}

/**
 * The tabard's render (the user, 2026-12-11: on a bare body); a click opens it in 3D, the
 * arrows switching between the Alliance and the Horde one, as the weapons'
 */
function TabardsArt({ shown, start }: { shown: ShownTabard[]; start: number }) {
  const first = shown[start]!;
  const name = useTabardName(first);
  return (
    <GearRender
      render={first.render}
      name={name}
      dialog={(close) => <TabardsDialog shown={shown} start={start} onClose={close} />}
    />
  );
}

function TabardsDialog({
  shown,
  start,
  onClose,
}: {
  shown: ShownTabard[];
  start: number;
  onClose: () => void;
}) {
  const [at, setAt] = useState(start);
  const tabard = shown[at]!;
  const name = useTabardName(tabard);
  const count = shown.length;
  return (
    <ModelDialog
      model={tabard.render.model}
      name={name}
      nav={
        count > 1
          ? { index: at, count, onStep: (by) => setAt((i) => (i + by + count) % count) }
          : undefined
      }
      onClose={onClose}
    />
  );
}

/**
 * Blizzard's words for a reward with its title in the title colour ("Character Title:
 * **Venomous Gladiator**"); the title alone where the words are missing or don't name it
 */
function RewardWords({ words: sent, title }: { words: string | null; title: string | null }) {
  const { t } = useI18n();
  // Its fixed parts in the site's language ("Titre de personnage : Venomous Gladiator")
  const words = sent && localRewardWords(sent, t);
  if (!title) return <span>{words}</span>;
  const at = words ? words.lastIndexOf(title) : -1;
  if (!words || at < 0)
    return (
      <>
        {words && <span>{words}</span>}
        <TitleName>{title}</TitleName>
      </>
    );
  return (
    <span>
      {words.slice(0, at)}
      <TitleName>{title}</TitleName>
      {words.slice(at + title.length)}
    </span>
  );
}

/**
 * What an achievement awards: Blizzard's words for it, the title in its colour, and the
 * reward item (a mount's, an illusion's) linking to Wowhead, with its tooltip. An item alone
 * stands for itself; a legacy achievement without words names its title or mount.
 */
function Award({ achievement: a }: { achievement: SeasonAchievement }) {
  const words = a.item
    ? a.title
      ? a.reward
      : null
    : (a.reward ?? (a.title ? null : (a.mount?.name ?? null)));
  if (!words && !a.title && !a.item) return <>—</>;
  return (
    <span className={styles.award}>
      {(words || a.title) && <RewardWords words={words} title={a.title} />}
      {a.item && <AwardItem item={a.item} />}
    </span>
  );
}

/** A reward item by its name in the site's language, with its tooltip and link */
function AwardItem({ item }: { item: { id: number; name: string } }) {
  const { locale } = useI18n();
  const name = useWowheadName('item', item.id, item.name, locale.slug);
  return <WowheadHover kind="item" id={item.id} name={name} />;
}

/** An achievement by its name in the site's language, with its tooltip */
function AchievementName({
  achievement: a,
}: {
  achievement: Pick<SeasonAchievement, 'achievementId' | 'name'>;
}) {
  const { locale } = useI18n();
  const name = useWowheadName('achievement', a.achievementId, a.name, locale.slug);
  return <WowheadHover kind="achievement" id={a.achievementId} name={name} />;
}

/**
 * A season's achievements: each one's name (Wowhead's tooltip on hover: what it asks), what
 * it awards, and an optional column of the caller's
 */
export function AchievementTable({
  achievements,
  extra,
}: {
  achievements: readonly SeasonAchievement[];
  extra?: { head: string; cell: (achievement: SeasonAchievement) => ReactNode };
}) {
  const { t } = useI18n();
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.achievement')}</th>
          <th scope="col">{t('rewards.award')}</th>
          {extra && (
            <th scope="col" data-num>
              {extra.head}
            </th>
          )}
        </>
      }
    >
      {achievements.map((a, i) => (
        <tr key={a.achievementId ?? `n${i}`}>
          <th scope="row">
            <AchievementName achievement={a} />
          </th>
          <td>
            <Award achievement={a} />
          </td>
          {extra && <td data-num>{extra.cell(a)}</td>}
        </tr>
      ))}
    </RewardTable>
  );
}

/**
 * A raid's Ahead of the Curve and Cutting Edge: each one's name (Wowhead's tooltip on hover)
 * and its difficulty, Heroic or Mythic. They award the feat alone.
 */
export function FeatTable({ feats }: { feats: readonly RaidFeat[] }) {
  const { t } = useI18n();
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.achievement')}</th>
          <th scope="col">{t('difficulty.label')}</th>
        </>
      }
    >
      {[...feats]
        // Heroic's Ahead of the Curve, then Mythic's Cutting Edge
        .sort((a, b) => Number(a.kind === 'cutting-edge') - Number(b.kind === 'cutting-edge'))
        .map((f) => (
          <tr key={f.achievementId}>
            <th scope="row">
              <AchievementName achievement={f} />
            </th>
            <td>{t(f.kind === 'cutting-edge' ? 'difficulty.mythic' : 'difficulty.heroic')}</td>
          </tr>
        ))}
    </RewardTable>
  );
}

/**
 * A mount a raid's boss drops: Blizzard's render, its name with the tooltip and link of the
 * item that teaches it, and the boss (its name in the site's language, from the catalogue)
 */
export function RaidMountCard({
  drop,
  raid,
  compact,
}: {
  drop: RaidMountDrop;
  raid: Raid | undefined;
  compact?: boolean;
}) {
  const { locale, names } = useI18n();
  const name = useWowheadName(
    'item',
    drop.item.id,
    drop.mount?.name ?? drop.item.name,
    locale.slug,
  );
  const boss = raid?.encounters.find((e) => e.slug === drop.encounterSlug);
  const mount: SeasonMount = drop.mount ?? {
    id: 0,
    name: drop.item.name,
    creatureDisplayId: null,
    image: null,
  };
  return (
    <li className={styles.card} data-compact={compact || undefined}>
      <MountArt mount={mount} name={name} />
      <div className={styles.caption}>
        <span className={styles.name}>
          <WowheadHover kind="item" id={drop.item.id} name={name} />
        </span>
        <span className={styles.sub}>
          {raid && boss ? bossName(names, raid, boss) : drop.encounterName}
        </span>
      </div>
    </li>
  );
}

/**
 * The home's PvP widget's three tiles in a row (the user, 2026-12-11: the Gladiator mount, a
 * class's set, the weapons), each a compact card
 */
export function RewardTiles({ children }: { children: ReactNode }) {
  return <ul className={styles.tiles}>{children}</ul>;
}

/** A class's set as a compact card: its render, the class in its colour, the set's name */
export function ClassSetTile({
  gear: { cls, sets },
  render,
}: {
  gear: PvpClassGear;
  render: Render;
}) {
  const { name } = useI18n();
  const className = name('classes', cls.id, cls.name);
  const set = useGearName((sets.elite[0] ?? sets.gladiator[0])?.item);
  return (
    <li className={styles.card} data-compact>
      <div className={styles.tileArt}>
        <GearRender render={render} name={set ?? className} fill />
      </div>
      <div className={styles.caption}>
        <span className={styles.name}>
          <span className={styles.tileHead}>
            <ClassIcon cls={cls.slug} size="sm" />
            <span data-class-color={classColorKey(cls.slug)}>{className}</span>
          </span>
        </span>
        {set && <span className={styles.sub}>{set}</span>}
      </div>
    </li>
  );
}

/** The season's weapons as a compact card: the 2h sword's picture, stepping through them all */
export function WeaponsTile({ weapons }: { weapons: SeasonWeapons }) {
  const { t, locale } = useI18n();
  const first = weapons.looks[weapons.start]!.items[0]!;
  const name = useWowheadName('item', first.id, first.name, locale.slug);
  return (
    <li className={styles.card} data-compact>
      <div className={styles.tileArt}>
        <GearRender
          render={{ preview: weapons.preview, model: weapons.looks[weapons.start]!.model }}
          name={t('rewards.weapons')}
          fill
          wide
          dialog={(close) => <WeaponsDialog weapons={weapons} onClose={close} />}
        />
      </div>
      <div className={styles.caption}>
        <span className={styles.name}>{t('rewards.weapons')}</span>
        <span className={styles.sub}>{name}</span>
      </div>
    </li>
  );
}

/**
 * A raid's feats and achievements in one table (the home's raid widget): Ahead of the Curve
 * and Cutting Edge with their difficulty, then what the achievements award
 */
export function RaidAchievementTable({
  feats,
  achievements,
}: {
  feats: readonly RaidFeat[];
  achievements: readonly SeasonAchievement[];
}) {
  const { t } = useI18n();
  const ordered = [...feats].sort(
    (a, b) => Number(a.kind === 'cutting-edge') - Number(b.kind === 'cutting-edge'),
  );
  return (
    <RewardTable
      head={
        <>
          <th scope="col">{t('rewards.achievement')}</th>
          <th scope="col">{t('rewards.award')}</th>
        </>
      }
    >
      {ordered.map((f) => (
        <tr key={f.achievementId}>
          <th scope="row">
            <AchievementName achievement={f} />
          </th>
          <td>
            {t('rewards.feat')} ·{' '}
            {t(f.kind === 'cutting-edge' ? 'difficulty.mythic' : 'difficulty.heroic')}
          </td>
        </tr>
      ))}
      {achievements.map((a, i) => (
        <tr key={a.achievementId ?? `n${i}`}>
          <th scope="row">
            <AchievementName achievement={a} />
          </th>
          <td>
            <Award achievement={a} />
          </td>
        </tr>
      ))}
    </RewardTable>
  );
}

/** A badge: the season's state */
export function Badge({ tone, children }: { tone: 'live'; children: ReactNode }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}
