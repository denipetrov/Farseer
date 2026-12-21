/**
 * Raider.io keeps a renamed or moved character in old groups (a run, a raid kill) under its old
 * name and the character's id: "Skanepala-303861026". The game allows no digits or hyphens in a
 * name, so such a suffix marks one. Its old name alone (the user, 2026-12-04: shown without
 * the number, and not linked: no page answers to it); null for a name as it is.
 */
export function renamedCharacter(name: string): string | null {
  const m = /^(.+)-\d+$/.exec(name);
  return m ? m[1]! : null;
}

/**
 * A character's name as shown: without such a suffix (the user, 2026-12-21: "Wildicute-88680855"
 * on the ladders is "Wildicute"). Only what is shown: links and favorites keep the full name.
 */
export const shownName = (name: string): string => renamedCharacter(name) ?? name;
