/**
 * The class pages' address checks, PvP's and PvE's: `mage` / `fire`, `druid` / `melee`, or a
 * class's `all` (its whole board)
 */
import { resolveClass } from '@/lib/wow/classes';
import { classRoleKinds, roleSlug } from '@/lib/wow/roles';
import { resolveSpec } from '@/lib/wow/specs';

/**
 * The menu's "All" row under a class, in place of a spec or a role: the whole class's board
 * (Soulseeker's `class=` alone). No spec or role has this slug.
 */
export const ALL = 'all';

/** `mage` / `fire`: a spec of that class, by Soulseeker's slugs; or `mage` / `all`. */
export const isSpecParams = (p: { class: string; spec: string }) =>
  p.spec === ALL ? !!resolveClass(p.class) : !!resolveSpec(p.spec, p.class);

/** `druid` / `melee`: a role (`tank`, `healer`, `melee`, `ranged`) the class plays; or `all`. */
export const isClassRoleParams = (p: { class: string; role: string }) =>
  p.role === ALL
    ? !!resolveClass(p.class)
    : classRoleKinds(p.class).some((k) => roleSlug(k) === p.role);
