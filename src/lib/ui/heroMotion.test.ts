import { describe, expect, it } from 'vitest';
import { ART, BLINK_MS, blinkLid, coverPlacement, lookTarget } from './heroMotion';

describe('coverPlacement', () => {
  it('fills a wide box by width and lifts the art by its object position', () => {
    const p = coverPlacement(1200, 360);
    expect(p.scale).toBe(1);
    expect(p.x).toBe(0);
    expect(p.y).toBeCloseTo((360 - ART.height) * ART.positionY);
  });

  it('fills a narrow box by height and centres the art', () => {
    const p = coverPlacement(390, 360);
    expect(p.scale).toBeCloseTo(
      390 / ART.width > 360 / ART.height ? 390 / ART.width : 360 / ART.height,
    );
    expect(p.x).toBeCloseTo((390 - ART.width * p.scale) / 2);
  });
});

describe('lookTarget', () => {
  it('looks ahead for a cursor on the eyes', () => {
    expect(lookTarget(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('looks fully towards a far cursor, partly towards a near one', () => {
    expect(lookTarget(1000, 0)).toEqual({ x: 1, y: 0 });
    expect(lookTarget(0, -130).y).toBeCloseTo(-0.5);
  });
});

describe('blinkLid', () => {
  it('is open outside a blink and shut at its middle', () => {
    expect(blinkLid(-5)).toBe(1);
    expect(blinkLid(BLINK_MS)).toBe(1);
    expect(blinkLid(BLINK_MS / 2)).toBe(0);
    expect(blinkLid(BLINK_MS / 4)).toBeCloseTo(0.5);
  });
});
