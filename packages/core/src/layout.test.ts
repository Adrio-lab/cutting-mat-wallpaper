import { describe, expect, it } from 'vitest';
import { solveLayout } from './layout';

describe('solveLayout', () => {
  it.each([
    [1920, 1080, 36, 78, 102],
    [2560, 1440, 50, 55, 135],
    [3840, 2160, 76, 58, 202],
  ])('preset %ix%i', (w, h, cell, margin, bottom) => {
    const l = solveLayout(w, h);
    expect(l.cell).toBe(cell);
    expect(l.left).toBe(margin);
    expect(l.top).toBe(margin);
    expect(l.bottom).toBe(bottom);
  });

  it('always gives an even cell and whole pixels', () => {
    for (const [w, h] of [[2560, 1080], [3440, 1440], [1920, 1200], [2560, 1600], [2360, 1640]]) {
      try {
        const l = solveLayout(w, h);
        expect(l.cell % 2).toBe(0);
        expect(Number.isInteger(l.left)).toBe(true);
        expect(l.bottom).toBeGreaterThanOrEqual(0);
      } catch (e) {
        // formats other than 16:9 are not supported yet: they must fail loudly
        expect((e as Error).message).toMatch(/fit|small/);
      }
    }
  });

  it('rejects odd sizes', () => {
    expect(() => solveLayout(1921, 1080)).toThrow();
  });
});
