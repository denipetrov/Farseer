import { createFileRoute } from '@tanstack/react-router';
import { ComparePage } from '@/components/compare/ComparePage/ComparePage';
import { formatCompareRef, parseCompareRef } from '@/lib/compare/compare';
import { pageHead } from '@/lib/site/seo';

/** `?a=` and `?b=`: the two characters, `region/realm/name` each */
interface CompareSearch {
  a?: string;
  b?: string;
}

/**
 * Character comparison (the user's design, 2026-12-01): `/<lang>/pvp/compare?a=…&b=…`, two
 * PvP characters side by side. Filled from its two search boxes, or from two players marked
 * on a leaderboard.
 */
export const Route = createFileRoute('/$game/$locale/pvp/compare')({
  validateSearch: (search: Record<string, unknown>): CompareSearch => {
    const a = parseCompareRef(search.a);
    const b = parseCompareRef(search.b);
    return { a: a ? formatCompareRef(a) : undefined, b: b ? formatCompareRef(b) : undefined };
  },
  head: (ctx) => pageHead(ctx, 'compare', { noindex: true }),
  component: function Page() {
    const { a, b } = Route.useSearch();
    return <ComparePage mode="pvp" a={parseCompareRef(a)} b={parseCompareRef(b)} />;
  },
});
