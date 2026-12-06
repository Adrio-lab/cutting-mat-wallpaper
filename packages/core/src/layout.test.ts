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

  it('keeps the approved 2K boxes and major lines', () => {
    const l = solveLayout(2560, 1440);
    expect(l.majorCol).toBe(2);
    expect(l.boxes.title).toEqual({ col: 17, row: 10, w: 15, h: 5 });
    expect(l.boxes.caption).toEqual({ col: 37, row: 0, w: 12, h: 5 });
    expect(l.boxes.label).toEqual({ col: 0, row: 15, w: 2, h: 10 });
  });

  it('finds the approved 2K mat on its own, without the preset table', () => {
    const l = solveLayout(2560, 1440, { id: 'windows-test', top: 0, bottom: 65 });
    expect([l.cell, l.cols, l.rows, l.left, l.top, l.bottom]).toEqual([50, 49, 25, 55, 55, 135]);
  });

  it('rejects sizes that are not whole pixels', () => {
    expect(() => solveLayout(1920.5, 1080)).toThrow();
  });
});
