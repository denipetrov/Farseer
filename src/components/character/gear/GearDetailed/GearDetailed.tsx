import { useQueries, useQuery } from '@/api/useQuery';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { gameIconUrl, pveCharacterQuery, type MplusRunItem } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import { iconUrl } from '@/lib/assets/assets';
import { characterBackgroundUrl } from '@/lib/character/characterBackgrounds';
import { enchantKey, mark } from '@/lib/compare/compare';
import {
  gameText,
  enchantShortName,
  gemCounts,
  PAPERDOLL,
  slotEnchants,
  tierPieces,
  TIER_SET_SIZE,
  withGemIds,
  type GearBySlot,
  type GearSlot,
  type GearStat,
  type MinorStat,
  type SlotEnchant,
} from '@/lib/character/gear';
import { enchantmentsQuery } from '@/lib/character/enchantments';
import { itemTooltipOptions, useItemTooltip } from '@/lib/wowhead/wowheadItem';
import { useSpellTooltip } from '@/lib/wowhead/wowheadSpell';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { useCompareMarks } from '@/components/compare/compareContext';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { SpellCard } from '@/components/character/talents/TalentIcon/TalentIcon';
import { ItemCard, ItemIcon } from '@/components/character/gear/ItemIcon/ItemIcon';
import styles from './GearDetailed.module.css';

const EMBELLISHMENT_ART = iconUrl('info/embellishments');
const TIER_ART = iconUrl('info/tier-set');
const GEMS_ART = iconUrl('info/gems');
const ENCHANTS_ART = iconUrl('info/enchants');

const QUALITY = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom'];

/**
 * A character's gear, detailed (the user's design, 2026-11-30):
 * - the secondary stats, when there are any (Blizzard's, for a PvP character: Raider.io has
 *   none, so PvE shows none);
 * - four cards, two by two: the embellishments (from Wowhead's tooltip of each piece:
 *   wowheadItem.ts) and the tier set pieces worn ("4/5"); the enchants and the gems
 *   socketed, counted. Every entry opens Wowhead's tooltip;
 * - the paper doll: the game's two columns of slots and the weapons below, around the
 *   character's render (`/pve/character`'s `media.mainRaw`) in their class's scene
 *   (characterBackgrounds.ts). Each piece: its icon (Wowhead's
 *   tooltip on hover), name in its quality's colour, item level, enchant, gems and
 *   embellishment.
 *
 * `/pve/character` is asked for the render and class, unless they are given (`render`,
 * `classId`: the PvP character has its own); its gear is shown unless `items` is given (a
 * run's gear as worn in it, or Blizzard's: pvpCharacter.ts). Stats show the highest first,
 * those at nothing left out. On a narrow page the render sits above one column.
 */
export function GearDetailed({
  region,
  realm,
  name,
  items: given,
  itemLevel,
  stats: allStats = [],
  minorStats = [],
  render: givenRender,
  classId,
}: {
  region: string;
  realm: string;
  name: string;
  /** The gear to show, by slot; else the character's current gear */
  items?: GearBySlot;
  itemLevel?: number | null;
  /** The secondary stats (`pvpGearStats`); none on PvE */
  stats?: readonly GearStat[];
  /** Speed, Leech and Avoidance (`pvpMinorStats`), smaller under the stats; none on PvE */
  minorStats?: readonly MinorStat[];
  /** The full-body render, when the caller has it (null: none); else `/pve/character`'s */
  render?: string | null;
  /** The character's class (its scene), with `render` */
  classId?: number | null;
}) {
  const { t, locale } = useI18n();
  // In a comparison: the other character's gear, to mark this side's against
  const other = useCompareMarks();
  const character = useQuery({
    ...pveCharacterQuery(region, realm, name),
    enabled: givenRender === undefined,
  });
  const items = given ?? withGemIds(character.data?.gear?.items ?? {});
  const level = itemLevel ?? character.data?.gear?.itemLevelEquipped ?? null;
  const render =
    givenRender !== undefined ? givenRender : (character.data?.character.media?.mainRaw ?? null);
  const scene = characterBackgroundUrl(classId ?? character.data?.character.classId);
  const stats = allStats.filter((s) => s.rating > 0).sort((a, b) => b.percent - a.percent);

  // Every piece's tooltip, for its embellishment (each card on hover reuses it)
  const slots = Object.keys(items).filter((s) => items[s]);
  const tooltips = useQueries({
    queries: slots.map((s) => itemTooltipOptions(items[s]!, locale.slug)),
  });
  const embellished = new Map<string, number>();
  slots.forEach((s, i) => {
    const spell = tooltips[i]?.data?.embellishment;
    if (spell) embellished.set(s, spell);
  });

  if (!given && givenRender === undefined && character.isPending)
    return <div className={styles.skeleton} aria-busy />;
  if (!slots.length)
    return (
      <p className={styles.message}>{t(character.isError ? 'widget.unavailable' : 'gear.none')}</p>
    );

  const tier = tierPieces(items);
  const worn = tier.map((p) => p.item.name);
  const gems = gemCounts(items);
  const enchants = slotEnchants(items);
  const slotName = (slot: string) => t(`slot.${slot as GearSlot}`);

  return (
    <section
      className={styles.gear}
      aria-label={t(stats.length ? 'gear.titleStats' : 'gear.title')}
    >
      <header className={styles.head}>
        <SectionTitle icon="nav/gear">
          {t(stats.length ? 'gear.titleStats' : 'gear.title')}
        </SectionTitle>
        {level != null && (
          <span className={styles.level}>
            {t('gear.itemLevel')} <strong>{level}</strong>
          </span>
        )}
      </header>

      {stats.length > 0 && (
        <ul className={styles.stats}>
          {stats.map((s) => (
            <li key={s.key} className={styles.stat} data-stat={s.key}>
              <span className={styles.statName}>{t(`stat.${s.key}`)}</span>
              <span className={styles.rating}>{s.rating.toLocaleString(locale.htmlLang)}</span>
              <strong className={styles.percent}>
                {(s.percent / 100).toLocaleString(locale.htmlLang, {
                  style: 'percent',
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
            </li>
          ))}
        </ul>
      )}
      {minorStats.length > 0 && (
        <ul className={styles.minorStats}>
          {minorStats.map((s) => (
            <li key={s.key} className={styles.minorStat}>
              <span className={styles.muted}>{t(`stat.${s.key}`)}</span>
              <strong>
                {(s.percent / 100).toLocaleString(locale.htmlLang, {
                  style: 'percent',
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </strong>
              <span className={styles.rating}>{s.rating.toLocaleString(locale.htmlLang)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.cards}>
        <Card kind="embellishments" art={EMBELLISHMENT_ART} title={t('gear.embellishments')}>
          {embellished.size ? (
            <ul className={styles.pairs}>
              {[...embellished].map(([slot, spell]) => (
                <li key={slot}>
                  <span className={styles.muted}>{slotName(slot)}</span>
                  <Embellishment spellId={spell} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>{t('gear.none')}</p>
          )}
        </Card>

        <Card
          kind="tier"
          art={TIER_ART}
          title={t('run.tier')}
          badge={`${tier.length}/${TIER_SET_SIZE}`}
        >
          {tier.length ? (
            <ul className={styles.chips}>
              {tier.map(({ slot, item }) => (
                <li key={slot}>
                  <HoverIcon
                    label={`${slotName(slot)}: ${item.name}`}
                    className={styles.chip}
                    data={{
                      'data-compare':
                        other && item.item_id ? mark(other.items, item.item_id) : undefined,
                    }}
                    card={() => <ItemCard item={item} worn={worn} />}
                  >
                    <ItemArt item={item} />
                    {slotName(slot)}
                  </HoverIcon>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>{t('gear.none')}</p>
          )}
        </Card>

        <Card kind="enchants" art={ENCHANTS_ART} title={t('gear.enchants')}>
          {enchants.length ? (
            <ul className={styles.pairs}>
              {enchants.map((e, i) => (
                <li key={`${e.slot}-${i}`}>
                  <span className={styles.muted}>{slotName(e.slot)}</span>
                  <Enchant enchant={e} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>{t('gear.none')}</p>
          )}
        </Card>

        <Card kind="gems" art={GEMS_ART} title={t('gear.gems')}>
          {gems.length ? (
            <ul className={styles.gems}>
              {gems.map((g) => {
                const row = (
                  <>
                    <ItemArt item={{ item_id: g.id ?? 0, name: g.stats, icon: g.icon }} />
                    <span className={styles.count}>{t('gear.count', { count: g.count })}</span>
                    <span className={styles.gemText}>
                      <GemName id={g.id} fallback={g.stats} />
                      <span className={styles.muted}>{g.stats}</span>
                    </span>
                  </>
                );
                return (
                  <li key={g.id ?? g.stats}>
                    {g.id ? (
                      <GemRow id={g.id} count={g.count} stats={g.stats}>
                        {row}
                      </GemRow>
                    ) : (
                      <span className={styles.gemRow}>{row}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.muted}>{t('gear.none')}</p>
          )}
        </Card>
      </div>

      <div className={styles.doll} data-render={render ? '' : undefined}>
        {(render || scene) && <Render src={render} scene={scene} />}
        {(['left', 'right'] as const).map((side) => (
          <ul key={side} className={styles.column} data-side={side}>
            {PAPERDOLL[side].map((slot) => (
              <Piece
                key={slot}
                slot={slot}
                item={items[slot]}
                label={slotName(slot)}
                embellishment={embellished.get(slot)}
                worn={worn}
              />
            ))}
          </ul>
        ))}
        <ul className={styles.weapons}>
          {PAPERDOLL.weapons.map((slot, i) =>
            // An empty off hand (a two-hander worn) is left out
            items[slot] || i === 0 ? (
              <Piece
                key={slot}
                slot={slot}
                item={items[slot]}
                label={slotName(slot)}
                embellishment={embellished.get(slot)}
                worn={worn}
                side={i === 0 ? 'right' : 'left'}
              />
            ) : null,
          )}
        </ul>
      </div>
    </section>
  );
}

function Card({
  kind,
  art,
  title,
  badge,
  children,
}: {
  kind: string;
  art: string | undefined;
  title: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.card} data-kind={kind}>
      <h4 className={styles.cardTitle}>
        {art && <img loading="lazy" src={art} alt="" draggable={false} />}
        <span>{title}</span>
        {badge && <span className={styles.badge}>{badge}</span>}
      </h4>
      {children}
    </section>
  );
}

/**
 * The character's render in their class's scene (the user's art, as it is). The render is
 * left out if Blizzard has none (its URL is worked out, not asked); the scene stays.
 */
function Render({ src, scene }: { src: string | null; scene: string | undefined }) {
  const [failed, setFailed] = useState(false);
  // The scene's file: a data value, so a custom property (read by the CSS)
  const backdrop = scene ? ({ '--scene': `url("${scene}")` } as CSSProperties) : undefined;
  return (
    <div className={styles.renderBox} data-scene={scene ? '' : undefined} style={backdrop}>
      {src && !failed && (
        <img
          loading="lazy"
          className={styles.render}
          src={src}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

/** One slot of the paper doll: the piece (or the slot's name, empty) */
function Piece({
  slot,
  item,
  label,
  embellishment,
  worn,
  side,
}: {
  slot: string;
  item: MplusRunItem | undefined;
  label: string;
  embellishment: number | undefined;
  worn: readonly string[];
  /** Which side the icon is on; by default the column's */
  side?: 'left' | 'right';
}) {
  const { t } = useI18n();
  const other = useCompareMarks();
  if (!item)
    return (
      <li className={styles.piece} data-side={side} data-slot={slot} data-empty>
        <span className={styles.emptyIcon} aria-hidden>
          ?
        </span>
        <span className={styles.lines}>
          <span className={styles.muted}>{label}</span>
        </span>
      </li>
    );
  const quality = QUALITY[item.item_quality ?? 1];
  return (
    <li
      className={styles.piece}
      data-side={side}
      data-slot={slot}
      data-compare={other && item.item_id ? mark(other.items, item.item_id) : undefined}
    >
      <ItemIcon item={item} worn={worn} />
      <span className={styles.lines}>
        <span className={styles.line} title={item.name}>
          <span className={styles.name} data-quality={quality}>
            {item.name}
          </span>
          {item.item_level != null && item.item_level > 1 && (
            <span className={styles.muted}> ({item.item_level})</span>
          )}
        </span>
        {item.enchants_detail?.map((e) => (
          <span
            key={e.name}
            className={`${styles.line} ${styles.enchant}`}
            title={gameText(e.name)}
          >
            {t('gear.enchanted', { name: gameText(e.name) })}
          </span>
        ))}
        {item.gems_detail?.map((g, i) => (
          <span key={i} className={`${styles.line} ${styles.gem}`}>
            <GemName id={g.id ?? null} fallback={g.name} />: {g.name}
          </span>
        ))}
        {embellishment && <SpellName spellId={embellishment} className={styles.line} embellished />}
      </span>
    </li>
  );
}

/** A spell's name in the site's language (an embellishment) */
function SpellName({
  spellId,
  className,
  embellished = false,
}: {
  spellId: number;
  className?: string;
  embellished?: boolean;
}) {
  const { locale } = useI18n();
  const name = useSpellTooltip(spellId, locale.slug).data?.name;
  return (
    <span
      className={className}
      data-embellishment={embellished || undefined}
      title={name ?? undefined}
    >
      {name ?? '…'}
    </span>
  );
}

/** An embellishment: its name, and Wowhead's tooltip of its spell on hover */
function Embellishment({ spellId }: { spellId: number }) {
  const { locale } = useI18n();
  const other = useCompareMarks();
  const name = useSpellTooltip(spellId, locale.slug).data?.name ?? '…';
  return (
    <HoverIcon
      label={name}
      className={styles.embellishment}
      data={{ 'data-compare': other ? mark(other.embellishments, spellId) : undefined }}
      card={() => <SpellCard spellId={spellId} name={name} />}
    >
      {name}
    </HoverIcon>
  );
}

/**
 * An enchant: its icon and own name (the site's language, from Wowhead, without the "Enchant
 * Helm - " the slot beside it already says), Wowhead's tooltip of its item on hover. Raider.io
 * names the item; Blizzard (the PvP character) only the enchantment, whose item Raidbots'
 * enchantments name (enchantments.ts). Only an enchant found in neither shows the enchanted
 * piece's card instead (it lists the enchant).
 */
function Enchant({ enchant: e }: { enchant: SlotEnchant }) {
  const { locale } = useI18n();
  const other = useCompareMarks();
  const known = useQuery({
    ...enchantmentsQuery(),
    enabled: !e.id && e.enchantmentId != null,
  }).data?.get(e.enchantmentId ?? -1);
  const itemId = e.id ?? known?.itemId ?? null;
  const key = enchantKey(e);
  const icon = e.icon ?? known?.itemIcon ?? null;
  const item = itemId ? { item_id: itemId, name: e.name, icon, item_quality: 3 } : null;
  const name = enchantShortName(useItemTooltip(item, locale.slug).data?.name ?? e.name);
  const src = gameIconUrl(icon);
  return (
    <HoverIcon
      label={name}
      className={styles.enchantEntry}
      // Compared by Blizzard's enchantment (PvP), else the enchant's item (PvE): enchantKey
      data={{
        'data-compare': other && key != null ? mark(other.enchants, key) : undefined,
      }}
      card={() => <ItemCard item={item ?? e.piece} />}
    >
      {src && <img loading="lazy" src={src} alt="" draggable={false} />}
      <span>{name}</span>
    </HoverIcon>
  );
}

/** A gem's row, with Wowhead's tooltip of the gem on hover */
function GemRow({
  id,
  count,
  stats,
  children,
}: {
  id: number;
  count: number;
  stats: string;
  children: ReactNode;
}) {
  const { locale } = useI18n();
  const other = useCompareMarks();
  const name = useItemTooltip({ item_id: id, name: stats }, locale.slug).data?.name ?? stats;
  return (
    <HoverIcon
      label={`${count}× ${name} (${stats})`}
      className={styles.gemRow}
      data={{ 'data-compare': other ? mark(other.gems, id) : undefined }}
      card={() => <ItemCard item={{ item_id: id, name, item_quality: 3 }} />}
    >
      {children}
    </HoverIcon>
  );
}

/** An item's picture: Raider.io's icon, else Wowhead's (Blizzard's gear names none) */
function ItemArt({ item }: { item: MplusRunItem }) {
  const { locale } = useI18n();
  const fallback = useItemTooltip(item.icon || !item.item_id ? null : item, locale.slug).data?.icon;
  const src = gameIconUrl(item.icon) ?? fallback;
  return src ? <img loading="lazy" src={src} alt="" draggable={false} /> : <span />;
}

/** A gem's name in the site's language (Wowhead's), else Raider.io's stats */
function GemName({ id, fallback }: { id: number | null; fallback: string }) {
  const { locale } = useI18n();
  const name = useItemTooltip(id ? { item_id: id, name: fallback } : null, locale.slug).data?.name;
  return <span className={styles.gemName}>{name ?? fallback}</span>;
}
