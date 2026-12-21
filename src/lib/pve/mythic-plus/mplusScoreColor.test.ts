import { describe, expect, it } from 'vitest';
import type { MplusScoreColor } from '@/api/pve';
import { packScoreColors, scoreColor } from './mplusScoreColor';

const STEPS: MplusScoreColor[] = [
  { score: 3400, color: '#ff8000' },
  { score: 2800, color: '#a335ee' },
  { score: 2000, color: '#0070dd' },
  { score: 0, color: '#ffffff' },
];
const SCALE = packScoreColors(STEPS);

describe('scoreColor', () => {
  it('packs a season’s steps into one string', () => {
    expect(SCALE).toBe('3400:#ff8000;2800:#a335ee;2000:#0070dd;0:#ffffff');
  });

  it('gives the colour of the highest step the score reaches', () => {
    expect(scoreColor(3400, SCALE)).toBe('#ff8000');
    expect(scoreColor(3399, SCALE)).toBe('#a335ee');
    expect(scoreColor(2000, SCALE)).toBe('#0070dd');
    expect(scoreColor(10, SCALE)).toBe('#ffffff');
  });

  it('gives no colour without the season’s steps', () => {
    expect(scoreColor(3400, null)).toBeUndefined();
    expect(scoreColor(3400, undefined)).toBeUndefined();
    expect(scoreColor(3400, '')).toBeUndefined();
    expect(scoreColor(-1, SCALE)).toBeUndefined();
  });
});
