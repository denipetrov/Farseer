/**
 * The scene behind a character's render, one per class (the user's art, 2026-11-30):
 * `src/assets/images/backgrounds/character/<class>.webp`, 2400 × 1860, dark at the edges.
 * The user's file names are kept ("deathknight"): matched by letters only.
 */
import { resolveClass, type ClassInput } from '@/lib/wow/classes';

// Hashed URLs only: the browser fetches a picture when a render shows it
const files = import.meta.glob<string>('/src/assets/images/backgrounds/character/*.webp', {
  eager: true,
  import: 'default',
});

const fold = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '');

const byClass = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const match = /\/character\/([^/]+)\.webp$/.exec(path);
  if (match) byClass.set(fold(match[1]!), url);
}

/** A class's scene (any class shape: id, slug, name), or undefined when there is none */
export function characterBackgroundUrl(cls: ClassInput): string | undefined {
  const c = resolveClass(cls);
  return c ? byClass.get(fold(c.slug)) : undefined;
}
