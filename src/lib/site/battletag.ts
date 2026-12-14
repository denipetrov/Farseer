/** `Name#1234` → the name, and the number shown quieter */
export function splitBattletag(tag: string): { name: string; number: string | null } {
  const at = tag.lastIndexOf('#');
  return at > 0 ? { name: tag.slice(0, at), number: tag.slice(at) } : { name: tag, number: null };
}
