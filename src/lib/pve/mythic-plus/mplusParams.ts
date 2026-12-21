/**
 * URL checks of the archived Mythic+ pages (`/<lang>/pve/mythic-plus/archives/…`) and the run
 * page: the season. The class, spec and role checks are `lib/site/classParams.ts`.
 */
/**
 * An archive page's search params: the season, by its slug (`season-tww-3`). Optional, so a
 * link without one opens the page's default (the latest finished season); a malformed value
 * is dropped. Whether the season exists is for the page to check against the catalogue.
 */
export interface ArchiveSearch {
  season?: string;
}

export const validateMplusArchiveSearch = (search: Record<string, unknown>): ArchiveSearch => ({
  season:
    typeof search.season === 'string' && /^[a-z0-9-]{1,48}$/.test(search.season)
      ? search.season
      : undefined,
});
