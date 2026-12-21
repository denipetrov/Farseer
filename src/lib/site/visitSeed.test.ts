import { describe, expect, it } from 'vitest';
import { seededRandom } from './visitSeed';

describe('seededRandom', () => {
  it('repeats its sequence for the same seed and salt', () => {
    const a = seededRandom(0.42, 1);
    const b = seededRandom(0.42, 1);
    const drawsA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(drawsA);
  });

  it('gives another sequence for another salt or seed', () => {
    const first = seededRandom(0.42, 1)();
    expect(seededRandom(0.42, 2)()).not.toBe(first);
    expect(seededRandom(0.43, 1)()).not.toBe(first);
  });

  it('draws in [0, 1)', () => {
    const next = seededRandom(0.999999);
    for (let i = 0; i < 1000; i++) {
      const v = next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
