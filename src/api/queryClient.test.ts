import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';
import { createQueryClient } from './queryClient';

const { retry, retryDelay } = createQueryClient().getDefaultOptions().queries as {
  retry: (n: number, e: Error) => boolean;
  retryDelay: (n: number, e: Error) => number;
};
const failed = (status: number, retryAfter?: number) =>
  new ApiError(status, `http_${status}`, '', retryAfter);

describe('query retries', () => {
  it('waits as long as a 429 or 503 says, once', () => {
    for (const status of [429, 503]) {
      expect(retry(0, failed(status, 5))).toBe(true);
      expect(retryDelay(0, failed(status, 5))).toBe(5000);
      expect(retry(1, failed(status, 5))).toBe(false);
    }
  });

  it('gives up on a long wait, or none given', () => {
    expect(retry(0, failed(429, 600))).toBe(false);
    expect(retry(0, failed(503))).toBe(false);
  });

  it('retries network failures and other 5xx twice, never other 4xx', () => {
    expect(retry(1, new TypeError('network'))).toBe(true);
    expect(retry(2, failed(502))).toBe(false);
    expect(retry(0, failed(404))).toBe(false);
    expect(retryDelay(1, failed(502))).toBe(2000);
  });
});
