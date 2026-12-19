import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MplusRunItem } from '@/api/pve';
import type { GearBySlot } from '@/lib/character/gear';
import { embellishmentSpell, useEmbellishments } from './wowheadItem';

// Cut from Wowhead's answers for item 237834 (2026-12-19)
const ENGLISH =
  'Unique-Equipped: Embellished (2)<span class="q2">Equip: <!--useEffect:0:1--><a href="/spell=1283697/arcanoweave-lining" class="q2">Your spells</a></span>';
const GERMAN =
  'Einzigartig angelegt: Verziert (2)<span class="q2">Anlegen: <!--useEffect:0:1--><a href="/de/spell=1283697/arkanostofffutter" class="q2">Eure Zauber</a></span>';

const piece = (item: Partial<MplusRunItem>): MplusRunItem => ({
  item_id: 237834,
  name: 'Belt',
  ...item,
});

function Gear({ items }: { items: GearBySlot }) {
  return [...useEmbellishments(items)].map(([slot, e]) => `${slot}:${e.spellId}:${e.name}`).join();
}

/** Renders the gear; what it shows, and what it asked Wowhead */
function show(items: GearBySlot) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    return { ok: true, json: async () => ({ name: 'Belt', icon: 'inv_belt', tooltip: ENGLISH }) };
  });
  const box = document.createElement('div');
  act(() =>
    createRoot(box).render(
      <QueryClientProvider client={new QueryClient()}>
        <Gear items={items} />
      </QueryClientProvider>,
    ),
  );
  return { box, asked };
}

afterEach(() => vi.unstubAllGlobals());

describe('embellishments', () => {
  it('come with the gear: Wowhead is not asked', () => {
    const { box, asked } = show({
      waist: piece({ bonuses: [8960], embellishment: { spellId: 5, name: 'Lining' } }),
      head: piece({ bonuses: [1], embellishment: null }),
    });
    expect(box.textContent).toBe('waist:5:Lining');
    expect(asked).toEqual([]);
  });

  it('are read from the English tooltip where the gear names no effect', async () => {
    const { box, asked } = show({
      // Blizzard could not be asked; and a run's gear, which says nothing but the bonus id
      waist: piece({ bonuses: [8960], embellishment: { spellId: null, name: null } }),
      wrist: piece({ bonuses: [8960, 2] }),
      head: piece({ bonuses: [1] }),
    });
    await vi.waitFor(() => expect(box.textContent).toBe('waist:1283697:null,wrist:1283697:null'));
    expect(asked).toHaveLength(2);
    expect(asked.every((url) => url.includes('locale=0'))).toBe(true);
  });

  it('are not read from a translated tooltip', () => {
    expect(embellishmentSpell(ENGLISH)).toBe(1283697);
    expect(embellishmentSpell(GERMAN)).toBeNull();
  });
});
