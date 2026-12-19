/**
 * Items' names and icons by id (`GET /items-and-spells`, Soulseeker 5fbe8d5): Blizzard's, in
 * the language asked. Components ask for one item each; what they ask for together goes out as
 * one request (60 ids at most, Soulseeker's limit). Spells are not asked for: Blizzard has no
 * record of the ones the site would need (embellishment effects, PvP talents).
 */
import { queryOptions } from '@tanstack/react-query';
import type { LocaleCode } from '@/i18n/locales';
import { api } from '.';

interface ItemRecord {
  id: number;
  /** Null when Blizzard has no such item */
  name: string | null;
  /** On Blizzard's image server (56 px) */
  iconUrl: string | null;
}

interface ItemsAndSpellsResponse {
  /** An id that could not be read now is left out */
  items: ItemRecord[];
}

const MAX_IDS = 60;
/** Long enough for everything one render asks for */
const GATHER_MS = 10;

interface Waiting {
  id: number;
  resolve: (record: ItemRecord) => void;
  reject: (error: unknown) => void;
}

const waiting = new Map<LocaleCode, Waiting[]>();

async function ask(locale: LocaleCode, batch: Waiting[]): Promise<void> {
  try {
    const { items } = await api.get<ItemsAndSpellsResponse>('/items-and-spells', {
      items: batch.map((w) => w.id).join(','),
      locale,
    });
    const byId = new Map(items.map((item) => [item.id, item]));
    for (const { id, resolve, reject } of batch) {
      const record = byId.get(id);
      if (record) resolve(record);
      else reject(new Error(`Item ${id} could not be read now`));
    }
  } catch (error) {
    for (const { reject } of batch) reject(error);
  }
}

function itemRecord(id: number, locale: LocaleCode): Promise<ItemRecord> {
  return new Promise((resolve, reject) => {
    const batch = waiting.get(locale) ?? [];
    batch.push({ id, resolve, reject });
    if (batch.length > 1) return;
    waiting.set(locale, batch);
    setTimeout(() => {
      waiting.delete(locale);
      for (let i = 0; i < batch.length; i += MAX_IDS) void ask(locale, batch.slice(i, i + MAX_IDS));
    }, GATHER_MS);
  });
}

export const itemRecordQuery = (id: number | null | undefined, locale: LocaleCode) =>
  queryOptions({
    queryKey: ['game', 'item', id, locale],
    queryFn: () => itemRecord(id!, locale),
    enabled: !!id,
    meta: { ssr: false },
    staleTime: Infinity,
    gcTime: Infinity,
    // An id Soulseeker could not read has another source (lib/wowhead/gameItem.ts)
    retry: false,
  });
