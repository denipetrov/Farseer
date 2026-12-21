import { useMemo, useRef, type SyntheticEvent } from 'react';

/**
 * One player's characters on a board (the user, 2026-12-14): rows that share an `accountId`
 * light up together while one of them is hovered or focused.
 *
 * A row takes part only when its account has another row on the same page: give it
 * `data-account={accountKey(entry, shared)}`. The table body takes `useLinkedRows()`'s
 * handlers, which mark the matching rows `data-linked` straight in the DOM, so hovering
 * never re-renders the table; the table's CSS colours `.row[data-linked]`.
 */

/** The accounts with more than one row among these */
export function sharedAccounts(rows: readonly { accountId?: string | null }[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { accountId } of rows) {
    if (!accountId) continue;
    if (seen.has(accountId)) shared.add(accountId);
    seen.add(accountId);
  }
  return shared;
}

/** A row's `data-account`: its account when another row shares it, else nothing */
export const accountKey = (row: { accountId?: string | null }, shared: ReadonlySet<string>) =>
  row.accountId && shared.has(row.accountId) ? row.accountId : undefined;

type Handler = (e: SyntheticEvent<HTMLElement>) => void;

/** The table body's hover and focus handlers (event delegation over its rows) */
export function useLinkedRows(): {
  onMouseOver: Handler;
  onMouseLeave: Handler;
  onFocus: Handler;
  onBlur: Handler;
} {
  // The account lit now: unchanged hovers within its rows or between unlinked rows do nothing
  const current = useRef<string | null>(null);
  return useMemo(() => {
    const mark = (body: HTMLElement, account: string | null) => {
      if (account === current.current) return;
      current.current = account;
      for (const row of body.querySelectorAll('tr[data-linked]'))
        row.removeAttribute('data-linked');
      if (!account) return;
      for (const row of body.querySelectorAll(`tr[data-account="${CSS.escape(account)}"]`))
        row.setAttribute('data-linked', '');
    };
    const enter: Handler = (e) => {
      // A hover card's portal bubbles here through React, from outside the table: not a row
      if (!e.currentTarget.contains(e.target as Node)) return;
      const row = (e.target as Element).closest('tr[data-account]');
      mark(e.currentTarget, row?.getAttribute('data-account') ?? null);
    };
    const leave: Handler = (e) => mark(e.currentTarget, null);
    return { onMouseOver: enter, onMouseLeave: leave, onFocus: enter, onBlur: leave };
  }, []);
}
