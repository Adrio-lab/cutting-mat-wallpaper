import { describe, expect, it } from 'vitest';
import { DEVICES } from './devices';
import type { CellRect } from './layout';
import { solveLayout } from './layout';
import { DEFAULT_SETTINGS, resolveSettings } from './settings';
import { freeSlots, SLOT_CELLS, slotKey, slotPx, stickerSlots, stickersLayer } from './stickers';
import { DEFAULT_THEME } from './theme';

const overlaps = (a: CellRect, b: CellRect) =>
  a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h;

/** every model of every device, in both orientations where it turns */
const layouts = DEVICES.flatMap((d) =>
  d.options.flatMap((o) =>
    o.sizes.flatMap((z) =>
      (d.rotatable ? (['landscape', 'portrait'] as const) : (['landscape'] as const)).map((orientation) => {
        const sc = resolveSettings({ ...DEFAULT_SETTINGS, device: d.id, format: o.id, resolution: `${z.w}x${z.h}`, orientation }).screen;
        return { name: `${d.id} ${o.id} ${sc.width}x${sc.height}`, l: solveLayout(sc.width, sc.height, sc.reserve) };
      }),
    ),
  ),
);

describe('sticker slots', () => {
  it.each(layouts.map((x) => [x.name, x.l] as const))('%s: free, inside, on major lines', (_, l) => {
    const slots = stickerSlots(l);
    expect(slots.length).toBe(l.cols >= l.rows ? 6 : 4);
    for (const [i, s] of slots.entries()) {
      expect([s.w, s.h]).toEqual([SLOT_CELLS, SLOT_CELLS]);
      // inside the grid
      expect(s.col).toBeGreaterThanOrEqual(0);
      expect(s.row).toBeGreaterThanOrEqual(0);
      expect(s.col + s.w).toBeLessThanOrEqual(l.cols);
      expect(s.row + s.h).toBeLessThanOrEqual(l.rows);
      // edges on major lines
      expect((s.col - l.majorCol) % 5).toBe(0);
      expect(s.row % 5).toBe(0);
      // never on the text boxes or the logo, never on another slot
      for (const b of [l.boxes.title, l.boxes.caption, l.boxes.label]) expect(overlaps(s, b)).toBe(false);
      for (const t of slots.slice(i + 1)) expect(overlaps(s, t)).toBe(false);
    }
  });

  it.each(layouts.map((x) => [x.name, x.l] as const))('%s: every free place, room for 9 stickers', (_, l) => {
    const all = freeSlots(l);
    expect(all.length).toBeGreaterThanOrEqual(9);
    for (const [i, s] of all.entries()) {
      expect([s.w, s.h]).toEqual([SLOT_CELLS, SLOT_CELLS]);
      expect(s.col + s.w).toBeLessThanOrEqual(l.cols);
      expect(s.row + s.h).toBeLessThanOrEqual(l.rows);
      expect((s.col - l.majorCol) % 5).toBe(0);
      expect(s.row % 5).toBe(0);
      for (const b of [l.boxes.title, l.boxes.caption, l.boxes.label]) expect(overlaps(s, b)).toBe(false);
      for (const t of all.slice(i + 1)) expect(overlaps(s, t)).toBe(false);
    }
    // the suggested places are among them
    const keys = new Set(all.map(slotKey));
    for (const s of stickerSlots(l)) expect(keys.has(slotKey(s))).toBe(true);
  });

  it('keeps the approved 2K mat as it is and gives it six slots', () => {
    const l = solveLayout(2560, 1440);
    expect(stickerSlots(l).map((s) => [s.col, s.row])).toEqual([[12, 20], [27, 20], [42, 20], [37, 10], [7, 0], [27, 0]]);
  });
});

describe('stickers layer', () => {
  it('draws each sticker inside its slot, even tilted', () => {
    const l = solveLayout(2560, 1440);
    const slots = freeSlots(l);
    const calls: { x: number; y: number; deg: number; w: number; h: number }[] = [];
    let x = 0;
    let y = 0;
    let deg = 0;
    const ctx = {
      save() {}, restore() {},
      translate(a: number, b: number) { x = a; y = b; },
      rotate(r: number) { deg = (r * 180) / Math.PI; },
      drawImage(_: unknown, _dx: number, _dy: number, w: number, h: number) { calls.push({ x, y, deg, w, h }); },
    } as unknown as CanvasRenderingContext2D;
    const image = { source: {} as CanvasImageSource, width: 800, height: 600 };
    stickersLayer(slots.map((s) => ({ slot: slotKey(s), image }))).render(ctx, l, DEFAULT_THEME, []);
    expect(calls.length).toBe(slots.length);
    calls.forEach((c, i) => {
      const r = slotPx(l, slots[i]);
      const a = (c.deg * Math.PI) / 180;
      // half the size of the tilted picture's bounding box
      const hw = (Math.abs(Math.cos(a)) * c.w + Math.abs(Math.sin(a)) * c.h) / 2;
      const hh = (Math.abs(Math.sin(a)) * c.w + Math.abs(Math.cos(a)) * c.h) / 2;
      expect(c.x - hw).toBeGreaterThanOrEqual(r.x);
      expect(c.x + hw).toBeLessThanOrEqual(r.x + r.w);
      expect(c.y - hh).toBeGreaterThanOrEqual(r.y);
      expect(c.y + hh).toBeLessThanOrEqual(r.y + r.h);
      expect(c.w / c.h).toBeCloseTo(800 / 600, 1);
    });
  });

  it('ignores a slot the layout does not have', () => {
    const l = solveLayout(1179, 2556, resolveSettings({ ...DEFAULT_SETTINGS, device: 'iphone', format: 'iphone-16' }).screen.reserve);
    let drawn = 0;
    const ctx = { save() {}, restore() {}, translate() {}, rotate() {}, drawImage() { drawn++; } } as unknown as CanvasRenderingContext2D;
    stickersLayer([{ slot: '999,999', image: { source: {} as CanvasImageSource, width: 10, height: 10 } }]).render(ctx, l, DEFAULT_THEME, []);
    expect(drawn).toBe(0);
  });
});
