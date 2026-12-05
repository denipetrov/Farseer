import { createContext, useContext } from 'react';
import type { CompareSets } from '@/lib/compare/compare';

/**
 * The other character's sets in a comparison (ComparePage): the gear and talent widgets mark
 * what this side shares with it green and what differs red. Null outside a comparison.
 */
export const CompareContext = createContext<CompareSets | null>(null);

export const useCompare = () => useContext(CompareContext);

/**
 * The other side's sets to mark gear and talents against: null outside a comparison, and in
 * one between different specs (nothing to compare there; the layout still uses `useCompare`)
 */
export const useCompareMarks = (): CompareSets | null => {
  const other = useContext(CompareContext);
  return other && other.marks !== false ? other : null;
};
