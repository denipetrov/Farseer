/**
 * The gear's renders (the user, 2026-12-09): their wow.export exports, served from
 * Cloudflare R2 (`config.gearAssetsUrl`), uploaded by the wow-export-gear skill
 * (`.claude/skills/wow-export-gear/upload-r2.mjs`). A preview picture, and the 3D model it
 * was taken from:
 *
 *   sets/<class>/<season>/<model>.png  + .obj (+ .mtl, .blend.json) or .gltf (+ .bin)
 *   sets/weapons/<season>/<type>/<model>.png + .obj or .gltf
 *   item/objectcomponents/…  helm, shoulder and other item textures every model shares
 *   mounts/<displayId>.glb   a season mount's animated model (Stand and MountSpecial), by its
 *                            creature display id (`mountModels.ts`)
 *   tabards/<itemId>/<model>.png + .obj (+ .mtl)  a Gladiator tabard on a bare body (the user,
 *                            2026-12-11), by the tabard's item id; the files every tabard
 *                            shares (the body's) once, in tabards/_shared/, named `../_shared/…`
 *   manifest.json            every model and its picture: what renders there are, and
 *                            `same`: a class's season wearing the set of an earlier one
 *                            ({"warrior/20": "warrior/19"}), exported once; `tabardSame`: a
 *                            tabard with the same look as another ({"<itemId>": <itemId>})
 *
 * OBJ is preferred (the user's druid, 2026-12-09): wow.export's OBJ export applies the item
 * attachments ("Apply current animation pose"); its glTF leaves them at the origin.
 * `<model>` is the body it is worn on (`humanmale_hd`). A model names its files relative to
 * itself, as wow.export wrote it (backslashes, `..\..\..\item\…`): the 3D viewer asks
 * `gearAssetUrl` for each one.
 */
import { queryOptions } from '@tanstack/react-query';
import { config } from '@/config';
import type { ClassSlug } from '@/lib/wow/classes';

/** A render: its picture's URL, and its model's path (to load through `gearModelUrl`) */
export interface GearRender {
  preview: string;
  model: string;
}

/** A weapon's render, by its type ("2h_sword") */
export interface WeaponRender extends GearRender {
  type: string;
}

/** The renders found, by `<class>/<season>` and by season; the mounts' display ids; the tabards' */
export interface GearRenders {
  classes: Map<string, GearRender>;
  weapons: Map<number, WeaponRender[]>;
  mounts: Set<number>;
  /** By the tabard's item id */
  tabards: Map<number, GearRender>;
}

/** The path under the bucket of a file a model names: slashes, `..` resolved */
export function normaliseGearPath(path: string): string {
  const out: string[] = [];
  for (const part of path.replaceAll('\\', '/').split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}

/** A model's picture: the same name, .png (the path itself when it is no model) */
const pngOf = (path: string) => path.replace(/\.(?:gltf|obj)$/, '.png');

/**
 * The renders found among the files' paths (under the bucket), a model with its picture;
 * `same` gives a `<class>/<season>` the render of the one it shares its set with
 */
export function findGearRenders(
  paths: readonly string[],
  same: Readonly<Record<string, string>> = {},
  /** A tabard staged as another's look (the same files): its item id → that one's */
  tabardSame: Readonly<Record<string, number>> = {},
): GearRenders {
  const have = new Set(paths);
  const classes = new Map<string, GearRender>();
  const weapons = new Map<number, WeaponRender[]>();
  const mounts = new Set<number>();
  const tabards = new Map<number, GearRender>();
  // An OBJ over a glTF of the same picture
  const better = (path: string, old: GearRender | undefined) =>
    !old || (old.model.endsWith('.gltf') && path.endsWith('.obj') && old.preview === pngOf(path));
  for (const path of [...paths].sort()) {
    const mount = /^mounts\/(\d+)\.glb$/.exec(path);
    if (mount) {
      mounts.add(Number(mount[1]));
      continue;
    }
    const preview = pngOf(path);
    if (preview === path || !have.has(preview)) continue;
    const tabard = /^tabards\/(\d+)\/[^/]+\.obj$/.exec(path);
    if (tabard) {
      tabards.set(Number(tabard[1]), { preview, model: path });
      continue;
    }
    const weapon = /^sets\/weapons\/(\d+)\/([^/]+)\/[^/]+\.(?:gltf|obj)$/.exec(path);
    if (weapon) {
      const season = Number(weapon[1]);
      const list = weapons.get(season) ?? [];
      // One body per weapon type: the first by name
      const at = list.findIndex((w) => w.type === weapon[2]);
      if (better(path, list[at])) {
        const render = { type: weapon[2]!, preview, model: path };
        if (at >= 0) list[at] = render;
        else list.push(render);
      }
      weapons.set(season, list);
      continue;
    }
    const set = /^sets\/([a-z]+)\/(\d+)\/[^/]+\.(?:gltf|obj)$/.exec(path);
    const key = set && `${set[1]}/${set[2]}`;
    if (set && set[1] !== 'weapons' && better(path, classes.get(key!)))
      classes.set(key!, { preview, model: path });
  }
  for (const [key, from] of Object.entries(same)) {
    const render = classes.get(from);
    if (render && !classes.has(key)) classes.set(key, render);
  }
  for (const [item, from] of Object.entries(tabardSame)) {
    const render = tabards.get(from);
    if (render && !tabards.has(Number(item))) tabards.set(Number(item), render);
  }
  return { classes, weapons, mounts, tabards };
}

/** A file's URL in the bucket */
export const assetUrl = (path: string, base = config.gearAssetsUrl) => `${base}/${path}`;
const withUrl = <T extends GearRender>(r: T): T => ({ ...r, preview: assetUrl(r.preview) });

/** Whether renders are configured at all (no bucket: the cards show none) */
export const gearRendersEnabled = () => config.gearAssetsUrl !== '';

/** The bucket's manifest, read into renders; read again now and then (uploads add seasons) */
export const gearRendersQuery = () =>
  queryOptions({
    queryKey: ['gear-renders', config.gearAssetsUrl],
    // The renders' index on R2: art, read by the browser alone (api/useQuery.ts)
    meta: { ssr: false },
    queryFn: async ({ signal }): Promise<GearRenders> => {
      const res = await fetch(assetUrl('manifest.json'), { signal });
      if (!res.ok) throw new Error(`gear manifest: ${res.status}`);
      const { files, same, tabardSame } = (await res.json()) as {
        files: string[];
        same?: Record<string, string>;
        tabardSame?: Record<string, number>;
      };
      return findGearRenders(files, same, tabardSame);
    },
    enabled: gearRendersEnabled(),
    staleTime: 10 * 60_000,
    gcTime: 60 * 60_000,
  });

/** A class's set render in a season; null where there is none (yet) */
export function classRender(
  renders: GearRenders | undefined,
  cls: ClassSlug,
  seasonId: number,
): GearRender | null {
  const r = renders?.classes.get(`${cls}/${seasonId}`);
  return r ? withUrl(r) : null;
}

/** A tabard's render (its picture and model), by its item id; null without one */
export function tabardRender(renders: GearRenders | undefined, itemId: number): GearRender | null {
  const r = renders?.tabards.get(itemId);
  return r ? withUrl(r) : null;
}

/** A season's weapon renders, by type name */
export function weaponRenders(renders: GearRenders | undefined, seasonId: number) {
  return (renders?.weapons.get(seasonId) ?? []).map(withUrl);
}

/** Where a model's files seem to be, before `gearAssetUrl` gives their real URLs */
const VIRTUAL = '/__gear__/';

/** The URL the 3D viewer loads a model from (`gearAssetUrl` maps it and its files) */
export const gearModelUrl = (model: string) => VIRTUAL + model;

/**
 * The real URL of a file a model names (the loader's URL modifier). A shared item texture
 * is found under item/ however deep the model sits (the weapon export names it from one
 * folder higher). Any other URL is left as it is.
 */
export function gearAssetUrl(requested: string, base = config.gearAssetsUrl): string {
  if (!requested.startsWith(VIRTUAL)) return requested;
  const path = normaliseGearPath(decodeURI(requested.slice(VIRTUAL.length)));
  const shared = path.indexOf('item/objectcomponents/');
  return assetUrl(shared > 0 ? path.slice(shared) : path, base);
}
