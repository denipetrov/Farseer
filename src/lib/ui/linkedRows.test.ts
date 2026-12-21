import { describe, expect, it } from 'vitest';
import { accountKey, sharedAccounts } from './linkedRows';

describe('sharedAccounts', () => {
  it('keeps only accounts with two rows or more, ignoring none', () => {
    const shared = sharedAccounts([
      { accountId: 'a' },
      { accountId: 'b' },
      { accountId: null },
      {},
      { accountId: 'a' },
      { accountId: null },
    ]);
    expect([...shared]).toEqual(['a']);
  });
});

describe('accountKey', () => {
  it('gives the account only when it is shared on the page', () => {
    const shared = new Set(['a']);
    expect(accountKey({ accountId: 'a' }, shared)).toBe('a');
    expect(accountKey({ accountId: 'b' }, shared)).toBeUndefined();
    expect(accountKey({ accountId: null }, shared)).toBeUndefined();
  });
});
