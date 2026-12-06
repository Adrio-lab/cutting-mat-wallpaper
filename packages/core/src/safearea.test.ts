import { describe, expect, it } from 'vitest';
import { DEVICES } from './devices';
import { reserveFor } from './screens';

/**
 * System bars that always cover the screen (status bar on top, home indicator at the bottom), in points.
 * Source: Dimmmensions, measured on the iOS 16.2 simulator
 * https://github.com/marcbouchenoire/dimmmensions (packages/dimmmensions/src/data/dimensions.json)
 * iPhone with Dynamic Island: 59 pt there (14 Pro); later Pro models go up to 62 pt, so 62 is used.
 * iPad: 24 pt on top, 20 pt at the bottom, the same on every model and in both orientations.
 */
const SAFE = {
  iphone: { top: 62, bottom: 34, scale: 3 },
  ipad: { top: 24, bottom: 20, scale: 2 },
};

describe('the grid stays clear of the system bars', () => {
  for (const id of ['iphone', 'ipad'] as const) {
    const d = DEVICES.find((x) => x.id === id)!;
    const safe = SAFE[id];
    for (const o of d.options) {
      for (const { w, h } of o.sizes) {
        for (const [W, H] of d.rotatable ? [[w, h], [h, w]] : [[w, h]]) {
          it(`${o.name} ${W}x${H}`, () => {
            const r = reserveFor(d.profile, W, H);
            // the top ruler sits just below the reserve, the bottom one just above it
            expect(r.top).toBeGreaterThanOrEqual(safe.top * safe.scale);
            expect(r.bottom).toBeGreaterThanOrEqual(safe.bottom * safe.scale);
          });
        }
      }
    }
  }
});
