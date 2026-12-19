/**
 * A season's weapons in 3D, each on its own (the user, 2026-12-10): the arsenal's weapons
 * (its Elite one, else its Gladiator one), one GLB per look, and a picture of its 2h sword
 * for the card. On R2 beside the gear sets (`config.gearAssetsUrl`), under weapons/, uploaded
 * by the wow-export-gear skill (stage-weapons.mjs, then upload-r2.mjs).
 *
 * weapons/index.json:
 * `{ "<season>": { preview: "<season>.png", start, looks: [{ display, items: [{ id, name }] }] } }`;
 * each look is `<display>.glb` beside it, `start` the look the picture shows.
 */
import { queryOptions } from '@tanstack/react-query';
import { useQuery } from '@/api/useQuery';
import { config } from '@/config';
import { assetUrl, gearRendersEnabled } from '@/lib/seasons/gearRenders';

const file = (name: string) => assetUrl(`weapons/${name}`);

/** One weapon look: its model, and the items wearing it (the first names it) */
interface WeaponLook {
  model: string;
  items: { id: number; name: string }[];
}

/** A season's weapons: the card's picture, the looks, and the one the picture shows */
export interface SeasonWeapons {
  preview: string;
  start: number;
  looks: WeaponLook[];
}

interface Stored {
  preview: string;
  start: number;
  looks: { display: number; items: { id: number; name: string }[] }[];
}

const weaponModelsQuery = () =>
  queryOptions({
    queryKey: ['weapon-models', config.gearAssetsUrl],
    // 3D models: the browser's alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: async ({ signal }): Promise<Record<string, Stored>> => {
      // None (or no bucket set): the card shows the character-held renders, as before
      if (!gearRendersEnabled()) return {};
      const res = await fetch(file('index.json'), { signal });
      if (res.status === 404) return {};
      if (!res.ok) throw new Error(`weapon index: ${res.status}`);
      return (await res.json()) as Record<string, Stored>;
    },
    // As the gear renders' manifest: uploads add seasons
    staleTime: 10 * 60_000,
    gcTime: 60 * 60_000,
  });

/** A season's weapons in 3D; null while unknown or without */
export function useSeasonWeapons(seasonId: number): SeasonWeapons | null {
  const { data } = useQuery(weaponModelsQuery());
  const s = data?.[seasonId];
  if (!s?.looks.length) return null;
  return {
    preview: file(s.preview),
    start: Math.min(Math.max(s.start, 0), s.looks.length - 1),
    looks: s.looks.map((l) => ({ model: file(`${l.display}.glb`), items: l.items })),
  };
}
