import { describe, expect, it } from 'vitest';
import type { MplusScoreColor } from '@/api/pve';
import { scoreColor } from './mplusScoreColor';

const COLORS: MplusScoreColor[] = [
  { score: 3400, color: '#ff8000' },
  { score: 2800, color: '#a335ee' },
  { score: 2000, color: '#0070dd' },
  { score: 0, color: '#ffffff' },
];

describe('scoreColor', () => {
  it('gives the colour of the highest step the score reaches', () => {
    expect(scoreColor(3400, COLORS)).toBe('#ff8000');
    expect(scoreColor(3399, COLORS)).toBe('#a335ee');
    expect(scoreColor(2000, COLORS)).toBe('#0070dd');
    expect(scoreColor(10, COLORS)).toBe('#ffffff');
  });

  it('gives no colour without the season’s steps', () => {
    expect(scoreColor(3400, null)).toBeUndefined();
    expect(scoreColor(3400, undefined)).toBeUndefined();
    expect(scoreColor(-1, COLORS)).toBeUndefined();
  });
});
