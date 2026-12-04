import { createFileRoute } from '@tanstack/react-router';
import { ComparePage } from '@/components/pvp/compare/ComparePage';
import { formatCompareRef, parseCompareRef } from '@/lib/wow/compare';

/** `?a=` and `?b=`: the two characters, `region/realm/name` each */
interface CompareSearch {
  a?: string;
  b?: string;
}

/**
 * PvE character comparison (the user, 2026-12-04: as the PvP one): `/<lang>/pve/compare?a=…&b=…`,
 * two PvE characters side by side. Filled from its two search boxes, or from two players marked
 * on the Mythic+ character board.
 */
export const Route = createFileRoute('/$game/$locale/pve/compare')({
  validateSearch: (search: Record<string, unknown>): CompareSearch => {
    const a = parseCompareRef(search.a);
    const b = parseCompareRef(search.b);
    return { a: a ? formatCompareRef(a) : undefined, b: b ? formatCompareRef(b) : undefined };
  },
  component: function Page() {
    const { a, b } = Route.useSearch();
    return <ComparePage mode="pve" a={parseCompareRef(a)} b={parseCompareRef(b)} />;
  },
});
