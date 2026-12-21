import { createFileRoute } from '@tanstack/react-router';
import { ComparePage } from '@/components/compare/ComparePage/ComparePage';
import { formatCompareRef, parseCompareKind, parseCompareRef } from '@/lib/compare/compare';
import { pageHead } from '@/lib/site/seo';

/** `?a=` and `?b=`: the two characters (or guilds, `kind=guild`), `region/realm/name` each */
interface CompareSearch {
  kind?: 'guild';
  a?: string;
  b?: string;
}

/**
 * PvE comparison (the user, 2026-12-04: as the PvP one): `/<lang>/pve/compare?a=…&b=…`, two PvE
 * characters side by side, or with `kind=guild` two guilds (2026-12-04; never one of each).
 * Filled from its two search boxes, or from two marked on the Mythic+ character board (two
 * characters) or on the raid and boss rankings (two guilds).
 */
export const Route = createFileRoute('/$game/$locale/pve/compare')({
  validateSearch: (search: Record<string, unknown>): CompareSearch => {
    const a = parseCompareRef(search.a);
    const b = parseCompareRef(search.b);
    return {
      kind: parseCompareKind(search.kind) === 'guild' ? 'guild' : undefined,
      a: a ? formatCompareRef(a) : undefined,
      b: b ? formatCompareRef(b) : undefined,
    };
  },
  head: (ctx) => pageHead(ctx, 'compare', { noindex: true }),
  component: function Page() {
    const { kind, a, b } = Route.useSearch();
    return (
      <ComparePage
        mode="pve"
        kind={parseCompareKind(kind)}
        a={parseCompareRef(a)}
        b={parseCompareRef(b)}
      />
    );
  },
});
