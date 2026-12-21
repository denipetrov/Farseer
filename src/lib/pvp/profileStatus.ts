/**
 * Rankwarden's last read of a PvP character's Blizzard profile (Soulseeker e62eaf6,
 * `profileStatus`): `ok`; `missing` (Blizzard answered 404: deleted, renamed, moved, or too long
 * without a login); `unparseable` (an answer Rankwarden could not read). Null before it first
 * asked. Sent on the ladders, the PvP search, alts, PvP favorites and `/me/characters`.
 */
export type ProfileStatus = 'ok' | 'missing' | 'unparseable';

/** A status whose character page cannot open: shown greyed out, with no link (the user, 2026-12-21) */
export type GoneStatus = Exclude<ProfileStatus, 'ok'>;

export const profileGone = (status: ProfileStatus | null | undefined): status is GoneStatus =>
  status === 'missing' || status === 'unparseable';
