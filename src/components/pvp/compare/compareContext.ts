import { createContext, useContext } from 'react';
import type { CompareSets } from '@/lib/wow/compare';

/**
 * The other character's sets in a comparison (ComparePage): the gear and talent widgets mark
 * what this side shares with it green and what differs red. Null outside a comparison.
 */
export const CompareContext = createContext<CompareSets | null>(null);

export const useCompare = () => useContext(CompareContext);
