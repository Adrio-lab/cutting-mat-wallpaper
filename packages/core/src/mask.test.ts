import { describe, expect, it } from 'vitest';
import { buildMask, cropMask, guessInvert, histogram, maskToRgba, otsu, type Pixels } from './mask';

/** Builds a picture from rows of characters: '.' transparent, 'y' yellow, 'k' black, 'w' white. */
function pic(rows: string[]): Pixels {
  const colours: Record<string, number[]> = {
    '.': [0, 0, 0, 0], y: [255, 214, 0, 255], k: [10, 10, 10, 255], w: [255, 255, 255, 255],
  };
  const data = new Uint8ClampedArray(rows.length * rows[0].length * 4);
  rows.join('').split('').forEach((c, i) => data.set(colours[c], i * 4));
  return { data, width: rows[0].length, height: rows.length };
}

const boo = pic([
  '........',
  '..yyyy..',
  '.yykyky.',
  '.yyyyyy.',
  '..yyyy..',
  '........',
]);

describe('mask', () => {
  it('ignores transparent pixels in the histogram', () => {
    expect(histogram(boo).reduce((a, b) => a + b, 0)).toBe(20);
  });

  it('finds a threshold between two groups', () => {
    const t = otsu(histogram(boo));
    expect(t).toBeGreaterThan(10);
    expect(t).toBeLessThanOrEqual(200);
  });

  it('turns a yellow ball with black eyes into the ball with holes', () => {
    const t = otsu(histogram(boo));
    const invert = guessInvert(boo, t);
    expect(invert).toBe(true);
    const m = buildMask(boo, t, invert);
    expect(m.reduce((a, b) => a + b, 0)).toBe(18); // 20 visible pixels minus 2 eyes
    expect(m[2 * 8 + 3]).toBe(0); // an eye is a hole
    expect(m[0]).toBe(0); // the transparent corner stays background
  });

  it('on an opaque picture, takes the shape that does not touch the border', () => {
    const p = pic(['wwwww', 'wkkkw', 'wkkkw', 'wwwww']);
    const t = otsu(histogram(p));
    expect(guessInvert(p, t)).toBe(false);
    expect(buildMask(p, t, false).reduce((a, b) => a + b, 0)).toBe(6);
    const neg = pic(['kkkkk', 'kwwwk', 'kkkkk']);
    expect(guessInvert(neg, otsu(histogram(neg)))).toBe(true);
  });

  it('writes black shape on white for the vectoriser', () => {
    expect([...maskToRgba(new Uint8Array([1, 0]))]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });

  it('crops the empty space around the shape', () => {
    const m = new Uint8Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
    const c = cropMask(m, 4, 4, 0);
    expect([c.width, c.height, [...c.mask]]).toEqual([2, 2, [1, 1, 0, 1]]);
    expect(cropMask(m, 4, 4).width).toBe(4);
  });
});
