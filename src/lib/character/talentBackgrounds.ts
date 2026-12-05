/**
 * The talent trees' backgrounds, one per spec (the user's art, 2026-11-30; as Wowhead's
 * calculator): `src/assets/images/backgrounds/talent-tree/<class>/<spec>.jpg`, 1614 × 776.
 * The user's file names are kept as they are ("deathknight", "beast-mastery"): files are
 * matched by letters only, so they need not follow the spec slugs.
 */
import { resolveSpec } from '@/lib/wow/specs';

// Hashed URLs only: the browser fetches a picture when a tree shows it
const files = import.meta.glob<string>('/src/assets/images/backgrounds/talent-tree/*/*.jpg', {
  eager: true,
  import: 'default',
});

const fold = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '');

/** "deathknight/beastmastery" (letters only) → URL */
const byKey = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const match = /\/talent-tree\/([^/]+)\/([^/]+)\.jpg$/.exec(path);
  if (match) byKey.set(`${fold(match[1]!)}/${fold(match[2]!)}`, url);
}

/** A spec's talent tree background (by its id), or undefined when there is none */
export function talentBackgroundUrl(specId: number | null | undefined): string | undefined {
  const spec = resolveSpec(specId);
  return spec ? byKey.get(`${fold(spec.classSlug)}/${spec.slug}`) : undefined;
}
