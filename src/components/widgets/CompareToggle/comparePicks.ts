import { useNavigate } from '@tanstack/react-router';
import { createContext, useState } from 'react';
import { useSite } from '@/lib/site/site';
import { formatCompareRef, type CompareKind, type CompareRef } from '@/lib/compare/compare';

export interface ComparePicks {
  picked: readonly CompareRef[];
  toggle: (who: CompareRef) => void;
}

/** The players marked for comparison on a board, and the way to mark one */
export const ComparePicksContext = createContext<ComparePicks | null>(null);

/**
 * A board's comparison marks (the user, 2026-12-01; the PvE boards too, 2026-12-04): the
 * first mark waits, a second opens that mode's comparison with both, a mark pressed again is
 * taken back. `kind`: the raid boards mark guilds (the user, 2026-12-04), opening the PvE
 * guild comparison.
 */
export function useComparePicks(
  mode: 'pvp' | 'pve',
  kind: CompareKind = 'character',
): ComparePicks {
  const navigate = useNavigate();
  const site = useSite();
  const [picked, setPicked] = useState<CompareRef[]>([]);
  return {
    picked,
    toggle: (who) => {
      const key = formatCompareRef(who);
      if (picked.some((p) => formatCompareRef(p) === key)) {
        setPicked(picked.filter((p) => formatCompareRef(p) !== key));
        return;
      }
      const first = picked[0];
      if (!first) {
        setPicked([who]);
        return;
      }
      setPicked([]);
      void navigate({
        to: mode === 'pvp' ? '/$game/$locale/pvp/compare' : '/$game/$locale/pve/compare',
        params: site,
        search: {
          ...(kind === 'guild' && { kind: 'guild' as const }),
          a: formatCompareRef(first),
          b: key,
        },
      });
    },
  };
}
