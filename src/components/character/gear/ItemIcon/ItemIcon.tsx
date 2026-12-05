import { gameIconUrl, type MplusRunItem } from '@/api/pve';
import { HoverIcon } from '@/components/ui/HoverIcon/HoverIcon';
import { useI18n } from '@/i18n/useI18n';
import { gameText } from '@/lib/character/gear';
import { useItemTooltip } from '@/lib/wowhead/wowheadItem';
import { withWornSet } from '@/lib/wowhead/wowheadTooltipHtml';
import tipStyles from '@/components/icons/WowheadTooltip.module.css';
import styles from './ItemIcon.module.css';

const QUALITY = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom'];

/**
 * A piece of gear (Raider.io's item, drawn as given): its icon framed in its quality's
 * colour. Its card is Wowhead's tooltip of the item as worn (its bonuses, enchant and gems),
 * asked for when it opens; until it comes, Raider.io's name, level, enchants and gems.
 */
export function ItemIcon({
  item,
  worn = [],
}: {
  item: MplusRunItem;
  /** The names of the set pieces the player wears: the card's set line counts them */
  worn?: readonly string[];
}) {
  const { locale } = useI18n();
  // Blizzard's gear names no icon: Wowhead's (the same tooltip the card shows)
  const fallback = useItemTooltip(item.icon ? null : item, locale.slug).data?.icon;
  const src = gameIconUrl(item.icon) ?? fallback;
  const quality = QUALITY[item.item_quality ?? 1];
  return (
    <HoverIcon
      label={item.name}
      className={styles.item}
      data={{ 'data-quality': quality }}
      card={() => <ItemCard item={item} quality={quality} worn={worn} />}
    >
      {src && <img src={src} alt="" loading="lazy" draggable={false} />}
    </HoverIcon>
  );
}

/**
 * Wowhead's tooltip of the item as worn; Raider.io's facts until (or unless) it comes. Also
 * the card of the detailed gear's tier set pieces and gems.
 */
export function ItemCard({
  item,
  quality = QUALITY[item.item_quality ?? 1],
  worn = [],
}: {
  item: MplusRunItem;
  quality?: string | undefined;
  worn?: readonly string[];
}) {
  const { t, locale } = useI18n();
  const html = useItemTooltip(item, locale.slug).data?.html;
  if (html)
    return (
      // Rebuilt from an allow-list by wowheadTooltipHtml, the worn set filled in after
      <div
        className={tipStyles.tooltip}
        dangerouslySetInnerHTML={{ __html: withWornSet(html, worn) }}
      />
    );
  return (
    <span className={styles.itemCard}>
      <strong data-quality={quality}>{item.name}</strong>
      {item.item_level != null && <span>{t('run.itemLevel', { level: item.item_level })}</span>}
      {item.tier && <span className={styles.muted}>{t('run.tierPiece')}</span>}
      {item.enchants_detail?.map((e) => (
        <span key={e.name} className={styles.enchant}>
          {gameText(e.name)}
        </span>
      ))}
      {item.gems_detail?.map((g, i) => (
        <span key={`${g.name}-${i}`} className={styles.gem}>
          {g.name}
        </span>
      ))}
    </span>
  );
}
