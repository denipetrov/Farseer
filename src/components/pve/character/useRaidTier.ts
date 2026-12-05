import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import { pveCharacterRaidQuery, type PveCharacter, type PveRaidPart, type Raid } from '@/api/pve';
import { raidTiers, type RaidTier } from '@/lib/pve/raids/raids';

/**
 * The raid tier shown (null: the newest) and the character's progress in its raids. The whole
 * page carries the current expansion's raids; any other raid is asked for on its own
 * (`raidProgression`). The header and the raid widget read the same tier (the user,
 * 2026-12-04: the header follows the widget's dropdown).
 */
export function useRaidTier(
  data: PveCharacter | undefined,
  chosen: string | null,
  catalogue: readonly Raid[] | undefined,
): {
  tiers: RaidTier[];
  tier: RaidTier | undefined;
  /** The page's raid parts with the asked-for raids' merged in */
  part: PveRaidPart;
  pending: boolean;
  failed: boolean;
} {
  const region = data?.region ?? '';
  const tiers = useMemo(() => raidTiers(catalogue ?? [], region), [catalogue, region]);
  const tier = tiers.find((t) => t.key === chosen) ?? tiers[0];
  const answers = useQueries({
    queries: data
      ? (tier?.raids ?? [])
          .filter((r) => !data.raidProgression?.[r.slug])
          .map((r) => pveCharacterRaidQuery(region, data.realmSlug, data.character.name, r.slug))
      : [],
  });
  const part: PveRaidPart = {
    raidProgression: Object.assign(
      {},
      data?.raidProgression,
      ...answers.map((a) => a.data?.raidProgression),
    ),
    raidAchievementCurve: [
      ...(data?.raidAchievementCurve ?? []),
      ...answers.flatMap((a) => a.data?.raidAchievementCurve ?? []),
    ],
    raidBosses: Object.assign({}, data?.raidBosses, ...answers.map((a) => a.data?.raidBosses)),
  };
  return {
    tiers,
    tier,
    part,
    pending: answers.some((a) => a.isPending),
    failed: answers.some((a) => a.isError),
  };
}
