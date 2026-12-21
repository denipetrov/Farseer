/** A name as it is matched: lower case, letters only ("Mag'har Orc" and "maghar-orc" are one) */
export const foldName = (name: string): string => name.toLowerCase().replace(/[^a-z]/g, '');
