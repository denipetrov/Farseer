/** Blizzard's regions its APIs cover, in the site's order: PvP, the raid boards, the Group Finder */
export const PVP_REGIONS = ['us', 'eu', 'kr', 'tw'] as const;
export type PvpRegion = (typeof PVP_REGIONS)[number];
export const isPvpRegion = (v: unknown): v is PvpRegion =>
  (PVP_REGIONS as readonly unknown[]).includes(v);

/** Raider.io's regions: Mythic+ covers China too */
export const PVE_REGIONS = [...PVP_REGIONS, 'cn'] as const;
export type PveRegion = (typeof PVE_REGIONS)[number];

/** The Mythic+ boards' regions, `world` (every region together, the boards' default) first */
export const PVE_BOARDS = ['world', ...PVE_REGIONS] as const;
export type PveBoard = (typeof PVE_BOARDS)[number];

/**
 * Blizzard's regions, as the API spells them (`us`, `eu`, `kr`, `tw`, `cn`), and the
 * names shown to people. `us` covers the Americas and Oceania.
 */
const REGION_NAMES: Readonly<Record<string, string>> = {
  us: 'Americas',
  eu: 'Europe',
  kr: 'Korea',
  tw: 'Taiwan',
  cn: 'China',
};

/** "eu" → "Europe"; an unknown region is shown as its code in capitals. */
export function regionName(region: string): string {
  const code = region.trim().toLowerCase();
  return REGION_NAMES[code] ?? code.toUpperCase();
}

/**
 * A realm as shown: a display name stays as it is; a slug (the API sends one when it has
 * no name) becomes words: "burning-legion" → "Burning Legion".
 */
export function realmLabel(realm: string): string {
  if (!/^[a-z0-9-]+$/.test(realm)) return realm;
  return realm
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
