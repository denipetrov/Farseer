// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { timeoutManager } from '@tanstack/react-query';
import { unrefQueryTimers } from './queryTimers';

const holdsProcess = (timer: unknown) => (timer as { hasRef(): boolean }).hasRef();

describe('unrefQueryTimers', () => {
  it("makes React Query's timers leave the process free to exit", () => {
    unrefQueryTimers();
    const timeout = timeoutManager.setTimeout(() => undefined, 60_000);
    const interval = timeoutManager.setInterval(() => undefined, 60_000);
    expect(holdsProcess(timeout)).toBe(false);
    expect(holdsProcess(interval)).toBe(false);
    timeoutManager.clearTimeout(timeout);
    timeoutManager.clearInterval(interval);
  });
});
