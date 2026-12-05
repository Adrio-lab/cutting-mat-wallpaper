import { describe, expect, it } from 'vitest';
import { createLayers } from './defaults';
import { solveLayout } from './layout';
import { gridRect } from './zones';

describe('zones', () => {
  for (const [w, h] of [[1920, 1080], [2560, 1440], [3840, 2160]]) {
    it(`stay inside the grid and never overlap (${w}x${h})`, () => {
      const l = solveLayout(w, h);
      const zones = createLayers().flatMap((layer) => layer.zones?.(l) ?? []);
      expect(zones.map((z) => z.id).sort()).toEqual(['caption', 'label', 'title']);
      const g = gridRect(l);
      for (const z of zones) {
        const r = z.rect;
        expect(Number.isInteger(r.x) && Number.isInteger(r.y)).toBe(true);
        expect(r.x).toBeGreaterThanOrEqual(g.x);
        expect(r.y).toBeGreaterThanOrEqual(g.y);
        expect(r.x + r.w).toBeLessThanOrEqual(g.x + g.w);
        expect(r.y + r.h).toBeLessThanOrEqual(g.y + g.h);
      }
      for (const a of zones) for (const b of zones) {
        if (a === b) continue;
        const apart = a.rect.x + a.rect.w <= b.rect.x || b.rect.x + b.rect.w <= a.rect.x ||
          a.rect.y + a.rect.h <= b.rect.y || b.rect.y + b.rect.h <= a.rect.y;
        expect(apart).toBe(true);
      }
    });
  }
});
