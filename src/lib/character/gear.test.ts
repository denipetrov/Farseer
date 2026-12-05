import { describe, expect, it } from 'vitest';
import type { MplusRunItem } from '@/api/pve';
import {
  enchantShortName,
  gameText,
  gemCounts,
  pvpGearStats,
  pvpMinorStats,
  slotEnchants,
  tierPieces,
  withGemIds,
} from './gear';
import { embellishmentSpell } from '@/lib/wowhead/wowheadItem';

const item = (name: string, extra: Partial<MplusRunItem> = {}): MplusRunItem => ({
  item_id: 1,
  name,
  ...extra,
});

const lapis = { id: 240910, name: '16 Crit & 7 Vers', icon: 'gem_red' };
const diamond = { id: 240983, name: '32 Primary', icon: 'gem_green' };

describe('tierPieces', () => {
  it('lists the set pieces in paper doll order', () => {
    const pieces = tierPieces({
      hands: item('Gloves', { tier: '36' }),
      head: item('Helm', { tier: '36' }),
      neck: item('Neck'),
    });
    expect(pieces.map((p) => p.slot)).toEqual(['head', 'hands']);
  });
});

describe('gemCounts', () => {
  it('counts each kind of gem, the most used first', () => {
    const gems = gemCounts({
      head: item('Helm', { gems_detail: [diamond] }),
      neck: item('Neck', { gems_detail: [lapis, lapis] }),
      finger1: item('Ring', { gems_detail: [lapis] }),
    });
    expect(gems).toEqual([
      { id: 240910, icon: 'gem_red', stats: '16 Crit & 7 Vers', count: 3 },
      { id: 240983, icon: 'gem_green', stats: '32 Primary', count: 1 },
    ]);
  });
});

describe('withGemIds', () => {
  it('fills gems from the gem details, leaving a run’s own alone', () => {
    const items = withGemIds({
      neck: item('Neck', { gems_detail: [diamond, lapis] }),
      head: item('Helm', { gems: [7], gems_detail: [lapis] }),
    });
    expect(items.neck!.gems).toEqual([240983, 240910]);
    expect(items.head!.gems).toEqual([7]);
  });
});

describe('pvpGearStats', () => {
  it('reads Blizzard’s statistics, versatility from its damage bonus', () => {
    expect(
      pvpGearStats({
        meleeCrit: { rating: 843, value: 27.33 },
        meleeHaste: { rating: 1162, value: 26.41 },
        mastery: null,
        versatility: 818,
        versatilityDamageDoneBonus: 15.15,
      }),
    ).toEqual([
      { key: 'crit', rating: 843, percent: 27.33 },
      { key: 'haste', rating: 1162, percent: 26.41 },
      { key: 'versatility', rating: 818, percent: 15.15 },
    ]);
    expect(pvpGearStats(null)).toEqual([]);
  });
});

describe('embellishmentSpell', () => {
  // Wowhead's tooltip of Spellbreaker's March (embellished with Arcanoweave Lining), cut
  const embellished =
    '<br>Unique-Equipped: Embellished (2)</td></tr></table><table><tr><td><!--rr--><!--useText:0:1-->' +
    '<span id="useText1" class="q2">Equip: <!--useEffect:0:1--><a href="/spell=1283697/arcanoweave-lining" class="q2">Your spells';

  it('finds the embellishment’s spell on an embellished item', () => {
    expect(embellishmentSpell(embellished)).toBe(1283697);
  });

  it('is null for an item that is not embellished, even with an Equip effect', () => {
    expect(
      embellishmentSpell('<span class="q2">Equip: <a href="/spell=5/x">Something</a></span>'),
    ).toBeNull();
  });
});

describe('gameText', () => {
  it('drops the game’s colour codes', () => {
    expect(gameText("|cnIQ4:Ancient Hash'ey Battle Art|r")).toBe("Ancient Hash'ey Battle Art");
    expect(gameText('|cFF00FF00Green|r text')).toBe('Green text');
    expect(gameText('Enchant Boots - Lynx')).toBe('Enchant Boots - Lynx');
  });
});

describe('slotEnchants', () => {
  it('lists the enchants in paper doll order, their names cleaned', () => {
    const enchants = slotEnchants({
      feet: item('Boots', { enchants_detail: [{ id: 3, name: 'Enchant Boots - Lynx' }] }),
      head: item('Helm', { enchants_detail: [{ id: 1, name: '|cnIQ4:Hex|r', icon: 'x' }] }),
    });
    expect(enchants.map(({ piece, ...rest }) => [rest, piece.name])).toEqual([
      [{ slot: 'head', id: 1, name: 'Hex', icon: 'x', enchantmentId: null }, 'Helm'],
      [
        { slot: 'feet', id: 3, name: 'Enchant Boots - Lynx', icon: null, enchantmentId: null },
        'Boots',
      ],
    ]);
  });
});

describe('enchantShortName', () => {
  it('drops the "Enchant Slot - " part', () => {
    expect(enchantShortName('Enchant Helm - Empowered Hex of Leeching')).toBe(
      'Empowered Hex of Leeching',
    );
    expect(enchantShortName("Rite of the Hash'ey")).toBe("Rite of the Hash'ey");
  });
});

describe('pvpMinorStats', () => {
  it('reads Speed, Leech and Avoidance, a missing one as 0', () => {
    expect(
      pvpMinorStats({
        speed: { rating: 98, value: 8.52 },
        lifesteal: null,
        avoidance: { rating: 0, value: 0 },
      }),
    ).toEqual([
      { key: 'speed', rating: 98, percent: 8.52 },
      { key: 'lifesteal', rating: 0, percent: 0 },
      { key: 'avoidance', rating: 0, percent: 0 },
    ]);
    expect(pvpMinorStats(null)).toEqual([]);
  });
});
