import type { Expansion } from '@/api/gameData';

/** Letters only, lowercase, without a leading "The": "The Burning Crusade" → "burningcrusade" */
const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/^the\s+/, '')
    .replace(/[^a-z]/g, '');

/**
 * An expansion's id by the English name Blizzard's PvP titles give it, on the English list
 * (`/expansions?locale=en_US`): `Midnight` → 11, and a short form too (`Warlords` → 5,
 * `The Burning Crusade` → 1, as Blizzard's list has `Burning Crusade`). Null when unknown.
 */
export function expansionIdOf(
  expansions: readonly Expansion[] | undefined,
  englishName: string,
): number | null {
  const name = fold(englishName);
  if (!name || !expansions) return null;
  return (
    expansions.find((x) => fold(x.name) === name)?.id ??
    expansions.find((x) => fold(x.name).startsWith(name))?.id ??
    null
  );
}
